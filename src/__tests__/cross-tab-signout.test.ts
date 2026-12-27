import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICE_PUZZLES } from '../data/puzzles';
import { emptyMarks, rowClues } from '../utils/nonogram';
import { filledRuns, lineFocusText } from '../utils/lineFocus';
import {
  clearPiSession,
  loadPiSession,
  readSignOutMarker,
  recordSharedSignOut,
  savePiSession,
  sessionSignedOutElsewhere,
} from '../utils/store';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => { data.set(k, String(v)); },
    removeItem: (k: string) => { data.delete(k); },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
    dump: () => Object.fromEntries(data),
  } as Storage & { dump: () => Record<string, string> };
}

type Tab = { sessionStorage: Storage & { dump: () => Record<string, string> } };

function withBrowser(fn: (shared: Storage & { dump: () => Record<string, string> }, openTab: () => Tab, use: (tab: Tab) => void) => void) {
  const g = globalThis as unknown as { window?: { sessionStorage: Storage; localStorage: Storage } };
  const prev = g.window;
  const had = 'window' in g;
  const shared = memoryStorage();
  const openTab = () => ({ sessionStorage: memoryStorage() });
  const use = (tab: Tab) => { g.window = { sessionStorage: tab.sessionStorage, localStorage: shared }; };
  try {
    fn(shared, openTab, use);
  } finally {
    if (had) g.window = prev;
    else delete g.window;
  }
}

test('a tab opened from a signed-in tab drops the copied token after the first tab signs out', () => {
  withBrowser((shared, openTab, use) => {
    const first = openTab();
    use(first);
    savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-abc');
    assert.ok(loadPiSession());

    // Opening a tab copies the opener's sessionStorage.
    const second = openTab();
    for (const [k, v] of Object.entries(first.sessionStorage.dump())) second.sessionStorage.setItem(k, v);

    use(first);
    clearPiSession();
    recordSharedSignOut();
    assert.equal(loadPiSession(), null);

    // The copied tab reloads later and must not restore the copied sign-in.
    use(second);
    assert.equal(sessionSignedOutElsewhere(), true);
    assert.equal(loadPiSession(), null);
    assert.equal(second.sessionStorage.getItem('inkgrid.pi.token'), null);
    assert.equal(second.sessionStorage.getItem('inkgrid.pi.user'), null);

    // The shared marker holds no token or username.
    const sharedDump = JSON.stringify(shared.dump());
    assert.doesNotMatch(sharedDump, /token-abc/);
    assert.doesNotMatch(sharedDump, /pioneer/);
    assert.ok(readSignOutMarker());
  });
});

test('signing in again after a shared sign-out survives a reload', () => {
  withBrowser((_shared, openTab, use) => {
    const tab = openTab();
    use(tab);
    savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-abc');
    clearPiSession();
    recordSharedSignOut();
    assert.equal(loadPiSession(), null);
    savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-new');
    const again = loadPiSession();
    assert.ok(again);
    assert.equal(again?.accessToken, 'token-new');
    assert.equal(sessionSignedOutElsewhere(), false);
  });
});

test('Line Focus does not sound finished when the filled groups match the clue lengths', () => {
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
        if (g < c.length - 1) i++;
      }
      assert.deepEqual(filledRuns(marks[r]), c);
      const text = lineFocusText(puzzle, marks, { axis: 'row', index: r });
      assert.match(text, /may still be in the wrong places/);
      assert.match(text, /does not confirm the line is finished/);
      assert.doesNotMatch(text, /all \d+ filled cells are marked/);
      assert.doesNotMatch(text, /Cross any cells still empty/);
      checked++;
    }
  }
  assert.ok(checked > 0);
  const src = readFileSync(new URL('../utils/lineFocus.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /solutionGrid/);
});
