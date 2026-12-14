/**
 * 미니게임 공통 설정 (브라우저·서버 모두 사용)
 *
 * 점수 범위는 서버 검사(src/lib/security/validation.ts)와
 * 데이터베이스 제약조건(supabase/schema.sql의 game_scores_score_range)에도
 * 똑같이 들어 있어요. 범위를 바꿀 때는 함께 고쳐 주세요.
 */

/** 화면에 보여 주는 순서이기도 해요. (헤더 미니게임 메뉴·게임 고르기 탭·명예의 전당) */
export const GAME_IDS = ["prime_factor", "balance", "pyramid"] as const;
export type GameId = (typeof GAME_IDS)[number];

/** 각자 접속해서 겨루는 온라인 대결 게임 (방 코드로 모여요) */
export const ONLINE_GAME_IDS = ["balance", "pyramid"] as const;
export type OnlineGameId = (typeof ONLINE_GAME_IDS)[number];

/**
 * 브라우저가 /api/scores로 점수를 저장할 수 있는 게임 (혼자 하는 게임)
 * 온라인 대결(양팔 저울·수식 피라미드)은 서버가 대결 결과를 직접 계산해서 저장하므로 여기에 없어요.
 */
export const SUBMITTABLE_GAME_IDS = ["prime_factor"] as const;
export type SubmittableGameId = (typeof SUBMITTABLE_GAME_IDS)[number];

export type GameInfo = {
  id: GameId;
  title: string;
  shortTitle: string;
  emoji: string;
  /** single: 혼자 하는 게임(솔로), multi: 각자 접속해서 하는 온라인 대결(멀티) */
  mode: "single" | "multi";
  description: string;
  howToPlay: string[];
  /** 점수 뒤에 붙는 단위 */
  unit: string;
  minScore: number;
  maxScore: number;
  /** 점수가 이 값의 배수여야 해요 */
  scoreStep: number;
};

/** 스피드 소인수분해 */
export const PRIME_FACTOR_SECONDS = 60;
/** 건너뛰기를 누르면 줄어드는 시간(초) */
export const PRIME_FACTOR_SKIP_PENALTY = 3;

/**
 * 온라인 대결 규칙 (양팔 저울·수식 피라미드 공통)
 * 데이터베이스(supabase/schema.sql의 pyramid_rooms 기본값, pyramid_answer 함수)와 같은 값이에요.
 */
export const MATCH_RULES = {
  rounds: 5,
  roundSeconds: 60,
  countdownSeconds: 3,
  breakSeconds: 5,
  minPlayers: 2,
  maxPlayers: 8,
  /** 라운드 순위별 점수: 1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점 */
  points: [3, 2, 1],
} as const;

export const GAMES: Record<GameId, GameInfo> = {
  prime_factor: {
    id: "prime_factor",
    title: "스피드 소인수분해",
    shortTitle: "스피드 소인수분해",
    emoji: "⚡",
    mode: "single",
    description: "60초 동안 나오는 수를 최대한 많이 소인수분해해요!",
    howToPlay: [
      "화면의 수를 소수들의 곱으로 나타내요. 예: 12 = 2×2×3",
      "× 버튼으로 소수를 이어 쓰고, 같은 소수는 ^로 거듭제곱해도 돼요. 예: 2^2×3",
      "많이 맞힐수록 수가 커져요. 어려우면 건너뛰기(시간 3초 줄어듦)!",
    ],
    unit: "개",
    minScore: 1,
    maxScore: 60,
    scoreStep: 1,
  },
  balance: {
    id: "balance",
    title: "양팔 저울",
    shortTitle: "양팔 저울",
    emoji: "⚖️",
    mode: "multi",
    description: "친구들과 각자 휴대폰으로, 평형을 이룬 저울을 보고 상자의 무게를 누가 먼저 찾나 겨뤄요!",
    howToPlay: [
      "한 명이 방을 만들고, 친구들은 6자리 방 코드로 들어와요. (2~8명)",
      "저울은 언제나 평형이에요. 양쪽 무게가 같아지는 상자 ■ 하나의 무게를 찾아 제출해요.",
      "마지막 5라운드는 저울 2개로 ■와 ● 두 가지 무게를 모두 찾아요!",
      "라운드마다 1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점! 5라운드 합계로 순위를 정해요.",
    ],
    unit: "점",
    minScore: 1,
    maxScore: MATCH_RULES.rounds * MATCH_RULES.points[0],
    scoreStep: 1,
  },
  pyramid: {
    id: "pyramid",
    title: "수식 피라미드",
    shortTitle: "수식 피라미드",
    emoji: "🔺",
    mode: "multi",
    description: "친구들과 각자 휴대폰으로 같은 피라미드를 누가 먼저 완성하나 겨뤄요!",
    howToPlay: [
      "한 명이 방을 만들고, 친구들은 6자리 방 코드로 들어와요. (2~8명)",
      "위 칸은 바로 아래 두 칸을 더한 값이에요. 빈칸을 모두 채워 제출해요.",
      "라운드마다 1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점! 5라운드 합계로 순위를 정해요.",
    ],
    unit: "점",
    minScore: 1,
    maxScore: MATCH_RULES.rounds * MATCH_RULES.points[0],
    scoreStep: 1,
  },
};

export function isGameId(value: unknown): value is GameId {
  return typeof value === "string" && (GAME_IDS as readonly string[]).includes(value);
}

export function isOnlineGameId(value: unknown): value is OnlineGameId {
  return typeof value === "string" && (ONLINE_GAME_IDS as readonly string[]).includes(value);
}

/** 게임별로 나올 수 있는 점수인지 확인해요. */
export function isValidScore(game: GameId, score: number): boolean {
  const rule = GAMES[game];
  return (
    Number.isInteger(score) &&
    score >= rule.minScore &&
    score <= rule.maxScore &&
    score % rule.scoreStep === 0
  );
}
