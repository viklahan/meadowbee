import type { BeeTier, ChildProfile, WordEntry, WordProgress } from '../types';
import { FEATURED_WORDS, type CuratedWordSeed } from './featuredWords';
import { buildRawTierLists } from './lexiconRaw';
import { enrichWordEntry } from './wordEnricher';

const featuredMap = new Map<string, CuratedWordSeed>();
const featuredOne: string[] = [];
const featuredTwo: string[] = [];
const featuredThree: string[] = [];

for (const item of FEATURED_WORDS) {
  const key = item.word.toLowerCase();
  featuredMap.set(key, item);
  if (item.tier === 'one_bee') featuredOne.push(key);
  else if (item.tier === 'two_bee') featuredTwo.push(key);
  else featuredThree.push(key);
}

const rawTiers = buildRawTierLists(featuredOne, featuredTwo, featuredThree);

const allWords: WordEntry[] = [];
const byId = new Map<string, WordEntry>();
const byTier: Record<BeeTier, WordEntry[]> = {
  one_bee: [],
  two_bee: [],
  three_bee: [],
};

let globalIndex = 0;

function pushTier(words: string[], tier: BeeTier) {
  for (const w of words) {
    const curated = featuredMap.get(w);
    const entry = enrichWordEntry(w, tier, globalIndex++, curated);
    allWords.push(entry);
    byId.set(entry.id, entry);
    byTier[tier].push(entry);
  }
}

pushTier(rawTiers.oneBee, 'one_bee');
pushTier(rawTiers.twoBee, 'two_bee');
pushTier(rawTiers.threeBee, 'three_bee');

export const WORD_BANK: WordEntry[] = allWords;
export const WORD_BANK_BY_TIER: Record<BeeTier, WordEntry[]> = byTier;

export const TOTAL_WORD_COUNT = WORD_BANK.length;

export function getWordById(id: string): WordEntry | undefined {
  return byId.get(id);
}

export function getTierCounts(): Record<BeeTier, number> {
  return {
    one_bee: byTier.one_bee.length,
    two_bee: byTier.two_bee.length,
    three_bee: byTier.three_bee.length,
  };
}

/**
 * Deterministically builds a child's personalized Daily Word List:
 * 1. Parent-assigned focus words (highest priority)
 * 2. Spaced-repetition words currently in 'practicing' status
 * 3. Unseen words from the child's active Bee tier (starting from School Study List)
 */
export function buildDailyWordList(
  child: ChildProfile,
  progressMap: Record<string, WordProgress>
): WordEntry[] {
  const goal = child.dailyGoal;
  const chosen: WordEntry[] = [];
  const chosenIds = new Set<string>();

  const pushIfNew = (entry: WordEntry | undefined) => {
    if (!entry || chosenIds.has(entry.id) || chosen.length >= goal) return;
    chosenIds.add(entry.id);
    chosen.push(entry);
  };

  // 1. Parent-assigned focus words
  for (const wordId of child.focusWordIds) {
    pushIfNew(byId.get(wordId));
  }

  // 2. Words needing review ('practicing' in active tier first, then any tier)
  const practicingWords = Object.values(progressMap)
    .filter((p) => p.status === 'practicing')
    .sort((a, b) => {
      const aTierMatch = a.tier === child.activeTier ? 0 : 1;
      const bTierMatch = b.tier === child.activeTier ? 0 : 1;
      if (aTierMatch !== bTierMatch) return aTierMatch - bTierMatch;
      return a.correctCount / Math.max(1, a.attempts) - b.correctCount / Math.max(1, b.attempts);
    });

  for (const p of practicingWords) {
    if (chosen.length >= Math.min(goal, Math.ceil(goal * 0.5) + child.focusWordIds.length)) break;
    pushIfNew(byId.get(p.wordId));
  }

  // 3. Fresh unseen words from the child's active Bee tier
  const tierWords = byTier[child.activeTier];
  for (const entry of tierWords) {
    if (chosen.length >= goal) break;
    const prog = progressMap[entry.id];
    if (!prog || prog.status !== 'mastered') {
      pushIfNew(entry);
    }
  }

  // 4. Fallback if child mastered everything in tier
  for (const entry of tierWords) {
    if (chosen.length >= goal) break;
    pushIfNew(entry);
  }

  return chosen;
}
