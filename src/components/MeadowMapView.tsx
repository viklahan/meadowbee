import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Crown,
  Layers,
  Lock,
  MapPin,
  Mic,
  Play,
  Puzzle,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import type { BeeTier, PracticeMode, StageDefinition, WordEntry } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useWordBank } from '../hooks/useWordBank';
import { TIER_META } from '../data/badgesAndRanks';
import { EXPEDITION_MAP_ART, getStageMapCrop } from '../data/meadowMapArt';
import {
  getChaptersForTier,
  getDigitalGiftById,
  getStageBandStats,
  getStagesForTier,
  getStageWords,
  getTierComplexityBands,
  getTierCoverageStats,
  isStageUnlocked,
  STAGES_PER_BEE,
} from '../data/stagesAndGifts';
import { asmrAudio } from '../utils/asmrAudio';
import { SoftCardBackdrop } from './SoftCardBackdrop';
import { HelpTip, Tooltip } from './Tooltip';

interface MeadowMapViewProps {
  selectedTier: BeeTier | null;
  onSelectTier: (tier: BeeTier | null) => void;
  onStartStage: (stage: StageDefinition, mode: PracticeMode, words: WordEntry[]) => void;
}

const BEE_ORDER: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];

const BEE_EXPEDITION_META: Record<
  BeeTier,
  {
    expeditionName: string;
    subtitle: string;
    accent: string;
    darkAccent: string;
    softBg: string;
    darkSoftBg: string;
    border: string;
    darkBorder: string;
    buttonBg: string;
    buttonHover: string;
  }
> = {
  one_bee: {
    expeditionName: 'Clover Valley Expedition',
    subtitle: 'Friendly phonics to crisp everyday spelling across 5 sunny meadow chapters.',
    accent: '#2A7D4F',
    darkAccent: '#4ADE80',
    softBg: '#E8F5EC',
    darkSoftBg: '#162B20',
    border: '#C6E5D0',
    darkBorder: '#28543C',
    buttonBg: 'bg-[#2A7D4F] hover:bg-[#226640]',
    buttonHover: 'hover:border-[#2A7D4F] dark:hover:border-[#4ADE80]',
  },
  two_bee: {
    expeditionName: 'Honeybrook Ridge Expedition',
    subtitle: 'Multi-syllable trails, doubles, silent letters, and classical roots across 5 chapters.',
    accent: '#C27A0A',
    darkAccent: '#F5B82E',
    softBg: '#FEF5DF',
    darkSoftBg: '#2E2514',
    border: '#EFE0B8',
    darkBorder: '#5A461C',
    buttonBg: 'bg-[#C27A0A] hover:bg-[#A46608]',
    buttonHover: 'hover:border-[#E09114] dark:hover:border-[#F5B82E]',
  },
  three_bee: {
    expeditionName: 'Sunbeam Summit Expedition',
    subtitle: 'Championship vocabulary, scientific roots, and world loanwords across 5 summit chapters.',
    accent: '#1F6899',
    darkAccent: '#7DD3FC',
    softBg: '#E9F4FB',
    darkSoftBg: '#13283A',
    border: '#C4E0F2',
    darkBorder: '#264E6E',
    buttonBg: 'bg-[#1F6899] hover:bg-[#19547D]',
    buttonHover: 'hover:border-[#1F6899] dark:hover:border-[#7DD3FC]',
  },
};

