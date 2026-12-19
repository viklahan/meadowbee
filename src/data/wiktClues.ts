/**
 * Wiktionary clue extraction — pure functions shared by scripts/enrich-from-wiktionary.ts
 * (which fetches and caches) and the upload (which merges the result into word entries).
 *
 * Wiktionary is the FALLBACK after Merriam-Webster (V, 2026-12-18): it only fills clue fields
 * that MW left blank, and every field it fills is labelled as Wiktionary in the app.
 *
 * Rules (never fabricate):
 *  - Only text Wiktionary actually returns is used; anything else stays ''.
 *  - Definitions come from the exact word's own page. A page whose every sense is a
 *    "form of" another word ("plural of zibbet") is 'blocked', like MW's derived-form rule.
 *  - Sentences come from Wiktionary's usage EXAMPLES only (not literary quotations), must
 *    contain the exact word, and pass the kid-safety filter; otherwise the sentence stays ''.
 *  - Word history is the English "Etymology" paragraph of the page, verbatim (trimmed).
 *
 * Sources: freedictionaryapi.com (Wiktionary data, CC BY-SA 4.0) for senses, examples and
 * IPA; en.wiktionary.org page text for etymology.
 */

import { touchesIllnessOrDeath } from './gentleClues';

export const WIKTIONARY_LABEL = 'Wiktionary';
export const WIKTIONARY_LICENSE = 'CC BY-SA 4.0';

export interface WiktFilled {
  status: 'filled';
  fetchedAt: string;
  /** The word's Wiktionary page (attribution link). */
  sourceUrl: string;
  partOfSpeech: string;
  /** IPA, without slashes. */
  pronunciation: string;
  definition: string;
  sentence: string;
  etymology: string;
}

export interface WiktBlocked {
  status: 'blocked';
  fetchedAt: string;
  reason: 'no-page' | 'form-of-only' | 'no-definition';
  /** For 'form-of-only': the word Wiktionary says this is a form of. */
  relatedHeadword?: string;
}

export type WiktResult = WiktFilled | WiktBlocked;

export interface WiktCluesFile {
  source: string;
  generatedAt: string;
  /** keyed by official word id (woc_<letters>) */
  words: Record<string, WiktResult>;
}

/** The subset of a freedictionaryapi.com /api/v1/entries/en/<word> response we read. */
export interface FreeDictResponse {
  word?: string;
  entries?: Array<{
    partOfSpeech?: string;
    pronunciations?: Array<{ type?: string; text?: string; tags?: string[] }>;
    senses?: FreeDictSense[];
  }>;
  source?: { url?: string };
}

interface FreeDictSense {
  definition?: string;
  tags?: string[];
  examples?: string[];
  subsenses?: FreeDictSense[];
}

const UNSAFE_KID_TERMS =
  /\b(?:fuck\w*|shit\w*|bitch\w*|bastard\w*|damn\w*|hell|asshole\w*|slut\w*|whore\w*|porn\w*|sex\w*|rape\w*|murder\w*|suicid\w*|cocaine|heroin|meth|drunk\w*|alcohol\w*|slaughter\w*|corpse|kill(?:ed|ing|er|s)?|shoot(?:ing)?|bloody|nazi\w*|prostitut\w*|nude|naked|vulgar|offensive|slur)\b/i;

/** Additional distressing, adult, political, or bathroom-slang terms unsuitable for kids' example sentences. */
const UNSUITABLE_SENTENCE_TERMS =
  /\b(?:abandoned\s+on\s+the\s+streets|baby\s+girls?|abortion\w*|smoking|cigarette\w*|tobacco|whiskey|vodka|beer|wine|hangover|prison\w*|jail\w*|arrest(?:ed|ing)?|terroris\w*|tortur\w*|assault\w*|weapon\w*|gun\w*|rifle\w*|bomb\w*|warfare|battlefield|funeral|cemetery|coffin|dead\s+body|bleed(?:ing)?|chok(?:e|ed|ing)|drown(?:ed|ing)?|divorc\w*|pregnant|mistress|underwear|bathroom|toilet|poop|pee|crap|idiot\w*|moron\w*|stupid|president|politician\w*|senator|congress|communist|fascist|racis\w*|slaver\w*)\b/i;

