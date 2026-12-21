import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Printer,
  Shapes,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import type { BeeTier, WordEntry } from '../types';
import { TIER_META } from '../data/badgesAndRanks';
import { OFFICIAL_LIST_INFO, type getWordBankCoverageStats } from '../data/wordBank';
import { STAGES_PER_BEE } from '../data/stagesAndGifts';
import { asmrAudio } from '../utils/asmrAudio';
import type { FamilyTogetherAnalytics } from '../utils/familyAnalytics';
import { ChildAvatarIcon } from './MeadowArtwork';
import { SoftCardBackdrop } from './SoftCardBackdrop';
import { WordCardBackdrop } from './WordCardBackdrop';
import { Tooltip } from './Tooltip';

type CoverageStats = ReturnType<typeof getWordBankCoverageStats>;

interface ParentTogetherOverviewProps {
  familyAnalytics: FamilyTogetherAnalytics;
  activeKidModeChildId: string;
  tierCounts: Record<BeeTier, number>;
  coverageStats: CoverageStats;
  familyEditsCount: number;
  patternActionNote: string | null;
  onInspectChild: (childId: string) => void;
  onAddKid: () => void;
  onToggleFocusWord: (childId: string, wordId: string) => Promise<void>;
  onFocusPatternForAll: (patternShortLabel: string, recommendedWords: WordEntry[]) => Promise<void>;
  onPrintPatternSheet: (payload: { title: string; subtitle: string; words: WordEntry[] }) => void;
}

