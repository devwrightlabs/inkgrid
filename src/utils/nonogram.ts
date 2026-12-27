// InkGrid nonogram engine: line-logic solver, uniqueness validator, and puzzle helpers.
// Pure TypeScript with no DOM dependencies so it runs in unit tests and at build time.

export type Mark = 0 | 1 | 2; // 0 unknown, 1 filled, 2 crossed (marked empty)
export type Line = number[];

export interface Puzzle {
  id: string;
  title: string;
  size: number;
  /** Solution rows as strings of '#' (filled) and '.' (empty). */
  rows: string[];
}

export function solutionGrid(p: Puzzle): number[][] {
  return p.rows.map((r) => r.split('').map((c) => (c === '#' ? 1 : 0)));
}

export function cluesForLine(line: number[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run) {
      out.push(run);
      run = 0;
    }
  }
  if (run) out.push(run);
  return out;
}

export function rowClues(p: Puzzle): number[][] {
  return solutionGrid(p).map(cluesForLine);
}

export function colClues(p: Puzzle): number[][] {
  const g = solutionGrid(p);
  const n = p.size;
  const cols: number[][] = [];
  for (let c = 0; c < n; c++) cols.push(cluesForLine(g.map((r) => r[c])));
  return cols;
}

/**
 * Enumerate every arrangement of a line that matches the clues and the known marks.
 * known: 0 unknown, 1 must be filled, 2 must be empty.
 * Returns arrays of 0/1.
 */
export function enumerateLine(n: number, clues: number[], known: Mark[] = new Array(n).fill(0), limit = 20000): number[][] {
  const runs = clues.filter((c) => c > 0);
  const results: number[][] = [];
  const line = new Array<number>(n).fill(0);

  function fits(start: number, len: number): boolean {
    if (start + len > n) return false;
    for (let i = start; i < start + len; i++) if (known[i] === 2) return false;
    if (start + len < n && known[start + len] === 1) return false;
    return true;
  }

  function place(idx: number, pos: number) {
    if (results.length >= limit) return;
    if (idx === runs.length) {
      for (let i = pos; i < n; i++) if (known[i] === 1) return;
      results.push(line.slice());
      return;
    }
    const len = runs[idx];
    const rest = runs.slice(idx + 1).reduce((a, b) => a + b, 0) + (runs.length - idx - 1);
    for (let start = pos; start + len + rest <= n; start++) {
      // cells before start must be empty
      let blocked = false;
      for (let i = pos; i < start; i++) if (known[i] === 1) blocked = true;
      if (blocked) break;
      if (!fits(start, len)) continue;
      for (let i = start; i < start + len; i++) line[i] = 1;
      const next = start + len + 1;
      if (start + len < n) line[start + len] = 0;
      place(idx + 1, Math.min(next, n));
      for (let i = start; i < start + len; i++) line[i] = 0;
    }
  }

  place(0, 0);
  return results;
}

/** Cells forced by one line: returns updated known marks, or null on contradiction. */
export function solveLine(n: number, clues: number[], known: Mark[]): Mark[] | null {
  const placements = enumerateLine(n, clues, known);
  if (placements.length === 0) return null;
  const out = known.slice();
  for (let i = 0; i < n; i++) {
    if (out[i] !== 0) continue;
    const first = placements[0][i];
    if (placements.every((p) => p[i] === first)) out[i] = first === 1 ? 1 : 2;
  }
  return out;
}

export interface SolveResult {
  grid: Mark[][];
  solved: boolean;
  contradiction: boolean;
  /** Number of full row/column sweeps performed. */
  sweeps: number;
}

export function emptyMarks(n: number): Mark[][] {
  return Array.from({ length: n }, () => new Array<Mark>(n).fill(0));
}