const META_USAGE_NOTE_PATTERN =
  /^(?:note|usage|see|for quotations|used in|often used|chiefly|usually|compare|cf\.|also used|plural of|past tense|present participle|alternative form|alternative spelling|spelling of|short for|abbreviation of|literally|derived from|from\s+(?:old|middle|latin|greek|french)|synonym|antonym|e\.g\.|i\.e\.)\b/i;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const NEVER_TAGS = new Set(['vulgar', 'offensive', 'derogatory', 'ethnic slur', 'slur', 'pejorative']);
const LATER_TAGS = new Set(['archaic', 'dated', 'rare', 'historical', 'nonstandard', 'dialectal']);

/** 0 = current meaning, 1 = archaic/rare/dated, 2 = obsolete, null = never use (kid app). */
function senseRank(sense: FreeDictSense): number | null {
  const tags = (sense.tags ?? []).map((t) => t.toLowerCase());
  if (tags.some((t) => NEVER_TAGS.has(t))) return null;
  if (tags.includes('obsolete')) return 2;
  return tags.some((t) => LATER_TAGS.has(t)) ? 1 : 0;
}

function isFormOf(sense: FreeDictSense): boolean {
  return (sense.tags ?? []).some((t) => t === 'form of' || t === 'alt of');
}

/** "plural of zibbet" → "zibbet"; '' if the definition doesn't name a word. */
export function formOfTarget(definition: string): string {
  const m = definition.match(/\bof\s+([A-Za-z][\w' -]*?)\s*(?:[;:(,.]|$)/);
  return m ? m[1].trim() : '';
}

/** Strips a leading "(label, label)" usage note: "(now rare) Glowing faintly." → "Glowing faintly." */
export function stripLabels(definition: string): string {
  return definition.replace(/^\s*\([^)]*\)\s*/, '').trim();
}

/**
 * Picks a kid-safe usage example that contains the exact word (so quiz mode can mask it).
 * Returns '' when none qualifies.
 */
export function pickExample(candidates: string[], word: string): string {
  const exact = new RegExp(`(^|[^A-Za-z])${escapeRegExp(word)}([^A-Za-z]|$)`, 'i');
  const usable = candidates
    .map((c) => c.replace(/\s+/g, ' ').trim())
    .filter((c) => c.length >= 16 && c.length <= 165)
    .filter((c) => c.split(/\s+/).filter(Boolean).length >= 4)
    // Reject short bare noun phrases without end punctuation when fewer than 5 words
    .filter((c) => /[.!?]["”']?$/.test(c) || c.split(/\s+/).filter(Boolean).length >= 5)
    // Reject dictionary usage notes, glosses, and meta-references to the word itself
    .filter(
      (c) =>
        !META_USAGE_NOTE_PATTERN.test(c) &&
        !/\bCitations:/.test(c) &&
        !/\b(?:phrasal verb|idiom|transitive|intransitive|countable|uncountable)\s*:/i.test(c) &&
        !/\([“"'][^)”"']+[”"']\)/.test(c) &&
        !/\s=\s/.test(c) &&
        !new RegExp(`\\bthe word ['"“]?${escapeRegExp(word)}['"”]?\\b`, 'i').test(c)
    )
    .filter((c) => exact.test(c))
    .filter((c) => !UNSAFE_KID_TERMS.test(c) && !UNSUITABLE_SENTENCE_TERMS.test(c) && !touchesIllnessOrDeath(c));
  // Prefer full sentences (capital start, end punctuation), natural length (28..110 chars),
  // and sentences not starting with a random person's name when a cleaner sentence exists.
  const score = (s: string): number => {
    let penalty = 0;
    const isFull = /^[A-Z“"']/.test(s) && /[.!?]["”']?$/.test(s);
    if (!isFull) penalty += 100;
    if (s.length < 24) penalty += 20;
    if (s.length > 115) penalty += 15;
    // Slight preference for everyday subjects ("The ...", "I ...", "We ...", "A ...", "Our ...")
    // over Tatoeba's frequent "Tom ..." / "Mary ..." sentences when alternatives exist
    if (/^(?:Tom|Mary|John|Sami|Lola|Harriet|Gabriel|Ziri|Michael)\b/.test(s)) penalty += 12;
    return penalty + s.length * 0.05;
  };
  usable.sort((a, b) => score(a) - score(b));
  return usable[0] ?? '';
}

/**
 * Extracts the first English "Etymology" paragraph from a Wiktionary plain-text page
 * (MediaWiki `prop=extracts&explaintext=1`). Returns '' when there is none.
 */
export function extractEtymology(pageText: string): string {
  if (!pageText) return '';
  const eng = pageText.search(/^==\s*English\s*==\s*$/m);
  if (eng === -1) return '';
  const rest = pageText.slice(eng).replace(/^==\s*English\s*==\s*$/m, '');
  const nextLang = rest.search(/^==\s*[^=\n]+\s*==\s*$/m);
  const english = nextLang === -1 ? rest : rest.slice(0, nextLang);
  const m = english.match(/^===+\s*Etymology(?:\s+\d+)?\s*===+\s*$\n([\s\S]*?)(?=^==|$(?![\s\S]))/m);
  if (!m) return '';
  const para = m[1]
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .find((p) => p.length > 0);
  if (!para) return '';
  if (/^(?:unknown|uncertain)\.?$/i.test(para)) return para;
  return para.length > 400 ? `${para.slice(0, 397).replace(/\s+\S*$/, '')}…` : para;
}

/**
 * Turns the two Wiktionary responses for one word into a result. `freeDict` is null when the
 * word has no page (404); `pageText` is '' when the page text wasn't available.
 */
export function extractWiktClues(
  word: string,
  freeDict: FreeDictResponse | null,
  pageText: string,
  fetchedAt: string,
): WiktResult {
  const entries = freeDict?.entries ?? [];
  if (entries.length === 0) return { status: 'blocked', fetchedAt, reason: 'no-page' };

  let firstFormOf = '';
  const candidates: Array<{ def: string; pos: string; rank: number; grim: boolean; examples: string[] }> = [];

  const walk = (sense: FreeDictSense, pos: string) => {
    const def = stripLabels(sense.definition ?? '');
    if (isFormOf(sense)) {
      if (!firstFormOf && def) firstFormOf = formOfTarget(def);
    } else {
      const rank = senseRank(sense);
      if (rank !== null && def.length >= 3 && !UNSAFE_KID_TERMS.test(def)) {
        candidates.push({ def, pos, rank, grim: touchesIllnessOrDeath(def), examples: sense.examples ?? [] });
      }
    }
    for (const sub of sense.subsenses ?? []) walk(sub, pos);
  };
  for (const e of entries) for (const s of e.senses ?? []) walk(s, (e.partOfSpeech ?? '').toLowerCase());

  // Current meanings first, then archaic/rare ones, obsolete only as a last resort;
  // Wiktionary order is kept within a rank.
  // Gentle clues: within a rank, a sense that doesn't touch illness or death comes first.
  const best = [...candidates].sort((a, b) => a.rank - b.rank || Number(a.grim) - Number(b.grim))[0];
  const definition = best?.def ?? '';
  const partOfSpeech = best?.pos ?? '';
  // Examples from usable senses of the same part of speech, best-ranked senses first.
  const examples = candidates
    .filter((c) => c.pos === partOfSpeech)
    .sort((a, b) => a.rank - b.rank)
    .flatMap((c) => c.examples);

  if (!definition) {
    return firstFormOf
      ? { status: 'blocked', fetchedAt, reason: 'form-of-only', relatedHeadword: firstFormOf }
      : { status: 'blocked', fetchedAt, reason: 'no-definition' };
  }

  // IPA from the entry whose definition we used; prefer US-tagged.
  const entry = entries.find((e) => (e.partOfSpeech ?? '').toLowerCase() === partOfSpeech) ?? entries[0];
  const ipas = (entry.pronunciations ?? []).filter((p) => (p.type ?? 'ipa') === 'ipa' && p.text);
  const ipa = ipas.find((p) => (p.tags ?? []).some((t) => /^(US|General American)$/i.test(t))) ?? ipas[0];

  return {
    status: 'filled',
    fetchedAt,
    sourceUrl: freeDict?.source?.url || `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    partOfSpeech,
    pronunciation: (ipa?.text ?? '').replace(/^[/[]|[/\]]$/g, '').trim(),
    definition,
    sentence: pickExample(examples, word),
    etymology: extractEtymology(pageText),
  };
}
