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
import {
  AUTH_CHANNEL,
  clearPiSession,
  isSharedSignOutStorageKey,
  loadPiSession,
  recordSharedSignOut,
  savePiSession,
  sessionSignedOutElsewhere,
} from './utils/store';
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
      if (verified && sessionSignedOutElsewhere()) {
        // Signed out in another tab while this reload was being verified.
        clearPiSession();
        setUser(null);
      } else if (verified) {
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

  // Another tab signed out. Clear this tab's own copy of the session and ignore any verification still in flight.
  useEffect(() => {
    const applyRemoteSignOut = () => {
      signOutGeneration();
      signedOutDuringLoad.current = true;
      clearPiSession();
      setUser(null);
    };
    const onStorage = (event: StorageEvent) => {
      if (isSharedSignOutStorageKey(event.key)) applyRemoteSignOut();
    };
    const onVisible = () => {
      // A tab restored from the back/forward cache may have missed the broadcast.
      if (sessionSignedOutElsewhere() && loadPiSession() === null) {
        signOutGeneration();
        signedOutDuringLoad.current = true;
        setUser(null);
      }
    };
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(AUTH_CHANNEL);
        channel.onmessage = (event: MessageEvent) => {
          if (event.data && event.data.type === 'signout') applyRemoteSignOut();
        };
      }
    } catch {
      channel = null;
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  function handleSignedIn(next: PiUser, accessToken: string, startedAt: number) {
    if (!isCurrentAuthGeneration(startedAt)) return;
    signedOutDuringLoad.current = false;
    setUser(next);
    savePiSession(next, accessToken);
  }

  function handleSignOut() {
    signOutGeneration();
    signedOutDuringLoad.current = true;
    clearPiSession();
    recordSharedSignOut();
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
