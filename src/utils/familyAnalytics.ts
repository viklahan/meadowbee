import type {
  BeeTier,
  ChildProfile,
  MeadowRank,
  PracticeSession,
  WordEntry,
  WordProgress,
} from '../types';
import { getMeadowRank, getTodayDateKey } from '../data/badgesAndRanks';
import { MEADOW_STAGES, STAGES_PER_BEE } from '../data/stagesAndGifts';
import { getDueReviewWords } from './spacedRepetition';
import {
  analyzeChildPatternInsights,
  PATTERN_FAMILIES,
  type PatternFamilyMeta,
  type PatternInsight,
  type PatternInsightStatus,
} from './spellingPatterns';

export interface ChildSeriesColor {
  id: string;
  label: string;
  barLight: string;
  barDark: string;
  textLight: string;
  textDark: string;
}

export const CHILD_SERIES_COLORS: readonly ChildSeriesColor[] = [
  {
    id: 'emerald',
    label: 'Meadow Emerald',
    barLight: '#2A7D4F',
    barDark: '#4ADE80',
    textLight: '#1E613C',
    textDark: '#86EFAC',
  },
  {
    id: 'honey',
    label: 'Honeycomb Gold',
    barLight: '#E09114',
    barDark: '#F5B82E',
    textLight: '#9A5F08',
    textDark: '#FDE68A',
  },
  {
    id: 'sky',
    label: 'Sky Cornflower',
    barLight: '#1F6899',
    barDark: '#60A5FA',
    textLight: '#1B557E',
    textDark: '#93C5FD',
  },
  {
    id: 'berry',
    label: 'Berry Terracotta',
    barLight: '#C8553D',
    barDark: '#FB923C',
    textLight: '#9A3823',
    textDark: '#FDBA74',
  },
  {
    id: 'lavender',
    label: 'Lavender Thistle',
    barLight: '#7C5CBF',
    barDark: '#C084FC',
    textLight: '#5B3F96',
    textDark: '#D8B4FE',
  },
  {
    id: 'teal',
    label: 'Teal Brook',
    barLight: '#1E847F',
    barDark: '#2DD4BF',
    textLight: '#15605C',
    textDark: '#5EEAD4',
  },
];

export function getChildSeriesColor(index: number): ChildSeriesColor {
  return CHILD_SERIES_COLORS[Math.abs(index) % CHILD_SERIES_COLORS.length];
}

export interface DaySlot {
  key: string;
  label: string;
}

export function getLast7DateKeys(now: Date = new Date()): DaySlot[] {
  const days: DaySlot[] = [];
  const weekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    days.push({ key, label: weekdayFmt.format(d) });
  }
  return days;
}

export interface ChildTierStageStat {
  cleared: number;
  total: number;
  stars: number;
  maxStars: number;
}

export interface ChildStageStats {
  stagesCleared: number;
  totalStages: number;
  totalStars: number;
  maxStars: number;
  byTier: Record<BeeTier, ChildTierStageStat>;
}

export interface ChildAnalyticsSnapshot {
  child: ChildProfile;
  color: ChildSeriesColor;
  rank: MeadowRank;
  masteredTotal: number;
  totalAttempts: number;
  totalCorrect: number;
  accuracyPct: number | null;
  dueReviewCount: number;
  tierMastered: Record<BeeTier, number>;
  stageStats: ChildStageStats;
  todayWordsCompleted: number;
  weeklySeries: Array<{ key: string; label: string; points: number; words: number }>;
  weeklyPoints: number;
  weeklyWords: number;
  weeklyMinutes: number;
  sessionsCount: number;
  trickyWords: WordProgress[];
  patternInsights: PatternInsight[];
}

export interface TogetherDaySegment {
  childId: string;
  name: string;
  color: ChildSeriesColor;
  points: number;
  words: number;
}

export interface TogetherDayBreakdown {
  key: string;
  label: string;
  totalPoints: number;
  totalWords: number;
  segments: TogetherDaySegment[];
}

export interface TogetherTrickyWordChild {
  childId: string;
  name: string;
  color: ChildSeriesColor;
  attempts: number;
  correctCount: number;
  accuracyPct: number;
  isPinned: boolean;
}

export interface TogetherTrickyWord {
  wordId: string;
  word: string;
  tier: BeeTier;
  totalAttempts: number;
  totalCorrect: number;
  combinedAccuracyPct: number;
  byChild: TogetherTrickyWordChild[];
}

