# ∞ 무한대수학반

중·고등학생을 위한 수학 수업 운영 홈페이지예요. Next.js 16 · Tailwind CSS 4 · Supabase로 만들었어요.

| 메뉴 | 내용 |
| --- | --- |
| 🏠 홈 | 공지사항 최근 3개 + **전체 공지 보기** (공지사항 화면은 헤더 메뉴에 없고 홈에서 들어가요) |
| 🎮 미니게임 | (솔로) ⚡ 스피드 소인수분해 · (멀티) ⚖️ 양팔 저울 · (멀티) 🔺 수식 피라미드 + 게임별 명예의 전당(TOP 10). 헤더의 **미니게임**에 마우스를 올리면 게임 목록이 펼쳐지고, 누르면 그 게임으로 바로 가요. |
| 📢 공지사항 | 중요 공지 맨 위 고정, 최신순, 제목을 누르면 펼쳐짐. 선생님 계정으로 로그인하면 제목 오른쪽에 **✏️ 공지 작성** 버튼 |
| 🔍 요리조리 | 문제/질문/아이디어 탐구 게시판, 분류별 보기, 선생님 코멘트, LaTeX 수식(`$x^2+1$`) |
| 🔑 로그인 | 구글 계정으로 로그인 → 처음이면 닉네임을 정하고 "선생님의 설명을 들었어요"에 체크해 회원가입. 닉네임은 내 계정에서 바꿀 수 있어요. 선생님 계정(`TEACHER_EMAILS`)으로 로그인하면 **내 계정 → 회원 관리**에서 회원 닉네임과 구글 이메일을 볼 수 있어요. 회원 닉네임은 다른 사람이 못 쓰고, 글·게임 기록이 계정에 연결돼요. 로그인하지 않아도 지금처럼 닉네임만으로 이용할 수 있어요. |

보안 설계와 점검 결과는 [SECURITY.md](./SECURITY.md)에 정리해 두었어요.

---

## 1. 처음 설정하기

### ① Supabase 프로젝트 만들기
1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만들어요.
2. 왼쪽 메뉴 **SQL Editor** → `supabase/schema.sql` 내용을 전부 붙여넣고 **Run**.
   - 테이블 8개(notices, game_scores, yorijori_posts, write_logs, pyramid_rooms, pyramid_players, pyramid_solves, profiles),
     RLS 정책, 도배 방지 함수, 온라인 대결 함수, 회원 닉네임 함수, 환영 공지 1개가 만들어져요.
   - 여러 번 실행해도 공지·글·점수는 지워지지 않아요.
   - **사이트를 업데이트했을 때도 이 파일을 처음부터 끝까지 다시 실행해 주세요.**
     (예: 미니게임이 바뀌면, 없어진 옛 게임 — 스피드 퀴즈·숫자 맞히기·등식 완성 — 의 명예의 전당 기록은 지워져요.)

### ② 환경변수 넣기
**Project Settings → API Keys**에서 값을 복사해 `.env.local`에 넣어요. (`.env.local`은 GitHub에 올라가지 않아요)

| 변수 | 어디서 | 공개 여부 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | 공개 가능 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) | 공개 가능 (읽기 전용) |
| `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_…`) | **비밀! 서버 전용** |
| `IP_HASH_SECRET` | 직접 만들기: `openssl rand -hex 32` | **비밀! 서버 전용** (선택) |
| `TEACHER_EMAILS` | 선생님의 구글 이메일 (여러 명이면 쉼표로 구분) | **서버 전용** (선택, 아래 ③-1 참고) |

> ⚠️ `SUPABASE_SECRET_KEY` 앞에 절대 `NEXT_PUBLIC_`을 붙이지 마세요. 붙이면 브라우저로 전송돼요.
> 실수로 붙여도 빌드가 오류를 내며 멈추도록 막아 두었어요.

값을 넣은 뒤에는 연결이 되는지 점검해 보세요. 키 값은 화면에 보여 주지 않고, 데이터도 바꾸지 않아요.

```bash
npm run check:supabase
```

(Windows PowerShell에서는 `npm.cmd run check:supabase`) — 값 형식, 공개 키 읽기, 방문자 읽기 차단(RLS),
비밀 키 연결, 최신 `schema.sql` 적용 여부, 구글 로그인 설정을 차례로 확인해요.

### ③ 구글 로그인 켜기 (회원가입)

