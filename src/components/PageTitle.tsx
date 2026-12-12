export function PageTitle({
  emoji,
  title,
  description,
}: {
  emoji: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-3 sm:mb-8">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 -rotate-6 items-center justify-center rounded-2xl border-2 border-ink bg-amber-300 text-2xl shadow-pop-sm sm:h-14 sm:w-14 sm:text-3xl"
      >
        {emoji}
      </span>
      <div>
        <h1 className="text-2xl font-black sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-600 sm:text-base">{description}</p>}
      </div>
    </div>
  );
}
