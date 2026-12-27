// Shared result links. Every field from a link is untrusted and strictly validated before display.
import { LAUNCH_DAY, utcDateKey } from './game';

export interface SharedResult {
  date: string;
  kind: 'daily' | 'challenge' | 'practice';
  size: 5 | 8 | 10;
  seconds: number;
  hints: number;
  mistakes: number;
  streak: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function intInRange(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !/^\d{1,6}$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

function validDate(raw: string | null): string | null {
  if (!raw || !DATE_RE.test(raw)) return null;
  const t = Date.parse(raw + 'T00:00:00Z');
  if (!Number.isFinite(t)) return null;
  if (new Date(t).toISOString().slice(0, 10) !== raw) return null;
  if (raw < LAUNCH_DAY) return null;
  // Allow one day of clock skew past today.
  const tomorrow = new Date(Date.parse(utcDateKey() + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  if (raw > tomorrow) return null;
  return raw;
}

export type ShareParse = { ok: true; result: SharedResult } | { ok: false; reason: string };

export function parseSharedResult(search: string): ShareParse {
  if (typeof search !== 'string' || search.length > 300) return { ok: false, reason: 'This result link is too long to be valid.' };
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const date = validDate(params.get('d'));
  if (!date) return { ok: false, reason: 'This result link has a missing or invalid date.' };
  const kindRaw = params.get('k');
  if (kindRaw !== 'daily' && kindRaw !== 'challenge' && kindRaw !== 'practice') return { ok: false, reason: 'This result link has an unknown puzzle type.' };
  const size = intInRange(params.get('s'), 5, 10);
  if (size !== 5 && size !== 8 && size !== 10) return { ok: false, reason: 'This result link has an invalid grid size.' };
  const seconds = intInRange(params.get('t'), 0, 86400);
  const hints = intInRange(params.get('h'), 0, 999);
  const mistakes = intInRange(params.get('m'), 0, 999);
  const streak = intInRange(params.get('r') ?? '0', 0, 9999);
  if (seconds === null || hints === null || mistakes === null || streak === null) {
    return { ok: false, reason: 'This result link has invalid time or score values.' };
  }
  return { ok: true, result: { date, kind: kindRaw, size, seconds, hints, mistakes, streak } };
}

export function buildSharedResultPath(r: SharedResult): string {
  const p = new URLSearchParams({
    d: r.date,
    k: r.kind,
    s: String(r.size),
    t: String(Math.max(0, Math.floor(r.seconds))),
    h: String(r.hints),
    m: String(r.mistakes),
    r: String(r.streak),
  });
  return '/share?' + p.toString();
}
