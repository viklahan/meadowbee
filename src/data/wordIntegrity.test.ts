import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { BeeTier, WordEntry } from '../types';
import { FEATURED_WORDS } from './featuredWords';
import { WORD_BANK, WORD_BANK_BY_TIER, mergeWordSources } from './wordBank';
import { getTierComplexityBands, STAGES_PER_BEE } from './stagesAndGifts';
import { seededShuffle, shuffleRevisionWords, shuffleWords } from '../utils/wordShuffle';
import { formatWordHistory, getExampleSentence } from '../utils/clueSafety';
import { spellingKey } from '../utils/spelling';

test('zero lost words: every curated featured word is present in WORD_BANK with zero generated filler', () => {
  const bankKeys = new Set(WORD_BANK.map((w) => spellingKey(w.word)));
  for (const seed of FEATURED_WORDS) {
    assert.ok(
      bankKeys.has(spellingKey(seed.word)),
      `Missing curated word in WORD_BANK: ${seed.word}`
    );
    assert.ok(seed.definition.trim().length > 0, `Curated word missing definition: ${seed.word}`);
    assert.ok(seed.sentence.trim().length > 0, `Curated word missing sentence: ${seed.word}`);
    assert.ok(seed.wordHistory.trim().length > 0, `Curated word missing wordHistory: ${seed.word}`);
  }
  assert.equal(WORD_BANK.length, FEATURED_WORDS.length);
  assert.equal(
    WORD_BANK.filter((w) => w.contentSource === 'generated').length,
    0,
    'WORD_BANK must never include generated/fabricated entries'
  );
});

test('zero lost words: mergeWordSources preserves 100% of official entries plus all non-overlapping curated entries', () => {
  const tiers: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  const syntheticOfficial: WordEntry[] = Array.from({ length: 450 }, (_, i) => ({
    id: `woc_officialword${i}`,
    word: `officialword${i}`,
    tier: tiers[i % 3],
    listNumber: i + 1,
    partOfSpeech: '',
    syllables: '',
    pronunciation: '',
    origin: '',
    wordHistory: '',
    definition: '',
    sentence: '',
    contentSource: 'official',
  }));
  // Include one deliberate overlap with a curated word ("meadow") to verify overlap merges without loss
  syntheticOfficial.push({
    id: 'woc_meadow',
    word: 'meadow',
    tier: 'one_bee',
    listNumber: 451,
    partOfSpeech: '',
    syllables: '',
    pronunciation: '',
    origin: '',
    wordHistory: '',
    definition: '',
    sentence: '',
    contentSource: 'official',
  });

  const merged = mergeWordSources(WORD_BANK, syntheticOfficial);
  // 451 official + (90 curated - 1 overlap) = 540 exact words
  assert.equal(merged.length, syntheticOfficial.length + WORD_BANK.length - 1);

  const mergedKeys = new Set(merged.map((w) => spellingKey(w.word)));
  for (const o of syntheticOfficial) {
    assert.ok(mergedKeys.has(spellingKey(o.word)), `Lost official word: ${o.word}`);
  }
  for (const c of WORD_BANK) {
    assert.ok(mergedKeys.has(spellingKey(c.word)), `Lost curated word: ${c.word}`);
  }
});

test('zero lost words: complexity stage bands partition 100% of every tier with zero drops or duplicates', () => {
  const tiers: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  for (const tier of tiers) {
    const pool = WORD_BANK_BY_TIER[tier];
    const bands = getTierComplexityBands(tier, pool);
    assert.equal(bands.length, STAGES_PER_BEE);
    const flattened = bands.flat();
    assert.equal(flattened.length, pool.length, `Band partition count mismatch for ${tier}`);
    const ids = new Set(flattened.map((w) => w.id));
    assert.equal(ids.size, pool.length, `Duplicate word across bands in ${tier}`);
    for (const w of pool) {
      assert.ok(ids.has(w.id), `Missing word ${w.word} from stage bands in ${tier}`);
    }
  }
});

