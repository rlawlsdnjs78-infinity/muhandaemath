// ════════════════════════════════════════════════════════════════════
//  Supabase 연결 점검 (값은 화면에 보여 주지 않아요)
//
//  사용법 (프로젝트 폴더에서):  npm run check:supabase
//    Windows PowerShell에서는:   npm.cmd run check:supabase
//
//  확인하는 것
//   1. .env.local에 필요한 값이 들어 있는지, 형식이 맞는지
//   2. 공개 키(publishable)로 공지를 읽을 수 있는지
//   3. 공개 키로는 도배 방지 기록(write_logs)을 읽을 수 없는지 (RLS 확인)
//   4. 비밀 키(secret)로 서버 연결이 되는지
//   5. 데이터베이스가 최신 schema.sql로 설정되어 있는지 (회원 테이블 포함)
//   6. Supabase에서 구글 로그인이 켜져 있는지
//
//  키 값·주소는 출력하지 않아요. 데이터도 바꾸지 않아요. (읽기만 해요)
// ════════════════════════════════════════════════════════════════════

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const ENV_FILE = join(process.cwd(), ".env.local");
const TIMEOUT_MS = 10_000;

let failed = 0;
let warned = 0;
const ok = (msg) => console.log(`  ✅ ${msg}`);
const bad = (msg) => {
  failed += 1;
  console.log(`  ❌ ${msg}`);
};
const warn = (msg) => {
  warned += 1;
  console.log(`  ⚠️  ${msg}`);
};

/** .env.local을 읽어요. (KEY=VALUE, 따옴표·주석 처리) */
function readEnvFile(path) {
  const env = {};
  for (const raw of readFileSync(path, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).replace(/^export\s+/, "").trim();
    let value = line.slice(eq + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    env[key] = value;
  }
  return env;
}

function looksLikeSecretKey(key) {
  if (key.startsWith("sb_secret_")) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

/** 오류 문구에 혹시 키 값이 섞여 있으면 가려요. */
let secretsToHide = [];
function describeError(error) {
  let text = `${error?.code ? `[${error.code}] ` : ""}${error?.message ?? String(error)}`;
  for (const s of secretsToHide) if (s) text = text.split(s).join("[숨김]");
  return text.slice(0, 200);
}

function makeClient(url, key) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
    },
  });
}

/** 행 내용은 가져오지 않고(limit 0) 개수만 물어봐요. */
async function countRows(client, table) {
  try {
    const { error, count } = await client.from(table).select("*", { count: "exact" }).limit(0);
    return { error, count };
  } catch (error) {
    return { error };
  }
}

const isMissingTable = (error) =>
  error?.code === "PGRST205" || error?.code === "42P01" || /could not find the table/i.test(error?.message ?? "");
const isNetworkError = (error) =>
  /fetch failed|timeout|aborted|ENOTFOUND|ECONNREFUSED|getaddrinfo/i.test(`${error?.message ?? ""} ${error?.details ?? ""}`);

