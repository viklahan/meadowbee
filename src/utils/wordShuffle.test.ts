import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { WordEntry } from '../types';
import {
  drawFreshRandomWords,
  resetRandomDrawHistory,
  seededShuffle,
  shuffleRevisionWords,
  shuffleWords,
} from './wordShuffle';

function makeWord(i: number): WordEntry {
  return {
    id: `w_${i}`,
    listNumber: i,
    word: `word${i}`,
    tier: 'one_bee',
    partOfSpeech: 'noun',
    pronunciation: '',
    syllables: '',
    origin: '',
    definition: `definition ${i}`,
    sentence: '',
    wordHistory: '',
    contentSource: 'curated',
  };
}

test('shuffleWords never returns the identical order for multi-item lists when avoidSameOrder is enabled', () => {
  const list = [1, 2, 3, 4, 5, 6];
  for (let i = 0; i < 20; i++) {
    const out = shuffleWords(list, { avoidSameOrder: true });
    assert.equal(out.length, list.length);
    assert.deepEqual([...out].sort((a, b) => a - b), list);
    assert.notDeepEqual(out, list);
  }

  // Even for a 2-item list, it flips order
  assert.deepEqual(shuffleWords(['a', 'b'], { avoidSameOrder: true }), ['b', 'a']);
});

test('seededShuffle is stable for the same seed and differs across seeds/days', () => {
  const pool = Array.from({ length: 30 }, (_, i) => makeWord(i + 1));
  const day1A = seededShuffle(pool, 'child1:2026-12-20:one_bee:0');
  const day1B = seededShuffle(pool, 'child1:2026-12-20:one_bee:0');
  const day2 = seededShuffle(pool, 'child1:2026-12-21:one_bee:0');

  assert.deepEqual(day1A.map((w) => w.id), day1B.map((w) => w.id));
  assert.notDeepEqual(day1A.map((w) => w.id), pool.map((w) => w.id));
  assert.notDeepEqual(day1A.map((w) => w.id), day2.map((w) => w.id));
});

test('drawFreshRandomWords avoids repeating words across back-to-back rounds until the pool cycles', () => {
  resetRandomDrawHistory('test_pool');
  const pool = Array.from({ length: 24 }, (_, i) => makeWord(i + 1));

  const round1 = drawFreshRandomWords(pool, 8, { poolKey: 'test_pool' });
  const round2 = drawFreshRandomWords(pool, 8, { poolKey: 'test_pool' });
  const round3 = drawFreshRandomWords(pool, 8, { poolKey: 'test_pool' });

  const combined = new Set([...round1, ...round2, ...round3].map((w) => w.id));
  assert.equal(combined.size, 24, '3 rounds of 8 should cover all 24 unique words without repeats');

  // Round 4 cleanly cycles again
  const round4 = drawFreshRandomWords(pool, 8, { poolKey: 'test_pool' });
  assert.equal(round4.length, 8);
});

test('shuffleRevisionWords keeps all Red words ahead of Green words while shuffling each group', () => {
  const pool = Array.from({ length: 10 }, (_, i) => makeWord(i + 1));
  const wrongIds = ['w_1', 'w_2', 'w_3', 'w_4'];
  const shuffled = shuffleRevisionWords(pool, wrongIds);

  assert.equal(shuffled.length, 10);
  const firstFour = shuffled.slice(0, 4).map((w) => w.id).sort();
  assert.deepEqual(firstFour, ['w_1', 'w_2', 'w_3', 'w_4']);
  const restSix = shuffled.slice(4).map((w) => w.id).sort();
  assert.deepEqual(restSix, ['w_10', 'w_5', 'w_6', 'w_7', 'w_8', 'w_9']);
});
