import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyParentWordOverrides,
  getBaseWordById,
  getTierCounts,
  getWordById,
  INCLUDE_GENERATED_WORDS,
  WORD_BANK,
} from './wordBank.ts';
import { FEATURED_WORDS } from './featuredWords.ts';
import { getStageWords, MEADOW_STAGES } from './stagesAndGifts.ts';

test('no placeholder (generated) word content reaches the app', () => {
  assert.equal(INCLUDE_GENERATED_WORDS, false, 'flip back to false before shipping');
  const leaked = WORD_BANK.filter((w) => w.contentSource !== 'curated').map((w) => w.word);
  assert.deepEqual(leaked, []);
});

test("every curated entry keeps its own tier (lexicon de-dupe can't override it)", () => {
  const curatedTier = new Map(FEATURED_WORDS.map((f) => [f.word.toLowerCase(), f.tier]));
  const wrong = WORD_BANK.filter((w) => curatedTier.get(w.word) !== w.tier).map((w) => w.word);
  assert.deepEqual(wrong, []);
  assert.deepEqual(getTierCounts(), { one_bee: 30, two_bee: 30, three_bee: 30 });
});

test('word IDs are stable for progress already saved on devices/Firestore', () => {
  const ids = new Map(WORD_BANK.map((w) => [w.word, w.id]));
  assert.equal(ids.get('clover'), 'w_0001_clover');
  assert.equal(ids.get('meadow'), 'w_0002_meadow');
});

test('every stage gets its full word count with no duplicates inside a stage', () => {
  for (const stage of MEADOW_STAGES) {
    const words = getStageWords(stage);
    assert.equal(words.length, stage.wordCount, `stage ${stage.number}`);
    assert.equal(new Set(words.map((w) => w.id)).size, words.length, `stage ${stage.number} dupes`);
  }
});

test('applyParentWordOverrides overlays parent edits live and resets cleanly to original entry', () => {
  const original = getWordById('w_0001_clover');
  assert.ok(original, 'expected clover in curated bank');
  const originalSentence = original.sentence;
  const originalHistory = original.wordHistory;

  try {
    applyParentWordOverrides({
      w_0001_clover: {
        wordId: 'w_0001_clover',
        word: 'clover',
        sentence: 'Bees love buzzing around the sweet clover in our backyard.',
        wordHistory: 'From Old English clafre, meaning trefoil herb.',
        updatedAtMs: Date.now(),
      },
    });

    const edited = getWordById('w_0001_clover');
    assert.equal(edited?.parentEdited, true);
    assert.equal(edited?.sentence, 'Bees love buzzing around the sweet clover in our backyard.');
    assert.equal(edited?.wordHistory, 'From Old English clafre, meaning trefoil herb.');
    // Unchanged fields remain intact from base entry
    assert.equal(edited?.definition, original.definition);
    assert.equal(getBaseWordById('w_0001_clover')?.sentence, originalSentence);

    // Clearing overrides restores exact original entry
    applyParentWordOverrides({});
    const restored = getWordById('w_0001_clover');
    assert.equal(restored?.parentEdited, undefined);
    assert.equal(restored?.sentence, originalSentence);
    assert.equal(restored?.wordHistory, originalHistory);
  } finally {
    applyParentWordOverrides({});
  }
});
