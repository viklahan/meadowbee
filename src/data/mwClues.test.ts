import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMwAudioUrl, extractFromMw, stripMwMarkup } from './mwClues';

// Synthetic fixtures in MW's JSON shape. Made-up words and text on purpose:
// no Merriam-Webster content is committed to this public repo.
const AT = '2026-12-17T00:00:00.000Z';
const zorble = {
  meta: { id: 'zorble:1', stems: ['zorble', 'zorbles', 'zorbled'], offensive: false },
  hwi: { hw: 'zor*ble', prs: [{ mw: 'ˈzȯr-bəl', sound: { audio: 'zorble01' } }] },
  fl: 'verb',
  def: [
    {
      sseq: [
        [
          [
            'sense',
            {
              sn: '1',
              dt: [
                ['text', '{bc}to test a parser '],
                ['vis', [{ t: 'We like to {it}zorble{/it} every single morning.' }]],
              ],
            },
          ],
        ],
      ],
    },
  ],
  et: [['text', 'invented from {it}zor{/it} {ldquo}test{rdquo}']],
  shortdef: ['to test a parser'],
};

test('stripMwMarkup removes MW tokens and keeps link text', () => {
  assert.equal(stripMwMarkup('{bc}toward the stern {bc}{sx|aft||}'), 'toward the stern : aft');
  assert.equal(stripMwMarkup('from {it}{sup}1{/sup}a-{/it} {ldquo}in{rdquo}'), 'from a- “in”');
  assert.equal(stripMwMarkup('see {a_link|thing} and {d_link|other|other:2}'), 'see thing and other');
});

test('headword match fills every field MW returns', () => {
  const r = extractFromMw('zorble', [zorble], 'sd4', AT);
  assert.ok('status' in r && r.status === 'filled');
  assert.equal(r.matchType, 'headword');
  assert.equal(r.definition, 'to test a parser');
  assert.equal(r.partOfSpeech, 'verb');
  assert.equal(r.pronunciation, 'ˈzȯr-bəl');
  assert.equal(r.syllables, 'zor·ble');
  assert.equal(r.etymology, 'invented from zor “test”');
  assert.equal(r.sentence, 'We like to zorble every single morning.');
  assert.equal(r.audioUrl, 'https://media.merriam-webster.com/audio/prons/en/us/mp3/z/zorble01.mp3');
  assert.equal(r.ref, 'sd4');
});

test('buildMwAudioUrl follows official Merriam-Webster subdirectory rules', () => {
  assert.equal(
    buildMwAudioUrl('bix001'),
    'https://media.merriam-webster.com/audio/prons/en/us/mp3/bix/bix001.mp3'
  );
  assert.equal(
    buildMwAudioUrl('gg123'),
    'https://media.merriam-webster.com/audio/prons/en/us/mp3/gg/gg123.mp3'
  );
  assert.equal(
    buildMwAudioUrl('9lives01'),
    'https://media.merriam-webster.com/audio/prons/en/us/mp3/number/9lives01.mp3'
  );
  assert.equal(buildMwAudioUrl(''), '');
});

test('short non-sentence fragments are rejected in favor of complete sentences', () => {
  const multi = {
    ...zorble,
    def: [
      {
        sseq: [
          [
            [
              'sense',
              {
                dt: [
                  ['vis', [{ t: 'a {it}zorble{/it}' }, { t: 'The students will {it}zorble{/it} before recess.' }]],
                ],
              },
            ],
          ],
        ],
      },
    ],
  };
  const r = extractFromMw('zorble', [multi], 'sd4', AT);
  assert.ok('status' in r);
  assert.equal(r.sentence, 'The students will zorble before recess.');
});

test('stem match keeps meaning but not pronunciation, syllables or sentence', () => {
  const r = extractFromMw('zorbles', [zorble], 'sd4', AT);
  assert.ok('status' in r && r.status === 'filled');
  assert.equal(r.matchType, 'stem');
  assert.equal(r.matchedHeadword, 'zorble');
  assert.equal(r.definition, 'to test a parser');
  assert.equal(r.partOfSpeech, '');
  assert.equal(r.pronunciation, '');
  assert.equal(r.syllables, '');
  assert.equal(r.sentence, '');
});

test('pronunciation fragments are dropped, not shown', () => {
  const frag = { ...zorble, hwi: { hw: 'zorble', prs: [{ mw: '-ˈbəl' }] } };
  const r = extractFromMw('zorble', [frag], 'sd4', AT);
  assert.ok('status' in r);
  assert.equal(r.pronunciation, '');
});

test('sentence without the exact word is dropped (would leak in quiz mode)', () => {
  const inflected = { ...zorble, def: [{ sseq: [[['sense', { dt: [['vis', [{ t: 'they zorbled it' }]]] }]]] }] };
  const r = extractFromMw('zorble', [inflected], 'sd4', AT);
  assert.ok('status' in r);
  assert.equal(r.sentence, '');
});

test('suggestions-only or empty response is no match', () => {
  const r = extractFromMw('zorble', ['zebra', 'zorbing'], 'sd2', AT);
  assert.ok('none' in r);
  assert.deepEqual(r.suggestions, ['zebra', 'zorbing']);
  assert.ok('none' in extractFromMw('zorble', [], 'sd4', AT));
});

test('offensive-only entries are never used', () => {
  const bad = { ...zorble, meta: { ...zorble.meta, offensive: true } };
  const r = extractFromMw('zorble', [bad], 'sd4', AT);
  assert.ok('none' in r && r.offensiveOnly);
});

test('strict related forms: inflections pass, derived words are blocked', async () => {
  const { isInflectionOf } = await import('./mwClues');
  const entry = {
    ...zorble,
    meta: { ...zorble.meta, stems: ['zorble', 'zorbles', 'zorbling', 'zorblement', 'zorbli'] },
    hwi: { hw: 'zor*ble' },
    ins: [{ if: 'zor*bli' }],
    uros: [{ ure: 'zor*ble*ment' }],
  };
  assert.equal(isInflectionOf('zorbles', entry), true); // regular plural
  assert.equal(isInflectionOf('zorbling', entry), true); // e-drop + ing
  assert.equal(isInflectionOf('zorbli', entry), true); // irregular, listed in ins
  assert.equal(isInflectionOf('zorblement', entry), false); // run-on = derived word

  const derived = extractFromMw('zorblement', [entry], 'sd4', AT);
  assert.ok('none' in derived);
  assert.equal(derived.relatedHeadword, 'zorble');
  const plural = extractFromMw('zorbles', [entry], 'sd4', AT);
  assert.ok('status' in plural && plural.matchType === 'stem');
});
