/**
 * Sign-in generation. Every verification captures the generation when it starts.
 * Signing out bumps the generation, so a verification that finishes afterwards
 * is stale and must not restore the user or rewrite the saved session.
 */
let generation = 0;

export function currentAuthGeneration(): number {
  return generation;
}

export function signOutGeneration(): number {
  generation += 1;
  return generation;
}

export function isCurrentAuthGeneration(started: number): boolean {
  return started === generation;
}

/** Test helper: reset the counter between tests. */
export function resetAuthGeneration() {
  generation = 0;
}
