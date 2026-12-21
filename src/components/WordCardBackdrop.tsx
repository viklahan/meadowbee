import React, { useState } from 'react';
import type { BeeTier } from '../types';
import wordbankCardBotanicalImg from '../assets/images/wordbank_card_botanical_1797802871436.jpg';

export type WordCardBackdropTint = 'meadow' | 'amber' | 'sky' | 'red';
export type WordCardBackdropSize = 'sm' | 'md' | 'lg';
export type WordCardBackdropAlign = 'bottom-right' | 'center-right';

interface WordCardBackdropProps {
  /**
   * Optional word to render as an ultra-transparent diagonal serif letterpress print.
   * SAFETY RULE: Only pass `word` when the spelling is already visibly shown/revealed on screen.
   * Omit `word` (or pass `undefined`) during active spelling quiz prompts so the answer is never leaked.
   */
  word?: string;
  /** Optional Bee tier used to select a harmonious tint when `tint` is not explicitly provided. */
  tier?: BeeTier;
  /** Explicit semantic color tint (overrides `tier`). */
  tint?: WordCardBackdropTint;
  /** Scales the transparent letterpress word typography to suit compact, standard, or hero cards. */
  size?: WordCardBackdropSize;
  /** Vertical anchor for the letterpress word print. */
  align?: WordCardBackdropAlign;
  /** Enables gentle hover response when the parent card has the `group` class. */
  interactive?: boolean;
  /** Draws the subtle editorial hairline rule beneath the word print. */
  showUnderline?: boolean;
}

function resolveTint(tint?: WordCardBackdropTint, tier?: BeeTier): WordCardBackdropTint {
  if (tint) return tint;
  if (tier === 'two_bee') return 'amber';
  if (tier === 'three_bee') return 'sky';
  return 'meadow';
}

function getWordPrintTintClass(tint: WordCardBackdropTint, interactive: boolean): string {
  switch (tint) {
    case 'amber':
      return interactive
        ? 'text-[#B86E08]/[0.08] dark:text-[#FBBF24]/[0.07] group-hover:text-[#B86E08]/[0.12] dark:group-hover:text-[#FBBF24]/[0.10]'
        : 'text-[#B86E08]/[0.075] dark:text-[#FBBF24]/[0.065]';
    case 'sky':
      return interactive
        ? 'text-[#1F6899]/[0.08] dark:text-[#7DD3FC]/[0.07] group-hover:text-[#1F6899]/[0.12] dark:group-hover:text-[#7DD3FC]/[0.10]'
        : 'text-[#1F6899]/[0.075] dark:text-[#7DD3FC]/[0.065]';
    case 'red':
      return interactive
        ? 'text-[#A63A24]/[0.08] dark:text-[#FCA5A5]/[0.07] group-hover:text-[#A63A24]/[0.115] dark:group-hover:text-[#FCA5A5]/[0.095]'
        : 'text-[#A63A24]/[0.075] dark:text-[#FCA5A5]/[0.065]';
    case 'meadow':
    default:
      return interactive
        ? 'text-[#2A7D4F]/[0.075] dark:text-[#6EE7B7]/[0.065] group-hover:text-[#2A7D4F]/[0.11] dark:group-hover:text-[#6EE7B7]/[0.095]'
        : 'text-[#2A7D4F]/[0.07] dark:text-[#6EE7B7]/[0.06]';
  }
}

function getWordPrintSizeClass(word: string, size: WordCardBackdropSize): string {
  const len = word.trim().length;
  if (size === 'sm') {
    if (len <= 6) return 'text-[2.1rem] sm:text-[2.35rem]';
    if (len <= 10) return 'text-[1.75rem] sm:text-[1.95rem]';
    if (len <= 14) return 'text-[1.4rem] sm:text-[1.6rem]';
    return 'text-[1.15rem] sm:text-[1.3rem]';
  }
  if (size === 'lg') {
    if (len <= 6) return 'text-[3.5rem] sm:text-[4.6rem]';
    if (len <= 9) return 'text-[2.85rem] sm:text-[3.85rem]';
    if (len <= 13) return 'text-[2.35rem] sm:text-[3.1rem]';
    return 'text-[1.85rem] sm:text-[2.45rem]';
  }
  // Standard 'md' card size (matches Word Bank signature look)
  if (len <= 5) return 'text-[3.3rem]';
  if (len <= 8) return 'text-[2.7rem]';
  if (len <= 11) return 'text-[2.15rem]';
  if (len <= 15) return 'text-[1.75rem]';
  return 'text-[1.4rem]';
}

/**
 * Shared botanical watercolor stationery wash + ultra-transparent editorial letterpress word print.
 * Place inside a `relative overflow-hidden` card container and wrap foreground content in `relative z-10`.
 */
export const WordCardBackdrop: React.FC<WordCardBackdropProps> = ({
  word,
  tier,
  tint,
  size = 'md',
  align = 'bottom-right',
  interactive = false,
  showUnderline = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedTint = resolveTint(tint, tier);
  const trimmedWord = word?.trim() || '';

  return (
    <>
      {/* Layer 1: Whisper-light botanical watercolor stationery wash */}
      {!imgFailed && (
        <img
          src={wordbankCardBotanicalImg}
          alt=""
          aria-hidden="true"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            size === 'lg'
              ? 'opacity-[0.28] dark:opacity-[0.06]'
              : interactive
              ? 'opacity-[0.34] dark:opacity-[0.07] group-hover:opacity-[0.46] dark:group-hover:opacity-[0.11]'
              : 'opacity-[0.32] dark:opacity-[0.065]'
          }`}
        />
      )}

      {/* Layer 2: Ultra-transparent diagonal italic serif letterpress print of the word itself */}
      {trimmedWord && (
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none absolute inset-0 overflow-hidden flex justify-end ${
            align === 'center-right' ? 'items-center pr-3 sm:pr-5' : 'items-end pr-2.5 pb-1.5'
          }`}
        >
          <div
            className={`${
              align === 'center-right' ? '-rotate-[6deg]' : '-rotate-[7deg] translate-y-1'
            } flex flex-col items-end transition-all duration-200 ${
              interactive ? 'group-hover:scale-[1.03]' : ''
            } ${getWordPrintTintClass(resolvedTint, interactive)}`}
          >
            <span
              className={`font-serif italic font-bold tracking-[-0.03em] leading-none whitespace-nowrap ${getWordPrintSizeClass(
                trimmedWord,
                size
              )}`}
            >
              {trimmedWord}
            </span>
            {showUnderline && (
              <span
                className={`mt-1 h-[1.5px] bg-current opacity-55 rounded-full ${
                  size === 'sm' ? 'w-10' : size === 'lg' ? 'w-20' : 'w-16'
                }`}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
};