export const ParentTogetherOverview: React.FC<ParentTogetherOverviewProps> = ({
  familyAnalytics,
  activeKidModeChildId,
  tierCounts,
  coverageStats,
  familyEditsCount,
  patternActionNote,
  onInspectChild,
  onAddKid,
  onToggleFocusWord,
  onFocusPatternForAll,
  onPrintPatternSheet,
}) => {
  const { perChild, totals, weeklyStacked, trickyWords, patternInsights } = familyAnalytics;
  const maxDayPoints = Math.max(50, ...weeklyStacked.map((d) => d.totalPoints));
  const hasAnyWeeklyActivity = weeklyStacked.some((d) => d.totalPoints > 0 || d.totalWords > 0);

  // Selected day for crisp breakdown readout on hover or tap (defaults to most recent active day)
  const defaultDayKey =
    [...weeklyStacked].reverse().find((d) => d.totalPoints > 0)?.key ??
    weeklyStacked[weeklyStacked.length - 1]?.key ??
    '';
  const [selectedDayKey, setSelectedDayKey] = useState<string>(defaultDayKey);
  const inspectedDay =
    weeklyStacked.find((d) => d.key === selectedDayKey) ||
    weeklyStacked[weeklyStacked.length - 1];

  return (
    <div className="space-y-4">
      {/* 1. Side-by-Side Kid Comparison Grid */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Side-by-Side Kid Progress ({perChild.length})
            </h3>
          </div>
          {perChild.length < 2 ? (
            <button
              type="button"
              onClick={onAddKid}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] hover:underline cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add another kid to compare side by side</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
              Color dots match each child’s slice in the 7-day chart below
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {perChild.map((snap, idx) => {
            const { child, color, rank, stageStats } = snap;
            const isKidModeActive = child.id === activeKidModeChildId;
            const todayGoalPct = Math.min(
              100,
              Math.round((snap.todayWordsCompleted / Math.max(1, child.dailyGoal)) * 100)
            );
            const backdropVariant = idx % 3 === 0 ? 'bouquet' : idx % 3 === 1 ? 'honey' : 'sky';

            return (
              <div
                key={child.id}
                className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <SoftCardBackdrop variant={backdropVariant} intensity="subtle" />

                <div className="relative z-10 flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ChildAvatarIcon avatarId={child.avatarId} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color.barLight }}
                          aria-hidden="true"
                        />
                        <span className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                          {child.name}
                        </span>
                        <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8] shrink-0">
                          · Age {child.age}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] truncate mt-0.5">
                        {TIER_META[child.activeTier].shortLabel} · {rank.name}
                        {isKidModeActive ? ' · In Kid Mode' : ''}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      asmrAudio.playWoodTap(2);
                      onInspectChild(child.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#2A7D4F] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Inspect</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                {/* 4-cell tabular stat strip */}
                <div className="relative z-10 grid grid-cols-4 divide-x divide-[#EDF3E7] dark:divide-[#24362A] border-y border-[#EDF3E7] dark:border-[#24362A] py-2">
                  <div className="pr-2">
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8]">Points</div>
                    <div className="font-mono text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {child.points.toLocaleString()}
                    </div>
                  </div>
                  <div className="px-2">
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8]">Mastered</div>
                    <div className="font-mono text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {snap.masteredTotal}
                    </div>
                  </div>
                  <div className="px-2">
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8]">Accuracy</div>
                    <div className="font-mono text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {snap.accuracyPct !== null ? `${snap.accuracyPct}%` : '—'}
                    </div>
                  </div>
                  <div className="pl-2">
                    <div className="text-[10px] text-[#516354] dark:text-[#A9BBA8]">Stages</div>
                    <div className="font-mono text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {stageStats.stagesCleared}/{stageStats.totalStages}
                    </div>
                  </div>
                </div>

                {/* Today's Goal Progress & Streak */}
                <div className="relative z-10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                    <span className="font-mono tabular-nums">
                      Today: {snap.todayWordsCompleted}/{child.dailyGoal} words
                    </span>
                    <span className="font-mono tabular-nums">
                      {child.streakDays}d streak · {stageStats.totalStars}★ · {snap.weeklyMinutes}m/wk
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(snap.todayWordsCompleted > 0 ? 6 : 0, todayGoalPct)}%`,
                        backgroundColor: color.barLight,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Main 12-Column Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Color-Coded 7-Day Activity + Combined Tricky Words */}
        <div className="lg:col-span-7 space-y-4">
          {/* Color-Coded Stacked 7-Day Activity Chart */}
          <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
            <SoftCardBackdrop variant="sunbeam" intensity="subtle" />

            <div className="relative z-10 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  7-Day Family Spelling Activity
                </h3>
                <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                  Combined daily points stacked by child · tap or hover any day for details
                </p>
              </div>
              <div className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                +{totals.weeklyPoints.toLocaleString()} pts · {totals.weeklyWords} words · Goal{' '}
                {totals.combinedDailyGoal}/day
              </div>
            </div>

            {/* Child Color Legend (color always paired with child name) */}
            <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
              {perChild.map((snap) => (
                <button
                  key={snap.child.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    onInspectChild(snap.child.id);
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: snap.color.barLight }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    {snap.child.name}
                  </span>
                  <span className="font-mono tabular-nums">+{snap.weeklyPoints}</span>
                </button>
              ))}
            </div>

            {/* 7-Day Stacked Bar Chart */}
            <div className="relative z-10 grid grid-cols-7 gap-2.5 items-end h-32 pt-2">
              {weeklyStacked.map((day) => {
                const totalHeightPct =
                  day.totalPoints > 0
                    ? Math.max(16, Math.round((day.totalPoints / maxDayPoints) * 100))
                    : 8;
                const activeSegments = day.segments.filter((seg) => seg.points > 0);
                const isSelected = inspectedDay?.key === day.key;
                const tooltipText =
                  activeSegments.length > 0
                    ? `${day.label}: +${day.totalPoints} pts (${activeSegments
                        .map((s) => `${s.name} +${s.points}`)
                        .join(', ')})`
                    : `${day.label}: 0 pts`;

                return (
                  <button
                    key={day.key}
                    type="button"
                    onMouseEnter={() => setSelectedDayKey(day.key)}
                    onFocus={() => setSelectedDayKey(day.key)}
                    onClick={() => setSelectedDayKey(day.key)}
                    title={tooltipText}
                    aria-label={tooltipText}
                    className="flex flex-col items-center justify-end h-full gap-1 cursor-pointer focus:outline-none group"
                  >
                    <span
                      className={`font-mono text-[10px] font-semibold tabular-nums ${
                        isSelected
                          ? 'text-[#1C2B1E] dark:text-[#F2F7F0]'
                          : 'text-[#516354] dark:text-[#A9BBA8]'
                      }`}
                    >
                      {day.totalPoints > 0 ? `+${day.totalPoints}` : '0'}
                    </span>
                    <div className="w-full max-w-[38px] flex-1 flex items-end">
                      {activeSegments.length > 0 ? (
                        <div
                          className={`w-full rounded-t-md overflow-hidden flex flex-col-reverse transition-opacity ${
                            isSelected ? 'ring-2 ring-[#2A7D4F]/60 dark:ring-[#4ADE80]/60' : ''
                          }`}
                          style={{ height: `${totalHeightPct}%` }}
                        >
                          {activeSegments.map((seg) => {
                            const segSharePct = Math.max(
                              10,
                              Math.round((seg.points / Math.max(1, day.totalPoints)) * 100)
                            );
                            return (
                              <div
                                key={seg.childId}
                                className="w-full border-t border-white/25 first:border-t-0"
                                style={{
                                  height: `${segSharePct}%`,
                                  backgroundColor: seg.color.barLight,
                                }}
                              />
                            );
                          })}
                        </div>
                      ) : (
                        <div
                          className={`w-full rounded-t-md bg-[#EDF3E7] dark:bg-[#24362A] ${
                            isSelected ? 'ring-1 ring-[#B6C7AC] dark:ring-[#496953]' : ''
                          }`}
                          style={{ height: `${totalHeightPct}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        isSelected
                          ? 'text-[#1C2B1E] dark:text-[#F2F7F0] font-semibold'
                          : 'text-[#516354] dark:text-[#A9BBA8]'
                      }`}
                    >
                      {day.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Breakdown Footer */}
            <div className="relative z-10 pt-2.5 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
              {!hasAnyWeeklyActivity ? (
                <span>No practice rounds logged across the family in the last 7 days yet.</span>
              ) : inspectedDay ? (
                <>
                  <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    {inspectedDay.label} ({inspectedDay.key}) · +{inspectedDay.totalPoints} pts ·{' '}
                    {inspectedDay.totalWords} {inspectedDay.totalWords === 1 ? 'word' : 'words'}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono tabular-nums">
                    {inspectedDay.segments.map((seg) => (
                      <span key={seg.childId} className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color.barLight }}
                          aria-hidden="true"
                        />
                        <span>
                          {seg.name} +{seg.points} ({seg.words}w)
                        </span>
                      </span>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {/* Combined Words to Practice Together */}
          <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
            <SoftCardBackdrop variant="botanical" intensity="subtle" />
            <div className="relative z-10 flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
              <div>
                <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Words to Practice Together
                </h3>
                <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                  Missed or in-progress words across all kids — shared tricky words rise to the top
                </p>
              </div>
              {trickyWords.length > 0 && (
                <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                  {trickyWords.length} active
                </span>
              )}
            </div>

            {trickyWords.length === 0 ? (
              <p className="relative z-10 py-3 px-3.5 text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 rounded-xl border border-[#EDF3E7] dark:border-[#24362A]">
                No tricky words logged yet across any child. Missed or in-progress words appear here automatically with each child’s accuracy.
              </p>
            ) : (
              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {trickyWords.map((item) => {
                  const allAffectedPinned = item.byChild.every((c) => c.isPinned);
                  const somePinned = item.byChild.some((c) => c.isPinned);
                  return (
                    <div
                      key={item.wordId}
                      className="group relative overflow-hidden rounded-xl border border-[#DCE5D5] dark:border-[#2D4234] bg-[#FBFDF7] dark:bg-[#131E16] px-3.5 py-2.5 hover:border-[#B6C7AC] dark:hover:border-[#496953] transition-colors space-y-2"
                    >
                      <WordCardBackdrop
                        word={item.word}
                        tier={item.tier}
                        size="sm"
                        align="center-right"
                        interactive
                        showUnderline={false}
                      />

                      <div className="relative z-10 flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                            {item.word}
                          </div>
                          <div className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                            {TIER_META[item.tier].shortLabel} · {item.combinedAccuracyPct}% ·{' '}
                            {item.totalAttempts} {item.totalAttempts === 1 ? 'try' : 'tries'}
                          </div>
                        </div>

                        <Tooltip
                          content={
                            allAffectedPinned
                              ? `Unpin "${item.word}" for ${item.byChild.map((c) => c.name).join(' & ')}`
                              : `Pin "${item.word}" into ${item.byChild.map((c) => c.name).join(' & ')}’s Daily List`
                          }
                        >
                          <button
                            type="button"
                            onClick={async () => {
                              asmrAudio.playWoodTap(2);
                              const targets = allAffectedPinned
                                ? item.byChild
                                : item.byChild.filter((c) => !c.isPinned);
                              for (const c of targets) {
                                await onToggleFocusWord(c.childId, item.wordId);
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap ${
                              allAffectedPinned
                                ? 'bg-[#FEF5DF]/95 dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] border border-[#EFE0B8] dark:border-[#5A461C]'
                                : somePinned
                                ? 'bg-[#FEF5DF]/65 dark:bg-[#2E2514]/70 text-[#8A5A0A] dark:text-[#FDE68A] border border-[#EFE0B8] dark:border-[#5A461C]'
                                : 'bg-white/95 dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F]'
                            }`}
                          >
                            <Star
                              className="w-3 h-3"
                              fill={allAffectedPinned ? 'currentColor' : 'none'}
                            />
                            <span>
                              {allAffectedPinned
                                ? 'Pinned'
                                : item.byChild.length > 1
                                ? 'Pin All'
                                : 'Pin'}
                            </span>
                          </button>
                        </Tooltip>
                      </div>

                      {/* Clean unboxed per-child attribution row */}
                      <div className="relative z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#516354] dark:text-[#A9BBA8] border-t border-[#EDF3E7] dark:border-[#24362A] pt-1.5">
                        {item.byChild.map((c) => (
                          <button
                            key={c.childId}
                            type="button"
                            onClick={() => {
                              asmrAudio.playWoodTap(1);
                              void onToggleFocusWord(c.childId, item.wordId);
                            }}
                            title={`Click to ${c.isPinned ? 'unpin' : 'pin'} "${item.word}" for ${c.name}`}
                            className="inline-flex items-center gap-1 hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: c.color.barLight }}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#1C2B1E] dark:text-[#F2F7F0]">
                              {c.name}
                            </span>
                            <span className="font-mono tabular-nums">{c.accuracyPct}%</span>
                            {c.isPinned && (
                              <Star
                                className="w-2.5 h-2.5 text-[#E09114]"
                                fill="currentColor"
                                aria-label={`Pinned for ${c.name}`}
                              />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Combined Bee Tier & Meadow Map Stage Mastery + Word Bank Coverage */}
        <div className="lg:col-span-5 space-y-4">
          {/* Combined Bee Tier & Stage Mastery */}
          <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-4">
            <SoftCardBackdrop variant="bouquet" intensity="subtle" />

            {/* Part A: Bee Tier Word Mastery */}
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Combined Tier Mastery
                </h3>
                <span className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                  {totals.uniqueMasteredTotal} unique · {totals.masteredTotal} total
                </span>
              </div>

              <div className="space-y-3">
                {(['one_bee', 'two_bee', 'three_bee'] as BeeTier[]).map((tier) => {
                  const uniqueCount = familyAnalytics.tierMasteredUnique[tier];
                  const cumulativeCount = familyAnalytics.tierMasteredCumulative[tier];
                  const total = tierCounts[tier];
                  const pct = Math.min(100, Math.round((uniqueCount / Math.max(1, total)) * 100));
                  const meta = TIER_META[tier];

                  return (
                    <div key={tier} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                          {meta.label}
                        </span>
                        <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                          {uniqueCount} / {total.toLocaleString()} ({pct}%)
                          {perChild.length > 1 && cumulativeCount !== uniqueCount
                            ? ` · ${cumulativeCount} total`
                            : ''}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(uniqueCount > 0 ? 2 : 0, pct)}%`,
                            backgroundColor: meta.accentColor,
                          }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
                        {perChild.map((snap) => (
                          <span key={snap.child.id} className="inline-flex items-center gap-1">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: snap.color.barLight }}
                              aria-hidden="true"
                            />
                            <span>
                              {snap.child.name} {snap.tierMastered[tier]}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Part B: Meadow Map Stage Mastery */}
            <div className="relative z-10 pt-3.5 border-t border-[#EDF3E7] dark:border-[#24362A] space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <h4 className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    Meadow Map Stage Mastery
                  </h4>
                </div>
                <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                  {totals.uniqueStagesCleared}/{totals.totalStagesAvailable} unique ·{' '}
                  {totals.totalStarsEarned}★
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                {(['one_bee', 'two_bee', 'three_bee'] as BeeTier[]).map((tier) => {
                  const uniqueStages = familyAnalytics.tierStagesUnique[tier];
                  const meta = TIER_META[tier];
                  return (
                    <div
                      key={tier}
                      className="px-2.5 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]"
                    >
                      <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] truncate">
                        {meta.shortLabel}
                      </div>
                      <div className="font-mono font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                        {uniqueStages}/{STAGES_PER_BEE}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
                {perChild.map((snap) => (
                  <span key={snap.child.id} className="inline-flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: snap.color.barLight }}
                      aria-hidden="true"
                    />
                    <span>
                      {snap.child.name}: {snap.stageStats.stagesCleared}/{snap.stageStats.totalStages}{' '}
                      ({snap.stageStats.totalStars}★)
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Compact Word Bank Coverage */}
          <div className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
            <SoftCardBackdrop variant="sky" intensity="subtle" />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
                <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Word Bank Coverage
                </h3>
              </div>
              {familyEditsCount > 0 && (
                <span className="font-mono text-[11px] font-semibold text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                  {familyEditsCount} family edits
                </span>
              )}
            </div>

            <div className="relative z-10 grid grid-cols-2 gap-2 text-xs">
              <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Total Words</div>
                <div className="font-mono font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                  {coverageStats.total.toLocaleString()}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">1 · 2 · 3 Bee</div>
                <div className="font-mono font-bold text-xs text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-0.5">
                  {coverageStats.byTier.one_bee} · {coverageStats.byTier.two_bee} ·{' '}
                  {coverageStats.byTier.three_bee}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Definitions</div>
                <div className="font-mono font-bold text-sm text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                  {coverageStats.withDefinition.toLocaleString()}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Real Sentences</div>
                <div className="font-mono font-bold text-sm text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                  {coverageStats.withSentence.toLocaleString()}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Word Histories</div>
                <div className="font-mono font-bold text-sm text-[#2A7D4F] dark:text-[#4ADE80] tabular-nums">
                  {coverageStats.withHistory.toLocaleString()}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#FBFDF7]/90 dark:bg-[#131E16]/90 border border-[#EDF3E7] dark:border-[#24362A]">
                <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Studio Audio</div>
                <div className="font-mono font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                  {coverageStats.withAudioUrl.toLocaleString()}
                </div>
              </div>
            </div>

            <p className="relative z-10 text-[11px] text-[#516354] dark:text-[#A9BBA8] leading-snug">
              {coverageStats.officialCount > 0
                ? `Official ${OFFICIAL_LIST_INFO?.year || ''} Words of the Champions (${coverageStats.officialCount.toLocaleString()} words) is loaded. Missing clues are never fabricated.`
                : 'Sign in with Google above to unlock the 4,075-word Official Words of the Champions list.'}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Combined 2-Column Spelling Pattern Insights Across All Kids */}
      <section className="relative overflow-hidden bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 space-y-3">
        <SoftCardBackdrop variant="sky" intensity="subtle" />
        <div className="relative z-10 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Shapes className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Family Spelling Pattern Insights (All Kids)
            </h3>
          </div>
          <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
            7 pattern families · weighted across all attempts · shows — until practiced
          </span>
        </div>

        {patternActionNote && (
          <div className="relative z-10 px-3 py-2 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">
            {patternActionNote}
          </div>
        )}

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {patternInsights.map((item) => {
            const statusStyle =
              item.status === 'needs_focus'
                ? 'text-[#A63A24] dark:text-[#FCA5A5]'
                : item.status === 'building'
                ? 'text-[#9A5F08] dark:text-[#FDE68A]'
                : item.status === 'strong'
                ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                : 'text-[#516354] dark:text-[#A9BBA8]';

            return (
              <div
                key={item.family.id}
                className="px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                    <span className="font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      {item.family.label}
                    </span>
                    <span className={`font-semibold ${statusStyle}`}>· {item.statusLabel}</span>
                    <span className="font-mono font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                      {item.accuracyPct !== null ? `${item.accuracyPct}%` : '—'}
                    </span>
                    {item.totalAttempts > 0 && (
                      <span className="text-[11px] font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                        ({item.totalCorrect}/{item.totalAttempts})
                      </span>
                    )}
                  </div>

                  {/* Per-child mini accuracy readouts */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
                    {item.byChild.map((c) => (
                      <span key={c.childId} className="inline-flex items-center gap-1">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.color.barLight }}
                          aria-hidden="true"
                        />
                        <span>
                          {c.name} {c.accuracyPct !== null ? `${c.accuracyPct}%` : '—'}
                        </span>
                      </span>
                    ))}
                  </div>

                  <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] truncate">
                    {item.trickyWords.length > 0
                      ? `Tricky: ${item.trickyWords.map((w) => w.word).join(', ')}`
                      : item.family.description}
                  </div>
                </div>

                {item.recommendedWords.length > 0 && (
                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    <Tooltip content={`Pin ${item.family.shortLabel} focus words for all kids`}>
                      <button
                        type="button"
                        onClick={() =>
                          void onFocusPatternForAll(item.family.shortLabel, item.recommendedWords)
                        }
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#E09114] cursor-pointer whitespace-nowrap"
                      >
                        <Star className="w-3 h-3 text-[#E09114]" />
                        <span>Focus All</span>
                      </button>
                    </Tooltip>
                    <Tooltip content={`Print family ${item.family.label} drill sheet`}>
                      <button
                        type="button"
                        onClick={() => {
                          asmrAudio.playPaperFlip();
                          onPrintPatternSheet({
                            title: `Family ${item.family.label} Drill Sheet`,
                            subtitle: `${item.recommendedWords.length} targeted practice words for all kids`,
                            words: item.recommendedWords,
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:border-[#2A7D4F] cursor-pointer whitespace-nowrap"
                      >
                        <Printer className="w-3 h-3 text-[#2A7D4F] dark:text-[#4ADE80]" />
                        <span>Print</span>
                      </button>
                    </Tooltip>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
