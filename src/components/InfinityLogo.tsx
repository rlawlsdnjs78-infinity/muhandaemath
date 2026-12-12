/** 무한대(∞) 로고 — 그라데이션 고리 위로 반짝이가 끝없이 달려요. */

const INFINITY_PATH =
  "M50 25 C58 12 70 8 78 8 C88 8 94 16 94 25 C94 34 88 42 78 42 C70 42 58 38 50 25 " +
  "C42 12 30 8 22 8 C12 8 6 16 6 25 C6 34 12 42 22 42 C30 42 42 38 50 25 Z";

export function InfinityLogo({
  className,
  gradientId = "infinity-gradient",
  animated = true,
}: {
  className?: string;
  /** 한 페이지에 여러 개를 쓸 때 서로 다른 id를 주세요. */
  gradientId?: string;
  animated?: boolean;
}) {
  return (
    <svg viewBox="0 0 100 50" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="0.5" stopColor="#ec4899" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d={INFINITY_PATH}
        fill="none"
        stroke="#1e1b4b"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={INFINITY_PATH}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {animated && (
        <path
          d={INFINITY_PATH}
          pathLength={100}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.9"
          strokeWidth="3"
          strokeLinecap="round"
          className="infinity-run"
        />
      )}
    </svg>
  );
}
