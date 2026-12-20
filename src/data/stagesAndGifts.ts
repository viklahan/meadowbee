import type {
  BeeTier,
  ChapterDefinition,
  DigitalGift,
  ParentReward,
  StageDefinition,
  WordEntry,
  WordProgress,
} from '../types';
import { WORD_BANK_BY_TIER } from './wordBank';
import { classifyWordPatterns } from '../utils/spellingPatterns';
import { isWordDueForReview } from '../utils/spacedRepetition';

export const CHAPTERS_PER_BEE = 5;
export const STAGES_PER_CHAPTER = 5;
export const STAGES_PER_BEE = CHAPTERS_PER_BEE * STAGES_PER_CHAPTER; // 25

export const BEE_CHAPTERS: Record<BeeTier, ChapterDefinition[]> = {
  one_bee: [
    {
      id: 'one_bee_c1',
      tier: 'one_bee',
      chapterNumber: 1,
      name: 'Dewdrop Meadow',
      tagline: 'Sunny starter words and crisp everyday phonics along the morning path.',
      focusLabel: 'Warm-up phonics & short words',
      accent: '#2A7D4F',
      softBg: '#E8F5EC',
      border: '#C6E5D0',
    },
    {
      id: 'one_bee_c2',
      tier: 'one_bee',
      chapterNumber: 2,
      name: 'Sunflower Lane',
      tagline: 'Friendly blends, playful rhythm, and growing two-syllable stepping stones.',
      focusLabel: 'Blends & two-syllable starters',
      accent: '#2A7D4F',
      softBg: '#E8F5EC',
      border: '#C6E5D0',
    },
    {
      id: 'one_bee_c3',
      tier: 'one_bee',
      chapterNumber: 3,
      name: 'Apple Blossom Orchard',
      tagline: 'Watch for twin consonants and classic vowel teams under the orchard boughs.',
      focusLabel: 'Double letters & vowel teams',
      accent: '#2A7D4F',
      softBg: '#E8F5EC',
      border: '#C6E5D0',
    },
    {
      id: 'one_bee_c4',
      tier: 'one_bee',
      chapterNumber: 4,
      name: 'Whispering Clover Brook',
      tagline: 'Spot quiet silent letters and tricky endings across the pebble brook.',
      focusLabel: 'Silent letters & tricky endings',
      accent: '#2A7D4F',
      softBg: '#E8F5EC',
      border: '#C6E5D0',
    },
    {
      id: 'one_bee_c5',
      tier: 'one_bee',
      chapterNumber: 5,
      name: 'Golden Meadow Jubilee',
      tagline: 'The richest One Bee challenges leading to the Wildflower Crown Grand Boss.',
      focusLabel: 'Peak One Bee mastery',
      accent: '#2A7D4F',
      softBg: '#E8F5EC',
      border: '#C6E5D0',
    },
  ],
  two_bee: [
    {
      id: 'two_bee_c1',
      tier: 'two_bee',
      chapterNumber: 1,
      name: 'Willow Creek Crossing',
      tagline: 'Step across the footbridge into lively multi-syllable Two Bee vocabulary.',
      focusLabel: 'Multi-syllable openers',
      accent: '#C27A0A',
      softBg: '#FEF5DF',
      border: '#EFE0B8',
    },
    {
      id: 'two_bee_c2',
      tier: 'two_bee',
      chapterNumber: 2,
      name: 'Pinecone Switchback',
      tagline: 'Climb steady trails filled with prefixes, suffixes, and doubled letters.',
      focusLabel: 'Prefixes, suffixes & doubles',
      accent: '#C27A0A',
      softBg: '#FEF5DF',
      border: '#EFE0B8',
    },
    {
      id: 'two_bee_c3',
      tier: 'two_bee',
      chapterNumber: 3,
      name: 'Firefly Lantern Glade',
      tagline: 'Master soft C & G shifts, quiet letters, and glowing vowel combinations.',
      focusLabel: 'Soft C/G & silent letters',
      accent: '#C27A0A',
      softBg: '#FEF5DF',
      border: '#EFE0B8',
    },
    {
      id: 'two_bee_c4',
      tier: 'two_bee',
      chapterNumber: 4,
      name: 'Amber Cascade Trail',
      tagline: 'Decode world roots from Latin, Greek, and French echoing down the ridge.',
      focusLabel: 'Classical & world roots',
      accent: '#C27A0A',
      softBg: '#FEF5DF',
      border: '#EFE0B8',
    },
    {
      id: 'two_bee_c5',
      tier: 'two_bee',
      chapterNumber: 5,
      name: 'Golden Hive Championship',
      tagline: 'Toughest Two Bee stage challenges culminating in the Honeycomb Lantern Boss.',
      focusLabel: 'Peak Two Bee mastery',
      accent: '#C27A0A',
      softBg: '#FEF5DF',
      border: '#EFE0B8',
    },
  ],
  three_bee: [
    {
      id: 'three_bee_c1',
      tier: 'three_bee',
      chapterNumber: 1,
      name: 'Cloudberry Foothills',
      tagline: 'Ascend into crisp mountain air with upper-level Three Bee vocabulary.',
      focusLabel: 'Championship warm-up',
      accent: '#1F6899',
      softBg: '#E9F4FB',
      border: '#C4E0F2',
    },
    {
      id: 'three_bee_c2',
      tier: 'three_bee',
      chapterNumber: 2,
      name: 'Echo Canyon Ridge',
      tagline: 'Navigate uncommon vowel pairs, silent consonants, and subtle double letters.',
      focusLabel: 'Rare vowel & consonant teams',
      accent: '#1F6899',
      softBg: '#E9F4FB',
      border: '#C4E0F2',
    },
    {
      id: 'three_bee_c3',
      tier: 'three_bee',
      chapterNumber: 3,
      name: 'Starlight Observatory',
      tagline: 'Decode scholarly scientific terms and classical Greek and Latin spelling clusters.',
      focusLabel: 'Scientific & classical roots',
      accent: '#1F6899',
      softBg: '#E9F4FB',
      border: '#C4E0F2',
    },
    {
      id: 'three_bee_c4',
      tier: 'three_bee',
      chapterNumber: 4,
      name: 'Royal Nectar Terrace',
      tagline: 'Tackle international borrowings, literary terms, and advanced spelling traps.',
      focusLabel: 'International loanwords',
      accent: '#1F6899',
      softBg: '#E9F4FB',
      border: '#C4E0F2',
    },
    {
      id: 'three_bee_c5',
      tier: 'three_bee',
      chapterNumber: 5,
      name: 'Crown of the Meadow',
      tagline: 'Grand Finale summit! Master 10 championship showstoppers for the Royal Crown.',
      focusLabel: 'Grand Championship finale',
      accent: '#1F6899',
      softBg: '#E9F4FB',
      border: '#C4E0F2',
    },
  ],
};

