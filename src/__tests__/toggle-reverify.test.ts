import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICE_PUZZLES } from '../data/puzzles';
import { emptyMarks } from '../utils/nonogram';
import { lineFocusText } from '../utils/lineFocus';
import { reverifyPiSession } from '../utils/piSdk';
import { clearPiSession, loadPiSession, savePiSession } from '../utils/store';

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

function withSession(fn: () => void | Promise<void>) {
  const g = globalThis as unknown as { window?: { sessionStorage: Storage; localStorage: Storage } };
  const prev = g.window;
  const had = 'window' in g;
  g.window = { sessionStorage: memoryStorage(), localStorage: memoryStorage() };
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (had) g.window = prev;
      else delete g.window;
    });
}

test('Draw / Move toggle is rendered above the puzzle board', () => {
  const src = readFileSync(new URL('../components/PlayScreen.tsx', import.meta.url), 'utf8');
  const toggle = src.indexOf('data-testid="drag-mode-bar"');
  const board = src.indexOf('<PuzzleBoard');
  assert.ok(toggle > 0, 'toggle exists');
  assert.ok(board > toggle, 'toggle comes before the board');
  assert.equal(src.split('aria-label="Board drag mode"').length - 1, 1, 'toggle is not duplicated below the board');
});

test('reload restores sign-in only after the server re-verifies the saved token', async () => {
  await withSession(async () => {
    savePiSession({ uid: 'u1', username: 'stored-name' }, 'good-token');
    const saved = loadPiSession();
    assert.equal(saved?.accessToken, 'good-token');

    const orig = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ verified: true, user: { uid: 'u1', username: 'server-name' } }), { status: 200 })) as typeof fetch;
    try {
      const verified = await reverifyPiSession(saved);
      assert.deepEqual(verified, { uid: 'u1', username: 'server-name' });
    } finally {
      globalThis.fetch = orig;
    }
  });
});

test('reload fails closed when verification is unavailable or the token is rejected', async () => {
  await withSession(async () => {
    savePiSession({ uid: 'u1', username: 'stored-name' }, 'tok');
    const saved = loadPiSession();
    const orig = globalThis.fetch;
    try {
      for (const impl of [
        async () => new Response('missing', { status: 404 }),
        async () => new Response('{}', { status: 401 }),
        async () => { throw new TypeError('offline'); },
      ]) {
        globalThis.fetch = impl as typeof fetch;
        assert.equal(await reverifyPiSession(saved), null);
      }
    } finally {
      globalThis.fetch = orig;
    }
  });
});

test('a saved username without an access token is discarded on reload', async () => {
  await withSession(async () => {
    window.sessionStorage.setItem('inkgrid.pi.user', JSON.stringify({ uid: 'u1', username: 'legacy' }));
    assert.equal(loadPiSession(), null);
    assert.equal(window.sessionStorage.getItem('inkgrid.pi.user'), null);
    clearPiSession();
  });
});

test('Line Focus reports clue progress from the player marks only', () => {
  const puzzle = PRACTICE_PUZZLES[0];
  const marks = emptyMarks(puzzle.size);
  const text = lineFocusText(puzzle, marks, { axis: 'row', index: 0 });
  assert.match(text, /^Row 1/);
  assert.match(text, /filled/);
  assert.doesNotMatch(text, /\$/);
  assert.doesNotMatch(text, /π/);
  marks[0] = marks[0].map(() => 1);
  const over = lineFocusText(puzzle, marks, { axis: 'col', index: 0 });
  assert.match(over, /^Column 1/);
});
