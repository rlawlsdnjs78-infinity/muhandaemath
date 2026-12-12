"use client";

import { cellIndex, rowsFromCellCount } from "@/lib/pyramid/puzzle";

/**
 * 수식 피라미드 판
 * - 보이는 칸(문제에 나온 수)은 노란 블록
 * - 빈칸은 입력칸 (휴대폰에서는 숫자 키보드가 떠요)
 * - solution이 있으면(라운드가 끝나면) 빈칸 자리에 정답을 초록색으로 보여 줘요.
 */
export function PyramidBoard({
  cells,
  values,
  onChange,
  onEnter,
  solution = null,
  locked = false,
}: {
  cells: (number | null)[];
  values?: Record<number, string>;
  onChange?: (index: number, value: string) => void;
  onEnter?: () => void;
  solution?: number[] | null;
  locked?: boolean;
}) {
  const rows = rowsFromCellCount(cells.length);
  if (!rows) return null;

  const box =
    "flex h-12 w-14 items-center justify-center rounded-xl border-2 text-lg font-black tabular-nums sm:h-14 sm:w-16 sm:text-xl";

  return (
    <div className="flex flex-col items-center gap-1.5" role="group" aria-label="수식 피라미드">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-1.5">
          {Array.from({ length: row + 1 }, (_, col) => {
            const index = cellIndex(row, col);
            const given = cells[index];
            const label = `위에서 ${row + 1}번째 줄 ${col + 1}번째 칸`;

            if (given !== null) {
              return (
                <div key={index} className={`${box} border-ink bg-amber-200`} aria-label={`${label}: ${given}`}>
                  {given}
                </div>
              );
            }
            if (solution) {
              return (
                <div key={index} className={`${box} border-emerald-600 bg-emerald-100 text-emerald-800`} aria-label={`${label} 정답: ${solution[index]}`}>
                  {solution[index]}
                </div>
              );
            }
            return (
              <input
                key={index}
                className={`${box} border-violet-400 bg-white text-violet-800 outline-none focus:border-violet-600 focus:ring-4 focus:ring-violet-200 disabled:bg-slate-100 disabled:text-slate-600`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={5}
                aria-label={label}
                value={values?.[index] ?? ""}
                disabled={locked}
                onChange={(event) => onChange?.(index, event.target.value.replace(/\D/g, "").slice(0, 5))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onEnter?.();
                  }
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
