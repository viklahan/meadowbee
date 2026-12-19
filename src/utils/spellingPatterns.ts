import type { WordEntry, WordProgress } from '../types';

export type PatternFamilyId =
  | 'double_consonants'
  | 'silent_letters'
  | 'vowel_teams'
  | 'tricky_endings'
  | 'soft_cg'
  | 'classical_clusters'
  | 'multi_syllable';

export interface PatternFamilyMeta {
  id: PatternFamilyId;
  label: string;
  shortLabel: string;
  description: string;
  examples: string;
}

export const PATTERN_FAMILIES: PatternFamilyMeta[] = [
  {
    id: 'double_consonants',
    label: 'Double Consonants',
    shortLabel: 'Double Letters',
    description: 'Twin letters like cc, ll, mm, nn, pp, rr, ss, tt that are easy to under- or over-double.',
    examples: 'accommodate, balloon, cinnamon',
  },
  {
    id: 'silent_letters',
    label: 'Silent Letters',
    shortLabel: 'Silent Letters',
    description: 'Letters written in the word that stay quiet when spoken aloud (kn, wr, gn, mb, gh, tch, dge).',
    examples: 'knight, wrist, autumn, rhythm',
  },
  {
    id: 'vowel_teams',
    label: 'Vowel Teams',
    shortLabel: 'Vowel Teams',
    description: 'Side-by-side vowel pairs like ie/ei, ea/ee, au/aw, ou, oa, ai, and oi.',
    examples: 'believe, ceiling, autumn, meadow',
  },
  {
    id: 'tricky_endings',
    label: 'Tricky Endings',
    shortLabel: 'Endings',
    description: 'Sound-alike suffixes such as -tion/-sion/-cian, -able/-ible, -ance/-ence, and -ous.',
    examples: 'musician, delicious, brilliance',
  },
  {
    id: 'soft_cg',
    label: 'Soft C & G',
    shortLabel: 'Soft C / G',
    description: 'C sounding like /s/ or G sounding like /j/ before e, i, or y.',
    examples: 'bicycle, gentle, celery, giraffe',
  },
  {
    id: 'classical_clusters',
    label: 'Classical Spelling Clusters',
    shortLabel: 'ph / ch / qu',
    description: 'Letter teams common in Greek, Latin, and French borrowings (ph, ch, qu, que, gue, eau, rh, ps).',
    examples: 'elephant, orchestra, bouquet, chorus',
  },
  {
    id: 'multi_syllable',
    label: 'Long Multi-Syllable Words',
    shortLabel: 'Long Words',
    description: 'Longer words (9+ letters, 3+ syllables) that reward chunking syllable by syllable.',
    examples: 'kaleidoscope, neighborhood, caterpillar',
  },
];

export const PATTERN_META_MAP: Record<PatternFamilyId, PatternFamilyMeta> = PATTERN_FAMILIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PatternFamilyId, PatternFamilyMeta>
);

const DOUBLE_CONSONANT_RE = /(bb|cc|dd|ff|gg|ll|mm|nn|pp|rr|ss|tt|zz)/i;
const SILENT_LETTER_RE = /(^kn|^wr|^gn|^ps|^pt|^rh|mb$|mn$|bt|tch|dge|gh|lk(?=[a-z]*$)|lm$)/i;
const VOWEL_TEAM_RE = /(ie|ei|ea|ee|oa|oe|ou|au|aw|oi|oy|oo|ai|ay|ue|ui|eu)/i;
const TRICKY_ENDING_RE = /(tious|cious|tion|sion|cian|ance|ence|able|ible|eous|ious|ous|ary|ery|ory|ize|ise|ent|ant)$/i;
const SOFT_CG_RE = /(ce|ci|cy|ge|gi|gy)/i;
const CLASSICAL_CLUSTER_RE = /(eau|que|gue|ph|qu|rh|ps|ae|oe|ch)/i;

function countVowelGroups(word: string): number {
  const matches = word.toLowerCase().match(/[aeiouy]+/g);
  return matches ? matches.length : 0;
}

