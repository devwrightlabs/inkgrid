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
import { ShelfPage } from './pages/ShelfPage';
import { StatsPage } from './pages/StatsPage';
import {
  AUTH_CHANNEL,
  clearPiSession,
  clearPiSessionIfCurrent,
  isSharedSignOutStorageKey,
  loadPiSession,
  recordSharedSignOut,
  refreshPiSession,
  savePiSession,
  sessionEndedElsewhere,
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
        <Route path="/shelf" element={<ShelfPage />} />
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
  /** Reference of the shared sign-in this tab is showing, or null when signed out. */
  const sessionRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const startedAt = currentAuthGeneration();
    const saved = loadPiSession();
    if (!saved) {
      setUser(null);
      setReady(true);
      return;
    }
    sessionRef.current = saved.ref;
    // Do not show the stored username until the server confirms the token again.
    reverifyPiSession(saved).then((verified) => {
      if (cancelled) return;
      // A sign-out while this check was in flight wins: do not restore the user or the saved session.
      if (!isCurrentAuthGeneration(startedAt) || signedOutDuringLoad.current) {
        clearPiSessionIfCurrent(saved.ref);
        setUser(null);
        setReady(true);
        return;
      }
      if (sessionEndedElsewhere(saved.ref)) {
        // Signed out (or signed in again) in another tab while this reload was being verified.
        // Do not restore the sign-in this reload started with. A newer shared sign-in is picked up on the next load.
        sessionRef.current = null;
        setUser(null);
      } else if (verified) {
        if (refreshPiSession(saved.ref, verified)) {
          sessionRef.current = saved.ref;
          setUser(verified);
        } else {
          sessionRef.current = null;
          setUser(null);
        }
      } else {
        clearPiSessionIfCurrent(saved.ref);
        sessionRef.current = null;
        setUser(null);
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Another tab signed out. Clear this tab's view and ignore any verification still in flight.
  useEffect(() => {
    const applyRemoteSignOut = () => {
      signOutGeneration();
      signedOutDuringLoad.current = true;
      sessionRef.current = null;
      setUser(null);
    };
    const checkShared = () => {
      // The shared sign-in was removed or replaced. Covers a missed broadcast.
      const ref = sessionRef.current;
      if (ref && sessionEndedElsewhere(ref)) applyRemoteSignOut();
    };
    const onStorage = (event: StorageEvent) => {
      if (isSharedSignOutStorageKey(event.key)) checkShared();
    };
    const onVisible = () => {
      // A tab restored from the back/forward cache may have missed the broadcast.
      checkShared();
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
    sessionRef.current = savePiSession(next, accessToken);
    setUser(next);
  }

  function handleSignOut() {
    signOutGeneration();
    signedOutDuringLoad.current = true;
    sessionRef.current = null;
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
