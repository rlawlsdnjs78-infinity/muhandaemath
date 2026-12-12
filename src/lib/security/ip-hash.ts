import "server-only";

import { createHash, createHmac } from "node:crypto";

/**
 * IP 주소를 그대로 저장하지 않고, 비밀 키로 만든 해시값(HMAC-SHA256)으로 바꿔요.
 * - IPv4 주소는 경우의 수가 적어서 그냥 SHA-256만 쓰면 쉽게 되돌릴 수 있어요.
 *   그래서 서버만 아는 비밀 키(IP_HASH_SECRET)를 섞어서 해시해요.
 * - IP_HASH_SECRET이 비어 있으면 SUPABASE_SECRET_KEY에서 별도의 키를 만들어 써요.
 */

function getHashKey(): Buffer {
  const dedicated = process.env.IP_HASH_SECRET;
  if (dedicated && dedicated.length >= 16) return Buffer.from(dedicated, "utf8");

  const fallback = process.env.SUPABASE_SECRET_KEY;
  if (fallback) {
    // 비밀 키를 그대로 쓰지 않고, 용도를 붙여 새로운 키로 바꿔서 사용
    return createHash("sha256").update(`infinity-math:ip-hash:${fallback}`).digest();
  }
  throw new Error("IP 해시용 비밀 키가 설정되지 않았어요.");
}

/** IPv6는 같은 기기가 주소 뒷부분을 자주 바꾸므로 앞 64비트(/64)만 사용해요. */
function normalizeIp(raw: string): string {
  let ip = raw.trim().toLowerCase();

  // "[::1]:1234" 또는 "1.2.3.4:5678" 같이 포트가 붙은 경우
  const bracket = ip.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracket) ip = bracket[1];
  else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.split(":")[0];

  // IPv4가 들어 있는 IPv6 (::ffff:1.2.3.4)
  const mapped = ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) return mapped[1];

  if (!ip.includes(":")) return ip;

  ip = ip.split("%")[0];
  const [head, tail] = ip.split("::");
  const headParts = head ? head.split(":") : [];
  const tailParts = tail !== undefined && tail !== "" ? tail.split(":") : [];
  const missing = 8 - headParts.length - tailParts.length;
  const full =
    tail !== undefined
      ? [...headParts, ...Array<string>(Math.max(0, missing)).fill("0"), ...tailParts]
      : headParts;
  return `${full
    .slice(0, 4)
    .map((part) => part.padStart(4, "0"))
    .join(":")}::/64`;
}

export function getClientIp(headers: Headers): string {
  // 배포 환경(Vercel 등)의 프록시가 넣어 주는 값 중 첫 번째가 실제 방문자 주소예요.
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return normalizeIp(first);
  }
  const realIp = headers.get("x-real-ip");
  if (realIp) return normalizeIp(realIp);
  return "unknown";
}

export function hashIp(ip: string): string {
  return createHmac("sha256", getHashKey()).update(ip).digest("hex");
}

export function getClientHash(headers: Headers): string {
  return hashIp(getClientIp(headers));
}
