import React from 'react';
import { Check, Delete, Keyboard, ShieldCheck } from 'lucide-react';

const QWERTY_ROWS: readonly (readonly string[])[] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

interface SpellingKeyboardProps {
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  submitDisabled?: boolean;
  disabled?: boolean;
  compact?: boolean;
  /** Optional 1-tap escape hatch to switch back to the device's native keyboard. */
  onUseDeviceKeyboard?: () => void;
}

/**
 * Built-in, zero-suggestion QWERTY Spelling Keyboard for touch devices and
 * kids who want a distraction-free letter pad. Prevents mobile OS keyboards
 * (iOS QuickType, Android Gboard, Samsung Keyboard) from displaying predictive
 * word suggestions or auto-completions during spelling practice.
 */
export const SpellingKeyboard: React.FC<SpellingKeyboardProps> = ({
  onLetter,
  onBackspace,
  onSubmit,
  submitLabel = 'Check',
  submitDisabled = false,
  disabled = false,
  compact = false,
  onUseDeviceKeyboard,
}) => {
  const keyHeight = compact ? 'h-10 sm:h-11' : 'h-11 sm:h-12';
  const keyText = compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg';

  return (
    <div
      className="space-y-1.5 pt-1 select-none"
      role="group"
      aria-label="Zero-suggestion spelling keyboard"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
        <span className="inline-flex items-center gap-1 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" aria-hidden="true" />
          <span>Spelling Keyboard · No auto-suggests</span>
        </span>
        {onUseDeviceKeyboard && (
          <button
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onClick={onUseDeviceKeyboard}
            className="inline-flex items-center gap-1 font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] underline decoration-dotted underline-offset-2 cursor-pointer touch-manipulation"
          >
            <Keyboard className="w-3 h-3" aria-hidden="true" />
            <span>Device keyboard</span>
          </button>
        )}
      </div>

      {QWERTY_ROWS.map((row, rowIdx) => (
        <div
          key={rowIdx}
          className={`flex items-center justify-center gap-1 sm:gap-1.5 ${
            rowIdx === 1 ? 'px-2.5 sm:px-5' : ''
          }`}
        >
          {row.map((letter) => (
            <button
              key={letter}
              type="button"
              disabled={disabled}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => onLetter(letter)}
              aria-label={`Letter ${letter.toUpperCase()}`}
              className={`flex-1 min-w-0 max-w-[44px] ${keyHeight} rounded-xl bg-white dark:bg-[#18251C] border border-[#D4DFCD] dark:border-[#2D4234] shadow-[0_2px_0_#CBD7C4] dark:shadow-[0_2px_0_#1D2E23] font-display ${keyText} font-bold uppercase text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] active:translate-y-0.5 disabled:opacity-45 transition-all cursor-pointer touch-manipulation`}
            >
              {letter}
            </button>
          ))}

          {rowIdx === 2 && (
            <button
              type="button"
              disabled={disabled}
              onPointerDown={(e) => e.preventDefault()}
              onClick={onBackspace}
              aria-label="Backspace"
              className={`flex-[1.5] min-w-[44px] max-w-[72px] ${keyHeight} rounded-xl bg-[#F2F6EC] dark:bg-[#243629] border border-[#C7D4BF] dark:border-[#3A5442] shadow-[0_2px_0_#BFCDB7] dark:shadow-[0_2px_0_#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FCECE8] dark:hover:bg-[#3A201C] active:translate-y-0.5 disabled:opacity-45 transition-all cursor-pointer touch-manipulation inline-flex items-center justify-center`}
            >
              <Delete className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}

      {onSubmit && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={disabled || submitDisabled}
            onPointerDown={(e) => e.preventDefault()}
            onClick={onSubmit}
            className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-sm hover:bg-[#226640] active:translate-y-0.5 disabled:opacity-45 transition-all cursor-pointer touch-manipulation"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{submitLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
};
