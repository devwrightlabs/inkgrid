import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICE_PUZZLES } from '../data/puzzles';
import { colClues, emptyMarks, rowClues, solveLine, solutionGrid, type Mark } from '../utils/nonogram';
import { logicCompass, undo } from '../utils/game';
import { sanitizeHistory } from '../utils/store';
import { signInWithPi, verifyPiAccessToken } from '../utils/piSdk';

test('saved undo history drops damaged entries and keeps valid ones', () => {
  const history = [
    { cells: [{ r: 0, c: 0, prev: 0 }], label: 'tap' },
    null,
    'bad',
    { label: 'missing cells' },
    { cells: 'nope', label: 'x' },
    { cells: [null], label: 'x' },
    { cells: [{ r: 9, c: 0, prev: 0 }], label: 'out of range' },
    { cells: [{ r: 1, c: 1, prev: 7 }], label: 'bad prev' },
    { cells: [{ r: 1.5, c: 1, prev: 0 }], label: 'fraction' },
    { cells: [], label: 'empty' },
    { cells: [{ r: 2, c: 3, prev: 2 }] },
  ];
  const clean = sanitizeHistory(history, 5);
  assert.equal(clean.length, 2);
  assert.deepEqual(clean[0].cells, [{ r: 0, c: 0, prev: 0 }]);
  assert.equal(clean[1].label, 'move');
  assert.deepEqual(sanitizeHistory(undefined, 5), []);
  assert.deepEqual(sanitizeHistory({ cells: [] }, 5), []);
});

test('Undo never throws on a damaged history entry', () => {
  const marks = emptyMarks(5);
  marks[0][0] = 1;
  for (const bad of [{ label: 'x' }, { cells: null }, { cells: [null] }, { cells: [{ r: 40, c: 0, prev: 0 }] }, { cells: [{ r: 0, c: 0, prev: 9 }] }]) {
    const b = undo({ marks, history: [bad as never] });
    assert.equal(b.history.length, 0);
    assert.equal(b.marks.length, 5);
  }
  const ok = undo({ marks, history: [{ cells: [{ r: 0, c: 0, prev: 0 }], label: 'tap' }] });
  assert.equal(ok.marks[0][0], 0);
});

async function withFetch(impl: () => Promise<Response>, fn: () => Promise<void>) {
  const orig = globalThis.fetch;
  globalThis.fetch = impl as typeof fetch;
  try { await fn(); } finally { globalThis.fetch = orig; }
}

test('Pi verification fails closed when /api/auth/pi is missing, unreachable, or rejects', async () => {
  for (const status of [404, 405]) {
    await withFetch(async () => new Response('nope', { status }), async () => {
      await assert.rejects(() => verifyPiAccessToken('tok'), /could not be verified/);
    });
  }
  await withFetch(async () => { throw new TypeError('network down'); }, async () => {
    await assert.rejects(() => verifyPiAccessToken('tok'), /could not be verified/);
  });
  await withFetch(async () => new Response('{}', { status: 401 }), async () => {
    await assert.rejects(() => verifyPiAccessToken('tok'));
  });
  await withFetch(async () => new Response(JSON.stringify({ verified: true, user: { uid: 'u1', username: 'pilot' } }), { status: 200 }), async () => {
    assert.deepEqual(await verifyPiAccessToken('tok'), { uid: 'u1', username: 'pilot' });
  });
});

test('sign-in does not accept the client-side user when verification is unavailable', async () => {
  const g = globalThis as unknown as { window?: unknown };
  const hadWindow = 'window' in g;
  const prevWindow = g.window;
  g.window = {
    location: { hostname: 'inkgrid-app.pages.dev' },
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    Pi: {
      init: () => {},
      authenticate: async () => ({ user: { uid: 'client', username: 'client-user' }, accessToken: 'tok' }),
    },
  };
  try {
    await withFetch(async () => new Response('missing', { status: 404 }), async () => {
      await assert.rejects(() => signInWithPi(), /could not be verified/);
    });
    await withFetch(async () => new Response(JSON.stringify({ verified: true, user: { uid: 'server', username: 'server-user' } }), { status: 200 }), async () => {
      const res = await signInWithPi();
      assert.equal(res.user.username, 'server-user');
    });
  } finally {
    if (hadWindow) g.window = prevWindow; else delete g.window;
  }
});

test('Logic Compass explanations only claim cells that the named line settles by itself', () => {
  let single = 0, combined = 0;
  for (const p of PRACTICE_PUZZLES) {
    const n = p.size;
    const sol = solutionGrid(p);
    const rows = rowClues(p);
    const cols = colClues(p);
    // Walk from empty toward the solution, checking every intermediate state.
    const marks: Mark[][] = emptyMarks(n);
    const order: [number, number][] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) order.push([r, c]);
    for (let step = 0; step <= order.length; step++) {
      const hint = logicCompass(p, marks);
      if (hint.kind === 'deduction') {
        for (const cell of hint.cells) assert.equal(cell.value === 1, sol[cell.r][cell.c] === 1);
        if (hint.line) {
          single++;
          const { axis, index } = hint.line;
          const line = axis === 'row' ? marks[index] : marks.map((row) => row[index]);
          const next = solveLine(n, axis === 'row' ? rows[index] : cols[index], line);
          assert.ok(next, 'named line is consistent');
          for (const cell of hint.cells) {
            assert.equal(axis === 'row' ? cell.r : cell.c, index, 'highlighted cell is on the named line');
            const i = axis === 'row' ? cell.c : cell.r;
            assert.equal(next![i], cell.value, p.id + ': ' + hint.message);
          }
          assert.match(hint.message, /from its clues/);
        } else {
          combined++;
          assert.match(hint.message, /^Combining rows and columns/);
        }
      }
      if (step === order.length) break;
      const [r, c] = order[step];
      marks[r][c] = sol[r][c] === 1 ? 1 : 2;
    }
  }
  assert.ok(single > 0);
  console.log('compass single-line hints', single, 'combined hints', combined);
});
