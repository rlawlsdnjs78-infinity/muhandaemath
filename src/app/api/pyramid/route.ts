import { randomBytes, randomInt } from "node:crypto";

import { GAMES, MATCH_RULES } from "@/lib/games";
import { getMember, getWriterHash, resolveWriter } from "@/lib/members";
import { createRoom, getState, joinRoom, leaveRoom, startGame, submitAnswer } from "@/lib/pyramid/server";
import { moderate } from "@/lib/security/moderation";
import { claimWriteQuota } from "@/lib/security/rate-limit";
import { genericError, jsonResponse, readJsonBody } from "@/lib/security/request-guard";
import { firstIssueMessage, pyramidInputSchema, type PyramidInput } from "@/lib/security/validation";

/**
 * 온라인 대결 — 양팔 저울·수식 피라미드 공용 (POST /api/pyramid)
 * (주소의 pyramid는 처음 만든 대결 게임 이름이에요)
 *
 * action: create(방 만들기) · join(들어가기) · state(현재 상태) · start(시작) · answer(답 내기) · leave(나가기)
 * create·join·start에는 게임 종류(game: balance | pyramid)가 함께 와요.
 *
 * 검사 순서
 * 1) 같은 사이트 요청 · JSON · 크기 제한
 * 2) zod 입력값 검사 (게임 종류, 닉네임 1~12자, 방 코드 6자리, 토큰 형식, 답은 자연수 15개 이하)
 * 3) 방 만들기·들어가기: 허니팟, 회원 닉네임 확인(회원은 회원 닉네임으로, 그 밖에는 회원 닉네임과 겹치지 않게),
 *    닉네임 링크·개인정보·비속어, 횟수 제한(회원은 계정마다, 그 밖에는 IP 해시마다)
 * 4) 나머지: 참가자 비밀 토큰으로 확인 (데이터베이스에는 토큰 해시만 있어요)
 */

const GONE_MESSAGE = "방이 없어졌거나 방에서 나간 상태예요. 처음 화면으로 돌아갈게요.";

function gone() {
  return jsonResponse({ ok: false, gone: true, message: GONE_MESSAGE }, 404);
}

/** 허니팟에 걸린 자동 프로그램에는 진짜처럼 보이는 가짜 값을 돌려줘요. (저장 안 함) */
function fakeToken() {
  return randomBytes(32).toString("base64url");
}

async function handle(request: Request, input: PyramidInput) {
  switch (input.action) {
    case "create": {
      if (input.website?.trim()) {
        return jsonResponse({ ok: true, code: String(randomInt(0, 1_000_000)).padStart(6, "0"), token: fakeToken() }, 201);
      }
      const member = await getMember();
      const writer = await resolveWriter(member, input.nickname);
      if (!writer.ok) return jsonResponse({ ok: false, message: writer.message }, 400);
      const problem = moderate([{ label: "닉네임", value: writer.nickname }]);
      if (problem) return jsonResponse({ ok: false, message: problem }, 400);
      if (!(await claimWriteQuota(getWriterHash(request.headers, member), "room"))) {
        return jsonResponse({ ok: false, message: "방을 너무 많이 만들었어요. 잠시 후 다시 시도해 주세요." }, 429);
      }
      const { code, token } = await createRoom(input.game, writer.nickname, writer.userId);
      return jsonResponse({ ok: true, code, token }, 201);
    }

    case "join": {
      if (input.website?.trim()) return jsonResponse({ ok: true, code: input.code, token: fakeToken() }, 201);
      const member = await getMember();
      const writer = await resolveWriter(member, input.nickname);
      if (!writer.ok) return jsonResponse({ ok: false, message: writer.message }, 400);
      const problem = moderate([{ label: "닉네임", value: writer.nickname }]);
      if (problem) return jsonResponse({ ok: false, message: problem }, 400);
      if (!(await claimWriteQuota(getWriterHash(request.headers, member), "join"))) {
        return jsonResponse({ ok: false, message: "방 들어가기를 너무 많이 시도했어요. 1분 뒤에 다시 해 주세요." }, 429);
      }
      const { status, token } = await joinRoom(input.game, input.code, writer.nickname, writer.userId);
      switch (status) {
        case "ok":
          return jsonResponse({ ok: true, code: input.code, token }, 201);
        case "not_found":
          return jsonResponse({ ok: false, message: "방을 찾을 수 없어요. 방 코드를 다시 확인해 주세요." }, 404);
        case "other_game":
          return jsonResponse(
            {
              ok: false,
              message: `${GAMES[input.game].title} 방이 아니에요. 친구가 어떤 게임에서 방을 만들었는지 확인해 주세요.`,
            },
            409,
          );
        case "started":
          return jsonResponse({ ok: false, message: "이미 게임이 시작된 방이에요. 다음 판에 함께해요!" }, 409);
        case "full":
          return jsonResponse({ ok: false, message: `방이 꽉 찼어요. (최대 ${MATCH_RULES.maxPlayers}명)` }, 409);
        case "nickname_taken":
          return jsonResponse({ ok: false, message: "같은 닉네임이 이미 방에 있어요. 다른 닉네임을 써 주세요." }, 409);
      }
      throw new Error(`pyramid_join: 알 수 없는 결과 ${String(status)}`);
    }

    case "state": {
      const state = await getState(input.code, input.token);
      return state ? jsonResponse({ ok: true, state }, 200) : gone();
    }

    case "start": {
      const status = await startGame(input.game, input.code, input.token);
      switch (status) {
        case "ok":
          return jsonResponse({ ok: true }, 200);
        case "not_found":
          return gone();
        case "not_host":
          return jsonResponse({ ok: false, message: "방장만 게임을 시작할 수 있어요." }, 403);
        case "not_lobby":
          return jsonResponse({ ok: false, message: "이미 게임이 시작됐어요." }, 409);
        case "need_players":
          return jsonResponse({ ok: false, message: `${MATCH_RULES.minPlayers}명 이상 모여야 시작할 수 있어요.` }, 409);
      }
      throw new Error(`pyramid_start: 알 수 없는 결과 ${String(status)}`);
    }

    case "answer": {
      const { result, rank, points } = await submitAnswer(input.code, input.token, input.round, input.answers);
      switch (result) {
        case "correct":
          return jsonResponse({ ok: true, result, rank, points, message: `정답! ${rank}등 +${points}점` }, 200);
        case "already":
          return jsonResponse({ ok: true, result, rank, points, message: "이미 맞혔어요!" }, 200);
        case "wrong":
          return jsonResponse({ ok: true, result, message: "틀렸어요. 다시 확인해 보세요!" }, 200);
        case "closed":
          return jsonResponse({ ok: false, result, message: "이번 라운드는 끝났어요." }, 409);
        case "too_fast":
          return jsonResponse({ ok: false, result, message: "너무 빨리 눌렀어요. 잠깐 뒤에 다시 제출해 주세요." }, 429);
        case "not_found":
          return gone();
      }
      throw new Error(`pyramid_answer: 알 수 없는 결과 ${String(result)}`);
    }

    case "leave": {
      await leaveRoom(input.code, input.token);
      return jsonResponse({ ok: true }, 200);
    }
  }
}

export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const result = pyramidInputSchema.safeParse(parsed.body);
    if (!result.success) {
      return jsonResponse({ ok: false, message: firstIssueMessage(result.error) }, 400);
    }
    return await handle(request, result.data);
  } catch (error) {
    console.error("[api/pyramid]", error instanceof Error ? error.message : "unknown error");
    return genericError();
  }
}