export interface TogetherPatternInsightChild {
  childId: string;
  name: string;
  color: ChildSeriesColor;
  accuracyPct: number | null;
  totalAttempts: number;
  totalCorrect: number;
}

export interface TogetherPatternInsight {
  family: PatternFamilyMeta;
  totalAttempts: number;
  totalCorrect: number;
  accuracyPct: number | null;
  status: PatternInsightStatus;
  statusLabel: string;
  trickyWords: WordEntry[];
  recommendedWords: WordEntry[];
  byChild: TogetherPatternInsightChild[];
}

export interface FamilyTogetherAnalytics {
  perChild: ChildAnalyticsSnapshot[];
  byChildId: Record<string, ChildAnalyticsSnapshot>;
  totals: {
    points: number;
    masteredTotal: number;
    uniqueMasteredTotal: number;
    totalAttempts: number;
    totalCorrect: number;
    accuracyPct: number | null;
    dueReviewCount: number;
    totalBadges: number;
    longestStreak: number;
    activeStreaksCount: number;
    weeklyMinutes: number;
    weeklyPoints: number;
    weeklyWords: number;
    sessionsCount: number;
    totalStagesCleared: number;
    uniqueStagesCleared: number;
    totalStagesAvailable: number;
    totalStarsEarned: number;
    maxPossibleStarsFamily: number;
    combinedDailyGoal: number;
    todayWordsCompleted: number;
  };
  tierMasteredCumulative: Record<BeeTier, number>;
  tierMasteredUnique: Record<BeeTier, number>;
  tierStagesUnique: Record<BeeTier, number>;
  tierStagesCumulative: Record<BeeTier, number>;
  weeklyStacked: TogetherDayBreakdown[];
  trickyWords: TogetherTrickyWord[];
  patternInsights: TogetherPatternInsight[];
}

const VALID_STAGES_BY_TIER: Record<BeeTier, string[]> = {
  one_bee: MEADOW_STAGES.filter((s) => s.tier === 'one_bee').map((s) => s.id),
  two_bee: MEADOW_STAGES.filter((s) => s.tier === 'two_bee').map((s) => s.id),
  three_bee: MEADOW_STAGES.filter((s) => s.tier === 'three_bee').map((s) => s.id),
};

export const TOTAL_MEADOW_STAGES = MEADOW_STAGES.length; // 75

export function computeChildStageStats(stageStars: Record<string, number> = {}): ChildStageStats {
  const tiers: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  const byTier = {} as Record<BeeTier, ChildTierStageStat>;
  let stagesCleared = 0;
  let totalStars = 0;

  for (const tier of tiers) {
    const ids = VALID_STAGES_BY_TIER[tier];
    let cleared = 0;
    let stars = 0;
    for (const stageId of ids) {
      const s = Math.min(3, Math.max(0, Number(stageStars[stageId] || 0)));
      if (s > 0) {
        cleared += 1;
        stars += s;
      }
    }
    byTier[tier] = {
      cleared,
      total: ids.length || STAGES_PER_BEE,
      stars,
      maxStars: (ids.length || STAGES_PER_BEE) * 3,
    };
    stagesCleared += cleared;
    totalStars += stars;
  }

  return {
    stagesCleared,
    totalStages: TOTAL_MEADOW_STAGES,
    totalStars,
    maxStars: TOTAL_MEADOW_STAGES * 3,
    byTier,
  };
}

