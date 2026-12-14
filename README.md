# ∞ 무한대수학반

중·고등학생을 위한 수학 수업 운영 홈페이지예요. Next.js 16 · Tailwind CSS 4 · Supabase로 만들었어요.

| 메뉴 | 내용 |
| --- | --- |
| 🏠 홈 | 소개, 최근 공지 3개, 명예의 전당 TOP 5, 요리조리 최신 글 3개 |
| 🎮 미니게임 | ⚡ 스피드 소인수분해(혼자 하기) · 🔺 수식 피라미드(각자 휴대폰으로 온라인 대결) + 게임별 명예의 전당(TOP 10) |
| 📢 공지사항 | 중요 공지 맨 위 고정, 최신순, 제목을 누르면 펼쳐짐 |
| 🔍 요리조리 | 문제/질문/아이디어 탐구 게시판, 분류별 보기, 선생님 코멘트, LaTeX 수식(`$x^2+1$`) |

보안 설계와 점검 결과는 [SECURITY.md](./SECURITY.md)에 정리해 두었어요.

---

## 1. 처음 설정하기

### ① Supabase 프로젝트 만들기
1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만들어요.
2. 왼쪽 메뉴 **SQL Editor** → `supabase/schema.sql` 내용을 전부 붙여넣고 **Run**.
   - 테이블 7개(notices, game_scores, yorijori_posts, write_logs, pyramid_rooms, pyramid_players, pyramid_solves),
     RLS 정책, 도배 방지 함수, 온라인 대결 함수, 환영 공지 1개가 만들어져요.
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

> ⚠️ `SUPABASE_SECRET_KEY` 앞에 절대 `NEXT_PUBLIC_`을 붙이지 마세요. 붙이면 브라우저로 전송돼요.
> 실수로 붙여도 빌드가 오류를 내며 멈추도록 막아 두었어요.

값을 넣은 뒤에는 연결이 되는지 점검해 보세요. 키 값은 화면에 보여 주지 않고, 데이터도 바꾸지 않아요.

```bash
npm run check:supabase
```

(Windows PowerShell에서는 `npm.cmd run check:supabase`) — 값 형식, 공개 키 읽기, 방문자 읽기 차단(RLS),
비밀 키 연결, 최신 `schema.sql` 적용 여부를 차례로 확인해요.

### ③ 실행하기

```bash
npm install
```

```bash
npm run dev
```

브라우저에서 http://localhost:3000 을 열어요.

### ④ 배포하기 (예: Vercel)
1. GitHub에 올린 뒤 Vercel에서 저장소를 가져와요.
2. **Settings → Environment Variables**에 위 4개 변수를 똑같이 넣어요.
3. 배포가 끝나면 HTTPS 주소로 접속해 확인해요.

> 도배 방지는 방문자 IP를 해시해서 사용해요. Vercel처럼 `X-Forwarded-For` 헤더를 플랫폼이 직접 넣어 주는 곳에 배포해야 정확해요.

---

## 2. 👩‍🏫 선생님 사용법 (Supabase 대시보드 → Table Editor)

| 하고 싶은 일 | 방법 |
| --- | --- |
| 공지 쓰기 | `notices` → **Insert row** → `title`, `content` 입력 |
| 중요 공지(맨 위 고정) | `notices`의 `is_pinned`를 `true`로 |
| 공지 숨기기 | `notices`의 `is_hidden`을 `true`로 |
| 선생님 코멘트 달기 | `yorijori_posts`의 `teacher_comment`에 내용 입력 (작성 시각은 자동 기록) |
| 글 숨기기 | `yorijori_posts`의 `is_hidden`을 `true`로 |
| 명예의 전당 기록 숨기기 | `game_scores`의 `is_hidden`을 `true`로 |

- 공지와 코멘트에도 `$x^2$` 같은 수식을 쓸 수 있어요.
- 숨긴 글은 지워지지 않고 방문자에게만 안 보여요. 다시 `false`로 바꾸면 보여요.

## 3. 🎮 미니게임 안내

### ⚡ 스피드 소인수분해 (혼자 하기)
- 60초 동안 나오는 수를 소인수분해해서 `2×2×3` 또는 `2^2×3` 처럼 직접 입력해요. (휴대폰은 화면 키패드, 컴퓨터는 키보드)
- 맞힐수록 단계가 올라가고 수가 커져요. 틀리면 "6은 소수가 아니에요" 같은 힌트가 나와요.
- 건너뛰기를 누르면 답을 보여 주고 3초가 줄어요. 맞힌 개수가 점수예요.

### 🔺 수식 피라미드 (온라인 대결, 2~8명)
1. 방장이 닉네임을 쓰고 **방 만들기** → 6자리 방 코드가 나와요.
2. 친구들은 각자 휴대폰에서 **미니게임 → 수식 피라미드**에 방 코드를 넣고 **들어가기**.
3. 방장이 **게임 시작**을 누르면 5라운드가 진행돼요. (라운드마다 3초 준비 → 60초 풀기 → 5초 결과)
4. 규칙(초안): 위 칸 = 바로 아래 두 칸의 합. 빈칸을 모두 채워 제출해요.
5. 라운드마다 먼저 맞힌 순서로 **1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점**. 5라운드 합계(최대 15점)가 명예의 전당에 자동으로 올라가요.

- 문제·정답·점수는 모두 서버가 정해요. 정답은 라운드가 끝난 뒤에만 화면에 보내요.
- 방은 6시간이 지나면 자동으로 지워져요. 끝까지 남은 사람의 점수만 기록돼요.
- 규칙은 `src/lib/pyramid/puzzle.ts`(문제 만들기)와 `supabase/schema.sql`의 `pyramid_answer`(채점)에 있어요.
  라운드 수·시간은 `src/lib/games.ts`의 `PYRAMID_RULES`예요.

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
src/proxy.ts                   요청마다 nonce를 넣은 Content-Security-Policy
next.config.ts                 보안 헤더, 비밀 키 노출 방지 검사
src/app/api/posts/route.ts     글 저장 (서버에서만)
src/app/api/scores/route.ts    점수 저장 (서버에서만, 스피드 소인수분해)
src/app/api/pyramid/route.ts   수식 피라미드 방 만들기·들어가기·상태·제출 (서버에서만)
src/lib/games.ts               게임 목록, 점수 범위, 피라미드 라운드 설정
src/lib/games/prime-factor.ts  소인수분해 문제·답 확인·힌트
src/lib/pyramid/               피라미드 문제 만들기, 서버 전용 처리(server.ts), 브라우저 요청(client.ts)
src/components/games/          게임 화면
src/lib/supabase/
  public-client.ts             읽기 전용 연결 (publishable 키, select만 노출)
  admin-client.ts              쓰기 연결 (secret 키, server-only)
src/lib/security/
  validation.ts                zod 입력값 검사
  moderation.ts                비속어·링크·개인정보 검사
  banned-words.ts              ✏️ 비속어 목록 (직접 수정)
  rate-limit.ts / ip-hash.ts   도배 방지, IP 해시
  request-guard.ts             같은 사이트 요청·JSON·크기 검사
src/components/MathText.tsx    글자 그대로 표시 + KaTeX 안전 모드
tests/                         단위 테스트
```
