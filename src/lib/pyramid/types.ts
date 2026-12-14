/**
 * 온라인 대결(양팔 저울·수식 피라미드): 서버가 화면에 보내 주는 상태 (브라우저·서버 공용)
 * 폴더 이름이 pyramid인 것은 처음 만든 대결 게임이 수식 피라미드라서예요.
 */

import type { BalanceScale } from "@/lib/balance/puzzle";
import type { OnlineGameId } from "@/lib/games";

export type MatchPlayer = {
  id: number;
  nickname: string;
  score: number;
  isHost: boolean;
  isMe: boolean;
  /** 최근 10초 안에 연락이 있었는지 */
  connected: boolean;
  /** 대결 도중 나갔는지 */
  left: boolean;
  /** 이번 라운드에 맞힌 순위와 받은 점수 (아직 못 맞혔으면 null) */
  rank: number | null;
  points: number | null;
};

export type MatchStatus = "lobby" | "playing" | "finished";

export type MatchState = {
  /** 서버 시각 (밀리초) — 브라우저 시계와의 차이를 맞추는 데 써요 */
  now: number;
  code: string;
  game: OnlineGameId;
  status: MatchStatus;
  meId: number;
  isHost: boolean;
  round: number;
  totalRounds: number;
  roundSeconds: number;
  breakSeconds: number;
  maxPlayers: number;
  roundStartsAt: number | null;
  roundClosedAt: number | null;
  /** 수식 피라미드 문제 (라운드가 시작된 뒤에만, null 칸은 빈칸) */
  cells: (number | null)[] | null;
  /** 양팔 저울 문제 (라운드가 시작된 뒤에만) */
  scales: BalanceScale[] | null;
  /** 정답 (라운드가 끝난 뒤에만) — 피라미드는 모든 칸, 저울은 [■ 무게, ● 무게] */
  solution: number[] | null;
  players: MatchPlayer[];
};

export type MatchAnswerResult = "correct" | "wrong" | "already" | "closed" | "too_fast" | "not_found";
