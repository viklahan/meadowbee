import type { WordEntry } from '../types';
import { cleanArchaicChars } from './clueSafety';

export interface LiveWordLookup {
  word: string;
  definition: string;
  partOfSpeech: string;
  sentence: string;
  origin: string;
  wordHistory: string;
  pronunciation: string;
  sourceName: string;
  sourceUrl: string;
  fetchedAt: string;
}

const CACHE_KEY = 'meadowbee_live_dict_v1';
const MAX_CACHE_ENTRIES = 800;

const memoryCache = new Map<string, LiveWordLookup | null>();
const inFlight = new Map<string, Promise<LiveWordLookup | null>>();
let storageLoaded = false;

function normalizeKey(word: string): string {
  return word.trim().toLowerCase();
}

function ensureStorageLoaded(): void {
  if (storageLoaded) return;
  storageLoaded = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, LiveWordLookup | null>;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage read errors (private browsing / corrupted cache)
  }
}

function persistCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const entries = Array.from(memoryCache.entries());
    const trimmed = entries.length > MAX_CACHE_ENTRIES ? entries.slice(entries.length - MAX_CACHE_ENTRIES) : entries;
    const obj: Record<string, LiveWordLookup | null> = {};
    for (const [k, v] of trimmed) {
      obj[k] = v;
    }
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

export function getCachedLiveLookup(word: string): LiveWordLookup | null | undefined {
  ensureStorageLoaded();
  const key = normalizeKey(word);
  if (!memoryCache.has(key)) return undefined;
  return memoryCache.get(key) ?? null;
}

export function needsLiveLookup(entry: WordEntry | null | undefined): boolean {
  if (!entry) return false;
  if (entry.contentSource === 'curated') return false;
  return !entry.definition.trim() || !entry.wordHistory.trim();
}

export function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

/**
 * Extracts the English `=== Etymology ===` (or `=== Etymology 1 ===`) paragraph
 * from a Wiktionary plain-text page extract.
 */
export function extractWiktionaryEtymology(extract: string): string {
  if (!extract) return '';
  // Limit to the English language section (starts at "== English ==" until next "\n== Other ==")
  const engStart = extract.search(/^==\s*English\s*==/m);
  if (engStart === -1) return '';
  const afterEng = extract.slice(engStart + 1);
  const nextLangOffset = afterEng.search(/\n==\s*[^=\n]+\s*==\s*(?:\n|$)/);
  const engSection = nextLangOffset === -1 ? afterEng : afterEng.slice(0, nextLangOffset);

  const etymMatch = engSection.match(/===\s*Etymology(?:\s+1)?\s*===\s*\n([\s\S]*?)(?:\n===|\n==|$)/i);
  if (!etymMatch) return '';

  const rawParagraph = etymMatch[1]
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .find((p) => p.length > 0);

  if (!rawParagraph) return '';
  // Drop trailing "See also ..." or "Compare ..." dictionary cross-references
  const cleaned = rawParagraph
    .replace(/\s*(?:See also|Compare|Doublet of|Cognate with)\b[\s\S]*$/i, '')
    .trim();
  const base = cleaned || rawParagraph;
  return base.length > 260 ? `${base.slice(0, 257).replace(/\s+\S*$/, '')}…` : base;
}

const ORIGIN_PATTERNS = [
  'Old English',
  'Middle English',
  'Old French',
  'Middle French',
  'Anglo-French',
  'Late Latin',
  'Medieval Latin',
  'New Latin',
  'Ancient Greek',
  'Old Norse',
  'Old High German',
  'Middle Dutch',
  'French',
  'Latin',
  'Greek',
  'German',
  'Italian',
  'Spanish',
  'Portuguese',
  'Dutch',
  'Arabic',
  'Hebrew',
  'Sanskrit',
  'Japanese',
  'Chinese',
  'Russian',
  'Yiddish',
  'Persian',
  'Hindi',
  'Scottish',
  'Irish',
  'Welsh',
  'Gaelic',
  'Turkish',
  'Swahili',
  'Nahuatl',
  'Hawaiian',
  'English',
];

