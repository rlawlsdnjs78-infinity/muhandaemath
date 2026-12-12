import { GAMES, type GameId } from "@/lib/games";

/** 게임 시작 전 화면 */
export function GameIntro({ game, onStart }: { game: GameId; onStart: () => void }) {
  const info = GAMES[game];
  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto flex h-20 w-20 animate-float items-center justify-center rounded-3xl border-2 border-ink bg-amber-200 text-5xl shadow-pop">
        <span aria-hidden="true">{info.emoji}</span>
      </div>
      <div>
        <h3 className="text-2xl font-black">{info.title}</h3>
        <p className="mt-1 text-slate-600">{info.description}</p>
      </div>
      <ul className="mx-auto max-w-md space-y-1.5 rounded-2xl bg-violet-50 p-4 text-left text-sm">
        {info.howToPlay.map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden="true">∞</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary px-8 py-3 text-lg" onClick={onStart}>
        ▶ 시작하기
      </button>
    </div>
  );
}

/** 게임이 끝난 뒤 화면 */
export function GameOverCard({
  title,
  summary,
  onRestart,
  children,
}: {
  title: string;
  summary: React.ReactNode;
  onRestart: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="animate-pop space-y-4 text-center">
      <h3 className="text-2xl font-black">{title}</h3>
      <div className="rounded-3xl border-2 border-ink bg-amber-50 px-4 py-5">{summary}</div>
      {children}
      <button type="button" className="btn btn-yellow" onClick={onRestart}>
        🔄 다시 하기
      </button>
    </div>
  );
}
