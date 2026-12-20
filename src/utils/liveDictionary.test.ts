import test from 'node:test';
import assert from 'node:assert/strict';
import { maskSpellingLeak } from './clueSafety';
import {
  extractWiktionaryDefinition,
  extractWiktionaryExamples,
  parseWikipediaSummary,
} from './liveDictionary';

test('maskSpellingLeak hides inflected forms like silent-e drop, y-to-ies, and doubled consonants', () => {
  assert.equal(
    maskSpellingLeak('They were bamboozling the whole audience.', 'bamboozle'),
    'They were ______ the whole audience.'
  );
  assert.equal(
    maskSpellingLeak('Bright butterflies fluttered past the clover.', 'butterfly'),
    'Bright ______ fluttered past the clover.'
  );
  assert.equal(
    maskSpellingLeak('The frog hopped across the mossy stone.', 'hop'),
    'The frog ______ across the mossy stone.'
  );
});

test('extractWiktionaryExamples extracts English usage sentences from Wiktionary plain-text extracts', () => {
  const sampleExtract = `
== English ==
=== Etymology ===
From Middle English abashen, from Old French esbahir.
=== Adjective ===
abashed (comparative more abashed, superlative most abashed)
1. Embarrassed, disconcerted, or ashamed.
She stood abashed before the smiling judges after forgetting her line.
He looked slightly abashed when everyone clapped for his tiny drawing.
== French ==
=== Verb ===
abashed should not be parsed from another language section.
`;
  const example = extractWiktionaryExamples(sampleExtract, 'abashed');
  assert.ok(example && example.length > 15);
  assert.match(example, /abashed/i);
  assert.ok(!example.includes('another language section'));
});

test('extractWiktionaryDefinition extracts modern English definition and skips obsolete senses', () => {
  const wambleExtract = `
== English ==
=== Noun ===
wamble (plural wambles)
(obsolete) Nausea; seething; bubbling.
(dialect) An unsteady walk; a staggering or wobbling.
=== Verb ===
wamble (third-person singular simple present wambles)
(dialect) To wobble, to totter, to waver; to walk with an unsteady gait.
`;
  const res = extractWiktionaryDefinition(wambleExtract, 'wamble');
  assert.equal(res.partOfSpeech, 'noun');
  assert.equal(res.definition, 'An unsteady walk; a staggering or wobbling.');
});

test('parseWikipediaSummary extracts meaning, factual history, and blankable sentence for proper nouns like Kutani', () => {
  const kutani = parseWikipediaSummary(
    {
      type: 'standard',
      title: 'Kutani ware',
      description: 'Style of Japanese pottery',
      extract:
        'Kutani ware (九谷焼, Kutani-yaki) is a style of Japanese porcelain traditionally supposed to be from Kutani, now a part of Kaga, Ishikawa, in the former Kaga Province. It is divided into two phases: Ko-Kutani, from the 17th and early 18th centuries, and Saikō-Kutani from the revived production in the 19th century.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Kutani_ware' } },
    },
    'Kutani'
  );
  assert.equal(kutani.partOfSpeech, 'proper noun');
  assert.match(kutani.definition || '', /Japanese porcelain/i);
  assert.match(kutani.wordHistory || '', /17th/i);
  assert.ok(kutani.sentence && maskSpellingLeak(kutani.sentence, 'Kutani').includes('______'));

  // Disambiguation pages must be rejected cleanly
  const disambig = parseWikipediaSummary(
    {
      type: 'disambiguation',
      title: 'Satsuma',
      extract: 'Satsuma may refer to several topics.',
    },
    'Satsuma'
  );
  assert.equal(disambig.definition, undefined);
});


