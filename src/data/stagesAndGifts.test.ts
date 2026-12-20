import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BeeTier, ChildProfile, WordEntry, WordProgress } from '../types.ts';
import {
  CHAPTERS_PER_BEE,
  computeWordComplexityScore,
  getChaptersForTier,
  getNextStageInTier,
  getStageBandStats,
  getStagesForTier,
  getStageWords,
  getTierComplexityBands,
  getTierCoverageStats,
  isStageUnlocked,
  MEADOW_STAGES,
  resetStageSessionHistory,
  STAGES_PER_BEE,
  STAGES_PER_CHAPTER,
} from './stagesAndGifts.ts';
import { BADGE_DEFINITIONS } from './badgesAndRanks.ts';

function makeWord(word: string, tier: BeeTier, idx: number, syllables = ''): WordEntry {
  return {
    id: `test_${tier}_${idx}_${word}`,
    word,
    tier,
    listNumber: idx + 1,
    partOfSpeech: 'noun',
    syllables,
    pronunciation: '',
    origin: '',
    wordHistory: '',
    definition: `definition of ${word}`,
    sentence: '',
    contentSource: 'official',
  };
}

function makeSeededRandom(seedStart = 42): () => number {
  let seed = seedStart >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

test('Meadow Map defines exactly 3 Bees x 5 Chapters x 5 Stages (75 stages) with scaling lengths 5..10', () => {
  assert.equal(CHAPTERS_PER_BEE, 5);
  assert.equal(STAGES_PER_CHAPTER, 5);
  assert.equal(STAGES_PER_BEE, 25);
  assert.equal(MEADOW_STAGES.length, 75);

  const tiers: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  for (const tier of tiers) {
    const chapters = getChaptersForTier(tier);
    const stages = getStagesForTier(tier);
    assert.equal(chapters.length, 5);
    assert.equal(stages.length, 25);

    // Every stage belongs strictly to that Bee and progresses band 0..24
    stages.forEach((s, idx) => {
      assert.equal(s.tier, tier);
      assert.equal(s.number, idx + 1);
      assert.equal(s.complexityBand, idx);
      assert.equal(s.isBoss, s.stageInChapter === 5);
    });

    // Length scales from 5 (Ch 1 Stage 1) to 10 (Ch 5 Stage 5 Grand Boss)
    assert.equal(stages[0].wordCount, 5);
    assert.equal(stages[4].wordCount, 6);
    assert.equal(stages[5].wordCount, 6);
    assert.equal(stages[23].wordCount, 9);
    assert.equal(stages[24].wordCount, 10);
    assert.ok(stages[24].bossGiftId, `${tier} Grand Boss must grant a gift`);
  }
});

test('Stage unlocking is independent per Bee and sequential one stage at a time', () => {
  const oneBeeStages = getStagesForTier('one_bee');
  const twoBeeStages = getStagesForTier('two_bee');
  const threeBeeStages = getStagesForTier('three_bee');

  // Stage 1 of every Bee starts unlocked even with 0 stars
  assert.equal(isStageUnlocked(oneBeeStages[0], {}), true);
  assert.equal(isStageUnlocked(twoBeeStages[0], {}), true);
  assert.equal(isStageUnlocked(threeBeeStages[0], {}), true);

  // Stage 2 is locked until Stage 1 of the SAME Bee has >= 1 star
  assert.equal(isStageUnlocked(twoBeeStages[1], {}), false);
  assert.equal(isStageUnlocked(twoBeeStages[1], { [oneBeeStages[0].id]: 3 }), false);
  assert.equal(isStageUnlocked(twoBeeStages[1], { [twoBeeStages[0].id]: 1 }), true);

  // Next stage stays strictly within the same Bee
  assert.equal(getNextStageInTier(oneBeeStages[0])?.id, oneBeeStages[1].id);
  assert.equal(getNextStageInTier(oneBeeStages[24]), undefined);
});

test('25 complexity bands partition the entire Bee pool in monotonically increasing complexity', () => {
  const sampleWords = [
    'cat', 'sun', 'hat', 'dog', 'pen', 'cup', 'red', 'big', 'top', 'run',
    'frog', 'lamp', 'nest', 'pond', 'bark', 'fern', 'twig', 'moss', 'leaf', 'stem',
    'apple', 'river', 'cloud', 'plant', 'cabin', 'daisy', 'honey', 'robin', 'maple', 'acorn',
    'meadow', 'clover', 'garden', 'butter', 'rabbit', 'basket', 'pepper', 'mitten', 'ladder', 'button',
    'blossom', 'orchard', 'lantern', 'cricket', 'harvest', 'pumpkin', 'cinnamon', 'squirrel', 'festival', 'umbrella',
    'balloon', 'whistle', 'feather', 'kitchen', 'compass', 'journey', 'dolphin', 'penguin', 'tractor', 'whisper',
    'mountain', 'elephant', 'calendar', 'sandwich', 'treasure', 'butterfly', 'blueberry', 'sunflower', 'adventure', 'wonderful',
    'knight', 'wrench', 'autumn', 'castle', 'island', 'rhythm', 'chorus', 'sphere', 'bouquet', 'ceiling',
    'musician', 'delicious', 'brilliance', 'orchestra', 'silhouette', 'kaleidoscope', 'accommodate', 'neighborhood', 'pneumonia', 'chrysanthemum',
    'bureaucracy', 'conscientious', 'entrepreneur', 'idiosyncrasy', 'onomatopoeia', 'acquiescence', 'surveillance', 'miscellaneous', 'reconnaissance', 'sesquipedalian',
  ];
  const pool = sampleWords.map((w, i) => makeWord(w, 'two_bee', i));
  const bands = getTierComplexityBands('two_bee', pool);

  assert.equal(bands.length, 25);
  // Every word appears in exactly one band
  const flatIds = bands.flat().map((w) => w.id);
  assert.equal(flatIds.length, pool.length);
  assert.equal(new Set(flatIds).size, pool.length);

  // Average complexity of each band never decreases across bands 0..24
  const avgScores = bands.map(
    (b) => b.reduce((sum, w) => sum + computeWordComplexityScore(w), 0) / b.length
  );
  for (let i = 1; i < avgScores.length; i++) {
    assert.ok(
      avgScores[i] >= avgScores[i - 1],
      `Expected band ${i} (${avgScores[i]}) >= band ${i - 1} (${avgScores[i - 1]})`
    );
  }
  assert.ok(avgScores[24] > avgScores[0] + 15, 'Ch 5 Stage 5 should be meaningfully harder than Ch 1 Stage 1');
});

test('getStageWords prioritizes unseen words, avoids duplicates, and covers an entire large band across runs', () => {
  resetStageSessionHistory();

  // Build a realistic 500-word One Bee pool (20 words per complexity band)
  const pool: WordEntry[] = [];
  for (let i = 0; i < 500; i++) {
    const pad = 'a'.repeat(3 + Math.floor(i / 40));
    pool.push(makeWord(`word${pad}${i}`, 'one_bee', i));
  }

  const stage = getStagesForTier('one_bee')[0]; // Ch 1 Stage 1: 5 words, Band 0 (20 words)
  const bands = getTierComplexityBands('one_bee', pool);
  const band0Ids = new Set(bands[0].map((w) => w.id));
  assert.equal(band0Ids.size, 20);

  const progressMap: Record<string, WordProgress> = {};
  const rng = makeSeededRandom(12345);
  const seenAcross4Runs = new Set<string>();

  // 4 consecutive runs of 5 words should visit ALL 20 words in Band 0 with zero repeats!
  for (let run = 0; run < 4; run++) {
    const picked = getStageWords(stage, {
      progressMap,
      poolOverride: pool,
      randomFn: rng,
    });
    assert.equal(picked.length, 5);
    assert.equal(new Set(picked.map((w) => w.id)).size, 5, 'no duplicates within a run');
    for (const w of picked) {
      assert.ok(band0Ids.has(w.id), `expected word from band 0, got ${w.id}`);
      assert.ok(!seenAcross4Runs.has(w.id), `word ${w.id} repeated before unseen words were exhausted`);
      seenAcross4Runs.add(w.id);
      progressMap[w.id] = {
        wordId: w.id,
        word: w.word,
        tier: 'one_bee',
        attempts: 1,
        correctCount: 1,
        streak: 1,
        status: 'practicing',
        updatedAtMs: Date.now(),
      };
    }
  }

  assert.equal(seenAcross4Runs.size, 20, 'all 20 words in the band were covered without omission');

  // Band stats reflect 100% explored
  const stats = getStageBandStats(stage, progressMap, pool);
  assert.equal(stats.totalInBand, 20);
  assert.equal(stats.unseenCount, 0);
  assert.equal(stats.practicedCount, 20);

  // Coverage helper reports honest percentage
  const tierCoverage = getTierCoverageStats('one_bee', progressMap, pool);
  assert.equal(tierCoverage.practicedWords, 20);
  assert.equal(tierCoverage.totalWords, 500);
  assert.equal(tierCoverage.coveragePct, 4);

  // Run 5 still works smoothly even when 0 unseen remain
  const run5 = getStageWords(stage, {
    progressMap,
    poolOverride: pool,
    randomFn: rng,
  });
  assert.equal(run5.length, 5);
  assert.equal(new Set(run5.map((w) => w.id)).size, 5);
});

test('Boss badges support both new Chapter 5 Stage 5 Grand Boss IDs and legacy stage_4/8/12 IDs', () => {
  const makeChild = (stageStars: Record<string, number>): ChildProfile => ({
    id: 'c1',
    name: 'Milo',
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
    stageStars,
    ownedGiftIds: [],
    equippedCostumeId: '',
    equippedGardenIds: [],
    kidPin: '',
  });

  const b1 = BADGE_DEFINITIONS.find((b) => b.id === 'boss_clover_valley')!;
  const b2 = BADGE_DEFINITIONS.find((b) => b.id === 'boss_honeybrook')!;
  const b3 = BADGE_DEFINITIONS.find((b) => b.id === 'boss_sunbeam_summit')!;

  // New IDs unlock
  assert.equal(b1.getCurrentValue({ child: makeChild({ one_bee_c5_s5: 2 }), progressMap: {}, sessions: [] }), 1);
  assert.equal(b2.getCurrentValue({ child: makeChild({ two_bee_c5_s5: 1 }), progressMap: {}, sessions: [] }), 1);
  assert.equal(b3.getCurrentValue({ child: makeChild({ three_bee_c5_s5: 3 }), progressMap: {}, sessions: [] }), 1);

  // Legacy IDs stay unlocked
  assert.equal(b1.getCurrentValue({ child: makeChild({ stage_4: 1 }), progressMap: {}, sessions: [] }), 1);
  assert.equal(b2.getCurrentValue({ child: makeChild({ stage_8: 1 }), progressMap: {}, sessions: [] }), 1);
  assert.equal(b3.getCurrentValue({ child: makeChild({ stage_12: 1 }), progressMap: {}, sessions: [] }), 1);

  // Uncleared stays 0
  assert.equal(b1.getCurrentValue({ child: makeChild({ one_bee_c1_s1: 3 }), progressMap: {}, sessions: [] }), 0);
});
