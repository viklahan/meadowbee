import { APP_BUILD_NUMBER } from '../buildVersion';

export interface LiveVersionManifest {
  buildNumber: number;
  stamp: string;
  builtAt: string;
  shortSha: string;
}

export interface UpgradeGuardRecord {
  targetBuild: number;
  attemptedAtMs: number;
}

export const UPGRADE_GUARD_STORAGE_KEY = 'meadowbee_boot_upgrade_guard_v1';
export const UPGRADE_GUARD_COOLDOWN_MS = 60_000;
export const PREBOOT_FETCH_TIMEOUT_MS = 2_000;

export function getRunningBuildNumber(): number {
  if (typeof __MEADOWBEE_BUILD__ !== 'undefined' && typeof __MEADOWBEE_BUILD__.number === 'number') {
    return __MEADOWBEE_BUILD__.number;
  }
  return APP_BUILD_NUMBER;
}

/** Safely parses a /version.json payload; returns null if malformed. */
export function parseVersionManifest(raw: unknown): LiveVersionManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const buildNumber = Number(obj.buildNumber);
  if (!Number.isInteger(buildNumber) || buildNumber <= 0) return null;
  return {
    buildNumber,
    stamp: typeof obj.stamp === 'string' ? obj.stamp : '',
    builtAt: typeof obj.builtAt === 'string' ? obj.builtAt : '',
    shortSha: typeof obj.shortSha === 'string' ? obj.shortSha : '',
  };
}

/** True strictly when the server build number is newer than the running bundle. */
export function isNewerBuild(runningBuild: number, liveBuild: number): boolean {
  return Number.isInteger(liveBuild) && liveBuild > runningBuild;
}

/**
 * Loop-protection check: returns true only if we have NOT already attempted an upgrade
 * to `targetBuild` within the cooldown window (prevents reload loops during CDN rollout).
 */
export function shouldAttemptUpgrade(
  guard: UpgradeGuardRecord | null,
  targetBuild: number,
  nowMs: number = Date.now(),
  cooldownMs: number = UPGRADE_GUARD_COOLDOWN_MS
): boolean {
  if (!guard) return true;
  if (guard.targetBuild !== targetBuild) return true;
  return nowMs - guard.attemptedAtMs >= cooldownMs;
}

export function readUpgradeGuard(): UpgradeGuardRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(UPGRADE_GUARD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UpgradeGuardRecord>;
    if (typeof parsed.targetBuild !== 'number' || typeof parsed.attemptedAtMs !== 'number') {
      return null;
    }
    return { targetBuild: parsed.targetBuild, attemptedAtMs: parsed.attemptedAtMs };
  } catch {
    return null;
  }
}

export function recordUpgradeAttempt(targetBuild: number, nowMs: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    const record: UpgradeGuardRecord = { targetBuild, attemptedAtMs: nowMs };
    window.sessionStorage.setItem(UPGRADE_GUARD_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore private-browsing storage restrictions
  }
}

export function clearUpgradeGuard(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(UPGRADE_GUARD_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Fetches the live uncached /version.json from the server with a tight timeout so
 * offline launches never stall.
 */
export async function fetchLiveVersionManifest(
  timeoutMs: number = PREBOOT_FETCH_TIMEOUT_MS
): Promise<LiveVersionManifest | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        'Cache-Control': 'no-cache',
      },
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    return parseVersionManifest(json);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Checks whether a newer build is live and allowed by the one-shot loop guard.
 * Returns the live manifest if an upgrade should run immediately, or null otherwise.
 */
export async function checkForPendingUpdate(): Promise<LiveVersionManifest | null> {
  const runningBuild = getRunningBuildNumber();
  const live = await fetchLiveVersionManifest();
  if (!live) return null;
  if (!isNewerBuild(runningBuild, live.buildNumber)) {
    // Running build is already up to date — clear any prior upgrade guard.
    clearUpgradeGuard();
    return null;
  }
  const guard = readUpgradeGuard();
  if (!shouldAttemptUpgrade(guard, live.buildNumber)) {
    return null;
  }
  return live;
}

/**
 * Clears ONLY browser Cache Storage buckets (app assets & cached HTML) and triggers an
 * immediate Service Worker update. Preserves IndexedDB (Firebase Auth + 4,075-word
 * offline dictionary) and localStorage (user preferences) completely untouched.
 */
export async function evictAppCachesAndRefreshSw(): Promise<void> {
  if (typeof window === 'undefined') return;

  // 1. Delete all Cache Storage buckets (stale HTML / old JS / legacy Workbox precaches).
  if ('caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.allSettled(keys.map((key) => window.caches.delete(key)));
    } catch {
      // Continue even if Cache Storage is unavailable
    }
  }

  // 2. Ask the active Service Worker registration to check /sw.js immediately (1.5s cap).
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await Promise.race([
          reg.update().catch(() => undefined),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ]);
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // Continue to reload cleanly
    }
  }
}
