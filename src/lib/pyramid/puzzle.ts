/**
 * 수식 피라미드 (덧셈 피라미드, 초안 규칙)
 *
 *          [ 21 ]
 *       [  9 ][ 12 ]
 *    [  4 ][  5 ][  7 ]
 *
 * - 위 칸 = 바로 아래 두 칸의 합
 * - 칸 번호는 꼭대기부터 왼쪽 → 오른쪽 순서예요. (위 그림: 21=0, 9=1, 12=2, 4=3, 5=4, 7=5)
 * - 문제(cells)에서 null은 빈칸이에요.
 *
 * 브라우저(화면 그리기)와 서버(문제 만들기) 모두 사용해요.
 */

export type PyramidPuzzle = { rows: number; cells: (number | null)[] };
export type PyramidRound = PyramidPuzzle & { solution: number[] };

export const MIN_ROWS = 3;
export const MAX_ROWS = 5;

export function cellCount(rows: number): number {
  return (rows * (rows + 1)) / 2;
}

export function cellIndex(row: number, col: number): number {
  return (row * (row + 1)) / 2 + col;
}

/** 칸 개수로 줄 수를 알아내요. (6칸 → 3줄) 맞지 않으면 null */
export function rowsFromCellCount(count: number): number | null {
  for (let rows = MIN_ROWS; rows <= MAX_ROWS; rows += 1) {
    if (cellCount(rows) === count) return rows;
  }
  return null;
}

/** 맨 아래 줄 숫자로 피라미드 전체를 채워요. */
export function buildSolution(bottom: number[]): number[] {
  const rows = bottom.length;
  const values = new Array<number>(cellCount(rows)).fill(0);
  bottom.forEach((value, col) => {
    values[cellIndex(rows - 1, col)] = value;
  });
  for (let row = rows - 2; row >= 0; row -= 1) {
    for (let col = 0; col <= row; col += 1) {
      values[cellIndex(row, col)] = values[cellIndex(row + 1, col)] + values[cellIndex(row + 1, col + 1)];
    }
  }
  return values;
}

/**
 * '한 칸씩 차례로' 풀어요. (두 칸을 알면 나머지 한 칸: 더하기 또는 빼기)
 * 끝까지 다 채워지면 결과를, 막히면 null을 돌려줘요.
 */
export function solveStepByStep(rows: number, cells: (number | null)[]): number[] | null {
  const values = [...cells];
  let changed = true;
  while (changed) {
    changed = false;
    for (let row = 0; row < rows - 1; row += 1) {
      for (let col = 0; col <= row; col += 1) {
        const top = cellIndex(row, col);
        const left = cellIndex(row + 1, col);
        const right = cellIndex(row + 1, col + 1);
        const [t, l, r] = [values[top], values[left], values[right]];
        const known = [t, l, r].filter((value) => value !== null).length;
        if (known !== 2) continue;
        if (t === null) values[top] = (l as number) + (r as number);
        else if (l === null) values[left] = t - (r as number);
        else values[right] = t - (l as number);
        changed = true;
      }
    }
  }
  return values.every((value) => value !== null) ? (values as number[]) : null;
}

/** 라운드가 오를수록 줄 수와 숫자 크기가 커져요. */
export function roundLevel(round: number): { rows: number; minBottom: number; maxBottom: number } {
  if (round <= 1) return { rows: 3, minBottom: 1, maxBottom: 9 };
  if (round === 2) return { rows: 3, minBottom: 3, maxBottom: 20 };
  if (round === 3) return { rows: 4, minBottom: 1, maxBottom: 9 };
  if (round === 4) return { rows: 4, minBottom: 2, maxBottom: 15 };
  return { rows: 5, minBottom: 1, maxBottom: 9 };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 라운드 문제 만들기
 * - 보이는 칸은 줄 수만큼(3줄이면 3칸)이라 답이 하나로 정해져요.
 * - 한 칸씩 차례로 풀 수 있는 문제만 골라요.
 * - 맨 아래 줄을 전부 보여 주는 쉬운 문제는 되도록 피해요.
 */
export function makePyramidRound(round: number, random: () => number = Math.random): PyramidRound {
  const { rows, minBottom, maxBottom } = roundLevel(round);
  const bottom = Array.from({ length: rows }, () => minBottom + Math.floor(random() * (maxBottom - minBottom + 1)));
  const solution = buildSolution(bottom);
  const total = cellCount(rows);
  const bottomStart = cellIndex(rows - 1, 0);

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const shown = new Set(shuffle([...Array(total).keys()], random).slice(0, rows));
    const allBottom = [...shown].every((index) => index >= bottomStart);
    if (allBottom && attempt < 400) continue;
    const cells = solution.map((value, index) => (shown.has(index) ? value : null));
    const solved = solveStepByStep(rows, cells);
    if (solved && solved.every((value, index) => value === solution[index])) {
      return { rows, cells, solution };
    }
  }

  // 혹시 못 찾으면 맨 아래 줄을 보여 줘요. (항상 풀 수 있음)
  const cells = solution.map((value, index) => (index >= bottomStart ? value : null));
  return { rows, cells, solution };
}

/** 빈칸의 칸 번호 (작은 번호부터) */
export function blankIndices(cells: (number | null)[]): number[] {
  return cells.flatMap((value, index) => (value === null ? [index] : []));
}
