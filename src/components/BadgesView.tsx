import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Droplets,
  Film,
  Gift,
  HeartHandshake,
  IceCream,
  Lock,
  Music2,
  Palette,
  Sparkles,
  Star,
  Sticker,
  Trees,
} from 'lucide-react';
import type { GiftCategory, ParentRewardIcon } from '../types';
import { useFamily } from '../context/FamilyContext';
import { BADGE_DEFINITIONS, getMeadowRank, MEADOW_RANKS } from '../data/badgesAndRanks';
import { DIGITAL_GIFTS } from '../data/stagesAndGifts';
import { STICKER_PACK_COUNTS, type StickerPackId } from '../data/stickerPack';
import { asmrAudio } from '../utils/asmrAudio';
import { BadgeMedallion, CelebrationPetals } from './MeadowArtwork';
import { GiftIconSvg, ZinniaGardenShowcase } from './GiftArtwork';
import { StickerPackGiveaway } from './StickerPackGiveaway';
import { SoftCardBackdrop } from './SoftCardBackdrop';
import { HelpTip, Tooltip } from './Tooltip';
import rewardsVaultBannerImg from '../assets/images/rewards_vault_banner_1797802871625.jpg';
import rewardsFamilyMomentsImg from '../assets/images/rewards_family_moments_1797802872271.jpg';
import rewardsBadgesHallImg from '../assets/images/rewards_badges_hall_1797802872336.jpg';
import stickerMeadowHiveImg from '../assets/images/sticker_sunny_meadow_hive_1797622744501.jpg';
import badgeOneBeeImg from '../assets/images/badge_one_bee_sprout_1797311376702.jpg';
import badgeTwoBeeImg from '../assets/images/badge_two_bee_blossom_1797311374043.jpg';
import badgeThreeBeeImg from '../assets/images/badge_three_bee_crown_1797311374541.jpg';
import mascotZinniaImg from '../assets/images/mascot_barnaby_bee_1797311374723.jpg';

export type VaultSection = 'treasure' | 'family' | 'badges' | 'stickers';

const VAULT_SECTION_ART: Record<
  VaultSection,
  { src: string; alt: string; caption: string; fallbackGradient: string }
> = {
  treasure: {
    src: rewardsVaultBannerImg,
    alt: 'Open wooden meadow treasure chest filled with golden honeycomb coins, pastel slime jars, and starry microphones',
    caption: 'Meadow Treasure Chest · Collectibles & Zinnia Locker',
    fallbackGradient: 'from-[#E8F5EC] via-[#FEF5DF] to-[#F2F6EC]',
  },
  family: {
    src: rewardsFamilyMomentsImg,
    alt: 'Warm sunlit family meadow picnic with popcorn, storybooks, ice cream cones, watercolor paints, and golden stars',
    caption: 'Family Rewards · Real-World Celebrations Together',
    fallbackGradient: 'from-[#FEF5DF] via-[#FCECE8] to-[#E8F5EC]',
  },
  badges: {
    src: rewardsBadgesHallImg,
    alt: 'Sunlit wooden meadow pavilion displaying golden honeybee medallions, clover ribbons, and glowing firefly jars',
    caption: 'Meadow Hall of Honor · Ranks & Collectible Medallions',
    fallbackGradient: 'from-[#FEF5DF] via-[#E8F5EC] to-[#E9F4FB]',
  },
  stickers: {
    src: stickerMeadowHiveImg,
    alt: 'Sunny meadow hive surrounded by wildflowers and honeybees',
    caption: 'Sticker Studio · Printable MeadowBee & Holiday Packs',
    fallbackGradient: 'from-[#E9F4FB] via-[#E8F5EC] to-[#FEF5DF]',
  },
};

const RANK_ARTWORK_BY_NAME: Record<string, { src: string; alt: string }> = {
  'Clover Sprout': { src: badgeOneBeeImg, alt: 'Clover Sprout emblem' },
  'Pollen Scout': { src: badgeTwoBeeImg, alt: 'Pollen Scout blossom emblem' },
  'Honey Builder': { src: stickerMeadowHiveImg, alt: 'Honey Builder hive emblem' },
  'Sunbeam Scholar': { src: mascotZinniaImg, alt: 'Sunbeam Scholar Zinnia Bee emblem' },
  'Meadow Champion': { src: badgeThreeBeeImg, alt: 'Meadow Champion golden crown emblem' },
};