export function classifyWordPatterns(entry: WordEntry): PatternFamilyId[] {
  const clean = entry.word.toLowerCase().replace(/[^a-z]/g, '');
  const found: PatternFamilyId[] = [];

  if (DOUBLE_CONSONANT_RE.test(clean)) found.push('double_consonants');
  if (SILENT_LETTER_RE.test(clean)) found.push('silent_letters');
  if (VOWEL_TEAM_RE.test(clean)) found.push('vowel_teams');
  if (TRICKY_ENDING_RE.test(clean)) found.push('tricky_endings');
  if (SOFT_CG_RE.test(clean)) found.push('soft_cg');

  const hasClassicalCluster = CLASSICAL_CLUSTER_RE.test(clean);
  const verifiedEtym = `${entry.origin || ''} ${entry.wordHistory || ''}`.trim();
  const hasVerifiedClassicalOrigin = /\b(greek|latin|french)\b/i.test(verifiedEtym);
  if (hasClassicalCluster || hasVerifiedClassicalOrigin) {
    found.push('classical_clusters');
  }

  if (clean.length >= 9 && countVowelGroups(clean) >= 3) {
    found.push('multi_syllable');
  }

  return found;
}

export type PatternInsightStatus = 'needs_focus' | 'building' | 'strong' | 'unpracticed';

export interface PatternInsight {
  family: PatternFamilyMeta;
  attemptedWordsCount: number;
  totalAttempts: number;
  totalCorrect: number;
  /** Strictly null when totalAttempts === 0 — never fabricated. */
  accuracyPct: number | null;
  status: PatternInsightStatus;
  statusLabel: string;
  trickyWords: WordEntry[];
  recommendedWords: WordEntry[];
}

export function analyzeChildPatternInsights(
  progressMap: Record<string, WordProgress>,
  wordBank: WordEntry[]
): PatternInsight[] {
  const bankById = new Map<string, WordEntry>();
  const bankByWord = new Map<string, WordEntry>();
  for (const entry of wordBank) {
    bankById.set(entry.id, entry);
    bankByWord.set(entry.word.toLowerCase(), entry);
  }

  const buckets: Record<
    PatternFamilyId,
    {
      wordIds: Set<string>;
      attempts: number;
      correct: number;
      tricky: Array<{ entry: WordEntry; wrongCount: number; needsRev: boolean }>;
    }
  > = {
    double_consonants: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
    silent_letters: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
    vowel_teams: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
    tricky_endings: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
    soft_cg: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
    classical_clusters: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
    multi_syllable: { wordIds: new Set(), attempts: 0, correct: 0, tricky: [] },
  };

  for (const prog of Object.values(progressMap)) {
    if (!prog || prog.attempts <= 0) continue;
    const entry: WordEntry =
      bankById.get(prog.wordId) ||
      bankByWord.get(prog.word.toLowerCase()) || {
        id: prog.wordId,
        word: prog.word,
        tier: prog.tier,
        listNumber: 0,
        partOfSpeech: '',
        syllables: '',
        pronunciation: '',
        origin: '',
        wordHistory: '',
        definition: '',
        sentence: '',
        contentSource: 'official',
      };

    const patterns = classifyWordPatterns(entry);
    const wrongCount = Math.max(0, prog.attempts - prog.correctCount);
    const isTricky = Boolean(prog.needsRevision) || wrongCount > 0;

    for (const pid of patterns) {
      const b = buckets[pid];
      b.wordIds.add(entry.id);
      b.attempts += prog.attempts;
      b.correct += Math.min(prog.correctCount, prog.attempts);
      if (isTricky) {
        b.tricky.push({ entry, wrongCount, needsRev: Boolean(prog.needsRevision) });
      }
    }
  }

  const results: PatternInsight[] = PATTERN_FAMILIES.map((family) => {
    const b = buckets[family.id];
    const accuracyPct = b.attempts > 0 ? Math.round((b.correct / b.attempts) * 100) : null;

    let status: PatternInsightStatus = 'unpracticed';
    let statusLabel = 'Not Practiced Yet';
    if (accuracyPct !== null) {
      if (accuracyPct < 70) {
        status = 'needs_focus';
        statusLabel = 'Needs Focus';
      } else if (accuracyPct < 88) {
        status = 'building';
        statusLabel = 'Building';
      } else {
        status = 'strong';
        statusLabel = 'Strong';
      }
    }

    const trickyWords = b.tricky
      .sort((a, z) => Number(z.needsRev) - Number(a.needsRev) || z.wrongCount - a.wrongCount)
      .map((x) => x.entry)
      .slice(0, 6);

    const recommendedWords: WordEntry[] = [];
    const seenRec = new Set<string>();
    for (const tw of trickyWords) {
      if (!seenRec.has(tw.id)) {
        seenRec.add(tw.id);
        recommendedWords.push(tw);
      }
    }
    for (const candidate of wordBank) {
      if (recommendedWords.length >= 8) break;
      if (seenRec.has(candidate.id)) continue;
      const p = progressMap[candidate.id];
      if (p?.status === 'mastered') continue;
      if (classifyWordPatterns(candidate).includes(family.id)) {
        seenRec.add(candidate.id);
        recommendedWords.push(candidate);
      }
    }

    return {
      family,
      attemptedWordsCount: b.wordIds.size,
      totalAttempts: b.attempts,
      totalCorrect: b.correct,
      accuracyPct,
      status,
      statusLabel,
      trickyWords,
      recommendedWords,
    };
  });

  // Sort: needs_focus first, then building, then strong, then unpracticed; within practiced, lowest accuracy first
  const rankOrder: Record<PatternInsightStatus, number> = {
    needs_focus: 0,
    building: 1,
    strong: 2,
    unpracticed: 3,
  };
  return results.sort((a, b) => {
    if (rankOrder[a.status] !== rankOrder[b.status]) {
      return rankOrder[a.status] - rankOrder[b.status];
    }
    if (a.accuracyPct !== null && b.accuracyPct !== null) {
      return a.accuracyPct - b.accuracyPct;
    }
    return 0;
  });
}

