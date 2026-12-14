import { describe, expect, it } from "vitest";

import { LIMITS } from "@/lib/limits";
import { noticeInputSchema } from "@/lib/security/validation";

describe("공지 작성 요청 검사", () => {
  it("제목·내용·중요 공지 여부를 받고 앞뒤 공백을 정리해요", () => {
    const result = noticeInputSchema.safeParse({ title: "  다음 주 안내 ", content: " 수업은 $x^2$ 부터 ", isPinned: true });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("다음 주 안내");
      expect(result.data.content).toBe("수업은 $x^2$ 부터");
      expect(result.data.isPinned).toBe(true);
    }
  });

  it("빈 값·너무 긴 값은 거부", () => {
    expect(noticeInputSchema.safeParse({ title: "  ", content: "내용", isPinned: false }).success).toBe(false);
    expect(noticeInputSchema.safeParse({ title: "제목", content: "", isPinned: false }).success).toBe(false);
    const longTitle = "가".repeat(LIMITS.noticeTitle.max + 1);
    expect(noticeInputSchema.safeParse({ title: longTitle, content: "내용", isPinned: false }).success).toBe(false);
    const longContent = "가".repeat(LIMITS.noticeContent.max + 1);
    expect(noticeInputSchema.safeParse({ title: "제목", content: longContent, isPinned: false }).success).toBe(false);
    const maxContent = "가".repeat(LIMITS.noticeContent.max);
    expect(noticeInputSchema.safeParse({ title: "제목", content: maxContent, isPinned: false }).success).toBe(true);
  });

  it("중요 공지 여부는 참/거짓만, 다른 항목(숨김·날짜)은 거부", () => {
    expect(noticeInputSchema.safeParse({ title: "제목", content: "내용", isPinned: "yes" }).success).toBe(false);
    expect(noticeInputSchema.safeParse({ title: "제목", content: "내용" }).success).toBe(false);
    expect(
      noticeInputSchema.safeParse({ title: "제목", content: "내용", isPinned: false, is_hidden: true }).success,
    ).toBe(false);
    expect(
      noticeInputSchema.safeParse({ title: "제목", content: "내용", isPinned: false, created_at: "2020-01-01" }).success,
    ).toBe(false);
  });

  it("가장 긴 공지도 요청 크기 제한(16KB) 안에 들어가요", () => {
    const body = JSON.stringify({
      title: "가".repeat(LIMITS.noticeTitle.max),
      content: "가".repeat(LIMITS.noticeContent.max),
      isPinned: true,
    });
    expect(new TextEncoder().encode(body).byteLength).toBeLessThanOrEqual(16 * 1024);
  });
});
