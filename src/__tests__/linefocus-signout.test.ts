import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICE_PUZZLES } from '../data/puzzles';
import { colClues, emptyMarks, rowClues, type Mark } from '../utils/nonogram';
import { filledRuns, lineFocusText } from '../utils/lineFocus';
import { clearPiSession, loadPiSession, savePiSession } from '../utils/store';
import { currentAuthGeneration, isCurrentAuthGeneration, resetAuthGeneration, signOutGeneration } from '../utils/authEpoch';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => { data.set(k, String(v)); },
    removeItem: (k: string) => { data.delete(k); },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  } as Storage;
}

function withSession(fn: () => void) {
  const g = globalThis as unknown as { window?: { sessionStorage: Storage; localStorage: Storage } };
  const prev = g.window;
  const had = 'window' in g;
  g.window = { sessionStorage: memoryStorage(), localStorage: memoryStorage() };
  try {
    fn();
  } finally {
    if (had) g.window = prev;
    else delete g.window;
  }
}

test('Line Focus does not call a line complete when the filled count matches but the groups are wrong', () => {
  // Find a row whose clues are two separated groups, e.g. 1 1, so the same filled count can sit in the wrong places.
  let found = false;
  for (const puzzle of PRACTICE_PUZZLES) {
    const clues = rowClues(puzzle);
    for (let r = 0; r < puzzle.size; r++) {
      const c = clues[r].filter(Boolean);
      if (c.length < 2) continue;
      const needed = c.reduce((s, v) => s + v, 0);
      if (needed + (c.length - 1) > puzzle.size) continue;
      const marks = emptyMarks(puzzle.size);
      // Place the same number of fills as one merged run at the start: count matches, groups do not.
      for (let i = 0; i < needed; i++) marks[r][i] = 1;
      const runs = filledRuns(marks[r]);
      if (runs.length === c.length && runs.every((v, i) => v === c[i])) continue;
      const text = lineFocusText(puzzle, marks, { axis: 'row', index: r });
      assert.doesNotMatch(text, /all \d+ filled cells are marked/);
      assert.doesNotMatch(text, /Cross any cells still empty/);
      assert.match(text, /do not match the clues/);
      found = true;
      break;
    }
    if (found) break;
  }
  assert.ok(found, 'expected a practice row with two clue groups');
});

test('Line Focus calls a line complete only when the filled runs match the clues', () => {
  let checked = 0;
  for (const puzzle of PRACTICE_PUZZLES) {
    const clues = rowClues(puzzle);
    for (let r = 0; r < puzzle.size; r++) {
      const c = clues[r].filter(Boolean);
      if (!c.length) continue;
      const marks = emptyMarks(puzzle.size);
      let i = 0;
      for (let g = 0; g < c.length; g++) {
        for (let k = 0; k < c[g]; k++) marks[r][i++] = 1;
        if (g < c.length - 1) marks[r][i++] = 2; // gap between groups
      }
      const text = lineFocusText(puzzle, marks, { axis: 'row', index: r });
      assert.match(text, /may still be in the wrong places/);
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test('Line Focus column check uses the player marks, not the hidden picture', () => {
  const src = readFileSync(new URL('../utils/lineFocus.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /solutionGrid/);
  const puzzle = PRACTICE_PUZZLES.find((p) => colClues(p).some((c) => c.filter(Boolean).length >= 2));
  assert.ok(puzzle);
  const cols = colClues(puzzle!);
  const cIdx = cols.findIndex((c) => c.filter(Boolean).length >= 2);
  const c = cols[cIdx].filter(Boolean);
  const needed = c.reduce((s, v) => s + v, 0);
  const marks: Mark[][] = emptyMarks(puzzle!.size);
  for (let i = 0; i < needed; i++) marks[i][cIdx] = 1;
  const runs = filledRuns(marks.map((row) => row[cIdx]));
  if (!(runs.length === c.length && runs.every((v, i) => v === c[i]))) {
    const text = lineFocusText(puzzle!, marks, { axis: 'col', index: cIdx });
    assert.match(text, /do not match the clues/);
    assert.doesNotMatch(text, /Cross any cells still empty/);
  }
});

test('Sign out clears both the stored user and the stored token', () => {
  withSession(() => {
    savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-abc');
    assert.match(window.localStorage.getItem('inkgrid.pi.session') ?? '', /token-abc/);
    assert.equal(window.sessionStorage.getItem('inkgrid.pi.token'), null);
    clearPiSession();
    assert.equal(window.localStorage.getItem('inkgrid.pi.session'), null);
    assert.equal(window.sessionStorage.getItem('inkgrid.pi.user'), null);
    assert.equal(window.sessionStorage.getItem('inkgrid.pi.token'), null);
    assert.equal(loadPiSession(), null);
  });
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../pages/HomePage.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(shell, /Sign out/);
  assert.match(home, /Sign out/);
  assert.match(app, /clearPiSession\(\)/);
  assert.match(app, /signOutGeneration\(\)/);
});

test('a verification still in flight cannot sign the user back in after sign out', () => {
  resetAuthGeneration();
  const started = currentAuthGeneration();
  assert.equal(isCurrentAuthGeneration(started), true);
  signOutGeneration();
  assert.equal(isCurrentAuthGeneration(started), false);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /isCurrentAuthGeneration\(startedAt\)/);
  const home = readFileSync(new URL('../pages/HomePage.tsx', import.meta.url), 'utf8');
  assert.match(home, /const startedAt = authGeneration\(\)/);
  resetAuthGeneration();
});
