import { LIMITS } from "@/lib/limits";
import { moderate } from "@/lib/security/moderation";
import { nicknameField } from "@/lib/security/validation";

/**
 * 회원가입 때 자동으로 정하는 닉네임
 * - 구글 계정 A@gmail.com 이면 닉네임은 A (최대 12자, 닉네임에 못 쓰는 글자는 빼요)
 * - 비속어 등으로 쓸 수 없거나 남는 글자가 없으면 "학생"
 * - 다른 회원이 이미 쓰고 있으면 뒤에 숫자를 붙여요: A2, A3, … (12자를 넘지 않게 앞부분을 줄여요)
 */

export const FALLBACK_NICKNAME = "학생";
const MAX = LIMITS.nickname.max;

function isUsable(nickname: string): boolean {
  const parsed = nicknameField.safeParse(nickname);
  return parsed.success && parsed.data === nickname && moderate([{ label: "닉네임", value: nickname }]) === null;
}

/** 이메일의 @ 앞부분으로 만든 닉네임 (숫자를 붙이기 전) */
export function nicknameFromEmail(email: string | null | undefined): string {
  const local = (email ?? "").split("@")[0] ?? "";
  const cleaned = local
    .split("+")[0] // A+tag@gmail.com → A
    .replace(/[^A-Za-z0-9_.\-]/g, "")
    .slice(0, MAX)
    .replace(/^[._\-]+|[._\-]+$/g, "");
  return cleaned && isUsable(cleaned) ? cleaned : FALLBACK_NICKNAME;
}

/** 숫자를 붙인 닉네임: ("abcdefghijkl", 2) → "abcdefghijk2" */
export function withNumber(base: string, n: number): string {
  const suffix = String(n);
  return `${base.slice(0, MAX - suffix.length)}${suffix}`;
}

/**
 * 차례로 시도할 닉네임 목록: 그대로 → 2~9 → 무작위 4자리 숫자 5개
 * (random은 시험할 때 바꿀 수 있게 받아요)
 */
export function nicknameCandidates(base: string, random: () => number = Math.random): string[] {
  const list = [base];
  for (let n = 2; n <= 9; n += 1) list.push(withNumber(base, n));
  for (let i = 0; i < 5; i += 1) list.push(withNumber(base, 1000 + Math.floor(random() * 9000)));
  return [...new Set(list)].filter(isUsable);
}
