import "server-only";

import type { Member } from "@/lib/members";
import { getAdminClient } from "@/lib/supabase/admin-client";
import { isTeacherEmail, parseTeacherEmails } from "@/lib/teacher-emails";

/**
 * 선생님 전용 기능 (서버 전용)
 * - 선생님 계정: 환경변수 TEACHER_EMAILS 에 넣은 구글 이메일로 로그인한 계정 (이메일 확인이 끝난 계정만)
 * - 회원 목록(닉네임 ↔ 구글 이메일)은 선생님에게만, 서버의 비밀 키 연결로 읽어서 보여 줘요.
 */

/** 지금 로그인한 사람이 선생님인지 */
export async function isTeacher(member: Member): Promise<boolean> {
  if (member.status === "guest") return false;
  const teachers = parseTeacherEmails(process.env.TEACHER_EMAILS);
  if (teachers.size === 0) return false;

  const { data, error } = await getAdminClient().auth.admin.getUserById(member.userId);
  if (error) throw new Error(`선생님 확인 실패: ${error.code || error.status || "unknown"}`);
  const user = data.user;
  return Boolean(user?.email_confirmed_at) && isTeacherEmail(user?.email, teachers);
}

/** 화면 표시용: 확인 중 오류가 나면 선생님이 아닌 것으로 봐요. (원인은 서버 로그에만) */
export async function isTeacherSafe(member: Member): Promise<boolean> {
  try {
    return await isTeacher(member);
  } catch (error) {
    console.error("[teacher]", error instanceof Error ? error.message : "unknown error");
    return false;
  }
}

export type MemberRow = {
  /** 아직 닉네임을 정하지 않았으면(가입 중) null */
  nickname: string | null;
  email: string;
  /** 회원가입(닉네임 정하기)을 마친 때, 가입 중이면 구글 로그인을 처음 한 때 */
  joinedAt: string;
  lastSignInAt: string | null;
};

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

/** 회원 목록 (선생님 화면용). 닉네임 순, 가입 중인 계정은 맨 뒤 */
export async function listMembers(): Promise<MemberRow[]> {
  const admin = getAdminClient();

  const users: { id: string; email?: string; created_at: string; last_sign_in_at?: string | null }[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) throw new Error(`회원 목록 읽기 실패: ${error.code || error.status || "unknown"}`);
    users.push(...data.users);
    if (data.users.length < PAGE_SIZE) break;
  }

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, nickname, created_at")
    .range(0, PAGE_SIZE * MAX_PAGES - 1);
  if (error) throw new Error(`profiles 읽기 실패: ${error.code || error.message || "unknown"}`);
  const byId = new Map(
    (profiles as { id: string; nickname: string; created_at: string }[]).map((profile) => [profile.id, profile]),
  );

  return users
    .map((user): MemberRow => {
      const profile = byId.get(user.id);
      return {
        nickname: profile?.nickname ?? null,
        email: user.email ?? "",
        joinedAt: profile?.created_at ?? user.created_at,
        lastSignInAt: user.last_sign_in_at ?? null,
      };
    })
    .sort((a, b) => {
      if (a.nickname === null || b.nickname === null) return a.nickname === null ? (b.nickname === null ? 0 : 1) : -1;
      return a.nickname.localeCompare(b.nickname, "ko");
    });
}
