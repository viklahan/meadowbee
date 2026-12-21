import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  getNoSuggestInputProps,
  isTouchPrimaryDevice,
  NO_SUGGEST_FORM_PROPS,
} from './spellingInput';

describe('spellingInput anti-suggestion & virtual keyboard guards', () => {
  it('returns the full anti-suggestion and anti-autocomplete attribute bundle', () => {
    const props = getNoSuggestInputProps();
    assert.equal(props.type, 'text');
    assert.equal(props.inputMode, 'text');
    assert.equal(props.autoComplete, 'off');
    assert.equal(props.autoCorrect, 'off');
    assert.equal(props.autoCapitalize, 'none');
    assert.equal(props.spellCheck, false);
    assert.equal(props.writingsuggestions, 'false');
    assert.equal(props['aria-autocomplete'], 'none');
    assert.equal(props['data-gramm'], 'false');
    assert.equal(props['data-gramm_editor'], 'false');
    assert.equal(props['data-enable-grammarly'], 'false');
    assert.equal(props['data-lpignore'], 'true');
    assert.equal(props['data-1p-ignore'], 'true');
    assert.equal(props['data-bwignore'], 'true');
    assert.equal(props['data-form-type'], 'other');
  });

  it('suppresses mobile OS virtual keyboard via inputMode="none" when Spelling Keyboard is active', () => {
    const props = getNoSuggestInputProps({ suppressVirtualKeyboard: true });
    assert.equal(props.inputMode, 'none');
  });

  it('preserves custom inputMode when native keyboard is allowed', () => {
    const props = getNoSuggestInputProps({
      suppressVirtualKeyboard: false,
      inputMode: 'search',
      enterKeyHint: 'search',
    });
    assert.equal(props.inputMode, 'search');
    assert.equal(props.enterKeyHint, 'search');
  });

  it('sanitizes fieldKey into a non-semantic per-word name to block browser form history', () => {
    const props = getNoSuggestInputProps({ fieldKey: 'voice-word 42/attempt!1' });
    assert.equal(props.name, 'mb-spell-voice-word42attempt1');
  });

  it('provides form-level autocomplete suppression', () => {
    assert.equal(NO_SUGGEST_FORM_PROPS.autoComplete, 'off');
    assert.equal(NO_SUGGEST_FORM_PROPS.spellCheck, false);
  });

  it('safely returns false for isTouchPrimaryDevice() in non-browser environments', () => {
    assert.equal(isTouchPrimaryDevice(), false);
  });

  it('wires anti-suggest protection into every word-practice view while keeping LandingPage untouched', () => {
    const protectedFiles = [
      'src/components/VoiceSpellingBee.tsx',
      'src/components/FlashcardsGame.tsx',
      'src/components/MockBeeStage.tsx',
      'src/components/FamilyBeeNight.tsx',
      'src/components/FamilyWordOfDayCard.tsx',
      'src/components/WordBankView.tsx',
    ];

    for (const relPath of protectedFiles) {
      const content = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      assert.match(
        content,
        /getNoSuggestInputProps/,
        `${relPath} must use getNoSuggestInputProps`
      );
    }

    const landing = readFileSync(resolve(process.cwd(), 'src/components/LandingPage.tsx'), 'utf8');
    assert.doesNotMatch(
      landing,
      /SpellingKeyboard/,
      'LandingPage should keep its normal interactive bee-typing input untouched'
    );
  });
});
