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
  /** Non-secret id for this sign-in. Changes on every new sign-in and disappears on sign-out. */
  ref: string;
}

const SIGNOUT_MARKER_KEY = 'inkgrid.pi.signout';
const LEGACY_SEEN_KEY = 'inkgrid.pi.signoutSeen';
/** The one shared sign-in record, in localStorage, read by every tab. */
const SHARED_SESSION_KEY = 'inkgrid.pi.session';
export const AUTH_CHANNEL = 'inkgrid-auth';

/** Remove per-tab copies written by earlier versions so no tab can restore an old sign-in from them. */
function dropLegacyTabCopies() {
  try {
    const s = session();
    s?.removeItem(SESSION_KEY);
    s?.removeItem(SESSION_TOKEN_KEY);
    s?.removeItem(LEGACY_SEEN_KEY);
  } catch {
    /* ignore */
  }
}

function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  // Older browsers without randomUUID: still an opaque, non-secret id.
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

interface SharedRecord {
  ref: string;
  uid: string;
  username: string;
  accessToken: string;
}

function readShared(): SharedRecord | null {
  const v = read<Partial<SharedRecord>>(local(), SHARED_SESSION_KEY);
  if (!v || typeof v !== 'object') return null;
  if (typeof v.ref !== 'string' || !v.ref) return null;
  if (typeof v.uid !== 'string' || typeof v.username !== 'string') return null;
  if (typeof v.accessToken !== 'string' || !v.accessToken || v.accessToken.length > 4096) return null;
  return { ref: v.ref, uid: v.uid, username: v.username, accessToken: v.accessToken };
}

function removeShared(): boolean {
  try {
    const l = local();
    if (!l) return false;
    l.removeItem(SHARED_SESSION_KEY);
    return l.getItem(SHARED_SESSION_KEY) === null;
  } catch {
    return false;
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

/**
 * True when the shared sign-in is gone or is a different sign-in than the one this tab loaded.
 * Because the sign-in lives in one shared place, a sign-out removes it for every tab, even if the
 * sign-out marker could not be saved and the broadcast was missed.
 */
export function sessionEndedElsewhere(ref: string): boolean {
  const shared = readShared();
  return !shared || shared.ref !== ref;
}

/** @deprecated Use sessionEndedElsewhere(ref). Kept for older callers; true when no shared sign-in exists. */
export function sessionSignedOutElsewhere(): boolean {
  return readShared() === null;
}

/** Record a sign-out for every tab: remove the shared sign-in, write a marker, and tell open tabs. */
export function recordSharedSignOut() {
  removeShared();
  const marker = newId();
  try {
    local()?.setItem(SIGNOUT_MARKER_KEY, marker);
  } catch {
    // The shared sign-in is already removed, so other tabs still find nothing on reload.
  }
  dropLegacyTabCopies();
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
  // key is null when another tab calls localStorage.clear().
  return key === SIGNOUT_MARKER_KEY || key === SHARED_SESSION_KEY || key === null;
}

/**
 * Saved sign-in shared by every tab. A username alone is not enough to restore sign-in:
 * the access token must be present so the server can re-verify it on reload.
 * Per-tab copies from older versions are discarded, never restored.
 */
export function loadPiSession(): PiSession | null {
  dropLegacyTabCopies();
  const v = readShared();
  if (!v) {
    try {
      if (local()?.getItem(SHARED_SESSION_KEY)) local()?.removeItem(SHARED_SESSION_KEY);
    } catch {
      /* ignore */
    }
    return null;
  }
  return { user: { uid: v.uid, username: v.username }, accessToken: v.accessToken, ref: v.ref };
}

/**
 * Save a new sign-in for every tab and return its reference, or null if it could not be stored.
 * If shared storage cannot be written, the sign-in still works in this tab until reload, and no
 * older shared sign-in is left behind for a reload to restore.
 */
export function savePiSession(user: PiUser, accessToken: string): string | null {
  dropLegacyTabCopies();
  if (!accessToken || accessToken.length > 4096) {
    removeShared();
    return null;
  }
  const ref = newId();
  const record: SharedRecord = { ref, uid: user.uid, username: user.username, accessToken };
  try {
    const l = local();
    if (!l) return null;
    l.setItem(SHARED_SESSION_KEY, JSON.stringify(record));
    return readShared()?.ref === ref ? ref : null;
  } catch {
    removeShared();
    return null;
  }
}

/**
 * After the server re-verifies a saved sign-in on reload, refresh the stored username only if the
 * shared sign-in is still the same one. Never recreates a sign-in that was removed meanwhile.
 */
export function refreshPiSession(ref: string, user: PiUser): boolean {
  const v = readShared();
  if (!v || v.ref !== ref) return false;
  try {
    local()?.setItem(SHARED_SESSION_KEY, JSON.stringify({ ...v, uid: user.uid, username: user.username }));
  } catch {
    /* keep the existing record */
  }
  return readShared()?.ref === ref;
}

/** Remove the shared sign-in only if it is still the one this tab loaded. */
export function clearPiSessionIfCurrent(ref: string) {
  const v = readShared();
  if (v && v.ref === ref) removeShared();
  dropLegacyTabCopies();
}

export function clearPiSession() {
  removeShared();
  dropLegacyTabCopies();
}

/** @deprecated Use loadPiSession. Kept so older imports fail closed instead of restoring a username. */
export function loadPiUser(): PiUser | null {
  return null;
}

export function savePiUser(user: PiUser | null) {
  if (!user) clearPiSession();
}
