import { GAMES, type GameId } from "@/lib/games";
import type { ScoreEntry } from "@/lib/types";

const MEDALS = ["🥇", "🥈", "🥉"];

const RANK_STYLES = [
  "bg-amber-200 border-amber-400",
  "bg-slate-100 border-slate-300",
  "bg-orange-100 border-orange-300",
];

/** 명예의 전당 목록 (서버·브라우저 어디서든 쓸 수 있는 표시 전용 컴포넌트) */
export function Leaderboard({
  game,
  entries,
  compact = false,
}: {
  game: GameId;
  entries: ScoreEntry[];
  compact?: boolean;
}) {
  const info = GAMES[game];

  if (entries.length === 0) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 px-3 py-5 text-center text-sm text-slate-500">
        아직 기록이 없어요.
        <br />첫 번째 주인공이 되어 보세요! ✨
      </p>
    );
  }

  return (
    <ol className="space-y-1.5">
      {entries.map((entry, index) => (
        <li
          key={entry.id}
          className={`flex items-center gap-2.5 rounded-2xl border-2 px-3 ${compact ? "py-1.5" : "py-2"} ${
            RANK_STYLES[index] ?? "border-slate-200 bg-white"
          }`}
        >
          <span className="w-7 shrink-0 text-center font-black" aria-label={`${index + 1}위`}>
            {MEDALS[index] ?? `${index + 1}`}
          </span>
          {/* 닉네임은 글자 그대로 표시 */}
          <span className="min-w-0 flex-1 truncate font-bold">{entry.nickname}</span>
          <span className="shrink-0 font-black tabular-nums text-violet-700">
            {entry.score}
            <span className="ml-0.5 text-xs font-bold text-slate-500">{info.unit}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
