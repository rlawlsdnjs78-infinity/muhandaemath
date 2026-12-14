# 🔒 무한대수학반 보안 점검표

점검일: 2026-12-12 · `npm audit` 결과: **취약점 0건** (전체 / 배포용 패키지 모두)

점검 방법
- **단위 테스트**: `npm run test` (129개, 비속어·링크·개인정보·입력값·점수 범위·IP 해시·수식 분리·미리보기 자르기·소인수분해 답 확인·피라미드 문제·양팔 저울 문제·대결 요청 검사·로그인 뒤 돌아갈 주소·로그인 쿠키·내 계정 요청 검사·회원 닉네임 확인·선생님 계정 확인·공지 작성 요청 검사)
- **DB 검증**: 로컬 PostgreSQL 16에 Supabase와 같은 역할(anon/authenticated/service_role)과
  "모두 허용" 기본 권한을 만든 뒤 `schema.sql`을 적용하고, 역할을 바꿔 가며 직접 쓰기·읽기 시도
- **통합 테스트**: 프로덕션 빌드(`next build && next start`)에 실제 Postgres를 연결해 curl과 Playwright(Chromium)로 확인
  (수식 피라미드는 API 검사 36개 + 브라우저 2개로 5라운드 대결 전체를 끝까지 진행)
- **양팔 저울 추가 점검(2026-12-14)**: PGlite에 옛 `schema.sql` + 진행 중인 피라미드 방을 만든 뒤 새 `schema.sql`을 두 번 적용해 66개 항목 확인
  (옛 데이터·옛 방 유지, 옛 호출 방식 그대로 동작, 양팔 저울 5라운드 대결 끝까지 진행·점수 기록, 다른 게임 방 거부).
  실제 Supabase에는 바뀐 부분만 한 번의 트랜잭션으로 적용하고 함수·권한·제약이 예상과 같은지 비교.
  개발 서버 브라우저(PC·휴대폰 화면)에서 2인 대결을 5라운드까지 진행 (시험 기록이 명예의 전당에 남지 않게 마지막 라운드에서 나옴)

## 보안 1 · 데이터 쓰기는 반드시 서버를 거치게

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 글·점수 저장은 Route Handler 경유 | `src/app/api/posts`, `src/app/api/scores`, `src/app/api/pyramid` | ✅ 브라우저→Supabase 요청은 명예의 전당 읽기(GET) 1종뿐, 쓰기(POST)는 모두 Next 서버에서 발생 |
| 브라우저 연결은 읽기 전용 | `src/lib/supabase/public-client.ts` (`selectFrom`만 노출) | ✅ publishable 키 + RLS. 클라이언트 객체 자체는 내보내지 않음 |
| 환경변수 이름 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | ✅ |
| 비밀 키는 서버 전용 파일에서만 | `admin-client.ts`, `ip-hash.ts`, `pyramid/server.ts` (`import "server-only"`) | ✅ 빌드 결과물 전체에서 비밀 키 문자열 0건, 브라우저 번들에 변수 이름도 0건 |
| 비밀 키에 `NEXT_PUBLIC_` 금지 | `next.config.ts`의 검사 | ✅ `NEXT_PUBLIC_…`에 `sb_secret_`·service_role 키·SECRET 이름이 있으면 빌드 중단 (실제 확인) |
| 모든 테이블 RLS ON, 방문자는 읽기만 | `supabase/schema.sql` | ✅ anon/authenticated의 insert·update·delete 전부 `permission denied` |
| 숨김 글은 방문자에게 안 보임 | RLS `using (is_hidden = false)` (공지·점수·글) | ✅ 숨긴 공지·글·점수가 화면과 API 모두에서 안 보임 |
| (추가) write_logs는 방문자가 읽지도 못함 | 정책 없음 + 권한 회수 | ✅ |
| (추가) 도배 방지 함수는 서버만 실행 | `claim_write_slot`, `claim_write_quota` 실행 권한을 service_role에만 | ✅ anon 실행 시 `permission denied` |
| (추가) 온라인 대결 테이블은 방문자가 읽지도 못함 | `pyramid_rooms`·`pyramid_players`·`pyramid_solves`: RLS ON, 정책 없음, 권한 회수 | ✅ anon/authenticated의 select도 `permission denied` (정답·토큰 해시 보호) |
| (추가) 대결 진행 함수는 서버만 실행 | `pyramid_*` 함수 실행 권한을 service_role에만 | ✅ anon 실행 시 `permission denied` |