async function main() {
  console.log("\n🔌 무한대수학반 · Supabase 연결 점검 (키 값은 보여 주지 않아요)\n");

  // ── 1. 환경변수 ──────────────────────────────────────────────
  console.log("1. .env.local 값 확인");
  if (!existsSync(ENV_FILE)) {
    bad(".env.local 파일이 없어요. 프로젝트 폴더(package.json이 있는 곳)에서 실행했는지 확인해 주세요.");
    return;
  }
  const env = readEnvFile(ENV_FILE);
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const pubKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  const secretKey = env.SUPABASE_SECRET_KEY ?? "";
  const ipSecret = env.IP_HASH_SECRET ?? "";
  secretsToHide = [pubKey, secretKey, ipSecret].filter((s) => s.length >= 8);

  let urlOk = false;
  if (!url) bad("NEXT_PUBLIC_SUPABASE_URL이 비어 있어요.");
  else {
    try {
      const u = new URL(url);
      if (u.protocol !== "https:") bad("NEXT_PUBLIC_SUPABASE_URL은 https:// 로 시작해야 해요.");
      else {
        urlOk = true;
        if (/\.supabase\.co$/.test(u.hostname) && (u.pathname === "/" || u.pathname === "")) {
          ok("NEXT_PUBLIC_SUPABASE_URL: 들어 있음 (https://…supabase.co 형식)");
        } else {
          warn("NEXT_PUBLIC_SUPABASE_URL: 들어 있지만 보통 형식(https://프로젝트.supabase.co)과 달라요. 뒤에 /rest/v1 같은 경로가 붙어 있지 않은지 확인해 주세요.");
        }
      }
    } catch {
      bad("NEXT_PUBLIC_SUPABASE_URL이 올바른 주소 형식이 아니에요.");
    }
  }

  let pubOk = false;
  if (!pubKey) bad("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 비어 있어요.");
  else if (looksLikeSecretKey(pubKey)) {
    bad("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY에 비밀 키가 들어 있어요! 공개 키(sb_publishable_…)로 바꿔 주세요. (비밀 키는 브라우저로 전송되면 안 돼요)");
  } else {
    pubOk = true;
    if (pubKey.startsWith("sb_publishable_")) ok("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 들어 있음 (sb_publishable_… 형식)");
    else warn("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 들어 있지만 sb_publishable_… 형식이 아니에요. (예전 anon 키라면 동작은 해요)");
  }

  let secretOk = false;
  if (!secretKey) bad("SUPABASE_SECRET_KEY가 비어 있어요.");
  else if (secretKey === pubKey) bad("SUPABASE_SECRET_KEY에 공개 키와 같은 값이 들어 있어요. 비밀 키(sb_secret_…)를 넣어 주세요.");
  else if (!looksLikeSecretKey(secretKey)) bad("SUPABASE_SECRET_KEY가 비밀 키 형식(sb_secret_…)이 아니에요.");
  else {
    secretOk = true;
    ok(`SUPABASE_SECRET_KEY: 들어 있음 (${secretKey.startsWith("sb_secret_") ? "sb_secret_…" : "service_role"} 형식)`);
  }

  if (!ipSecret) ok("IP_HASH_SECRET: 비어 있음 (선택 항목이라 괜찮아요)");
  else if (ipSecret.length < 16) warn("IP_HASH_SECRET이 너무 짧아요. 16자 이상으로 넣어 주세요.");
  else ok("IP_HASH_SECRET: 들어 있음");

  const exposed = Object.entries(env).filter(
    ([k, v]) => k.startsWith("NEXT_PUBLIC_") && v && (looksLikeSecretKey(v) || /SECRET|SERVICE_ROLE/i.test(k)),
  );
  if (exposed.length > 0) {
    bad(`NEXT_PUBLIC_ 이름에 비밀 값이 들어 있어요: ${exposed.map(([k]) => k).join(", ")} — 브라우저에 노출되니 꼭 빼 주세요.`);
  }

  if (!urlOk) return;

  // ── 2~3. 공개 키 연결 ───────────────────────────────────────
  console.log("\n2. 공개 키(읽기 전용) 연결");
  if (pubOk) {
    const anon = makeClient(url, pubKey);
    const notices = await countRows(anon, "notices");
    if (notices.error) {
      if (isNetworkError(notices.error)) bad("Supabase에 접속하지 못했어요. 주소가 맞는지, 인터넷이 되는지 확인해 주세요.");
      else bad(`공지 읽기 실패: ${describeError(notices.error)}`);
    } else {
      ok(`공지 읽기 성공 (방문자에게 보이는 공지 ${notices.count ?? 0}개)`);
      const logs = await countRows(anon, "write_logs");
      if (logs.error) ok("방문자는 도배 방지 기록(write_logs)을 읽을 수 없어요 (RLS 정상)");
      else bad("공개 키로 write_logs를 읽을 수 있어요! schema.sql을 다시 실행해 주세요.");
      const profiles = await countRows(anon, "profiles");
      if (!profiles.error) bad("공개 키로 profiles를 읽을 수 있어요! schema.sql을 다시 실행해 주세요.");
      // 테이블이 아직 없으면 아래 4번에서 알려 줘요.
      else if (!isMissingTable(profiles.error)) ok("방문자는 회원 정보(profiles)를 읽을 수 없어요 (RLS 정상)");
    }
  } else {
    warn("공개 키가 올바르지 않아서 이 단계는 건너뛰었어요.");
  }

  // ── 4~5. 비밀 키 연결 ───────────────────────────────────────
  console.log("\n3. 비밀 키(서버 쓰기용) 연결");
  if (!secretOk) {
    warn("비밀 키가 올바르지 않아서 이 단계는 건너뛰었어요.");
    return;
  }
  const admin = makeClient(url, secretKey);
  const logs = await countRows(admin, "write_logs");
  if (logs.error) {
    if (isNetworkError(logs.error)) bad("Supabase에 접속하지 못했어요. 주소가 맞는지, 인터넷이 되는지 확인해 주세요.");
    else if (isMissingTable(logs.error)) bad("write_logs 테이블이 없어요. Supabase SQL Editor에서 supabase/schema.sql을 실행해 주세요.");
    else bad(`비밀 키 연결 실패: ${describeError(logs.error)} — 키를 다시 복사해 넣어 주세요.`);
    return;
  }
  ok("비밀 키 연결 성공 (서버만 읽을 수 있는 기록에 접근돼요)");

  console.log("\n4. 데이터베이스 설정이 최신인지");
  const pyramid = await countRows(admin, "pyramid_rooms");
  const members = await countRows(admin, "profiles");
  // 양팔 저울을 추가하면서 대결 방에 '게임 종류(game)' 칸이 생겼어요.
  let gameColumn = { error: null };
  try {
    gameColumn = await admin.from("pyramid_rooms").select("game").limit(1);
  } catch (error) {
    gameColumn = { error };
  }
  if (pyramid.error) {
    if (isMissingTable(pyramid.error)) {
      bad("온라인 대결용 테이블이 없어요. Supabase SQL Editor에서 최신 supabase/schema.sql 전체를 다시 실행해 주세요.");
    } else {
      bad(`확인 실패: ${describeError(pyramid.error)}`);
    }
  } else if (gameColumn.error) {
    if (gameColumn.error?.code === "42703" || /column .*game/i.test(gameColumn.error?.message ?? "")) {
      bad("양팔 저울용 설정(대결 방의 게임 종류)이 없어요. Supabase SQL Editor에서 최신 supabase/schema.sql 전체를 다시 실행해 주세요.");
    } else {
      bad(`확인 실패: ${describeError(gameColumn.error)}`);
    }
  } else if (members.error) {
    if (isMissingTable(members.error)) {
      bad("회원용 테이블(profiles)이 없어요. Supabase SQL Editor에서 최신 supabase/schema.sql 전체를 다시 실행해 주세요.");
    } else {
      bad(`확인 실패: ${describeError(members.error)}`);
    }
  } else {
    ok(`최신 schema.sql이 적용되어 있어요 (양팔 저울·수식 피라미드 대결, 회원 테이블 있음, 회원 ${members.count ?? 0}명)`);
  }

  // ── 6. 구글 로그인 설정 (화면에는 5번으로 표시) ──────────────
  //   Supabase가 공개로 알려 주는 로그인 설정(/auth/v1/settings)만 읽어요. (비밀 값은 들어 있지 않아요)
  console.log("\n5. 구글 로그인 설정");
  if (!pubOk) {
    warn("공개 키가 올바르지 않아서 이 단계는 건너뛰었어요.");
    return;
  }
  let settings;
  try {
    const response = await fetch(new URL("/auth/v1/settings", url), {
      headers: { apikey: pubKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    settings = await response.json();
  } catch (error) {
    warn(`로그인 설정을 확인하지 못했어요: ${describeError(error)}`);
    return;
  }
  if (settings?.external?.google === true) ok("구글 로그인이 켜져 있어요");
  else warn("구글 로그인이 꺼져 있어요. README의 '구글 로그인 설정'을 따라 켜 주세요. (꺼져 있어도 로그인 말고는 모두 동작해요)");
  if (settings?.disable_signup === true) {
    warn("새 회원가입이 막혀 있어요. (Authentication → Sign In / Providers → Allow new users to sign up)");
  }
}

try {
  await main();
} catch (error) {
  bad(`예상하지 못한 오류: ${describeError(error)}`);
}

console.log("");
if (failed > 0) {
  console.log(`결과: ❌ 문제 ${failed}개${warned ? `, 확인할 점 ${warned}개` : ""} — 위 안내를 보고 고친 뒤 다시 실행해 주세요.\n`);
  process.exitCode = 1;
} else if (warned > 0) {
  console.log(`결과: ✅ 연결은 돼요 (확인할 점 ${warned}개)\n`);
} else {
  console.log("결과: ✅ 모두 정상이에요! 이제 개발 서버를 켜세요: npm run dev (Windows PowerShell은 npm.cmd run dev)\n");
}