function renderParentRewardIcon(kind: ParentRewardIcon) {
  switch (kind) {
    case 'movie':
      return <Film className="w-5 h-5" />;
    case 'book':
      return <BookOpen className="w-5 h-5" />;
    case 'park':
      return <Trees className="w-5 h-5" />;
    case 'treat':
      return <IceCream className="w-5 h-5" />;
    case 'craft':
      return <Palette className="w-5 h-5" />;
    case 'slime':
      return <Droplets className="w-5 h-5" />;
    case 'kpop':
      return <Music2 className="w-5 h-5" />;
    default:
      return <Star className="w-5 h-5" />;
  }
}

export const BadgesView: React.FC<{
  initialSection?: VaultSection;
  initialStickerPack?: StickerPackId;
}> = ({ initialSection = 'treasure', initialStickerPack }) => {
  const {
    activeChild,
    availablePoints,
    progressMap,
    sessions,
    customRewards,
    rewardClaims,
    buyDigitalGift,
    toggleEquipGift,
    requestParentReward,
  } = useFamily();

  const [section, setSection] = useState<VaultSection>(initialSection);
  const [giftCategory, setGiftCategory] = useState<'all' | 'owned' | GiftCategory>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [celebrateBurst, setCelebrateBurst] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const triggerCelebration = (msg: string) => {
    setCelebrateBurst(true);
    setToastMsg(msg);
    window.setTimeout(() => setCelebrateBurst(false), 1400);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  const currentRank = getMeadowRank(activeChild.points);
  const unlockedBadgeSet = new Set(activeChild.unlockedBadgeIds);
  const ownedGiftSet = new Set(activeChild.ownedGiftIds);

  const enrichedBadges = BADGE_DEFINITIONS.map((badge) => {
    const currentVal = badge.getCurrentValue({
      child: activeChild,
      progressMap,
      sessions,
    });
    const unlocked = unlockedBadgeSet.has(badge.id) || currentVal >= badge.targetValue;
    const pct = Math.min(100, Math.round((currentVal / badge.targetValue) * 100));
    return { badge, currentVal, unlocked, pct };
  });

  const unlockedBadgeCount = enrichedBadges.filter((b) => b.unlocked).length;
  const visibleBadges = enrichedBadges.filter((b) => {
    if (badgeFilter === 'unlocked') return b.unlocked;
    if (badgeFilter === 'locked') return !b.unlocked;
    return true;
  });

  const visibleGifts = DIGITAL_GIFTS.filter((g) => {
    if (giftCategory === 'owned') return ownedGiftSet.has(g.id);
    if (giftCategory === 'all') return true;
    return g.category === giftCategory;
  });

  const childClaims = rewardClaims.filter((c) => c.childId === activeChild.id);
  const activeParentRewards = customRewards.filter((r) => r.active);

  const handleBuyGift = async (giftId: string, giftName: string) => {
    const ok = await buyDigitalGift(giftId);
    if (ok) {
      triggerCelebration(`Unlocked "${giftName}"! Stored safely in your Treasure Chest.`);
    }
  };

  const handleRequestFamilyReward = async (rewardId: string, title: string) => {
    const ok = await requestParentReward(rewardId);
    if (ok) {
      triggerCelebration(`Requested "${title}"! Ask a parent to approve it in the Parent Hub.`);
    }
  };

  return (
    <div className="space-y-7">
      <CelebrationPetals active={celebrateBurst} />

      {/* Top Rewards Vault Banner with Storybook Artwork & Spendable vs Lifetime Points */}
      <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl overflow-hidden">
        {/* Panoramic Storybook Artwork Strip */}
        <div
          className={`relative h-36 sm:h-48 lg:h-52 w-full overflow-hidden bg-gradient-to-r ${VAULT_SECTION_ART[section].fallbackGradient} dark:from-[#1B2C20] dark:via-[#263525] dark:to-[#18251C]`}
        >
          {!failedImages[`banner_${section}`] && (
            <img
              src={VAULT_SECTION_ART[section].src}
              alt={VAULT_SECTION_ART[section].alt}
              referrerPolicy="no-referrer"
              onError={() => markImageFailed(`banner_${section}`)}
              className="w-full h-full object-cover object-center transition-opacity duration-300"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
          />
          <div className="absolute bottom-3 left-5 sm:left-8 right-5 flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold text-white/95 drop-shadow-xs">
              {VAULT_SECTION_ART[section].caption}
            </span>
          </div>
        </div>

        <div className="relative overflow-hidden p-6 sm:p-8 space-y-6">
        <SoftCardBackdrop variant="botanical" intensity="subtle" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              MeadowBee · Part of Beuk Studio · {activeChild.name}’s Rewards Vault · {activeChild.ownedGiftIds.length} Gifts Stored · {unlockedBadgeCount} of {BADGE_DEFINITIONS.length} Badges
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
              Treasure Chest, Family Gifts &amp; Badges
            </h1>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1 max-w-2xl">
              Spend your Spelling Points on Slime Lab jars, K-Pop Studio collectibles, Zinnia’s costumes, meadow garden items, or real-world family prizes—your Meadow Rank and Lifetime Points always stay safe!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Tooltip content="Points ready to spend on Zinnia gifts or parent real-world rewards">
              <div className="relative overflow-hidden flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
                <SoftCardBackdrop variant="honey" intensity="vivid" />
                <Gift className="relative z-10 w-5 h-5 text-[#E09114]" />
                <div className="relative z-10">
                  <div className="text-[11px] font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Spendable Points</div>
                  <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-tight">
                    {availablePoints.toLocaleString()} pts
                  </div>
                </div>
              </div>
            </Tooltip>

            <Tooltip content="Your lifetime score determines your Meadow Rank and never drops when you shop">
              <div className="relative overflow-hidden flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
                <SoftCardBackdrop variant="bouquet" intensity="vivid" />
                <Star className="relative z-10 w-5 h-5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <div className="relative z-10">
                  <div className="text-[11px] font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Lifetime · {currentRank.name}</div>
                  <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-tight">
                    {activeChild.points.toLocaleString()} pts
                  </div>
                </div>
              </div>
            </Tooltip>
          </div>
        </div>

        {/* Vault Section Segmented Switcher */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDF3E7] dark:border-[#24362A]">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
            {(
              [
                { id: 'treasure', label: `Treasure Chest (${activeChild.ownedGiftIds.length}/${DIGITAL_GIFTS.length})`, icon: <Sparkles className="w-3.5 h-3.5" /> },
                { id: 'family', label: `Family Rewards (${activeParentRewards.length})`, icon: <HeartHandshake className="w-3.5 h-3.5" /> },
                { id: 'badges', label: `Badges & Ranks (${unlockedBadgeCount}/${BADGE_DEFINITIONS.length})`, icon: <Award className="w-3.5 h-3.5" /> },
                { id: 'stickers', label: `Sticker Giveaway (${STICKER_PACK_COUNTS.allPacksTotal})`, icon: <Sticker className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setSection(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  section === tab.id
                    ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {toastMsg && (
            <div className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] px-3.5 py-2 rounded-xl">
              {toastMsg}
            </div>
          )}
        </div>
        </div>
      </section>

      {/* SECTION 1: DIGITAL TREASURE CHEST & LOCKER */}
      {section === 'treasure' && (
        <div className="space-y-6">
          <ZinniaGardenShowcase
            childName={activeChild.name}
            equippedCostumeId={activeChild.equippedCostumeId}
            equippedGardenIds={activeChild.equippedGardenIds}
          />

          {/* Category Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Collectible Gifts &amp; Locker
              </h2>
              <HelpTip
                align="left"
                text="Buy Slime Lab jars, K-Pop collectibles, Zinnia costumes, or Garden items using Spendable Points. Spending never lowers your Meadow Rank!"
              />
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
              {(
                [
                  { id: 'all', label: 'All Gifts' },
                  { id: 'slime', label: 'Slime Lab' },
                  { id: 'kpop', label: 'K-Pop Studio' },
                  { id: 'costume', label: 'Zinnia Costumes' },
                  { id: 'garden', label: 'Meadow Garden' },
                  { id: 'sticker', label: 'Stickers' },
                  { id: 'owned', label: `My Locker (${activeChild.ownedGiftIds.length})` },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(1);
                    setGiftCategory(cat.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    giftCategory === cat.id
                      ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                      : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {visibleGifts.length === 0 ? (
            <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center text-sm text-[#516354] dark:text-[#A9BBA8]">
              <SoftCardBackdrop variant="honey" intensity="subtle" />
              <span className="relative z-10">
                Your Treasure Chest locker is waiting for its first gift! Earn Spelling Points or clear a Boss Stage on the Meadow Map to collect treasures.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleGifts.map((gift) => {
                const isOwned = ownedGiftSet.has(gift.id);
                const isWearable = gift.category === 'costume' || Boolean(gift.wearable);
                const isShelfItem =
                  !isWearable &&
                  (gift.category === 'garden' || gift.category === 'slime' || gift.category === 'kpop');
                const isEquipped = isWearable
                  ? activeChild.equippedCostumeId === gift.id
                  : isShelfItem
                  ? activeChild.equippedGardenIds.includes(gift.id)
                  : false;
                const canAfford = availablePoints >= gift.costPoints;
                const giftVariant =
                  gift.category === 'garden'
                    ? 'bouquet'
                    : gift.category === 'slime'
                    ? 'sky'
                    : gift.category === 'kpop'
                    ? 'sunbeam'
                    : 'honey';

                return (
                  <div
                    key={gift.id}
                    className={`group relative overflow-hidden bg-white dark:bg-[#18251C] rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-colors ${
                      isEquipped
                        ? 'border-2 border-[#2A7D4F]'
                        : isOwned
                        ? 'border-[#E5C97B] dark:border-[#7A5D24]'
                        : 'border-[#DCE5D5] dark:border-[#2D4234]'
                    }`}
                  >
                    <SoftCardBackdrop variant={giftVariant} intensity="medium" interactive />
                    <div className="relative z-10 flex items-start gap-4">
                      <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: gift.softBg }}
                      >
                        <GiftIconSvg giftId={gift.id} className="w-12 h-12" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">
                          {gift.category === 'costume'
                            ? 'Zinnia Costume'
                            : gift.category === 'garden'
                            ? 'Meadow Garden'
                            : gift.category === 'slime'
                            ? 'Slime Lab Collectible'
                            : gift.category === 'kpop'
                            ? gift.wearable
                              ? 'K-Pop Studio · Wearable'
                              : 'K-Pop Studio Collectible'
                            : 'Sticker Book'}
                          {gift.unlockStageId ? ' · Free on Boss Clear' : ''}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug">
                          {gift.name}
                        </h3>
                        <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                          {gift.description}
                        </p>
                      </div>
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-3 pt-3 border-t border-[#EDF3E7] dark:border-[#24362A]">
                      <span className="font-mono text-xs font-bold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                        {isOwned ? 'Stored in Locker' : `${gift.costPoints} pts`}
                      </span>

                      {isOwned ? (
                        gift.category === 'sticker' ? (
                          <button
                            type="button"
                            onClick={() => asmrAudio.playSuccessChime(3)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] text-xs font-semibold hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] cursor-pointer whitespace-nowrap"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Tap Chime</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void toggleEquipGift(gift.id)}
                            className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isEquipped
                                ? 'bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] border border-[#A7D7B8] dark:border-[#2E6246] hover:bg-[#D8EEDF] dark:hover:bg-[#214834]'
                                : 'bg-[#2A7D4F] text-white hover:bg-[#226640]'
                            }`}
                          >
                            {isEquipped
                              ? isWearable
                                ? 'Wearing (Take Off)'
                                : 'On Shelf (Remove)'
                              : isWearable
                              ? 'Wear on Zinnia'
                              : 'Display on Shelf'}
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => void handleBuyGift(gift.id, gift.name)}
                          className="px-4 py-2 min-h-[40px] rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {canAfford ? 'Unlock Gift' : `Need ${gift.costPoints - availablePoints} more`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: PARENT REAL-WORLD REWARDS STORE & CLAIM LOCKER */}
      {section === 'family' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Family Real-World Rewards Store
                </h2>
                <HelpTip
                  align="left"
                  text="When a child taps Request Reward, points are reserved on a ticket until a parent approves delivery or refunds the points inside Parent Hub."
                />
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
                Redeem Spelling Points for special family moments. Parents can customize rewards and approve requests inside the Parent Hub.
              </p>
            </div>
          </div>

          {activeParentRewards.length === 0 ? (
            <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center text-sm text-[#516354] dark:text-[#A9BBA8]">
              <SoftCardBackdrop variant="bouquet" intensity="subtle" />
              <span className="relative z-10">
                No family rewards are listed yet. Parents can add custom real-world rewards in the Parent Hub!
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeParentRewards.map((reward, idx) => {
                const canAfford = availablePoints >= reward.costPoints;
                const rewardVariant = idx % 3 === 0 ? 'honey' : idx % 3 === 1 ? 'bouquet' : 'sunbeam';
                return (
                  <div
                    key={reward.id}
                    className="group relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <SoftCardBackdrop variant={rewardVariant} intensity="medium" interactive />
                    <div className="relative z-10 flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center shrink-0">
                        {renderParentRewardIcon(reward.iconKind)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug">
                          {reward.title}
                        </h3>
                        {reward.description && (
                          <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                            {reward.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-3 pt-3 border-t border-[#EDF3E7] dark:border-[#24362A]">
                      <span className="font-mono text-sm font-bold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                        {reward.costPoints.toLocaleString()} pts
                      </span>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => void handleRequestFamilyReward(reward.id, reward.title)}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {canAfford ? 'Request Reward' : `Need ${reward.costPoints - availablePoints} more`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Child's Claimed & Pending Family Rewards Locker */}
          <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-4">
            <SoftCardBackdrop variant="botanical" intensity="subtle" />
            <h3 className="relative z-10 font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              {activeChild.name}’s Family Reward Tickets &amp; History
            </h3>
            {childClaims.length === 0 ? (
              <p className="relative z-10 text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A] rounded-xl p-5 text-center">
                No family rewards requested yet. When {activeChild.name} redeems a reward above, the ticket will appear right here!
              </p>
            ) : (
              <div className="relative z-10 divide-y divide-[#EDF3E7] dark:divide-[#24362A]">
                {childClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{claim.rewardTitle}</div>
                      <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
                        {claim.costPoints} pts · {new Date(claim.createdAtMs).toLocaleDateString()}
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        claim.status === 'approved'
                          ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                          : claim.status === 'pending'
                          ? 'text-[#C27A0A] dark:text-[#F5B82E]'
                          : 'text-[#7B8B7D] dark:text-[#8CA38D]'
                      }`}
                    >
                      {claim.status === 'approved' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                      <span>
                        {claim.status === 'approved'
                          ? 'Approved & Delivered'
                          : claim.status === 'pending'
                          ? 'Waiting for Parent'
                          : 'Refunded'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 3: BADGES & MEADOW RANKS */}
      {section === 'badges' && (
        <div className="space-y-6">
          {/* Meadow Rank Journey */}
          <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6">
            <SoftCardBackdrop variant="sky" intensity="subtle" />
            <h2 className="relative z-10 font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-4">
              Meadow Rank Ladder
            </h2>
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-5 gap-3">
              {MEADOW_RANKS.map((rank) => {
                const reached = activeChild.points >= rank.minPoints;
                const isCurrent = rank.name === currentRank.name;
                const rankArt = RANK_ARTWORK_BY_NAME[rank.name];
                const rankKey = `rank_${rank.name}`;
                return (
                  <div
                    key={rank.name}
                    className={`relative overflow-hidden p-4 rounded-2xl border transition-colors flex flex-col gap-2.5 ${
                      isCurrent
                        ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114]'
                        : reached
                        ? 'bg-[#E8F5EC]/60 dark:bg-[#152E21]/75 border-[#C6E5D0] dark:border-[#28543C]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234]'
                    }`}
                  >
                    <SoftCardBackdrop
                      variant={isCurrent ? 'honey' : reached ? 'bouquet' : 'sky'}
                      intensity="medium"
                    />
                    <div className="relative z-10 flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                        {rank.minPoints}+ pts
                      </span>
                      {reached ? (
                        <CheckCircle2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#8A998C] dark:text-[#8CA38D]" />
                      )}
                    </div>
                    {rankArt && !failedImages[rankKey] && (
                      <div
                        className={`relative z-10 w-14 h-14 rounded-2xl overflow-hidden border shrink-0 ${
                          isCurrent
                            ? 'border-[#E09114] ring-2 ring-[#E09114]/25'
                            : reached
                            ? 'border-[#A7D7B8] dark:border-[#2E6246]'
                            : 'border-[#DCE5D5] dark:border-[#2D4234]'
                        }`}
                      >
                        <img
                          src={rankArt.src}
                          alt={rankArt.alt}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => markImageFailed(rankKey)}
                          className={`w-full h-full object-cover transition-all ${
                            reached ? '' : 'grayscale opacity-50'
                          }`}
                        />
                      </div>
                    )}
                    <div className="relative z-10">
                      <div className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{rank.name}</div>
                      <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-snug">{rank.tagline}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Collectible Medallions Filter + Grid */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#E09114]" />
              <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Collectible Medallions
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
              {(
                [
                  { id: 'all', label: `All (${BADGE_DEFINITIONS.length})` },
                  { id: 'unlocked', label: `Earned (${unlockedBadgeCount})` },
                  { id: 'locked', label: `To Unlock (${BADGE_DEFINITIONS.length - unlockedBadgeCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    setBadgeFilter(tab.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    badgeFilter === tab.id
                      ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                      : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleBadges.length === 0 ? (
            <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center">
              <SoftCardBackdrop variant="sky" intensity="subtle" />
              <p className="relative z-10 text-sm text-[#516354] dark:text-[#A9BBA8]">
                Spell a few words in the Voice Spelling Bee or advance on the Meadow Map to unlock your first badge!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleBadges.map(({ badge, currentVal, unlocked, pct }) => (
                <div
                  key={badge.id}
                  onClick={() => asmrAudio.playHoneyPlop()}
                  className={`group relative overflow-hidden p-5 rounded-2xl border bg-white dark:bg-[#18251C] flex items-start gap-4 transition-colors cursor-pointer ${
                    unlocked ? 'border-[#E5C97B] dark:border-[#7A5D24]' : 'border-[#DCE5D5] dark:border-[#2D4234]'
                  }`}
                >
                  <SoftCardBackdrop variant={unlocked ? 'honey' : 'sky'} intensity="medium" interactive />
                  <div className="relative z-10 shrink-0">
                    <BadgeMedallion badge={badge} unlocked={unlocked} size="md" />
                  </div>
                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                        {badge.title}
                      </h3>
                      {unlocked && <CheckCircle2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />}
                    </div>
                    <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                      {badge.description}
                    </p>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums mb-1">
                        <span>{unlocked ? 'Unlocked' : 'Progress'}</span>
                        <span>
                          {Math.min(currentVal, badge.targetValue)} / {badge.targetValue}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            unlocked ? 'bg-[#E09114]' : 'bg-[#2A7D4F]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: FREE CHARACTER, MEADOW & CHRISTMAS STICKER PACK GIVEAWAY */}
      {section === 'stickers' && (
        <StickerPackGiveaway
          defaultRecipientName={activeChild.name}
          initialPack={initialStickerPack}
          variant="embedded"
        />
      )}
    </div>
  );
};
