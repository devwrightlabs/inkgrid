import { Link } from 'react-router-dom';
import { PlayScreen } from '../components/PlayScreen';
import { dailyChallenge, dailyMini, dayNumber, utcDateKey } from '../utils/game';

export function DailyPage({ challenge = false }: { challenge?: boolean }) {
  const today = utcDateKey();
  const puzzle = challenge ? dailyChallenge(today) : dailyMini(today);
  const day = dayNumber(today);
  return (
    <div className="space-y-3">
      <PlayScreen
        puzzle={puzzle}
        kind={challenge ? 'challenge' : 'daily'}
        boardId={today}
        label={(challenge ? 'Daily Challenge #' : 'Daily Mini #') + day}
        today={today}
      />
      <nav className="grid grid-cols-2 gap-2" aria-label="Daily puzzle options">
        <Link to="/daily" aria-current={!challenge ? 'page' : undefined} className={`flex min-h-[44px] items-center justify-center rounded-2xl border text-sm font-bold ${!challenge ? 'border-[#2B2A6B] bg-[#EEEBFA]' : 'border-[#E3DACA] bg-white'}`}>
          Daily Mini 5×5
        </Link>
        <Link to="/challenge" aria-current={challenge ? 'page' : undefined} className={`flex min-h-[44px] items-center justify-center rounded-2xl border text-sm font-bold ${challenge ? 'border-[#2B2A6B] bg-[#EEEBFA]' : 'border-[#E3DACA] bg-white'}`}>
          Challenge 10×10
        </Link>
      </nav>
    </div>
  );
}
