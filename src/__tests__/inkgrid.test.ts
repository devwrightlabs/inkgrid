import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICE_PUZZLES, MINI_PUZZLES, EIGHT_PUZZLES, TEN_PUZZLES } from '../data/puzzles';
import { cluesForLine, colClues, countSolutions, emptyMarks, lineSolve, rowClues, solutionGrid, validatePuzzle, type Mark } from '../utils/nonogram';
import {
  applyCells,
  computeStreak,
  dailyChallenge,
  dailyMini,
  dayNumber,
  emptyStats,
  formatTime,
  isSolved,
  logicCompass,
  newBoard,
  reconcileReserves,
  reminderIcs,
  shareText,
  undo,
} from '../utils/game';
import { buildSharedResultPath, parseSharedResult } from '../utils/shareLinks';

test('every bundled puzzle is solvable by line logic with exactly one solution', () => {
  assert.equal(PRACTICE_PUZZLES.length, 46);
  assert.equal(MINI_PUZZLES.length, 30);
  assert.equal(EIGHT_PUZZLES.length, 6);
  assert.equal(TEN_PUZZLES.length, 10);
  for (const p of PRACTICE_PUZZLES) {
    const v = validatePuzzle(p);
    assert.equal(v.ok, true, p.id + ' ' + (v.reason ?? ''));
    assert.equal(v.solutions, 1, p.id);
  }
});

test('validator rejects an ambiguous puzzle', () => {
  // 2x2 diagonal has two solutions.
  const v = validatePuzzle({ id: 'amb', title: 'amb', size: 2, rows: ['#.', '.#'] });
  assert.equal(v.ok, false);
  assert.equal(countSolutions(2, [[1], [1]], [[1], [1]], 3), 2);
});

test('clues are derived from runs', () => {
  assert.deepEqual(cluesForLine([1, 1, 0, 1, 0]), [2, 1]);
  assert.deepEqual(cluesForLine([0, 0, 0]), []);
});

test('tap toggles, drag paints, and undo restores the previous marks', () => {
  let b = newBoard(5);
  b = applyCells(b, [{ r: 0, c: 0 }], 'tap', 'fill', 'tap');
  assert.equal(b.marks[0][0], 1);
  b = applyCells(b, [{ r: 0, c: 0 }], 'tap', 'fill', 'tap');
  assert.equal(b.marks[0][0], 0);
  b = applyCells(b, [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }], 2, 'cross', 'drag');
  assert.deepEqual(b.marks[1].slice(0, 3), [2, 2, 2]);
  b = undo(b);
  assert.deepEqual(b.marks[1].slice(0, 3), [0, 0, 0]);
  b = undo(b);
  b = undo(b);
  assert.equal(b.history.length, 0);
  assert.deepEqual(undo(b).marks, emptyMarks(5));
});

test('a puzzle is solved only when filled cells match the picture', () => {
  const p = MINI_PUZZLES[0];
  const sol = solutionGrid(p);
  const marks: Mark[][] = sol.map((row) => row.map((v) => (v ? 1 : 2)));
  assert.equal(isSolved(p, marks), true);
  const partial: Mark[][] = sol.map((row) => row.map((v) => (v ? 1 : 0)));
  assert.equal(isSolved(p, partial), true);
  partial[0][0] = partial[0][0] === 1 ? 0 : 1;
  assert.equal(isSolved(p, partial), false);
});

test('Logic Compass finds a real deduction and flags conflicting marks', () => {
  const p = MINI_PUZZLES.find((x) => x.id === 'mini-heart')!;
  const hint = logicCompass(p, emptyMarks(5));
  assert.equal(hint.kind, 'deduction');
  const sol = solutionGrid(p);
  for (const c of hint.cells) {
    assert.equal(c.value === 1, sol[c.r][c.c] === 1, 'hint agrees with solution');
  }
  // Fill a cell that is empty in the solution and see a conflict when it breaks a line.
  let found = false;
  for (let r = 0; r < 5 && !found; r++) for (let c = 0; c < 5 && !found; c++) {
    if (sol[r][c] === 0) {
      const m = emptyMarks(5);
      for (let k = 0; k < 5; k++) m[r][k] = 1;
      const h = logicCompass(p, m);
      if (h.kind === 'conflict') found = true;
    }
  }
  assert.equal(found, true);
  const done: Mark[][] = sol.map((row) => row.map((v) => (v ? 1 : 0)));
  assert.equal(logicCompass(p, done).kind, 'solved');
});

test('daily puzzles are deterministic per UTC date and change across days', () => {
  assert.equal(dailyMini('2026-12-27').id, dailyMini('2026-12-27').id);
  assert.equal(dayNumber('2026-12-27'), 1);
  assert.equal(dayNumber('2026-12-28'), 2);
  const ids = new Set(Array.from({ length: 30 }, (_, i) => dailyMini(new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10)).id));
  assert.equal(ids.size, 30, 'a 30-day cycle uses every mini once');
  assert.equal(dailyChallenge('2026-12-27').size, 10);
  assert.equal(dailyMini('2026-12-27').size, 5);
});

