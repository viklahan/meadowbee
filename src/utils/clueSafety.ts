import type { WordEntry } from '../types';
import { maskWordInSentence } from './speechEngine';
import { spellingKey } from './spelling';

const KNOWN_LANGUAGES = [
  'Proto-Indo-European',
  'Indo-European',
  'Old High German',
  'Middle High German',
  'Middle Low German',
  'Low German',
  'Old English',
  'Middle English',
  'American English',
  'British English',
  'Old French',
  'Middle French',
  'Anglo-French',
  'Norman French',
  'Old Norse',
  'Old Dutch',
  'Middle Dutch',
  'Late Latin',
  'Medieval Latin',
  'New Latin',
  'Vulgar Latin',
  'Ancient Greek',
  'Late Greek',
  'English',
  'French',
  'Latin',
  'Greek',
  'German',
  'Dutch',
  'Norse',
  'Italian',
  'Spanish',
  'Portuguese',
  'Arabic',
  'Hebrew',
  'Sanskrit',
  'Persian',
  'Hindi',
  'Urdu',
  'Japanese',
  'Chinese',
  'Mandarin',
  'Cantonese',
  'Korean',
  'Russian',
  'Polish',
  'Czech',
  'Yiddish',
  'Turkish',
  'Swahili',
  'Malay',
  'Hawaiian',
  'Maori',
  'Algonquian',
  'Nahuatl',
  'Quechua',
  'Taino',
  'Scottish',
  'Scots',
  'Irish',
  'Welsh',
  'Gaelic',
  'Celtic',
  'Germanic',
  'Scandinavian',
  'Danish',
  'Swedish',
  'Norwegian',
  'Icelandic',
  'Finnish',
  'Hungarian',
];

