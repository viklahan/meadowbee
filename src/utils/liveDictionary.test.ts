import test from 'node:test';
import assert from 'node:assert/strict';
import { maskSpellingLeak } from './clueSafety';
import { extractWiktionaryDefinition, extractWiktionaryExamples } from './liveDictionary';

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


