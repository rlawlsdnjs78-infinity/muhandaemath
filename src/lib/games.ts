/**
 * 미니게임 공통 설정 (브라우저·서버 모두 사용)
 *
 * 점수 범위는 서버 검사(src/app/api/scores/route.ts)와
 * 데이터베이스 제약조건(supabase/schema.sql의 game_scores_score_range)에도
 * 똑같이 들어 있어요. 범위를 바꿀 때는 세 곳을 함께 고쳐 주세요.
 */

export const GAME_IDS = ["speed_quiz", "number_guess", "equation_fill"] as const;
export type GameId = (typeof GAME_IDS)[number];

export type GameInfo = {
  id: GameId;
  title: string;
  shortTitle: string;
  emoji: string;
  description: string;
  howToPlay: string[];
  /** 점수 뒤에 붙는 단위 */
  unit: string;
  minScore: number;
  maxScore: number;
  /** 점수가 이 값의 배수여야 해요 */
  scoreStep: number;
};

export const SPEED_QUIZ_SECONDS = 60;
export const EQUATION_LIVES = 3;
export const NUMBER_GUESS_MAX = 100;

export const GAMES: Record<GameId, GameInfo> = {
  speed_quiz: {
    id: "speed_quiz",
    title: "사칙연산 스피드 퀴즈",
    shortTitle: "스피드 퀴즈",
    emoji: "⚡",
    description: "60초 동안 사칙연산 문제를 최대한 많이 맞혀요!",
    howToPlay: [
      "60초 안에 최대한 많은 문제를 풀어요.",
      "숫자 버튼(또는 키보드)으로 답을 입력하고 확인을 눌러요.",
      "많이 맞힐수록 문제가 조금씩 어려워져요.",
    ],
    unit: "문제",
    minScore: 1,
    maxScore: 100,
    scoreStep: 1,
  },
  number_guess: {
    id: "number_guess",
    title: "숫자 맞히기",
    shortTitle: "숫자 맞히기",
    emoji: "🎯",
    description: "1~100 사이의 비밀 숫자를 '크다/작다' 힌트로 맞혀요!",
    howToPlay: [
      "컴퓨터가 1부터 100 사이의 숫자 하나를 숨겨요.",
      "숫자를 말하면 '더 커요/더 작아요' 힌트를 줘요.",
      "적은 횟수로 맞힐수록 점수가 높아요. (1번 100점, 2번 90점 …)",
    ],
    unit: "점",
    minScore: 10,
    maxScore: 100,
    scoreStep: 10,
  },
  equation_fill: {
    id: "equation_fill",
    title: "등식 완성",
    shortTitle: "등식 완성",
    emoji: "🧩",
    description: "빈칸에 들어갈 숫자나 연산 기호를 골라 등식을 완성해요!",
    howToPlay: [
      "빈칸(?)에 들어갈 알맞은 숫자나 기호를 4개 중에서 골라요.",
      "목숨은 3개! 틀리면 하나씩 줄어들어요.",
      "단계가 올라가면 연산 순서(× ÷ 먼저!)도 생각해야 해요.",
    ],
    unit: "문제",
    minScore: 1,
    maxScore: 200,
    scoreStep: 1,
  },
};

export function isGameId(value: unknown): value is GameId {
  return typeof value === "string" && (GAME_IDS as readonly string[]).includes(value);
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

/** 숫자 맞히기: 시도 횟수 → 점수 (1번 100점, 2번 90점, … 10번 이상 10점) */
export function numberGuessScore(attempts: number): number {
  return Math.max(10, 110 - attempts * 10);
}
