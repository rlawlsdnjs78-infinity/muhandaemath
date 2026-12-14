import "server-only";

import { z } from "zod";

import { isValidScore, ONLINE_GAME_IDS, SUBMITTABLE_GAME_IDS } from "@/lib/games";
import { LIMITS, POST_CATEGORIES } from "@/lib/limits";

/**
 * 서버 입력값 검사 (zod)
 * 브라우저의 검사는 편의를 위한 것일 뿐, 저장 여부는 항상 여기서 결정해요.
 */

// 줄바꿈·탭을 뺀 제어 문자
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
// 폭 없는 공백, 글자 방향을 뒤집는 문자 등 눈에 안 보이는 문자
const INVISIBLE_CHARS = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ﻿ﾠ]/g;

function cleanSingleLine(value: string): string {
  return value
    .normalize("NFC")
    .replace(INVISIBLE_CHARS, "")
    .replace(/[\r\n\t]/g, " ")
    .replace(CONTROL_CHARS, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

function cleanMultiLine(value: string): string {
  return value
    .normalize("NFC")
    .replace(INVISIBLE_CHARS, "")
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARS, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function textField(
  label: string,
  limit: { min: number; max: number },
  clean: (value: string) => string,
) {
  const required = `${label}을 입력해 주세요.`;
  const tooLong = `${label}은 ${limit.max}자 이내로 써 주세요.`;
  return (
    z
      .string({ error: required })
      // 정리하기 전에도 지나치게 긴 값은 바로 거부해요.
      .max(limit.max * 3, tooLong)
      .transform(clean)
      .pipe(z.string().min(limit.min, required).max(limit.max, tooLong))
  );
}

/** 닉네임: 1~12자, 한글·영문·숫자·공백·_ . - 만 허용 */
export const nicknameField = textField("닉네임", LIMITS.nickname, cleanSingleLine).pipe(
  z
    .string()
    .regex(
      /^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 _.\-]+$/,
      "닉네임에는 한글, 영문, 숫자, 공백, _ . - 만 쓸 수 있어요.",
    ),
);

/** 허니팟: 사람에게는 안 보이는 칸. 정상 사용자는 항상 빈 값이에요. */
const honeypotField = z.string().max(500).optional();

export const postInputSchema = z
  .object({
    nickname: nicknameField,
    category: z.enum(POST_CATEGORIES, { error: "분류(문제/질문/아이디어)를 골라 주세요." }),
    title: textField("제목", LIMITS.title, cleanSingleLine),
    content: textField("내용", LIMITS.content, cleanMultiLine),
    website: honeypotField,
  })
  // 정해진 항목 외의 값(예: teacher_comment, is_hidden)이 오면 거부
  .strict();

export const scoreInputSchema = z
  .object({
    // 온라인 대결(수식 피라미드) 점수는 서버가 직접 저장하므로 여기서는 받지 않아요.
    game: z.enum(SUBMITTABLE_GAME_IDS, { error: "알 수 없는 게임이에요." }),
    nickname: nicknameField,
    score: z.number({ error: "점수가 올바르지 않아요." }).int("점수가 올바르지 않아요."),
    website: honeypotField,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!isValidScore(value.game, value.score)) {
      ctx.addIssue({
        code: "custom",
        path: ["score"],
        message: "이 게임에서 나올 수 없는 점수라 저장할 수 없어요.",
      });
    }
  });

/** 온라인 대결 방 코드: 숫자 6자리 (띄어쓰기는 지워요) */
const roomCodeField = z
  .string({ error: "방 코드를 입력해 주세요." })
  .max(20, "방 코드는 숫자 6자리예요.")
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "방 코드는 숫자 6자리예요."));

/** 참가자 비밀 토큰 (서버가 만든 32바이트 무작위 값) */
const playerTokenField = z
  .string({ error: "다시 방에 들어와 주세요." })
  .regex(/^[A-Za-z0-9_-]{43}$/, "다시 방에 들어와 주세요.");

/**
 * 온라인 대결 게임 종류 (양팔 저울·수식 피라미드)
 * 게임 종류를 보내지 않는 예전 화면(배포 전에 열어 둔 창)은 수식 피라미드로 봐요.
 */
const onlineGameField = z.enum(ONLINE_GAME_IDS, { error: "알 수 없는 게임이에요." }).default("pyramid");

/** 답 개수 최대값 (수식 피라미드 5줄의 빈칸 수) */
const MAX_MATCH_ANSWERS = 15;