export interface PatternChallenge {
  entry: WordEntry;
  familyId: PatternFamilyId;
  familyLabel: string;
  /** Exact slice of entry.word before the missing pattern. */
  prefix: string;
  /** Exact missing pattern slice in entry.word (lowercase). */
  target: string;
  /** Exact slice of entry.word after the missing pattern. */
  suffix: string;
  /** 4 clickable pattern options including target (shuffled). */
  options: string[];
  /** Concise tip describing what pattern is being tested (never fabricating history). */
  clueLabel: string;
}

const DISTRACTOR_GROUPS: Record<string, string[]> = {
  // Vowel teams
  ie: ['ei', 'ee', 'ea'],
  ei: ['ie', 'ee', 'ai'],
  ea: ['ee', 'ie', 'ai'],
  ee: ['ea', 'ie', 'ei'],
  oa: ['ow', 'oe', 'ou'],
  oe: ['oa', 'ow', 'oo'],
  ou: ['ow', 'oo', 'au'],
  au: ['aw', 'ou', 'oa'],
  aw: ['au', 'ow', 'al'],
  oi: ['oy', 'ai', 'ou'],
  oy: ['oi', 'ay', 'ey'],
  oo: ['ou', 'ue', 'ew'],
  ai: ['ay', 'ei', 'ea'],
  ay: ['ai', 'ey', 'ae'],
  ue: ['oo', 'ew', 'ui'],
  ui: ['ue', 'ee', 'oo'],
  eu: ['ew', 'oo', 'ue'],
  // Endings
  tion: ['sion', 'cian', 'shun'],
  sion: ['tion', 'cian', 'shun'],
  cian: ['tion', 'sion', 'sian'],
  tious: ['cious', 'shus', 'tous'],
  cious: ['tious', 'shus', 'cous'],
  ance: ['ence', 'anse', 'ince'],
  ence: ['ance', 'ense', 'ince'],
  able: ['ible', 'ubel', 'abal'],
  ible: ['able', 'ebel', 'ibil'],
  eous: ['ious', 'ous', 'ius'],
  ious: ['eous', 'ous', 'ius'],
  ous: ['us', 'ious', 'eous'],
  ary: ['ery', 'ory', 'iry'],
  ery: ['ary', 'ory', 'iry'],
  ory: ['ary', 'ery', 'ury'],
  ize: ['ise', 'yze', 'izee'],
  ise: ['ize', 'ice', 'yse'],
  ent: ['ant', 'int', 'unt'],
  ant: ['ent', 'int', 'unt'],
  // Silent letters
  kn: ['n', 'gn', 'cn'],
  wr: ['r', 'rh', 'wh'],
  gn: ['n', 'kn', 'ng'],
  mb: ['m', 'mm', 'mp'],
  mn: ['m', 'n', 'mm'],
  bt: ['t', 'pt', 'tt'],
  tch: ['ch', 'sh', 'tsh'],
  dge: ['ge', 'je', 'dj'],
  gh: ['g', 'f', 'h'],
  // Classical clusters
  ph: ['f', 'ff', 'pf'],
  ch: ['k', 'ck', 'sh'],
  qu: ['kw', 'cu', 'ck'],
  que: ['k', 'ck', 'ke'],
  gue: ['g', 'ge', 'gu'],
  eau: ['o', 'oe', 'ow'],
  rh: ['r', 'wr', 'rr'],
  ps: ['s', 'ss', 'ts'],
  pt: ['t', 'tt', 'bt'],
  ae: ['e', 'ea', 'ee'],
  // Soft C & G
  ce: ['se', 'ze', 'ke'],
  ci: ['si', 'cy', 'ki'],
  cy: ['sy', 'ci', 'ce'],
  ge: ['je', 'dge', 'gu'],
  gi: ['ji', 'gy', 'gu'],
  gy: ['jy', 'gi', 'ge'],
};

