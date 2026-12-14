"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { Honeypot } from "@/components/Honeypot";
import { LoginHint, MemberNickname, useMember } from "@/components/MemberProvider";
import { PrivacyNotice } from "@/components/StatusMessages";
import { unknownCount } from "@/lib/balance/puzzle";
import { GAMES, MATCH_RULES, type OnlineGameId } from "@/lib/games";
import { LIMITS } from "@/lib/limits";
import { readSavedNickname, saveNickname } from "@/lib/nickname-storage";
import { getServerSessionSnapshot, matchRequest, parseSession, sessionStore, type MatchSession } from "@/lib/pyramid/client";
import { blankIndices } from "@/lib/pyramid/puzzle";
import type { MatchPlayer, MatchState } from "@/lib/pyramid/types";

import { BalanceBoard, BalanceInputs, BalanceSolution } from "./BalanceBoard";
import { GameIntro } from "./GameFrame";
import { PyramidBoard } from "./PyramidBoard";

/**
 * 온라인 대결 (양팔 저울·수식 피라미드 공용)
 * - 방 만들기/들어가기 → 대기실 → (카운트다운 → 라운드 → 결과) × 5 → 최종 순위
 * - 화면은 1초쯤마다 서버에 현재 상태를 물어봐요. 시간·순위·점수는 모두 서버가 정해요.
 * - 게임마다 다른 것은 문제 판(피라미드·저울)과 답 쓰는 칸뿐이에요.
 */

const MEDALS = ["🥇", "🥈", "🥉"];

type Message = { kind: "ok" | "error"; text: string; id: number } | null;

/** 다음에 서버에 물어볼 때까지 기다릴 시간 (라운드 시작·끝 순간에는 조금 더 빨리) */
function nextPollDelay(state: MatchState): number {
  if (state.status === "lobby") return 1500;
  const events: number[] = [];
  if (state.roundStartsAt !== null && state.roundClosedAt === null) {
    events.push(state.now < state.roundStartsAt ? state.roundStartsAt - state.now : state.roundStartsAt + state.roundSeconds * 1000 - state.now);
  }
  if (state.roundClosedAt !== null) events.push(state.roundClosedAt + state.breakSeconds * 1000 - state.now);
  let delay = 1000;
  for (const wait of events) if (wait > 0) delay = Math.min(delay, wait + 80);
  return Math.max(250, delay);
}

/** 같은 점수는 같은 순위 */
function rankOf(players: MatchPlayer[], player: MatchPlayer): number {
  return 1 + players.filter((other) => other.score > player.score).length;
}

/** 라운드가 시작되기 전에 보여 주는 한 줄 안내 */
function roundHint(state: MatchState): string {
  if (state.game === "pyramid") return "위 칸 = 아래 두 칸의 합. 빈칸을 모두 채워요!";
  if (state.round >= state.totalRounds) return "마지막 라운드! 저울 2개를 보고 ■와 ●의 무게를 모두 찾아요!";
  return "저울이 평형을 이루는 상자 ■ 하나의 무게를 찾아요!";
}

