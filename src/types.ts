export type BeeTier = 'one_bee' | 'two_bee' | 'three_bee';

export type PracticeMode = 'flashcards' | 'scramble' | 'voice_bee';

export type NavTab = 'daily' | 'map' | 'games' | 'badges' | 'wordbank' | 'parent';

export interface WordEntry {
  id: string;
  word: string;
  tier: BeeTier;
  listNumber: number;
  partOfSpeech: string;
  syllables: string;
  pronunciation: string;
  origin: string;
  wordHistory: string;
  definition: string;
  sentence: string;
  isSchoolStudyList?: boolean;
}

export interface WordProgress {
  wordId: string;
  word: string;
  tier: BeeTier;
  attempts: number;
  correctCount: number;
  streak: number;
  status: 'new' | 'practicing' | 'mastered';
  updatedAtMs: number;
}

export interface PracticeSession {
  id: string;
  dateKey: string;
  mode: PracticeMode;
  wordsPracticed: number;
  correctCount: number;
  pointsEarned: number;
  durationSec: number;
  createdAtMs: number;
}

export interface ChildProfile {
  id: string;
  name: string;
  age: number;
  avatarId: string;
  activeTier: BeeTier;
  dailyGoal: 5 | 10 | 15;
  points: number;
  spentPoints: number;
  todayPoints: number;
  bestCombo: number;
  streakDays: number;
  lastPracticeDate: string;
  unlockedBadgeIds: string[];
  focusWordIds: string[];
  dailyCompletedWordIds: string[];
  dailyCompletedDate: string;
  stageStars: Record<string, number>;
  ownedGiftIds: string[];
  equippedCostumeId: string;
  equippedGardenIds: string[];
  /** Optional 4-digit kid passcode (empty string means instant tap-to-enter) */
  kidPin: string;
}

export interface ParentSettings {
  displayName: string;
  email: string;
  parentPin: string;
  soundEnabled: boolean;
  activeChildId: string;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'tier' | 'points' | 'streak' | 'games';
  imagePath?: string;
  svgKind?:
    | 'sprout'
    | 'voice'
    | 'scramble'
    | 'flashcard'
    | 'points_250'
    | 'points_1000'
    | 'streak_3'
    | 'streak_7'
    | 'daily_perfect';
  targetValue: number;
  getCurrentValue: (ctx: {
    child: ChildProfile;
    progressMap: Record<string, WordProgress>;
    sessions: PracticeSession[];
  }) => number;
}

export interface MeadowRank {
  name: string;
  minPoints: number;
  nextPoints: number | null;
  tagline: string;
}

export interface StageDefinition {
  id: string;
  number: number;
  title: string;
  chapter: 'Clover Valley' | 'Honeybrook Ridge' | 'Sunbeam Summit';
  tier: BeeTier;
  description: string;
  wordCount: number;
  sliceOffset: number;
  isBoss: boolean;
  firstClearBonus: number;
  bossGiftId?: string;
}

export type GiftCategory = 'costume' | 'garden' | 'sticker' | 'slime' | 'kpop';

export interface DigitalGift {
  id: string;
  name: string;
  description: string;
  category: GiftCategory;
  costPoints: number;
  accentColor: string;
  softBg: string;
  unlockStageId?: string;
  /** True when a non-costume gift (such as a K-Pop headband or beret) can be worn on Zinnia */
  wearable?: boolean;
}

export type ParentRewardIcon =
  | 'movie'
  | 'book'
  | 'park'
  | 'treat'
  | 'craft'
  | 'star'
  | 'slime'
  | 'kpop';

export interface ParentReward {
  id: string;
  title: string;
  description: string;
  costPoints: number;
  iconKind: ParentRewardIcon;
  active: boolean;
  createdAtMs: number;
}

export interface RewardClaim {
  id: string;
  childId: string;
  childName: string;
  rewardId: string;
  rewardTitle: string;
  costPoints: number;
  status: 'pending' | 'approved' | 'refunded';
  createdAtMs: number;
  resolvedAtMs?: number;
}

export interface StageCompletionSummary {
  stage: StageDefinition;
  starsEarned: number;
  previousStars: number;
  bonusPoints: number;
  unlockedBossGiftId?: string;
  passed: boolean;
}