export function computeChildAnalytics(
  child: ChildProfile,
  progressMap: Record<string, WordProgress>,
  sessions: PracticeSession[],
  wordBank: WordEntry[],
  days: DaySlot[],
  colorIndex: number,
  todayKey: string = getTodayDateKey()
): ChildAnalyticsSnapshot {
  const progressValues = Object.values(progressMap || {});
  const masteredTotal = progressValues.filter((p) => p.status === 'mastered').length;
  const totalAttempts = progressValues.reduce((sum, p) => sum + p.attempts, 0);
  const totalCorrect = progressValues.reduce(
    (sum, p) => sum + Math.min(p.correctCount, p.attempts),
    0
  );
  const accuracyPct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

  const tierMastered: Record<BeeTier, number> = {
    one_bee: progressValues.filter((p) => p.tier === 'one_bee' && p.status === 'mastered').length,
    two_bee: progressValues.filter((p) => p.tier === 'two_bee' && p.status === 'mastered').length,
    three_bee: progressValues.filter((p) => p.tier === 'three_bee' && p.status === 'mastered').length,
  };

  const dayPointsMap: Record<string, number> = {};
  const dayWordsMap: Record<string, number> = {};
  let weeklySeconds = 0;
  let weeklyPoints = 0;
  let weeklyWords = 0;

  const validKeySet = new Set(days.map((d) => d.key));
  for (const s of sessions || []) {
    if (validKeySet.has(s.dateKey)) {
      dayPointsMap[s.dateKey] = (dayPointsMap[s.dateKey] || 0) + s.pointsEarned;
      dayWordsMap[s.dateKey] = (dayWordsMap[s.dateKey] || 0) + s.wordsPracticed;
      weeklySeconds += s.durationSec;
      weeklyPoints += s.pointsEarned;
      weeklyWords += s.wordsPracticed;
    }
  }

  const weeklySeries = days.map((d) => ({
    ...d,
    points: dayPointsMap[d.key] || 0,
    words: dayWordsMap[d.key] || 0,
  }));

  const trickyWords = progressValues
    .filter((p) => p.attempts > p.correctCount || p.status === 'practicing')
    .sort((a, b) => {
      const aAcc = a.correctCount / Math.max(1, a.attempts);
      const bAcc = b.correctCount / Math.max(1, b.attempts);
      return aAcc - bAcc || b.attempts - a.attempts;
    })
    .slice(0, 12);

  const stageStats = computeChildStageStats(child.stageStars);
  const todayWordsCompleted =
    child.dailyCompletedDate === todayKey ? child.dailyCompletedWordIds.length : 0;

  return {
    child,
    color: getChildSeriesColor(colorIndex),
    rank: getMeadowRank(child.points),
    masteredTotal,
    totalAttempts,
    totalCorrect,
    accuracyPct,
    dueReviewCount: getDueReviewWords(progressMap || {}).length,
    tierMastered,
    stageStats,
    todayWordsCompleted,
    weeklySeries,
    weeklyPoints,
    weeklyWords,
    weeklyMinutes: Math.max(0, Math.round(weeklySeconds / 60)),
    sessionsCount: (sessions || []).length,
    trickyWords,
    patternInsights: analyzeChildPatternInsights(progressMap || {}, wordBank),
  };
}

function classifyPatternStatus(accuracyPct: number | null): {
  status: PatternInsightStatus;
  statusLabel: string;
} {
  if (accuracyPct === null) {
    return { status: 'unpracticed', statusLabel: 'Not Practiced Yet' };
  }
  if (accuracyPct < 70) {
    return { status: 'needs_focus', statusLabel: 'Needs Focus' };
  }
  if (accuracyPct < 88) {
    return { status: 'building', statusLabel: 'Building' };
  }
  return { status: 'strong', statusLabel: 'Strong' };
}

