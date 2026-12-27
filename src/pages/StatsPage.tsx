import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, SuccessBanner } from '../components/StateViews';
import { addDays, computeStreak, formatTime, reconcileReserves, reminderIcs, utcDateKey } from '../utils/game';
import { loadStats, saveStats } from '../utils/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function StatsPage() {
  const today = utcDateKey();
  const [stats] = useState(() => {
    const s = reconcileReserves(loadStats(), today);
    saveStats(s);
    return s;
  });
  const [msg, setMsg] = useState<string | null>(null);
  const streak = computeStreak(stats, today);
  const solvedCount = Object.keys(stats.daily).length;
  const practiceCount = Object.keys(stats.practiceSolved).length;
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));

  function downloadReminder() {
    const blob = new Blob([reminderIcs(9)], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inkgrid-daily-reminder.ics';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg('Daily reminder file saved. Open it to add InkGrid to your calendar.');
  }

  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-wider text-[#E4572E]">Your streaks</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">See the daily habit you are building.</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4B4768]">Streaks are saved on this device only.</p>
      </section>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-[#E3DACA] bg-white p-3"><dt className="text-xs font-semibold text-[#4B4768]">Current</dt><dd className="text-2xl font-extrabold" data-testid="streak-current">{streak.current}</dd></div>
        <div className="rounded-2xl border border-[#E3DACA] bg-white p-3"><dt className="text-xs font-semibold text-[#4B4768]">Best</dt><dd className="text-2xl font-extrabold">{streak.best}</dd></div>
        <div className="rounded-2xl border border-[#E3DACA] bg-white p-3"><dt className="text-xs font-semibold text-[#4B4768]">Reserves</dt><dd className="text-2xl font-extrabold">{stats.reserves}</dd></div>
      </dl>
      <p className="text-sm leading-relaxed text-[#4B4768]">
        Ink Reserve: every 5 streak days earns one reserve, up to 3. A reserve covers one missed day so a busy day does not erase your streak.
      </p>
      {solvedCount === 0 ? (
        <EmptyState
          title="No daily puzzles solved yet"
          body="Solve today's Daily Mini to start your streak."
          action={<Link to="/daily" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">Play today's puzzle</Link>}
        />
      ) : (
        <section className="rounded-3xl border border-[#E3DACA] bg-white p-4">
          <h2 className="text-base font-bold">Last 14 days</h2>
          <ol className="mt-3 grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const rec = stats.daily[d];
              const bridged = stats.reserveUsedOn.includes(d);
              return (
                <li key={d} className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-xs font-bold ${rec ? 'bg-[#2B2A6B] text-white' : bridged ? 'bg-[#FFE3D6] text-[#9A3412]' : 'bg-[#EFE7DA] text-[#4B4768]'}`} aria-label={d + (rec ? ' solved in ' + formatTime(rec.seconds) : bridged ? ' covered by Ink Reserve' : ' not solved')}>
                  <span>{Number(d.slice(8, 10))}</span><span className="text-[12px] font-semibold opacity-80">{MONTHS[Number(d.slice(5, 7)) - 1]}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm text-[#4B4768]">{solvedCount} daily solved · {practiceCount} practice solved</p>
        </section>
      )}
      <Link to="/shelf" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">
        Open your Picture Shelf
      </Link>
      <button type="button" onClick={downloadReminder} className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#2B2A6B] bg-white px-4 text-sm font-extrabold text-[#2B2A6B]">
        Add a daily reminder
      </button>
      {msg ? <SuccessBanner message={msg} /> : null}
    </div>
  );
}
