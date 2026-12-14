"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

import { LoadFailed } from "@/components/StatusMessages";
import { getLeaderboard } from "@/lib/data/leaderboard";
import { GAME_IDS, GAMES, isGameId, type GameId, type GameInfo } from "@/lib/games";
import type { Leaderboards } from "@/lib/types";

import { Leaderboard } from "./Leaderboard";
import { OnlineMatch } from "./OnlineMatch";
import { PrimeFactor } from "./PrimeFactor";

const TAB_COLORS: Record<GameId, string> = {
  prime_factor: "bg-amber-300",
  balance: "bg-emerald-300",
  pyramid: "bg-sky-300",
};

/** (솔로) 1인용 게임 · (멀티) 각자 접속해서 함께하는 온라인 게임 */
const MODE_LABEL: Record<GameInfo["mode"], string> = {
  single: "솔로 · 1인용",
  multi: "멀티 · 온라인",
};

export function GameHub({ initialBoards, initialFailed }: { initialBoards: Leaderboards; initialFailed: boolean }) {
  // 지금 게임은 주소(?game=…)로 정해요. 헤더의 미니게임 메뉴에서 골라도 바로 바뀌어요.
  const searchParams = useSearchParams();
  const requested = searchParams.get("game");
  const active: GameId = isGameId(requested) ? requested : "prime_factor";

  const [boards, setBoards] = useState<Leaderboards>(initialBoards);
  const [failed, setFailed] = useState(initialFailed);
  const [refreshing, setRefreshing] = useState(false);

  // 명예의 전당은 브라우저의 '읽기 전용' 연결로 새로 불러와요.
  const refreshBoard = useCallback(async (game: GameId) => {
    setRefreshing(true);
    const result = await getLeaderboard(game, 10);
    setRefreshing(false);
    setFailed(result.failed);
    if (!result.failed) setBoards((current) => ({ ...current, [game]: result.items }));
  }, []);

  const refreshActive = useCallback(() => void refreshBoard(active), [refreshBoard, active]);

  const selectGame = (game: GameId) => {
    // 주소창에 현재 게임을 남겨 두면 새로고침해도 같은 게임이 열려요.
    window.history.replaceState(null, "", `?game=${game}`);
  };

  const info = GAMES[active];

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="게임 고르기" className="grid grid-cols-3 gap-2 sm:gap-3">
        {GAME_IDS.map((game) => {
          const selected = game === active;
          return (
            <button
              key={game}
              type="button"
              role="tab"
              id={`tab-${game}`}
              aria-selected={selected}
              aria-controls={`panel-${game}`}
              onClick={() => selectGame(game)}
              className={`flex flex-col items-center gap-1 rounded-3xl border-2 border-ink px-1.5 py-3 text-center font-black transition sm:flex-row sm:justify-center sm:gap-2 sm:px-2 sm:py-4 ${
                selected ? `${TAB_COLORS[game]} -translate-y-0.5 shadow-pop` : "bg-white hover:bg-violet-50"
              }`}
            >
              <span aria-hidden="true" className="text-3xl sm:text-2xl">
                {GAMES[game].emoji}
              </span>
              <span className="text-sm leading-tight [word-break:keep-all] sm:text-base">
                {GAMES[game].shortTitle}
                <span className="block text-xs font-bold opacity-70">{MODE_LABEL[GAMES[game].mode]}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section
          role="tabpanel"
          id={`panel-${active}`}
          aria-labelledby={`tab-${active}`}
          className="card p-4 sm:p-6"
        >
          {/* key를 바꿔서 게임을 바꾸면 처음 상태로 돌아가요. (대결 중인 방은 탭마다 기억해 두어서 돌아오면 이어져요) */}
          {active === "prime_factor" && <PrimeFactor key="prime_factor" onSaved={() => refreshBoard("prime_factor")} />}
          {active !== "prime_factor" && <OnlineMatch key={active} game={active} onFinished={refreshActive} />}
        </section>

        <aside className="card h-fit p-4 sm:p-5" aria-labelledby="hall-of-fame-title">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="hall-of-fame-title" className="text-lg font-black">
              🏆 명예의 전당
              <span className="block text-xs font-bold text-slate-500">
                {info.emoji} {info.shortTitle} TOP 10
                {info.mode === "multi" && " · 대결 점수"}
              </span>
            </h2>
            <button
              type="button"
              className="btn btn-white px-3 py-1.5 text-sm"
              onClick={() => refreshBoard(active)}
              disabled={refreshing}
              aria-label="명예의 전당 새로고침"
            >
              {refreshing ? "…" : "🔄"}
            </button>
          </div>
          {failed && boards[active].length === 0 ? (
            <LoadFailed what="명예의 전당" />
          ) : (
            <Leaderboard game={active} entries={boards[active]} />
          )}
        </aside>
      </div>
    </div>
  );
}
