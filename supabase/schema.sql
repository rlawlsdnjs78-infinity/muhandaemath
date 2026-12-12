-- ════════════════════════════════════════════════════════════════════
--  무한대수학반 ∞  Supabase 데이터베이스 설정
--
--  사용법: Supabase 대시보드 → SQL Editor → 이 파일 내용을 붙여넣고 [Run]
--  여러 번 실행해도 안전하도록 만들었어요. (기존 데이터는 지우지 않아요)
--
--  보안 원칙
--   1. 모든 테이블에 RLS(행 수준 보안)를 켜요.
--   2. 일반 방문자(anon, authenticated)는 '읽기'만 할 수 있어요.
--   3. 숨김 처리(is_hidden = true)된 행은 방문자에게 보이지 않아요.
--   4. 쓰기는 Next.js 서버가 비밀 키(service_role)로만 해요.
--   5. write_logs(도배 방지 기록)는 방문자가 읽을 수도 없어요.
-- ════════════════════════════════════════════════════════════════════


-- ────────────────────────────────────────────────────────────────────
-- 1. 테이블
-- ────────────────────────────────────────────────────────────────────

-- 공지사항 (선생님이 대시보드에서 직접 작성)
create table if not exists public.notices (
  id          bigint generated always as identity primary key,
  title       text        not null check (char_length(title) between 1 and 200),
  content     text        not null default '' check (char_length(content) <= 10000),
  is_pinned   boolean     not null default false,  -- true = 중요 공지(맨 위 고정)
  is_hidden   boolean     not null default false,  -- true = 방문자에게 숨김
  created_at  timestamptz not null default now()
);

-- 게임 점수 (명예의 전당)
create table if not exists public.game_scores (
  id          bigint generated always as identity primary key,
  game        text        not null check (game in ('speed_quiz', 'number_guess', 'equation_fill')),
  nickname    text        not null check (char_length(nickname) between 1 and 12),
  score       integer     not null,
  is_hidden   boolean     not null default false,  -- 부적절한 닉네임 기록 숨기기
  created_at  timestamptz not null default now(),
  -- 게임별로 나올 수 있는 점수 범위 (src/lib/games.ts와 같은 값)
  constraint game_scores_score_range check (
       (game = 'speed_quiz'    and score between 1  and 100)
    or (game = 'number_guess'  and score between 10 and 100 and score % 10 = 0)
    or (game = 'equation_fill' and score between 1  and 200)
  )
);

-- 요리조리 게시판
create table if not exists public.yorijori_posts (
  id                    bigint generated always as identity primary key,
  nickname              text        not null check (char_length(nickname) between 1 and 12),
  category              text        not null check (category in ('문제', '질문', '아이디어')),
  title                 text        not null check (char_length(title) between 1 and 100),
  content               text        not null check (char_length(content) between 1 and 1000),
  teacher_comment       text        check (teacher_comment is null or char_length(teacher_comment) <= 2000),
  teacher_commented_at  timestamptz,                         -- 코멘트를 쓰면 자동으로 채워져요
  is_hidden             boolean     not null default false,  -- true = 방문자에게 숨김
  created_at            timestamptz not null default now()
);

-- 도배 방지 기록 (IP 주소 원본이 아닌 HMAC-SHA256 해시값만 저장, 하루 지나면 자동 삭제)
create table if not exists public.write_logs (
  id          bigint generated always as identity primary key,
  ip_hash     text        not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  action      text        not null check (action in ('post', 'score')),
  created_at  timestamptz not null default now()
);


-- ────────────────────────────────────────────────────────────────────
-- 2. 인덱스 (목록을 빠르게 읽기 위해)
-- ────────────────────────────────────────────────────────────────────

create index if not exists notices_list_idx
  on public.notices (is_pinned desc, created_at desc) where not is_hidden;
create index if not exists game_scores_board_idx
  on public.game_scores (game, score desc, created_at asc) where not is_hidden;
create index if not exists yorijori_posts_list_idx
  on public.yorijori_posts (created_at desc) where not is_hidden;
create index if not exists yorijori_posts_category_idx
  on public.yorijori_posts (category, created_at desc) where not is_hidden;
create index if not exists write_logs_lookup_idx
  on public.write_logs (ip_hash, action, created_at desc);
create index if not exists write_logs_created_idx
  on public.write_logs (created_at);


-- ────────────────────────────────────────────────────────────────────
-- 3. 선생님 코멘트 시각 자동 기록
-- ────────────────────────────────────────────────────────────────────

create or replace function public.set_teacher_commented_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.teacher_comment is distinct from old.teacher_comment then
    if nullif(btrim(coalesce(new.teacher_comment, '')), '') is null then
      new.teacher_commented_at := null;
    else
      new.teacher_commented_at := now();
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.set_teacher_commented_at() from public, anon, authenticated;

drop trigger if exists yorijori_posts_teacher_comment on public.yorijori_posts;
create trigger yorijori_posts_teacher_comment
  before insert or update of teacher_comment on public.yorijori_posts
  for each row execute function public.set_teacher_commented_at();


-- ────────────────────────────────────────────────────────────────────
-- 4. 권한: 방문자는 읽기만, 쓰기는 서버(service_role)만
-- ────────────────────────────────────────────────────────────────────

-- 혹시 열려 있을지 모르는 쓰기 권한을 모두 회수
revoke all on table public.notices, public.game_scores, public.yorijori_posts, public.write_logs
  from anon, authenticated;

