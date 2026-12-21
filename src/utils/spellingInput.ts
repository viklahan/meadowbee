import type React from 'react';

export interface NoSuggestInputOptions {
  /**
   * When true, sets `inputMode="none"` so mobile OS virtual keyboards
   * (Gboard, Samsung Keyboard, iOS QuickType) stay hidden while MeadowBee's
   * built-in zero-suggestion Spelling Keyboard is open. Physical/Bluetooth
   * keyboards still type normally.
   */
  suppressVirtualKeyboard?: boolean;
  /** Override inputMode when the native virtual keyboard is allowed. */
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  /** Hint for the mobile virtual keyboard's action key. */
  enterKeyHint?: React.InputHTMLAttributes<HTMLInputElement>['enterKeyHint'];
  /**
   * Unique non-semantic field name (e.g., per word/attempt) so browsers
   * never pull past spelling attempts from form history autofill.
   */
  fieldKey?: string;
}

export type NoSuggestInputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  writingsuggestions: 'false';
  'data-gramm': 'false';
  'data-gramm_editor': 'false';
  'data-enable-grammarly': 'false';
  'data-lpignore': 'true';
  'data-1p-ignore': 'true';
  'data-bwignore': 'true';
  'data-form-type': 'other';
};

/**
 * Form-level attributes that reinforce autocomplete suppression across
 * mobile Safari, Chrome, and desktop browsers.
 */
export const NO_SUGGEST_FORM_PROPS: Pick<
  React.FormHTMLAttributes<HTMLFormElement>,
  'autoComplete' | 'spellCheck'
> = {
  autoComplete: 'off',
  spellCheck: false,
};

/**
 * Detects phones and touch-first tablets (coarse pointer) where native
 * virtual keyboards aggressively show predictive word suggestions.
 */
export function isTouchPrimaryDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none) and (any-pointer: coarse)').matches
    );
  } catch {
    return false;
  }
}

/**
 * Returns the strongest standards-compliant attribute set to suppress
 * auto-suggestions, auto-completion, autocorrect, spellcheck squiggles,
 * and third-party writing/autofill popups when working on spelling words.
 */
export function getNoSuggestInputProps(
  options: NoSuggestInputOptions = {}
): NoSuggestInputProps {
  const {
    suppressVirtualKeyboard = false,
    inputMode = 'text',
    enterKeyHint = 'done',
    fieldKey,
  } = options;

  const props: NoSuggestInputProps = {
    type: 'text',
    inputMode: suppressVirtualKeyboard ? 'none' : inputMode,
    enterKeyHint,
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    spellCheck: false,
    writingsuggestions: 'false',
    'aria-autocomplete': 'none',
    'data-gramm': 'false',
    'data-gramm_editor': 'false',
    'data-enable-grammarly': 'false',
    'data-lpignore': 'true',
    'data-1p-ignore': 'true',
    'data-bwignore': 'true',
    'data-form-type': 'other',
  };

  if (fieldKey) {
    const safeKey = fieldKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (safeKey) {
      props.name = `mb-spell-${safeKey}`;
    }
  }

  return props;
}
