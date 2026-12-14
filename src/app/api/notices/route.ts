import { getMember } from "@/lib/members";
import { genericError, jsonResponse, readJsonBody } from "@/lib/security/request-guard";
import { firstIssueMessage, noticeInputSchema } from "@/lib/security/validation";
import { getAdminClient } from "@/lib/supabase/admin-client";
import { isTeacher } from "@/lib/teacher";

/**
 * 공지 작성 (POST /api/notices) — 선생님 계정만
 *
 * 검사 순서
 * 1) 같은 사이트 요청 · JSON · 크기 제한
 * 2) zod 입력값 검사 (제목·내용·중요 공지 여부만)
 * 3) 로그인 확인 → 선생님 계정(TEACHER_EMAILS)인지 서버가 직접 확인
 * 4) 정해진 항목만 저장 (공지 테이블은 서버의 비밀 키 연결로만 쓸 수 있어요)
 */
export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = noticeInputSchema.safeParse(parsed.body);
    if (!result.success) {
      return jsonResponse({ ok: false, message: firstIssueMessage(result.error) }, 400);
    }
    const { title, content, isPinned } = result.data;

    const member = await getMember();
    if (member.status === "guest") {
      return jsonResponse({ ok: false, message: "로그인이 필요해요. 다시 로그인해 주세요." }, 401);
    }
    if (!(await isTeacher(member))) {
      return jsonResponse({ ok: false, message: "공지는 선생님만 쓸 수 있어요." }, 403);
    }

    const { data, error } = await getAdminClient()
      .from("notices")
      .insert({ title, content, is_pinned: isPinned })
      .select("id")
      .single();
    if (error) throw new Error(`notices insert 실패: ${error.code || error.message || "unknown"}`);

    const id = (data as { id?: unknown } | null)?.id;
    return jsonResponse(
      { ok: true, message: "공지를 올렸어요!", ...(typeof id === "number" ? { id } : {}) },
      201,
    );
  } catch (error) {
    console.error("[api/notices]", error instanceof Error ? error.message : "unknown error");
    return genericError();
  }
}
