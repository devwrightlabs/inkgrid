// InkGrid game rules: board state, moves, undo, completion, Logic Compass hints, daily selection, streaks, sharing.
import {
  colClues,
  emptyMarks,
  lineSolve,
  solveLine,
  rowClues,
  solutionGrid,
  type Mark,
  type Puzzle,
} from './nonogram';
import { MINI_PUZZLES, TEN_PUZZLES } from '../data/puzzles';

export type Tool = 'fill' | 'cross';

export interface Move {
  cells: { r: number; c: number; prev: Mark }[];
  label: string;
}

export interface Board {
  marks: Mark[][];
  history: Move[];
}

export function newBoard(n: number): Board {
  return { marks: emptyMarks(n), history: [] };
}

export function cloneMarks(m: Mark[][]): Mark[][] {
  return m.map((r) => r.slice());
}

/** Tap toggles: tapping a cell with the active tool's mark clears it, otherwise applies the tool. */
export function tapValue(current: Mark, tool: Tool): Mark {
  const want: Mark = tool === 'fill' ? 1 : 2;
  return current === want ? 0 : want;
}

export function applyCells(board: Board, cells: { r: number; c: number }[], value: Mark | 'tap', tool: Tool, label: string): Board {
  const marks = cloneMarks(board.marks);
  const move: Move = { cells: [], label };
  const seen = new Set<string>();
  for (const { r, c } of cells) {
    const key = r + ',' + c;
    if (seen.has(key)) continue;
    seen.add(key);
    const prev = marks[r][c];
    const next = value === 'tap' ? tapValue(prev, tool) : value;
    if (next === prev) continue;
    marks[r][c] = next;
    move.cells.push({ r, c, prev });
  }
  if (move.cells.length === 0) return board;
  return { marks, history: [...board.history, move] };
}

export function undo(board: Board): Board {
  const last = board.history[board.history.length - 1];
  if (!last) return board;
  const marks = cloneMarks(board.marks);
  // Skip damaged entries instead of throwing, so Undo always leaves the board usable.
  if (Array.isArray(last.cells)) {
    for (const cell of last.cells) {
      if (!cell || !Number.isInteger(cell.r) || !Number.isInteger(cell.c)) continue;
      if (!marks[cell.r] || marks[cell.r][cell.c] === undefined) continue;
      if (cell.prev === 0 || cell.prev === 1 || cell.prev === 2) marks[cell.r][cell.c] = cell.prev;
    }
  }
  return { marks, history: board.history.slice(0, -1) };
}

/** Solved when every filled mark matches the solution and every solution cell is filled. Crosses are optional notes. */
export function isSolved(p: Puzzle, marks: Mark[][]): boolean {
  const sol = solutionGrid(p);
  for (let r = 0; r < p.size; r++) {
    for (let c = 0; c < p.size; c++) {
      const filled = marks[r]?.[c] === 1;
      if (filled !== (sol[r][c] === 1)) return false;
    }
  }
  return true;
}

/** Cells the player filled that are empty in the solution (used by Strict mode and mistake counts). */
export function wrongFills(p: Puzzle, marks: Mark[][]): { r: number; c: number }[] {
  const sol = solutionGrid(p);
  const out: { r: number; c: number }[] = [];
  for (let r = 0; r < p.size; r++) for (let c = 0; c < p.size; c++) if (marks[r][c] === 1 && sol[r][c] === 0) out.push({ r, c });
  return out;
}

export function progress(p: Puzzle, marks: Mark[][]): { done: number; total: number } {
  const sol = solutionGrid(p);
  let done = 0;
  let total = 0;
  for (let r = 0; r < p.size; r++) for (let c = 0; c < p.size; c++) {
    if (sol[r][c] === 1) {
      total++;
      if (marks[r][c] === 1) done++;
    }
  }
  return { done, total };
}

export interface CompassHint {
  kind: 'deduction' | 'conflict' | 'solved' | 'stuck';
  message: string;
  /** Cells the deduction settles, with the mark logic proves. */
  cells: { r: number; c: number; value: Mark }[];
  line?: { axis: 'row' | 'col'; index: number };
}

/**
 * Logic Compass (standout feature): looks only at the clues and the player's current marks,
 * runs line logic, and points to the next line where logic forces a move, explaining why.
 * It never reads the hidden picture, so it teaches deduction instead of revealing answers.
 * If the player's marks contradict the clues, it points at the conflicting line instead.
 */