test('streaks count consecutive days and Ink Reserve bridges one missed day', () => {
  const s = emptyStats();
  s.daily['2026-12-25'] = { seconds: 60, hints: 0, mistakes: 0 };
  s.daily['2026-12-26'] = { seconds: 50, hints: 0, mistakes: 0 };
  s.daily['2026-12-27'] = { seconds: 40, hints: 0, mistakes: 0 };
  assert.deepEqual(computeStreak(s, '2026-12-27'), { current: 3, best: 3, solvedToday: true });
  assert.equal(computeStreak(s, '2026-12-28').current, 3);
  assert.equal(computeStreak(s, '2026-12-29').current, 0);

  const r = emptyStats();
  for (let d = 20; d <= 24; d++) r.daily['2026-12-' + d] = { seconds: 30, hints: 0, mistakes: 0 };
  const awarded = reconcileReserves(r, '2026-12-24');
  assert.equal(awarded.reserves, 1);
  // Miss the 25th, come back on the 26th.
  awarded.daily['2026-12-26'] = { seconds: 30, hints: 0, mistakes: 0 };
  const bridged = reconcileReserves(awarded, '2026-12-26');
  assert.deepEqual(bridged.reserveUsedOn, ['2026-12-25']);
  assert.equal(bridged.reserves, 0);
  assert.equal(computeStreak(bridged, '2026-12-26').current, 6);
});

test('share text is spoiler-safe and formats time', () => {
  assert.equal(formatTime(75), '1:15');
  const text = shareText({ label: 'Daily Mini #1', seconds: 125, hints: 0, mistakes: 0, streak: 2, size: 5, strict: false });
  assert.match(text, /Solved in 2:05/);
  assert.match(text, /Streak 2 days/);
  assert.doesNotMatch(text, /[#.]{5}/);
  assert.doesNotMatch(text, /\$|USD|π/);
});

test('shared result links are validated strictly', () => {
  const path = buildSharedResultPath({ date: '2026-12-27', kind: 'daily', size: 5, seconds: 90, hints: 1, mistakes: 0, streak: 3 });
  const ok = parseSharedResult(path.split('?')[1]);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.result.seconds, 90);
  for (const bad of [
    '',
    'd=2026-13-01&k=daily&s=5&t=1&h=0&m=0',
    'd=2026-02-30&k=daily&s=5&t=1&h=0&m=0',
    'd=2026-12-27&k=admin&s=5&t=1&h=0&m=0',
    'd=2026-12-27&k=daily&s=7&t=1&h=0&m=0',
    'd=2026-12-27&k=daily&s=5&t=-1&h=0&m=0',
    'd=2026-12-27&k=daily&s=5&t=1e3&h=0&m=0',
    'd=2026-12-27&k=daily&s=5&t=999999&h=0&m=0',
    'd=2026-12-27&k=daily&s=5&t=<script>&h=0&m=0',
    'd=2020-01-01&k=daily&s=5&t=1&h=0&m=0',
    'd=2099-01-01&k=daily&s=5&t=1&h=0&m=0',
    'x=' + 'a'.repeat(400),
  ]) {
    assert.equal(parseSharedResult(bad).ok, false, bad);
  }
});

test('reminder calendar file is a daily event', () => {
  const ics = reminderIcs(9);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /RRULE:FREQ=DAILY/);
});

test('no unsafe HTML injection and no user-facing currency or Pi glyph in source', () => {
  const files = [
    'src/App.tsx',
    'src/components/PlayScreen.tsx',
    'src/components/PuzzleBoard.tsx',
    'src/pages/HomePage.tsx',
    'src/pages/SharePage.tsx',
    'src/pages/StatsPage.tsx',
    'src/pages/PracticePage.tsx',
  ];
  for (const f of files) {
    const src = readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /dangerouslySetInnerHTML|innerHTML/, f);
    assert.doesNotMatch(src, /π/, f);
  }
  const home = readFileSync(new URL('../../src/pages/HomePage.tsx', import.meta.url), 'utf8');
  assert.equal((home.match(/Sign in with Pi/g) || []).length >= 1, true);
  const worker = readFileSync(new URL('../../pages/_worker.js', import.meta.url), 'utf8');
  assert.doesNotMatch(worker, /pegpay.approve|pegpay.complete|entitlement/i);
});

test('line solver agrees with the stored solution for the daily mini', () => {
  const p = dailyMini('2026-12-27');
  const res = lineSolve(p.size, rowClues(p), colClues(p));
  assert.equal(res.solved, true);
});
