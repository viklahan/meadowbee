import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { WordEntry } from '../types';
import {
  buildFallbackWordHistory,
  buildMeaningfulSentence,
  formatWordHistory,
  getExampleSentence,
  maskSpellingLeak,
  sharesRoot,
} from './clueSafety';

function makeEntry(overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id: 'woc_abaft',
    word: 'abaft',
    tier: 'one_bee',
    listNumber: 1,
    partOfSpeech: 'adverb',
    syllables: 'a·baft',
    pronunciation: 'ə-ˈbaft',
    origin: '',
    wordHistory: 'Middle English, from a- + baft “in the rear,” from Old English bæftan, from be “by” + æftan “behind”',
    definition: 'toward or at the stern of a ship',
    sentence: '',
    contentSource: 'official',
    ...overrides,
  };
}

test('formatWordHistory removes garbled etymology symbols and never leaks target word in quiz mode', () => {
  const entry = makeEntry();
  const res = formatWordHistory(entry, { quizMode: true });
  assert.equal(res.hasHistory, true);
  assert.equal(res.heading, 'History of the Word · Middle English');
  assert.doesNotMatch(res.text, /abaft/i);
  assert.doesNotMatch(res.text, /baft/i);
  assert.doesNotMatch(res.text, /[æþð+]/);
  assert.match(res.text, /Middle English/);
  assert.match(res.text, /Old English/);
  assert.match(res.text, /in the rear/);
  assert.match(res.text, /behind/);
});

test('formatWordHistory masks curated prose and foreign citations in quiz mode', () => {
  const entry = makeEntry({
    id: 'w_0002_meadow',
    word: 'meadow',
    origin: 'Old English',
    wordHistory: 'Old English mǣdwe, describing a grassy meadow mowed for sweet hay.',
    contentSource: 'curated',
  });
  const res = formatWordHistory(entry, { quizMode: true });
  assert.equal(res.hasHistory, true);
  assert.doesNotMatch(res.text, /meadow/i);
  assert.doesNotMatch(res.text, /mǣdwe|maedwe/i);
  assert.match(res.text, /From Old English/);
});

test('getExampleSentence never fabricates sentences when entry.sentence is blank', () => {
  const entry = makeEntry({ sentence: '' });
  const res = getExampleSentence(entry);
  assert.equal(res.hasSentence, false);
  assert.equal(res.isFallback, false);
  assert.equal(res.raw, '');
  assert.equal(res.masked, '');
});

test('getExampleSentence preserves curated/MW sentences and masks alternates', () => {
  const entry = makeEntry({
    word: 'behavior',
    alternateSpellings: ['behaviour'],
    sentence: 'Good behaviour is always appreciated.',
  });
  const res = getExampleSentence(entry);
  assert.equal(res.hasSentence, true);
  assert.equal(res.isFallback, false);
  assert.doesNotMatch(res.masked, /behavio/i);
  assert.match(res.masked, /______/);
});

test('maskSpellingLeak hides inflected forms too', () => {
  assert.equal(maskSpellingLeak('She gardened in the gardens.', 'garden'), 'She ______ in the ______.');
});

test('sharesRoot identifies stem-sharing definitions and blank sentences stay blank', () => {
  const mk = (word: string, partOfSpeech: string, definition: string) => ({
    id: 'x', word, tier: 'two_bee' as const, listNumber: 1, partOfSpeech, syllables: '', pronunciation: '',
    origin: '', wordHistory: '', definition, sentence: '', contentSource: 'official' as const,
  });
  const name = getExampleSentence(mk('Zibbetville', 'noun', 'A town in Ohio'));
  assert.equal(name.hasSentence, false);
  assert.equal(name.masked, '');
  assert.equal(name.isFallback, false);

  const adv = getExampleSentence(mk('quonkly', 'adverb', 'in a careful and slow way'));
  assert.equal(adv.hasSentence, false);
  assert.equal(adv.masked, '');

  assert.equal(sharesRoot('in a flimbraking manner', 'flimbrakingly'), true);
  assert.equal(sharesRoot('to give up power', 'zibbetry'), false);
});

test('getExampleSentence with allowFallback generates natural, name-free, quiz-safe sentences for words like abashed', () => {
  const abashed = makeEntry({
    id: 'woc_abashed',
    word: 'abashed',
    partOfSpeech: 'adjective',
    syllables: 'a·bashed',
    origin: '',
    wordHistory: '',
    definition: 'embarrassed or ashamed',
    sentence: '',
  });
  const rawBuilt = buildMeaningfulSentence(abashed);
  assert.match(rawBuilt.raw, /\babashed\b/i);
  assert.ok(rawBuilt.raw.length > 25);
  assert.doesNotMatch(rawBuilt.raw, /\b(Noah|Maya|Liam|Clara|Jordan|Elena|Sam)\b/);
  assert.doesNotMatch(rawBuilt.masked, /abashed/i);
  assert.match(rawBuilt.masked, /______/);

  const res = getExampleSentence(abashed, { allowFallback: true });
  assert.equal(res.hasSentence, true);
  assert.equal(res.isFallback, true);
  assert.doesNotMatch(res.masked, /abashed/i);
  assert.match(res.masked, /______/);

  // Without a clean non-leaking definition, fallback stays empty instead of emitting nonsense
  const noDef = makeEntry({
    id: 'woc_mystery',
    word: 'zibbet',
    partOfSpeech: 'noun',
    definition: '',
    sentence: '',
  });
  assert.equal(getExampleSentence(noDef, { allowFallback: true }).hasSentence, false);
});

test('maskSpellingLeak hides -ed base stems, -ves plurals, and -ically adverbs', () => {
  assert.equal(maskSpellingLeak('Nothing could abash the cheerful speaker.', 'abashed'), 'Nothing could ______ the cheerful speaker.');
  assert.equal(maskSpellingLeak('Two wolves ran past the meadow.', 'wolf'), 'Two ______ ran past the meadow.');
  assert.equal(maskSpellingLeak('The music played rhythmically all evening.', 'rhythmic'), 'The music played ______ all evening.');
});

test('buildFallbackWordHistory provides a helpful, quiz-safe origin note when dictionary etymology is absent', () => {
  const abashed = makeEntry({
    id: 'woc_abashed',
    word: 'abashed',
    partOfSpeech: 'adjective',
    syllables: 'a·bashed',
    origin: '',
    wordHistory: '',
    definition: 'embarrassed or ashamed',
    sentence: '',
  });
  const studyNote = buildFallbackWordHistory(abashed, { quizMode: false });
  assert.equal(studyNote.isDerived, true);
  assert.ok(studyNote.text.length > 30);

  const quizNote = buildFallbackWordHistory(abashed, { quizMode: true });
  assert.equal(quizNote.isDerived, true);
  assert.doesNotMatch(quizNote.text, /abashed/i);
});


