// Picture Shelf: every picture the player has revealed, gathered from progress saved on this device.
import { PRACTICE_PUZZLES } from '../data/puzzles';
import { dailyChallenge, dailyMini, dayNumber, LAUNCH_DAY } from './game';
import type { Stats } from './game';
import type { Puzzle } from './nonogram';

export type ShelfSource = 'daily' | 'challenge' | 'practice';

export interface ShelfEntry {
  puzzle: Puzzle;
  sources: ShelfSource[];
  /** Number of times this picture was revealed. */
  reveals: number;
  /** Best (lowest) recorded solve time in seconds. */
  bestSeconds: number;
  /** Most recent day this picture was revealed, as YYYY-MM-DD, or null for practice-only pictures without a date. */
  lastDate: string | null;
  /** Daily Mini or Challenge day numbers that revealed this picture. */
  days: number[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(key: string, today: string): boolean {
  if (!DATE_RE.test(key)) return false;
  const t = Date.parse(key + 'T00:00:00Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== key) return false;
  return key >= LAUNCH_DAY && key <= today;
}

function secondsOf(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}

/**
 * Build the shelf from saved stats. Only solved puzzles appear, so an unsolved picture is never revealed.
 * Damaged or future-dated records are skipped instead of breaking the page.
 */
export function buildShelf(stats: Stats, today: string): ShelfEntry[] {
  const byId = new Map<string, ShelfEntry>();
  const add = (puzzle: Puzzle, source: ShelfSource, seconds: number, date: string | null) => {
    const cur = byId.get(puzzle.id);
    if (!cur) {
      byId.set(puzzle.id, {
        puzzle,
        sources: [source],
        reveals: 1,
        bestSeconds: seconds,
        lastDate: date,
        days: date && source !== 'practice' ? [dayNumber(date)] : [],
      });
      return;
    }
    cur.reveals += 1;
    cur.bestSeconds = Math.min(cur.bestSeconds, seconds);
    if (!cur.sources.includes(source)) cur.sources.push(source);
    if (date && (!cur.lastDate || date > cur.lastDate)) cur.lastDate = date;
    if (date && source !== 'practice') {
      const d = dayNumber(date);
      if (!cur.days.includes(d)) cur.days.push(d);
    }
  };

  const daily = stats.daily && typeof stats.daily === 'object' ? stats.daily : {};
  for (const [date, rec] of Object.entries(daily)) {
    if (!validDate(date, today) || !rec || typeof rec !== 'object') continue;
    add(dailyMini(date), 'daily', secondsOf(rec.seconds), date);
  }
  const challenge = stats.challenge && typeof stats.challenge === 'object' ? stats.challenge : {};
  for (const [date, rec] of Object.entries(challenge)) {
    if (!validDate(date, today) || !rec || typeof rec !== 'object') continue;
    add(dailyChallenge(date), 'challenge', secondsOf(rec.seconds), date);
  }
  const practice = stats.practiceSolved && typeof stats.practiceSolved === 'object' ? stats.practiceSolved : {};
  for (const [id, rec] of Object.entries(practice)) {
    const puzzle = PRACTICE_PUZZLES.find((p) => p.id === id);
    if (!puzzle || !rec || typeof rec !== 'object') continue;
    add(puzzle, 'practice', secondsOf(rec.seconds), null);
  }

  const order: Record<ShelfSource, number> = { daily: 0, challenge: 1, practice: 2 };
  for (const e of byId.values()) {
    e.sources.sort((a, b) => order[a] - order[b]);
    e.days.sort((a, b) => b - a);
  }
  return [...byId.values()].sort((a, b) => {
    const ad = a.lastDate ?? '';
    const bd = b.lastDate ?? '';
    if (ad !== bd) return bd.localeCompare(ad);
    return a.puzzle.title.localeCompare(b.puzzle.title);
  });
}

/** How many distinct pictures exist in the bundled packs. */
export function shelfTotal(): number {
  return PRACTICE_PUZZLES.length;
}

export function sourceLabel(s: ShelfSource): string {
  return s === 'daily' ? 'Daily Mini' : s === 'challenge' ? 'Challenge' : 'Practice';
}
