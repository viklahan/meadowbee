import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpokenSpelling, rankEnglishVoice } from './speechEngine.ts';

// Spelled-out input that MUST keep passing no matter how strict the whole-word rule gets.
const spelled: Array<[transcript: string, target: string]> = [
  ['c l o v e r', 'clover'],
  ['clover c l o v e r', 'clover'], // say-spell habit
  ['c l o v e r clover', 'clover'], // spell-say habit
  ['see el oh vee ee are', 'clover'], // letter names as words
  ['m e a d o w', 'meadow'],
  ['double you a t e r', 'water'],
  ['b a double l o o n', 'balloon'],
  ['um c l o v e r', 'clover'], // filler stripped
  ['C-L-O-V-E-R', 'clover'],
];

for (const [transcript, target] of spelled) {
  test(`spelled: "${transcript}" -> ${target}`, () => {
    assert.equal(parseSpokenSpelling(transcript, target), target);
  });
}

test('wrong spelling stays wrong', () => {
  assert.notEqual(parseSpokenSpelling('c l o v e e r', 'clover'), 'clover');
});

test('empty / punctuation-only transcript parses to empty', () => {
  assert.equal(parseSpokenSpelling('', 'clover'), '');
  assert.equal(parseSpokenSpelling('...', 'clover'), '');
});

test('rankEnglishVoice prefers Neural / Natural / Enhanced voices over novelty or robotic voices', () => {
  const mkVoice = (name: string, lang = 'en-US') => ({ name, lang }) as SpeechSynthesisVoice;
  const neural = rankEnglishVoice(mkVoice('Microsoft Aria Online (Natural) - English (United States)'), 'us');
  const siriEnhanced = rankEnglishVoice(mkVoice('Samantha (Enhanced)'), 'us');
  const legacyDesktop = rankEnglishVoice(mkVoice('Microsoft David Desktop'), 'us');
  const novelty = rankEnglishVoice(mkVoice('Zarvox'), 'us');
  assert.ok(neural > legacyDesktop);
  assert.ok(siriEnhanced > legacyDesktop);
  assert.ok(legacyDesktop > novelty);
});
