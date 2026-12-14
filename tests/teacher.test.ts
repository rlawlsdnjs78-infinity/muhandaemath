import { describe, expect, it } from "vitest";

import { isTeacherEmail, parseTeacherEmails } from "@/lib/teacher-emails";

describe("선생님 계정 확인", () => {
  it("쉼표로 여러 개, 대소문자·공백 무시", () => {
    const teachers = parseTeacherEmails(" Teacher@Gmail.com , second@school.kr ");
    expect([...teachers]).toEqual(["teacher@gmail.com", "second@school.kr"]);
    expect(isTeacherEmail("teacher@gmail.com", teachers)).toBe(true);
    expect(isTeacherEmail("TEACHER@gmail.com", teachers)).toBe(true);
    expect(isTeacherEmail("student@gmail.com", teachers)).toBe(false);
  });

  it("비어 있거나 이메일 모양이 아니면 아무도 선생님이 아니에요", () => {
    expect(parseTeacherEmails(undefined).size).toBe(0);
    expect(parseTeacherEmails("").size).toBe(0);
    expect(parseTeacherEmails("teacher, @gmail.com, a b@c.com").size).toBe(0);
    expect(isTeacherEmail("", parseTeacherEmails(""))).toBe(false);
    expect(isTeacherEmail(null, parseTeacherEmails("teacher@gmail.com"))).toBe(false);
  });

  it("이메일 일부만 같으면 선생님이 아니에요", () => {
    const teachers = parseTeacherEmails("teacher@gmail.com");
    expect(isTeacherEmail("teacher@gmail.com.evil.com", teachers)).toBe(false);
    expect(isTeacherEmail("xteacher@gmail.com", teachers)).toBe(false);
  });
});