export function OnlineMatch({ game, onFinished }: { game: OnlineGameId; onFinished: () => void }) {
  const store = sessionStore(game);
  const raw = useSyncExternalStore(store.subscribe, store.getSnapshot, getServerSessionSnapshot);
  const session = useMemo(() => parseSession(raw), [raw]);
  const [state, setState] = useState<MatchState | null>(null);
  const [offset, setOffset] = useState(0);
  const [clock, setClock] = useState(0);
  const [trouble, setTrouble] = useState(false);
  const [notice, setNotice] = useState("");
  const finishedCode = useRef<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const reset = useCallback(
    (message = "") => {
      setState(null);
      setTrouble(false);
      setNotice(message);
      store.set(null);
    },
    [store],
  );

  // 참가 중인 방의 상태를 계속 물어봐요.
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    let timer: number | undefined;
    let failures = 0;

    const poll = async () => {
      const response = await matchRequest({ action: "state", code: session.code, token: session.token });
      if (cancelled) return;
      if (response.ok && response.data.state) {
        const next = response.data.state as MatchState;
        if (next.game !== game) {
          // 다른 게임의 방이면 (보통은 일어나지 않아요) 처음 화면으로
          reset();
          return;
        }
        const now = Date.now();
        failures = 0;
        setTrouble(false);
        setState(next);
        setOffset(next.now - now);
        setClock(now);
        if (next.status !== "finished") timer = window.setTimeout(poll, nextPollDelay(next));
      } else if (response.gone) {
        reset(response.message);
      } else {
        failures += 1;
        if (failures >= 3) setTrouble(true);
        timer = window.setTimeout(poll, Math.min(5000, 1000 * failures));
      }
    };

    void poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [session, reset, game]);

  // 카운트다운·남은 시간 표시용 시계
  const status = state?.status;
  useEffect(() => {
    if (status !== "playing") return;
    const timer = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [status]);

  // 대결이 끝나면 명예의 전당을 새로 불러와요. (한 판에 한 번)
  useEffect(() => {
    if (state?.status === "finished" && finishedCode.current !== `${state.code}:${state.meId}`) {
      finishedCode.current = `${state.code}:${state.meId}`;
      onFinished();
    }
  }, [state, onFinished]);

  // 지금 어느 단계인지 (화면 위치 맞추기에 써요)
  const phase: "none" | "lobby" | "countdown" | "play" | "break" | "final" = !state
    ? "none"
    : state.status === "lobby"
      ? "lobby"
      : state.status === "finished"
        ? "final"
        : state.roundClosedAt !== null
          ? "break"
          : state.cells || state.scales
            ? "play"
            : "countdown";
  const phaseKey = `${phase}:${state?.round ?? 0}`;

  // 대기실에 들어갈 때, 라운드가 시작될 때, 결과가 나올 때 게임 화면 맨 위가 보이게 해요. (휴대폰에서 화면이 아래로 내려가 있으면 문제가 가려지니까)
  useEffect(() => {
    if (!["lobby", "countdown", "play", "final"].includes(phaseKey.split(":")[0])) return;
    const panel = panelRef.current;
    if (!panel) return;
    const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const top = panel.getBoundingClientRect().top;
    if (top < headerBottom + 8 || top > window.innerHeight * 0.6) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollBy({ top: top - headerBottom - 16, behavior: smooth ? "smooth" : "auto" });
    }
  }, [phaseKey]);

  const leave = useCallback(async () => {
    if (session) await matchRequest({ action: "leave", code: session.code, token: session.token });
    reset();
  }, [reset, session]);

  if (!session) {
    return (
      <MatchEntry
        game={game}
        notice={notice}
        onJoined={(next) => {
          setNotice("");
          setState(null);
          store.set(next);
        }}
      />
    );
  }

  if (!state) {
    return (
      <div className="space-y-4 py-10 text-center">
        <p className="animate-pulse text-lg font-black">{GAMES[game].emoji} 방에 연결하는 중…</p>
        {trouble && <TroubleBanner />}
        <button type="button" className="btn btn-white" onClick={() => reset()}>
          처음으로
        </button>
      </div>
    );
  }

  const serverNow = clock + offset;
  let body: React.ReactNode;

  if (phase === "lobby") {
    body = <Lobby state={state} session={session} onGone={reset} />;
  } else if (phase === "final") {
    body = <FinalResult state={state} onExit={() => reset()} />;
  } else if (phase === "break") {
    body = <RoundBreak state={state} serverNow={serverNow} />;
  } else if (phase === "countdown" || state.roundStartsAt === null || serverNow < state.roundStartsAt) {
    body = <Countdown state={state} serverNow={serverNow} />;
  } else {
    body = <RoundPlay key={`${state.code}-${state.round}`} state={state} session={session} serverNow={serverNow} onGone={reset} />;
  }

  return (
    <div ref={panelRef} className="space-y-4">
      {trouble && <TroubleBanner />}
      {body}
      {state.status !== "finished" && <LeaveButton onLeave={leave} playing={state.status === "playing"} />}
    </div>
  );
}

/* ─────────────────────────── 처음 화면: 방 만들기 / 들어가기 ─────────────────────────── */

