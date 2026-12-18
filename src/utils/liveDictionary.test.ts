import test from 'node:test';
import assert from 'node:assert/strict';
import type { WordEntry } from '../types';
import {
  detectPrimaryOrigin,
  extractWiktionaryEtymology,
  mergeLiveLookup,
  stripHtmlTags,
  type LiveWordLookup,
} from './liveDictionary';
import { formatWordHistory } from './clueSafety';

const blankOfficialWord: WordEntry = {
  id: 'woc_abaft',
  word: 'abaft',
  tier: 'two_bee',
  listNumber: 42,
  pronunciation: '',
  syllables: '',
  partOfSpeech: '',
  origin: '',
  definition: '',
  sentence: '',
  wordHistory: '',
  contentSource: 'official',
};

test('extractWiktionaryEtymology pulls English etymology cleanly and drops cross-references', () => {
  const sample = `
== English ==

=== Alternative forms ===
baft

=== Etymology ===
From Middle English obaft, baft, baften, from Old English beæftan; be (“by”) + æftan (“behind”). See also aft.

=== Pronunciation ===
IPA: /əˈbæft/

== French ==
=== Etymology ===
Unrelated section.
`;
  const etym = extractWiktionaryEtymology(sample);
  assert.match(etym, /Middle English/);
  assert.doesNotMatch(etym, /See also/);
  assert.doesNotMatch(etym, /Unrelated section/);
  assert.equal(detectPrimaryOrigin(etym), 'Old English');
});

test('mergeLiveLookup fills blank official fields and formats cleanly without spelling leaks in quiz mode', () => {
  const lookup: LiveWordLookup = {
    word: 'abaft',
    definition: 'Toward the stern or rear of a ship.',
    partOfSpeech: 'adverb',
    sentence: 'The sailor stood abaft during the storm.',
    origin: 'Old English',
    wordHistory: 'From Middle English obaft, from Old English beæftan, from be (“by”) + æftan (“behind”).',
    pronunciation: 'əˈbæft',
    sourceName: 'Wiktionary',
    sourceUrl: 'https://en.wiktionary.org/wiki/abaft',
    fetchedAt: '2026-12-18T00:00:00.000Z',
  };

  const merged = mergeLiveLookup(blankOfficialWord, lookup);
  assert.equal(merged.definition, 'Toward the stern or rear of a ship.');
  assert.equal(merged.origin, 'Old English');
  assert.equal(merged.clueSource?.dictionary, 'Wiktionary');

  const safeHistory = formatWordHistory(merged, { quizMode: true });
  assert.equal(safeHistory.hasHistory, true);
  assert.doesNotMatch(safeHistory.text.toLowerCase(), /baft|æ/);
  assert.match(safeHistory.text, /Middle English/);
  assert.match(safeHistory.text, /behind/);
});

test('mergeLiveLookup preserves curated or Merriam-Webster fields without overwriting', () => {
  const existing: WordEntry = {
    ...blankOfficialWord,
    definition: 'Merriam-Webster definition here.',
    partOfSpeech: 'adverb',
    clueSource: {
      status: 'filled',
      dictionary: 'Merriam-Webster',
      headword: 'abaft',
      fetchedAt: '2026-12-17T00:00:00.000Z',
    },
  };
  const lookup: LiveWordLookup = {
    word: 'abaft',
    definition: 'Different Wiktionary definition.',
    partOfSpeech: 'preposition',
    sentence: 'The mate sleeps abaft.',
    origin: 'Old English',
    wordHistory: 'From Old English.',
    pronunciation: '',
    sourceName: 'Wiktionary',
    sourceUrl: 'https://en.wiktionary.org/wiki/abaft',
    fetchedAt: '2026-12-18T00:00:00.000Z',
  };

  const merged = mergeLiveLookup(existing, lookup);
  assert.equal(merged.definition, 'Merriam-Webster definition here.');
  assert.equal(merged.partOfSpeech, 'adverb');
  assert.equal(merged.sentence, 'The mate sleeps abaft.');
  assert.equal(merged.wordHistory, 'From Old English.');
  assert.equal(merged.clueSource?.dictionary, 'Merriam-Webster');
});

test('stripHtmlTags removes Wiktionary link markup cleanly', () => {
  const html = '<a rel="mw:WikiLink" href="/wiki/behind">Behind</a>; toward the <a href="/wiki/stern">stern</a>.';
  assert.equal(stripHtmlTags(html), 'Behind; toward the stern.');
});