interface StageBlueprint {
  titles: [string, string, string, string, string];
  descriptions: [string, string, string, string, string];
}

const STAGE_BLUEPRINTS: Record<BeeTier, [StageBlueprint, StageBlueprint, StageBlueprint, StageBlueprint, StageBlueprint]> = {
  one_bee: [
    {
      titles: [
        'Morning Dewdrop Path',
        'Dandelion Breeze',
        'Clover Stepping Stones',
        'Ladybug Garden Gate',
        'Dewdrop Meadow Boss',
      ],
      descriptions: [
        'Warm up with fresh starter words from the gentlest band of the One Bee list.',
        'Build steady momentum with crisp everyday spellings along the sunlit grass.',
        'Hop across clover stones with fresh unseen words from Band 3.',
        'Practice clean consonant blends right before the Chapter 1 Boss.',
        'Chapter 1 Boss! Clear 6 fresh One Bee words to open Sunflower Lane.',
      ],
    },
    {
      titles: [
        'Golden Petal Walk',
        'Honeybee Rest Stop',
        'Buttercup Footbridge',
        'Sunbeam Windmill',
        'Sunflower Lane Boss',
      ],
      descriptions: [
        'Step into Chapter 2 with slightly longer two-syllable One Bee words.',
        'Spell fresh everyday words shuffled from your unseen Sunflower band.',
        'Balance vowels and endings across the sunny wooden footbridge.',
        'Sharpen accuracy with trickier everyday blends before the Boss.',
        'Chapter 2 Boss! Conquer 7 fresh words to unlock Apple Blossom Orchard.',
      ],
    },
    {
      titles: [
        'Orchard Blossom Trail',
        'Cider Mill Crossing',
        'Twin-Leaf Canopy',
        'Sweet Pear Gazebo',
        'Blossom Orchard Boss',
      ],
      descriptions: [
        'Enter Chapter 3 with mid-level One Bee words featuring twin letters and vowel teams.',
        'Listen closely for subtle vowel sounds beneath the flowering trees.',
        'Spot doubled consonants before they sneak past your ears.',
        'Warm up your stage voice on 7 varied One Bee words.',
        'Chapter 3 Boss! Clear 8 fresh words to open Whispering Clover Brook.',
      ],
    },
    {
      titles: [
        'Pebble Creek Bend',
        'Quiet Willow Bank',
        'Dragonfly Stepping Log',
        'Fern Hollow Clearing',
        'Clover Brook Boss',
      ],
      descriptions: [
        'Watch for silent letters and lively suffixes in Chapter 4.',
        'Listen for hidden sound-alike endings along the willow bank.',
        'Combine syllable chunking with careful listening on 8 fresh words.',
        'Final warm-up before the Chapter 4 Boss Bee challenge.',
        'Chapter 4 Boss! Clear 9 fresh words to unlock Golden Meadow Jubilee.',
      ],
    },
    {
      titles: [
        'Festival Ribbon Arch',
        'Lantern Meadow Walk',
        'Marigold Pavilion',
        'Jubilee Rehearsal Stage',
        'Clover Meadow Grand Boss',
      ],
      descriptions: [
        'Enter the final One Bee chapter with the trickiest words in the One Bee bank.',
        'Build championship stamina across 9 fresh upper-tier One Bee words.',
        'Keep your streak steady under the golden marigold pavilion.',
        'One last dress rehearsal before the One Bee Grand Boss.',
        'One Bee Grand Boss! Master 10 top-band One Bee words to claim the Wildflower Crown.',
      ],
    },
  ],
  two_bee: [
    {
      titles: [
        'Willow Footbridge',
        'Silver Minnow Bend',
        'Mossy Millstone',
        'Birch Grove Overlook',
        'Willow Creek Boss',
      ],
      descriptions: [
        'Begin your Two Bee journey with fresh multi-syllable warm-ups.',
        'Build rhythm with two- and three-syllable spellings by the creek.',
        'Listen carefully to vowel unstressed syllables along the millstone.',
        'Polish your focus before facing the Willow Creek Boss.',
        'Chapter 1 Boss! Clear 6 fresh Two Bee words to open Pinecone Switchback.',
      ],
    },
    {
      titles: [
        'Cedar Root Trail',
        'Twin-Pine Switchback',
        'Acorn Lookout Point',
        'Whispering Needles',
        'Pinecone Ridge Boss',
      ],
      descriptions: [
        'Climb into Chapter 2 with fresh prefix and suffix combinations.',
        'Watch carefully for doubled consonants around every bend.',
        'Tackle steady intermediate Two Bee vocabulary from Band 8.',
        'Test your ears on tricky middle syllables before the Boss.',
        'Chapter 2 Boss! Clear 7 fresh words to unlock Firefly Lantern Glade.',
      ],
    },
    {
      titles: [
        'Twilight Moss Path',
        'Glowing Lantern Arch',
        'Soft-Wing Clearing',
        'Moonflower Hollow',
        'Firefly Glade Boss',
      ],
      descriptions: [
        'Step into the middle of Two Bee with soft C/G and tricky vowel teams.',
        'Spot silent letters hiding inside glowing lantern words.',
        'Chunk multi-syllable Two Bee entries cleanly on the first try.',
        'Steady your pace across 7 fresh words before the Boss.',
        'Chapter 3 Boss! Clear 8 fresh words to open Amber Cascade Trail.',
      ],
    },
    {
      titles: [
        'Amber Falls Bridge',
        'Classical Stone Steps',
        'French Clover Terrace',
        'Honeycomb Cliffside',
        'Amber Cascade Boss',
      ],
      descriptions: [
        'Explore Latin, Greek, and French patterns in the upper Two Bee bands.',
        'Listen for ph, ch, and classical endings echoing across the falls.',
        'Decode longer Two Bee words without rushing your letters.',
        'Final climb before the Chapter 4 Boss Bee round.',
        'Chapter 4 Boss! Clear 9 fresh words to unlock Golden Hive Championship.',
      ],
    },
    {
      titles: [
        'Golden Gate Approach',
        'Honeycomb Rotunda',
        'Amber Banner Hall',
        'Championship Warm-Up',
        'Golden Hive Grand Boss',
      ],
      descriptions: [
        'Enter the toughest chapter of Two Bee with 9 fresh upper-band words.',
        'Put your pattern instincts to the test inside the Honeycomb Rotunda.',
        'Stay calm and precise across 9 demanding Two Bee spellings.',
        'Final stage rehearsal before the Two Bee Grand Boss.',
        'Two Bee Grand Boss! Conquer 10 peak Two Bee words to win the Honeycomb Lantern.',
      ],
    },
  ],
  three_bee: [
    {
      titles: [
        'Cloudberry Trailhead',
        'Alpine Clover Rise',
        'Mist Ridge Cairn',
        'Eagle Feather Pass',
        'Cloudberry Foothills Boss',
      ],
      descriptions: [
        'Launch your Three Bee expedition with fresh upper-tier openers.',
        'Tune your ear to scholarly Three Bee syllables in the crisp mountain air.',
        'Master uncommon spelling pairs along the cairn ridge.',
        'Build confidence before the Chapter 1 Three Bee Boss.',
        'Chapter 1 Boss! Clear 6 fresh Three Bee words to open Echo Canyon Ridge.',
      ],
    },
    {
      titles: [
        'Canyon Rim Path',
        'Quartz Archway',
        'Silent Echo Ledge',
        'Windcarved Overlook',
        'Echo Canyon Boss',
      ],
      descriptions: [
        'Step into Chapter 2 with rare vowel combinations and doubled roots.',
        'Spot tricky silent letters echoing through the canyon walls.',
        'Break down complex consonant clusters with calm precision.',
        'Prepare for the Chapter 2 Boss across 6 challenging words.',
        'Chapter 2 Boss! Clear 7 fresh words to unlock Starlight Observatory.',
      ],
    },
    {
      titles: [
        'Brass Telescope Walk',
        'Constellation Dome',
        'Lexicon Study Hall',
        'Comet Gallery',
        'Observatory Boss',
      ],
      descriptions: [
        'Decode scientific terms and classical roots beneath the observatory dome.',
        'Use language origins and definitions to unlock tough spellings.',
        'Stay sharp on Greek and Latin endings across 7 fresh words.',
        'Final stargazing round before the Chapter 3 Boss.',
        'Chapter 3 Boss! Clear 8 fresh words to open Royal Nectar Terrace.',
      ],
    },
    {
      titles: [
        'Saffron Courtyard',
        'World Lexicon Promenade',
        'Velvet Lantern Colonnade',
        'Grand Bell Balcony',
        'Royal Terrace Boss',
      ],
      descriptions: [
        'Conquer international borrowings and subtle orthographic traps.',
        'Navigate French, Italian, and classical spellings with poise.',
        'Sustain high accuracy across 8 elite Three Bee words.',
        'One last proving ground before the Chapter 4 Boss.',
        'Chapter 4 Boss! Clear 9 fresh words to unlock Crown of the Meadow.',
      ],
    },
    {
      titles: [
        'Summit Steps',
        'Golden Microphone Hall',
        'Champions Pavilion',
        'Finals Dress Rehearsal',
        'Crown of the Meadow Grand Boss',
      ],
      descriptions: [
        'Step onto the summit with the most demanding words in the Three Bee bank.',
        'Spell 9 championship-caliber words with steady stage composure.',
        'Hold your nerve across rare roots and multi-syllable showstoppers.',
        'Final rehearsal before the ultimate Three Bee Grand Boss.',
        'Three Bee Grand Boss Finale! Master 10 championship words to claim the Royal Champion Crown.',
      ],
    },
  ],
};

