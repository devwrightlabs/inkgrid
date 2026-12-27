import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '../components/StateViews';
import { formatTime, utcDateKey } from '../utils/game';
import { buildShelf, shelfTotal, sourceLabel, type ShelfEntry, type ShelfSource } from '../utils/shelf';
import { loadStats } from '../utils/store';

type Filter = 'all' | ShelfSource;
type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; entries: ShelfEntry[] };

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'daily', label: 'Daily Mini' },
  { id: 'challenge', label: 'Challenge' },
  { id: 'practice', label: 'Practice' },
];

function Picture({ entry }: { entry: ShelfEntry }) {
  const { puzzle } = entry;
  return (
    <div
      className="grid w-full gap-[2px] rounded-xl bg-[#EFE7DA] p-[2px]"
      style={{ gridTemplateColumns: 'repeat(' + puzzle.size + ', minmax(0, 1fr))' }}
      role="img"
      aria-label={puzzle.title + ' picture, ' + puzzle.size + ' by ' + puzzle.size}
    >
      {puzzle.rows.flatMap((row, r) =>
        Array.from({ length: puzzle.size }, (_, c) => (
          <span key={r + '-' + c} className={'aspect-square rounded-[2px] ' + (row[c] === '#' ? 'bg-[#2B2A6B]' : 'bg-[#FFFDF9]')} />
        ))
      )}
    </div>
  );
}

export function ShelfPage() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [filter, setFilter] = useState<Filter>('all');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: 'loading' });
    // Let the loading state paint first, then read progress saved on this device.
    const id = window.setTimeout(() => {
      if (cancelled) return;
      try {
        setLoad({ status: 'ready', entries: buildShelf(loadStats(), utcDateKey()) });
      } catch {
        setLoad({ status: 'error' });
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [attempt]);

  const shown = useMemo(() => {
    if (load.status !== 'ready') return [];
    return filter === 'all' ? load.entries : load.entries.filter((e) => e.sources.includes(filter));
  }, [load, filter]);

  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-wider text-[#E4572E]">Picture Shelf</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">Keep every picture you reveal.</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4B4768]">
          Pictures appear here only after you solve them, so nothing is spoiled. Your shelf stays on this device.
        </p>
      </section>

      {load.status === 'loading' ? <LoadingState label="Loading your picture shelf…" /> : null}

      {load.status === 'error' ? (
        <ErrorState
          title="Your picture shelf could not be loaded"
          body="The progress saved on this device could not be read. Try again, or keep playing and come back later."
          action={
            <button type="button" onClick={() => setAttempt((a) => a + 1)} className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">
              Try again
            </button>
          }
        />
      ) : null}

      {load.status === 'ready' && load.entries.length === 0 ? (
        <EmptyState
          title="Your shelf is empty"
          body="Solve today's Daily Mini or a practice puzzle, and the picture you reveal will be placed here."
          action={
            <Link to="/daily" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">
              Play today's puzzle
            </Link>
          }
        />
      ) : null}

      {load.status === 'ready' && load.entries.length > 0 ? (
        <>
          <SuccessBanner
            message={'You have revealed ' + load.entries.length + ' of ' + shelfTotal() + ' pictures.'}
          />
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Filter pictures by puzzle type">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={'min-h-[48px] rounded-2xl border px-3 text-sm font-extrabold ' + (filter === f.id ? 'border-[#2B2A6B] bg-[#2B2A6B] text-white' : 'border-[#E3DACA] bg-white text-[#1E1B3A]')}
              >
                {f.label}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <EmptyState
              title={'No ' + sourceLabel(filter as ShelfSource) + ' pictures yet'}
              body="Solve one to add it to this part of your shelf."
              action={
                <button type="button" onClick={() => setFilter('all')} className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#2B2A6B] bg-white px-4 text-sm font-extrabold text-[#2B2A6B]">
                  Show all pictures
                </button>
              }
            />
          ) : (
            <ul className="grid grid-cols-2 gap-2" data-testid="shelf-grid">
              {shown.map((entry) => (
                <li key={entry.puzzle.id} className="flex min-w-0 flex-col rounded-2xl border border-[#E3DACA] bg-white p-3">
                  <Picture entry={entry} />
                  <h2 className="mt-2 break-words text-sm font-bold">{entry.puzzle.title}</h2>
                  <p className="text-xs font-semibold text-[#4B4768]">
                    {entry.puzzle.size}×{entry.puzzle.size} · {entry.sources.map(sourceLabel).join(', ')}
                  </p>
                  <p className="text-xs text-[#4B4768]">Best {formatTime(entry.bestSeconds)}</p>
                  {entry.days.length ? <p className="text-xs text-[#4B4768]">Day {entry.days.slice(0, 3).map((d) => '#' + d).join(', ')}</p> : null}
                  <Link
                    to={'/practice/' + entry.puzzle.id}
                    className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D6D1F0] bg-[#EEEBFA] px-2 text-xs font-bold text-[#2B2A6B]"
                    aria-label={'Play ' + entry.puzzle.title + ' again'}
                  >
                    Play again
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