export const MeadowMapView: React.FC<MeadowMapViewProps> = ({
  selectedTier,
  onSelectTier,
  onStartStage,
}) => {
  const { activeChild, progressMap } = useFamily();
  // Subscribe to live word bank updates so counts & complexity bands refresh when the 4,075-word list finishes loading.
  const wordBankState = useWordBank();
  const [selectedStage, setSelectedStage] = useState<StageDefinition | null>(null);
  const [selectedMode, setSelectedMode] = useState<PracticeMode>('voice_bee');
  const [lockedHint, setLockedHint] = useState<string | null>(null);

  useEffect(() => {
    if (!lockedHint) return;
    const t = window.setTimeout(() => setLockedHint(null), 3200);
    return () => window.clearTimeout(t);
  }, [lockedHint]);

  const stageStars = activeChild.stageStars || {};

  // Live overview stats for each of the 3 Bees (used on Bee Selector screen & switcher)
  const beeSummaries = useMemo(() => {
    return BEE_ORDER.map((tier) => {
      const stages = getStagesForTier(tier);
      const totalStars = stages.reduce((sum, s) => sum + (stageStars[s.id] || 0), 0);
      const clearedCount = stages.filter((s) => (stageStars[s.id] || 0) >= 1).length;
      const frontier =
        stages.find((s) => isStageUnlocked(s, stageStars) && (stageStars[s.id] || 0) === 0) ||
        stages[stages.length - 1];
      const coverage = getTierCoverageStats(tier, progressMap);
      return {
        tier,
        stages,
        totalStars,
        maxStars: stages.length * 3,
        clearedCount,
        totalStages: stages.length,
        frontier,
        coverage,
      };
    });
  }, [stageStars, progressMap, wordBankState.version]);

  const activeBeeData = useMemo(() => {
    if (!selectedTier) return null;
    const summary = beeSummaries.find((b) => b.tier === selectedTier)!;
    const chapters = getChaptersForTier(selectedTier);
    const bands = getTierComplexityBands(selectedTier);

    const chapterCards = chapters.map((chapter) => {
      const chapterStages = summary.stages.filter((s) => s.chapterNumber === chapter.chapterNumber);
      const chapterStars = chapterStages.reduce((sum, s) => sum + (stageStars[s.id] || 0), 0);
      const chapterUnlocked = isStageUnlocked(chapterStages[0], stageStars);

      let chapterWordsTotal = 0;
      let chapterWordsPracticed = 0;
      for (const s of chapterStages) {
        const bw = bands[s.complexityBand] || [];
        chapterWordsTotal += bw.length;
        for (const w of bw) {
          if ((progressMap[w.id]?.attempts || 0) > 0) chapterWordsPracticed++;
        }
      }

      return {
        chapter,
        chapterStages,
        chapterStars,
        chapterUnlocked,
        chapterWordsTotal,
        chapterWordsPracticed,
      };
    });

    return {
      summary,
      bands,
      chapterCards,
      meta: BEE_EXPEDITION_META[selectedTier],
    };
  }, [selectedTier, beeSummaries, stageStars, progressMap, wordBankState.version]);

  const selectedStageBandStats = useMemo(() => {
    if (!selectedStage) return null;
    return getStageBandStats(selectedStage, progressMap);
  }, [selectedStage, progressMap, wordBankState.version]);

  const handleSelectBee = (tier: BeeTier) => {
    asmrAudio.playHoneyPlop();
    setSelectedStage(null);
    setLockedHint(null);
    onSelectTier(tier);
  };

  const handleOpenStage = (stage: StageDefinition) => {
    const unlocked = isStageUnlocked(stage, stageStars);
    if (!unlocked) {
      asmrAudio.playGentleRetry();
      const prevStageNum = stage.number - 1;
      const prevChapter = Math.floor((prevStageNum - 1) / 5) + 1;
      const prevStageInChapter = ((prevStageNum - 1) % 5) + 1;
      setLockedHint(
        `Chapter ${stage.chapterNumber} Stage ${stage.stageInChapter} is locked. Earn at least 1 star on Chapter ${prevChapter} Stage ${prevStageInChapter} first!`
      );
      return;
    }
    asmrAudio.playHoneyPlop();
    setSelectedStage(stage);
    setSelectedMode(stage.isBoss ? 'voice_bee' : 'scramble');
  };

  const handleLaunch = () => {
    if (!selectedStage) return;
    asmrAudio.playWoodTap(4);
    const words = getStageWords(selectedStage, { progressMap });
    const stageToLaunch = selectedStage;
    setSelectedStage(null);
    onStartStage(stageToLaunch, selectedMode, words);
  };

  // ── Phase A: Bee Selection Screen ──────────────────────────────────────────────
  if (!selectedTier || !activeBeeData) {
    return (
      <div className="space-y-8">
        <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 sm:p-8 space-y-3">
          <SoftCardBackdrop variant="botanical" intensity="subtle" />
          <div className="relative z-10 text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
            MeadowBee · {activeChild.name}’s Spelling Adventure · 3 Bees · 5 Chapters × 5 Stages Each
          </div>
          <h1 className="relative z-10 font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
            Choose Your Bee Adventure
          </h1>
          <p className="relative z-10 text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed max-w-2xl">
            Pick One Bee, Two Bee, or Three Bee to explore 5 chapters of 5 stages made strictly from that Bee’s word list.
            Difficulty rises from Chapter 1 Stage 1 to Chapter 5 Stage 5, and every run shuffles fresh unseen words first so no word gets left behind.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {beeSummaries.map((item) => {
            const meta = BEE_EXPEDITION_META[item.tier];
            const tierInfo = TIER_META[item.tier];
            const mapArt = EXPEDITION_MAP_ART[item.tier];
            const isCurrentLevel = activeChild.activeTier === item.tier;
            const started = item.clearedCount > 0;

            const beeCardVariant =
              item.tier === 'one_bee' ? 'bouquet' : item.tier === 'two_bee' ? 'honey' : 'sky';

            return (
              <article
                key={item.tier}
                className={`group bg-white dark:bg-[#18251C] rounded-3xl overflow-hidden flex flex-col border transition-transform duration-150 hover:-translate-y-0.5 ${
                  isCurrentLevel
                    ? 'border-2 border-[#E09114] dark:border-[#F5B82E]'
                    : 'border-[#DCE5D5] dark:border-[#2D4234]'
                }`}
              >
                {/* Scenic Illustrated Expedition Map Preview Banner */}
                <div className="relative h-44 sm:h-48 overflow-hidden bg-[#E8F1E3] dark:bg-[#142219]">
                  <img
                    src={mapArt.imagePath}
                    alt={mapArt.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#111A14]/88 via-[#111A14]/30 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end gap-3.5">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 border-2 border-white/85 shadow-md bg-[#F2F6EC] dark:bg-[#203025]">
                      <img
                        src={tierInfo.badgeImage}
                        alt={`${tierInfo.label} badge`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-white/85">
                        <span>5 Chapters · {STAGES_PER_BEE} Stages</span>
                        {isCurrentLevel && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-[#FDE68A]">Current Level</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-2xl font-extrabold text-white leading-tight">
                        {tierInfo.label}
                      </h2>
                      <div className="text-xs font-medium text-white/85 truncate">
                        {meta.expeditionName}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="relative overflow-hidden flex-1 flex flex-col justify-between">
                  <SoftCardBackdrop variant={beeCardVariant} intensity="medium" interactive />
                  <div className="relative z-10 p-6 pb-0 space-y-5">
                    <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                      {meta.subtitle}
                    </p>

                    {/* Live Quantitative Progress (Zero-Pill, Tabular Numerals) */}
                    <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#516354] dark:text-[#A9BBA8]">Golden Stars</span>
                        <span className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums inline-flex items-center gap-1">
                          <Star
                            className="w-3.5 h-3.5 text-[#E09114]"
                            fill={item.totalStars > 0 ? 'currentColor' : 'none'}
                          />
                          {item.totalStars} / {item.maxStars}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#516354] dark:text-[#A9BBA8]">Stages Cleared</span>
                        <span className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                          {item.clearedCount} / {item.totalStages}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#516354] dark:text-[#A9BBA8]">Words Explored</span>
                          <span className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                            {item.coverage.practicedWords.toLocaleString()} / {item.coverage.totalWords.toLocaleString()} ({item.coverage.coveragePct}%)
                          </span>
                        </div>
                        <div
                          className="h-1.5 rounded-full bg-[#EDF3E7] dark:bg-[#24362A] overflow-hidden"
                          role="progressbar"
                          aria-valuenow={item.coverage.coveragePct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${tierInfo.label} word pool explored`}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(0, item.coverage.coveragePct))}%`,
                              backgroundColor: meta.accent,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 p-6 pt-5">
                    <button
                      type="button"
                      onClick={() => handleSelectBee(item.tier)}
                      className={`w-full py-3.5 px-4 min-h-[48px] rounded-xl text-white font-display font-bold text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap ${meta.buttonBg}`}
                    >
                      <span>
                        {started
                          ? `Continue Ch ${item.frontier.chapterNumber} · Stage ${item.frontier.stageInChapter}`
                          : `Enter ${tierInfo.label} Map`}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Phase B: Selected Bee's 5 Chapters × 5 Stages Adventure Map ────────────────
  const { summary, chapterCards, meta } = activeBeeData;
  const tierInfo = TIER_META[selectedTier];
  const expeditionArt = EXPEDITION_MAP_ART[selectedTier];

  const scrollToChapter = (chapterId: string) => {
    asmrAudio.playWoodTap(2);
    const el = document.getElementById(`chapter-${chapterId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-7">
      {lockedHint && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-40 max-w-sm w-[calc(100%-2rem)] px-4 py-3 rounded-xl bg-[#1C2B1E] text-[#FBFDF7] text-sm font-medium text-center shadow-lg"
        >
          {lockedHint}
        </div>
      )}

      {/* Bee Switcher Toolbar (Back to All Bees + Segmented Tier Selector) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            asmrAudio.playWoodTap(1);
            setSelectedStage(null);
            onSelectTier(null);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#203025] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#516354] dark:text-[#A9BBA8]" />
          <span>All Bees</span>
        </button>

        <div
          role="group"
          aria-label="Switch Bee Map"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EDF3E7] dark:bg-[#1C2B21] border border-[#DCE5D5] dark:border-[#2D4234]"
        >
          {BEE_ORDER.map((tier) => {
            const active = tier === selectedTier;
            return (
              <button
                key={tier}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) handleSelectBee(tier);
                }}
                className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#131E16] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                {TIER_META[tier].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Bee Expedition Header & Frontier CTA */}
      <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <SoftCardBackdrop
          variant={selectedTier === 'one_bee' ? 'bouquet' : selectedTier === 'two_bee' ? 'honey' : 'sky'}
          intensity="subtle"
        />
        <div className="relative z-10 flex items-start gap-4 max-w-2xl">
          <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-[#DCE5D5] dark:border-[#2D4234] bg-[#F2F6EC] dark:bg-[#203025] hidden sm:block">
            <img
              src={tierInfo.badgeImage}
              alt={`${tierInfo.label} emblem`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">
              {tierInfo.label} · {meta.expeditionName} · 5 Chapters · {STAGES_PER_BEE} Stages
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0] text-balance">
              {tierInfo.label} Adventure Map
            </h1>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
              <span className="font-mono font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                {summary.coverage.practicedWords.toLocaleString()} / {summary.coverage.totalWords.toLocaleString()}
              </span>{' '}
              {tierInfo.label} words explored ({summary.coverage.coveragePct}%) ·{' '}
              <span className="font-mono font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                {summary.coverage.unseenWords.toLocaleString()}
              </span>{' '}
              unseen words left — complete each stage to unlock its full-color storybook map card.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
          <div className="flex items-center gap-4 px-4 py-3 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
            <Tooltip content="Score 60% for 1★, 80% for 2★, or 100% for 3★ on every stage">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-[#E09114]" fill="currentColor" />
                <div>
                  <div className="font-mono text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-none">
                    {summary.totalStars} / {summary.maxStars}
                  </div>
                  <div className="text-[11px] text-[#8A5A0A] dark:text-[#FDE68A] mt-0.5">Golden Stars</div>
                </div>
              </div>
            </Tooltip>
            <div className="h-8 w-px bg-[#EFE0B8] dark:bg-[#5A461C]" />
            <div>
              <div className="font-mono text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-none">
                {summary.clearedCount} / {summary.totalStages}
              </div>
              <div className="text-[11px] text-[#8A5A0A] dark:text-[#FDE68A] mt-0.5">Stages Cleared</div>
            </div>
          </div>

          <Tooltip
            content={`Jump straight into Chapter ${summary.frontier.chapterNumber} Stage ${summary.frontier.stageInChapter}: ${summary.frontier.title}`}
          >
            <button
              type="button"
              onClick={() => handleOpenStage(summary.frontier)}
              className={`inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl text-white font-display font-bold text-sm transition-colors cursor-pointer whitespace-nowrap ${meta.buttonBg}`}
            >
              <Play className="w-4 h-4" fill="currentColor" />
              <span>
                Play Ch {summary.frontier.chapterNumber} · Stage {summary.frontier.stageInChapter}
              </span>
            </button>
          </Tooltip>
        </div>
      </section>

      {/* Interactive Illustrated Expedition Panorama Map */}
      <section
        aria-label={`${meta.expeditionName} illustrated overview map`}
        className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl overflow-hidden"
      >
        <div className="relative aspect-[16/9] max-h-[430px] w-full overflow-hidden bg-[#E8F1E3] dark:bg-[#142219]">
          <img
            src={expeditionArt.imagePath}
            alt={expeditionArt.alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#111A14]/55 via-transparent to-[#111A14]/20 pointer-events-none"
          />

          {/* Winding Storybook Trail Path */}
          <svg
            viewBox="0 0 1000 562"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path
              d={expeditionArt.trailPathD}
              fill="none"
              stroke="rgba(17, 26, 20, 0.45)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray="12 14"
            />
            <path
              d={expeditionArt.trailPathD}
              fill="none"
              stroke="rgba(255, 248, 225, 0.92)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray="12 14"
            />
          </svg>

          {/* 5 Interactive Chapter Landmark Pins */}
          {chapterCards.map(({ chapter, chapterStages, chapterUnlocked }) => {
            const landmark = expeditionArt.landmarks[chapter.chapterNumber - 1];
            const clearedInChapter = chapterStages.filter((s) => (stageStars[s.id] || 0) >= 1).length;
            const chapterComplete = clearedInChapter === chapterStages.length;
            const isFrontierChapter = summary.frontier.chapterNumber === chapter.chapterNumber;

            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => scrollToChapter(chapter.id)}
                style={{ left: `${landmark.pinX}%`, top: `${landmark.pinY}%` }}
                aria-label={`Jump to Chapter ${chapter.chapterNumber}: ${chapter.name} (${clearedInChapter} of ${chapterStages.length} stages cleared)`}
                className="group/pin absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white z-10"
              >
                <span
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center font-display font-extrabold text-xs sm:text-sm shadow-lg transition-transform duration-150 group-hover/pin:scale-110 ${
                    chapterComplete
                      ? 'bg-[#2A7D4F] border-white text-white'
                      : isFrontierChapter || chapterUnlocked
                      ? 'bg-[#E09114] border-white text-white'
                      : 'bg-[#1C2B1E]/85 border-white/75 text-white/80'
                  }`}
                >
                  {chapterComplete ? (
                    <Star className="w-4 h-4" fill="currentColor" />
                  ) : !chapterUnlocked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    chapter.chapterNumber
                  )}
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#111A14]/82 text-white text-[11px] font-display font-bold whitespace-nowrap shadow-sm">
                  Ch {chapter.chapterNumber} · {chapter.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Map Legend & Compass Footer */}
        <div className="px-5 py-3.5 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-wrap items-center justify-between gap-3 text-xs text-[#516354] dark:text-[#A9BBA8]">
          <div className="inline-flex items-center gap-2 font-medium text-[#1C2B1E] dark:text-[#F2F7F0]">
            <Compass className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E] shrink-0" />
            <span>Tap any chapter landmark on the map to jump directly to its 5 stages.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2A7D4F]" aria-hidden="true" />
              <span>Color Unlocked (Cleared)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E09114]" aria-hidden="true" />
              <span>Next Stop</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#8A988C]" aria-hidden="true" />
              <span>Grayed Until Cleared</span>
            </span>
          </div>
        </div>
      </section>

      {/* Five Progressive Chapters × Five Stages */}
      <div className="space-y-8">
        {chapterCards.map(
          ({
            chapter,
            chapterStages,
            chapterStars,
            chapterUnlocked,
            chapterWordsTotal,
            chapterWordsPracticed,
          }) => {
            const landmark = expeditionArt.landmarks[chapter.chapterNumber - 1];
            const clearedInChapter = chapterStages.filter((s) => (stageStars[s.id] || 0) >= 1).length;

            return (
              <section
                key={chapter.id}
                id={`chapter-${chapter.id}`}
                className="scroll-mt-24 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl overflow-hidden"
              >
                {/* Illustrated Chapter Scenic Banner */}
                <div className="relative h-36 sm:h-40 overflow-hidden bg-gradient-to-br from-[#DCE8D6] to-[#C8DAC2] dark:from-[#142219] dark:to-[#1E3125]">
                  <img
                    src={landmark.bannerImagePath}
                    alt={`${chapter.name} illustrated scenery`}
                    referrerPolicy="no-referrer"
                    style={{ objectPosition: landmark.bannerPosition }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className={`w-full h-full object-cover transition-all duration-500 ${
                      !chapterUnlocked
                        ? 'grayscale opacity-75'
                        : clearedInChapter === 0
                        ? 'grayscale-[35%]'
                        : 'grayscale-0'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#111A14]/90 via-[#111A14]/48 to-[#111A14]/20"
                  />
                  <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-end">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-[#FDE68A] mb-0.5 inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Chapter {chapter.chapterNumber} of 5 · {chapter.focusLabel}
                          </span>
                        </div>
                        <h2 className="font-display text-2xl sm:text-[26px] font-extrabold text-white leading-tight">
                          {chapter.name}
                        </h2>
                        <p className="text-xs text-white/85 mt-0.5 max-w-xl">{chapter.tagline}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-white/90 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Star
                            className="w-4 h-4 text-[#F5B82E]"
                            fill={chapterStars > 0 ? 'currentColor' : 'none'}
                          />
                          <span>
                            {chapterStars} / {chapterStages.length * 3} Stars
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-white/50">·</span>
                        <span>
                          {chapterWordsPracticed}/{chapterWordsTotal} words explored
                        </span>
                        {!chapterUnlocked && (
                          <>
                            <span aria-hidden="true" className="text-white/50">·</span>
                            <span className="inline-flex items-center gap-1 font-sans text-white/80">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Clear Ch {chapter.chapterNumber - 1} Boss</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5-Stage Illustrated Stepping-Stone Trail */}
                <div className="relative overflow-hidden p-5 sm:p-7">
                  <SoftCardBackdrop
                    variant={selectedTier === 'one_bee' ? 'bouquet' : selectedTier === 'two_bee' ? 'honey' : 'sky'}
                    intensity="subtle"
                  />
                  <div className="relative z-10">
                    <div
                      aria-hidden="true"
                      className="hidden lg:block absolute top-14 left-10 right-10 h-1.5 rounded-full bg-[#EDF3E7] dark:bg-[#24362A]"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 relative">
                      {chapterStages.map((stage, idx) => {
                        const stars = stageStars[stage.id] || 0;
                        const isCompleted = stars >= 1;
                        const unlocked = isStageUnlocked(stage, stageStars);
                        const isFrontier = summary.frontier.id === stage.id;
                        const bossGift = stage.bossGiftId ? getDigitalGiftById(stage.bossGiftId) : null;
                        const bandStats = getStageBandStats(stage, progressMap);
                        const stageCrop = getStageMapCrop(
                          selectedTier,
                          stage.chapterNumber,
                          stage.stageInChapter
                        );

                        return (
                          <div
                            key={stage.id}
                            className={`flex flex-col ${idx % 2 === 1 ? 'lg:mt-4' : ''}`}
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenStage(stage)}
                              aria-label={`Chapter ${stage.chapterNumber} Stage ${stage.stageInChapter}: ${stage.title}${
                                isCompleted ? ` (${stars} stars earned)` : unlocked ? ' (Ready to play)' : ' (Locked)'
                              }`}
                              className={`group text-left rounded-2xl overflow-hidden border transition-all duration-200 flex flex-col justify-between ${
                                isCompleted
                                  ? stage.isBoss
                                    ? 'bg-[#FFF9EB] dark:bg-[#2E2514]/85 border-[#E5C97B] dark:border-[#7A5D24] hover:border-[#E09114] hover:-translate-y-0.5 cursor-pointer shadow-xs'
                                    : `bg-white dark:bg-[#131E16] border-[#B7D9C1] dark:border-[#2E5D41] ${meta.buttonHover} hover:-translate-y-0.5 cursor-pointer shadow-xs`
                                  : unlocked
                                  ? isFrontier
                                    ? 'bg-[#F5F6F3] dark:bg-[#19211C] border-2 border-[#E09114] shadow-[0_6px_18px_rgba(224,145,20,0.14)] hover:-translate-y-0.5 cursor-pointer'
                                    : 'bg-[#F4F6F2] dark:bg-[#161E19] border-[#D7DFD3] dark:border-[#2C3A31] hover:border-[#9EB3A3] hover:-translate-y-0.5 cursor-pointer'
                                  : 'bg-[#F3F5F2] dark:bg-[#131B16] border-[#E1E6DE] dark:border-[#222E26] opacity-75 cursor-not-allowed'
                              }`}
                            >
                              {/* Unique Stage Illustrated Thumbnail (Grayed out until completed, blooms into color on clear) */}
                              <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-[#DCE6D7] to-[#C7D7C2] dark:from-[#1B2620] dark:to-[#24342B] border-b border-[#E5ECE0] dark:border-[#24362A]">
                                <img
                                  src={stageCrop.imagePath}
                                  alt={stageCrop.alt || `${stage.title} illustrated map scene`}
                                  referrerPolicy="no-referrer"
                                  style={{ objectPosition: stageCrop.objectPosition }}
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                  className={`w-full h-full object-cover transition-all duration-300 ${
                                    isCompleted
                                      ? 'grayscale-0 group-hover:scale-105'
                                      : unlocked
                                      ? 'grayscale opacity-80 group-hover:grayscale-[35%] group-hover:opacity-100 group-hover:scale-105'
                                      : 'grayscale opacity-60'
                                  }`}
                                />
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-0 bg-gradient-to-t from-[#111A14]/65 via-transparent to-[#111A14]/25"
                                />

                                {/* Top-Left Node Medallion */}
                                <div
                                  className={`absolute top-2.5 left-2.5 w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shadow-sm ${
                                    !unlocked
                                      ? 'bg-[#1C2B1E]/75 text-white/80'
                                      : isCompleted && stage.isBoss
                                      ? 'bg-[#E09114] text-white'
                                      : isCompleted
                                      ? 'bg-[#2A7D4F] text-white'
                                      : isFrontier
                                      ? 'bg-[#E09114] text-white'
                                      : 'bg-[#1C2B1E]/80 text-white'
                                  }`}
                                >
                                  {!unlocked ? (
                                    <Lock className="w-4 h-4" />
                                  ) : stage.isBoss ? (
                                    <Crown className="w-4 h-4" />
                                  ) : isCompleted ? (
                                    <CheckCircle2 className="w-4 h-4" />
                                  ) : (
                                    stage.stageInChapter
                                  )}
                                </div>

                                {/* Top-Right Star Cluster on Dark Scrim */}
                                <div
                                  className="absolute top-2.5 right-2.5 flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[#111A14]/72 backdrop-blur-[2px]"
                                  role="img"
                                  title="1 star = 60% right · 2 stars = 80% · 3 stars = every word right"
                                  aria-label={`${stars} of 3 stars`}
                                >
                                  {[1, 2, 3].map((n) => (
                                    <Star
                                      key={n}
                                      className={`w-3.5 h-3.5 ${
                                        n <= stars
                                          ? 'text-[#F5B82E]'
                                          : 'text-white/35'
                                      }`}
                                      fill={n <= stars ? 'currentColor' : 'none'}
                                    />
                                  ))}
                                </div>

                                {/* Bottom-Left Stage Label on Scrim */}
                                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-semibold text-white/95">
                                  <span className="truncate">
                                    {stage.isBoss
                                      ? stage.chapterNumber === 5
                                        ? `Stage ${stage.stageInChapter} · Grand Boss`
                                        : `Stage ${stage.stageInChapter} · Chapter Boss`
                                      : `Ch ${stage.chapterNumber} · Stage ${stage.stageInChapter}`}
                                  </span>
                                </div>
                              </div>

                              {/* Card Body */}
                              <div className="relative overflow-hidden p-3.5 flex-1 flex flex-col justify-between w-full">
                                <SoftCardBackdrop
                                  variant={
                                    stage.isBoss
                                      ? 'honey'
                                      : selectedTier === 'one_bee'
                                      ? 'bouquet'
                                      : selectedTier === 'two_bee'
                                      ? 'honey'
                                      : 'sky'
                                  }
                                  intensity="subtle"
                                />
                                <div className="relative z-10">
                                  <div
                                    className={`font-display text-sm font-bold leading-snug ${
                                      isCompleted
                                        ? 'text-[#1C2B1E] dark:text-[#F2F7F0]'
                                        : unlocked
                                        ? 'text-[#39463B] dark:text-[#CBD6CC]'
                                        : 'text-[#6A776C] dark:text-[#7E9181]'
                                    }`}
                                  >
                                    {stage.title}
                                  </div>
                                  {bandStats.totalInBand > 0 && (
                                    <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] mt-1 font-mono tabular-nums">
                                      {bandStats.unseenCount > 0
                                        ? `${bandStats.unseenCount} unseen`
                                        : 'Fresh shuffle'}
                                    </div>
                                  )}
                                </div>

                                <div className="relative z-10 mt-3 pt-2.5 border-t border-[#E6EFE0] dark:border-[#24362A] flex items-center justify-between text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                                  <span>
                                    {stage.wordCount}w · +{stage.firstClearBonus}
                                  </span>
                                  <span
                                    className={`font-sans font-semibold ${
                                      !unlocked
                                        ? 'text-[#7B8B7D] dark:text-[#8CA38D]'
                                        : isCompleted
                                        ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                                        : isFrontier
                                        ? 'text-[#C27A0A] dark:text-[#F5B82E]'
                                        : 'text-[#516354] dark:text-[#A9BBA8]'
                                    }`}
                                  >
                                    {!unlocked ? 'Locked' : isCompleted ? 'Replay' : 'Start'}
                                  </span>
                                </div>

                                {bossGift && (
                                  <div
                                    className={`relative z-10 mt-2 text-[11px] font-medium flex items-center gap-1 ${
                                      isCompleted
                                        ? 'text-[#8A5A0A] dark:text-[#FDE68A]'
                                        : 'text-[#6A776C] dark:text-[#8CA38D]'
                                    }`}
                                  >
                                    <Trophy className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Gift: {bossGift.name}</span>
                                  </div>
                                )}
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            );
          }
        )}
      </div>

      {/* Stage Launch Sheet Modal */}
      {selectedStage && (() => {
        const launchCrop = getStageMapCrop(
          selectedStage.tier,
          selectedStage.chapterNumber,
          selectedStage.stageInChapter
        );
        const launchCleared = (stageStars[selectedStage.id] || 0) >= 1;
        return (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedStage(null)}
        >
          <div
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#DCE5D5] dark:bg-[#2D4234] mx-auto mb-4" />

            {/* Scenic Stage Map Preview Banner */}
            <div className="relative h-32 sm:h-36 rounded-2xl overflow-hidden mb-5 bg-gradient-to-br from-[#DCE6D7] to-[#C7D7C2] dark:from-[#1B2620] dark:to-[#24342B] border border-[#DCE5D5] dark:border-[#2D4234]">
              <img
                src={launchCrop.imagePath}
                alt={launchCrop.alt || `${selectedStage.title} map artwork`}
                referrerPolicy="no-referrer"
                style={{ objectPosition: launchCrop.objectPosition }}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className={`w-full h-full object-cover ${
                  launchCleared ? 'grayscale-0' : 'grayscale-[45%]'
                }`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#111A14]/85 via-[#111A14]/30 to-transparent"
              />
              <button
                type="button"
                aria-label="Close stage sheet"
                onClick={() => setSelectedStage(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-[#111A14]/65 text-white hover:bg-[#111A14]/85 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute inset-x-0 bottom-0 p-4">
                <div className="text-xs font-semibold text-[#FDE68A]">
                  {TIER_META[selectedStage.tier].label} · Chapter {selectedStage.chapterNumber} ({selectedStage.chapter}) ·{' '}
                  {selectedStage.isBoss ? 'Boss Round' : `Stage ${selectedStage.stageInChapter}`}
                </div>
                <h3 className="font-display text-2xl font-extrabold text-white leading-tight mt-0.5">
                  {selectedStage.title}
                </h3>
              </div>
            </div>

            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] leading-relaxed mb-5">
              {selectedStage.description}
            </p>

            {/* Stage Rewards, Complexity Band & Fresh Shuffle Info */}
            <div className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] space-y-2.5 mb-5 text-xs text-[#516354] dark:text-[#A9BBA8]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Stage Length &amp; First-Clear Bonus
                </span>
                <span className="font-mono font-bold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                  {selectedStage.wordCount} words · +{selectedStage.firstClearBonus} pts
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span>Complexity Level</span>
                <span className="font-mono font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                  Band {selectedStage.complexityBand + 1} / {STAGES_PER_BEE}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span>Star Thresholds</span>
                <span className="font-mono tabular-nums">1★ ≥ 60% · 2★ ≥ 80% · 3★ = 100%</span>
              </div>

              {selectedStageBandStats && (
                <div className="flex items-start gap-2 pt-2 border-t border-[#DCE5D5] dark:border-[#2D4234] text-[#2A7D4F] dark:text-[#4ADE80] font-medium">
                  <Shuffle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    {selectedStageBandStats.unseenCount > 0
                      ? `${selectedStageBandStats.unseenCount} unseen ${TIER_META[selectedStage.tier].label} words waiting in Band ${selectedStage.complexityBand + 1} — shuffled fresh every run!`
                      : `All ${selectedStageBandStats.totalInBand} words in Band ${selectedStage.complexityBand + 1} explored — shuffling least-practiced words fresh!`}
                  </span>
                </div>
              )}

              {selectedStage.bossGiftId && (
                <div className="flex items-center gap-1.5 pt-1 text-[#8A5A0A] dark:text-[#FDE68A] font-semibold">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Grand Boss Gift: {getDigitalGiftById(selectedStage.bossGiftId)?.name} (Free for your Rewards Vault!)
                  </span>
                </div>
              )}
            </div>

            {/* Choose Game Mode for this Stage */}
            <div className="mb-6">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2.5">
                <span>Choose how to play this stage</span>
                <HelpTip
                  align="left"
                  text="All three modes count toward your stage Golden Stars! Voice Bee gives +5 bonus points per word and Boss Honey Shields."
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'voice_bee',
                      label: 'Voice Bee',
                      sub: '+5 bonus/word',
                      hint: 'Hear the word, then spell it out loud or tap the letter pad, just like a real bee.',
                      icon: <Mic className="w-4 h-4" />,
                    },
                    {
                      id: 'scramble',
                      label: 'Scramble',
                      sub: 'Wooden tiles',
                      hint: 'Put the mixed-up letter tiles in the right order.',
                      icon: <Puzzle className="w-4 h-4" />,
                    },
                    {
                      id: 'flashcards',
                      label: 'Flash Cards',
                      sub: 'Listen & type',
                      hint: 'Listen to the word and type it. Flip the card for clues.',
                      icon: <Layers className="w-4 h-4" />,
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    title={m.hint}
                    aria-pressed={selectedMode === m.id}
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      setSelectedMode(m.id);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors min-h-[68px] cursor-pointer ${
                      selectedMode === m.id
                        ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-2 border-[#E09114] text-[#1C2B1E] dark:text-[#F2F7F0]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:border-[#B6C7AC] dark:hover:border-[#496953]'
                    }`}
                  >
                    <div className="text-[#C27A0A] dark:text-[#F5B82E] mb-1">{m.icon}</div>
                    <div className="font-display text-xs font-bold text-[#1C2B1E] dark:text-[#F2F7F0] whitespace-nowrap">
                      {m.label}
                    </div>
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8]">{m.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunch}
              className="w-full py-3.5 min-h-[48px] rounded-xl bg-[#2A7D4F] text-white font-display font-bold text-base hover:bg-[#226640] transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {selectedStage.isBoss ? (
                <Crown className="w-5 h-5" />
              ) : (
                <Play className="w-4 h-4" fill="currentColor" />
              )}
              <span>
                {selectedStage.isBoss
                  ? `Enter Ch ${selectedStage.chapterNumber} Boss`
                  : `Start Ch ${selectedStage.chapterNumber} · Stage ${selectedStage.stageInChapter}`}
              </span>
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
