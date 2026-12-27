import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPiSession,
  loadPiSession,
  readSignOutMarker,
  recordSharedSignOut,
  refreshPiSession,
  savePiSession,
  sessionEndedElsewhere,
} from '../utils/store';

type Mem = Storage & { dump: () => Record<string, string>; failWrites: Set<string> };

function memoryStorage(): Mem {
  const data = new Map<string, string>();
  const failWrites = new Set<string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (failWrites.has(k)) throw new DOMException('quota', 'QuotaExceededError');
      data.set(k, String(v));
    },
    removeItem: (k: string) => { data.delete(k); },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
    dump: () => Object.fromEntries(data),
    failWrites,
  } as Mem;
}

type Tab = { sessionStorage: Mem };

function withBrowser(fn: (shared: Mem, openTab: () => Tab, use: (tab: Tab) => void) => void) {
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

test('a tab that missed the broadcast cannot restore the old sign-in when the sign-out marker could not be saved', () => {
  withBrowser((shared, openTab, use) => {
    const first = openTab();
    use(first);
    const ref = savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-abc');
    assert.ok(ref);

    // A second tab opened from the first copies its sessionStorage, as browsers do.
    const second = openTab();
    for (const [k, v] of Object.entries(first.sessionStorage.dump())) second.sessionStorage.setItem(k, v);
    // An older version also kept the token in the tab's own sessionStorage.
    second.sessionStorage.setItem('inkgrid.pi.token', 'token-abc');
    second.sessionStorage.setItem('inkgrid.pi.user', JSON.stringify({ uid: 'u1', username: 'pioneer' }));

    // Sign out in the first tab while localStorage cannot save the marker, and the second tab misses the broadcast.
    use(first);
    shared.failWrites.add('inkgrid.pi.signout');
    clearPiSession();
    recordSharedSignOut();
    assert.equal(readSignOutMarker(), '');

    // The second tab reloads later.
    use(second);
    assert.equal(loadPiSession(), null);
    assert.equal(second.sessionStorage.getItem('inkgrid.pi.token'), null);
    assert.equal(second.sessionStorage.getItem('inkgrid.pi.user'), null);
    assert.equal(shared.getItem('inkgrid.pi.session'), null);
  });
});

test('every tab reads the same shared sign-in, and a reload re-verification never recreates a removed sign-in', () => {
  withBrowser((_shared, openTab, use) => {
    const first = openTab();
    use(first);
    const ref = savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-abc')!;
    const second = openTab(); // fresh tab, no copied sessionStorage
    use(second);
    const seen = loadPiSession();
    assert.equal(seen?.ref, ref);
    assert.equal(seen?.accessToken, 'token-abc');

    use(first);
    recordSharedSignOut();

    // Reload verification in the second tab finishes after the sign-out.
    use(second);
    assert.equal(sessionEndedElsewhere(ref), true);
    assert.equal(refreshPiSession(ref, { uid: 'u1', username: 'server-name' }), false);
    assert.equal(loadPiSession(), null);
  });
});

test('signing in again after a sign-out gets a new reference that survives reload', () => {
  withBrowser((shared, openTab, use) => {
    const tab = openTab();
    use(tab);
    const first = savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-abc')!;
    recordSharedSignOut();
    assert.equal(loadPiSession(), null);
    const second = savePiSession({ uid: 'u1', username: 'pioneer' }, 'token-new')!;
    assert.notEqual(first, second);
    assert.equal(sessionEndedElsewhere(first), true);
    assert.equal(sessionEndedElsewhere(second), false);
    const again = loadPiSession();
    assert.equal(again?.accessToken, 'token-new');
    assert.equal(again?.ref, second);
    assert.equal(refreshPiSession(second, { uid: 'u1', username: 'server-name' }), true);
    assert.equal(loadPiSession()?.user.username, 'server-name');
    assert.match(readSignOutMarker(), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    assert.doesNotMatch(readSignOutMarker(), /token|pioneer/);
    assert.ok(shared.getItem('inkgrid.pi.session'));
  });
});

test('the sign-out marker uses crypto.randomUUID', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../utils/store.ts', import.meta.url), 'utf8');
  assert.match(src, /crypto\.randomUUID\(\)/);
  assert.match(src, /const marker = newId\(\)/);
});