학생 로그인은 Supabase의 구글 로그인을 써요. 처음 한 번만 설정하면 돼요. (안 켜도 로그인 말고는 모두 동작해요)

1. **Supabase → Authentication → Sign In / Providers → Google**을 열어 아래쪽의 **Callback URL**
   (`https://프로젝트.supabase.co/auth/v1/callback` 모양)을 복사해 둬요.
2. **[Google Cloud Console](https://console.cloud.google.com)** 에서 프로젝트를 만들고 **Google 인증 플랫폼(OAuth 동의 화면)** 을 설정해요.
   - 앱 이름(예: 무한대수학반), 지원 이메일을 넣고, 대상은 **외부(External)** 로 골라요.
   - **클라이언트 만들기 → 웹 애플리케이션** → **승인된 리디렉션 URI**에 1번에서 복사한 Callback URL을 넣어요.
   - 만들어진 **Client ID**와 **Client Secret**을 복사해요.
   - 학생 누구나 로그인하려면 앱을 **게시(프로덕션)** 상태로 바꿔요. (테스트 상태면 등록한 테스트 사용자만 로그인돼요)
3. 다시 Supabase의 **Google** 설정에서 **Enable**을 켜고 Client ID·Client Secret을 붙여넣고 저장해요.
   (Client Secret은 Supabase에만 넣어요. `.env.local`에는 넣지 않아요)
4. **Supabase → Authentication → URL Configuration**
   - **Site URL**: 배포한 주소 (예: `https://내사이트.vercel.app`)
   - **Redirect URLs**에 추가: `http://localhost:3000/**`, `https://내사이트.vercel.app/**`
5. 내 컴퓨터의 터미널(PowerShell)에서 프로젝트 폴더로 이동한 뒤 `npm run check:supabase`를 입력해요.
   (Windows PowerShell에서는 `npm.cmd run check:supabase`) → "구글 로그인이 켜져 있어요"가 나오면 끝이에요.

> 이 사이트는 구글 로그인만 써요. 원하면 같은 화면의 **Email** 로그인은 꺼 두어도 돼요.
> 회원가입 화면에 수집 항목·보관 기간·만 14세 미만 보호자 동의 안내가 나오고, 학생은 "선생님의 설명을 들었어요."에 체크해요.
> 학교 개인정보 처리 규정이 있다면 함께 확인해 주세요.

### ③-1 선생님 계정 정하기 (회원 관리, 선택)
1. 선생님의 구글 이메일을 `TEACHER_EMAILS`에 넣어요. 여러 명이면 쉼표로 구분해요. (예: `a@gmail.com,b@gmail.com`)
   - 내 컴퓨터: `.env.local`에 `TEACHER_EMAILS=선생님이메일` 한 줄을 추가하고 개발 서버를 다시 켜요.
   - 배포 사이트: Vercel → 프로젝트 → **Settings → Environment Variables**에 `TEACHER_EMAILS`를 추가하고, **Deployments**에서 다시 배포(Redeploy)해요.
2. 그 구글 계정으로 로그인해서 회원가입을 마치면, **내 계정**에 **🧑‍🏫 회원 관리** 버튼이 생겨요.
3. 회원 관리(`/account/members`)에서 닉네임·구글 이메일·가입일·최근 로그인을 볼 수 있어요. 선생님이 아니면 이 화면은 "찾을 수 없음"으로 보여요.

### ④ 실행하기

```bash
npm install
```

```bash
npm run dev
```

브라우저에서 http://localhost:3000 을 열어요.

### ⑤ 배포하기 (예: Vercel)
1. GitHub에 올린 뒤 Vercel에서 저장소를 가져와요.
2. **Settings → Environment Variables**에 위 4개 변수를 똑같이 넣어요.
3. 배포 주소를 Supabase **URL Configuration**의 Site URL·Redirect URLs에 넣었는지 확인해요. (③-4)
4. 배포가 끝나면 HTTPS 주소로 접속해 확인해요.

> 도배 방지는 방문자 IP를 해시해서 사용해요. Vercel처럼 `X-Forwarded-For` 헤더를 플랫폼이 직접 넣어 주는 곳에 배포해야 정확해요.

---

## 2. 👩‍🏫 선생님 사용법 (Supabase 대시보드 → Table Editor)

| 하고 싶은 일 | 방법 |
| --- | --- |
| 공지 쓰기 | 사이트에서: 선생님 계정으로 로그인 → 홈 **전체 공지 보기** → **✏️ 공지 작성** (③-1 선생님 계정 필요) · 대시보드에서: `notices` → **Insert row** → `title`, `content` 입력 |
| 중요 공지(맨 위 고정) | `notices`의 `is_pinned`를 `true`로 |
| 공지 숨기기 | `notices`의 `is_hidden`을 `true`로 |
| 선생님 코멘트 달기 | `yorijori_posts`의 `teacher_comment`에 내용 입력 (작성 시각은 자동 기록) |
| 글 숨기기 | `yorijori_posts`의 `is_hidden`을 `true`로 |
| 명예의 전당 기록 숨기기 | `game_scores`의 `is_hidden`을 `true`로 |
| 회원 보기 | `profiles`(닉네임), **Authentication → Users**(구글 계정) |
| 회원 지우기 | **Authentication → Users** → 해당 회원 **Delete user** (닉네임은 함께 지워지고, 글·기록은 남아요) |
| 회원 닉네임 바꾸기 | SQL Editor에서 `select public.set_profile_nickname('회원 id', '새닉네임');` (글·기록 닉네임도 함께 바뀌어요) |

- 공지와 코멘트에도 `$x^2$` 같은 수식을 쓸 수 있어요.
- 숨긴 글은 지워지지 않고 방문자에게만 안 보여요. 다시 `false`로 바꾸면 보여요.

## 3. 🎮 미니게임 안내

- **(솔로)** 게임은 혼자 기록에 도전하는 1인용 게임, **(멀티)** 게임은 여러 명이 각자 자기 휴대폰·컴퓨터로 접속해서 겨루는 온라인 게임이에요.
- 컴퓨터에서는 헤더의 **미니게임**에 마우스를 올리면 세 게임이 펼쳐져요. 누르면 `/games?game=prime_factor`·`balance`·`pyramid` 주소로 바로 가요.
  (휴대폰은 **미니게임**을 누른 뒤 위쪽 게임 버튼으로 골라요. 키보드는 Tab으로 열고 Esc로 닫아요)

### ⚡ 스피드 소인수분해 (솔로 · 1인용)
- 60초 동안 나오는 수를 소인수분해해서 `2×2×3` 또는 `2^2×3` 처럼 직접 입력해요. (휴대폰은 화면 키패드, 컴퓨터는 키보드)
- 맞힐수록 단계가 올라가고 수가 커져요. 틀리면 "6은 소수가 아니에요" 같은 힌트가 나와요.
- 건너뛰기를 누르면 답을 보여 주고 3초가 줄어요. 맞힌 개수가 점수예요.

### ⚖️ 양팔 저울 (멀티 · 온라인 대결, 2~8명)
1. 방 만들기·들어가기·게임 시작은 아래 수식 피라미드와 같아요. 친구들은 **미니게임 → 양팔 저울**에서 방 코드를 넣어요.
2. 규칙(초안): 저울은 언제나 평형이에요. 양쪽 접시의 무게가 같아지는 상자 ■ 하나의 무게를 찾아 제출해요.
3. 1~4라운드는 저울 1개로, 갈수록 어려워져요. (■+3=8 같은 저울 → 양쪽에 모두 ■가 있는 저울)
4. 마지막 5라운드는 저울 2개를 보고 ■와 ● 두 가지 무게를 모두 찾아요.
5. 답은 모두 20 이하의 자연수예요. 점수는 수식 피라미드와 같아요. (1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점, 최대 15점)

- 다른 게임의 방 코드를 넣으면 "양팔 저울 방이 아니에요"처럼 알려 줘요.
- 문제 만들기는 `src/lib/balance/puzzle.ts`, 채점은 `supabase/schema.sql`의 `pyramid_answer`예요.
  (두 대결 게임이 같은 방·채점 함수를 함께 쓰고, 방마다 `game` 칸에 게임 종류가 저장돼요)

### 🔺 수식 피라미드 (멀티 · 온라인 대결, 2~8명)
1. 방장이 닉네임을 쓰고 **방 만들기** → 6자리 방 코드가 나와요.
2. 친구들은 각자 휴대폰에서 **미니게임 → 수식 피라미드**에 방 코드를 넣고 **들어가기**.
3. 방장이 **게임 시작**을 누르면 5라운드가 진행돼요. (라운드마다 3초 준비 → 60초 풀기 → 5초 결과)
4. 규칙(초안): 위 칸 = 바로 아래 두 칸의 합. 빈칸을 모두 채워 제출해요.
5. 라운드마다 먼저 맞힌 순서로 **1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점**. 5라운드 합계(최대 15점)가 명예의 전당에 자동으로 올라가요.

- 문제·정답·점수는 모두 서버가 정해요. 정답은 라운드가 끝난 뒤에만 화면에 보내요.
- 방은 6시간이 지나면 자동으로 지워져요. 끝까지 남은 사람의 점수만 기록돼요.
- 규칙은 `src/lib/pyramid/puzzle.ts`(문제 만들기)와 `supabase/schema.sql`의 `pyramid_answer`(채점)에 있어요.
  라운드 수·시간·점수는 `src/lib/games.ts`의 `MATCH_RULES`예요. (양팔 저울도 같은 설정)

## 4. ✏️ 비속어 목록 고치기

`src/lib/security/banned-words.ts` 파일의 `BANNED_WORDS` 목록에 단어를 추가하면 돼요.
정상 낱말인데 걸리는 경우(예: "시발점")는 `ALLOWED_WORDS`에 넣어요. 고친 뒤에는 다시 배포해야 적용돼요.

## 5. 개발자용 명령

```bash
npm run test       # 보안 검사 단위 테스트 (vitest)
```

```bash
npm run lint && npm run typecheck && npm run build
```

```bash
npm audit
```

```bash
npm run check:supabase   # .env.local 값과 Supabase 연결 점검 (값은 출력하지 않음)
```

## 6. 폴더 구조

```
supabase/schema.sql            데이터베이스(테이블·RLS·도배 방지 함수)
scripts/check-supabase.mjs     Supabase 연결 점검 (npm run check:supabase)
src/proxy.ts                   요청마다 로그인 쿠키 새로 고치기 + nonce를 넣은 Content-Security-Policy
next.config.ts                 보안 헤더, 비밀 키 노출 방지 검사
src/app/api/posts/route.ts     글 저장 (서버에서만)
src/app/api/scores/route.ts    점수 저장 (서버에서만, 스피드 소인수분해)
src/app/api/pyramid/route.ts   온라인 대결(양팔 저울·수식 피라미드) 방 만들기·들어가기·상태·제출 (서버에서만)
src/app/api/account/route.ts   닉네임 정하기·바꾸기, 로그아웃, 회원 탈퇴 (서버에서만)
src/app/auth/login, callback   구글 로그인 시작·마무리 (PKCE)
src/app/login, account         로그인 화면, 회원가입 마무리·내 계정 화면
src/lib/teacher.ts             선생님 계정 확인(TEACHER_EMAILS), 회원 목록 읽기 (server-only)
src/app/account/members        선생님 전용 회원 관리 화면 (닉네임 ↔ 구글 이메일)
src/lib/members.ts             회원 확인, 회원 닉네임 지키기, 회원별 도배 방지 (server-only)
src/lib/auth-paths.ts          로그인 뒤 돌아갈 주소 검사 (다른 사이트로 못 보내게)
src/lib/games.ts               게임 목록(솔로·멀티), 점수 범위, 대결 라운드 설정
src/lib/games/prime-factor.ts  소인수분해 문제·답 확인·힌트
src/lib/pyramid/               피라미드 문제 만들기 + 온라인 대결 공용 서버 처리(server.ts)·브라우저 요청(client.ts)
src/lib/balance/puzzle.ts      양팔 저울 문제 만들기
src/components/NavLinks.tsx    헤더 메뉴 (미니게임에 마우스를 올리면 펼쳐지는 게임 목록)
src/components/games/          게임 화면 (OnlineMatch.tsx = 온라인 대결 공용, BalanceBoard.tsx = 저울 그림)
src/lib/supabase/
  public-client.ts             읽기 전용 연결 (publishable 키, select만 노출)
  admin-client.ts              쓰기 연결 (secret 키, server-only)
  auth-server.ts               로그인 확인 연결 (publishable 키 + httpOnly 로그인 쿠키, server-only)
  proxy-session.ts             로그인 쿠키 새로 고치기 (proxy.ts에서 사용)
src/lib/security/
  validation.ts                zod 입력값 검사
  moderation.ts                비속어·링크·개인정보 검사
  banned-words.ts              ✏️ 비속어 목록 (직접 수정)
  rate-limit.ts / ip-hash.ts   도배 방지, IP 해시
  request-guard.ts             같은 사이트 요청·JSON·크기 검사
src/components/MathText.tsx    글자 그대로 표시 + KaTeX 안전 모드
tests/                         단위 테스트
```
