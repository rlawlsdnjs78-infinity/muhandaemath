import { BALANCE_ITEMS, type BalancePan, type BalanceScale } from "@/lib/balance/puzzle";

/**
 * 양팔 저울 판
 * - ■(상자)는 보라색 네모, ●(공)는 노란 동그라미, 무게를 아는 추는 회색 추 모양이에요.
 * - 저울은 언제나 평형이라 막대가 수평이에요.
 * - solution이 있으면(라운드가 끝나면) ■·● 안에 무게를 보여 줘요.
 */

const ITEM_SHAPES = ["rounded-md bg-violet-400 text-white", "rounded-full bg-amber-300 text-ink"] as const;
const SCALE_NAMES = ["①", "②"];

/** ■ 또는 ● 하나 (value가 없으면 ?) */
export function BalanceItem({ kind, value, small = false }: { kind: number; value?: number; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center border-2 border-ink font-black tabular-nums ${
        small ? "h-7 w-7 text-xs" : "h-8 w-8 text-sm"
      } ${ITEM_SHAPES[kind] ?? ITEM_SHAPES[0]}`}
    >
      {value ?? "?"}
    </span>
  );
}

function Weight({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="flex flex-col items-center">
      <span className="h-1.5 w-3 rounded-t-full border-2 border-b-0 border-ink" />
      <span className="min-w-[2.25rem] rounded-lg border-2 border-ink bg-slate-300 px-1.5 py-0.5 text-center text-sm font-black tabular-nums">
        {value}
      </span>
    </span>
  );
}

function describePan(pan: BalancePan): string {
  const parts = pan.counts.flatMap((count, kind) =>
    count > 0 ? [`${BALANCE_ITEMS[kind]?.name ?? "상자"} ${BALANCE_ITEMS[kind]?.symbol ?? ""} ${count}개`] : [],
  );
  if (pan.weight > 0) parts.push(`추 ${pan.weight}`);
  return parts.join(", ");
}

function Pan({ pan, solution }: { pan: BalancePan; solution: number[] | null }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex min-h-[4.5rem] w-full flex-wrap content-end items-end justify-center gap-1 px-1 pb-1">
        {pan.counts.flatMap((count, kind) =>
          Array.from({ length: count }, (_, index) => (
            <BalanceItem key={`${kind}-${index}`} kind={kind} value={solution?.[kind]} />
          )),
        )}
        {pan.weight > 0 && <Weight value={pan.weight} />}
      </div>
      {/* 접시와 받침 */}
      <div className="h-2.5 w-full rounded-full border-2 border-ink bg-slate-200" />
      <div className="h-4 w-1.5 bg-ink" />
    </div>
  );
}

function Scale({ scale, name, solution }: { scale: BalanceScale; name: string; solution: number[] | null }) {
  const label = `저울${name ? ` ${name}` : ""}: 왼쪽 접시에 ${describePan(scale.left)}, 오른쪽 접시에 ${describePan(scale.right)}. 평형이에요.`;
  return (
    <figure className="min-w-0" role="img" aria-label={label}>
      {name && <figcaption className="mb-1 text-center text-sm font-black text-slate-500">저울 {name}</figcaption>}
      <div className="grid grid-cols-2 gap-4">
        <Pan pan={scale.left} solution={solution} />
        <Pan pan={scale.right} solution={solution} />
      </div>
      {/* 수평인 막대, 받침점, 바닥 */}
      <div className="mx-auto h-2 w-[calc(50%+1.5rem)] rounded-full bg-ink" />
      <div className="mx-auto h-0 w-0 border-x-[14px] border-b-[22px] border-x-transparent border-b-ink" />
      <div className="mx-auto h-2 w-20 rounded-full bg-ink" />
    </figure>
  );
}

export function BalanceBoard({ scales, solution = null }: { scales: BalanceScale[]; solution?: number[] | null }) {
  const many = scales.length > 1;
  return (
    <div className={`grid gap-5 ${many ? "sm:grid-cols-2" : "mx-auto max-w-sm"}`}>
      {scales.map((scale, index) => (
        <Scale key={index} scale={scale} name={many ? (SCALE_NAMES[index] ?? `${index + 1}`) : ""} solution={solution} />
      ))}
    </div>
  );
}

/** 답 쓰는 칸: ■ = [  ]  ● = [  ] (휴대폰에서는 숫자 키보드가 떠요) */
export function BalanceInputs({
  count,
  values,
  onChange,
  onEnter,
  locked = false,
}: {
  count: number;
  values: Record<number, string>;
  onChange: (kind: number, value: string) => void;
  onEnter: () => void;
  locked?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
      {Array.from({ length: count }, (_, kind) => (
        <div key={kind} className="flex items-center gap-2 text-xl font-black">
          <BalanceItem kind={kind} />
          <span aria-hidden="true">=</span>
          <input
            className="h-12 w-20 rounded-xl border-2 border-violet-400 bg-white text-center text-xl font-black tabular-nums text-violet-800 outline-none focus:border-violet-600 focus:ring-4 focus:ring-violet-200 disabled:bg-slate-100 disabled:text-slate-600"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={3}
            aria-label={`${BALANCE_ITEMS[kind]?.name ?? "상자"} ${BALANCE_ITEMS[kind]?.symbol ?? ""} 하나의 무게`}
            value={values[kind] ?? ""}
            disabled={locked}
            onChange={(event) => onChange(kind, event.target.value.replace(/\D/g, "").slice(0, 3))}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onEnter();
              }
            }}
          />
        </div>
      ))}
    </div>
  );
}

/** 정답 한 줄: ■ = 6, ● = 7 */
export function BalanceSolution({ solution }: { solution: number[] }) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xl font-black">
      {solution.map((value, kind) => (
        <span key={kind} className="flex items-center gap-2">
          <BalanceItem kind={kind} value={value} />
          <span className="sr-only">
            {BALANCE_ITEMS[kind]?.name} {BALANCE_ITEMS[kind]?.symbol}
          </span>
          <span>= {value}</span>
        </span>
      ))}
    </p>
  );
}