export function logicCompass(p: Puzzle, marks: Mark[][]): CompassHint {
  const n = p.size;
  const rows = rowClues(p);
  const cols = colClues(p);
  if (isSolved(p, marks)) return { kind: 'solved', message: 'The picture is complete.', cells: [] };

  // Check each line on its own for contradictions with the player's marks.
  for (let r = 0; r < n; r++) {
    if (solveLine(n, rows[r], marks[r]) === null) {
      return {
        kind: 'conflict',
        message: 'Row ' + (r + 1) + ' cannot match its clues with the marks you have. Undo or fix a mark in that row.',
        cells: [],
        line: { axis: 'row', index: r },
      };
    }
  }
  for (let c = 0; c < n; c++) {
    const col = marks.map((row) => row[c]);
    if (solveLine(n, cols[c], col) === null) {
      return {
        kind: 'conflict',
        message: 'Column ' + (c + 1) + ' cannot match its clues with the marks you have. Undo or fix a mark in that column.',
        cells: [],
        line: { axis: 'col', index: c },
      };
    }
  }

  const solved = lineSolve(n, rows, cols, marks);
  if (solved.contradiction) {
    // Find a wrong mark by comparing with solution only to locate, message stays generic.
    const sol = solutionGrid(p);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const m = marks[r][c];
      if ((m === 1 && sol[r][c] === 0) || (m === 2 && sol[r][c] === 1)) {
        return {
          kind: 'conflict',
          message: 'Some marks contradict each other across row ' + (r + 1) + ' and column ' + (c + 1) + '. Undo back to a point where the clues still fit.',
          cells: [],
          line: { axis: 'row', index: r },
        };
      }
    }
    return { kind: 'conflict', message: 'Some marks contradict the clues. Try Undo.', cells: [] };
  }

  // Prefer a row or column whose OWN clues, applied to the current marks, settle the most cells.
  // Using only that line's single-line result keeps the explanation ("from its clues") true for
  // every highlighted cell. Cells that need rows and columns combined are explained separately.
  let best: CompassHint | null = null;
  for (let r = 0; r < n; r++) {
    const next = solveLine(n, rows[r], marks[r]);
    if (!next) continue;
    const cells: CompassHint['cells'] = [];
    for (let c = 0; c < n; c++) if (marks[r][c] === 0 && next[c] !== 0) cells.push({ r, c, value: next[c] });
    if (cells.length && (!best || cells.length > best.cells.length)) {
      best = { kind: 'deduction', message: describe('Row', r, cells), cells, line: { axis: 'row', index: r } };
    }
  }
  for (let c = 0; c < n; c++) {
    const col = marks.map((row) => row[c]);
    const next = solveLine(n, cols[c], col);
    if (!next) continue;
    const cells: CompassHint['cells'] = [];
    for (let r = 0; r < n; r++) if (marks[r][c] === 0 && next[r] !== 0) cells.push({ r, c, value: next[r] });
    if (cells.length && (!best || cells.length > best.cells.length)) {
      best = { kind: 'deduction', message: describe('Column', c, cells), cells, line: { axis: 'col', index: c } };
    }
  }
  if (!best) {
    // No single line settles a cell, but full line logic may still settle some by combining lines.
    const cells: CompassHint['cells'] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (marks[r][c] === 0 && solved.grid[r][c] !== 0) cells.push({ r, c, value: solved.grid[r][c] });
    }
    if (cells.length) {
      const fills = cells.filter((c) => c.value === 1).length;
      const crosses = cells.filter((c) => c.value === 2).length;
      const parts: string[] = [];
      if (fills) parts.push(fills + (fills === 1 ? ' cell must be filled' : ' cells must be filled'));
      if (crosses) parts.push(crosses + (crosses === 1 ? ' cell must be empty' : ' cells must be empty'));
      best = {
        kind: 'deduction',
        message: 'Combining rows and columns: ' + parts.join(' and ') + '. No single line shows this alone, so follow the highlighted cells.',
        cells,
      };
    }
  }
  if (best) return best;

  // Line logic from the current marks settled nothing new, but the puzzle is not finished:
  // the player may have crossed a cell that belongs to the picture.
  const sol = solutionGrid(p);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (marks[r][c] === 2 && sol[r][c] === 1) {
      return { kind: 'conflict', message: 'A crossed cell in row ' + (r + 1) + ' blocks the picture. Undo or clear that cross.', cells: [], line: { axis: 'row', index: r } };
    }
  }
  return { kind: 'stuck', message: 'No single line settles more cells from here. Look across rows and columns together.', cells: [] };
}

function describe(axis: 'Row' | 'Column', index: number, cells: { value: Mark }[]): string {
  const fills = cells.filter((c) => c.value === 1).length;
  const crosses = cells.filter((c) => c.value === 2).length;
  const parts: string[] = [];
  if (fills) parts.push(fills + (fills === 1 ? ' cell must be filled' : ' cells must be filled'));
  if (crosses) parts.push(crosses + (crosses === 1 ? ' cell must be empty' : ' cells must be empty'));
  return axis + ' ' + (index + 1) + ': from its clues, ' + parts.join(' and ') + '.';
}

// ---------- Daily selection (UTC date, same puzzle for everyone) ----------

export const LAUNCH_DAY = '2026-12-27';

export function utcDateKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function dayNumber(key: string): number {
  const t = Date.parse(key + 'T00:00:00Z');
  const base = Date.parse(LAUNCH_DAY + 'T00:00:00Z');
  return Math.round((t - base) / 86400000) + 1;
}

export function addDays(key: string, delta: number): string {
  return new Date(Date.parse(key + 'T00:00:00Z') + delta * 86400000).toISOString().slice(0, 10);
}

