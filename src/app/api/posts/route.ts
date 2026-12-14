import { getMember, getWriterHash, resolveWriter } from "@/lib/members";
import { claimWriteSlot } from "@/lib/security/rate-limit";
import { moderate } from "@/lib/security/moderation";
import { genericError, jsonResponse, readJsonBody } from "@/lib/security/request-guard";
import { firstIssueMessage, isHoneypotFilled, postInputSchema } from "@/lib/security/validation";
import { getAdminClient } from "@/lib/supabase/admin-client";

/**
 * 요리조리 글 저장 (POST /api/posts)
 * 브라우저 → (이 서버) → Supabase 순서로만 저장돼요.
 *
 * 검사 순서
 * 1) 같은 사이트 요청 · JSON · 크기 제한
 * 2) 허니팟(함정 칸)
 * 3) zod 입력값 검사 (길이, 분류, 앞뒤 공백 제거)
 * 4) 회원이면 회원 닉네임으로, 아니면 회원 닉네임과 겹치지 않는지 확인
 * 5) 링크 · 개인정보 · 비속어
 * 6) 도배 방지 (1분에 1개 — 회원은 계정마다, 그 밖에는 IP마다)
 * 7) 정해진 항목만 저장 (회원 글은 계정과 연결)
 */
export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    // 사람에게 안 보이는 칸이 채워졌다면 자동 프로그램 → 저장하지 않고 성공처럼 응답
    if (isHoneypotFilled(parsed.body)) {
      return jsonResponse({ ok: true, message: "글이 올라갔어요!" }, 201);
    }

    const result = postInputSchema.safeParse(parsed.body);
    if (!result.success) {
      return jsonResponse({ ok: false, message: firstIssueMessage(result.error) }, 400);
    }
    const { category, title, content } = result.data;

    const member = await getMember();
    const writer = await resolveWriter(member, result.data.nickname);
    if (!writer.ok) return jsonResponse({ ok: false, message: writer.message }, 400);
    const { nickname, userId } = writer;

    const problem = moderate([
      { label: "닉네임", value: nickname },
      { label: "제목", value: title },
      { label: "내용", value: content },
    ]);
    if (problem) return jsonResponse({ ok: false, message: problem }, 400);

    const allowed = await claimWriteSlot(getWriterHash(request.headers, member), "post");
    if (!allowed) {
      return jsonResponse(
        { ok: false, message: "글은 1분에 1개까지 올릴 수 있어요. 잠시 후 다시 시도해 주세요." },
        429,
      );
    }

    const { error } = await getAdminClient()
      .from("yorijori_posts")
      .insert({ nickname, category, title, content, user_id: userId });
    if (error) throw new Error(`yorijori_posts insert 실패: ${error.code || error.message || "unknown"}`);

    return jsonResponse({ ok: true, message: "글이 올라갔어요!" }, 201);
  } catch (error) {
    // 자세한 내용은 서버 로그에만 남기고, 화면에는 일반 문구만 보여요.
    console.error("[api/posts]", error instanceof Error ? error.message : "unknown error");
    return genericError();
  }
}
