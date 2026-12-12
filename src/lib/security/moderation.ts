import "server-only";

import { ALLOWED_WORDS, BANNED_WORDS } from "./banned-words";

/**
 * 장난 글 방지 검사 (서버 전용)
 * - 비속어
 * - 링크(http, www, 도메인 주소)
 * - 개인정보로 보이는 내용(전화번호, 이메일, 주민등록번호)
 *
 * 어떤 단어에 걸렸는지는 알려 주지 않아요. (우회 시도를 어렵게 하기 위해)
 */

// 보이지 않는 글자(폭 없는 공백, 방향 제어 문자 등)
const INVISIBLE_CHARS = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g;

/** 검사용 정규화: 전각 문자 → 반각, 보이지 않는 글자 제거, 소문자 */
function normalizeForCheck(text: string): string {
  return text.normalize("NFKC").replace(INVISIBLE_CHARS, "").toLowerCase();
}

// ─────────────────────────────── 링크 ───────────────────────────────

const LINK_PATTERNS: RegExp[] = [
  /h\s*t\s*t\s*p/i, // http, https, "h t t p"
  /w\s*w\s*w\s*\./i, // www.
  /:\/\//, // 어떤 프로토콜이든 "://"
  // naver.com, abc . kr 처럼 흔한 도메인 (띄어 써도 잡아요)
  /\b[a-z0-9-]+\s*\.\s*(?:com|net|org|kr)\b/i,
  // 그 밖의 도메인 (영어 문장 "to. be"를 잘못 막지 않도록 붙여 쓴 경우만)
  /\b[a-z0-9-]{2,}\.(?:io|me|ly|gg|xyz|site|link|app|dev|co|to|be|info|biz|shop|tv|page|online)\b/i,
];

export function containsLink(text: string): boolean {
  const normalized = normalizeForCheck(text);
  return LINK_PATTERNS.some((pattern) => pattern.test(normalized));
}

// ─────────────────────────────── 개인정보 ───────────────────────────────

const PERSONAL_INFO_PATTERNS: RegExp[] = [
  // 휴대전화: 010-1234-5678, 010 1234 5678, 01012345678
  /(?<!\d)01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}(?!\d)/,
  // 지역번호 전화: 02-123-4567, 031-123-4567
  /(?<!\d)0\d{1,2}-\d{3,4}-\d{4}(?!\d)/,
  // 이메일
  /[a-z0-9._%+-]+\s*@\s*[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i,
  // 주민등록번호
  /(?<!\d)\d{6}\s*-\s*[1-4]\d{6}(?!\d)/,
];

export function containsPersonalInfo(text: string): boolean {
  const normalized = normalizeForCheck(text);
  return PERSONAL_INFO_PATTERNS.some((pattern) => pattern.test(normalized));
}

// ─────────────────────────────── 비속어 ───────────────────────────────

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
  "|": "l",
};

/** 한글·영문 글자만 남겨요. (숫자, 기호, 공백 제거) */
function lettersOnly(text: string): string {
  return text.replace(/[^\p{Script=Hangul}a-z]/gu, "");
}

function toLeet(text: string): string {
  return text.replace(/[013457@$!|]/g, (char) => LEET_MAP[char] ?? char);
}

const BANNED = BANNED_WORDS.map((word) => lettersOnly(normalizeForCheck(word))).filter(Boolean);
const ALLOWED = ALLOWED_WORDS.map((word) => lettersOnly(normalizeForCheck(word)))
  .filter(Boolean)
  // 긴 예외 단어부터 지워야 짧은 단어에 먼저 걸리지 않아요.
  .sort((a, b) => b.length - a.length);

/** 예외 단어를 구분 기호로 바꿔서, 그 부분은 검사에서 빠지게 해요. */
function removeAllowed(text: string): string {
  let result = text;
  for (const word of ALLOWED) result = result.split(word).join("|");
  return result;
}

function hit(candidate: string, minWordLength = 1): boolean {
  if (!candidate) return false;
  const target = removeAllowed(candidate);
  return BANNED.some((word) => word.length >= minWordLength && target.includes(word));
}

/**
 * 비속어 포함 여부
 * 1) 낱말마다 숫자·기호를 빼고 검사:            "시1발" → "시발"
 * 2) 한 글자씩 띄어 쓴 부분은 붙여서 검사:        "시 발" → "시발"
 * 3) 이웃한 두 낱말을 붙여서 3글자 이상 금지어 검사: "개 새끼" → "개새끼"
 *    (2글자 금지어는 "하시 발표" 같은 정상 문장을 잘못 막지 않도록 제외)
 */
export function containsBannedWord(text: string): boolean {
  const words = normalizeForCheck(text).split(/\s+/).filter(Boolean);

  for (const transform of [(w: string) => w, toLeet]) {
    const tokens = words.map((word) => lettersOnly(transform(word))).filter(Boolean);

    // 1) 낱말 하나씩
    if (tokens.some((token) => hit(token))) return true;

    // 2) 한 글자짜리 낱말이 이어지면 붙여서 검사
    let run = "";
    for (const token of [...tokens, ""]) {
      if ([...token].length === 1) {
        run += token;
        continue;
      }
      if ([...run].length >= 2 && hit(run)) return true;
      run = "";
    }

    // 3) 이웃한 두 낱말
    for (let i = 0; i < tokens.length - 1; i += 1) {
      if (hit(tokens[i] + tokens[i + 1], 3)) return true;
    }
  }
  return false;
}

// ─────────────────────────────── 종합 검사 ───────────────────────────────

export type ModerationField = { label: string; value: string };

/**
 * 문제가 있으면 학생에게 보여 줄 안내 문구를, 없으면 null을 돌려줘요.
 */
export function moderate(fields: ModerationField[]): string | null {
  for (const { label, value } of fields) {
    if (containsLink(value)) {
      return `${label}에 링크(http, www, 인터넷 주소)는 쓸 수 없어요.`;
    }
    if (containsPersonalInfo(value)) {
      return `${label}에 전화번호·이메일 같은 개인정보는 쓸 수 없어요.`;
    }
    if (containsBannedWord(value)) {
      return `${label}에 사용할 수 없는 표현이 있어요. 바르고 고운 말을 써 주세요.`;
    }
  }
  return null;
}
