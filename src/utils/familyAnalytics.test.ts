import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ChildProfile, PracticeSession, WordEntry, WordProgress } from '../types';
import {
  CHILD_SERIES_COLORS,
  computeChildAnalytics,
  computeChildStageStats,
  computeFamilyTogetherAnalytics,
  getChildSeriesColor,
  TOTAL_MEADOW_STAGES,
  type DaySlot,
} from './familyAnalytics';

const DAYS: DaySlot[] = [
  { key: '2026-04-01', label: 'Wed' },
  { key: '2026-04-02', label: 'Thu' },
  { key: '2026-04-03', label: 'Fri' },
  { key: '2026-04-04', label: 'Sat' },
  { key: '2026-04-05', label: 'Sun' },
  { key: '2026-04-06', label: 'Mon' },
  { key: '2026-04-07', label: 'Tue' },
];

function makeChild(overrides: Partial<ChildProfile> & { id: string; name: string }): ChildProfile {
  return {
    age: 8,
    avatarId: 'bee',
    activeTier: 'one_bee',
    dailyGoal: 10,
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
    ...overrides,
  };
}

function makeWord(id: string, word: string, tier: WordEntry['tier'] = 'one_bee'): WordEntry {
  return {
    id,
    word,
    tier,
    listNumber: 1,
    partOfSpeech: 'noun',
    syllables: word,
    pronunciation: word,
    origin: 'English',
    wordHistory: '',
    definition: `Definition of ${word}`,
    sentence: `Example with ${word}.`,
    contentSource: 'curated',
  };
}

function makeProgress(
  overrides: Partial<WordProgress> & { wordId: string; word: string }
): WordProgress {
  return {
    tier: 'one_bee',
    attempts: 1,
    correctCount: 1,
    streak: 1,
    status: 'practicing',
    updatedAtMs: 1_700_000_000_000,
    ...overrides,
  };
}

function makeSession(
  overrides: Partial<PracticeSession> & { id: string; dateKey: string }
): PracticeSession {
  return {
    mode: 'voice_bee',
    wordsPracticed: 5,
    correctCount: 4,
    pointsEarned: 40,
    durationSec: 180,
    createdAtMs: 1_700_000_000_000,
    ...overrides,
  };
}

const SAMPLE_WORDS: WordEntry[] = [
  makeWord('w-knight', 'knight', 'one_bee'), // silent_letters
  makeWord('w-gnome', 'gnome', 'two_bee'), // silent_letters
  makeWord('w-balloon', 'balloon', 'one_bee'), // double_letters
  makeWord('w-meadow', 'meadow', 'one_bee'), // vowel_teams
  makeWord('w-nation', 'nation', 'two_bee'), // tion_sion
  makeWord('w-rhythm', 'rhythm', 'three_bee'), // greek_ph_ch_y
];