test('zero lost words: shuffles are strict permutations that never drop or duplicate words', () => {
  const pool = WORD_BANK_BY_TIER.one_bee;
  const ids = pool.map((w) => w.id).sort();

  const s1 = shuffleWords(pool);
  assert.deepEqual(s1.map((w) => w.id).sort(), ids);

  const s2 = seededShuffle(pool, 'integrity-check-seed');
  assert.deepEqual(s2.map((w) => w.id).sort(), ids);

  const s3 = shuffleRevisionWords(pool, [pool[0].id, pool[5].id]);
  assert.deepEqual(s3.map((w) => w.id).sort(), ids);
});

test('zero fabricated data: blank official entries never synthesize sentences or word histories', () => {
  const blankOfficial: WordEntry = {
    id: 'woc_kutani',
    word: 'Kutani',
    tier: 'three_bee',
    listNumber: 538,
    partOfSpeech: '',
    syllables: '',
    pronunciation: '',
    origin: '',
    wordHistory: '',
    definition: '',
    sentence: '',
    contentSource: 'official',
  };

  const sent = getExampleSentence(blankOfficial);
  assert.equal(sent.hasSentence, false);
  assert.equal(sent.raw, '');
  assert.equal(sent.masked, '');

  const hist = formatWordHistory(blankOfficial, { quizMode: false });
  assert.equal(hist.hasHistory, false);
  assert.equal(hist.text, '');
});

test('unique stage thumbnails: every chapter stage across all 25 stages per Bee uses a distinct existing image', () => {
  const srcPath = path.resolve(process.cwd(), 'src/data/meadowMapArt.ts');
  const content = fs.readFileSync(srcPath, 'utf8');

  // Verify every imported image file exists on disk
  const importMap = new Map<string, string>();
  const importRe = /^import\s+(\w+)\s+from\s+'(\.\.\/assets\/images\/[^']+)';$/gm;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(content)) !== null) {
    const [, varName, relPath] = m;
    importMap.set(varName, relPath);
    const fullPath = path.resolve(process.cwd(), 'src/data', relPath);
    assert.ok(fs.existsSync(fullPath), `Referenced map artwork does not exist on disk: ${relPath}`);
  }
  assert.ok(importMap.size >= 25, `Expected at least 25 unique artwork imports, found ${importMap.size}`);

  // Extract stageThumbnails imagePath variables per tier block
  const tierNames: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  for (let t = 0; t < tierNames.length; t++) {
    const tier = tierNames[t];
    const startIdx = content.indexOf(`  ${tier}: {`);
    const endIdx = t + 1 < tierNames.length ? content.indexOf(`  ${tierNames[t + 1]}: {`) : content.length;
    assert.ok(startIdx !== -1 && endIdx > startIdx, `Could not find tier block ${tier}`);
    const block = content.slice(startIdx, endIdx);

    const stageImages: string[] = [];
    const thumbRe = /stageThumbnails:\s*\[([\s\S]*?)\]/g;
    let chMatch: RegExpExecArray | null;
    let chapterIdx = 0;
    while ((chMatch = thumbRe.exec(block)) !== null) {
      chapterIdx++;
      const chapterImgs = [...chMatch[1].matchAll(/imagePath:\s*(\w+)/g)].map((x) => x[1]);
      assert.equal(chapterImgs.length, 5, `${tier} Chapter ${chapterIdx} must have 5 stage thumbnails`);
      assert.equal(
        new Set(chapterImgs).size,
        5,
        `${tier} Chapter ${chapterIdx} has duplicate stage thumbnails: ${chapterImgs.join(', ')}`
      );
      stageImages.push(...chapterImgs);
    }
    assert.equal(stageImages.length, 25, `${tier} must define 25 stage thumbnails`);
    assert.equal(
      new Set(stageImages).size,
      25,
      `${tier} must have 25 completely unique stage thumbnails across all 5 chapters`
    );
  }
});
