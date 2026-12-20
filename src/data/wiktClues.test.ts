import assert from 'node:assert/strict';
import test from 'node:test';
import { extractEtymology, extractWiktClues, formOfTarget, pickExample, stripLabels } from './wiktClues';

const AT = '2026-12-19T00:00:00.000Z';

test('a word with no Wiktionary page is blocked, never filled', () => {
  assert.deepEqual(extractWiktClues('zibbet', null, '', AT), { status: 'blocked', fetchedAt: AT, reason: 'no-page' });
  assert.equal(extractWiktClues('zibbet', { entries: [] }, '', AT).status, 'blocked');
});

test('a page that is only "form of" another word is blocked with that word noted', () => {
  const r = extractWiktClues(
    'quonkles',
    { entries: [{ partOfSpeech: 'noun', senses: [{ definition: 'plural of quonkle', tags: ['form of', 'plural'] }] }] },
    '',
    AT,
  );
  assert.deepEqual(r, { status: 'blocked', fetchedAt: AT, reason: 'form-of-only', relatedHeadword: 'quonkle' });
});

test('fills definition, part of speech, US IPA, an exact-word example and etymology', () => {
  const r = extractWiktClues(
    'flimbrake',
    {
      entries: [
        {
          partOfSpeech: 'Verb',
          pronunciations: [
            { type: 'ipa', text: '/ˈflɪm.bɹeɪk/', tags: ['UK'] },
            { type: 'ipa', text: '/ˈflɪmˌbɹeɪk/', tags: ['US'] },
          ],
          senses: [
            { definition: 'plural of flimbrak', tags: ['form of'] },
            {
              definition: '(rare) To slow a cart by dragging a branch.',
              examples: ['They flimbraked all the way down.', 'We had to flimbrake the cart on the steep hill.'],
            },
          ],
        },
      ],
      source: { url: 'https://en.wiktionary.org/wiki/flimbrake' },
    },
    '== English ==\n\n=== Etymology ===\nFrom flim + brake.\n\n=== Verb ===\nflimbrake\n\n== Dutch ==\n=== Etymology ===\nOther.',
    AT,
  );
  assert.equal(r.status, 'filled');
  if (r.status !== 'filled') return;
  assert.equal(r.definition, 'To slow a cart by dragging a branch.');
  assert.equal(r.partOfSpeech, 'verb');
  assert.equal(r.pronunciation, 'ˈflɪmˌbɹeɪk');
  // "flimbraked" is an inflection, not the exact word: only the exact-word example is usable.
  assert.equal(r.sentence, 'We had to flimbrake the cart on the steep hill.');
  assert.equal(r.etymology, 'From flim + brake.');
  assert.equal(r.sourceUrl, 'https://en.wiktionary.org/wiki/flimbrake');
});

test('sentences must contain the exact word and be kid-safe; otherwise stay blank', () => {
  assert.equal(pickExample(['The zibbets ran off.'], 'zibbet'), '');
  assert.equal(pickExample(['He was drunk on zibbet wine all night.'], 'zibbet'), '');
  assert.equal(pickExample(['a zibbet', 'The zibbet hopped onto the fence.'], 'zibbet'), 'The zibbet hopped onto the fence.');
});

test('etymology comes only from the English section', () => {
  assert.equal(extractEtymology('== Dutch ==\n=== Etymology ===\nDutch only.\n'), '');
  assert.equal(extractEtymology('== English ==\n\n=== Etymology 1 ===\nFrom Latin zibbus.\n\nMore.\n=== Noun ==='), 'From Latin zibbus.');
  assert.equal(extractEtymology(''), '');
});

test('current meanings beat obsolete ones; vulgar senses are never used', () => {
  const r = extractWiktClues(
    'zibbet',
    {
      entries: [
        {
          partOfSpeech: 'noun',
          senses: [
            { definition: '(obsolete) A kind of old cloak.', tags: ['obsolete'] },
            { definition: '(vulgar) A rude thing.', tags: ['vulgar'] },
            { definition: 'A small striped garden beetle.', tags: [], examples: ['A zibbet landed on the leaf.'] },
          ],
        },
      ],
    },
    '',
    AT,
  );
  assert.equal(r.status, 'filled');
  if (r.status !== 'filled') return;
  assert.equal(r.definition, 'A small striped garden beetle.');
  assert.equal(r.sentence, 'A zibbet landed on the leaf.');

  const onlyOld = extractWiktClues('zibbet', { entries: [{ partOfSpeech: 'noun', senses: [{ definition: 'An old cloak.', tags: ['obsolete'] }] }] }, '', AT);
  assert.equal(onlyOld.status === 'filled' && onlyOld.definition, 'An old cloak.');
});

test('usage notes, slang, and distressing news are rejected as example sentences', () => {
  assert.equal(pickExample(['Note: The word zibbet was held to mean a cloak.'], 'zibbet'), '');
  assert.equal(pickExample(['For quotations using this term, see Citations:zibbet.'], 'zibbet'), '');
  assert.equal(
    pickExample(['Used in a phrasal verb: abide by (“to accept and act in accordance with”).'], 'abide'),
    ''
  );
  assert.equal(
    pickExample(['I walked into the wrong bathroom like a total aardvark.'], 'aardvark'),
    ''
  );
  assert.equal(
    pickExample(['Many baby girls have been abandoned on the streets of Beijing.'], 'abandoned'),
    ''
  );
});

test('labels and form-of targets are parsed', () => {
  assert.equal(stripLabels('(art, literature) Presenting everyday subjects.'), 'Presenting everyday subjects.');
  assert.equal(formOfTarget('past tense of zibble'), 'zibble');
  assert.equal(formOfTarget('Something else entirely'), '');
});

test('Wiktionary only fills blank fields and records which ones', async () => {
  const { applyWiktClues } = await import('./officialList');
  const base = {
    id: 'woc_zibbet', word: 'zibbet', tier: 'two_bee' as const, listNumber: 1, partOfSpeech: 'noun',
    syllables: '', pronunciation: '', origin: '', wordHistory: '', definition: 'An MW definition.',
    sentence: '', contentSource: 'official' as const,
  };
  const file = {
    source: 't', generatedAt: AT,
    words: {
      woc_zibbet: {
        status: 'filled' as const, fetchedAt: AT, sourceUrl: 'https://en.wiktionary.org/wiki/zibbet',
        partOfSpeech: 'verb', pronunciation: 'ˈzɪbɪt', definition: 'A Wiktionary definition.',
        sentence: 'The zibbet sang.', etymology: 'From Old Zib.',
      },
    },
  };
  const [e] = applyWiktClues([base], file);
  assert.equal(e.definition, 'An MW definition.');
  assert.equal(e.partOfSpeech, 'noun');
  assert.equal(e.sentence, 'The zibbet sang.');
  assert.equal(e.wordHistory, 'From Old Zib.');
  assert.deepEqual(e.wiktionary?.fields, ['pronunciation', 'sentence', 'wordHistory']);
  // Nothing blank → entry unchanged, no label.
  const full = { ...base, sentence: 'x', wordHistory: 'y', pronunciation: 'z' };
  assert.equal(applyWiktClues([full], file)[0].wiktionary, undefined);
});