describe('familyAnalytics multi-child & Together Mode engine', () => {
  it('keeps accuracy null (never fabricated) when a child has zero attempts', () => {
    const child = makeChild({ id: 'c1', name: 'Clover', points: 0 });
    const snap = computeChildAnalytics(child, {}, [], SAMPLE_WORDS, DAYS, 0, '2026-04-07');

    assert.equal(snap.accuracyPct, null);
    assert.equal(snap.masteredTotal, 0);
    assert.equal(snap.totalAttempts, 0);
    assert.equal(snap.stageStats.stagesCleared, 0);
    assert.equal(snap.stageStats.totalStages, TOTAL_MEADOW_STAGES);
    assert.equal(snap.stageStats.totalStars, 0);
    assert.equal(snap.weeklyPoints, 0);
    assert.equal(snap.weeklyMinutes, 0);
    assert.equal(snap.trickyWords.length, 0);
  });

  it('computes stage stats across all 75 valid Meadow Map stages and ignores invalid keys', () => {
    const stats = computeChildStageStats({
      one_bee_c1_s1: 3,
      one_bee_c1_s2: 2,
      two_bee_c2_s4: 5, // clamped to 3
      three_bee_c5_s5: 1,
      bogus_stage_id: 3, // ignored
    });

    assert.equal(stats.totalStages, 75);
    assert.equal(stats.maxStars, 225);
    assert.equal(stats.stagesCleared, 4);
    assert.equal(stats.totalStars, 9);
    assert.equal(stats.byTier.one_bee.cleared, 2);
    assert.equal(stats.byTier.one_bee.stars, 5);
    assert.equal(stats.byTier.two_bee.cleared, 1);
    assert.equal(stats.byTier.two_bee.stars, 3);
    assert.equal(stats.byTier.three_bee.cleared, 1);
    assert.equal(stats.byTier.three_bee.stars, 1);
  });

  it('assigns deterministic colors wrapping cleanly around CHILD_SERIES_COLORS', () => {
    assert.equal(getChildSeriesColor(0).id, CHILD_SERIES_COLORS[0].id);
    assert.equal(
      getChildSeriesColor(CHILD_SERIES_COLORS.length).id,
      CHILD_SERIES_COLORS[0].id
    );
  });

  it('aggregates combined KPIs, weighted accuracy, and dual unique vs. cumulative mastery', () => {
    const clover = makeChild({
      id: 'c1',
      name: 'Clover',
      points: 420,
      streakDays: 6,
      dailyGoal: 10,
      dailyCompletedDate: '2026-04-07',
      dailyCompletedWordIds: ['w-knight', 'w-balloon', 'w-meadow'],
      unlockedBadgeIds: ['b1', 'b2'],
      focusWordIds: ['w-knight'],
      stageStars: { one_bee_c1_s1: 3, one_bee_c1_s2: 2 },
    });

    const pippin = makeChild({
      id: 'c2',
      name: 'Pippin',
      points: 180,
      streakDays: 2,
      dailyGoal: 5,
      dailyCompletedDate: '2026-04-07',
      dailyCompletedWordIds: ['w-knight', 'w-gnome'],
      unlockedBadgeIds: ['b1'],
      focusWordIds: [],
      stageStars: { one_bee_c1_s1: 2, two_bee_c1_s1: 3 },
    });

    // Clover: 10 attempts, 9 correct (90%) — mastered balloon + meadow
    const cloverProgress: Record<string, WordProgress> = {
      'w-balloon': makeProgress({
        wordId: 'w-balloon',
        word: 'balloon',
        tier: 'one_bee',
        attempts: 5,
        correctCount: 5,
        status: 'mastered',
      }),
      'w-meadow': makeProgress({
        wordId: 'w-meadow',
        word: 'meadow',
        tier: 'one_bee',
        attempts: 3,
        correctCount: 3,
        status: 'mastered',
      }),
      'w-knight': makeProgress({
        wordId: 'w-knight',
        word: 'knight',
        tier: 'one_bee',
        attempts: 2,
        correctCount: 1,
        status: 'practicing',
      }),
    };

    // Pippin: 20 attempts, 10 correct (50%) — also mastered balloon (overlap!), plus tricky knight & gnome
    const pippinProgress: Record<string, WordProgress> = {
      'w-balloon': makeProgress({
        wordId: 'w-balloon',
        word: 'balloon',
        tier: 'one_bee',
        attempts: 4,
        correctCount: 4,
        status: 'mastered',
      }),
      'w-knight': makeProgress({
        wordId: 'w-knight',
        word: 'knight',
        tier: 'one_bee',
        attempts: 6,
        correctCount: 2,
        status: 'practicing',
      }),
      'w-gnome': makeProgress({
        wordId: 'w-gnome',
        word: 'gnome',
        tier: 'two_bee',
        attempts: 10,
        correctCount: 4,
        status: 'practicing',
      }),
    };

    const sessionsByChild: Record<string, PracticeSession[]> = {
      c1: [
        makeSession({
          id: 's1',
          dateKey: '2026-04-06',
          pointsEarned: 80,
          wordsPracticed: 8,
          durationSec: 240,
        }),
        makeSession({
          id: 's2',
          dateKey: '2026-04-07',
          pointsEarned: 60,
          wordsPracticed: 6,
          durationSec: 180,
        }),
        // Outside 7-day window — must not count in weekly totals
        makeSession({
          id: 's-old',
          dateKey: '2026-03-01',
          pointsEarned: 999,
          wordsPracticed: 50,
          durationSec: 999,
        }),
      ],
      c2: [
        makeSession({
          id: 's3',
          dateKey: '2026-04-07',
          pointsEarned: 45,
          wordsPracticed: 5,
          durationSec: 120,
        }),
      ],
    };

    const together = computeFamilyTogetherAnalytics(
      [clover, pippin],
      { c1: cloverProgress, c2: pippinProgress },
      sessionsByChild,
      SAMPLE_WORDS,
      DAYS,
      '2026-04-07'
    );

    // Combined totals
    assert.equal(together.totals.points, 600);
    assert.equal(together.totals.masteredTotal, 3); // 2 + 1 cumulative
    assert.equal(together.totals.uniqueMasteredTotal, 2); // balloon + meadow
    assert.equal(together.totals.totalAttempts, 30);
    assert.equal(together.totals.totalCorrect, 19);
    // Weighted accuracy = round(19 / 30 * 100) = 63 (not unweighted avg of 90% and 50% = 70%)
    assert.equal(together.totals.accuracyPct, 63);
    assert.equal(together.totals.longestStreak, 6);
    assert.equal(together.totals.activeStreaksCount, 2);
    assert.equal(together.totals.totalBadges, 3);
    assert.equal(together.totals.combinedDailyGoal, 15);
    assert.equal(together.totals.todayWordsCompleted, 5);

    // Weekly stacked chart (2026-04-07 has Clover 60 + Pippin 45 = 105)
    assert.equal(together.weeklyStacked.length, 7);
    const tue = together.weeklyStacked[6];
    assert.equal(tue.key, '2026-04-07');
    assert.equal(tue.totalPoints, 105);
    assert.equal(tue.totalWords, 11);
    assert.equal(tue.segments[0].childId, 'c1');
    assert.equal(tue.segments[0].points, 60);
    assert.equal(tue.segments[1].childId, 'c2');
    assert.equal(tue.segments[1].points, 45);
    assert.equal(together.totals.weeklyPoints, 185);
    assert.equal(together.totals.weeklyMinutes, 9); // (240 + 180 + 120) / 60

    // Stage progress: Clover cleared 1_s1 & 1_s2 (5 stars), Pippin cleared 1_s1 & 2_s1 (5 stars)
    assert.equal(together.totals.totalStagesCleared, 4);
    assert.equal(together.totals.uniqueStagesCleared, 3);
    assert.equal(together.totals.totalStarsEarned, 10);
    assert.equal(together.tierStagesUnique.one_bee, 2);
    assert.equal(together.tierStagesCumulative.one_bee, 3);
    assert.equal(together.tierStagesUnique.two_bee, 1);

    // Merged tricky words: "knight" is shared by BOTH kids so it ranks #1 ahead of "gnome"
    assert.equal(together.trickyWords.length, 2);
    assert.equal(together.trickyWords[0].word, 'knight');
    assert.equal(together.trickyWords[0].byChild.length, 2);
    assert.equal(together.trickyWords[0].combinedAccuracyPct, 38); // (1+2)/(2+6) = 3/8 = 37.5 -> 38
    assert.equal(together.trickyWords[0].byChild[0].isPinned, true);
    assert.equal(together.trickyWords[0].byChild[1].isPinned, false);
    assert.equal(together.trickyWords[1].word, 'gnome');
    assert.equal(together.trickyWords[1].byChild.length, 1);

    // Combined spelling pattern insights across kids
    const silent = together.patternInsights.find((p) => p.family.id === 'silent_letters');
    assert.ok(silent, 'silent_letters insight should exist');
    // knight (2/1 + 6/2) + gnome (10/4) => 18 attempts, 7 correct => 39%
    assert.equal(silent.totalAttempts, 18);
    assert.equal(silent.totalCorrect, 7);
    assert.equal(silent.accuracyPct, 39);
    assert.equal(silent.status, 'needs_focus');
    assert.equal(silent.byChild.length, 2);
    assert.equal(silent.byChild[0].accuracyPct, 50); // Clover: 1/2
    assert.equal(silent.byChild[1].accuracyPct, 38); // Pippin: 6/16 = 37.5 -> 38

    const classical = together.patternInsights.find((p) => p.family.id === 'classical_clusters');
    assert.ok(classical);
    assert.equal(classical.accuracyPct, null);
    assert.equal(classical.status, 'unpracticed');
  });

  it('handles an empty family cleanly without NaN or fabricated metrics', () => {
    const together = computeFamilyTogetherAnalytics([], {}, {}, SAMPLE_WORDS, DAYS, '2026-04-07');
    assert.equal(together.perChild.length, 0);
    assert.equal(together.totals.points, 0);
    assert.equal(together.totals.accuracyPct, null);
    assert.equal(together.totals.uniqueStagesCleared, 0);
    assert.equal(together.trickyWords.length, 0);
    assert.equal(together.weeklyStacked.length, 7);
    assert.ok(together.patternInsights.every((p) => p.accuracyPct === null));
  });

  it('keeps ParentHubView child inspection independent from Kid Mode selectChild()', () => {
    const parentHubSrc = readFileSync(
      resolve(process.cwd(), 'src/components/ParentHubView.tsx'),
      'utf8'
    );
    assert.doesNotMatch(
      parentHubSrc,
      /\bselectChild\s*\(/,
      'ParentHubView must not call selectChild() so browsing kids or Together Mode never mutates Kid Mode'
    );
    assert.match(
      parentHubSrc,
      /ParentTogetherOverview/,
      'ParentHubView must render ParentTogetherOverview in Together Mode'
    );
  });
});
