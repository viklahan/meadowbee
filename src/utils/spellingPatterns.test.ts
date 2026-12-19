import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { WordEntry, WordProgress } from '../types';
import {
  analyzeChildPatternInsights,
  buildPatternChallenge,
  classifyWordPatterns,
} from './spellingPatterns';
import { resolveCustomWordEntry } from './memoryTricks';

function makeWord(word: string, extra: Partial<WordEntry> = {}): WordEntry {
  return {
    id: `test_${word}`,
    word,
    tier: 'two_bee',
    listNumber: 1,
    partOfSpeech: 'noun',
    syllables: '',
    pronunciation: '',
    origin: '',
    wordHistory: '',
    definition: 'A test entry.',
    sentence: '',
    contentSource: 'curated',
    ...extra,
  };
}

test('classifyWordPatterns detects double consonants, silent letters, vowel teams, endings, soft C/G, classical clusters, and multi-syllable words', () => {
  assert.ok(classifyWordPatterns(makeWord('balloon')).includes('double_consonants'));
  assert.ok(classifyWordPatterns(makeWord('knight')).includes('silent_letters'));
  assert.ok(classifyWordPatterns(makeWord('ceiling')).includes('vowel_teams'));
  assert.ok(classifyWordPatterns(makeWord('musician')).includes('tricky_endings'));
  assert.ok(classifyWordPatterns(makeWord('giraffe')).includes('soft_cg'));
  assert.ok(classifyWordPatterns(makeWord('elephant')).includes('classical_clusters'));
  assert.ok(classifyWordPatterns(makeWord('caterpillar')).includes('multi_syllable'));
});

test('analyzeChildPatternInsights returns strictly null accuracy when 0 attempts and computes real accuracy when practiced', () => {
  const bank = [makeWord('balloon'), makeWord('knight'), makeWord('ceiling')];

  const emptyInsights = analyzeChildPatternInsights({}, bank);
  assert.equal(emptyInsights.length, 7);
  for (const row of emptyInsights) {
    assert.equal(row.accuracyPct, null);
    assert.equal(row.status, 'unpracticed');
  }

  const progress: Record<string, WordProgress> = {
    test_balloon: {
      wordId: 'test_balloon',
      word: 'balloon',
      tier: 'two_bee',
      attempts: 4,
      correctCount: 1,
      streak: 0,
      status: 'practicing',
      needsRevision: true,
      updatedAtMs: 1_700_000_000_000,
    },
  };

  const insights = analyzeChildPatternInsights(progress, bank);
  const doubles = insights.find((i) => i.family.id === 'double_consonants');
  assert.ok(doubles);
  assert.equal(doubles.accuracyPct, 25);
  assert.equal(doubles.status, 'needs_focus');
  assert.equal(doubles.trickyWords[0].word, 'balloon');
});

test('buildPatternChallenge produces an exact reconstructable word slice and unique options containing target', () => {
  const entry = makeWord('musician');
  const ch = buildPatternChallenge(entry, 'tricky_endings');
  assert.equal(`${ch.prefix}${ch.target}${ch.suffix}`.toLowerCase(), entry.word.toLowerCase());
  assert.ok(ch.options.includes(ch.target));
  assert.equal(new Set(ch.options).size, ch.options.length);
  assert.ok(ch.options.length >= 3);
});

test('resolveCustomWordEntry never fabricates etymology, pronunciation, or sentences for unknown custom words', () => {
  const resolved = resolveCustomWordEntry(
    { word: 'zibbetron', customHint: 'A fictional space bee' },
    'one_bee',
    0
  );
  assert.equal(resolved.word, 'zibbetron');
  assert.equal(resolved.definition, 'A fictional space bee');
  assert.equal(resolved.origin, '');
  assert.equal(resolved.wordHistory, '');
  assert.equal(resolved.pronunciation, '');
  assert.equal(resolved.sentence, '');
});
