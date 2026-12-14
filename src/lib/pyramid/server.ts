import "server-only";

import { createHash, randomBytes, randomInt } from "node:crypto";

import { makeBalanceRound, type BalancePan, type BalanceScale } from "@/lib/balance/puzzle";
import { isOnlineGameId, MATCH_RULES, type OnlineGameId } from "@/lib/games";
import { makePyramidRound } from "@/lib/pyramid/puzzle";
import type { MatchAnswerResult, MatchPlayer, MatchState, MatchStatus } from "@/lib/pyramid/types";
import { getAdminClient } from "@/lib/supabase/admin-client";

/**
 * 온라인 대결 — 양팔 저울·수식 피라미드 공용 (서버 전용)
 * (파일·데이터베이스 이름의 pyramid는 처음 만든 대결 게임 이름이에요)
 *
 * - 참가자는 방에 들어올 때 서버가 만든 비밀 토큰(무작위 32바이트)을 받아요.
 *   데이터베이스에는 토큰의 SHA-256 해시만 저장해요.
 * - 게임 진행·순위·점수는 데이터베이스 함수(supabase/schema.sql의 pyramid_*)가 처리해요.
 * - 방 코드는 crypto.randomInt로 만든 숫자 6자리예요.
 */

export function newPlayerToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function newRoomCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

async function callRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getAdminClient().rpc(name, args);
  if (error) throw new Error(`${name} 실패: ${error.code || error.message || "unknown"}`);
  return data as T;
}

/** userId: 로그인한 회원이면 계정 id (대결이 끝나면 명예의 전당 기록이 계정과 연결돼요) */
export async function createRoom(
  game: OnlineGameId,
  nickname: string,
  userId: string | null,
): Promise<{ code: string; token: string }> {
  const token = newPlayerToken();
  const tokenHash = hashToken(token);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = newRoomCode();
    const created = await callRpc<boolean>("pyramid_create_room", {
      p_code: code,
      p_nickname: nickname,
      p_token_hash: tokenHash,
      p_user_id: userId,
      p_game: game,
    });
    if (created === true) return { code, token };
  }
  throw new Error("pyramid_create_room 실패: 빈 방 코드를 찾지 못함");
}

export type JoinStatus = "ok" | "not_found" | "other_game" | "started" | "full" | "nickname_taken";

export async function joinRoom(
  game: OnlineGameId,
  code: string,
  nickname: string,
  userId: string | null,
): Promise<{ status: JoinStatus; token: string | null }> {
  const token = newPlayerToken();
  const status = await callRpc<JoinStatus>("pyramid_join", {
    p_code: code,
    p_nickname: nickname,
    p_token_hash: hashToken(token),
    p_user_id: userId,
    p_game: game,
  });
  return { status, token: status === "ok" ? token : null };
}

export type StartStatus = "ok" | "not_found" | "not_host" | "not_lobby" | "need_players";

/** 라운드별 문제를 미리 만들어 두고, 라운드가 시작될 때 하나씩 공개해요. */
export function makeRounds(game: OnlineGameId): unknown[] {
  return Array.from({ length: MATCH_RULES.rounds }, (_, index) =>
    game === "balance" ? makeBalanceRound(index + 1) : makePyramidRound(index + 1),
  );
}

export async function startGame(game: OnlineGameId, code: string, token: string): Promise<StartStatus> {
  return callRpc<StartStatus>("pyramid_start", {
    p_code: code,
    p_token_hash: hashToken(token),
    p_rounds: makeRounds(game),
    p_game: game,
  });
}

const STATUSES: readonly MatchStatus[] = ["lobby", "playing", "finished"];

const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const numOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

function toPan(value: unknown): BalancePan {
  const pan = record(value);
  return { counts: Array.isArray(pan.counts) ? pan.counts.map(num) : [], weight: num(pan.weight) };
}

function toScales(value: unknown): BalanceScale[] | null {
  if (!Array.isArray(value)) return null;
  return value.map((scale) => ({ left: toPan(record(scale).left), right: toPan(record(scale).right) }));
}

/** 데이터베이스가 준 값 중에서 화면에 필요한 항목만 골라 담아요. */
function toState(raw: Record<string, unknown>): MatchState {
  const players = Array.isArray(raw.players) ? (raw.players as Record<string, unknown>[]) : [];
  const status = STATUSES.includes(raw.status as MatchStatus) ? (raw.status as MatchStatus) : "finished";
  return {
    now: num(raw.now),
    code: String(raw.code ?? ""),
    game: isOnlineGameId(raw.game) ? raw.game : "pyramid",
    status,
    meId: num(raw.meId),
    isHost: raw.isHost === true,
    round: num(raw.round),
    totalRounds: num(raw.totalRounds),
    roundSeconds: num(raw.roundSeconds),
    breakSeconds: num(raw.breakSeconds),
    maxPlayers: num(raw.maxPlayers),
    roundStartsAt: numOrNull(raw.roundStartsAt),
    roundClosedAt: numOrNull(raw.roundClosedAt),
    cells: Array.isArray(raw.cells) ? (raw.cells as unknown[]).map(numOrNull) : null,
    scales: toScales(raw.scales),
    solution: Array.isArray(raw.solution) ? (raw.solution as unknown[]).map(num) : null,
    players: players.map(
      (player): MatchPlayer => ({
        id: num(player.id),
        nickname: String(player.nickname ?? ""),
        score: num(player.score),
        isHost: player.isHost === true,
        isMe: player.isMe === true,
        connected: player.connected === true,
        left: player.left === true,
        rank: numOrNull(player.rank),
        points: numOrNull(player.points),
      }),
    ),
  };
}

export async function getState(code: string, token: string): Promise<MatchState | null> {
  const raw = await callRpc<Record<string, unknown> | null>("pyramid_state", {
    p_code: code,
    p_token_hash: hashToken(token),
  });
  return raw && typeof raw === "object" ? toState(raw) : null;
}

export async function submitAnswer(
  code: string,
  token: string,
  round: number,
  answers: number[],
): Promise<{ result: MatchAnswerResult; rank: number | null; points: number | null }> {
  const raw = await callRpc<Record<string, unknown> | null>("pyramid_answer", {
    p_code: code,
    p_token_hash: hashToken(token),
    p_round: round,
    p_answers: answers,
  });
  const results: MatchAnswerResult[] = ["correct", "wrong", "already", "closed", "too_fast", "not_found"];
  const result = results.includes(raw?.result as MatchAnswerResult) ? (raw?.result as MatchAnswerResult) : "closed";
  return { result, rank: numOrNull(raw?.rank), points: numOrNull(raw?.points) };
}

export async function leaveRoom(code: string, token: string): Promise<void> {
  await callRpc<null>("pyramid_leave", { p_code: code, p_token_hash: hashToken(token) });
}
