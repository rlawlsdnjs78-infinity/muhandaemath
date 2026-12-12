import "server-only";

import { NextResponse } from "next/server";

import { GENERIC_ERROR_MESSAGE } from "@/lib/limits";

/**
 * 쓰기 요청(POST) 공통 검사
 * - 같은 사이트에서 보낸 요청인지(Origin, Sec-Fetch-Site) 확인
 * - JSON 형식만 허용
 * - 요청 크기 제한
 */

export const MAX_BODY_BYTES = 16 * 1024;

export type ApiBody = { ok: boolean; message?: string };

export function jsonResponse<T extends ApiBody>(body: T, status: number): NextResponse<T> {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function genericError(status = 500): NextResponse<ApiBody> {
  return jsonResponse({ ok: false, message: GENERIC_ERROR_MESSAGE }, status);
}

function isSameOrigin(request: Request): boolean {
  // 브라우저가 자동으로 붙이는 헤더 (다른 사이트에서 몰래 보낸 요청이면 'cross-site')
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;

  const origin = request.headers.get("origin");
  if (!origin) return false;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;

  try {
    return new URL(origin).host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}

export type ParsedBody =
  | { ok: true; body: unknown }
  | { ok: false; response: NextResponse<ApiBody> };

export async function readJsonBody(request: Request): Promise<ParsedBody> {
  const badRequest = (status: number, message: string) => ({
    ok: false as const,
    response: jsonResponse({ ok: false, message }, status),
  });

  if (!isSameOrigin(request)) {
    return badRequest(403, "잘못된 요청이에요. 페이지를 새로고침한 뒤 다시 시도해 주세요.");
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return badRequest(415, "잘못된 요청이에요. 페이지를 새로고침한 뒤 다시 시도해 주세요.");
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return badRequest(413, "보낸 내용이 너무 길어요.");
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return badRequest(400, "요청 형식이 올바르지 않아요.");
  }
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    return badRequest(413, "보낸 내용이 너무 길어요.");
  }

  try {
    const body: unknown = JSON.parse(text);
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return badRequest(400, "요청 형식이 올바르지 않아요.");
    }
    return { ok: true, body };
  } catch {
    return badRequest(400, "요청 형식이 올바르지 않아요.");
  }
}
