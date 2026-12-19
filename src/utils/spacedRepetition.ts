import type { WordProgress } from '../types';

export const MS_PER_HOUR = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

/**
 * Deterministic spaced-repetition review intervals (in days) for clean first-try streaks:
 *  - streak 1 -> 1 day
 *  - streak 2 -> 3 days
 *  - streak 3 -> 7 days
 *  - streak 4 -> 14 days
 *  - streak 5+ -> 30 days
 */
const INTERVAL_DAYS_BY_STREAK = [1, 3, 7, 14, 30] as const;

/**
 * Computes the next spaced-repetition review timestamp (ms since epoch) after an attempt.
 * - Missed attempt: due immediately (`nowMs`)
 * - Solved on retry (not first try): review again in 12 hours
 * - Solved cleanly on first try: step along the expanding interval curve (1d -> 3d -> 7d -> 14d -> 30d)
 */
export function computeNextReviewAtMs(
  nowMs: number,
  correct: boolean,
  nextStreak: number,
  firstTry: boolean
): number {
  const safeNow = Math.max(0, Math.round(nowMs));
  if (!correct) {
    return safeNow;
  }
  if (!firstTry) {
    return safeNow + 12 * MS_PER_HOUR;
  }
  const idx = Math.min(
    INTERVAL_DAYS_BY_STREAK.length - 1,
    Math.max(0, Math.round(nextStreak) - 1)
  );
  return safeNow + INTERVAL_DAYS_BY_STREAK[idx] * MS_PER_DAY;
}

/**
 * True when a previously attempted word is currently due for spaced review.
 * Falls back gracefully for legacy WordProgress records created before `nextReviewAtMs` existed.
 */
export function isWordDueForReview(
  progress: WordProgress | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!progress || progress.attempts <= 0) return false;
  if (progress.needsRevision || progress.lastOutcome === 'wrong') return true;
  if (typeof progress.nextReviewAtMs === 'number' && progress.nextReviewAtMs > 0) {
    return progress.nextReviewAtMs <= nowMs;
  }
  // Legacy fallback: practicing words are due; mastered words older than 7 days are due for a refresh
  if (progress.status === 'practicing') return true;
  return progress.updatedAtMs > 0 && nowMs - progress.updatedAtMs >= 7 * MS_PER_DAY;
}

/**
 * Returns all words in a child's progress map that are currently due for spaced review,
 * ordered most-urgent first (missed/needsRevision first, then earliest due timestamp).
 */
export function getDueReviewWords(
  progressMap: Record<string, WordProgress>,
  nowMs: number = Date.now()
): WordProgress[] {
  return Object.values(progressMap)
    .filter((p) => isWordDueForReview(p, nowMs))
    .sort((a, b) => {
      const aRed = a.needsRevision || a.lastOutcome === 'wrong' ? 0 : 1;
      const bRed = b.needsRevision || b.lastOutcome === 'wrong' ? 0 : 1;
      if (aRed !== bRed) return aRed - bRed;
      const aDue = a.nextReviewAtMs ?? a.updatedAtMs;
      const bDue = b.nextReviewAtMs ?? b.updatedAtMs;
      return aDue - bDue;
    });
}

/** Human-friendly label for when a word is scheduled next (never fabricates if never attempted). */
export function formatNextReviewLabel(
  progress: WordProgress | undefined,
  nowMs: number = Date.now()
): string {
  if (!progress || progress.attempts <= 0) return 'Not practiced yet';
  if (isWordDueForReview(progress, nowMs)) return 'Due today';
  const nextMs = progress.nextReviewAtMs ?? progress.updatedAtMs + 7 * MS_PER_DAY;
  const diffMs = Math.max(0, nextMs - nowMs);
  const hours = Math.ceil(diffMs / MS_PER_HOUR);
  if (hours <= 24) return 'Review tomorrow';
  const days = Math.ceil(diffMs / MS_PER_DAY);
  return `Next review in ${days}d`;
}