const TIER_BONUS_BASE: Record<BeeTier, number> = {
  one_bee: 30,
  two_bee: 45,
  three_bee: 65,
};

const GRAND_BOSS_GIFT_BY_TIER: Record<BeeTier, string> = {
  one_bee: 'costume_flower_crown',
  two_bee: 'garden_honey_lantern',
  three_bee: 'costume_royal_crown',
};

function buildAllStages(): StageDefinition[] {
  const tiers: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];
  const all: StageDefinition[] = [];

  for (const tier of tiers) {
    const chapters = BEE_CHAPTERS[tier];
    const blueprints = STAGE_BLUEPRINTS[tier];
    const bonusBase = TIER_BONUS_BASE[tier];

    for (let cIdx = 0; cIdx < CHAPTERS_PER_BEE; cIdx++) {
      const chapter = chapters[cIdx];
      const bp = blueprints[cIdx];
      const chapterNum = (cIdx + 1) as 1 | 2 | 3 | 4 | 5;

      for (let sIdx = 0; sIdx < STAGES_PER_CHAPTER; sIdx++) {
        const stageInChapter = (sIdx + 1) as 1 | 2 | 3 | 4 | 5;
        const number = cIdx * STAGES_PER_CHAPTER + stageInChapter; // 1..25
        const complexityBand = number - 1; // 0..24
        const isBoss = stageInChapter === STAGES_PER_CHAPTER;
        const isGrandBoss = chapterNum === CHAPTERS_PER_BEE && isBoss;

        // Progressive stage length: Ch1 = 5 (Boss 6), Ch2 = 6 (Boss 7), Ch3 = 7 (Boss 8), Ch4 = 8 (Boss 9), Ch5 = 9 (Grand Boss 10)
        const wordCount = 4 + chapterNum + (isBoss ? 1 : 0);

        const firstClearBonus = isGrandBoss
          ? bonusBase * 3 + 40
          : isBoss
          ? bonusBase + chapterNum * 18
          : bonusBase + cIdx * 8 + sIdx * 3;

        all.push({
          id: `${tier}_c${chapterNum}_s${stageInChapter}`,
          number,
          title: bp.titles[sIdx],
          chapter: chapter.name,
          chapterId: chapter.id,
          chapterNumber: chapterNum,
          stageInChapter,
          complexityBand,
          tier,
          description: bp.descriptions[sIdx],
          wordCount,
          isBoss,
          firstClearBonus,
          ...(isGrandBoss ? { bossGiftId: GRAND_BOSS_GIFT_BY_TIER[tier] } : {}),
        });
      }
    }
  }

  return all;
}