/**
 * 온라인 대결 (POST /api/pyramid)
 * - create·join·start에는 게임 종류(game)가 함께 와요.
 */
export const pyramidInputSchema = z.discriminatedUnion(
  "action",
  [
    z
      .object({ action: z.literal("create"), game: onlineGameField, nickname: nicknameField, website: honeypotField })
      .strict(),
    z
      .object({
        action: z.literal("join"),
        game: onlineGameField,
        code: roomCodeField,
        nickname: nicknameField,
        website: honeypotField,
      })
      .strict(),
    z.object({ action: z.literal("state"), code: roomCodeField, token: playerTokenField }).strict(),
    z
      .object({ action: z.literal("start"), game: onlineGameField, code: roomCodeField, token: playerTokenField })
      .strict(),
    z
      .object({
        action: z.literal("answer"),
        code: roomCodeField,
        token: playerTokenField,
        round: z.number({ error: "라운드가 올바르지 않아요." }).int().min(1).max(10),
        answers: z
          .array(
            z
              .number({ error: "빈칸에는 숫자만 쓸 수 있어요." })
              .int("빈칸에는 자연수만 쓸 수 있어요.")
              .min(0, "빈칸에는 자연수만 쓸 수 있어요.")
              .max(99999, "숫자가 너무 커요."),
            { error: "빈칸을 모두 채워 주세요." },
          )
          .min(1, "빈칸을 모두 채워 주세요.")
          .max(MAX_MATCH_ANSWERS, "빈칸을 모두 채워 주세요."),
      })
      .strict(),
    z.object({ action: z.literal("leave"), code: roomCodeField, token: playerTokenField }).strict(),
  ],
  { error: "요청 형식이 올바르지 않아요. 페이지를 새로고침해 주세요." },
);

/**
 * 내 계정 (POST /api/account)
 * - nickname: 닉네임 정하기(회원가입 마무리)·바꾸기. 처음 정할 때는 안내 동의(agree: true)가 필요해요.
 * - logout: 로그아웃 / delete: 회원 탈퇴
 */
export const accountInputSchema = z.discriminatedUnion(
  "action",
  [
    // 회원가입 마무리: 학생이 정한 닉네임 + 동의 체크
    z
      .object({
        action: z.literal("signup"),
        nickname: nicknameField,
        agree: z.literal(true, { error: "선생님의 설명을 들었다면 체크해 주세요." }),
      })
      .strict(),
    z.object({ action: z.literal("nickname"), nickname: nicknameField }).strict(),
    z.object({ action: z.literal("logout") }).strict(),
    z.object({ action: z.literal("delete") }).strict(),
  ],
  { error: "요청 형식이 올바르지 않아요. 페이지를 새로고침해 주세요." },
);

/** 공지 작성 (선생님만): 제목·내용·중요 공지 여부만 받아요. */
export const noticeInputSchema = z
  .object({
    title: textField("제목", LIMITS.noticeTitle, cleanSingleLine),
    content: textField("내용", LIMITS.noticeContent, cleanMultiLine),
    isPinned: z.boolean({ error: "요청 형식이 올바르지 않아요." }),
  })
  .strict();

export type PostInput = z.infer<typeof postInputSchema>;
export type NoticeInput = z.infer<typeof noticeInputSchema>;
export type ScoreInput = z.infer<typeof scoreInputSchema>;
export type PyramidInput = z.infer<typeof pyramidInputSchema>;
export type AccountInput = z.infer<typeof accountInputSchema>;

/**
 * 검사 실패 시 학생에게 보여 줄 첫 번째 안내 문구.
 * zod가 만든 기본 영어 문구(내부 구조가 드러날 수 있음)는 쓰지 않아요.
 */
export function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (
    !issue ||
    issue.code === "unrecognized_keys" ||
    (issue.code === "invalid_type" && issue.path.length === 0)
  ) {
    return "요청 형식이 올바르지 않아요. 페이지를 새로고침해 주세요.";
  }
  // 우리가 직접 쓴 한국어 문구만 보여 줘요.
  return /[가-힣]/.test(issue.message) ? issue.message : "입력한 내용을 다시 확인해 주세요.";
}

/** 허니팟 칸이 채워져 있으면 자동 프로그램으로 판단해요. */
export function isHoneypotFilled(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return false;
  const value = (body as Record<string, unknown>).website;
  return typeof value === "string" && value.trim() !== "";
}
