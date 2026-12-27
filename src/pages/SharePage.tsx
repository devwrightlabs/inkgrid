import { Link, useLocation } from 'react-router-dom';
import { ErrorState } from '../components/StateViews';
import { dayNumber, formatTime } from '../utils/game';
import { parseSharedResult } from '../utils/shareLinks';

export function SharePage() {
  const { search } = useLocation();
  const parsed = parseSharedResult(search);
  if (!parsed.ok) {
    return (
      <ErrorState
        title="This result link is not valid"
        body={parsed.reason}
        action={<Link to="/daily" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">Play today's puzzle</Link>}
      />
    );
  }
  const r = parsed.result;
  const label = r.kind === 'daily' ? 'Daily Mini #' + dayNumber(r.date) : r.kind === 'challenge' ? 'Daily Challenge #' + dayNumber(r.date) : 'Practice puzzle';
  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-[#E3DACA] bg-white p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#E4572E]">Shared result</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">{label}</h1>
        <p className="mt-2 text-sm text-[#4B4768]">{r.date} · {r.size}×{r.size}. The picture stays hidden so you can solve it yourself.</p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[#FBF7F0] p-2"><dt className="text-xs font-semibold text-[#4B4768]">Time</dt><dd className="text-base font-extrabold">{formatTime(r.seconds)}</dd></div>
          <div className="rounded-2xl bg-[#FBF7F0] p-2"><dt className="text-xs font-semibold text-[#4B4768]">Hints</dt><dd className="text-base font-extrabold">{r.hints}</dd></div>
          <div className="rounded-2xl bg-[#FBF7F0] p-2"><dt className="text-xs font-semibold text-[#4B4768]">Mistakes</dt><dd className="text-base font-extrabold">{r.mistakes}</dd></div>
        </dl>
        {r.streak > 0 ? <p className="mt-3 text-sm font-bold">Streak: {r.streak} {r.streak === 1 ? 'day' : 'days'}</p> : null}
      </section>
      <Link to="/daily" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">Try today's puzzle</Link>
    </div>
  );
}