## 보안 2 · 입력값 검사 (서버)

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 닉네임 1~12자, 제목 1~100자, 내용 1~1000자 | `validation.ts` (zod) + DB check 제약 | ✅ 경계값 테스트 통과 (12/13자, 100/101자, 1000/1001자) |
| 앞뒤 공백 제거 | zod `transform` | ✅ 보이지 않는 문자·글자 방향 조작 문자도 제거 |
| 분류는 문제/질문/아이디어만 | `z.enum` + DB check | ✅ '공지' 등 거부 |
| 게임 종류는 정해진 값만 | `z.enum` + DB check (`prime_factor`, `balance`, `pyramid`) | ✅ 없어진 옛 게임 이름 거부. 점수 API는 `prime_factor`만 받음 (대결 점수는 서버가 직접 기록) |
| 게임별 점수 범위 | 스피드 소인수분해 1~60개 / 양팔 저울·수식 피라미드 1~15점 — `games.ts` + DB check | ✅ 범위 밖·문자열·소수 점수 거부, DB에서도 한 번 더 거부 |
| 브라우저 검사만 믿지 않음 | 모든 검사를 서버에서 다시 수행 | ✅ curl로 직접 보낸 잘못된 요청 모두 거부 |
| (추가) 정해진 항목 외 값 거부 | zod `.strict()` | ✅ `teacher_comment`, `is_hidden`을 끼워 보내면 거부 |
| (추가) 같은 사이트 요청만 허용 | `request-guard.ts` (Origin, Sec-Fetch-Site) | ✅ Origin 없음·다른 사이트 → 403 |
| (추가) JSON만, 16KB 제한 | `request-guard.ts` | ✅ text/plain·form → 415, 16KB 초과 → 413 |
| (추가) 대결 요청 형식 | `pyramidInputSchema` (zod `discriminatedUnion` + `.strict()`): 게임 종류 `balance`·`pyramid`만(방 만들기·들어가기·시작), 방 코드 숫자 6자리, 토큰 43자, 답 0~99999 정수 최대 15개 | ✅ 형식이 틀리거나 모르는 항목이 끼면 400 |

