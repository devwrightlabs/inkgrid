import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Grid3x3, ShieldCheck } from 'lucide-react';
import { dailyMini, dayNumber, utcDateKey } from '../utils/game';
import { colClues, rowClues } from '../utils/nonogram';
import { signInWithPi, type PiUser } from '../utils/piSdk';

export function HomePage({ user, onSignedIn, onSignOut, authGeneration }: { user: PiUser | null; onSignedIn: (u: PiUser, accessToken: string, startedAt: number) => void; onSignOut: () => void; authGeneration: () => number }) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const today = utcDateKey();
  const puzzle = dailyMini(today);
  const rows = rowClues(puzzle);
  const cols = colClues(puzzle);

  async function handleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    const startedAt = authGeneration();
    try {
      const res = await signInWithPi();
      onSignedIn(res.user, res.accessToken, startedAt);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Pi sign-in did not finish.');
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="space-y-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-wider text-[#2B2A6B]">Daily picture logic</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">A daily puzzle without ads, tiny grids, or daily limits.</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4B4768]">
          InkGrid gives you one shared picture puzzle every day. Fill cells from the number clues to reveal the hidden picture. Every puzzle can be solved by logic alone, with no guessing, and your progress stays on your phone.
        </p>
      </section>

      <section className="rounded-3xl border border-[#E3DACA] bg-white p-4">
        {user ? (
          <Link to="/daily" className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">
            Play today's puzzle (@{user.username})
          </Link>
        ) : null}
        {user ? (
          <button
            type="button"
            onClick={onSignOut}
            className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl border border-[#D6D1F0] bg-white px-4 text-sm font-bold text-[#2B2A6B]"
          >
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            aria-describedby="signin-stay-notice"
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white disabled:opacity-60"
          >
            {signingIn ? 'Connecting Pi Browser…' : 'Sign in with Pi'}
          </button>
        )}
        <p className="mt-2 text-center text-xs text-[#4B4768]">Pi sign-in only. No email or password.</p>
        {user ? (
          <p className="mt-2 text-center text-xs leading-relaxed text-[#4B4768]" data-testid="signin-stay-notice">
            You stay signed in on this device until you sign out. Sign out on shared phones.
          </p>
        ) : (
          <p id="signin-stay-notice" className="mt-2 text-center text-xs leading-relaxed text-[#4B4768]" data-testid="signin-stay-notice">
            You'll stay signed in on this device until you sign out. Sign out on shared phones.
          </p>
        )}
        {authError ? (
          <div className="mt-3 rounded-2xl border border-[#F0C9BA] bg-[#FFF6F2] px-3 py-3 text-sm text-[#9A3412]" role="alert">
            <p>{authError}</p>
            <Link to="/daily" className="mt-2 inline-flex min-h-[44px] items-center font-bold underline">
              Play today's puzzle as a guest
            </Link>
          </div>
        ) : null}
      </section>

      <section className="rounded-3xl border border-[#E3DACA] bg-white p-4" aria-label="Preview of today's puzzle">
        <p className="text-xs font-bold uppercase tracking-wider text-[#E4572E]">Preview before sign-in</p>
        <h2 className="mt-1 text-lg font-bold">Daily Mini #{dayNumber(today)} · 5×5</h2>
        <div className="mt-3 inline-grid" style={{ gridTemplateColumns: '44px repeat(5, 44px)' }} aria-hidden="true">
          <div />
          {cols.map((c, i) => (
            <div key={i} className="flex flex-col items-center justify-end pb-1 text-[13px] font-bold leading-[16px]">
              {(c.filter(Boolean).length ? c.filter(Boolean) : [0]).map((v, j) => <span key={j}>{v}</span>)}
            </div>
          ))}
          {rows.map((r, i) => (
            <PreviewRow key={i} clue={r} />
          ))}
        </div>
        <p className="mt-3 text-sm text-[#4B4768]">Same puzzle for everyone today. The picture stays hidden until you solve it.</p>
        {user ? null : (
          <Link to="/daily" className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#2B2A6B] bg-white px-4 text-sm font-extrabold text-[#2B2A6B]">
            Try today's puzzle
          </Link>
        )}
      </section>

      <section className="space-y-2">
        <Feature icon={<Grid3x3 className="h-5 w-5" aria-hidden="true" />} title="Big cells, made for thumbs" body="The Daily Mini uses large cells. The 10×10 challenge adds drag-to-paint, a Fill and Cross toggle, and zoom." />
        <Feature icon={<Compass className="h-5 w-5" aria-hidden="true" />} title="Logic Compass hints" body="Stuck? The compass points to the next line logic can settle and explains why, without showing the picture." />
        <Feature icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />} title="No lives to buy" body="Zen or Strict mode, undo, streaks, and practice puzzles in 5×5, 8×8, and 10×10. Works offline once loaded." />
      </section>
    </div>
  );
}

function PreviewRow({ clue }: { clue: number[] }) {
  return (
    <>
      <div className="flex items-center justify-end gap-1 pr-1.5 text-[13px] font-bold">
        {(clue.filter(Boolean).length ? clue.filter(Boolean) : [0]).map((v, j) => <span key={j}>{v}</span>)}
      </div>
      {Array.from({ length: 5 }, (_, c) => (
        <div key={c} className="h-[44px] w-[44px] border border-[#CFC3B0] bg-[#FFFDF9]" />
      ))}
    </>
  );
}

function Feature({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-[#E3DACA] bg-white p-3">
      <div className="mt-0.5 text-[#2B2A6B]">{icon}</div>
      <div>
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-[#4B4768]">{body}</p>
      </div>
    </div>
  );
}
