import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyChallenge, dailyMini, emptyStats } from '../utils/game';
import { buildShelf, shelfTotal } from '../utils/shelf';
import { MINI_PUZZLES, PRACTICE_PUZZLES } from '../data/puzzles';

test('Picture Shelf is empty before anything is solved', () => {
  assert.deepEqual(buildShelf(emptyStats(), '2026-12-27'), []);
});

test('Picture Shelf shows only solved pictures and groups repeats of the same picture', () => {
  const stats = emptyStats();
  stats.daily['2026-12-27'] = { seconds: 90, hints: 0, mistakes: 0 };
  stats.challenge['2026-12-27'] = { seconds: 400, hints: 1, mistakes: 2 };
  const practice = PRACTICE_PUZZLES.find((p) => p.id === 'eight-apple')!;
  stats.practiceSolved[practice.id] = { seconds: 50, hints: 0 };
  const shelf = buildShelf(stats, '2026-12-27');
  const ids = shelf.map((e) => e.puzzle.id).sort();
  const expected = [...new Set([dailyMini('2026-12-27').id, dailyChallenge('2026-12-27').id, practice.id])].sort();
  assert.deepEqual(ids, expected);
  const mini = shelf.find((e) => e.puzzle.id === dailyMini('2026-12-27').id)!;
  assert.ok(mini.sources.includes('daily'));
  assert.deepEqual(mini.days, [1]);
  assert.ok(shelfTotal() >= MINI_PUZZLES.length);
});

test('Picture Shelf skips damaged, future, and unknown records', () => {
  const stats = emptyStats();
  stats.daily['not-a-date'] = { seconds: 10, hints: 0, mistakes: 0 };
  stats.daily['2026-02-30'] = { seconds: 10, hints: 0, mistakes: 0 };
  stats.daily['2027-01-05'] = { seconds: 10, hints: 0, mistakes: 0 };
  stats.daily['2026-12-01'] = { seconds: 10, hints: 0, mistakes: 0 };
  (stats.practiceSolved as Record<string, unknown>)['no-such-puzzle'] = { seconds: 1, hints: 0 };
  stats.daily['2026-12-28'] = { seconds: Number.NaN, hints: 0, mistakes: 0 };
  const shelf = buildShelf(stats, '2026-12-28');
  assert.equal(shelf.length, 1);
  assert.equal(shelf[0].puzzle.id, dailyMini('2026-12-28').id);
  assert.equal(shelf[0].bestSeconds, 0);
});

test('Picture Shelf keeps the best time when the same picture is solved again', () => {
  // Find two days with the same Daily Mini picture.
  let a = '';
  let b = '';
  for (let i = 0; i < 400 && !b; i++) {
    const d1 = new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10);
    for (let j = i + 1; j < 400; j++) {
      const d2 = new Date(Date.UTC(2026, 11, 27 + j)).toISOString().slice(0, 10);
      if (dailyMini(d1).id === dailyMini(d2).id) { a = d1; b = d2; break; }
    }
  }
  assert.ok(a && b);
  const stats = emptyStats();
  stats.daily[a] = { seconds: 120, hints: 0, mistakes: 0 };
  stats.daily[b] = { seconds: 45, hints: 0, mistakes: 0 };
  const shelf = buildShelf(stats, b);
  assert.equal(shelf.length, 1);
  assert.equal(shelf[0].reveals, 2);
  assert.equal(shelf[0].bestSeconds, 45);
  assert.equal(shelf[0].lastDate, b);
});
