import { LIMITS, NICKNAME_STORAGE_KEY } from "./limits";

/** 지난번에 쓴 닉네임을 이 기기(브라우저) 안에만 기억해요. 서버로 보내지 않아요. */
export function readSavedNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return (window.localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "").slice(0, LIMITS.nickname.max);
  } catch {
    return "";
  }
}

export function saveNickname(nickname: string): void {
  try {
    window.localStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
  } catch {
    /* 저장소를 못 쓰는 브라우저면 무시 */
  }
}
