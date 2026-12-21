import React, { useState } from 'react';
import honeyGoldBg from '../assets/images/card_bg_honey_gold_1797846924630.jpg';
import wildflowerBouquetBg from '../assets/images/card_bg_wildflower_bouquet_1797846926014.jpg';
import sunbeamStreakBg from '../assets/images/card_bg_sunbeam_streak_1797846926636.jpg';
import skyStarlightBg from '../assets/images/card_bg_sky_starlight_1797846925295.jpg';
import botanicalWashBg from '../assets/images/wordbank_card_botanical_1797802871436.jpg';

export type SoftCardVariant = 'honey' | 'bouquet' | 'sunbeam' | 'sky' | 'botanical';

interface SoftCardBackdropProps {
  /** Thematic watercolor stationery wash matching the card's role. */
  variant: SoftCardVariant;
  /**
   * Controls prominence of the watercolor wash while keeping dark/light typography WCAG AA legible:
   * - `vivid`: KPI cards & primary stat tiles (Spelling Points, Today's Bouquet, Meadow Streak, Meadow Rank)
   * - `medium`: Standard feature, reward, badge, level, and callout cards
   * - `subtle`: Dense panels, control bars, and container cards with nested children
   */
  intensity?: 'subtle' | 'medium' | 'vivid';
  /** Anchor focal edge of the watercolor motifs (`right` keeps left-aligned copy crisp & airy). */
  position?: 'right' | 'center';
  /** Adds a gentle scale/opacity bloom when the parent card has `group`. */
  interactive?: boolean;
}

const VARIANT_IMAGE: Record<SoftCardVariant, string> = {
  honey: honeyGoldBg,
  bouquet: wildflowerBouquetBg,
  sunbeam: sunbeamStreakBg,
  sky: skyStarlightBg,
  botanical: botanicalWashBg,
};

/**
 * The 4 newly painted stationery washes already have bright ivory negative space on the left/center
 * and soft motifs on the right edge, so they stay airy even at higher opacity. The botanical wash
 * has foliage across a wider area, so we tune it more delicately.
 */
const OPACITY_BY_INTENSITY: Record<'subtle' | 'medium' | 'vivid', { stationery: string; botanical: string }> = {
  subtle: {
    stationery: 'opacity-[0.42] dark:opacity-[0.07]',
    botanical: 'opacity-[0.20] dark:opacity-[0.05]',
  },
  medium: {
    stationery: 'opacity-[0.68] dark:opacity-[0.10]',
    botanical: 'opacity-[0.28] dark:opacity-[0.07]',
  },
  vivid: {
    stationery: 'opacity-[0.88] dark:opacity-[0.13]',
    botanical: 'opacity-[0.36] dark:opacity-[0.09]',
  },
};

const TINT_VEIL: Record<SoftCardVariant, string> = {
  honey:
    'from-white/82 via-white/45 to-[#FEF5DF]/10 dark:from-[#18251C]/92 dark:via-[#18251C]/80 dark:to-[#2E2514]/45',
  bouquet:
    'from-white/82 via-white/45 to-[#E8F5EC]/10 dark:from-[#18251C]/92 dark:via-[#18251C]/80 dark:to-[#152E21]/45',
  sunbeam:
    'from-white/82 via-white/45 to-[#FCECE8]/10 dark:from-[#18251C]/92 dark:via-[#18251C]/80 dark:to-[#331B18]/45',
  sky:
    'from-white/82 via-white/45 to-[#E9F4FB]/10 dark:from-[#18251C]/92 dark:via-[#18251C]/80 dark:to-[#152836]/45',
  botanical:
    'from-white/88 via-white/58 to-[#F2F6EC]/20 dark:from-[#18251C]/94 dark:via-[#18251C]/84 dark:to-[#18251C]/62',
};

/**
 * Shared decorative watercolor stationery background for non-word cards across MeadowBee
 * (KPI tiles like Spelling Points & Today's Bouquet, rewards, badges, mini-game bodies,
 * adventure chapters, and Parent Hub cards).
 *
 * Parent card MUST include `relative overflow-hidden`, and foreground content should use
 * `relative z-10` so copy sits crisply above the soft stationery wash.
 */
export const SoftCardBackdrop: React.FC<SoftCardBackdropProps> = ({
  variant,
  intensity = 'medium',
  position = 'right',
  interactive = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const isBotanical = variant === 'botanical';
  const opacityClass = isBotanical
    ? OPACITY_BY_INTENSITY[intensity].botanical
    : OPACITY_BY_INTENSITY[intensity].stationery;

  const hoverClass = interactive
    ? 'transition-transform duration-300 ease-out group-hover:scale-[1.03]'
    : '';

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
      {!imgFailed && (
        <img
          src={VARIANT_IMAGE[variant]}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover ${
            position === 'center' ? 'object-center' : 'object-right'
          } ${opacityClass} ${hoverClass}`}
        />
      )}
      <div className={`absolute inset-0 bg-gradient-to-r ${TINT_VEIL[variant]}`} />
    </div>
  );
};
