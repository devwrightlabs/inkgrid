import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PlayScreen } from '../components/PlayScreen';
import { EmptyState, ErrorState } from '../components/StateViews';
import { EIGHT_PUZZLES, MINI_PUZZLES, TEN_PUZZLES, puzzleById } from '../data/puzzles';
import { utcDateKey } from '../utils/game';
import { loadStats } from '../utils/store';
import type { Puzzle } from '../utils/nonogram';

export function PracticePage() {
  const [size, setSize] = useState<5 | 8 | 10>(5);
  const solved = loadStats().practiceSolved;
  const list: Puzzle[] = size === 5 ? MINI_PUZZLES : size === 8 ? EIGHT_PUZZLES : TEN_PUZZLES;
  const doneCount = list.filter((p) => solved[p.id]).length;

  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-wider text-[#E4572E]">Practice</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">Keep solving after the daily is done.</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4B4768]">Practice puzzles never change your daily streak. Pick a size and play as many as you like.</p>
      </section>
      <Link to="/shelf" className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#D6D1F0] bg-[#EEEBFA] px-4 text-sm font-bold text-[#2B2A6B]">
        See the pictures you have revealed
      </Link>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Practice size">
        {([5, 8, 10] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={size === s}
            onClick={() => setSize(s)}
            className={`min-h-[48px] rounded-2xl border text-sm font-extrabold ${size === s ? 'border-[#2B2A6B] bg-[#2B2A6B] text-white' : 'border-[#E3DACA] bg-white'}`}
          >
            {s}×{s}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState title="No practice puzzles in this size yet" body="Try another size." />
      ) : (
        <>
          <p className="text-sm font-semibold text-[#4B4768]">{doneCount} of {list.length} solved</p>
          <ul className="grid grid-cols-2 gap-2">
            {list.map((p, i) => (
              <li key={p.id}>
                <Link to={'/practice/' + p.id} className="flex min-h-[64px] flex-col justify-center rounded-2xl border border-[#E3DACA] bg-white px-3 py-2">
                  <span className="text-sm font-bold">{solved[p.id] ? p.title : 'Puzzle ' + (i + 1)}</span>
                  <span className="text-xs font-semibold text-[#4B4768]">{p.size}×{p.size} · {solved[p.id] ? 'Solved' : 'Not solved yet'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function PracticePlayPage() {
  const { id = '' } = useParams();
  const puzzle = /^[a-z0-9-]{1,40}$/.test(id) ? puzzleById(id) : undefined;
  if (!puzzle) {
    return (
      <ErrorState
        title="That practice puzzle was not found"
        body="The link may be old or mistyped. Pick a puzzle from the practice list."
        action={<Link to="/practice" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">Open practice list</Link>}
      />
    );
  }
  return (
    <div className="space-y-3">
      <PlayScreen puzzle={puzzle} kind="practice" boardId={puzzle.id} label={'Practice ' + puzzle.size + '×' + puzzle.size} today={utcDateKey()} />
      <Link to="/practice" className="flex min-h-[44px] items-center justify-center rounded-2xl border border-[#E3DACA] bg-white text-sm font-bold">Back to practice list</Link>
    </div>
  );
}
