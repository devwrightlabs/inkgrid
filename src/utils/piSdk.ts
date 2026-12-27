export interface PiInitConfig {
  version: '2.0';
  sandbox?: true;
}

export interface PiUser {
  uid: string;
  username: string;
}

export interface SandboxDetectContext {
  hostname?: string;
  referrer?: string;
  ancestorOrigins?: readonly string[] | ArrayLike<string>;
}

function isSandboxOrigin(raw: string | undefined | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname === 'sandbox.minepi.com';
  } catch {
    return false;
  }
}

export function isPiSandbox(ctx?: SandboxDetectContext): boolean {
  const hostname =
    ctx?.hostname ??
    (typeof window !== 'undefined' && window.location ? window.location.hostname : '');
  if (hostname === 'sandbox.minepi.com') return true;

  const referrer =
    ctx?.referrer ?? (typeof document !== 'undefined' ? document.referrer : '');
  if (isSandboxOrigin(referrer)) return true;

  const ancestors =
    ctx?.ancestorOrigins ??
    (typeof window !== 'undefined' && window.location ? window.location.ancestorOrigins : undefined);
  if (ancestors && typeof ancestors.length === 'number') {
    for (let i = 0; i < ancestors.length; i++) {
      if (isSandboxOrigin(ancestors[i])) return true;
    }
  }
  return false;
}

export function getPiInitConfig(ctx?: SandboxDetectContext): PiInitConfig {
  return isPiSandbox(ctx) ? { version: '2.0', sandbox: true } : { version: '2.0' };
}

let initialized = false;

export function initPiSdk(): boolean {
  if (typeof window === 'undefined') return false;
  const Pi = (window as unknown as { Pi?: { init?: (cfg: PiInitConfig) => void } }).Pi;
  if (!Pi || typeof Pi.init !== 'function') return false;
  if (!initialized) {
    Pi.init(getPiInitConfig());
    initialized = true;
  }
  return true;
}

export async function signInWithPi(): Promise<{ user: PiUser; accessToken: string }> {
  const Pi =
    typeof window !== 'undefined'
      ? (window as unknown as {
          Pi?: {
            authenticate?: (
              scopes: string[],
              onIncompletePaymentFound: (payment: unknown) => void
            ) => Promise<{ user: PiUser; accessToken: string }>;
          };
        }).Pi
      : null;

  if (!Pi || typeof Pi.authenticate !== 'function') {
    throw new Error(
      'Open InkGrid inside Pi Browser or Pi Developer Portal Sandbox to sign in with Pi.'
    );
  }
  initPiSdk();
  const auth = await Promise.race([
    Pi.authenticate(['username'], () => {
      // InkGrid has no payments; nothing to restore.
    }),
    new Promise<never>((_, reject) => {
      window.setTimeout(() => {
        reject(new Error('Pi sign-in did not finish. Open InkGrid inside Pi Browser and try Sign in with Pi again.'));
      }, 12000);
    }),
  ]);
  // Server-side verification: the Pages Worker checks the token with Pi Platform GET /v2/me.
  // Fail closed: only the server-verified user is accepted. If /api/auth/pi is unreachable
  // or missing, verifyPiAccessToken throws instead of trusting the client-side user.
  const verified = await verifyPiAccessToken(auth.accessToken);
  return { user: verified, accessToken: auth.accessToken };
}

/**
 * POST the Pi accessToken to /api/auth/pi for server-side verification.
 * Returns the verified user.
 * Throws when the endpoint is unreachable or missing (network error, 404, 405), when the server
 * rejects the token (401), or when verification fails (502). Sign-in never falls back to the
 * unverified client-side user.
 */
export async function verifyPiAccessToken(accessToken: string): Promise<PiUser> {
  const unavailable = 'Pi sign-in could not be verified right now. Please try Sign in with Pi again in a moment.';
  let res: Response;
  try {
    res = await fetch('/api/auth/pi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ accessToken }),
    });
  } catch {
    throw new Error(unavailable);
  }
  if (res.status === 404 || res.status === 405) throw new Error(unavailable);
  const data = (await res.json().catch(() => null)) as
    | { verified?: boolean; user?: { uid?: string; username?: string } }
    | null;
  if (res.ok && data?.verified && data.user?.uid && data.user?.username) {
    return { uid: data.user.uid, username: data.user.username };
  }
  throw new Error('We could not verify your Pi sign-in. Please try signing in with Pi again.');
}

/**
 * Re-verify a saved Pi sign-in with the server on reload.
 * Fail closed: missing token, network errors, and rejected tokens all return null
 * and the caller must clear the saved session. Never returns the stored username unverified.
 */
export async function reverifyPiSession(
  saved: { user: PiUser; accessToken: string } | null
): Promise<PiUser | null> {
  if (!saved || !saved.accessToken) return null;
  try {
    return await verifyPiAccessToken(saved.accessToken);
  } catch {
    return null;
  }
}
