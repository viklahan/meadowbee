import { test } from 'node:test';
import assert from 'node:assert/strict';
import { touchesIllnessOrDeath } from './gentleClues';
import { applyGentleClues } from './officialList';
import type { WordEntry } from '../types';

test('gentle clues: spots illness and death, not look-alike words', () => {
  for (const s of ['The dog died last spring.', 'She fell ill.', 'a sleep disorder', 'a high fever', 'smallpox'])
    assert.equal(touchesIllnessOrDeath(s), true, s);
  for (const s of ['a disorderly room', 'a gravel path', 'a balanced diet', 'a skillful zibbet', 'Be patient.', 'from Latin illātus', 'surfing at noon'])
    assert.equal(touchesIllnessOrDeath(s), false, s);
});

test('gentle clues: drops grim sentences and hand-picked fields, keeps labels honest', () => {
  const base = { id: 'woc_zibbet', word: 'zibbet', partOfSpeech: 'noun', pronunciation: '', alternateSpellings: [] } as unknown as WordEntry;
  const [a, b] = applyGentleClues(
    [
      { ...base, definition: 'a small cloak', sentence: 'The zibbet was worn at the funeral.', wordHistory: 'From Old Zib.',
        wiktionary: { url: 'u', fetchedAt: 't', fields: ['sentence', 'wordHistory'] } },
      { ...base, id: 'woc_quonkle', word: 'quonkle', definition: 'a dance', sentence: 'We quonkle at noon.', wordHistory: 'A sad tale.' },
    ],
    { year: 2027, blankDefinition: ['woc_quonkle'], blankWordHistory: ['woc_quonkle'] }
  );
  assert.equal(a.sentence, '');
  assert.deepEqual(a.wiktionary?.fields, ['wordHistory']);
  assert.equal(a.definition, 'a small cloak');
  assert.equal(b.definition, '');
  assert.equal(b.wordHistory, '');
  assert.equal(b.sentence, 'We quonkle at noon.');
});
