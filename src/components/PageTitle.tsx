export function PageTitle({
  emoji,
  title,
  description,
  action,
}: {
  emoji: string;
  title: string;
  description?: string;
  /** 제목 줄 오른쪽 끝에 놓을 버튼 (예: 공지 작성) */
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start gap-3 sm:mb-8">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 -rotate-6 items-center justify-center rounded-2xl border-2 border-ink bg-amber-300 text-2xl shadow-pop-sm sm:h-14 sm:w-14 sm:text-3xl"
      >
        {emoji}
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-black sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-600 sm:text-base">{description}</p>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