-- 번호 생성기(시퀀스)도 방문자는 쓸 수 없게
revoke all on sequence public.notices_id_seq, public.game_scores_id_seq,
  public.yorijori_posts_id_seq, public.write_logs_id_seq
  from anon, authenticated;

-- 방문자: 공개 테이블 '읽기'만 (write_logs는 읽기도 불가)
grant select on table public.notices, public.game_scores, public.yorijori_posts
  to anon, authenticated;

-- 서버(비밀 키 = service_role)
grant select, insert, update, delete
  on table public.notices, public.game_scores, public.yorijori_posts, public.write_logs
  to service_role;


-- ────────────────────────────────────────────────────────────────────
-- 5. RLS (행 수준 보안)
-- ────────────────────────────────────────────────────────────────────

alter table public.notices        enable row level security;
alter table public.game_scores    enable row level security;
alter table public.yorijori_posts enable row level security;
alter table public.write_logs     enable row level security;

-- 공지: 숨기지 않은 것만 읽기
drop policy if exists "방문자는 숨기지 않은 공지만 읽기" on public.notices;
create policy "방문자는 숨기지 않은 공지만 읽기"
  on public.notices for select
  to anon, authenticated
  using (is_hidden = false);

-- 점수: 숨기지 않은 것만 읽기
drop policy if exists "방문자는 숨기지 않은 점수만 읽기" on public.game_scores;
create policy "방문자는 숨기지 않은 점수만 읽기"
  on public.game_scores for select
  to anon, authenticated
  using (is_hidden = false);

-- 요리조리: 숨기지 않은 글만 읽기
drop policy if exists "방문자는 숨기지 않은 글만 읽기" on public.yorijori_posts;
create policy "방문자는 숨기지 않은 글만 읽기"
  on public.yorijori_posts for select
  to anon, authenticated
  using (is_hidden = false);

-- write_logs: 정책 없음 → 방문자는 읽기·쓰기 모두 불가 (service_role만 사용)
-- insert / update / delete 정책은 어떤 테이블에도 만들지 않아요 → 방문자는 쓰기 불가


-- ────────────────────────────────────────────────────────────────────
-- 6. 도배 방지 함수 (서버만 실행 가능)
--    같은 사용자(ip_hash)가 p_window_seconds 안에 같은 동작을 했으면 false,
--    아니면 기록을 남기고 true. 동시에 여러 요청이 와도 한 번만 통과해요.
-- ────────────────────────────────────────────────────────────────────

create or replace function public.claim_write_slot(
  p_ip_hash        text,
  p_action         text,
  p_window_seconds integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid ip hash';
  end if;
  if p_action is null or p_action not in ('post', 'score') then
    raise exception 'invalid action';
  end if;
  if p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'invalid window';
  end if;

  -- 같은 사용자·같은 동작의 요청은 한 줄로 세워서 처리
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash || ':' || p_action, 0));

  if exists (
    select 1
      from public.write_logs
     where ip_hash = p_ip_hash
       and action = p_action
       and created_at > now() - make_interval(secs => p_window_seconds)
  ) then
    return false;
  end if;

  insert into public.write_logs (ip_hash, action) values (p_ip_hash, p_action);

  -- 개인정보 최소 보관: 하루가 지난 기록은 지워요.
  delete from public.write_logs where created_at < now() - interval '1 day';

  return true;
end;
$$;

-- 방문자는 이 함수를 실행할 수 없어요. (서버의 비밀 키로만 실행)
revoke all on function public.claim_write_slot(text, text, integer) from public, anon, authenticated;
grant execute on function public.claim_write_slot(text, text, integer) to service_role;


-- ────────────────────────────────────────────────────────────────────
-- 7. 첫 공지 (테이블이 비어 있을 때만 1개 추가)
-- ────────────────────────────────────────────────────────────────────

insert into public.notices (title, content, is_pinned)
select
  '무한대수학반에 오신 것을 환영해요! ∞',
  E'무한대수학반 홈페이지가 열렸어요.\n\n'
  || E'🎮 미니게임: 계산 실력을 겨루고 명예의 전당에 이름을 올려 보세요.\n'
  || E'🔍 요리조리: 수학 문제, 궁금한 점, 아이디어를 자유롭게 나눠요. 수식은 $x^2+1$ 처럼 써요.\n\n'
  || E'⚠️ 실명, 전화번호, 주소 같은 개인정보는 절대 쓰지 마세요. 닉네임만 사용해요.',
  true
where not exists (select 1 from public.notices);


-- ════════════════════════════════════════════════════════════════════
--  👩‍🏫 선생님 사용법 (Supabase 대시보드 → Table Editor)
--
--  • 공지 쓰기     : notices → Insert row → title, content 입력
--                     중요 공지는 is_pinned = true
--  • 공지 숨기기   : notices → 해당 행의 is_hidden = true
--  • 코멘트 달기   : yorijori_posts → 해당 글의 teacher_comment에 내용 입력
--                     (teacher_commented_at은 자동으로 채워져요)
--  • 글 숨기기     : yorijori_posts → 해당 글의 is_hidden = true
--  • 점수 숨기기   : game_scores → 해당 기록의 is_hidden = true
--
--  SQL로 하고 싶다면 예시:
--    insert into public.notices (title, content, is_pinned) values ('제목', '내용', false);
--    update public.yorijori_posts set teacher_comment = '좋은 질문이에요!' where id = 1;
--    update public.yorijori_posts set is_hidden = true where id = 1;
-- ════════════════════════════════════════════════════════════════════