export const MEADOW_STAGES: StageDefinition[] = buildAllStages();

export function getChaptersForTier(tier: BeeTier): ChapterDefinition[] {
  return BEE_CHAPTERS[tier];
}

export function getStagesForTier(tier: BeeTier): StageDefinition[] {
  return MEADOW_STAGES.filter((s) => s.tier === tier);
}

export function getNextStageInTier(stage: StageDefinition): StageDefinition | undefined {
  return MEADOW_STAGES.find((s) => s.tier === stage.tier && s.number === stage.number + 1);
}

export function isStageUnlocked(
  stage: StageDefinition,
  stageStars: Record<string, number>
): boolean {
  // Stage 1 of EVERY Bee (One Bee, Two Bee, Three Bee) starts unlocked independently
  if (stage.number === 1) return true;
  const prevStage = MEADOW_STAGES.find((s) => s.tier === stage.tier && s.number === stage.number - 1);
  if (!prevStage) return true;
  return (stageStars[prevStage.id] || 0) >= 1;
}

export function computeStageStars(correctCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  const ratio = correctCount / totalCount;
  if (ratio >= 0.999) return 3;
  if (ratio >= 0.8) return 2;
  if (ratio >= 0.6) return 1;
  return 0;
}

function estimateSyllableCount(entry: WordEntry): number {
  if (entry.syllables && entry.syllables.trim().length > 0) {
    const parts = entry.syllables
      .split(/[·•\-\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts.length;
  }
  const clean = entry.word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 1;
  const groups = clean.replace(/e$/i, '').match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

/**
 * Deterministic, zero-fabrication orthographic complexity score derived solely from
 * real spelling structure (word length, syllable count, tricky orthographic clusters,
 * diacritics/punctuation, rare letters, and a mild source-order tie-breaker).
 */
export function computeWordComplexityScore(entry: WordEntry): number {
  const raw = entry.word.trim();
  const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
  const patterns = classifyWordPatterns(entry);
  const syllables = estimateSyllableCount(entry);

  let score = 0;
  // Length & syllable baseline
  score += clean.length * 2.2;
  score += Math.max(0, syllables - 1) * 3.0;

  // Orthographic pattern difficulty weights
  for (const p of patterns) {
    switch (p) {
      case 'classical_clusters':
        score += 4.5;
        break;
      case 'silent_letters':
        score += 4.2;
        break;
      case 'tricky_endings':
        score += 3.6;
        break;
      case 'double_consonants':
        score += 2.6;
        break;
      case 'soft_cg':
        score += 2.4;
        break;
      case 'vowel_teams':
        score += 1.6;
        break;
      case 'multi_syllable':
        score += 3.2;
        break;
    }
  }

  // Rare/tricky letters, diacritics, hyphens, or multi-word phrases
  if (/[qxz]/i.test(clean)) score += 2.2;
  if (/[^a-z]/i.test(raw)) score += 3.5; // accents, hyphens, apostrophes, spaces
  if (/(ei|ie|y[bcdfghjklmnpqrstvwxz])/i.test(clean)) score += 1.2;

  // Gentle deterministic tie-breaker from official list order (0..0.99)
  const listTie = Math.min(0.99, Math.max(0, (entry.listNumber || 0) / 10000));
  return Math.round((score + listTie) * 1000) / 1000;
}

/**
 * Partitions a Bee tier's word bank into 25 ordered complexity bands
 * (index 0 = Chapter 1 Stage 1 easiest → index 24 = Chapter 5 Stage 5 hardest).
 * Every word in the tier pool belongs to exactly one band.
 */
export function getTierComplexityBands(
  tier: BeeTier,
  poolOverride?: WordEntry[]
): WordEntry[][] {
  const pool = poolOverride ?? WORD_BANK_BY_TIER[tier];
  const bands: WordEntry[][] = Array.from({ length: STAGES_PER_BEE }, () => []);
  if (!pool.length) return bands;

  const sorted = pool
    .map((entry, idx) => ({ entry, score: computeWordComplexityScore(entry), idx }))
    .sort((a, b) => a.score - b.score || a.idx - b.idx)
    .map((x) => x.entry);

  const total = sorted.length;
  for (let i = 0; i < total; i++) {
    const bandIdx = Math.min(STAGES_PER_BEE - 1, Math.floor((i * STAGES_PER_BEE) / total));
    bands[bandIdx].push(sorted[i]);
  }
  return bands;
}

function fisherYatesShuffle<T>(items: readonly T[], randomFn: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * In-memory session anti-repeat buffer per (tier, band) so immediate stage replays
 * deal brand-new words from that band until the band cycles completely.
 */
const sessionServedByBand = new Map<string, Set<string>>();

export function resetStageSessionHistory(): void {
  sessionServedByBand.clear();
}

export interface StageWordSelectionOptions {
  progressMap?: Record<string, WordProgress>;
  excludeWordIds?: ReadonlySet<string>;
  randomFn?: () => number;
  poolOverride?: WordEntry[];
  /** When false, does not mutate the in-memory session anti-repeat history. Defaults to true. */
  recordSessionUsage?: boolean;
}

function pickFromCandidates(
  candidates: WordEntry[],
  needed: number,
  chosenIds: Set<string>,
  progressMap: Record<string, WordProgress>,
  sessionServed: Set<string>,
  excludeWordIds: ReadonlySet<string> | undefined,
  randomFn: () => number
): WordEntry[] {
  if (needed <= 0 || !candidates.length) return [];

  const available = candidates.filter(
    (w) => !chosenIds.has(w.id) && !(excludeWordIds && excludeWordIds.has(w.id))
  );
  if (!available.length) return [];

  const nowMs = Date.now();
  const unseenFresh: WordEntry[] = [];
  const unseenSessionSeen: WordEntry[] = [];
  const practicedFresh: WordEntry[] = [];
  const practicedSessionSeen: WordEntry[] = [];

  for (const w of available) {
    const prog = progressMap[w.id];
    const attempts = prog?.attempts || 0;
    const usedThisSession = sessionServed.has(w.id);

    if (attempts === 0) {
      if (usedThisSession) unseenSessionSeen.push(w);
      else unseenFresh.push(w);
    } else {
      if (usedThisSession) practicedSessionSeen.push(w);
      else practicedFresh.push(w);
    }
  }

  const sortPracticed = (list: WordEntry[]): WordEntry[] => {
    // Group by attempt count (fewest attempts first), slightly favoring due/revision words,
    // and shuffle randomly within each group so replays stay fresh.
    const shuffled = fisherYatesShuffle(list, randomFn);
    return shuffled.sort((a, b) => {
      const pa = progressMap[a.id];
      const pb = progressMap[b.id];
      const aAttempts = pa?.attempts || 0;
      const bAttempts = pb?.attempts || 0;
      if (aAttempts !== bAttempts) return aAttempts - bAttempts;
      const aDue = Number(Boolean(pa?.needsRevision) || (pa ? isWordDueForReview(pa, nowMs) : false));
      const bDue = Number(Boolean(pb?.needsRevision) || (pb ? isWordDueForReview(pb, nowMs) : false));
      return bDue - aDue;
    });
  };

  const ordered = [
    ...fisherYatesShuffle(unseenFresh, randomFn),
    ...fisherYatesShuffle(unseenSessionSeen, randomFn),
    ...sortPracticed(practicedFresh),
    ...sortPracticed(practicedSessionSeen),
  ];

  const picked: WordEntry[] = [];
  for (const w of ordered) {
    if (picked.length >= needed) break;
    chosenIds.add(w.id);
    picked.push(w);
  }
  return picked;
}

/**
 * Selects fresh words for a stage from its Bee tier's corresponding complexity band (0..24),
 * prioritizing unseen words first and shuffling freshly on every run.
 * Spills symmetrically to nearest adjacent bands only if the stage's band has fewer
 * total words than stage.wordCount (e.g., offline 30-word starter pool).
 */
export function getStageWords(
  stage: StageDefinition,
  options: StageWordSelectionOptions = {}
): WordEntry[] {
  const {
    progressMap = {},
    excludeWordIds,
    randomFn = Math.random,
    poolOverride,
    recordSessionUsage = true,
  } = options;

  const pool = poolOverride ?? WORD_BANK_BY_TIER[stage.tier];
  if (!pool.length) return [];

  const bands = getTierComplexityBands(stage.tier, pool);
  const bandKey = `${stage.tier}:${stage.complexityBand}`;
  let sessionServed = sessionServedByBand.get(bandKey);
  if (!sessionServed) {
    sessionServed = new Set<string>();
    sessionServedByBand.set(bandKey, sessionServed);
  }

  const primaryBand = bands[stage.complexityBand] || [];
  // If every word in the primary band has been served this session, cycle cleanly
  if (primaryBand.length > 0 && primaryBand.every((w) => sessionServed!.has(w.id))) {
    sessionServed.clear();
  }

  const targetCount = Math.min(stage.wordCount, pool.length);
  const chosen: WordEntry[] = [];
  const chosenIds = new Set<string>();

  // 1. Primary complexity band first
  chosen.push(
    ...pickFromCandidates(
      primaryBand,
      targetCount,
      chosenIds,
      progressMap,
      sessionServed,
      excludeWordIds,
      randomFn
    )
  );

  // 2. Symmetric neighbor spillover if primary band is smaller than stage.wordCount
  for (let delta = 1; chosen.length < targetCount && delta < STAGES_PER_BEE; delta++) {
    const neighborIndices: number[] = [];
    if (stage.complexityBand - delta >= 0) neighborIndices.push(stage.complexityBand - delta);
    if (stage.complexityBand + delta < STAGES_PER_BEE) neighborIndices.push(stage.complexityBand + delta);

    for (const nIdx of neighborIndices) {
      if (chosen.length >= targetCount) break;
      const nBand = bands[nIdx] || [];
      chosen.push(
        ...pickFromCandidates(
          nBand,
          targetCount - chosen.length,
          chosenIds,
          progressMap,
          sessionServed,
          excludeWordIds,
          randomFn
        )
      );
    }
  }

  // 3. Last-resort fallback if excludeWordIds excluded everything else
  if (chosen.length < targetCount) {
    chosen.push(
      ...pickFromCandidates(
        pool,
        targetCount - chosen.length,
        chosenIds,
        progressMap,
        sessionServed,
        undefined,
        randomFn
      )
    );
  }

  if (recordSessionUsage) {
    for (const w of chosen) {
      sessionServed.add(w.id);
    }
  }

  return chosen;
}

export interface StageBandStats {
  totalInBand: number;
  unseenCount: number;
  practicedCount: number;
  masteredCount: number;
}

export function getStageBandStats(
  stage: StageDefinition,
  progressMap: Record<string, WordProgress>,
  poolOverride?: WordEntry[]
): StageBandStats {
  const bands = getTierComplexityBands(stage.tier, poolOverride);
  const bandWords = bands[stage.complexityBand] || [];
  let practicedCount = 0;
  let masteredCount = 0;
  for (const w of bandWords) {
    const p = progressMap[w.id];
    if (p && p.attempts > 0) practicedCount++;
    if (p && p.status === 'mastered') masteredCount++;
  }
  return {
    totalInBand: bandWords.length,
    unseenCount: Math.max(0, bandWords.length - practicedCount),
    practicedCount,
    masteredCount,
  };
}

export interface TierCoverageStats {
  totalWords: number;
  practicedWords: number;
  masteredWords: number;
  unseenWords: number;
  coveragePct: number;
}

export function getTierCoverageStats(
  tier: BeeTier,
  progressMap: Record<string, WordProgress>,
  poolOverride?: WordEntry[]
): TierCoverageStats {
  const pool = poolOverride ?? WORD_BANK_BY_TIER[tier];
  let practicedWords = 0;
  let masteredWords = 0;
  for (const w of pool) {
    const p = progressMap[w.id];
    if (p && p.attempts > 0) practicedWords++;
    if (p && p.status === 'mastered') masteredWords++;
  }
  const totalWords = pool.length;
  const unseenWords = Math.max(0, totalWords - practicedWords);
  const coveragePct = totalWords > 0 ? Math.round((practicedWords / totalWords) * 100) : 0;
  return {
    totalWords,
    practicedWords,
    masteredWords,
    unseenWords,
    coveragePct,
  };
}

export const DIGITAL_GIFTS: DigitalGift[] = [
  // Zinnia Costumes & Accessories (6)
  {
    id: 'costume_flower_crown',
    name: 'Wildflower Crown',
    description: 'A woven garland of daisies and golden buttercups for Zinnia Bee.',
    category: 'costume',
    costPoints: 80,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
    unlockStageId: 'one_bee_c5_s5',
  },
  {
    id: 'costume_explorer_hat',
    name: 'Meadow Explorer Hat',
    description: 'A cozy khaki pith hat with a clover leaf tucked into the ribbon.',
    category: 'costume',
    costPoints: 100,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
  },
  {
    id: 'costume_sun_glasses',
    name: 'Sunbeam Shades',
    description: 'Warm amber star-shaped sunglasses for sunny spelling sessions.',
    category: 'costume',
    costPoints: 120,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'costume_rainbow_scarf',
    name: 'Meadow Knit Scarf',
    description: 'A cheerful striped scarf for breezy days on Honeybrook Ridge.',
    category: 'costume',
    costPoints: 150,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'costume_wizard_hat',
    name: 'Starlight Word Wizard Hat',
    description: 'A midnight-blue pointed hat embroidered with glowing golden stars.',
    category: 'costume',
    costPoints: 220,
    accentColor: '#4338CA',
    softBg: '#EEF2FF',
  },
  {
    id: 'costume_royal_crown',
    name: 'Royal Champion Crown',
    description: 'The shimmering golden crown of a Three Bee spelling legend.',
    category: 'costume',
    costPoints: 350,
    accentColor: '#B45309',
    softBg: '#FEF5DF',
    unlockStageId: 'three_bee_c5_s5',
  },

  // Meadow Garden Items (6)
  {
    id: 'garden_butterfly_bench',
    name: 'Butterfly Wooden Bench',
    description: 'A warm cedar bench where butterflies rest between spelling rounds.',
    category: 'garden',
    costPoints: 90,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
  },
  {
    id: 'garden_honey_lantern',
    name: 'Honeycomb Lantern',
    description: 'Casts a soft golden glow over your personal meadow garden.',
    category: 'garden',
    costPoints: 130,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
    unlockStageId: 'two_bee_c5_s5',
  },
  {
    id: 'garden_windchime',
    name: 'Bamboo ASMR Windchime',
    description: 'Sways gently in the breeze with soft pentatonic chimes.',
    category: 'garden',
    costPoints: 140,
    accentColor: '#0F766E',
    softBg: '#E6F7F5',
  },
  {
    id: 'garden_koi_pond',
    name: 'Lilypad Reading Pond',
    description: 'A peaceful pebble pond with floating pink lotus blossoms.',
    category: 'garden',
    costPoints: 180,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'garden_rainbow_arch',
    name: 'Wildflower Rainbow Arch',
    description: 'A blooming archway welcoming every newly mastered word.',
    category: 'garden',
    costPoints: 240,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'garden_treehouse',
    name: 'Storybook Library Treehouse',
    description: 'A cozy treetop nook stacked with illustrated dictionary pages.',
    category: 'garden',
    costPoints: 320,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
  },

  // Collectible Stickers (6)
  {
    id: 'sticker_golden_acorn',
    name: 'Golden Acorn Sticker',
    description: 'A shiny woodland treasure for your personal sticker album.',
    category: 'sticker',
    costPoints: 50,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
  },
  {
    id: 'sticker_honey_jar',
    name: 'Sweet Clover Honey Jar',
    description: 'Dripping with golden nectar earned from accurate spelling.',
    category: 'sticker',
    costPoints: 60,
    accentColor: '#D97706',
    softBg: '#FEF5DF',
  },
  {
    id: 'sticker_reading_owl',
    name: 'Dictionary Owl Sticker',
    description: 'Bluebell Owl perched proudly atop an open unabridged lexicon.',
    category: 'sticker',
    costPoints: 75,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'sticker_sunflower',
    name: 'Giant Sunburst Sticker',
    description: 'Turns toward the brightest spellers in the meadow.',
    category: 'sticker',
    costPoints: 75,
    accentColor: '#E09114',
    softBg: '#FEF5DF',
  },
  {
    id: 'sticker_paper_kite',
    name: 'Meadow Paper Kite',
    description: 'Soars high whenever you build a 5x spelling combo streak.',
    category: 'sticker',
    costPoints: 95,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'sticker_shooting_star',
    name: 'Sunbeam Shooting Star',
    description: 'A sparkling wish sticker saved for dedicated daily learners.',
    category: 'sticker',
    costPoints: 110,
    accentColor: '#4338CA',
    softBg: '#EEF2FF',
  },

  // Slime Lab Collectibles (6)
  {
    id: 'slime_honey_butter',
    name: 'Honey Butter Slime',
    description: 'Glossy golden-cream butter slime topped with tiny honeycomb charms and a soft squish.',
    category: 'slime',
    costPoints: 65,
    accentColor: '#C27A0A',
    softBg: '#FEF5DF',
  },
  {
    id: 'slime_strawberry_cloud',
    name: 'Strawberry Cloud Slime',
    description: 'Fluffy pastel-pink cloud slime dusted with sweet berry drizzle and star sprinkles.',
    category: 'slime',
    costPoints: 85,
    accentColor: '#DB2777',
    softBg: '#FDF2F8',
  },
  {
    id: 'slime_galaxy_glitter',
    name: 'Galaxy Glitter Slime',
    description: 'Shimmering twilight-violet clear slime swirling with tiny starlight confetti.',
    category: 'slime',
    costPoints: 115,
    accentColor: '#6D28D9',
    softBg: '#F3EEFF',
  },
  {
    id: 'slime_matcha_boba',
    name: 'Matcha Boba Crunch Slime',
    description: 'Minty green jelly-cube slime packed with shiny boba pearl beads for ASMR crunches.',
    category: 'slime',
    costPoints: 135,
    accentColor: '#2A7D4F',
    softBg: '#E8F5EC',
  },
  {
    id: 'slime_rainbow_swirl',
    name: 'Rainbow Swirl Icee Slime',
    description: 'Layered pastel rainbow icee slime that sparkles brightly on Zinnia’s display shelf.',
    category: 'slime',
    costPoints: 160,
    accentColor: '#D95B43',
    softBg: '#FCECE8',
  },
  {
    id: 'slime_crystal_unicorn',
    name: 'Crystal Pearl Unicorn Slime',
    description: 'Iridescent pearlescent slime crowned with golden sparkles and pastel pearl charms.',
    category: 'slime',
    costPoints: 210,
    accentColor: '#9333EA',
    softBg: '#FAF5FF',
  },

  // K-Pop Studio Collectibles (6)
  {
    id: 'kpop_holo_photocard',
    name: 'Holographic Idol Photocard',
    description: 'A rainbow-foil collector photocard signed with a golden star by Zinnia Bee.',
    category: 'kpop',
    costPoints: 70,
    accentColor: '#DB2777',
    softBg: '#FDF2F8',
  },
  {
    id: 'kpop_bee_lightstick',
    name: 'Zinnia Star Lightstick',
    description: 'Glowing concert lightstick with a golden bee-star crystal orb for cheering every combo.',
    category: 'kpop',
    costPoints: 95,
    accentColor: '#7C3AED',
    softBg: '#F3EEFF',
  },
  {
    id: 'kpop_heart_headband',
    name: 'Idol Neon Heart Headband',
    description: 'Cute glowing pastel-pink heart ears Zinnia Bee can wear onstage during spelling rounds!',
    category: 'kpop',
    costPoints: 110,
    accentColor: '#DB2777',
    softBg: '#FDF2F8',
    wearable: true,
  },
  {
    id: 'kpop_stage_mic',
    name: 'Sparkle Stage Microphone',
    description: 'Glittering rose-gold wireless idol mic built for encore spelling-bee performances.',
    category: 'kpop',
    costPoints: 130,
    accentColor: '#C026D3',
    softBg: '#FDF4FF',
  },
  {
    id: 'kpop_mini_album',
    name: 'Deluxe Mini-Album & CD',
    description: 'Collector K-Pop box set complete with pastel lyric book and iridescent concert disc.',
    category: 'kpop',
    costPoints: 155,
    accentColor: '#1F6899',
    softBg: '#E9F4FB',
  },
  {
    id: 'kpop_idol_beret',
    name: 'Starlight Idol Stage Beret',
    description: 'Chic lavender concert beret pinned with a golden star charm for Zinnia Bee to wear.',
    category: 'kpop',
    costPoints: 185,
    accentColor: '#6D28D9',
    softBg: '#F3EEFF',
    wearable: true,
  },
];

export const DEFAULT_PARENT_REWARDS: ParentReward[] = [
  {
    id: 'pr_storytime',
    title: 'Extra 15 Minutes of Bedtime Story',
    description: 'Pick an extra chapter or storybook tonight with Mom or Dad.',
    costPoints: 100,
    iconKind: 'book',
    active: true,
    createdAtMs: 1700000001000,
  },
  {
    id: 'pr_kpop_dance',
    title: 'K-Pop Dance Party or Music Video Pick',
    description: 'Pick your favorite K-Pop songs for a family living-room concert and dance break!',
    costPoints: 150,
    iconKind: 'kpop',
    active: true,
    createdAtMs: 1700000001500,
  },
  {
    id: 'pr_movie_night',
    title: 'Choose Friday Family Movie',
    description: 'You get the golden remote to pick our family movie & popcorn.',
    costPoints: 200,
    iconKind: 'movie',
    active: true,
    createdAtMs: 1700000002000,
  },
  {
    id: 'pr_slime_kit',
    title: 'Pick a New Slime Jar or DIY Slime Kit',
    description: 'Choose a fluffy, butter, or glitter slime jar—or make a custom batch at home!',
    costPoints: 250,
    iconKind: 'slime',
    active: true,
    createdAtMs: 1700000002500,
  },
  {
    id: 'pr_kpop_photocards',
    title: 'K-Pop Photocard Pack or Sticker Sheet',
    description: 'Earn a real-world pack of K-Pop photocards, deco stickers, or a mini poster.',
    costPoints: 300,
    iconKind: 'kpop',
    active: true,
    createdAtMs: 1700000002800,
  },
  {
    id: 'pr_park_treat',
    title: 'Weekend Park & Ice Cream Outing',
    description: 'Celebrate your spelling streak with a favorite scoop at the park.',
    costPoints: 350,
    iconKind: 'treat',
    active: true,
    createdAtMs: 1700000003000,
  },
];

export function getDigitalGiftById(id: string): DigitalGift | undefined {
  return DIGITAL_GIFTS.find((g) => g.id === id);
}