function makeDoubleDistractors(target: string): string[] {
  const ch = target[0].toLowerCase();
  const single = ch;
  const altMap: Record<string, string[]> = {
    c: ['c', 'ck', 'k'],
    s: ['s', 'sc', 'c'],
    f: ['f', 'ph', 'v'],
    l: ['l', 'le', 'llh'].slice(0, 2),
    t: ['t', 'dt', 'th'],
    p: ['p', 'b', 'bp'],
    m: ['m', 'n', 'mn'],
    n: ['n', 'm', 'gn'],
    r: ['r', 'rh', 'wr'],
    d: ['d', 't', 'dt'],
    g: ['g', 'j', 'dg'],
    b: ['b', 'p', 'bp'],
    z: ['z', 's', 'ss'],
  };
  const base = altMap[ch] || [single, `${ch}e`, `${ch}h`];
  return Array.from(new Set(base.filter((x) => x !== target.toLowerCase())));
}

function deterministicShuffle(items: string[], seedStr: string): string[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface MatchCandidate {
  familyId: PatternFamilyId;
  index: number;
  length: number;
  target: string;
  clueLabel: string;
}

function findMatchForFamily(word: string, familyId: PatternFamilyId): MatchCandidate | null {
  const lower = word.toLowerCase();
  let regex: RegExp;
  let clueLabel: string;

  switch (familyId) {
    case 'tricky_endings':
      regex = TRICKY_ENDING_RE;
      clueLabel = 'Choose the correct ending';
      break;
    case 'double_consonants':
      regex = DOUBLE_CONSONANT_RE;
      clueLabel = 'Single or double letter?';
      break;
    case 'silent_letters':
      regex = SILENT_LETTER_RE;
      clueLabel = 'Watch for the silent letter team';
      break;
    case 'classical_clusters':
      regex = CLASSICAL_CLUSTER_RE;
      clueLabel = 'Choose the classic spelling cluster';
      break;
    case 'vowel_teams':
      regex = VOWEL_TEAM_RE;
      clueLabel = 'Choose the right vowel team';
      break;
    case 'soft_cg':
      regex = SOFT_CG_RE;
      clueLabel = 'Choose the soft C or G pair';
      break;
    case 'multi_syllable': {
      // For multi-syllable words, pick an inner tricky vowel/ending/double cluster if available, else middle 2-3 letters
      const inner =
        findMatchForFamily(word, 'tricky_endings') ||
        findMatchForFamily(word, 'double_consonants') ||
        findMatchForFamily(word, 'vowel_teams') ||
        findMatchForFamily(word, 'classical_clusters');
      if (inner) {
        return { ...inner, familyId: 'multi_syllable', clueLabel: 'Complete the tricky middle or ending chunk' };
      }
      const mid = Math.max(1, Math.floor(lower.length / 2) - 1);
      const slice = lower.slice(mid, mid + 2);
      return {
        familyId: 'multi_syllable',
        index: mid,
        length: slice.length,
        target: slice,
        clueLabel: 'Complete the middle syllable chunk',
      };
    }
  }

  const m = regex.exec(lower);
  if (!m || m.index === undefined) return null;
  return {
    familyId,
    index: m.index,
    length: m[0].length,
    target: m[0],
    clueLabel,
  };
}

export function buildPatternChallenge(
  entry: WordEntry,
  preferredFamily: PatternFamilyId | 'all' = 'all'
): PatternChallenge {
  const word = entry.word;
  const searchOrder: PatternFamilyId[] =
    preferredFamily !== 'all'
      ? [
          preferredFamily,
          'tricky_endings',
          'silent_letters',
          'double_consonants',
          'classical_clusters',
          'vowel_teams',
          'soft_cg',
          'multi_syllable',
        ]
      : [
          'tricky_endings',
          'silent_letters',
          'double_consonants',
          'classical_clusters',
          'vowel_teams',
          'soft_cg',
          'multi_syllable',
        ];

  let match: MatchCandidate | null = null;
  for (const fam of searchOrder) {
    match = findMatchForFamily(word, fam);
    if (match) break;
  }

  // Graceful fallback for very short / simple words without complex clusters
  if (!match) {
    const lower = word.toLowerCase();
    const vowelMatch = /[aeiou]/.exec(lower);
    const idx = vowelMatch ? vowelMatch.index : Math.max(0, Math.floor(lower.length / 2));
    const target = lower.slice(idx, idx + 1) || lower[0] || 'a';
    match = {
      familyId: 'vowel_teams',
      index: idx,
      length: target.length,
      target,
      clueLabel: 'Pick the missing sound',
    };
  }

  const targetLower = match.target.toLowerCase();
  let distractors: string[] = [];

  if (match.familyId === 'double_consonants' && targetLower.length === 2 && targetLower[0] === targetLower[1]) {
    distractors = makeDoubleDistractors(targetLower);
  } else if (DISTRACTOR_GROUPS[targetLower]) {
    distractors = [...DISTRACTOR_GROUPS[targetLower]];
  } else if (targetLower.length === 1 && /[aeiou]/.test(targetLower)) {
    distractors = ['a', 'e', 'i', 'o', 'u'].filter((v) => v !== targetLower).slice(0, 3);
  } else {
    // Generate plausible vowel/consonant swap distractors
    const swaps: string[] = [];
    const vowels = ['a', 'e', 'i', 'o', 'u'];
    for (const v of vowels) {
      const candidate = targetLower.replace(/[aeiou]/, v);
      if (candidate !== targetLower && !swaps.includes(candidate)) swaps.push(candidate);
      if (swaps.length >= 3) break;
    }
    if (swaps.length < 3) {
      swaps.push(`${targetLower[0]}${targetLower[0]}`, `${targetLower}e`, targetLower.slice(0, 1) || 'e');
    }
    distractors = swaps.filter((d) => d && d !== targetLower);
  }

  const uniqueOptions = Array.from(new Set([targetLower, ...distractors])).slice(0, 4);
  // Guarantee at least 3 options
  const padPool = ['ea', 'ie', 'er', 'ar', 'or', 'en', 'an'];
  for (const pad of padPool) {
    if (uniqueOptions.length >= 4) break;
    if (!uniqueOptions.includes(pad)) uniqueOptions.push(pad);
  }

  const prefix = word.slice(0, match.index);
  const suffix = word.slice(match.index + match.length);
  const options = deterministicShuffle(uniqueOptions, `${entry.id}-${targetLower}`);

  return {
    entry,
    familyId: match.familyId,
    familyLabel: PATTERN_META_MAP[match.familyId].shortLabel,
    prefix,
    target: targetLower,
    suffix,
    options,
    clueLabel: match.clueLabel,
  };
}
