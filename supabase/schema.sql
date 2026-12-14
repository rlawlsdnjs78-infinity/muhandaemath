-- ════════════════════════════════════════════════════════════════════
--  무한대수학반 ∞  Supabase 데이터베이스 설정
--
--  사용법: Supabase 대시보드 → SQL Editor → 이 파일 내용을 붙여넣고 [Run]
--  여러 번 실행해도 안전하도록 만들었어요.
--  (공지·글·점수는 지우지 않아요. 단, 없어진 옛 미니게임
--   — 스피드 퀴즈·숫자 맞히기·등식 완성 — 의 명예의 전당 기록은 지워요.)
--
--  보안 원칙
--   1. 모든 테이블에 RLS(행 수준 보안)를 켜요.
--   2. 일반 방문자(anon, authenticated)는 '읽기'만 할 수 있어요.
--   3. 숨김 처리(is_hidden = true)된 행은 방문자에게 보이지 않아요.
--   4. 쓰기는 Next.js 서버가 비밀 키(service_role)로만 해요.
--   5. write_logs(도배 방지 기록)와 pyramid_*(온라인 대결 방) 테이블은
--      방문자가 읽을 수도 없어요. (플레이어 비밀 토큰의 해시값이 들어 있어요)
--      pyramid_* 는 처음 만든 대결 게임의 이름이고, 지금은 수식 피라미드와 양팔 저울이 함께 써요.
--   6. profiles(회원 닉네임)도 방문자가 읽을 수 없어요. 글·점수의 user_id(누가 썼는지)
--      칸은 방문자에게 보여 주지 않아요. (로그인은 Supabase Auth의 구글 로그인을 써요)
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
--   게임 종류·점수 범위 제약조건은 아래 '1-1'에서 만들어요. (게임이 바뀌어도 다시 실행하면 맞춰져요)
create table if not exists public.game_scores (
  id          bigint generated always as identity primary key,
  game        text        not null,
  nickname    text        not null check (char_length(nickname) between 1 and 12),
  score       integer     not null,
  is_hidden   boolean     not null default false,  -- 부적절한 닉네임 기록 숨기기
  created_at  timestamptz not null default now()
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
--   action 종류 제약조건은 아래 '1-1'에서 만들어요.
create table if not exists public.write_logs (
  id          bigint generated always as identity primary key,
  ip_hash     text        not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  action      text        not null,
  created_at  timestamptz not null default now()
);

-- 온라인 대결(수식 피라미드·양팔 저울): 방
--   rounds에는 라운드별 문제와 정답이 들어 있어서 서버만 읽어요.
--   방은 만든 지 6시간이 지나면 자동으로 지워져요.
--   게임 종류(game) 칸은 아래에서 추가해요. (이미 만든 테이블에도 들어가도록)
create table if not exists public.pyramid_rooms (
  id                 bigint generated always as identity primary key,
  code               text        not null check (code ~ '^[0-9]{6}$'),          -- 6자리 방 코드
  status             text        not null default 'lobby'
                                 check (status in ('lobby', 'playing', 'finished')),
  host_player_id     bigint,                                                      -- 방장
  -- 게임 규칙 (src/lib/games.ts의 PYRAMID_RULES와 같은 값)
  total_rounds       smallint    not null default 5  check (total_rounds between 1 and 5),
  round_seconds      smallint    not null default 60 check (round_seconds between 10 and 300),
  countdown_seconds  smallint    not null default 3  check (countdown_seconds between 0 and 10),
  break_seconds      smallint    not null default 5  check (break_seconds between 1 and 30),
  max_players        smallint    not null default 8  check (max_players between 2 and 30),
  rounds             jsonb,                                                       -- 라운드별 문제와 정답 (아래 설명)
  current_round      smallint    not null default 0,
  round_started_at   timestamptz,
  round_closed_at    timestamptz,
  created_at         timestamptz not null default now(),
  finished_at        timestamptz
);

-- 대결 방의 게임 종류: 'pyramid'(수식 피라미드) · 'balance'(양팔 저울)
--   rounds 형식 — 수식 피라미드: [{rows, cells, solution}, …]
--                 양팔 저울:     [{scales: [{left: {counts, weight}, right: {counts, weight}}, …], solution}, …]
--   (종류 제약조건은 아래 '1-1'에서 만들어요. 예전에 만든 방은 모두 수식 피라미드예요.)
alter table public.pyramid_rooms add column if not exists game text not null default 'pyramid';

-- 온라인 대결: 참가자
--   token_hash: 참가할 때 받은 비밀 토큰의 SHA-256 해시 (토큰 원본은 저장하지 않아요)
create table if not exists public.pyramid_players (
  id              bigint generated always as identity primary key,
  room_id         bigint      not null references public.pyramid_rooms (id) on delete cascade,
  nickname        text        not null check (char_length(nickname) between 1 and 12),
  token_hash      text        not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  score           integer     not null default 0 check (score >= 0),
  joined_at       timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  last_answer_at  timestamptz,
  left_at         timestamptz
);

-- 회원 (구글로 로그인한 뒤 닉네임을 정하면 만들어져요)
--   구글 계정 정보(이메일 등)는 Supabase Auth(auth.users)에만 있고, 여기에는 닉네임만 저장해요.
--   회원 닉네임은 겹치지 않아요. (대소문자 구분 없이)
create table if not exists public.profiles (
  id            uuid        primary key references auth.users (id) on delete cascade,
  nickname      text        not null check (char_length(nickname) between 1 and 12),
  nickname_key  text        generated always as (lower(nickname)) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 글·점수·대결 참가자를 회원 계정과 연결 (로그인하지 않고 쓴 것은 비어 있어요)
--   회원이 탈퇴하면 연결만 끊기고(null) 글과 기록은 남아요.
alter table public.yorijori_posts  add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.game_scores     add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.pyramid_players add column if not exists user_id uuid references auth.users (id) on delete set null;

-- 온라인 대결: 라운드별로 맞힌 기록 (순위·점수)
create table if not exists public.pyramid_solves (
  room_id    bigint      not null references public.pyramid_rooms (id) on delete cascade,
  round      smallint    not null,
  player_id  bigint      not null references public.pyramid_players (id) on delete cascade,
  rank       smallint    not null check (rank >= 1),
  points     smallint    not null check (points between 0 and 3),
  solved_at  timestamptz not null default now(),
  primary key (room_id, round, player_id)
);


-- ────────────────────────────────────────────────────────────────────
-- 1-1. 게임 종류·점수 범위·도배 방지 동작 제약조건 (다시 실행하면 최신 규칙으로 맞춰져요)
-- ────────────────────────────────────────────────────────────────────

alter table public.game_scores drop constraint if exists game_scores_game_check;
alter table public.game_scores drop constraint if exists game_scores_score_range;

-- 없어진 옛 미니게임의 기록은 지워요. (지우지 않으면 아래 제약조건을 만들 수 없어요)
delete from public.game_scores where game not in ('prime_factor', 'pyramid', 'balance');

alter table public.game_scores
  add constraint game_scores_game_check check (game in ('prime_factor', 'pyramid', 'balance'));

-- 게임별로 나올 수 있는 점수 범위 (src/lib/games.ts와 같은 값)
--   스피드 소인수분해: 맞힌 개수 1~60
--   수식 피라미드·양팔 저울: 대결 점수 1~15 (5라운드 × 최대 3점)
alter table public.game_scores
  add constraint game_scores_score_range check (
       (game = 'prime_factor'           and score between 1 and 60)
    or (game in ('pyramid', 'balance') and score between 1 and 15)
  );

alter table public.pyramid_rooms drop constraint if exists pyramid_rooms_game_check;
alter table public.pyramid_rooms
  add constraint pyramid_rooms_game_check check (game in ('pyramid', 'balance'));

alter table public.write_logs drop constraint if exists write_logs_action_check;
alter table public.write_logs
  add constraint write_logs_action_check check (action in ('post', 'score', 'room', 'join', 'profile'));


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
create unique index if not exists pyramid_rooms_active_code_idx
  on public.pyramid_rooms (code) where status <> 'finished';   -- 진행 중인 방끼리는 코드가 겹치지 않게
create index if not exists pyramid_rooms_created_idx
  on public.pyramid_rooms (created_at);
create unique index if not exists pyramid_players_nickname_idx
  on public.pyramid_players (room_id, lower(nickname));          -- 한 방 안에서는 닉네임이 겹치지 않게
create unique index if not exists profiles_nickname_key_idx
  on public.profiles (nickname_key);                             -- 회원 닉네임은 겹치지 않게
create index if not exists yorijori_posts_user_idx
  on public.yorijori_posts (user_id) where user_id is not null;
create index if not exists game_scores_user_idx
  on public.game_scores (user_id) where user_id is not null;
create index if not exists pyramid_players_user_idx
  on public.pyramid_players (user_id) where user_id is not null;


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

-- 혹시 열려 있을지 모르는 쓰기 권한을 모두 회수 (칸별 권한도 함께 회수돼요)
revoke all on table public.notices, public.game_scores, public.yorijori_posts, public.write_logs,
  public.pyramid_rooms, public.pyramid_players, public.pyramid_solves, public.profiles
  from anon, authenticated;

-- 번호 생성기(시퀀스)도 방문자는 쓸 수 없게
revoke all on sequence public.notices_id_seq, public.game_scores_id_seq,
  public.yorijori_posts_id_seq, public.write_logs_id_seq,
  public.pyramid_rooms_id_seq, public.pyramid_players_id_seq
  from anon, authenticated;

-- 방문자: 공개 테이블 '읽기'만 (write_logs, pyramid_*, profiles 는 읽기도 불가)
grant select on table public.notices to anon, authenticated;
--   점수와 글은 user_id(누가 썼는지) 칸을 빼고 읽을 수 있어요.
grant select (id, game, nickname, score, is_hidden, created_at)
  on table public.game_scores to anon, authenticated;
grant select (id, nickname, category, title, content, teacher_comment, teacher_commented_at, is_hidden, created_at)
  on table public.yorijori_posts to anon, authenticated;

-- 서버(비밀 키 = service_role)
grant select, insert, update, delete
  on table public.notices, public.game_scores, public.yorijori_posts, public.write_logs,
    public.pyramid_rooms, public.pyramid_players, public.pyramid_solves, public.profiles
  to service_role;


-- ────────────────────────────────────────────────────────────────────
-- 5. RLS (행 수준 보안)
-- ────────────────────────────────────────────────────────────────────

alter table public.notices        enable row level security;
alter table public.game_scores    enable row level security;
alter table public.yorijori_posts enable row level security;
alter table public.write_logs     enable row level security;
alter table public.pyramid_rooms   enable row level security;
alter table public.pyramid_players enable row level security;
alter table public.pyramid_solves  enable row level security;
alter table public.profiles        enable row level security;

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

-- write_logs, pyramid_*, profiles: 정책 없음 → 방문자는 읽기·쓰기 모두 불가 (service_role만 사용)
--   로그인한 회원(authenticated)도 데이터베이스에 직접 쓰지 않고, 항상 Next.js 서버를 거쳐요.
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
  if p_action is null or p_action not in ('post', 'score', 'profile') then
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


-- 여러 번 허용하는 도배 방지 (방 만들기·방 들어가기)
--   같은 사용자(ip_hash)가 p_window_seconds 안에 p_max_count번까지만 통과해요.
--   학교에서는 반 전체가 같은 IP로 보일 수 있어서, 1번만이 아니라 넉넉한 횟수를 허용해요.
create or replace function public.claim_write_quota(
  p_ip_hash        text,
  p_action         text,
  p_window_seconds integer,
  p_max_count      integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid ip hash';
  end if;
  if p_action is null or p_action not in ('room', 'join') then
    raise exception 'invalid action';
  end if;
  if p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'invalid window';
  end if;
  if p_max_count is null or p_max_count < 1 or p_max_count > 1000 then
    raise exception 'invalid max count';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash || ':' || p_action, 0));

  select count(*) into v_count
    from public.write_logs
   where ip_hash = p_ip_hash
     and action = p_action
     and created_at > now() - make_interval(secs => p_window_seconds);

  if v_count >= p_max_count then
    return false;
  end if;

  insert into public.write_logs (ip_hash, action) values (p_ip_hash, p_action);
  delete from public.write_logs where created_at < now() - interval '1 day';
  return true;
end;
$$;

revoke all on function public.claim_write_quota(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_write_quota(text, text, integer, integer) to service_role;


-- ────────────────────────────────────────────────────────────────────
-- 7. 온라인 대결 함수 — 수식 피라미드·양팔 저울 공용 (서버만 실행 가능)
--
--   • 방마다 게임 종류(game)가 있고, 문제를 보여 주는 방법과 채점 방법만 게임마다 달라요.
--   • 게임 진행(라운드 시작·끝, 순위, 점수)은 모두 데이터베이스 시계(now())로 판단해요.
--   • 방 하나의 요청은 그 방 행을 잠가(for update) 한 줄로 세워 처리하므로
--     여러 명이 동시에 정답을 내도 순위가 겹치지 않아요.
--   • 참가자는 비밀 토큰의 해시값(p_token_hash)으로 확인해요.
--   • 대결이 끝나면 1점 이상인 참가자의 점수를 game_scores(명예의 전당)에 저장해요.
--     점수는 서버가 직접 계산하므로 브라우저에서 위조할 수 없어요.
-- ────────────────────────────────────────────────────────────────────

-- 방장이 나갔거나 대기실에서 빠졌으면 가장 먼저 들어온 사람에게 방장을 넘겨요.
-- 남은 사람이 없으면 방을 닫아요. (호출하는 쪽에서 방 행을 잠근 상태여야 해요)
create or replace function public.pyramid_fix_host(p_room_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_host bigint;
begin
  select host_player_id into v_host from public.pyramid_rooms where id = p_room_id;

  if exists (
    select 1 from public.pyramid_players
     where id = v_host and room_id = p_room_id and left_at is null
  ) then
    return;
  end if;

  select id into v_host
    from public.pyramid_players
   where room_id = p_room_id and left_at is null
   order by joined_at, id
   limit 1;

  if v_host is null then
    update public.pyramid_rooms
       set status = 'finished', finished_at = now(), host_player_id = null
     where id = p_room_id and status <> 'finished';
  else
    update public.pyramid_rooms set host_player_id = v_host where id = p_room_id;
  end if;
end;
$$;

-- 시간에 따라 게임을 다음 단계로 넘겨요. (호출하는 쪽에서 방 행을 잠근 상태여야 해요)
--   대기실: 90초 넘게 연락이 없는 사람(창을 닫은 사람)은 빼요.
--   라운드 중: 시간이 다 됐거나 연결된 사람이 모두 맞혔으면 라운드를 끝내요.
--   쉬는 시간이 끝나면: 다음 라운드를 시작하거나, 마지막이면 대결을 끝내고 점수를 저장해요.
create or replace function public.pyramid_advance(p_room_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r public.pyramid_rooms%rowtype;
begin
  select * into r from public.pyramid_rooms where id = p_room_id;
  if not found then
    return;
  end if;

  if r.status = 'lobby' then
    delete from public.pyramid_players
     where room_id = r.id and last_seen_at < now() - interval '90 seconds';
    perform public.pyramid_fix_host(r.id);
    return;
  end if;

  if r.status <> 'playing' then
    return;
  end if;

  if r.round_closed_at is null and now() >= r.round_started_at then
    if now() >= r.round_started_at + make_interval(secs => r.round_seconds) then
      r.round_closed_at := r.round_started_at + make_interval(secs => r.round_seconds);
      update public.pyramid_rooms set round_closed_at = r.round_closed_at where id = r.id;
    elsif not exists (
      select 1
        from public.pyramid_players p
       where p.room_id = r.id
         and p.left_at is null
         and p.last_seen_at > now() - interval '10 seconds'
         and not exists (
           select 1 from public.pyramid_solves s
            where s.room_id = r.id and s.round = r.current_round and s.player_id = p.id
         )
    ) then
      r.round_closed_at := now();
      update public.pyramid_rooms set round_closed_at = r.round_closed_at where id = r.id;
    end if;
  end if;

  if r.round_closed_at is not null
     and now() >= r.round_closed_at + make_interval(secs => r.break_seconds) then
    if r.current_round < r.total_rounds then
      update public.pyramid_rooms
         set current_round    = current_round + 1,
             round_started_at = now() + make_interval(secs => r.countdown_seconds),
             round_closed_at  = null
       where id = r.id;
    else
      update public.pyramid_rooms
         set status = 'finished', finished_at = now()
       where id = r.id;

      insert into public.game_scores (game, nickname, score, user_id)
      select r.game, p.nickname, p.score, p.user_id
        from public.pyramid_players p
       where p.room_id = r.id
         and p.left_at is null
         and p.score between 1 and 15;
    end if;
  end if;
end;
$$;

-- 예전 버전(회원 연결 전, 게임 종류 추가 전)의 함수는 지워요. (이름이 같은 함수가 두 개 있으면 헷갈려요)
drop function if exists public.pyramid_create_room(text, text, text);
drop function if exists public.pyramid_join(text, text, text);
drop function if exists public.pyramid_create_room(text, text, text, uuid);
drop function if exists public.pyramid_join(text, text, text, uuid);
drop function if exists public.pyramid_start(text, text, jsonb);

-- 방 만들기: 코드가 이미 쓰이고 있으면 false (서버가 다른 코드로 다시 시도해요)
--   p_user_id: 로그인한 회원이면 계정 id, 아니면 null
--   p_game: 'pyramid'(수식 피라미드) · 'balance'(양팔 저울)
create or replace function public.pyramid_create_room(
  p_code       text,
  p_nickname   text,
  p_token_hash text,
  p_user_id    uuid default null,
  p_game       text default 'pyramid'
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_room   bigint;
  v_player bigint;
begin
  if p_code is null or p_code !~ '^[0-9]{6}$' then
    raise exception 'invalid code';
  end if;
  if p_nickname is null or char_length(p_nickname) not between 1 and 12 then
    raise exception 'invalid nickname';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid token';
  end if;
  if p_game is null or p_game not in ('pyramid', 'balance') then
    raise exception 'invalid game';
  end if;

  -- 개인정보 최소 보관: 만든 지 6시간이 지난 방은 참가자 기록과 함께 지워요.
  delete from public.pyramid_rooms where created_at < now() - interval '6 hours';

  begin
    insert into public.pyramid_rooms (code, game) values (p_code, p_game) returning id into v_room;
  exception when unique_violation then
    return false;
  end;

  insert into public.pyramid_players (room_id, nickname, token_hash, user_id)
  values (v_room, p_nickname, p_token_hash, p_user_id)
  returning id into v_player;

  update public.pyramid_rooms set host_player_id = v_player where id = v_room;
  return true;
end;
$$;

-- 방 들어가기: 'ok' | 'not_found' | 'other_game' | 'started' | 'full' | 'nickname_taken'
--   p_game: 들어가려는 게임. 방의 게임과 다르면 'other_game'
create or replace function public.pyramid_join(
  p_code       text,
  p_nickname   text,
  p_token_hash text,
  p_user_id    uuid default null,
  p_game       text default 'pyramid'
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r       public.pyramid_rooms%rowtype;
  v_count integer;
begin
  if p_code is null or p_code !~ '^[0-9]{6}$' then
    raise exception 'invalid code';
  end if;
  if p_nickname is null or char_length(p_nickname) not between 1 and 12 then
    raise exception 'invalid nickname';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid token';
  end if;

  select * into r from public.pyramid_rooms
   where code = p_code and status <> 'finished'
   for update;
  if not found then
    return 'not_found';
  end if;

  perform public.pyramid_advance(r.id);
  select * into r from public.pyramid_rooms where id = r.id;

  if r.status = 'finished' then
    return 'not_found';
  end if;
  if r.game is distinct from p_game then
    return 'other_game';
  end if;
  if r.status <> 'lobby' then
    return 'started';
  end if;

  select count(*) into v_count
    from public.pyramid_players
   where room_id = r.id and left_at is null;
  if v_count >= r.max_players then
    return 'full';
  end if;

  if exists (
    select 1 from public.pyramid_players
     where room_id = r.id and lower(nickname) = lower(p_nickname)
  ) then
    return 'nickname_taken';
  end if;

  insert into public.pyramid_players (room_id, nickname, token_hash, user_id)
  values (r.id, p_nickname, p_token_hash, p_user_id);
  return 'ok';
end;
$$;

-- 게임 시작 (방장만): 'ok' | 'not_found' | 'not_host' | 'not_lobby' | 'need_players'
--   p_rounds: 서버가 만든 라운드별 문제와 정답 (형식은 위 pyramid_rooms 설명 참고)
--   p_game: 서버가 문제를 만든 게임. 방의 게임과 다르면 'not_found'
create or replace function public.pyramid_start(
  p_code       text,
  p_token_hash text,
  p_rounds     jsonb,
  p_game       text default 'pyramid'
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r         public.pyramid_rooms%rowtype;
  v_room_id bigint;
  v_player  bigint;
  v_count   integer;
  v_round   jsonb;
begin
  select room_id into v_room_id
    from public.pyramid_players
   where token_hash = p_token_hash and left_at is null;
  if not found then
    return 'not_found';
  end if;

  select * into r from public.pyramid_rooms where id = v_room_id and code = p_code for update;
  if not found then
    return 'not_found';
  end if;

  perform public.pyramid_advance(r.id);
  select * into r from public.pyramid_rooms where id = r.id;

  select id into v_player
    from public.pyramid_players
   where token_hash = p_token_hash and room_id = r.id and left_at is null;
  if not found or r.game is distinct from p_game then
    return 'not_found';
  end if;
  if r.status <> 'lobby' then
    return 'not_lobby';
  end if;
  if r.host_player_id is distinct from v_player then
    return 'not_host';
  end if;

  select count(*) into v_count
    from public.pyramid_players
   where room_id = r.id and left_at is null;
  if v_count < 2 then
    return 'need_players';
  end if;

  -- 서버가 보낸 문제 형식 확인
  if jsonb_typeof(p_rounds) is distinct from 'array' or jsonb_array_length(p_rounds) < r.total_rounds then
    raise exception 'invalid rounds';
  end if;
  for v_round in select value from jsonb_array_elements(p_rounds) loop
    if jsonb_typeof(v_round -> 'solution') is distinct from 'array'
       or exists (
         select 1 from jsonb_array_elements(v_round -> 'solution') e
          where jsonb_typeof(e) is distinct from 'number'
       ) then
      raise exception 'invalid rounds';
    end if;
    if r.game = 'balance' then
      -- 양팔 저울: 저울 1~2개, 찾을 무게(정답) 1~2개
      if jsonb_typeof(v_round -> 'scales') is distinct from 'array'
         or jsonb_array_length(v_round -> 'scales') not between 1 and 2
         or jsonb_array_length(v_round -> 'solution') not between 1 and 2 then
        raise exception 'invalid rounds';
      end if;
    elsif jsonb_typeof(v_round -> 'cells') is distinct from 'array'
       or jsonb_array_length(v_round -> 'cells') not in (6, 10, 15)
       or jsonb_array_length(v_round -> 'cells') <> jsonb_array_length(v_round -> 'solution') then
      raise exception 'invalid rounds';
    end if;
  end loop;

  update public.pyramid_rooms
     set status           = 'playing',
         rounds           = p_rounds,
         current_round    = 1,
         round_started_at = now() + make_interval(secs => r.countdown_seconds),
         round_closed_at  = null
   where id = r.id;
  return 'ok';
end;
$$;

-- 현재 상태 (참가자 화면이 1초쯤마다 불러요). 방이 없거나 참가자가 아니면 null
--   문제는 라운드 시작 시각이 된 뒤에만, 정답은 라운드가 끝난 뒤에만 보내요.
--   문제: 수식 피라미드는 cells(빈칸은 null), 양팔 저울은 scales(저울 모양)
create or replace function public.pyramid_state(
  p_code       text,
  p_token_hash text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r          public.pyramid_rooms%rowtype;
  v_room_id  bigint;
  v_player   bigint;
  v_round    jsonb;
  v_cells    jsonb;
  v_scales   jsonb;
  v_solution jsonb;
  v_players  jsonb;
begin
  select room_id into v_room_id
    from public.pyramid_players
   where token_hash = p_token_hash and left_at is null;
  if not found then
    return null;
  end if;

  select * into r from public.pyramid_rooms where id = v_room_id and code = p_code for update;
  if not found then
    return null;
  end if;

  update public.pyramid_players
     set last_seen_at = now()
   where token_hash = p_token_hash
     and room_id = r.id
     and left_at is null
     and last_seen_at < now() - interval '2 seconds';

  perform public.pyramid_advance(r.id);
  select * into r from public.pyramid_rooms where id = r.id;

  select id into v_player
    from public.pyramid_players
   where token_hash = p_token_hash and room_id = r.id and left_at is null;
  if not found then
    return null;
  end if;

  if r.status = 'playing' and r.current_round >= 1 and now() >= r.round_started_at then
    v_round := r.rounds -> (r.current_round - 1);
    if r.game = 'balance' then
      v_scales := v_round -> 'scales';
    else
      v_cells := v_round -> 'cells';
    end if;
    if r.round_closed_at is not null then
      v_solution := v_round -> 'solution';
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id',        p.id,
           'nickname',  p.nickname,
           'score',     p.score,
           'isHost',    p.id = r.host_player_id,
           'isMe',      p.id = v_player,
           'connected', p.last_seen_at > now() - interval '10 seconds',
           'left',      p.left_at is not null,
           'rank',      s.rank,
           'points',    s.points
         ) order by p.score desc, p.joined_at, p.id), '[]'::jsonb)
    into v_players
    from public.pyramid_players p
    left join public.pyramid_solves s
      on s.room_id = r.id and s.round = r.current_round and s.player_id = p.id
   where p.room_id = r.id;

  return jsonb_build_object(
    'now',            floor(extract(epoch from now()) * 1000),
    'code',           r.code,
    'game',           r.game,
    'status',         r.status,
    'meId',           v_player,
    'isHost',         r.host_player_id = v_player,
    'round',          r.current_round,
    'totalRounds',    r.total_rounds,
    'roundSeconds',   r.round_seconds,
    'breakSeconds',   r.break_seconds,
    'maxPlayers',     r.max_players,
    'roundStartsAt',  floor(extract(epoch from r.round_started_at) * 1000),
    'roundClosedAt',  floor(extract(epoch from r.round_closed_at) * 1000),
    'cells',          v_cells,
    'scales',         v_scales,
    'solution',       v_solution,
    'players',        v_players
  );
end;
$$;

-- 답 내기: {result: 'correct'|'wrong'|'already'|'closed'|'too_fast'|'not_found', rank, points}
--   p_answers — 수식 피라미드: 빈칸에 쓴 수 (칸 번호가 작은 빈칸부터 차례로)
--               양팔 저울:     찾은 무게 (■, ● 차례로)
create or replace function public.pyramid_answer(
  p_code       text,
  p_token_hash text,
  p_round      integer,
  p_answers    integer[]
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r          public.pyramid_rooms%rowtype;
  v_room_id  bigint;
  v_player   bigint;
  v_last     timestamptz;
  v_expected integer[];
  v_rank     integer;
  v_points   integer;
begin
  select room_id into v_room_id
    from public.pyramid_players
   where token_hash = p_token_hash and left_at is null;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;

  select * into r from public.pyramid_rooms where id = v_room_id and code = p_code for update;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;

  perform public.pyramid_advance(r.id);
  select * into r from public.pyramid_rooms where id = r.id;

  select id, last_answer_at into v_player, v_last
    from public.pyramid_players
   where token_hash = p_token_hash and room_id = r.id and left_at is null;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;

  if r.status <> 'playing'
     or r.current_round <> p_round
     or r.round_closed_at is not null
     or now() < r.round_started_at then
    return jsonb_build_object('result', 'closed');
  end if;

  select rank, points into v_rank, v_points
    from public.pyramid_solves
   where room_id = r.id and round = r.current_round and player_id = v_player;
  if found then
    return jsonb_build_object('result', 'already', 'rank', v_rank, 'points', v_points);
  end if;

  -- 마구 눌러 맞히기 방지: 0.7초에 한 번만
  if v_last is not null and v_last > now() - interval '700 milliseconds' then
    return jsonb_build_object('result', 'too_fast');
  end if;
  update public.pyramid_players set last_answer_at = now() where id = v_player;

  if r.game = 'balance' then
    select coalesce(array_agg((s.value #>> '{}')::integer order by s.ord), '{}')
      into v_expected
      from jsonb_array_elements(r.rounds -> (r.current_round - 1) -> 'solution') with ordinality as s(value, ord);
  else
    select coalesce(array_agg((s.value #>> '{}')::integer order by c.ord), '{}')
      into v_expected
      from jsonb_array_elements(r.rounds -> (r.current_round - 1) -> 'cells') with ordinality as c(value, ord)
      join jsonb_array_elements(r.rounds -> (r.current_round - 1) -> 'solution') with ordinality as s(value, ord)
        on s.ord = c.ord
     where c.value = 'null'::jsonb;
  end if;

  if p_answers is distinct from v_expected then
    return jsonb_build_object('result', 'wrong');
  end if;

  select count(*) + 1 into v_rank
    from public.pyramid_solves
   where room_id = r.id and round = r.current_round;
  -- 1등 3점, 2등 2점, 그 밖에 맞힌 사람 1점 (src/lib/games.ts의 MATCH_RULES.points와 같은 값)
  v_points := case v_rank when 1 then 3 when 2 then 2 else 1 end;

  insert into public.pyramid_solves (room_id, round, player_id, rank, points)
  values (r.id, r.current_round, v_player, v_rank, v_points);
  update public.pyramid_players set score = score + v_points where id = v_player;

  -- 모두 맞혔으면 라운드를 끝내요.
  perform public.pyramid_advance(r.id);

  return jsonb_build_object('result', 'correct', 'rank', v_rank, 'points', v_points);
end;
$$;

-- 방 나가기
--   대기실이면 참가자 기록을 지우고, 대결 중이면 '나감'으로 표시해요. (명예의 전당에는 저장 안 됨)
create or replace function public.pyramid_leave(
  p_code       text,
  p_token_hash text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r         public.pyramid_rooms%rowtype;
  v_room_id bigint;
begin
  select room_id into v_room_id
    from public.pyramid_players
   where token_hash = p_token_hash and left_at is null;
  if not found then
    return;
  end if;

  select * into r from public.pyramid_rooms where id = v_room_id and code = p_code for update;
  if not found then
    return;
  end if;

  if r.status = 'lobby' then
    delete from public.pyramid_players where token_hash = p_token_hash and room_id = r.id;
  elsif r.status = 'playing' then
    update public.pyramid_players set left_at = now()
     where token_hash = p_token_hash and room_id = r.id;
  else
    return;
  end if;

  perform public.pyramid_fix_host(r.id);
  perform public.pyramid_advance(r.id);
end;
$$;

-- 방문자는 위 함수들을 실행할 수 없어요. (서버의 비밀 키로만 실행)
revoke all on function public.pyramid_fix_host(bigint)                          from public, anon, authenticated;
revoke all on function public.pyramid_advance(bigint)                           from public, anon, authenticated;
revoke all on function public.pyramid_create_room(text, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.pyramid_join(text, text, text, uuid, text)        from public, anon, authenticated;
revoke all on function public.pyramid_start(text, text, jsonb, text)            from public, anon, authenticated;
revoke all on function public.pyramid_state(text, text)                         from public, anon, authenticated;
revoke all on function public.pyramid_answer(text, text, integer, integer[])    from public, anon, authenticated;
revoke all on function public.pyramid_leave(text, text)                         from public, anon, authenticated;

grant execute on function public.pyramid_fix_host(bigint)                          to service_role;
grant execute on function public.pyramid_advance(bigint)                           to service_role;
grant execute on function public.pyramid_create_room(text, text, text, uuid, text) to service_role;
grant execute on function public.pyramid_join(text, text, text, uuid, text)        to service_role;
grant execute on function public.pyramid_start(text, text, jsonb, text)            to service_role;
grant execute on function public.pyramid_state(text, text)                         to service_role;
grant execute on function public.pyramid_answer(text, text, integer, integer[])    to service_role;
grant execute on function public.pyramid_leave(text, text)                         to service_role;

-- 함수 모양(받는 값)이 바뀌었으니 Supabase API가 바로 알아채도록 알려 줘요.
notify pgrst, 'reload schema';


-- ────────────────────────────────────────────────────────────────────
-- 8. 회원 닉네임 정하기·바꾸기 (서버만 실행 가능)
--    'ok' | 'taken'(다른 회원이 이미 쓰는 닉네임)
--    닉네임을 바꾸면 그 회원이 쓴 글과 명예의 전당 기록의 닉네임도 함께 바뀌어요.
-- ────────────────────────────────────────────────────────────────────

create or replace function public.set_profile_nickname(
  p_user_id  uuid,
  p_nickname text
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_user_id is null then
    raise exception 'invalid user';
  end if;
  if p_nickname is null or char_length(p_nickname) not between 1 and 12 then
    raise exception 'invalid nickname';
  end if;

  begin
    insert into public.profiles (id, nickname)
    values (p_user_id, p_nickname)
    on conflict (id) do update
      set nickname = excluded.nickname, updated_at = now();
  exception when unique_violation then
    return 'taken';
  end;

  update public.yorijori_posts set nickname = p_nickname
   where user_id = p_user_id and nickname <> p_nickname;
  update public.game_scores set nickname = p_nickname
   where user_id = p_user_id and nickname <> p_nickname;
  return 'ok';
end;
$$;

revoke all on function public.set_profile_nickname(uuid, text) from public, anon, authenticated;
grant execute on function public.set_profile_nickname(uuid, text) to service_role;


-- ────────────────────────────────────────────────────────────────────
-- 9. 첫 공지 (테이블이 비어 있을 때만 1개 추가)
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
--  • 회원 보기     : profiles (닉네임) / Authentication → Users (구글 계정)
--  • 회원 지우기   : Authentication → Users → 해당 회원 Delete user
--                     (닉네임은 함께 지워지고, 글과 기록은 계정 연결만 끊겨서 남아요)
--  • 회원 닉네임 바꾸기 (글·기록 닉네임도 함께 바뀌어요):
--      select public.set_profile_nickname('회원 id', '새닉네임');
--
--  SQL로 하고 싶다면 예시:
--    insert into public.notices (title, content, is_pinned) values ('제목', '내용', false);
--    update public.yorijori_posts set teacher_comment = '좋은 질문이에요!' where id = 1;
--    update public.yorijori_posts set is_hidden = true where id = 1;
-- ════════════════════════════════════════════════════════════════════