export function detectPrimaryOrigin(etymologyText: string): string {
  if (!etymologyText) return '';
  for (const lang of ORIGIN_PATTERNS) {
    if (new RegExp(`\\b${lang.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(etymologyText)) {
      return lang;
    }
  }
  return '';
}

function firstSentence(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const match = clean.match(/^[^.!?]+[.!?]/);
  const s = match ? match[0].trim() : clean;
  return s.length > 220 ? `${s.slice(0, 217).replace(/\s+\S*$/, '')}…` : s;
}

interface DictApiMeaning {
  partOfSpeech?: string;
  definitions?: Array<{ definition?: string; example?: string }>;
}

interface DictApiEntry {
  phonetic?: string;
  phonetics?: Array<{ text?: string }>;
  meanings?: DictApiMeaning[];
}

async function fetchFreeDictionary(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as DictApiEntry[];
    if (!Array.isArray(data) || data.length === 0) return null;
    const first = data[0];
    let definition = '';
    let partOfSpeech = '';
    let sentence = '';

    for (const entry of data) {
      for (const meaning of entry.meanings ?? []) {
        for (const def of meaning.definitions ?? []) {
          const d = def.definition?.trim() ?? '';
          const ex = def.example?.trim() ?? '';
          if (!definition && d) {
            definition = d;
            partOfSpeech = meaning.partOfSpeech?.trim() ?? '';
          }
          if (!sentence && ex && ex.toLowerCase().includes(word.toLowerCase())) {
            sentence = ex;
          }
        }
      }
    }

    const phonetic = (first.phonetic || first.phonetics?.find((p) => p.text)?.text || '')
      .replace(/^\/|\/$/g, '')
      .trim();

    if (!definition) return null;
    return {
      definition,
      partOfSpeech,
      sentence,
      pronunciation: phonetic,
      sourceName: 'Free Dictionary (Wiktionary)',
      sourceUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

interface WiktRestEntry {
  partOfSpeech?: string;
  definitions?: Array<{ definition?: string; examples?: string[] }>;
}

async function fetchWiktionaryDefinition(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { en?: WiktRestEntry[] };
    const enList = data?.en;
    if (!Array.isArray(enList) || enList.length === 0) return null;

    let definition = '';
    let partOfSpeech = '';
    let sentence = '';

    for (const item of enList) {
      for (const def of item.definitions ?? []) {
        const cleanDef = stripHtmlTags(def.definition ?? '');
        if (!definition && cleanDef.length >= 4) {
          definition = cleanDef;
          partOfSpeech = (item.partOfSpeech ?? '').toLowerCase();
        }
        if (!sentence && Array.isArray(def.examples)) {
          for (const ex of def.examples) {
            const cleanEx = stripHtmlTags(ex);
            if (cleanEx && cleanEx.length <= 220 && cleanEx.toLowerCase().includes(word.toLowerCase())) {
              sentence = cleanEx;
              break;
            }
          }
        }
      }
    }

    if (!definition) return null;
    return {
      definition,
      partOfSpeech,
      sentence,
      sourceName: 'Wiktionary',
      sourceUrl: `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

async function fetchWiktionaryEtymology(word: string): Promise<{ wordHistory: string; origin: string } | null> {
  try {
    const url =
      `https://en.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1` +
      `&titles=${encodeURIComponent(word)}&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: { pages?: Record<string, { missing?: string; extract?: string }> };
    };
    const pages = data?.query?.pages;
    if (!pages) return null;
    const page = Object.values(pages)[0];
    if (!page || 'missing' in page || !page.extract) return null;

    const etym = extractWiktionaryEtymology(page.extract);
    if (!etym) return null;
    return {
      wordHistory: etym,
      origin: detectPrimaryOrigin(cleanArchaicChars(etym)),
    };
  } catch {
    return null;
  }
}

async function fetchWikipediaSummary(word: string): Promise<Partial<LiveWordLookup> | null> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(word)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    if (!data || data.type === 'disambiguation' || !data.extract) return null;
    const summary = firstSentence(data.extract);
    if (!summary) return null;
    return {
      definition: summary,
      sourceName: 'Wikipedia',
      sourceUrl: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(word)}`,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches definition, example sentence, and word history (etymology) for a word
 * from CORS-enabled open dictionary & encyclopedia APIs (Free Dictionary, Wiktionary, Wikipedia),
 * with in-memory + localStorage caching and in-flight deduplication.
 */
export async function lookupLiveWord(rawWord: string): Promise<LiveWordLookup | null> {
  ensureStorageLoaded();
  const key = normalizeKey(rawWord);
  if (!key) return null;

  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }

  const existingPromise = inFlight.get(key);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<LiveWordLookup | null> => {
    // Query Free Dictionary and Wiktionary etymology in parallel for speed.
    const [dictRes, etymRes] = await Promise.all([
      fetchFreeDictionary(key),
      fetchWiktionaryEtymology(key),
    ]);

    let defData = dictRes;
    if (!defData?.definition) {
      defData = await fetchWiktionaryDefinition(key);
    }
    if (!defData?.definition) {
      defData = await fetchWikipediaSummary(key);
    }

    const hasAnything = Boolean(defData?.definition || etymRes?.wordHistory);
    if (!hasAnything) {
      memoryCache.set(key, null);
      persistCache();
      return null;
    }

    const combined: LiveWordLookup = {
      word: rawWord,
      definition: defData?.definition ?? '',
      partOfSpeech: defData?.partOfSpeech ?? '',
      sentence: defData?.sentence ?? '',
      origin: etymRes?.origin ?? '',
      wordHistory: etymRes?.wordHistory ?? '',
      pronunciation: defData?.pronunciation ?? '',
      sourceName: defData?.sourceName || (etymRes ? 'Wiktionary' : 'Dictionary'),
      sourceUrl: defData?.sourceUrl || `https://en.wiktionary.org/wiki/${encodeURIComponent(key)}`,
      fetchedAt: new Date().toISOString(),
    };

    memoryCache.set(key, combined);
    persistCache();
    return combined;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}

/**
 * Non-mutating merge: fills only blank fields on a WordEntry while preserving
 * any curated or Merriam-Webster fields already stored on the entry.
 */
export function mergeLiveLookup(entry: WordEntry, lookup: LiveWordLookup | null | undefined): WordEntry {
  if (!lookup) return entry;

  const definition = entry.definition.trim() || lookup.definition;
  const partOfSpeech = entry.partOfSpeech.trim() || lookup.partOfSpeech;
  const sentence = entry.sentence.trim() || lookup.sentence;
  const origin = entry.origin.trim() || lookup.origin;
  const wordHistory = entry.wordHistory.trim() || lookup.wordHistory;
  const pronunciation = entry.pronunciation.trim() || lookup.pronunciation;

  const usedLive =
    (!entry.definition.trim() && Boolean(lookup.definition)) ||
    (!entry.wordHistory.trim() && Boolean(lookup.wordHistory)) ||
    (!entry.sentence.trim() && Boolean(lookup.sentence));

  if (!usedLive) return entry;

  return {
    ...entry,
    definition,
    partOfSpeech,
    sentence,
    origin,
    wordHistory,
    pronunciation,
    clueSource: entry.clueSource?.status === 'filled'
      ? entry.clueSource
      : {
          status: 'filled',
          dictionary: lookup.sourceName,
          headword: entry.word,
          fetchedAt: lookup.fetchedAt,
        },
  };
}
