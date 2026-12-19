import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ChildProfile, WordProgress } from '../types';
import {
  MS_PER_DAY,
  MS_PER_HOUR,
  computeNextReviewAtMs,
  formatNextReviewLabel,
  getDueReviewWords,
  isWordDueForReview,
} from './spacedRepetition';
import { buildDailyWordList, WORD_BANK } from '../data/wordBank';

const NOW = 1_700_000_000_000;

test('computeNextReviewAtMs schedules wrong answers immediately, retries in 12h, and expands intervals with streak', () => {
  const wrong = computeNextReviewAtMs(NOW, false, 0, false);
  assert.equal(wrong - NOW, 0);

  const retryRight = computeNextReviewAtMs(NOW, true, 1, false);
  assert.equal(retryRight - NOW, 12 * MS_PER_HOUR);

  const firstTryStreak1 = computeNextReviewAtMs(NOW, true, 1, true);
  assert.equal(firstTryStreak1 - NOW, 1 * MS_PER_DAY);

  const streak2 = computeNextReviewAtMs(NOW, true, 2, true);
  assert.equal(streak2 - NOW, 3 * MS_PER_DAY);

  const streak4 = computeNextReviewAtMs(NOW, true, 4, true);
  assert.equal(streak4 - NOW, 14 * MS_PER_DAY);

  const streak5 = computeNextReviewAtMs(NOW, true, 5, true);
  assert.equal(streak5 - NOW, 30 * MS_PER_DAY);
});

test('isWordDueForReview and getDueReviewWords identify due and revision words accurately', () => {
  const dueWord: WordProgress = {
    wordId: 'w1',
    word: 'meadow',
    tier: 'one_bee',
    attempts: 2,
    correctCount: 1,
    streak: 1,
    status: 'practicing',
    updatedAtMs: NOW - MS_PER_DAY,
    nextReviewAtMs: NOW - 1000,
  };
  const futureWord: WordProgress = {
    wordId: 'w2',
    word: 'clover',
    tier: 'one_bee',
    attempts: 2,
    correctCount: 2,
    streak: 2,
    status: 'mastered',
    updatedAtMs: NOW,
    nextReviewAtMs: NOW + 3 * MS_PER_DAY,
  };

  assert.equal(isWordDueForReview(dueWord, NOW), true);
  assert.equal(isWordDueForReview(futureWord, NOW), false);

  const dueList = getDueReviewWords({ w1: dueWord, w2: futureWord }, NOW);
  assert.equal(dueList.length, 1);
  assert.equal(dueList[0].wordId, 'w1');
  assert.equal(formatNextReviewLabel(dueWord, NOW), 'Due today');
  assert.equal(formatNextReviewLabel(futureWord, NOW), 'Next review in 3d');
});

test('buildDailyWordList prioritizes words due for spaced review before unseen words', () => {
  const targetWord = WORD_BANK.find((w) => w.tier === 'one_bee')!;
  const child: ChildProfile = {
    id: 'c1',
    name: 'Zoe',
    age: 9,
    avatarId: 'zinnia',
    activeTier: 'one_bee',
    dailyGoal: 5,
    points: 0,
    spentPoints: 0,
    todayPoints: 0,
    bestCombo: 0,
    streakDays: 0,
    lastPracticeDate: '',
    unlockedBadgeIds: [],
    focusWordIds: [],
    dailyCompletedWordIds: [],
    dailyCompletedDate: '',
    stageStars: {},
    ownedGiftIds: [],
    equippedCostumeId: '',
    equippedGardenIds: [],
    kidPin: '',
  };

  const progressMap: Record<string, WordProgress> = {
    [targetWord.id]: {
      wordId: targetWord.id,
      word: targetWord.word,
      tier: targetWord.tier,
      attempts: 2,
      correctCount: 2,
      streak: 1,
      status: 'mastered',
      updatedAtMs: NOW - 2 * MS_PER_DAY,
      nextReviewAtMs: NOW - 5000,
    },
  };

  const daily = buildDailyWordList(child, progressMap, NOW);
  assert.equal(daily[0].id, targetWord.id);
});