export function computeFamilyTogetherAnalytics(
  children: ChildProfile[],
  allProgressByChild: Record<string, Record<string, WordProgress>>,
  allSessionsByChild: Record<string, PracticeSession[]>,
  wordBank: WordEntry[],
  days: DaySlot[] = getLast7DateKeys(),
  todayKey: string = getTodayDateKey()
): FamilyTogetherAnalytics {
  const perChild: ChildAnalyticsSnapshot[] = children.map((child, idx) =>
    computeChildAnalytics(
      child,
      allProgressByChild[child.id] || {},
      allSessionsByChild[child.id] || [],
      wordBank,
      days,
      idx,
      todayKey
    )
  );

  const byChildId: Record<string, ChildAnalyticsSnapshot> = {};
  for (const snap of perChild) {
    byChildId[snap.child.id] = snap;
  }

  // Unique mastered words across the whole family (overall & per tier)
  const uniqueMasteredAll = new Set<string>();
  const uniqueMasteredByTier: Record<BeeTier, Set<string>> = {
    one_bee: new Set(),
    two_bee: new Set(),
    three_bee: new Set(),
  };

  // Unique stages cleared across the family (overall & per tier)
  const uniqueStagesAll = new Set<string>();
  const uniqueStagesByTier: Record<BeeTier, Set<string>> = {
    one_bee: new Set(),
    two_bee: new Set(),
    three_bee: new Set(),
  };

  const tierMasteredCumulative: Record<BeeTier, number> = {
    one_bee: 0,
    two_bee: 0,
    three_bee: 0,
  };
  const tierStagesCumulative: Record<BeeTier, number> = {
    one_bee: 0,
    two_bee: 0,
    three_bee: 0,
  };

  let points = 0;
  let masteredTotal = 0;
  let totalAttempts = 0;
  let totalCorrect = 0;
  let dueReviewCount = 0;
  let totalBadges = 0;
  let longestStreak = 0;
  let activeStreaksCount = 0;
  let weeklySecondsTotal = 0;
  let weeklyPoints = 0;
  let weeklyWords = 0;
  let sessionsCount = 0;
  let totalStagesCleared = 0;
  let totalStarsEarned = 0;
  let combinedDailyGoal = 0;
  let todayWordsCompleted = 0;

  const validDayKeys = new Set(days.map((d) => d.key));

  for (const snap of perChild) {
    const child = snap.child;
    points += child.points;
    masteredTotal += snap.masteredTotal;
    totalAttempts += snap.totalAttempts;
    totalCorrect += snap.totalCorrect;
    dueReviewCount += snap.dueReviewCount;
    totalBadges += child.unlockedBadgeIds.length;
    if (child.streakDays > longestStreak) longestStreak = child.streakDays;
    if (child.streakDays > 0) activeStreaksCount += 1;
    weeklyPoints += snap.weeklyPoints;
    weeklyWords += snap.weeklyWords;
    sessionsCount += snap.sessionsCount;
    totalStagesCleared += snap.stageStats.stagesCleared;
    totalStarsEarned += snap.stageStats.totalStars;
    combinedDailyGoal += child.dailyGoal;
    todayWordsCompleted += snap.todayWordsCompleted;

    for (const s of allSessionsByChild[child.id] || []) {
      if (validDayKeys.has(s.dateKey)) {
        weeklySecondsTotal += s.durationSec;
      }
    }

    tierMasteredCumulative.one_bee += snap.tierMastered.one_bee;
    tierMasteredCumulative.two_bee += snap.tierMastered.two_bee;
    tierMasteredCumulative.three_bee += snap.tierMastered.three_bee;

    tierStagesCumulative.one_bee += snap.stageStats.byTier.one_bee.cleared;
    tierStagesCumulative.two_bee += snap.stageStats.byTier.two_bee.cleared;
    tierStagesCumulative.three_bee += snap.stageStats.byTier.three_bee.cleared;

    const progressMap = allProgressByChild[child.id] || {};
    for (const wp of Object.values(progressMap)) {
      if (wp.status === 'mastered') {
        uniqueMasteredAll.add(wp.wordId);
        uniqueMasteredByTier[wp.tier]?.add(wp.wordId);
      }
    }

    for (const tier of ['one_bee', 'two_bee', 'three_bee'] as BeeTier[]) {
      for (const stageId of VALID_STAGES_BY_TIER[tier]) {
        if ((child.stageStars?.[stageId] || 0) > 0) {
          uniqueStagesAll.add(stageId);
          uniqueStagesByTier[tier].add(stageId);
        }
      }
    }
  }

  // Stacked 7-day activity breakdown color-coded by child
  const weeklyStacked: TogetherDayBreakdown[] = days.map((day, dayIdx) => {
    const segments: TogetherDaySegment[] = perChild.map((snap) => {
      const slot = snap.weeklySeries[dayIdx];
      return {
        childId: snap.child.id,
        name: snap.child.name,
        color: snap.color,
        points: slot?.points || 0,
        words: slot?.words || 0,
      };
    });
    return {
      key: day.key,
      label: day.label,
      totalPoints: segments.reduce((sum, seg) => sum + seg.points, 0),
      totalWords: segments.reduce((sum, seg) => sum + seg.words, 0),
      segments,
    };
  });

  // Combined tricky words across all kids with per-child attribution
  const trickyMap = new Map<
    string,
    {
      wordId: string;
      word: string;
      tier: BeeTier;
      totalAttempts: number;
      totalCorrect: number;
      byChild: TogetherTrickyWordChild[];
    }
  >();

  for (const snap of perChild) {
    const progressMap = allProgressByChild[snap.child.id] || {};
    for (const wp of Object.values(progressMap)) {
      if (!(wp.attempts > wp.correctCount || wp.status === 'practicing')) continue;
      const clampedCorrect = Math.min(wp.correctCount, wp.attempts);
      const childAcc = Math.round((clampedCorrect / Math.max(1, wp.attempts)) * 100);
      const entry = trickyMap.get(wp.wordId) || {
        wordId: wp.wordId,
        word: wp.word,
        tier: wp.tier,
        totalAttempts: 0,
        totalCorrect: 0,
        byChild: [],
      };
      entry.totalAttempts += wp.attempts;
      entry.totalCorrect += clampedCorrect;
      entry.byChild.push({
        childId: snap.child.id,
        name: snap.child.name,
        color: snap.color,
        attempts: wp.attempts,
        correctCount: clampedCorrect,
        accuracyPct: childAcc,
        isPinned: snap.child.focusWordIds.includes(wp.wordId),
      });
      trickyMap.set(wp.wordId, entry);
    }
  }

  const trickyWords: TogetherTrickyWord[] = Array.from(trickyMap.values())
    .map((item) => ({
      ...item,
      combinedAccuracyPct: Math.round(
        (item.totalCorrect / Math.max(1, item.totalAttempts)) * 100
      ),
    }))
    .sort((a, b) => {
      // Prioritize words shared by multiple kids, then lowest accuracy, then most attempts
      return (
        b.byChild.length - a.byChild.length ||
        a.combinedAccuracyPct - b.combinedAccuracyPct ||
        b.totalAttempts - a.totalAttempts
      );
    })
    .slice(0, 14);

  // Combined 7-pattern insights across all kids
  const patternInsights: TogetherPatternInsight[] = PATTERN_FAMILIES.map((family) => {
    let aggAttempts = 0;
    let aggCorrect = 0;
    const byChild: TogetherPatternInsightChild[] = [];
    const trickyById = new Map<string, WordEntry>();
    const recById = new Map<string, WordEntry>();

    for (const snap of perChild) {
      const childInsight = snap.patternInsights.find((p) => p.family.id === family.id);
      const cAttempts = childInsight?.totalAttempts || 0;
      const cCorrect = childInsight?.totalCorrect || 0;
      aggAttempts += cAttempts;
      aggCorrect += cCorrect;
      byChild.push({
        childId: snap.child.id,
        name: snap.child.name,
        color: snap.color,
        accuracyPct: childInsight?.accuracyPct ?? null,
        totalAttempts: cAttempts,
        totalCorrect: cCorrect,
      });
      for (const tw of childInsight?.trickyWords || []) {
        if (!trickyById.has(tw.id)) trickyById.set(tw.id, tw);
      }
      for (const rw of childInsight?.recommendedWords || []) {
        if (!recById.has(rw.id)) recById.set(rw.id, rw);
      }
    }

    const accuracyPct = aggAttempts > 0 ? Math.round((aggCorrect / aggAttempts) * 100) : null;
    const { status, statusLabel } = classifyPatternStatus(accuracyPct);

    return {
      family,
      totalAttempts: aggAttempts,
      totalCorrect: aggCorrect,
      accuracyPct,
      status,
      statusLabel,
      trickyWords: Array.from(trickyById.values()).slice(0, 6),
      recommendedWords: Array.from(recById.values()).slice(0, 8),
      byChild,
    };
  });

  return {
    perChild,
    byChildId,
    totals: {
      points,
      masteredTotal,
      uniqueMasteredTotal: uniqueMasteredAll.size,
      totalAttempts,
      totalCorrect,
      accuracyPct: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null,
      dueReviewCount,
      totalBadges,
      longestStreak,
      activeStreaksCount,
      weeklyMinutes: Math.max(0, Math.round(weeklySecondsTotal / 60)),
      weeklyPoints,
      weeklyWords,
      sessionsCount,
      totalStagesCleared,
      uniqueStagesCleared: uniqueStagesAll.size,
      totalStagesAvailable: TOTAL_MEADOW_STAGES,
      totalStarsEarned,
      maxPossibleStarsFamily: Math.max(1, perChild.length) * TOTAL_MEADOW_STAGES * 3,
      combinedDailyGoal,
      todayWordsCompleted,
    },
    tierMasteredCumulative,
    tierMasteredUnique: {
      one_bee: uniqueMasteredByTier.one_bee.size,
      two_bee: uniqueMasteredByTier.two_bee.size,
      three_bee: uniqueMasteredByTier.three_bee.size,
    },
    tierStagesUnique: {
      one_bee: uniqueStagesByTier.one_bee.size,
      two_bee: uniqueStagesByTier.two_bee.size,
      three_bee: uniqueStagesByTier.three_bee.size,
    },
    tierStagesCumulative,
    weeklyStacked,
    trickyWords,
    patternInsights,
  };
}