/** Propagate line logic over rows and columns until nothing changes. */
export function lineSolve(n: number, rows: number[][], cols: number[][], start?: Mark[][]): SolveResult {
  const grid: Mark[][] = start ? start.map((r) => r.slice()) : emptyMarks(n);
  let sweeps = 0;
  let changed = true;
  while (changed) {
    changed = false;
    sweeps++;
    for (let r = 0; r < n; r++) {
      const before = grid[r];
      const next = solveLine(n, rows[r], before);
      if (!next) return { grid, solved: false, contradiction: true, sweeps };
      for (let c = 0; c < n; c++) {
        if (next[c] !== before[c]) {
          before[c] = next[c];
          changed = true;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      const col = grid.map((row) => row[c]);
      const next = solveLine(n, cols[c], col);
      if (!next) return { grid, solved: false, contradiction: true, sweeps };
      for (let r = 0; r < n; r++) {
        if (next[r] !== grid[r][c]) {
          grid[r][c] = next[r];
          changed = true;
        }
      }
    }
    if (sweeps > 200) break;
  }
  const solved = grid.every((row) => row.every((v) => v !== 0));
  return { grid, solved, contradiction: false, sweeps };
}

/** Count solutions with backtracking, stopping at `cap`. */
export function countSolutions(n: number, rows: number[][], cols: number[][], cap = 2): number {
  let count = 0;
  const grid = emptyMarks(n);

  function colFeasible(c: number, upToRow: number, complete: boolean): boolean {
    const known: Mark[] = [];
    for (let r = 0; r < n; r++) known.push(r <= upToRow ? (grid[r][c] === 1 ? 1 : 2) : 0);
    if (!complete) {
      // partial check via enumeration
      return enumerateLine(n, cols[c], known, 1).length > 0;
    }
    const got = cluesForLine(known.map((k) => (k === 1 ? 1 : 0)));
    const want = cols[c].filter((x) => x > 0);
    return got.length === want.length && got.every((v, i) => v === want[i]);
  }

  function fillRow(r: number) {
    if (count >= cap) return;
    const placements = enumerateLine(n, rows[r]);
    for (const p of placements) {
      if (count >= cap) return;
      for (let c = 0; c < n; c++) grid[r][c] = p[c] === 1 ? 1 : 2;
      let ok = true;
      for (let c = 0; c < n && ok; c++) ok = colFeasible(c, r, r === n - 1);
      if (!ok) continue;
      if (r === n - 1) count++;
      else fillRow(r + 1);
    }
  }
  fillRow(0);
  return count;
}

export interface Validation {
  id: string;
  ok: boolean;
  lineSolvable: boolean;
  solutions: number;
  reason?: string;
}

/** Build-time validator: puzzle must be solvable by line logic alone and have exactly one solution. */
export function validatePuzzle(p: Puzzle): Validation {
  if (p.rows.length !== p.size || p.rows.some((r) => r.length !== p.size || /[^#.]/.test(r))) {
    return { id: p.id, ok: false, lineSolvable: false, solutions: 0, reason: 'bad shape' };
  }
  const rows = rowClues(p);
  const cols = colClues(p);
  const res = lineSolve(p.size, rows, cols);
  const solutions = countSolutions(p.size, rows, cols, 3);
  const matches =
    res.solved &&
    solutionGrid(p).every((row, r) => row.every((v, c) => (v === 1 ? res.grid[r][c] === 1 : res.grid[r][c] === 2)));
  const ok = res.solved && matches && solutions === 1;
  return {
    id: p.id,
    ok,
    lineSolvable: res.solved,
    solutions,
    reason: ok ? undefined : !res.solved ? 'needs guessing' : solutions !== 1 ? 'not unique' : 'solver mismatch',
  };
}

export function isLineComplete(marks: Mark[], clue: number[]): boolean {
  const filled = marks.map((m) => (m === 1 ? 1 : 0));
  const got = cluesForLine(filled);
  const want = clue.filter((x) => x > 0);
  if (want.length === 0) return marks.every((m) => m !== 1) && marks.every((m) => m !== 0);
  return got.length === want.length && got.every((v, i) => v === want[i]) && marks.every((m) => m !== 0);
}
