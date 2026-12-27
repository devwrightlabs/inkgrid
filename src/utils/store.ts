// On-device storage for InkGrid. Everything stays in this browser; nothing is sent to a server.
import type { Mark } from './nonogram';
import { emptyStats, type Stats, type Tool } from './game';
import type { PiUser } from './piSdk';

const STATS_KEY = 'inkgrid.stats.v1';
const PREFS_KEY = 'inkgrid.prefs.v1';
const BOARD_PREFIX = 'inkgrid.board.v1.';
const SESSION_KEY = 'inkgrid.pi.user';
const SESSION_TOKEN_KEY = 'inkgrid.pi.token';

export interface Prefs {
  strict: boolean;
  tool: Tool;
  autoCross: boolean;
}

export interface SavedBoard {
  marks: Mark[][];
  history: { cells: { r: number; c: number; prev: Mark }[]; label: string }[];
  elapsed: number;
  hints: number;
  mistakes: number;
  solved: boolean;
}

export const defaultPrefs: Prefs = { strict: false, tool: 'fill', autoCross: true };

function read<T>(storage: Storage | null, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(storage: Storage | null, key: string, value: unknown) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the game still works for this session.
  }
}

function local(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function session(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function loadStats(): Stats {
  const s = read<Partial<Stats>>(local(), STATS_KEY);
  const base = emptyStats();
  if (!s || typeof s !== 'object') return base;
  return {
    daily: s.daily && typeof s.daily === 'object' ? s.daily : {},
    challenge: s.challenge && typeof s.challenge === 'object' ? s.challenge : {},
    practiceSolved: s.practiceSolved && typeof s.practiceSolved === 'object' ? s.practiceSolved : {},
    reserves: typeof s.reserves === 'number' ? Math.max(0, Math.min(3, s.reserves)) : 0,
    reserveAwardedAt: typeof s.reserveAwardedAt === 'number' ? s.reserveAwardedAt : 0,
    reserveUsedOn: Array.isArray(s.reserveUsedOn) ? s.reserveUsedOn.filter((d) => typeof d === 'string') : [],
  };
}

export function saveStats(stats: Stats) {
  write(local(), STATS_KEY, stats);
}

export function loadPrefs(): Prefs {
  const p = read<Partial<Prefs>>(local(), PREFS_KEY);
  return {
    strict: Boolean(p?.strict),
    tool: p?.tool === 'cross' ? 'cross' : 'fill',
    autoCross: p?.autoCross === undefined ? true : Boolean(p.autoCross),
  };
}

export function savePrefs(p: Prefs) {
  write(local(), PREFS_KEY, p);
}

export function boardKey(kind: string, id: string): string {
  return BOARD_PREFIX + kind + '.' + id;
}

/**
 * Keep only undo entries that are safe to replay. A damaged entry (missing cells, out-of-range
 * coordinates, or an unknown previous mark) is dropped so tapping Undo can never throw.
 */
export function sanitizeHistory(history: unknown, size: number): SavedBoard['history'] {
  if (!Array.isArray(history)) return [];
  const out: SavedBoard['history'] = [];
  for (const entry of history.slice(-500)) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { cells?: unknown; label?: unknown };
    if (!Array.isArray(e.cells)) continue;
    const cells: { r: number; c: number; prev: Mark }[] = [];
    let valid = true;
    for (const cell of e.cells) {
      if (!cell || typeof cell !== 'object') { valid = false; break; }
      const { r, c, prev } = cell as { r?: unknown; c?: unknown; prev?: unknown };
      if (!Number.isInteger(r) || !Number.isInteger(c)) { valid = false; break; }
      const rr = r as number, cc = c as number;
      if (rr < 0 || cc < 0 || rr >= size || cc >= size) { valid = false; break; }
      if (prev !== 0 && prev !== 1 && prev !== 2) { valid = false; break; }
      cells.push({ r: rr, c: cc, prev: prev as Mark });
    }
    if (!valid || cells.length === 0) continue;
    out.push({ cells, label: typeof e.label === 'string' ? e.label : 'move' });
  }
  return out;
}

export function loadBoard(kind: string, id: string, size: number): SavedBoard | null {
  const b = read<SavedBoard>(local(), boardKey(kind, id));
  if (!b || !Array.isArray(b.marks) || b.marks.length !== size) return null;
  if (!b.marks.every((row) => Array.isArray(row) && row.length === size && row.every((v) => v === 0 || v === 1 || v === 2))) return null;
  return {
    marks: b.marks,
    history: sanitizeHistory(b.history, size),
    elapsed: typeof b.elapsed === 'number' ? b.elapsed : 0,
    hints: typeof b.hints === 'number' ? b.hints : 0,
    mistakes: typeof b.mistakes === 'number' ? b.mistakes : 0,
    solved: Boolean(b.solved),
  };
}

export function saveBoard(kind: string, id: string, board: SavedBoard) {
  write(local(), boardKey(kind, id), board);
}

export function clearBoard(kind: string, id: string) {
  try {
    local()?.removeItem(boardKey(kind, id));
  } catch {
    /* ignore */
  }
}

export interface PiSession {
  user: PiUser;
  accessToken: string;
}

const SIGNOUT_MARKER_KEY = 'inkgrid.pi.signout';
const SIGNOUT_SEEN_KEY = 'inkgrid.pi.signoutSeen';
export const AUTH_CHANNEL = 'inkgrid-auth';

function clearPiSessionStorage() {
  try {
    session()?.removeItem(SESSION_KEY);
    session()?.removeItem(SESSION_TOKEN_KEY);
    session()?.removeItem(SIGNOUT_SEEN_KEY);
  } catch {
    /* ignore */
  }
}

/** Shared sign-out marker. It is an opaque id, never a token or username. Empty when nobody has signed out. */
export function readSignOutMarker(): string {
  try {
    return local()?.getItem(SIGNOUT_MARKER_KEY) ?? '';
  } catch {
    return '';
  }
}

function readSeenSignOut(): string {
  try {
    return session()?.getItem(SIGNOUT_SEEN_KEY) ?? '';
  } catch {
    return '';
  }
}

function rememberSignOutMarker() {
  try {
    session()?.setItem(SIGNOUT_SEEN_KEY, readSignOutMarker());
  } catch {
    /* ignore */
  }
}

/**
 * True when this tab's saved sign-in was copied or saved before the latest sign-out
 * in any tab. A tab opened from a signed-in tab copies sessionStorage, including
 * the marker it last saw, so a later sign-out elsewhere makes the copy stale.
 */
export function sessionSignedOutElsewhere(): boolean {
  return readSeenSignOut() !== readSignOutMarker();
}

/** Record a sign-out for every tab and tell open tabs to clear their own session copy. */
export function recordSharedSignOut() {
  const marker = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  try {
    local()?.setItem(SIGNOUT_MARKER_KEY, marker);
  } catch {
    /* ignore */
  }
  rememberSignOutMarker();
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(AUTH_CHANNEL);
      ch.postMessage({ type: 'signout' });
      ch.close();
    }
  } catch {
    /* storage events still reach other open tabs */
  }
}

