import type { WordEntry, WordProgress } from '../types';

/**
 * High-entropy random float in [0, 1). Uses `crypto.getRandomValues` when available
 * so shuffles never fall into predictable patterns across runs.
 */
export function secureRandom(): number {
  try {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      return buf[0] / 0x100000000;
    }
  } catch {
    // Fallback below
  }
  return Math.random();
}

/**
 * Unbiased Fisher-Yates shuffle.
 * When `avoidSameOrder` is true (default) and `items.length >= 2`, guarantees the
 * returned order differs from the input order so a list never replays identically.
 */
export function shuffleWords<T>(
  items: readonly T[],
  options: {
    avoidSameOrder?: boolean;
    getKey?: (item: T) => string;
    randomFn?: () => number;
  } = {}
): T[] {
  const { avoidSameOrder = true, getKey, randomFn = secureRandom } = options;
  if (items.length <= 1) return [...items];

  const keyOf = (item: T): unknown =>
    getKey
      ? getKey(item)
      : typeof item === 'object' && item !== null && 'id' in item
      ? (item as { id?: unknown }).id
      : item;

  const originalKeys = items.map(keyOf);
  const allIdentical = originalKeys.every((k) => k === originalKeys[0]);

  const runShuffle = (): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(randomFn() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  };

  let out = runShuffle();
  if (avoidSameOrder && !allIdentical) {
    let attempts = 0;
    while (
      attempts < 5 &&
      out.every((item, idx) => keyOf(item) === originalKeys[idx])
    ) {
      out = runShuffle();
      attempts++;
    }
    // Final deterministic break if RNG happened to match every single time (e.g. 2 items)
    if (out.every((item, idx) => keyOf(item) === originalKeys[idx])) {
      const first = out.shift()!;
      out.push(first);
    }
  }

  return out;
}

/** Deterministic FNV-1a 32-bit hash for daily seeded shuffles. */
function hashSeed(seedKey: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

/** Deterministic Mulberry32 PRNG returning floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/**
 * Deterministic Fisher-Yates shuffle keyed by a string (e.g. child + date + tier).
 * Ensures daily unseen words come randomly from across A–Z rather than alphabetically,
 * while staying stable for the current day until refreshed.
 */
export function seededShuffle<T>(items: readonly T[], seedKey: string): T[] {
  if (items.length <= 1) return [...items];
  const rng = mulberry32(hashSeed(seedKey));
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Rolling in-memory session anti-repeat history per poolKey (e.g. "minigame:one_bee",
 * "mock_bee:two_bee", "pattern:all") so back-to-back launches and Play Again clicks
 * serve brand-new words until the entire pool has cycled.
 */
const recentServedByPool = new Map<string, Set<string>>();

export function resetRandomDrawHistory(poolKey?: string): void {
  if (poolKey) {
    recentServedByPool.delete(poolKey);
  } else {
    recentServedByPool.clear();
  }
}

export interface DrawFreshRandomOptions {
  poolKey: string;
  progressMap?: Record<string, WordProgress>;
  excludeIds?: ReadonlySet<string>;
  preferUnmastered?: boolean;
  recordUsage?: boolean;
  randomFn?: () => number;
}

/**
 * Draws `count` randomized words from `pool`, prioritizing:
 * 1. Unseen / unmastered words NOT served yet in this session
 * 2. Mastered words NOT served yet in this session (if unmastered pool runs low)
 * 3. Previously served words only after cycling cleanly through the pool
 * Always returns the final batch in a fresh Fisher-Yates shuffled order.
 */
export function drawFreshRandomWords(
  pool: readonly WordEntry[],
  count: number,
  options: DrawFreshRandomOptions
): WordEntry[] {
  const {
    poolKey,
    progressMap = {},
    excludeIds,
    preferUnmastered = true,
    recordUsage = true,
    randomFn = secureRandom,
  } = options;

  if (!pool.length || count <= 0) return [];

  const eligible = excludeIds ? pool.filter((w) => !excludeIds.has(w.id)) : [...pool];
  if (!eligible.length) return [];

  let served = recentServedByPool.get(poolKey);
  if (!served) {
    served = new Set<string>();
    recentServedByPool.set(poolKey, served);
  }

  // If every eligible word has already been served in this session, reset the cycle
  if (eligible.every((w) => served!.has(w.id))) {
    served.clear();
  }

  const targetCount = Math.min(count, eligible.length);
  const unseenFresh: WordEntry[] = [];
  const practicingFresh: WordEntry[] = [];
  const masteredFresh: WordEntry[] = [];
  const sessionSeen: WordEntry[] = [];

  for (const entry of eligible) {
    const alreadyServed = served.has(entry.id);
    if (alreadyServed) {
      sessionSeen.push(entry);
      continue;
    }
    const prog = progressMap[entry.id];
    if (!preferUnmastered) {
      unseenFresh.push(entry);
    } else if (!prog || prog.attempts === 0) {
      unseenFresh.push(entry);
    } else if (prog.status !== 'mastered') {
      practicingFresh.push(entry);
    } else {
      masteredFresh.push(entry);
    }
  }

  const ordered = [
    ...shuffleWords(unseenFresh, { avoidSameOrder: false, randomFn }),
    ...shuffleWords(practicingFresh, { avoidSameOrder: false, randomFn }),
    ...shuffleWords(masteredFresh, { avoidSameOrder: false, randomFn }),
    ...shuffleWords(sessionSeen, { avoidSameOrder: false, randomFn }),
  ];

  const picked = ordered.slice(0, targetCount);
  if (recordUsage) {
    for (const w of picked) {
      served.add(w.id);
    }
  }

  return shuffleWords(picked, { avoidSameOrder: false, randomFn });
}

/**
 * Shuffles a revision queue while keeping Red (missed) words before Green (right) words,
 * ensuring Round 1, Round 2, and Round 3 never repeat the same predictable word sequence.
 */
export function shuffleRevisionWords(
  words: readonly WordEntry[],
  wrongWordIds: readonly string[]
): WordEntry[] {
  if (words.length <= 1) return [...words];
  const wrongSet = new Set(wrongWordIds);
  const red = words.filter((w) => wrongSet.has(w.id));
  const green = words.filter((w) => !wrongSet.has(w.id));
  return [...shuffleWords(red), ...shuffleWords(green)];
}
