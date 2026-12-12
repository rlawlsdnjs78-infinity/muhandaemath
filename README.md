# ∞ 무한대수학반

중·고등학생을 위한 수학 수업 운영 홈페이지예요. Next.js 16 · Tailwind CSS 4 · Supabase로 만들었어요.

| 메뉴 | 내용 |
| --- | --- |
| 🏠 홈 | 소개, 최근 공지 3개, 명예의 전당 TOP 5, 요리조리 최신 글 3개 |
| 🎮 미니게임 | ⚡ 사칙연산 스피드 퀴즈 · 🎯 숫자 맞히기 · 🧩 등식 완성 + 게임별 명예의 전당(TOP 10) |
| 📢 공지사항 | 중요 공지 맨 위 고정, 최신순, 제목을 누르면 펼쳐짐 |
| 🔍 요리조리 | 문제/질문/아이디어 탐구 게시판, 분류별 보기, 선생님 코멘트, LaTeX 수식(`$x^2+1$`) |

보안 설계와 점검 결과는 [SECURITY.md](./SECURITY.md)에 정리해 두었어요.

---

## 1. 처음 설정하기

### ① Supabase 프로젝트 만들기
1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만들어요.
2. 왼쪽 메뉴 **SQL Editor** → `supabase/schema.sql` 내용을 전부 붙여넣고 **Run**.
   - 테이블 4개(notices, game_scores, yorijori_posts, write_logs), RLS 정책, 도배 방지 함수, 환영 공지 1개가 만들어져요.
   - 여러 번 실행해도 기존 데이터는 지워지지 않아요.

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

## 3. ✏️ 비속어 목록 고치기

`src/lib/security/banned-words.ts` 파일의 `BANNED_WORDS` 목록에 단어를 추가하면 돼요.
정상 낱말인데 걸리는 경우(예: "시발점")는 `ALLOWED_WORDS`에 넣어요. 고친 뒤에는 다시 배포해야 적용돼요.

## 4. 개발자용 명령

```bash
npm run test       # 보안 검사 단위 테스트 (vitest)
```

```bash
npm run lint && npm run typecheck && npm run build
```

```bash
npm audit
```

## 5. 폴더 구조

```
supabase/schema.sql            데이터베이스(테이블·RLS·도배 방지 함수)
src/proxy.ts                   요청마다 nonce를 넣은 Content-Security-Policy
next.config.ts                 보안 헤더, 비밀 키 노출 방지 검사
src/app/api/posts/route.ts     글 저장 (서버에서만)
src/app/api/scores/route.ts    점수 저장 (서버에서만)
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
