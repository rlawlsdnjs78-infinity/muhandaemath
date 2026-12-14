import { deleteMemberAccount, getMember, getWriterHash, setMemberNickname } from "@/lib/members";
import { moderate } from "@/lib/security/moderation";
import { claimWriteSlot } from "@/lib/security/rate-limit";
import { genericError, jsonResponse, readJsonBody } from "@/lib/security/request-guard";
import { accountInputSchema, firstIssueMessage } from "@/lib/security/validation";
import { isHttpsRequest } from "@/lib/supabase/auth-config";
import { createAuthClient } from "@/lib/supabase/auth-server";

/**
 * 내 계정 (POST /api/account)
 *
 * action
 * - signup:   회원가입 마무리 (학생이 정한 닉네임 + "선생님의 설명을 들었어요" 체크)
 * - nickname: 닉네임 바꾸기
 * - logout:   로그아웃 (이 기기의 로그인 쿠키를 지워요)
 * - delete:   회원 탈퇴 (구글 로그인 계정과 닉네임을 지워요. 글·기록은 연결만 끊겨요)
 *
 * 검사 순서
 * 1) 같은 사이트 요청 · JSON · 크기 제한
 * 2) zod 입력값 검사 (정해진 항목만)
 * 3) 로그인 확인 (서버가 로그인 쿠키의 서명을 확인)
 * 4) 닉네임(가입·바꾸기): 동의 체크(가입), 링크·개인정보·비속어, 도배 방지, 다른 회원과 겹치는지
 */

async function signOutHere(request: Request): Promise<void> {
  try {
    const supabase = await createAuthClient({ secure: isHttpsRequest(request) });
    await supabase.auth.signOut({ scope: "local" });
  } catch (error) {
    console.error("[api/account] signOut", error instanceof Error ? error.message : "unknown error");
  }
}

export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = accountInputSchema.safeParse(parsed.body);
    if (!result.success) {
      return jsonResponse({ ok: false, message: firstIssueMessage(result.error) }, 400);
    }
    const input = result.data;

    if (input.action === "logout") {
      await signOutHere(request);
      return jsonResponse({ ok: true, message: "로그아웃했어요." }, 200);
    }

    const member = await getMember();
    if (member.status === "guest") {
      return jsonResponse({ ok: false, message: "로그인이 필요해요. 다시 로그인해 주세요." }, 401);
    }

    if (input.action === "delete") {
      await deleteMemberAccount(member.userId);
      await signOutHere(request);
      return jsonResponse({ ok: true, message: "탈퇴했어요. 그동안 함께해 줘서 고마워요!" }, 200);
    }

    if (input.action === "signup") {
      if (member.status === "member") {
        return jsonResponse({ ok: true, message: "이미 가입했어요.", nickname: member.nickname }, 200);
      }
      const problem = moderate([{ label: "닉네임", value: input.nickname }]);
      if (problem) return jsonResponse({ ok: false, message: problem }, 400);
      const allowed = await claimWriteSlot(getWriterHash(request.headers, member), "profile");
      if (!allowed) {
        return jsonResponse({ ok: false, message: "잠시 후 다시 눌러 주세요." }, 429);
      }
      const status = await setMemberNickname(member.userId, input.nickname);
      if (status === "taken") {
        return jsonResponse({ ok: false, message: "다른 회원이 이미 쓰고 있는 닉네임이에요. 다른 닉네임을 골라 주세요." }, 409);
      }
      return jsonResponse({ ok: true, message: "회원가입을 마쳤어요! 환영해요 🎉", nickname: input.nickname }, 201);
    }

    // 닉네임 바꾸기 (회원가입은 위의 signup으로만)
    if (member.status === "pending") {
      return jsonResponse({ ok: false, message: "먼저 회원가입을 마쳐 주세요." }, 400);
    }
    if (member.nickname === input.nickname) {
      return jsonResponse({ ok: true, message: "지금 쓰고 있는 닉네임이에요." }, 200);
    }

    const problem = moderate([{ label: "닉네임", value: input.nickname }]);
    if (problem) return jsonResponse({ ok: false, message: problem }, 400);

    const allowed = await claimWriteSlot(getWriterHash(request.headers, member), "profile");
    if (!allowed) {
      return jsonResponse({ ok: false, message: "닉네임은 10초에 한 번만 바꿀 수 있어요. 잠시 후 다시 해 주세요." }, 429);
    }

    const status = await setMemberNickname(member.userId, input.nickname);
    if (status === "taken") {
      return jsonResponse({ ok: false, message: "다른 회원이 이미 쓰고 있는 닉네임이에요. 다른 닉네임을 골라 주세요." }, 409);
    }
    return jsonResponse({ ok: true, message: "닉네임을 바꿨어요!" }, 200);
  } catch (error) {
    console.error("[api/account]", error instanceof Error ? error.message : "unknown error");
    return genericError();
  }
}