## 보안 3 · 장난 글과 도배 방지

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 글 1분에 1개 | `rate-limit.ts` → DB 함수 `claim_write_slot` | ✅ 같은 IP 두 번째 글 429, 다른 IP는 통과 |
| 점수 10초에 1번 | 같음 | ✅ 10초 안 429, 10초 뒤 통과 |
| (추가) 대결 방 만들기·들어가기 횟수 제한 | `claim_write_quota`: 방 만들기 10분에 30번, 들어가기 1분에 60번 (IP 해시 기준) | ✅ 31번째 방 만들기 429, 다른 IP는 통과. 학교 공용 IP를 생각해 넉넉하게 정함 |
| (추가) 답 제출 속도 제한 | `pyramid_answer`: 같은 플레이어는 0.7초에 1번 | ✅ 연타 시 429 "너무 빨리 눌렀어요" |
| (추가) 동시 요청에도 1번만 통과 | DB advisory lock으로 확인+기록을 한 번에 | ✅ 같은 IP 동시 5개 → 1개만 저장 |
| IP는 해시로만 기록 | `ip-hash.ts` (HMAC-SHA256 + 서버 비밀 키), `write_logs.ip_hash` | ✅ DB에는 64자리 해시만 저장, 하루 지난 기록은 자동 삭제 |
| 비속어 검사(닉네임·제목·내용) | `moderation.ts` + 목록 `banned-words.ts` (대결 닉네임도 검사) | ✅ "시 발", "시1발", "ㅅㅂ", "sh1t", 전각 문자 등 변형도 차단 / "시발점", "보지 말고" 등 정상 문장은 통과 |
| 목록을 별도 파일로 | `src/lib/security/banned-words.ts` | ✅ 브라우저 번들에는 포함되지 않음 |
| 허니팟(함정 칸) | `Honeypot.tsx` (`website` 칸, 화면 밖·Tab 제외·스크린리더 숨김) — 글쓰기·점수 저장·방 만들기·들어가기 | ✅ 채워져 오면 저장하지 않고 성공처럼 응답 |
| 링크 거부 | `containsLink` (http, www, ://, 도메인 주소, 띄어 쓴 변형) | ✅ |
| (추가) 개인정보 패턴 거부 | 전화번호·이메일·주민등록번호 | ✅ |

## 보안 4 · 화면 표시

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 사용자 글은 글자 그대로 | React 텍스트 렌더링 (`MathText.tsx`) | ✅ `<script>`, `<img onerror>`, `<b>`가 글자로만 표시, 실제 요소 0개, 경고창 0회 |
| `dangerouslySetInnerHTML` 금지 | 전체 코드 검색 | ✅ 사용 0건 (innerHTML·eval도 0건) |
| KaTeX 안전 모드 | `trust: false`, `maxSize`, `maxExpand`, 수식 길이·개수 제한 | ✅ `\href{javascript:…}`가 링크로 만들어지지 않음 (빨간 오류 글자로만 표시) |
| Content-Security-Policy | `src/proxy.ts` (요청마다 새 nonce, `strict-dynamic`, `object-src 'none'`, `frame-ancestors 'none'` 등) | ✅ 모든 페이지에서 CSP 위반 0건 |
| X-Frame-Options: DENY | `next.config.ts` | ✅ |
| X-Content-Type-Options: nosniff | `next.config.ts` | ✅ |
| Referrer-Policy | `strict-origin-when-cross-origin` | ✅ |
| (추가) 기타 헤더 | Permissions-Policy, HSTS, COOP, `X-Powered-By` 제거, API는 `default-src 'none'` + `no-store` | ✅ |

## 보안 5 · 개인정보와 오류

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 닉네임만 받음 | 입력 폼·DB에 실명/연락처 칸 없음 | ✅ |
| 개인정보 안내 문구 | 글쓰기 폼 `PrivacyNotice`, 점수 저장 폼, 푸터 | ✅ "실명이나 개인정보를 쓰지 마세요" 표시 확인 |
| 오류 시 일반 문구만 | API `genericError()`, `error.tsx`, `global-error.tsx`, 읽기 실패 시 `LoadFailed` | ✅ DB를 끈 상태에서도 화면·API 모두 "잠시 후 다시 시도해 주세요."만 표시, 원인은 서버 로그에만 |
| (추가) 검색 엔진 수집 차단 | `robots.txt` + `noindex` | ✅ 학생 글 보호 (원하면 해제 가능) |
| (추가) 닉네임 기억은 기기 안에만 | `localStorage` | ✅ 서버로 따로 보내지 않음 |

## 보안 6 · 온라인 대결 (양팔 저울·수식 피라미드 공용)

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 게임 진행은 서버가 결정 | DB 함수 `pyramid_advance` (DB 시계 `now()` 기준, 방 단위 잠금) | ✅ 라운드 시작·마감·다음 라운드·종료를 브라우저가 바꿀 수 없음 |
| 정답은 마감 뒤에만 공개 | `pyramid_state` | ✅ 준비 중에는 문제도 안 보내고, 풀이 중에는 빈칸(피라미드)·저울 모양(양팔 저울)만 보냄. 정답은 라운드가 끝난 뒤에만 |
| 채점·점수는 서버가 계산 | `pyramid_answer` (먼저 맞힌 순서로 3/2/1점) | ✅ 대결 점수는 서버가 경기 끝에 명예의 전당에 직접 기록 (브라우저가 점수를 보내지 않음) |
| 플레이어 확인 | 무작위 비밀 토큰(32바이트)을 브라우저 탭(`sessionStorage`)에만 보관, DB에는 SHA-256 해시만 | ✅ 가짜 토큰 → "방이 없어졌어요" 처리, 응답에 다른 사람 토큰·해시 없음 |
| 방 코드 | 서버의 `crypto.randomInt`로 6자리, 진행 중인 방끼리 겹치지 않게 DB 고유 인덱스 | ✅ |
| 방장만 시작 | `pyramid_start` | ✅ 참가자가 시작하면 403 |
| 게임마다 방이 따로 | 방마다 `game` 저장 (DB check: `balance`·`pyramid`), `pyramid_join`·`pyramid_start`가 게임 종류 비교 | ✅ 양팔 저울 방 코드를 수식 피라미드에서 넣으면 409, 문제 형식이 게임과 다르면 시작 거부 |
| 오래된 방 정리 | 6시간 지난 방 자동 삭제, 로비에서 90초 동안 응답 없는 사람 자동 퇴장 | ✅ |
| 오류 시 일반 문구만 | `/api/pyramid`의 `genericError()` | ✅ DB 오류 원인은 서버 로그에만 |

## 보안 7 · 로그인 (구글 로그인 회원)

점검일: 2026-12-14 · 방법: PGlite(WebAssembly PostgreSQL)에 Supabase와 같은 역할을 만들고 옛 `schema.sql` → 새 `schema.sql`(두 번) 순서로 적용해 33개 항목 확인,
개발 서버에 curl·fetch로 로그인 경로 32개 항목 확인.
실제 Supabase에 `schema.sql` 적용 후, 개발 서버(localhost)에서 실제 구글 계정 1개로 로그인 → 닉네임 정하기 → 회원 화면까지 확인.
(배포 사이트에서의 로그인은 이 코드를 배포한 뒤 다시 확인해야 해요)

| 항목 | 적용 위치 | 결과 |
| --- | --- | --- |
| 로그인은 서버에서만 | `src/app/auth/login`, `src/app/auth/callback`, `src/lib/supabase/auth-server.ts` | ✅ 브라우저 코드에는 로그인 처리가 없음. 구글 로그인 주소로는 화면 이동(redirect)만 해요 |
| PKCE | `@supabase/ssr` (code_challenge + httpOnly 쿠키의 code verifier) | ✅ 로그인 시작 주소에 `code_challenge`, 가짜 code로 마무리하면 로그인 화면으로 |
| 로그인 쿠키 | `auth-config.ts`: `HttpOnly`, `SameSite=Lax`, https면 `Secure` | ✅ 응답 쿠키 속성 확인. 자바스크립트로 토큰을 읽을 수 없음 |
| 토큰 확인 | `getClaims()` (서명 확인) | ✅ 가짜 로그인 쿠키 → 로그인하지 않은 것으로 처리, 탈퇴 요청 401 |
| 토큰 새로 고치기 | `src/proxy.ts` → `proxy-session.ts` (미리 불러오기 요청 포함) | ⏳ 적용함. 로그인 직후 페이지 이동은 확인, 1시간 뒤 토큰이 바뀌는 순간은 아직 확인 못 함 (쿠키가 바뀐 응답에는 캐시 금지 헤더) |
| 열린 리디렉트 방지 | `safeNextPath` (이 사이트 안의 `/` 주소만, `//`·`\`·제어 문자·`/auth`·`/login` 거부) | ✅ `https://…`, `//…`, `/\…` 모두 무시 (단위 테스트 + 실제 요청) |
| 회원 정보 비공개 | `profiles`: RLS ON, 정책 없음, anon/authenticated 권한 회수 | ✅ anon·authenticated 모두 읽기·쓰기 `permission denied` |
| 누가 썼는지 비공개 | `yorijori_posts`·`game_scores`의 `user_id`: 칸별 권한으로 방문자에게서 뺌 | ✅ 공개 칸은 읽기 가능, `user_id`·`select *`는 `permission denied` |
| 회원 닉네임 지키기 | `resolveWriter`: 회원은 서버가 회원 닉네임으로 바꿔 저장, 손님은 회원 닉네임(대소문자 무시) 사용 불가 — 글·점수·대결 모두 | ✅ 로그인한 회원은 글쓰기·대결 입장 화면에 회원 닉네임이 자동으로 들어감. 손님이 회원 닉네임으로 글을 보내면 저장 전에 400 (도배 방지 기록도 안 남음) |
| 닉네임 겹침 | `profiles_nickname_key_idx`(소문자 기준 고유) + `set_profile_nickname` | ✅ 다른 회원과 겹치면 `taken` |
| 내 계정 요청 | `/api/account`: 같은 사이트·JSON·zod `.strict()`·로그인 확인 | ✅ 다른 사이트 403, 모르는 항목 400, 로그인 없음 401 |
| 회원 도배 방지 | 회원은 계정마다(`member:id` 해시), 손님은 IP마다 / 닉네임 바꾸기 10초에 1번 | ✅ `claim_write_slot('profile')` 두 번째 거부 |
| 탈퇴 | `auth.admin.deleteUser` → `profiles` 함께 삭제, 글·점수는 `user_id`만 비움 | ✅ (DB) 탈퇴 후 profiles 0건, 글·점수 남고 연결만 끊김 |
| 개인정보 안내·동의 | 회원가입 화면: 저장 항목·보이는 항목·쓰는 곳·보관 기간·만 14세 미만 보호자 동의 안내, 체크 문구 "선생님의 설명을 들었어요." | ✅ 동의 체크(true)가 없으면 서버가 400으로 거부, profiles에 닉네임만 저장 |
| 선생님 전용 공지 작성 | `/notices/new` 화면과 `POST /api/notices` 모두 서버가 선생님 계정(`TEACHER_EMAILS`)인지 확인, `noticeInputSchema`(제목 100자·내용 4000자·중요 여부만, `.strict()`) | ✅ 로그인 안 함 401, 학생 계정 403, 작성 화면은 "찾을 수 없음". 숨김·날짜 같은 다른 항목은 거부 (단위 테스트) |
| 선생님 전용 회원 관리 | `/account/members`: 서버가 로그인 계정의 이메일(확인된 이메일만)을 `TEACHER_EMAILS`와 비교, 목록은 비밀 키 연결로만 읽음 (`teacher.ts`, server-only) | ✅ 로그인 안 함·학생 계정은 "찾을 수 없음"(탭 제목도 일반적인 것), 이메일 표가 전달되지 않음. `TEACHER_EMAILS`가 비어 있으면 아무도 볼 수 없음. 검색 엔진 수집 막음 |

## 마무리

| 항목 | 결과 |
| --- | --- |
| `.env.local`은 빈 값으로만 | ✅ 4개 변수 모두 빈 값 |
| `.gitignore`가 `.env.local`을 막는지 | ✅ `git check-ignore`로 확인 (`.env*` 규칙), 빈 예시 파일 `.env.example`만 예외 |
| `npm audit` | ✅ 0 vulnerabilities |

## 알아 둘 한계

- **스피드 소인수분해 점수는 브라우저에서 계산해요.** 범위 밖 점수는 막지만, 범위 안의 점수(예: 60개)를 직접 만들어 보내는 것까지 막지는 못해요. 이상한 기록은 `is_hidden`으로 숨겨 주세요. (양팔 저울·수식 피라미드 대결 점수는 서버가 계산해서 이 문제가 없어요)
- **온라인 대결(양팔 저울·수식 피라미드)에서 한 사람이 탭 두 개로 혼자 대결**하는 것까지는 막지 못해요. 대결 기록이 이상하면 마찬가지로 `is_hidden`으로 숨겨 주세요.
- **온라인 대결은 약 1초마다 서버에 상태를 물어봐요.** 실시간 연결(웹소켓) 대신 이 방식을 써서, 화면 반영이 최대 1초쯤 늦을 수 있어요.
- **수식 피라미드 규칙(위 칸 = 아래 두 칸의 합)과 양팔 저울 규칙(5라운드, 답은 20 이하 자연수)은 초안**이에요. 정확한 규칙이 정해지면 바꿀 예정이에요.
- **IP 기준 제한**이라 학교처럼 여러 학생이 같은 공용 IP를 쓰면, 한 학생이 글을 쓴 뒤 1분 동안은 같은 IP의 다른 학생도 기다려야 해요. (로그인한 회원은 계정마다 세서 이 문제가 없어요) 필요하면 `src/lib/limits.ts`의 `RATE_LIMIT_SECONDS`(글·점수)와 `RATE_LIMIT_QUOTAS`(방 만들기·들어가기)를 고치세요.
- **로그인하지 않은 학생**도 지금처럼 닉네임으로 이용할 수 있어요. 회원 닉네임만 지켜지고, 손님끼리는 같은 닉네임을 쓸 수 있어요. 회원이 닉네임을 바꾸면 옛 닉네임은 다른 사람이 쓸 수 있게 돼요.
- **선생님 계정은 학생들의 구글 이메일을 볼 수 있어요.** 회원 관리 화면을 띄운 채 수업 화면을 공유하지 않도록 주의해 주세요. 선생님 이메일을 바꾸거나 빼면 Vercel에서 다시 배포해야 적용돼요.
- **구글 로그인을 시작하면 이메일·구글 이름·사진 주소가 Supabase(auth.users)에 저장돼요.** 사이트에는 보이지 않지만, 닉네임을 정하지 않고 떠난 계정도 남아요. 필요하면 Authentication → Users에서 지워 주세요.
- **공용 기기**에서는 로그아웃해야 해요. 로그인 화면·내 계정 화면에 안내를 넣었어요. (로그인 쿠키는 최대 400일 유지)
- **비속어 목록**은 기본 단어만 들어 있어요. 새로운 변형은 `banned-words.ts`에 계속 추가해 주세요.