export function isSharedSignOutStorageKey(key: string | null): boolean {
  return key === SIGNOUT_MARKER_KEY;
}

/**
 * Saved sign-in for this tab. A username alone is not enough to restore sign-in:
 * the access token must be present so the server can re-verify it on reload.
 * Older records that stored only the user are discarded.
 */
export function loadPiSession(): PiSession | null {
  const u = read<PiUser>(session(), SESSION_KEY);
  let token: string | null = null;
  try {
    token = session()?.getItem(SESSION_TOKEN_KEY) ?? null;
  } catch {
    token = null;
  }
  if (!u || typeof u.uid !== 'string' || typeof u.username !== 'string' || !token || token.length > 4096) {
    if (u || token) clearPiSessionStorage();
    return null;
  }
  // A sign-out in another tab happened after this tab's copy was saved. Drop the copied token.
  if (sessionSignedOutElsewhere()) {
    clearPiSessionStorage();
    return null;
  }
  return { user: { uid: u.uid, username: u.username }, accessToken: token };
}

export function savePiSession(user: PiUser, accessToken: string) {
  if (!accessToken || accessToken.length > 4096) {
    clearPiSessionStorage();
    return;
  }
  write(session(), SESSION_KEY, { uid: user.uid, username: user.username });
  // Tie this tab's sign-in to the latest shared sign-out so signing in again after a sign-out sticks.
  rememberSignOutMarker();
  try {
    session()?.setItem(SESSION_TOKEN_KEY, accessToken);
  } catch {
    // If the token cannot be stored, do not keep a username that reload could not re-verify.
    clearPiSessionStorage();
  }
}

export function clearPiSession() {
  clearPiSessionStorage();
}

/** @deprecated Use loadPiSession. Kept so older imports fail closed instead of restoring a username. */
export function loadPiUser(): PiUser | null {
  return null;
}

export function savePiUser(user: PiUser | null) {
  if (!user) clearPiSessionStorage();
}
