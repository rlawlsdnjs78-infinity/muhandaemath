import "server-only";

import { cache } from "react";

import { nicknameCandidates, nicknameFromEmail } from "@/lib/auto-nickname";
import type { MemberView } from "@/lib/member-types";
import { getClientHash, hashIp } from "@/lib/security/ip-hash";
import { getAdminClient } from "@/lib/supabase/admin-client";
import { getCurrentUserId } from "@/lib/supabase/auth-server";

/**
 * 회원 정보 (서버 전용)
 * 회원 닉네임(profiles)은 방문자가 읽을 수 없는 테이블이라 서버의 비밀 키 연결로만 읽고 써요.
 */

export type Member =
  | { status: "guest" }
  | { status: "pending"; userId: string }
  | { status: "member"; userId: string; nickname: string };

/** 지금 요청한 사람의 회원 상태. 데이터베이스 오류는 그대로 던져요. (한 요청 안에서는 재사용) */
export const getMember = cache(async (): Promise<Member> => {
  const userId = await getCurrentUserId();
  if (!userId) return { status: "guest" };

  const { data, error } = await getAdminClient()
    .from("profiles")
    .select("nickname")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`profiles select 실패: ${error.code || error.message || "unknown"}`);

  const nickname = (data as { nickname?: unknown } | null)?.nickname;
  return typeof nickname === "string" && nickname
    ? { status: "member", userId, nickname }
    : { status: "pending", userId };
});

/** 브라우저에 보낼 회원 상태 (계정 id는 빼요) */
export function toMemberView(member: Member): MemberView {
  if (member.status === "member") return { status: "member", nickname: member.nickname };
  return { status: member.status };
}

/** 화면 표시용: 오류가 나면 로그인하지 않은 것처럼 보여 줘요. (원인은 서버 로그에만) */
export async function getMemberViewSafe(): Promise<MemberView> {
  try {
    return toMemberView(await getMember());
  } catch (error) {
    console.error("[members]", error instanceof Error ? error.message : "unknown error");
    return { status: "guest" };
  }
}

/**
 * 이미 회원이 쓰고 있는 닉네임인지 (대소문자 구분 없이)
 * 개수만 세는 요청(head: true)은 쓰지 않아요. supabase-js는 HEAD 요청이 내용 없는 404를 받으면
 * 오류 대신 '결과 없음'으로 바꿔서, profiles 테이블이 없을 때도 조용히 통과해 버려요.
 * 일반 조회는 테이블이 없으면 오류를 돌려주므로, 그때는 저장하지 않고 멈춰요.
 */
export async function isNicknameReserved(nickname: string): Promise<boolean> {
  const { data, error } = await getAdminClient()
    .from("profiles")
    .select("id")
    .eq("nickname_key", nickname.toLowerCase())
    .limit(1);
  if (error) throw new Error(`profiles 닉네임 확인 실패: ${error.code || error.message || "unknown"}`);
  return Array.isArray(data) && data.length > 0;
}

/** 회원 닉네임 정하기·바꾸기: 'ok' | 'taken' */
export async function setMemberNickname(userId: string, nickname: string): Promise<"ok" | "taken"> {
  const { data, error } = await getAdminClient().rpc("set_profile_nickname", {
    p_user_id: userId,
    p_nickname: nickname,
  });
  if (error) throw new Error(`set_profile_nickname 실패: ${error.code || error.message || "unknown"}`);
  if (data === "ok" || data === "taken") return data;
  throw new Error(`set_profile_nickname: 알 수 없는 결과 ${String(data)}`);
}

/** 로그인한 계정의 이메일 (서버에서만, 비밀 키 연결로 읽어요) */
export async function getMemberEmail(userId: string): Promise<string | null> {
  const { data, error } = await getAdminClient().auth.admin.getUserById(userId);
  if (error) throw new Error(`회원 이메일 확인 실패: ${error.code || error.status || "unknown"}`);
  return data.user?.email ?? null;
}

/**
 * 회원가입: 이메일 아이디(@ 앞부분)로 닉네임을 자동으로 정해요.
 * 다른 회원이 쓰고 있으면 숫자를 붙여 가며 비어 있는 닉네임을 찾아요. 정한 닉네임을 돌려줘요.
 */
export async function autoSignup(userId: string): Promise<string> {
  const base = nicknameFromEmail(await getMemberEmail(userId));
  for (const candidate of nicknameCandidates(base)) {
    if ((await setMemberNickname(userId, candidate)) === "ok") return candidate;
  }
  throw new Error("자동 닉네임: 비어 있는 닉네임을 찾지 못함");
}

/** 회원 탈퇴: 구글 로그인 계정을 지우면 닉네임(profiles)도 함께 지워지고, 글·기록은 연결만 끊겨요. */
export async function deleteMemberAccount(userId: string): Promise<void> {
  const { error } = await getAdminClient().auth.admin.deleteUser(userId);
  if (error) throw new Error(`회원 삭제 실패: ${error.code || error.status || "unknown"}`);
}

/**
 * 도배 방지에 쓸 '사용자 표시' 해시
 * - 회원: 계정마다 따로 세요. (학교처럼 같은 IP를 쓰는 친구 때문에 기다리지 않아도 돼요)
 * - 그 밖: 지금처럼 IP 해시로 세요.
 */
export function getWriterHash(headers: Headers, member: Member): string {
  return member.status === "member" ? hashIp(`member:${member.userId}`) : getClientHash(headers);
}

/**
 * 글·점수·대결에 쓸 닉네임과 계정 id를 정해요.
 * - 회원: 입력한 값 대신 회원 닉네임을 써요. (다른 사람 이름으로 쓸 수 없어요)
 * - 그 밖: 입력한 닉네임을 쓰되, 회원이 쓰는 닉네임이면 거부해요.
 */
export async function resolveWriter(
  member: Member,
  typedNickname: string,
): Promise<{ ok: true; nickname: string; userId: string | null } | { ok: false; message: string }> {
  if (member.status === "member") return { ok: true, nickname: member.nickname, userId: member.userId };
  if (await isNicknameReserved(typedNickname)) {
    return {
      ok: false,
      message: "회원이 쓰고 있는 닉네임이에요. 다른 닉네임을 쓰거나, 내 닉네임이라면 로그인해 주세요.",
    };
  }
  return { ok: true, nickname: typedNickname, userId: null };
}
