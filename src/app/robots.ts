import type { MetadataRoute } from "next";

/** 학생 글 보호를 위해 검색 엔진 수집을 막아 두었어요. 공개하고 싶다면 allow: "/"로 바꾸세요. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
