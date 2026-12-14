import { describe, expect, it } from "vitest";

import { FALLBACK_NICKNAME, nicknameCandidates, nicknameFromEmail, withNumber } from "@/lib/auto-nickname";

describe("이메일 아이디로 닉네임 만들기", () => {
  it("@ 앞부분이 닉네임이 돼요", () => {
    expect(nicknameFromEmail("mathking@gmail.com")).toBe("mathking");
    expect(nicknameFromEmail("Kim.Su-Ji_7@gmail.com")).toBe("Kim.Su-Ji_7");
  });

  it("12자를 넘으면 앞 12자만, +태그는 빼요", () => {
    expect(nicknameFromEmail("abcdefghijklmnop@gmail.com")).toBe("abcdefghijkl");
    expect(nicknameFromEmail("pythagoras+school@gmail.com")).toBe("pythagoras");
  });

  it("못 쓰는 글자는 빼고, 앞뒤 기호도 정리해요", () => {
    expect(nicknameFromEmail("a!b#c@example.com")).toBe("abc");
    expect(nicknameFromEmail("..ab..@example.com")).toBe("ab");
  });

  it("남는 글자가 없거나 이메일이 없으면 '학생'", () => {
    expect(nicknameFromEmail("!!!@example.com")).toBe(FALLBACK_NICKNAME);
    expect(nicknameFromEmail(null)).toBe(FALLBACK_NICKNAME);
    expect(nicknameFromEmail("")).toBe(FALLBACK_NICKNAME);
  });

  it("전화번호처럼 보이면 '학생'", () => {
    expect(nicknameFromEmail("01012345678@gmail.com")).toBe(FALLBACK_NICKNAME);
  });

  it("겹치면 숫자를 붙이고, 12자를 넘지 않아요", () => {
    expect(withNumber("mathking", 2)).toBe("mathking2");
    expect(withNumber("abcdefghijkl", 2)).toBe("abcdefghijk2");
    expect(withNumber("abcdefghijkl", 1234)).toBe("abcdefgh1234");
    const list = nicknameCandidates("mathking", () => 0.5);
    expect(list.slice(0, 3)).toEqual(["mathking", "mathking2", "mathking3"]);
    expect(list).toContain("mathking5500");
    expect(new Set(list).size).toBe(list.length);
    expect(list.every((name) => name.length <= 12)).toBe(true);
  });
});