function hashKey(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Daily Mini: 5×5 with large cells, the default daily. Rotates through the pack without repeating within a cycle. */
export function dailyMini(key: string): Puzzle {
  const day = dayNumber(key);
  const cycle = Math.floor((day - 1) / MINI_PUZZLES.length);
  const offset = hashKey('inkgrid-mini-' + cycle) % MINI_PUZZLES.length;
  const idx = (((day - 1) % MINI_PUZZLES.length) + offset) % MINI_PUZZLES.length;
  return MINI_PUZZLES[idx];
}

/** Daily Challenge: 10×10, optional, does not affect the daily streak. */
export function dailyChallenge(key: string): Puzzle {
  const day = dayNumber(key);
  const idx = ((day - 1) % TEN_PUZZLES.length + TEN_PUZZLES.length) % TEN_PUZZLES.length;
  return TEN_PUZZLES[idx];
}

// ---------- Streaks ----------

export interface DailyRecord {
  seconds: number;
  hints: number;
  mistakes: number;
}

export interface Stats {
  daily: Record<string, DailyRecord>;
  challenge: Record<string, DailyRecord>;
  practiceSolved: Record<string, { seconds: number; hints: number }>;
  reserves: number;
  reserveAwardedAt: number;
  reserveUsedOn: string[];
}

export function emptyStats(): Stats {
  return { daily: {}, challenge: {}, practiceSolved: {}, reserves: 0, reserveAwardedAt: 0, reserveUsedOn: [] };
}

export interface StreakInfo {
  current: number;
  best: number;
  solvedToday: boolean;
}

/**
 * Current streak counts consecutive solved days ending today or yesterday.
 * An Ink Reserve (earned every 5 streak days) bridges exactly one missed day.
 */
export function computeStreak(stats: Stats, today: string): StreakInfo {
  const solved = new Set(Object.keys(stats.daily));
  const bridged = new Set(stats.reserveUsedOn);
  const covered = (k: string) => solved.has(k) || bridged.has(k);
  let cursor = solved.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (covered(cursor)) {
    if (solved.has(cursor)) current++;
    cursor = addDays(cursor, -1);
    if (current > 4000) break;
  }
  // Best streak across history.
  const days = [...solved].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    if (prev && (addDays(prev, 1) === d || (addDays(prev, 2) === d && bridged.has(addDays(prev, 1))))) run++;
    else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current), solvedToday: solved.has(today) };
}

/**
 * Award an Ink Reserve each time the streak reaches a new multiple of 5 (max 3 held).
 * Also spend a reserve automatically when exactly one day was missed and a reserve is held.
 */
export function reconcileReserves(stats: Stats, today: string): Stats {
  const next: Stats = { ...stats, reserveUsedOn: [...stats.reserveUsedOn] };
  const yesterday = addDays(today, -1);
  const twoAgo = addDays(today, -2);
  if (
    next.reserves > 0 &&
    !next.daily[yesterday] &&
    !next.reserveUsedOn.includes(yesterday) &&
    (next.daily[twoAgo] || next.reserveUsedOn.includes(twoAgo))
  ) {
    next.reserveUsedOn.push(yesterday);
    next.reserves--;
  }
  const streak = computeStreak(next, today).current;
  const milestone = Math.floor(streak / 5) * 5;
  if (milestone > next.reserveAwardedAt && milestone > 0) {
    next.reserves = Math.min(3, next.reserves + 1);
    next.reserveAwardedAt = milestone;
  }
  if (streak === 0 && next.reserveAwardedAt > 0 && !next.daily[today]) {
    // streak broken: allow earning again from the next run
    next.reserveAwardedAt = 0;
  }
  return next;
}

// ---------- Time + sharing ----------

export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}

export interface ShareInput {
  label: string;
  seconds: number;
  hints: number;
  mistakes: number;
  streak: number;
  size: number;
  strict: boolean;
}

/** Spoiler-safe share text: never includes the picture. Uses ink-drop glyphs, not the picture grid. */
export function shareText(i: ShareInput): string {
  const drops = Math.min(5, Math.max(1, 6 - Math.min(5, i.hints + i.mistakes)));
  const meter = '●'.repeat(drops) + '○'.repeat(5 - drops);
  const lines = [
    'InkGrid ' + i.label + ' · ' + i.size + '×' + i.size,
    'Solved in ' + formatTime(i.seconds) + (i.strict ? ' · Strict' : ' · Zen'),
    'Hints ' + i.hints + ' · Mistakes ' + i.mistakes,
    meter,
  ];
  if (i.streak > 0) lines.push('Streak ' + i.streak + (i.streak === 1 ? ' day' : ' days'));
  lines.push('A daily picture puzzle you solve by logic.');
  return lines.join('\n');
}

export function reminderIcs(hour = 9): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = utcDateKey().replace(/-/g, '');
  const hh = String(hour).padStart(2, '0');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DevWright Labs//InkGrid//EN',
    'BEGIN:VEVENT',
    'UID:inkgrid-daily-' + day + '@devwrightlabs',
    'DTSTAMP:' + stamp,
    'DTSTART:' + day + 'T' + hh + '0000',
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:InkGrid daily puzzle',
    'DESCRIPTION:Solve today\'s InkGrid picture puzzle.',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
