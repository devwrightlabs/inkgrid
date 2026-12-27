import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingState } from './components/StateViews';
import { DailyPage } from './pages/DailyPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PracticePage, PracticePlayPage } from './pages/PracticePage';
import { SharePage } from './pages/SharePage';
import { StatsPage } from './pages/StatsPage';
import { clearPiSession, loadPiSession, savePiSession } from './utils/store';
import { reverifyPiSession } from './utils/piSdk';
import type { PiUser } from './utils/piSdk';

function Routed({ user, onSignedIn }: { user: PiUser | null; onSignedIn: (u: PiUser, accessToken: string) => void }) {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <Routes>
        <Route path="/" element={<HomePage user={user} onSignedIn={onSignedIn} />} />
        <Route path="/daily" element={<DailyPage />} />
        <Route path="/challenge" element={<DailyPage challenge />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/practice/:id" element={<PracticePlayPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/share" element={<SharePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ErrorBoundary>
  );
}

export function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<PiUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    const saved = loadPiSession();
    if (!saved) {
      setUser(null);
      setReady(true);
      return;
    }
    // Do not show the stored username until the server confirms the token again.
    reverifyPiSession(saved).then((verified) => {
      if (cancelled) return;
      if (verified) {
        setUser(verified);
        savePiSession(verified, saved.accessToken);
      } else {
        clearPiSession();
        setUser(null);
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleSignedIn(next: PiUser, accessToken: string) {
    setUser(next);
    savePiSession(next, accessToken);
  }

  return (
    <BrowserRouter>
      <AppShell user={user}>
        {!ready ? <LoadingState /> : <Routed user={user} onSignedIn={handleSignedIn} />}
      </AppShell>
    </BrowserRouter>
  );
}