function MatchEntry({
  game,
  notice,
  onJoined,
}: {
  game: OnlineGameId;
  notice: string;
  onJoined: (session: MatchSession) => void;
}) {
  const info = GAMES[game];
  const member = useMember();
  const [open, setOpen] = useState(false);
  const [nickname, setNickname] = useState("");
  const [code, setCode] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState("");

  if (!open) {
    return (
      <div className="space-y-4">
        {notice && (
          <p role="status" className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-900">
            {notice}
          </p>
        )}
        <GameIntro
          game={game}
          onStart={() => {
            setNickname(readSavedNickname());
            setOpen(true);
          }}
        />
      </div>
    );
  }

  const checkedNickname = (): string | null => {
    // 회원이면 회원 닉네임을 써요. (서버도 회원 닉네임으로 다시 정해요)
    const trimmed = member.status === "member" ? member.nickname : nickname.trim();
    if (trimmed.length < LIMITS.nickname.min || trimmed.length > LIMITS.nickname.max) {
      setError(`닉네임은 ${LIMITS.nickname.min}~${LIMITS.nickname.max}자로 써 주세요.`);
      return null;
    }
    return trimmed;
  };

  const finish = (name: string, data: Record<string, unknown>) => {
    if (typeof data.code === "string" && typeof data.token === "string") {
      if (member.status !== "member") saveNickname(name);
      onJoined({ code: data.code, token: data.token });
    } else {
      setError("잠시 후 다시 시도해 주세요.");
    }
  };

  const create = async () => {
    const name = checkedNickname();
    if (!name || busy) return;
    setBusy("create");
    setError("");
    const response = await matchRequest({ action: "create", game, nickname: name, website });
    setBusy(null);
    if (response.ok) finish(name, response.data);
    else setError(response.message);
  };

  const join = async () => {
    const name = checkedNickname();
    if (!name || busy) return;
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError("방 코드는 숫자 6자리예요.");
      return;
    }
    setBusy("join");
    setError("");
    const response = await matchRequest({ action: "join", game, code: digits, nickname: name, website });
    setBusy(null);
    if (response.ok) finish(name, response.data);
    else setError(response.message);
  };

  return (
    <div className="relative space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xl font-black">
          {info.emoji} {info.title} 온라인 대결
        </h3>
        <button type="button" className="btn btn-white px-3 py-1.5 text-sm" onClick={() => setOpen(false)}>
          ← 규칙 보기
        </button>
      </div>

      <PrivacyNotice />

      {member.status === "member" ? (
        <div className="space-y-1.5">
          <p className="block text-sm font-bold">닉네임</p>
          <MemberNickname nickname={member.nickname} />
        </div>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor={`${game}-nickname`} className="block text-sm font-bold">
            닉네임 <span className="font-medium text-slate-500">(1~12자)</span>
          </label>
          <input
            id={`${game}-nickname`}
            className="input w-full"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={LIMITS.nickname.max}
            placeholder="예) 피타고라스123"
            autoComplete="off"
          />
          <LoginHint next={`/games?game=${game}`} pending={member.status === "pending"} />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-3xl border-2 border-ink bg-violet-50 p-4">
          <div>
            <h4 className="font-black">🏠 방 만들기</h4>
            <p className="mt-1 text-sm text-slate-600">내가 방장이 돼요. 방 코드를 친구들에게 알려 주세요.</p>
          </div>
          <button type="button" className="btn btn-primary mt-auto" onClick={create} disabled={busy !== null}>
            {busy === "create" ? "만드는 중…" : "방 만들기"}
          </button>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border-2 border-ink bg-amber-50 p-4">
          <div>
            <h4 className="font-black">🚪 친구 방에 들어가기</h4>
            <label htmlFor={`${game}-code`} className="mt-1 block text-sm text-slate-600">
              친구에게 받은 방 코드 (숫자 6자리)
            </label>
          </div>
          <input
            id={`${game}-code`}
            className="input w-full text-center text-2xl font-black tracking-[0.4em] tabular-nums"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void join();
              }
            }}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="000000"
            autoComplete="off"
          />
          <button type="button" className="btn btn-yellow" onClick={join} disabled={busy !== null}>
            {busy === "join" ? "들어가는 중…" : "들어가기"}
          </button>
        </section>
      </div>

      <Honeypot value={website} onChange={setWebsite} />

      {error && (
        <p role="alert" className="animate-wiggle text-center text-sm font-bold text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

/* ─────────────────────────── 대기실 ─────────────────────────── */

function Lobby({ state, session, onGone }: { state: MatchState; session: MatchSession; onGone: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const players = state.players.filter((player) => !player.left);
  const enough = players.length >= MATCH_RULES.minPlayers;

  const start = async () => {
    setBusy(true);
    setError("");
    const response = await matchRequest({ action: "start", game: state.game, code: session.code, token: session.token });
    setBusy(false);
    if (response.gone) onGone(response.message);
    else if (!response.ok) setError(response.message);
  };

  return (
    <div className="space-y-5 text-center">
      <div className="rounded-3xl border-2 border-ink bg-gradient-to-br from-violet-100 to-amber-50 px-4 py-5">
        <p className="text-sm font-bold text-slate-600">방 코드</p>
        <p className="mt-1 text-5xl font-black tracking-[0.25em] text-violet-700 tabular-nums sm:text-6xl" aria-label={`방 코드 ${state.code.split("").join(" ")}`}>
          {state.code}
        </p>
        <p className="mt-2 text-sm text-slate-600">
          친구에게 이 코드를 알려 주세요.
          <br />
          친구는 <strong>미니게임 → {GAMES[state.game].title} → 친구 방에 들어가기</strong>에서 입력해요.
        </p>
      </div>

      <div className="text-left">
        <h4 className="mb-2 flex items-center justify-between font-black">
          <span>👥 참가자</span>
          <span className="text-sm text-slate-500">
            {players.length} / {state.maxPlayers}명
          </span>
        </h4>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {players.map((player) => (
            <li key={player.id} className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-3 py-2">
              <span aria-hidden="true">{player.isHost ? "👑" : "🙂"}</span>
              <span className="min-w-0 flex-1 truncate font-bold">{player.nickname}</span>
              {player.isMe && <span className="chip border-violet-400 bg-violet-100 text-violet-800">나</span>}
              {player.isHost && <span className="text-xs font-bold text-amber-700">방장</span>}
            </li>
          ))}
        </ul>
      </div>

      {state.isHost ? (
        <div className="space-y-2">
          <button type="button" className="btn btn-primary px-8 py-3 text-lg" onClick={start} disabled={!enough || busy}>
            {busy ? "시작하는 중…" : "▶ 게임 시작"}
          </button>
          {!enough && <p className="text-sm text-slate-600">{MATCH_RULES.minPlayers}명 이상 모이면 시작할 수 있어요.</p>}
        </div>
      ) : (
        <p className="animate-pulse font-bold text-slate-600">방장이 게임을 시작하기를 기다리고 있어요…</p>
      )}

      {error && (
        <p role="alert" className="animate-wiggle text-sm font-bold text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

/* ─────────────────────────── 라운드 ─────────────────────────── */

function RoundHeader({ state, seconds }: { state: MatchState; seconds?: number }) {
  const me = state.players.find((player) => player.isMe);
  return (
    <div className="flex items-center justify-between gap-3 text-sm font-bold">
      <span className="chip border-violet-400 bg-violet-100 text-violet-800">
        라운드 {state.round} / {state.totalRounds}
      </span>
      {seconds !== undefined && <span className={seconds <= 10 ? "text-rose-600" : ""}>⏱ {seconds}초</span>}
      <span className="chip border-emerald-400 bg-emerald-100 text-emerald-800">내 점수 {me?.score ?? 0}점</span>
    </div>
  );
}

function Countdown({ state, serverNow }: { state: MatchState; serverNow: number }) {
  const left = state.roundStartsAt === null ? 0 : Math.ceil((state.roundStartsAt - serverNow) / 1000);
  return (
    <div className="space-y-4">
      <RoundHeader state={state} />
      <div className="rounded-3xl border-2 border-ink bg-amber-50 px-4 py-10 text-center">
        <p className="font-bold text-slate-600">라운드 {state.round} 준비!</p>
        <p key={left} className="mt-2 animate-pop text-7xl font-black text-violet-700">
          {left > 0 ? left : "시작!"}
        </p>
        <p className="mt-3 text-sm text-slate-600">{roundHint(state)}</p>
      </div>
      <Scoreboard players={state.players} />
    </div>
  );
}

function RoundPlay({
  state,
  session,
  serverNow,
  onGone,
}: {
  state: MatchState;
  session: MatchSession;
  serverNow: number;
  onGone: (message: string) => void;
}) {
  const cells = useMemo(() => state.cells ?? [], [state.cells]);
  const scales = useMemo(() => state.scales ?? [], [state.scales]);
  // 답을 쓰는 칸의 번호 — 피라미드: 빈칸의 칸 번호 / 저울: 0(■), 1(●)
  const slots = useMemo(
    () => (state.game === "balance" ? Array.from({ length: unknownCount(scales) }, (_, kind) => kind) : blankIndices(cells)),
    [state.game, scales, cells],
  );
  const [values, setValues] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const [mySolve, setMySolve] = useState<{ rank: number; points: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  // 컴퓨터(마우스)에서는 첫 빈칸에 바로 커서를 둬요. 휴대폰은 키보드가 판을 가리지 않도록 그대로 둬요.
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    boardRef.current?.querySelector("input")?.focus({ preventScroll: true });
  }, []);

  const me = state.players.find((player) => player.isMe);
  const solve = mySolve ?? (me?.rank != null && me.points != null ? { rank: me.rank, points: me.points } : null);
  const endsAt = (state.roundStartsAt ?? 0) + state.roundSeconds * 1000;
  const seconds = Math.max(0, Math.ceil((endsAt - serverNow) / 1000));
  const percent = Math.max(0, Math.min(100, ((endsAt - serverNow) / (state.roundSeconds * 1000)) * 100));

  const submit = async () => {
    if (solve || busy) return;
    if (slots.some((index) => !values[index])) {
      setMessage({
        kind: "error",
        text: state.game === "balance" ? "무게를 모두 써 주세요." : "빈칸을 모두 채워 주세요.",
        id: Date.now(),
      });
      return;
    }
    setBusy(true);
    const response = await matchRequest({
      action: "answer",
      code: session.code,
      token: session.token,
      round: state.round,
      answers: slots.map((index) => Number(values[index])),
    });
    setBusy(false);
    if (response.gone) {
      onGone(response.message);
      return;
    }
    const result = response.data.result;
    if (response.ok && (result === "correct" || result === "already")) {
      const rank = Number(response.data.rank);
      const points = Number(response.data.points);
      if (Number.isFinite(rank) && Number.isFinite(points)) setMySolve({ rank, points });
      setMessage({ kind: "ok", text: response.message, id: Date.now() });
    } else {
      setMessage({ kind: "error", text: response.message, id: Date.now() });
    }
  };

  return (
    <div className="space-y-4">
      <RoundHeader state={state} seconds={seconds} />
      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white" aria-hidden="true">
        <div className={`h-full ${seconds <= 10 ? "bg-rose-400" : "bg-amber-300"}`} style={{ width: `${percent}%` }} />
      </div>

      <div ref={boardRef} className={`rounded-3xl border-2 border-ink px-2 py-5 ${solve ? "bg-emerald-50" : "bg-amber-50"}`}>
        {state.game === "balance" ? (
          <div className="space-y-4">
            <BalanceBoard scales={scales} />
            <p className="text-center text-xs text-slate-600">저울은 평형이에요. 양쪽 접시의 무게가 같아요.</p>
            <BalanceInputs
              count={slots.length}
              values={values}
              locked={solve !== null}
              onChange={(kind, value) => setValues((current) => ({ ...current, [kind]: value }))}
              onEnter={submit}
            />
          </div>
        ) : (
          <>
            <PyramidBoard
              cells={cells}
              values={values}
              locked={solve !== null}
              onChange={(index, value) => setValues((current) => ({ ...current, [index]: value }))}
              onEnter={submit}
            />
            <p className="mt-3 text-center text-xs text-slate-600">위 칸 = 바로 아래 두 칸의 합</p>
          </>
        )}
      </div>

      {solve ? (
        <p role="status" className="animate-pop rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3 text-center font-black text-emerald-800">
          🎉 정답! {solve.rank}등 +{solve.points}점 · 다른 친구들을 기다리는 중…
        </p>
      ) : (
        <div className="space-y-2 text-center">
          <button type="button" className="btn btn-primary px-10 py-3 text-lg" onClick={submit} disabled={busy}>
            {busy ? "확인 중…" : "✅ 제출"}
          </button>
          <p aria-live="polite" className="min-h-[1.5rem] text-sm font-bold">
            {message && (
              <span key={message.id} className={`inline-block ${message.kind === "ok" ? "animate-pop text-emerald-700" : "animate-wiggle text-rose-600"}`}>
                {message.text}
              </span>
            )}
          </p>
        </div>
      )}

      <PlayerProgress players={state.players} />
    </div>
  );
}

function RoundBreak({ state, serverNow }: { state: MatchState; serverNow: number }) {
  const nextAt = (state.roundClosedAt ?? 0) + state.breakSeconds * 1000;
  const left = Math.max(0, Math.ceil((nextAt - serverNow) / 1000));
  const last = state.round >= state.totalRounds;
  const solvers = state.players.filter((player) => player.rank !== null).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const missed = state.players.filter((player) => player.rank === null && !player.left);

  return (
    <div className="space-y-4">
      <RoundHeader state={state} />
      <div className="rounded-3xl border-2 border-ink bg-white px-2 py-5 text-center">
        <h3 className="mb-3 text-xl font-black">라운드 {state.round} 끝! 정답은</h3>
        {state.cells && state.solution && <PyramidBoard cells={state.cells} solution={state.solution} />}
        {state.scales && state.solution && (
          <div className="space-y-4">
            <BalanceSolution solution={state.solution} />
            <BalanceBoard scales={state.scales} solution={state.solution} />
          </div>
        )}
      </div>

      <div className="rounded-3xl border-2 border-dashed border-violet-300 bg-violet-50 p-4">
        <h4 className="mb-2 font-black">이번 라운드</h4>
        {solvers.length === 0 ? (
          <p className="text-sm text-slate-600">아무도 못 맞혔어요. 다음엔 꼭!</p>
        ) : (
          <ol className="space-y-1 text-sm">
            {solvers.map((player) => (
              <li key={player.id} className="flex items-center gap-2">
                <span className="w-6 text-center">{MEDALS[(player.rank ?? 1) - 1] ?? `${player.rank}`}</span>
                <span className="min-w-0 flex-1 truncate font-bold">
                  {player.nickname}
                  {player.isMe && " (나)"}
                </span>
                <span className="font-black text-violet-700">+{player.points}점</span>
              </li>
            ))}
          </ol>
        )}
        {missed.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">못 맞힘: {missed.map((player) => player.nickname).join(", ")}</p>
        )}
      </div>

      <Scoreboard players={state.players} />
      <p className="animate-pulse text-center font-bold text-slate-600">
        {last ? "최종 결과" : "다음 라운드"}까지 {left}초
      </p>
    </div>
  );
}

/* ─────────────────────────── 최종 결과 ─────────────────────────── */

function FinalResult({ state, onExit }: { state: MatchState; onExit: () => void }) {
  const players = state.players.filter((player) => !player.left).sort((a, b) => b.score - a.score);
  const topScore = players[0]?.score ?? 0;
  const winners = players.filter((player) => player.score === topScore && topScore > 0);

  return (
    <div className="animate-pop space-y-4 text-center">
      <h3 className="text-2xl font-black">🏁 대결 끝!</h3>
      <div className="rounded-3xl border-2 border-ink bg-amber-50 px-4 py-5">
        {winners.length > 0 ? (
          <p className="text-xl font-black">
            🏆 {winners.map((player) => player.nickname).join(", ")} 우승!
            <span className="block text-base text-violet-700">{topScore}점</span>
          </p>
        ) : (
          <p className="font-bold">이번 판은 아무도 점수를 얻지 못했어요.</p>
        )}
      </div>

      <ol className="space-y-1.5 text-left">
        {players.map((player) => {
          const rank = rankOf(players, player);
          return (
            <li
              key={player.id}
              className={`flex items-center gap-2.5 rounded-2xl border-2 px-3 py-2 ${
                rank === 1 ? "border-amber-400 bg-amber-200" : player.isMe ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white"
              }`}
            >
              <span className="w-7 text-center font-black">{MEDALS[rank - 1] ?? rank}</span>
              <span className="min-w-0 flex-1 truncate font-bold">
                {player.nickname}
                {player.isMe && " (나)"}
              </span>
              <span className="font-black text-violet-700">{player.score}점</span>
            </li>
          );
        })}
      </ol>

      <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
        🏆 1점 이상 받은 친구는 명예의 전당에 자동으로 기록됐어요. (중간에 나간 친구는 빼고)
      </p>
      <button type="button" className="btn btn-yellow" onClick={onExit}>
        🏠 처음으로
      </button>
    </div>
  );
}

/* ─────────────────────────── 공통 조각 ─────────────────────────── */

function PlayerStatus({ player }: { player: MatchPlayer }) {
  if (player.left) return <span className="text-xs text-slate-400">🚪 나감</span>;
  if (!player.connected) return <span className="text-xs text-slate-400">🔌 연결 끊김</span>;
  return null;
}

function PlayerProgress({ players }: { players: MatchPlayer[] }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2" aria-label="친구들 진행 상황">
      {players.map((player) => (
        <li key={player.id} className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-1.5 text-sm ${player.rank !== null ? "border-emerald-400 bg-emerald-50" : "border-slate-200 bg-white"}`}>
          <span aria-hidden="true">{player.rank !== null ? "✅" : "⏳"}</span>
          <span className="min-w-0 flex-1 truncate font-bold">
            {player.nickname}
            {player.isMe && " (나)"}
          </span>
          <PlayerStatus player={player} />
          {player.rank !== null && (
            <span className="font-black text-emerald-700">
              {player.rank}등 +{player.points}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Scoreboard({ players }: { players: MatchPlayer[] }) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return (
    <div className="rounded-3xl border-2 border-ink bg-white p-4">
      <h4 className="mb-2 font-black">📊 점수판</h4>
      <ol className="space-y-1">
        {sorted.map((player) => (
          <li key={player.id} className={`flex items-center gap-2 text-sm ${player.left ? "opacity-50" : ""}`}>
            <span className="w-6 text-center font-black">{rankOf(sorted, player)}</span>
            <span className="min-w-0 flex-1 truncate font-bold">
              {player.nickname}
              {player.isMe && " (나)"}
            </span>
            <PlayerStatus player={player} />
            <span className="font-black tabular-nums text-violet-700">{player.score}점</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TroubleBanner() {
  return (
    <p role="status" className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-2 text-center text-sm font-bold text-rose-700">
      📶 연결이 불안정해요. 인터넷 연결을 확인해 주세요. 계속 다시 연결해 볼게요.
    </p>
  );
}

function LeaveButton({ onLeave, playing }: { onLeave: () => void; playing: boolean }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <div className="text-center">
        <button type="button" className="text-sm font-bold text-slate-500 underline-offset-2 hover:underline" onClick={() => setConfirming(true)}>
          🚪 방 나가기
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-slate-100 px-3 py-2 text-sm">
      <span className="font-bold">{playing ? "지금 나가면 이번 판 점수가 기록되지 않아요. 나갈까요?" : "방에서 나갈까요?"}</span>
      <button type="button" className="btn btn-white px-3 py-1 text-sm" onClick={onLeave}>
        나가기
      </button>
      <button type="button" className="btn btn-yellow px-3 py-1 text-sm" onClick={() => setConfirming(false)}>
        취소
      </button>
    </div>
  );
}
