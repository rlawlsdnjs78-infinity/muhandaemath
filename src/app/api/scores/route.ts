import { claimWriteSlot } from "@/lib/security/rate-limit";
import { getClientHash } from "@/lib/security/ip-hash";
import { moderate } from "@/lib/security/moderation";
import { genericError, jsonResponse, readJsonBody } from "@/lib/security/request-guard";
import { firstIssueMessage, isHoneypotFilled, scoreInputSchema } from "@/lib/security/validation";
import { getAdminClient } from "@/lib/supabase/admin-client";

/**
 * 게임 점수 저장 (POST /api/scores)
 *
 * 검사 순서
 * 1) 같은 사이트 요청 · JSON · 크기 제한
 * 2) 허니팟(함정 칸)
 * 3) zod 입력값 검사 (게임 종류 3개만, 게임별 점수 범위, 닉네임 1~12자)
 * 4) 닉네임 링크 · 개인정보 · 비속어
 * 5) 도배 방지 (10초에 1번)
 */
export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    if (isHoneypotFilled(parsed.body)) {
      return jsonResponse({ ok: true, message: "명예의 전당에 저장했어요!" }, 201);
    }

    const result = scoreInputSchema.safeParse(parsed.body);
    if (!result.success) {
      return jsonResponse({ ok: false, message: firstIssueMessage(result.error) }, 400);
    }
    const { game, nickname, score } = result.data;

    const problem = moderate([{ label: "닉네임", value: nickname }]);
    if (problem) return jsonResponse({ ok: false, message: problem }, 400);

    const allowed = await claimWriteSlot(getClientHash(request.headers), "score");
    if (!allowed) {
      return jsonResponse(
        { ok: false, message: "점수는 10초에 1번만 저장할 수 있어요. 잠시 후 다시 시도해 주세요." },
        429,
      );
    }

    const { error } = await getAdminClient().from("game_scores").insert({ game, nickname, score });
    if (error) throw new Error(`game_scores insert 실패: ${error.code || error.message || "unknown"}`);

    return jsonResponse({ ok: true, message: "명예의 전당에 저장했어요!" }, 201);
  } catch (error) {
    console.error("[api/scores]", error instanceof Error ? error.message : "unknown error");
    return genericError();
  }
}
