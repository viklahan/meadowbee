import test from 'node:test';
import assert from 'node:assert/strict';
import { maskSpellingLeak } from './clueSafety';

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
