import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CustomWordList } from '../types';
import {
  exportCustomListToCsv,
  formatCustomListForEditor,
  MAX_CUSTOM_LIST_WORDS,
  parseSchoolWordInput,
  resolveCustomWordEntry,
} from './memoryTricks';
import { isAcceptedSpelling } from './spelling';

function buildSample450Csv(): string {
  const header = '#,Word,Tier,Part of Speech,Definition,Alternate Spellings,Trap Flags,Mastery Status';
  const featured = [
    '1,ran,Tier 1 (1-150),verb,went by moving the legs quickly : went faster than a walk.,,,Not Started',
    '2,spiders,Tier 1 (1-150),plural noun,"arachnids having a short, usually unsegmented abdomen, poison fangs, and two or more pairs of spinnerets at the posterior end of the abdomen for spinning threads of silk for various uses (as in making cocoons for their eggs or webs to catch prey).",,,Not Started',
    '3,December,Tier 2 (151-300),noun,the 12th month.,,proper noun (capitalized),Not Started',
    '4,piñata,Tier 2 (151-300),noun,"a decorated vessel filled with candies, fruits, and gifts.",,diacritic (ñ),Not Started',
    '5,fertilizer,Tier 2 (151-300),noun,a substance used to enrich soil.,fertiliser (British),alternate spelling,Not Started',
    '6,self-sufficient,Tier 3 (301-450),adjective,Able to meet one\'s own needs without outside help,,hyphenated,Not Started',
    '7,éclair,Tier 3 (301-450),noun,Cream-filled oblong pastry topped with chocolate,,diacritic (é) / French,Not Started',
    '8,a cappella,Tier 3 (301-450),adverb,Sung without instrumental backing,,"multi-word / Italian double p, l",Not Started',
    '9,Addis Ababa,Tier 3 (301-450),geographical entry,Capital city of Ethiopia,,proper noun / multi-word,Not Started',
    '10,spes phthisica,Tier 3 (301-450),noun,Euphoria linked to pulmonary tuberculosis,,"multi-word / silent p, th",Not Started',
  ];

  const rows = [header, ...featured];
  for (let i = featured.length + 1; i <= 450; i++) {
    const tier = i <= 150 ? 'Tier 1 (1-150)' : i <= 300 ? 'Tier 2 (151-300)' : 'Tier 3 (301-450)';
    rows.push(`${i},studyword${i},${tier},noun,"Verbatim definition for entry ${i}.",,,Not Started`);
  }
  return `\uFEFF${rows.join('\r\n')}`;
}

describe('custom word list CSV import (strict as-is, zero fabrication)', () => {
  it('imports all 450 words verbatim from a structured multi-column CSV without truncating or mutating', () => {
    const parsed = parseSchoolWordInput(buildSample450Csv());

    assert.equal(parsed.items.length, 450);
    assert.equal(parsed.truncatedCount, 0);
    assert.equal(parsed.skippedCount, 0);
    assert.equal(parsed.withDefinitionCount, 450);
    assert.equal(parsed.withPartOfSpeechCount, 450);
    assert.ok(MAX_CUSTOM_LIST_WORDS >= 450);

    const byWord = new Map(parsed.items.map((item, idx) => [item.word, { item, idx }]));

    for (const exact of [
      'ran',
      'December',
      'piñata',
      'éclair',
      'self-sufficient',
      'a cappella',
      'Addis Ababa',
      'spes phthisica',
    ]) {
      assert.ok(byWord.has(exact), `Expected exact verbatim word "${exact}"`);
    }

    assert.equal(byWord.get('ran')!.item.tier, 'one_bee');
    assert.equal(byWord.get('piñata')!.item.tier, 'two_bee');
    assert.equal(byWord.get('spes phthisica')!.item.tier, 'three_bee');

    const spiders = byWord.get('spiders')!;
    assert.ok(
      spiders.item.definition!.includes('spinnerets at the posterior end of the abdomen'),
      'Long quoted definition should not be truncated at 140 chars'
    );
    assert.equal(spiders.item.partOfSpeech, 'plural noun');

    const fertilizer = byWord.get('fertilizer')!;
    assert.deepEqual(fertilizer.item.alternateSpellings, ['fertiliser (British)']);
    const fertilizerEntry = resolveCustomWordEntry(fertilizer.item, 'one_bee', fertilizer.idx);
    assert.equal(fertilizerEntry.word, 'fertilizer');
    assert.equal(isAcceptedSpelling('fertilizer', fertilizerEntry), true);
    assert.equal(isAcceptedSpelling('fertiliser', fertilizerEntry), true);

    const pinata = byWord.get('piñata')!;
    const pinataEntry = resolveCustomWordEntry(pinata.item, 'one_bee', pinata.idx);
    assert.equal(pinataEntry.word, 'piñata');
    assert.match(pinataEntry.id, /^[a-zA-Z0-9_-]+$/);
    assert.equal(pinataEntry.partOfSpeech, 'noun');
    assert.equal(pinataEntry.sourceNote, 'diacritic (ñ)');
    assert.equal(pinataEntry.sentence, '');
    assert.equal(pinataEntry.origin, '');
    assert.equal(pinataEntry.syllables, '');
    assert.equal(pinataEntry.pronunciation, '');
    assert.equal(pinataEntry.wordHistory, '');
    assert.equal(isAcceptedSpelling('pinata', pinataEntry), true);
  });

  it('round-trips a rich 450-word list through CSV export/editor without losing any words or fields', () => {
    const parsed = parseSchoolWordInput(buildSample450Csv());

    const list: CustomWordList = {
      id: 'cwl_test',
      title: 'School Bee Study List',
      childId: 'all',
      testDate: '',
      words: parsed.items,
      createdAtMs: 0,
      updatedAtMs: 0,
    };

    const exported = exportCustomListToCsv(list);
    assert.equal(formatCustomListForEditor(list), exported);

    const reparsed = parseSchoolWordInput(exported);
    assert.equal(reparsed.items.length, 450);
    assert.equal(reparsed.withDefinitionCount, 450);
    assert.equal(reparsed.withPartOfSpeechCount, 450);
    assert.equal(reparsed.items[3].word, 'piñata');
    assert.equal(reparsed.items[9].word, 'spes phthisica');
  });

  it('imports plain word lists as-is without inventing definitions or altering spelling', () => {
    const parsed = parseSchoolWordInput('1. December\n2) self-sufficient - relies on oneself\npiñata, éclair');
    assert.equal(parsed.items.length, 4);
    assert.deepEqual(
      parsed.items.map((i) => i.word),
      ['December', 'self-sufficient', 'piñata', 'éclair']
    );
    const entry = resolveCustomWordEntry(parsed.items[0], 'two_bee', 0);
    assert.equal(entry.word, 'December');
    assert.equal(entry.definition, '');
    assert.equal(entry.partOfSpeech, '');
    assert.equal(entry.sentence, '');
  });
});
