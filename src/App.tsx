import { useEffect, useRef, useState } from 'react';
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
import { currentAuthGeneration, isCurrentAuthGeneration, signOutGeneration } from './utils/authEpoch';
import type { PiUser } from './utils/piSdk';

function Routed({
  user,
  onSignedIn,
  onSignOut,
  authGeneration,
}: {
  user: PiUser | null;
  onSignedIn: (u: PiUser, accessToken: string, startedAt: number) => void;
  onSignOut: () => void;
  authGeneration: () => number;
}) {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <Routes>
        <Route path="/" element={<HomePage user={user} onSignedIn={onSignedIn} onSignOut={onSignOut} authGeneration={authGeneration} />} />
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
  const signedOutDuringLoad = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const startedAt = currentAuthGeneration();
    const saved = loadPiSession();
    if (!saved) {
      setUser(null);
      setReady(true);
      return;
    }
    // Do not show the stored username until the server confirms the token again.
    reverifyPiSession(saved).then((verified) => {
      if (cancelled) return;
      // A sign-out while this check was in flight wins: do not restore the user or the saved session.
      if (!isCurrentAuthGeneration(startedAt) || signedOutDuringLoad.current) {
        clearPiSession();
        setUser(null);
        setReady(true);
        return;
      }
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

  function handleSignedIn(next: PiUser, accessToken: string, startedAt: number) {
    if (!isCurrentAuthGeneration(startedAt)) return;
    setUser(next);
    savePiSession(next, accessToken);
  }

  function handleSignOut() {
    signOutGeneration();
    signedOutDuringLoad.current = true;
    clearPiSession();
    setUser(null);
  }

  return (
    <BrowserRouter>
      <AppShell user={user} onSignOut={handleSignOut}>
        {!ready ? (
          <LoadingState />
        ) : (
          <Routed user={user} onSignedIn={handleSignedIn} onSignOut={handleSignOut} authGeneration={currentAuthGeneration} />
        )}
      </AppShell>
    </BrowserRouter>
  );
}