const LANGUAGE_REGEX = new RegExp(
  `\\b(${KNOWN_LANGUAGES.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'g'
);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Normalizes archaic ligatures and macrons so text never looks garbled on screen or in speech. */
export function cleanArchaicChars(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Æ/g, 'Ae')
    .replace(/æ/g, 'ae')
    .replace(/Œ/g, 'Oe')
    .replace(/œ/g, 'oe')
    .replace(/Þ/g, 'Th')
    .replace(/þ/g, 'th')
    .replace(/Ð/g, 'Dh')
    .replace(/ð/g, 'dh')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildInflectionPattern(word: string): RegExp {
  const w = word.trim();
  const variants = new Set<string>();
  const esc = (s: string) => escapeRegex(s);

  variants.add(`${esc(w)}(?:['’]s|s|es|ed|ing|d|er|est|ly|ness)?`);

  // Silent-e drop: bamboozle -> bamboozling / bamboozled / bamboozler
  if (/e$/i.test(w) && w.length >= 4) {
    variants.add(`${esc(w.slice(0, -1))}(?:ing|ed|er|est|y|ily)`);
  }
  // Consonant + y -> ies / ied / ier / iest / ily: butterfly -> butterflies, hurry -> hurried
  if (/[^aeiou]y$/i.test(w) && w.length >= 3) {
    variants.add(`${esc(w.slice(0, -1))}(?:ies|ied|ier|iest|ily)`);
  }
  // Doubled final consonant: hop -> hopped / hopping
  if (/[bcdfghjklmnpqrstvwxz]$/i.test(w) && w.length >= 3) {
    const last = w.slice(-1);
    variants.add(`${esc(w + last)}(?:ed|ing|er|est|y)`);
  }
  // -f / -fe -> -ves: wolf -> wolves, knife -> knives
  if (/fe?$/i.test(w) && w.length >= 4) {
    variants.add(`${esc(w.replace(/fe?$/i, ''))}ves`);
  }
  // -ic -> -ically: frantic -> frantically
  if (/ic$/i.test(w) && w.length >= 4) {
    variants.add(`${esc(w)}ally`);
  }
  // If the entry word itself is -ed or -ing, mask base stem forms too (abashed -> abash/abashing)
  if (/ed$/i.test(w) && w.length >= 6) {
    const stem = w.slice(0, -2);
    if (stem.length >= 4) {
      variants.add(`${esc(stem)}(?:s|es|ed|ing|e|es)?`);
    }
  }

  return new RegExp(`(^|[^a-zA-Z])(?:${Array.from(variants).join('|')})(?=[^a-zA-Z]|$)`, 'gi');
}

/** Masks the target word, its variants, and inflections so quiz clues never leak spelling. */
export function maskSpellingLeak(
  text: string,
  word: string,
  alternateSpellings?: string[]
): string {
  if (!text) return '';
  let out = maskWordInSentence(text, word);
  const candidates = [word, ...(alternateSpellings ?? [])]
    .map((w) => w.trim())
    .filter(Boolean);

  for (const cand of candidates) {
    out = out.replace(buildInflectionPattern(cand), '$1______');
    const folded = cleanArchaicChars(cand);
    if (folded && folded.toLowerCase() !== cand.toLowerCase()) {
      out = out.replace(buildInflectionPattern(folded), '$1______');
    }
  }
  return out;
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function extractLanguages(text: string, fallbackOrigin?: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (lang: string) => {
    const clean = lang.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      found.push(clean);
    }
  };

  let match: RegExpExecArray | null;
  LANGUAGE_REGEX.lastIndex = 0;
  while ((match = LANGUAGE_REGEX.exec(text)) !== null) {
    add(match[1]);
  }
  if (fallbackOrigin) {
    LANGUAGE_REGEX.lastIndex = 0;
    while ((match = LANGUAGE_REGEX.exec(fallbackOrigin)) !== null) {
      add(match[1]);
    }
  }
  return found;
}

function leaksTargetWord(snippet: string, word: string, alternates?: string[]): boolean {
  const key = spellingKey(word);
  const snippetKey = spellingKey(snippet);
  if (!key || !snippetKey) return false;
  if (snippetKey.includes(key)) return true;
  for (const alt of alternates ?? []) {
    const altKey = spellingKey(alt);
    if (altKey && snippetKey.includes(altKey)) return true;
  }
  // Check substantial tail/stem chunks (4+ chars) to avoid leaking e.g. "baft" for "abaft"
  if (key.length >= 5) {
    const words = snippet.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    for (const token of words) {
      if (token.length >= 4 && key.includes(token)) {
        return true;
      }
    }
  }
  return false;
}

function extractQuotedGlosses(text: string, word: string, alternates?: string[]): string[] {
  const glosses: string[] = [];
  const seen = new Set<string>();
  const quoteRegex = /[“"]([^”"]+)[”"]/g;
  let match: RegExpExecArray | null;
  while ((match = quoteRegex.exec(text)) !== null) {
    const cleaned = cleanArchaicChars(match[1]).replace(/[,;:.!?]+$/g, '').trim();
    if (cleaned.length < 2) continue;
    if (leaksTargetWord(cleaned, word, alternates)) continue;
    const lower = cleaned.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      glosses.push(cleaned);
    }
  }
  return glosses;
}

function looksLikeDictionaryEtymology(text: string, contentSource?: WordEntry['contentSource']): boolean {
  if (!text) return false;
  if (contentSource === 'curated') return false;
  if (/\s\+\s/.test(text)) return true;
  if (/[æœþð]/i.test(text)) return true;
  if (/\b(?:from|alteration of|blend of|short for|back-formation|borrowed from|modification of|irregular from)\b/i.test(text)) {
    // Lexicographer chain (e.g. "Middle English, from a- + baft ...")
    if (/^[A-Z][a-zA-Z\s-]+,\s*from\b/.test(text)) return true;
    if (/\bfrom\s+(?:Old|Middle|Late|New|Medieval|Vulgar|Ancient)?\s*[A-Z][a-z]+\s+[a-z-]+\b/.test(text)) return true;
    if (/\bfrom\s+[a-z]+-\b/i.test(text)) return true;
  }
  return false;
}

/**
 * Formats a word's etymology/history into clean, kid-friendly prose without garbled
 * dictionary symbols (like "a- + baft" or "bæftan") and without leaking the spelling.
 */
export function formatWordHistory(
  entry: WordEntry,
  options: { quizMode?: boolean } = {}
): { hasHistory: boolean; heading: string; text: string; spokenText: string } {
  const rawHistory = entry.wordHistory.trim();
  const rawOrigin = entry.origin.trim();
  const quizMode = Boolean(options.quizMode);

  if (!rawHistory && !rawOrigin) {
    return {
      hasHistory: false,
      heading: 'History of the Word',
      text: '',
      spokenText: '',
    };
  }

  const languages = extractLanguages(rawHistory, rawOrigin);
  const primaryOrigin = rawOrigin || languages[0] || '';
  const heading = primaryOrigin ? `History of the Word · ${primaryOrigin}` : 'History of the Word';

  // Raw lexicographer etymologies (e.g., Merriam-Webster "Middle English, from a- + baft ...")
  // leak morphemes and show garbled Old English notation. Convert them to clean language + root meanings.
  if (looksLikeDictionaryEtymology(rawHistory, entry.contentSource)) {
    const glosses = extractQuotedGlosses(rawHistory, entry.word, entry.alternateSpellings);
    let summary = '';
    if (languages.length > 0 && glosses.length > 0) {
      const quoted = glosses.map((g) => `“${g}”`);
      summary = `Comes from ${joinNaturalList(languages)}, from older roots meaning ${joinNaturalList(quoted)}.`;
    } else if (languages.length > 0) {
      summary = `Language of origin: ${joinNaturalList(languages)}.`;
    } else if (glosses.length > 0) {
      const quoted = glosses.map((g) => `“${g}”`);
      summary = `Built from older roots meaning ${joinNaturalList(quoted)}.`;
    } else {
      const cleaned = cleanArchaicChars(rawHistory).replace(/\s*\+\s*/g, ' and ');
      summary = quizMode
        ? maskSpellingLeak(cleaned, entry.word, entry.alternateSpellings)
        : cleaned;
    }

    return {
      hasHistory: true,
      heading,
      text: summary,
      spokenText: summary,
    };
  }

  // Hand-written kid-friendly word history (curated bank)
  let cleanText = cleanArchaicChars(rawHistory);
  if (!cleanText && rawOrigin) {
    cleanText = `Language of origin: ${rawOrigin}.`;
  }

  if (quizMode && cleanText) {
    // Strip leading foreign-word citation like "Old English maedwe, describing..." -> "From Old English, describing..."
    cleanText = cleanText.replace(
      /^((?:Old|Middle|Late|New|Medieval|Ancient)?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+([a-z'-]+),\s*/i,
      (full, lang: string, cited: string) => {
        const isLang = extractLanguages(lang).length > 0;
        if (!isLang) return full;
        if (leaksTargetWord(cited, entry.word, entry.alternateSpellings) || cited.length >= 3) {
          return `From ${lang.trim()}, `;
        }
        return full;
      }
    );
    cleanText = maskSpellingLeak(cleanText, entry.word, entry.alternateSpellings);
    // Also mask any remaining standalone word token >= 4 chars that is a large substring of the target word
    const targetKey = spellingKey(entry.word);
    if (targetKey.length >= 5) {
      cleanText = cleanText.replace(/\b[a-zA-Z]{4,}\b/g, (tok) => {
        const lower = tok.toLowerCase();
        if (
          lower !== 'from' &&
          lower !== 'english' &&
          lower !== 'meaning' &&
          lower !== 'word' &&
          targetKey.includes(lower)
        ) {
          return '______';
        }
        return tok;
      });
    }
  }

  const spokenText = primaryOrigin && !cleanText.toLowerCase().includes(primaryOrigin.toLowerCase())
    ? `From ${primaryOrigin}. ${cleanText}`
    : cleanText;

  return {
    hasHistory: Boolean(cleanText),
    heading,
    text: cleanText,
    spokenText,
  };
}

/**
 * True when the definition contains a word starting with the same 5+ letters as the target
 * ("quonkingly" → "in a quonking manner"): reading it out would hint at the spelling.
 */
export function sharesRoot(definition: string, word: string): boolean {
  const root = word.toLowerCase().replace(/[^a-z]/g, '').slice(0, 5);
  if (root.length < 5) return false;
  return (definition.toLowerCase().match(/[a-z]+/g) ?? []).some((t) => t.startsWith(root));
}

function cleanDefinitionClause(rawDef: string): string {
  let clause = rawDef
    .replace(/\s+/g, ' ')
    .replace(/^\s*\([^)]*\)\s*/g, '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/[.;:]+$/g, '')
    .trim();
  // Take only the first concise clause if definition has a long semicolon list
  const semi = clause.indexOf(';');
  if (semi >= 18) {
    clause = clause.slice(0, semi).trim();
  }
  // Lowercase leading word unless it looks like a proper noun (e.g., "English", "Roman")
  if (/^[A-Z][a-z]/.test(clause) && !/^(?:English|French|Latin|Greek|Roman|German|Spanish|Italian|Chinese|Japanese|Indian|African|European|American|British|Christian|Jewish|Islamic|Hindu|Buddhist|God|Earth)\b/.test(clause)) {
    clause = clause.charAt(0).toLowerCase() + clause.slice(1);
  }
  return clause;
}

/**
 * Builds a clean, grammatically accurate, definition-grounded practice sentence ONLY
 * as a last resort when neither bundled dictionaries nor live Tatoeba/Wiktionary/DictionaryAPI
 * provide a real human-written sentence. Never uses random character names or mad-lib slots.
 */
export function buildMeaningfulSentence(entry: WordEntry): {
  raw: string;
  masked: string;
} {
  const w = entry.word.trim();
  if (!w) return { raw: '', masked: '' };

  const rawDef = (entry.definition || '').trim();
  const cleanDef = cleanDefinitionClause(rawDef);
  // If we have no real, non-leaking definition, never fabricate nonsense.
  if (!cleanDef || cleanDef.length < 6 || sharesRoot(cleanDef, w)) {
    return { raw: '', masked: '' };
  }

  const pos = (entry.partOfSpeech || '').toLowerCase();
  const isAdverb = pos.includes('adverb');
  const isAdjective = pos.includes('adjective') || pos.includes('adj');
  const isVerb = pos.includes('verb') && !isAdverb && !isAdjective;

  let sentence = '';

  if (isVerb) {
    const defWithTo = /^to\s+/i.test(cleanDef) ? cleanDef : `to ${cleanDef}`;
    sentence = `To ${w} means ${defWithTo}.`;
  } else if (isAdjective) {
    const isFeeling =
      /\b(?:ashamed|embarrassed|shy|nervous|proud|angry|happy|sad|calm|eager|afraid|fearful|confused|surprised|tired|lonely|grateful|worried|excited|polite|brave|kind|gentle|humble|cheerful|modest|anxious|uneasy|guilty|awkward|disconcerted|humiliated|sheepish|timid|gloomy|joyful|jealous|patient|curious|honest|loyal|friendly)\b/i.test(
        cleanDef
      );
    sentence = isFeeling
      ? `A person who feels ${w} is ${cleanDef}.`
      : `Something described as ${w} is ${cleanDef}.`;
  } else if (isAdverb) {
    sentence = `In a sentence, ${w} means ${cleanDef}.`;
  } else {
    sentence = `In a dictionary, ${w} refers to ${cleanDef}.`;
  }

  const masked = maskSpellingLeak(sentence, entry.word, entry.alternateSpellings);
  // Safety guarantee: never return a sentence whose target word failed to mask into blanks.
  if (!masked.includes('______')) {
    return { raw: '', masked: '' };
  }

  return {
    raw: sentence,
    masked,
  };
}

interface MorphologyRule {
  test: RegExp;
  origin: string;
  describe: (word: string, quizMode: boolean) => string;
}

const MORPHOLOGY_HISTORY_RULES: MorphologyRule[] = [
  {
    test: /^(?:bio|geo|tele|auto|micro|macro|photo|chrono|hydro|thermo|astro|poly|mono|sym|syn|anti|arch|hemi|hyper|meta|neo|ortho|pan|peri|phil|phon|psych|pseudo)/,
    origin: 'Greek',
    describe: (_w, quizMode) =>
      quizMode
        ? 'Built from a classical Greek root that traveled into English scholarly and everyday vocabulary.'
        : 'Built from a classical Greek combining root carried into English scientific and literary vocabulary.',
  },
  {
    test: /(?:logy|graph|graphy|scope|meter|phobia|cracy|archy|pathy|nomy|sphere|morph|nym)$/,
    origin: 'Greek',
    describe: () =>
      'Features a classical Greek ending commonly found in science, literature, and spelling bee vocabulary.',
  },
  {
    test: /(?:tion|sion|ment|tude|ence|ance|ity|ible|able|ious|eous|acious|icious|arium|orium)$/,
    origin: 'Latin & Old French',
    describe: () =>
      'Descended from Latin roots that passed through Old French into Middle English, giving the word its classic suffix pattern.',
  },
  {
    test: /(?:esque|ette|ique|eur|euse|oire|eau|ais|ier)$/,
    origin: 'French',
    describe: () =>
      'Borrowed from French into English, keeping a distinctive French vowel or ending pattern.',
  },
  {
    test: /(?:ino|ina|etto|etta|issimo|ata|ato|oso|ello|ella|anza|enza|aggio)$/,
    origin: 'Italian',
    describe: () =>
      'Entered English through Italian arts, music, or cuisine, preserving crisp open vowel sounds.',
  },
  {
    test: /(?:ado|ada|illo|illa|ero|era|ito|ita|ista)$/,
    origin: 'Spanish',
    describe: () =>
      'Adopted into English via Spanish, keeping rhythmic open syllables and clean phonetic vowels.',
  },
  {
    test: /^(?:trans|sub|inter|super|extra|ultra|multi|omni|circum|contra|bene|male|pre|post|pro|re|de|con|com|ex|in|im|ab|ad)/,
    origin: 'Latin & Middle English',
    describe: () =>
      'Combines a classical Latin or Anglo-French prefix with a root that entered English through Middle English.',
  },
  {
    test: /(?:ght|kn|wr|wh|ck|dge|tch|sh|ch|th)/,
    origin: 'Old & Middle English',
    describe: () =>
      'Reflects sturdy Old and Middle English spelling conventions—watch closely for classic consonant teams and silent letters.',
  },
];

/**
 * Provides a helpful, non-leaking linguistic root & spelling-history study note when
 * neither Merriam-Webster nor live Wiktionary has an etymology paragraph available.
 */
export function buildFallbackWordHistory(
  entry: WordEntry,
  options: { quizMode?: boolean } = {}
): { heading: string; text: string; spokenText: string; isDerived: boolean } {
  const clean = entry.word.trim().toLowerCase();
  const quizMode = Boolean(options.quizMode);
  const rawOrigin = entry.origin.trim();

  for (const rule of MORPHOLOGY_HISTORY_RULES) {
    if (rule.test.test(clean)) {
      const origin = rawOrigin || rule.origin;
      const text = rule.describe(clean, quizMode);
      return {
        heading: `Word Roots & Origin · ${origin}`,
        text,
        spokenText: `Origin: ${origin}. ${text}`,
        isDerived: true,
      };
    }
  }

  const origin = rawOrigin || 'English Lexicon';
  const posNote = entry.partOfSpeech
    ? `Used in English as a ${entry.partOfSpeech}, blending historic spelling patterns carried into modern dictionaries.`
    : 'Part of the English lexicon, blending historic spelling patterns carried into modern dictionaries.';
  return {
    heading: `Word Roots & Origin · ${origin}`,
    text: posNote,
    spokenText: posNote,
    isDerived: true,
  };
}

/**
 * Returns the word's real curated or dictionary example sentence when available.
 * When `allowFallback` is false (default), stays blank if no real sentence is stored.
 * When `allowFallback` is true, generates a meaningful grammar-aware practice sentence.
 */
export function getExampleSentence(
  entry: WordEntry,
  options: { allowFallback?: boolean } = {}
): {
  hasSentence: boolean;
  raw: string;
  masked: string;
  isFallback: boolean;
} {
  const existing = entry.sentence.trim();
  if (existing) {
    return {
      hasSentence: true,
      raw: existing,
      masked: maskSpellingLeak(existing, entry.word, entry.alternateSpellings),
      isFallback: false,
    };
  }

  if (options.allowFallback) {
    const generated = buildMeaningfulSentence(entry);
    if (generated.raw && generated.masked.includes('______')) {
      return {
        hasSentence: true,
        raw: generated.raw,
        masked: generated.masked,
        isFallback: true,
      };
    }
  }

  return {
    hasSentence: false,
    raw: '',
    masked: '',
    isFallback: false,
  };
}
