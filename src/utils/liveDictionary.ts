/**
 * Live pronunciation audio + on-demand dictionary clue fallback (usage sentences and
 * English Wiktionary etymologies) with persistent localStorage caching and in-flight
 * deduplication.
 *
 * Uses CORS-safe open endpoints (dictionaryapi.dev and en.wiktionary.org / Wikimedia Commons)
 * so the app stays 100% static-host friendly with zero server keys required.
 */
import { extractEtymology, formOfTarget, pickExample, stripLabels } from '../data/wiktClues';
import { maskSpellingLeak } from './clueSafety';

export interface LiveWordAudioUrls {
  us?: string;
  uk?: string;
  any?: string;
}

export interface LiveWordClues {
  sentence?: string;
  sentenceSource?: string;
  wordHistory?: string;
  wordHistorySource?: string;
  definition?: string;
  definitionSource?: string;
  partOfSpeech?: string;
  wiktionaryUrl?: string;
}

interface DictApiDefinition {
  definition?: string;
  example?: string;
}

interface DictApiMeaning {
  partOfSpeech?: string;
  definitions?: DictApiDefinition[];
}

interface DictApiEntry {
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: DictApiMeaning[];
}

const PERSIST_CACHE_KEY = 'meadowbee_audio_urls_v1';
const PERSIST_CLUES_CACHE_KEY = 'meadowbee_live_clues_v3';
const MAX_PERSISTED_WORDS = 500;
const MAX_PERSISTED_CLUES = 400;
const MAX_WARMED_ELEMENTS = 16;

function normalizeKey(word: string): string {
  return word.trim().toLowerCase();
}

function extractAudioUrls(entries: DictApiEntry[]): LiveWordAudioUrls | undefined {
  const urls: LiveWordAudioUrls = {};
  for (const entry of entries) {
    for (const p of entry.phonetics ?? []) {
      const raw = (p.audio ?? '').trim();
      if (!raw || !/^https?:\/\//i.test(raw)) continue;
      if (!urls.any) urls.any = raw;
      if (!urls.us && /[-_/](?:us|am)(?:[-_.]|\.mp3|\.ogg|$)/i.test(raw)) {
        urls.us = raw;
      } else if (!urls.uk && /[-_/](?:uk|gb|au)(?:[-_.]|\.mp3|\.ogg|$)/i.test(raw)) {
        urls.uk = raw;
      }
    }
  }
  return urls.any || urls.us || urls.uk ? urls : undefined;
}

export function pickAudioUrlForAccent(
  audioUrls: LiveWordAudioUrls | undefined,
  accent: 'us' | 'uk' | 'auto'
): string | null {
  if (!audioUrls) return null;
  if (accent === 'uk') return audioUrls.uk || audioUrls.us || audioUrls.any || null;
  return audioUrls.us || audioUrls.any || audioUrls.uk || null;
}

const audioCache = new Map<string, LiveWordAudioUrls | null>();
const audioInFlight = new Map<string, Promise<LiveWordAudioUrls | null>>();
const warmedElements = new Map<string, HTMLAudioElement>();
let hydratedFromStorage = false;

function hydratePersistentCache(): void {
  if (hydratedFromStorage) return;
  hydratedFromStorage = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(PERSIST_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, LiveWordAudioUrls>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object' && (v.us || v.uk || v.any)) {
        audioCache.set(k, v);
      }
    }
  } catch {
    // Ignore malformed storage
  }
}

function persistAudioCacheEntry(key: string, urls: LiveWordAudioUrls): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(PERSIST_CACHE_KEY);
    const store: Record<string, LiveWordAudioUrls> = raw ? (JSON.parse(raw) as Record<string, LiveWordAudioUrls>) : {};
    store[key] = urls;
    const keys = Object.keys(store);
    if (keys.length > MAX_PERSISTED_WORDS) {
      for (const oldKey of keys.slice(0, keys.length - MAX_PERSISTED_WORDS)) {
        delete store[oldKey];
      }
    }
    window.localStorage.setItem(PERSIST_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Fallback lookup via Wikimedia Commons / English Wiktionary audio recordings
 * (e.g. `File:En-us-<word>.ogg` or `.mp3`), which cover many rare spelling bee words
 * absent from dictionaryapi.dev.
 */
async function lookupWikimediaHumanAudio(key: string): Promise<LiveWordAudioUrls | null> {
  try {
    const cap = key.charAt(0).toUpperCase() + key.slice(1);
    const titles = [
      `File:En-us-${key}.ogg`,
      `File:En-us-${cap}.ogg`,
      `File:En-us-${key}.mp3`,
      `File:En-uk-${key}.ogg`,
      `File:En-au-${key}.ogg`,
    ].join('|');
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles)}` +
      `&prop=imageinfo&iiprop=url&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            missing?: string;
            imageinfo?: Array<{ url?: string }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const urls: LiveWordAudioUrls = {};
    for (const page of pages) {
      const fileUrl = page.imageinfo?.[0]?.url?.trim();
      if (!fileUrl || !/^https?:\/\//i.test(fileUrl)) continue;
      // Skip .ogg on Safari/iOS where Audio cannot play Ogg Vorbis cleanly
      const isOgg = /\.ogg(?:$|\?)/i.test(fileUrl);
      if (isOgg && typeof Audio !== 'undefined') {
        try {
          const probe = new Audio();
          if (!probe.canPlayType('audio/ogg; codecs="vorbis"') && !probe.canPlayType('audio/ogg')) {
            continue;
          }
        } catch {
          continue;
        }
      }
      if (!urls.any) urls.any = fileUrl;
      const lowerTitle = (page.title ?? '').toLowerCase();
      if (!urls.us && lowerTitle.includes('en-us-')) {
        urls.us = fileUrl;
      } else if (!urls.uk && (lowerTitle.includes('en-uk-') || lowerTitle.includes('en-au-'))) {
        urls.uk = fileUrl;
      }
    }
    return urls.any || urls.us || urls.uk ? urls : null;
  } catch {
    return null;
  }
}

export function getCachedAudioUrl(word: string, accent: 'us' | 'uk' | 'auto' = 'us'): string | null {
  hydratePersistentCache();
  const key = normalizeKey(word);
  if (!key) return null;
  return pickAudioUrlForAccent(audioCache.get(key) ?? undefined, accent);
}

/**
 * Fetches a human pronunciation audio URL for any word (dictionaryapi.dev first,
 * then Wikimedia Commons Wiktionary recordings as fallback).
 */
export async function lookupWordAudioUrl(
  rawWord: string,
  accent: 'us' | 'uk' | 'auto' = 'us'
): Promise<string | null> {
  hydratePersistentCache();
  const key = normalizeKey(rawWord);
  if (!key || /\s/.test(key)) return null;
  if (audioCache.has(key)) {
    return pickAudioUrlForAccent(audioCache.get(key) ?? undefined, accent);
  }

  let pending = audioInFlight.get(key);
  if (!pending) {
    pending = (async (): Promise<LiveWordAudioUrls | null> => {
      try {
        let urls: LiveWordAudioUrls | null = null;
        try {
          const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`);
          if (res.ok) {
            const data = (await res.json()) as DictApiEntry[];
            urls = Array.isArray(data) ? extractAudioUrls(data) ?? null : null;
          }
        } catch {
          // Network hiccup — try Wikimedia fallback below
        }

        if (!urls) {
          urls = await lookupWikimediaHumanAudio(key);
        }

        audioCache.set(key, urls);
        if (urls) {
          persistAudioCacheEntry(key, urls);
        }
        return urls;
      } catch {
        return null;
      } finally {
        audioInFlight.delete(key);
      }
    })();
    audioInFlight.set(key, pending);
  }

  const urls = await pending;
  return pickAudioUrlForAccent(urls ?? undefined, accent);
}

/** Warms up an HTMLAudioElement in the background so playback starts without delay. */
export function warmAudioUrl(url: string): void {
  if (!url || typeof window === 'undefined' || typeof Audio === 'undefined') return;
  if (warmedElements.has(url)) return;
  try {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = url;
    audio.load();
    warmedElements.set(url, audio);
    if (warmedElements.size > MAX_WARMED_ELEMENTS) {
      const oldestKey = warmedElements.keys().next().value;
      if (oldestKey) warmedElements.delete(oldestKey);
    }
  } catch {
    // Ignore audio pre-warm errors
  }
}

export function getWarmedAudioElement(url: string): HTMLAudioElement | null {
  return warmedElements.get(url) ?? null;
}

/**
 * Silently preloads human audio URLs and audio buffers for upcoming words in a deck
 * (typically current + next 4 words) so the very first listen is instant and crisp.
 */
export function preloadWordAudio(
  items: Array<string | { word: string; audioUrl?: string }>,
  accent: 'us' | 'uk' | 'auto' = 'us'
): void {
  if (typeof window === 'undefined') return;
  const seen = new Set<string>();
  const slice = items.slice(0, 6);
  for (const item of slice) {
    const word = typeof item === 'string' ? item : item.word;
    const directUrl = typeof item === 'string' ? undefined : item.audioUrl;
    const key = normalizeKey(word);
    if (!key || seen.has(key) || /\s/.test(key)) continue;
    seen.add(key);

    if (directUrl && /^https?:\/\//i.test(directUrl)) {
      warmAudioUrl(directUrl);
      continue;
    }

    const cached = getCachedAudioUrl(key, accent);
    if (cached) {
      warmAudioUrl(cached);
      continue;
    }

    void lookupWordAudioUrl(key, accent).then((resolved) => {
      if (resolved) warmAudioUrl(resolved);
    });
  }
}

// ── Live Dictionary Sentences & Wiktionary Etymology Fallback ────────────────

const cluesCache = new Map<string, LiveWordClues | null>();
const cluesInFlight = new Map<string, Promise<LiveWordClues | null>>();
let cluesHydrated = false;

function hydrateCluesCache(): void {
  if (cluesHydrated) return;
  cluesHydrated = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(PERSIST_CLUES_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, LiveWordClues>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object' && (v.sentence || v.wordHistory || v.definition)) {
        cluesCache.set(k, v);
      }
    }
  } catch {
    // Ignore malformed storage
  }
}

function persistCluesEntry(key: string, clues: LiveWordClues): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(PERSIST_CLUES_CACHE_KEY);
    const store: Record<string, LiveWordClues> = raw
      ? (JSON.parse(raw) as Record<string, LiveWordClues>)
      : {};
    store[key] = clues;
    const keys = Object.keys(store);
    if (keys.length > MAX_PERSISTED_CLUES) {
      for (const oldKey of keys.slice(0, keys.length - MAX_PERSISTED_CLUES)) {
        delete store[oldKey];
      }
    }
    window.localStorage.setItem(PERSIST_CLUES_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

function isVerifiedBlankableSentence(sentence: string, word: string): boolean {
  if (!sentence) return false;
  const masked = maskSpellingLeak(sentence, word);
  return masked.includes('______') && masked !== sentence;
}

/**
 * Extracts candidate usage example sentences from a plain-text English Wiktionary page.
 * Filters out etymology, quotations with years/authors, meta-notes, synonyms, and non-English sections.
 */
export function extractWiktionaryExamples(pageText: string, word: string): string {
  if (!pageText || !word.trim()) return '';
  const engIdx = pageText.search(/^==\s*English\s*==\s*$/m);
  if (engIdx === -1) return '';
  const rest = pageText.slice(engIdx).replace(/^==\s*English\s*==\s*$/m, '');
  const nextLang = rest.search(/^==\s*[^=\n]+\s*==\s*$/m);
  const english = nextLang === -1 ? rest : rest.slice(0, nextLang);

  const lines = english.split('\n');
  const candidates: string[] = [];
  let inPosSection = false;
  const POS_HEADING =
    /^===+\s*(?:Noun|Verb|Adjective|Adverb|Interjection|Preposition|Conjunction|Pronoun|Determiner|Particle|Phrase)\b/i;
  const SKIP_HEADING =
    /^===+\s*(?:Etymology|Pronunciation|Synonyms|Antonyms|Derived terms|Related terms|Descendants|Translations|References|Further reading|Anagrams|See also|Alternative forms|Usage notes|Quotations|Conjugation|Declension|Inflection)\b/i;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^===+/.test(line)) {
      if (POS_HEADING.test(line)) {
        inPosSection = true;
      } else if (SKIP_HEADING.test(line)) {
        inPosSection = false;
      }
      continue;
    }
    if (!inPosSection) continue;
    // Skip citation headers like "1847, Charlotte Brontë, Jane Eyre:" or synonym/usage notes
    if (/^(?:c\.\s*)?\d{4}\b/.test(line)) continue;
    if (/^(?:Synonyms|Antonyms|Hyponyms|Hypernyms|Coordinate terms|Near synonyms|Alternative form|See also|Used in|Often used|Compare|Literally|Chiefly|Usually):?/i.test(line)) {
      continue;
    }
    if (/^[a-zA-Z-]+:\s/.test(line)) continue;
    if (/\([“"'][^)”"']+[”"']\)/.test(line)) continue;
    // Keep sentence-like lines ending in punctuation
    if (/[.!?]["”']?$/.test(line) && /^[A-Z“"']/.test(line)) {
      candidates.push(line);
    }
  }

  const picked = pickExample(candidates, word);
  return isVerifiedBlankableSentence(picked, word) ? picked : '';
}

function stripWiktHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

const UNSUITABLE_DEF_LABELS =
  /\b(?:vulgar|offensive|derogatory|slur|profanity|taboo|coarse slang|ethnic slur|sexual)\b/i;
const ARCHAIC_DEF_LABELS = /\b(?:obsolete|archaic|historical)\b/i;

/**
 * Extracts a clean, current English definition and part of speech from a plain-text
 * English Wiktionary extract. Skips obsolete/vulgar senses when modern senses exist.
 */
export function extractWiktionaryDefinition(
  pageText: string,
  word: string
): { definition?: string; partOfSpeech?: string } {
  if (!pageText || !word.trim()) return {};
  const engIdx = pageText.search(/^==\s*English\s*==\s*$/m);
  if (engIdx === -1) return {};
  const rest = pageText.slice(engIdx).replace(/^==\s*English\s*==\s*$/m, '');
  const nextLang = rest.search(/^==\s*[^=\n]+\s*==\s*$/m);
  const english = nextLang === -1 ? rest : rest.slice(0, nextLang);

  const lines = english.split('\n');
  const POS_HEADING =
    /^===+\s*(Noun|Verb|Adjective|Adverb|Interjection|Preposition|Conjunction|Pronoun|Determiner)\b/i;
  const SKIP_HEADING =
    /^===+\s*(?:Etymology|Pronunciation|Synonyms|Antonyms|Derived terms|Related terms|Descendants|Translations|References|Further reading|Anagrams|See also|Alternative forms|Usage notes|Quotations|Conjugation|Declension|Inflection)\b/i;

  const cleanWord = word.trim().toLowerCase();
  let currentPos = '';
  let justEnteredPos = false;
  const currentCandidates: Array<{ def: string; pos: string }> = [];
  const archaicCandidates: Array<{ def: string; pos: string }> = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^===+/.test(line)) {
      const m = line.match(POS_HEADING);
      if (m) {
        currentPos = m[1].toLowerCase();
        justEnteredPos = true;
      } else if (SKIP_HEADING.test(line)) {
        currentPos = '';
        justEnteredPos = false;
      }
      continue;
    }
    if (!currentPos) continue;
    // Skip headword inflection line right beneath the POS heading (e.g. "wamble (plural wambles)")
    if (justEnteredPos) {
      justEnteredPos = false;
      if (line.toLowerCase().startsWith(cleanWord)) continue;
    }
    if (/^(?:c\.\s*)?\d{4}\b/.test(line)) continue;
    if (/^(?:Synonyms|Antonyms|Hyponyms|Hypernyms|Coordinate terms|Near synonyms|Alternative form|See also|Used in|Compare|Note):?/i.test(line)) {
      continue;
    }
    if (UNSUITABLE_DEF_LABELS.test(line)) continue;

    const cleaned = stripLabels(line).replace(/\s+/g, ' ').trim();
    if (cleaned.length < 8 || cleaned.length > 220) continue;
    if (formOfTarget(cleaned)) continue;
    // Skip example sentences (which usually contain the target word itself)
    if (new RegExp(`\\b${cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(cleaned)) {
      continue;
    }

    if (ARCHAIC_DEF_LABELS.test(line)) {
      archaicCandidates.push({ def: cleaned, pos: currentPos });
    } else {
      currentCandidates.push({ def: cleaned, pos: currentPos });
    }
  }

  const pick = currentCandidates[0] ?? archaicCandidates[0];
  if (!pick) return {};
  return { definition: pick.def, partOfSpeech: pick.pos };
}

interface WiktRestEntry {
  partOfSpeech?: string;
  definitions?: Array<{
    definition?: string;
    examples?: string[];
    parsedExamples?: Array<{ example?: string }>;
  }>;
}

/**
 * Fetches structured definitions & usage examples from the CORS-enabled English Wiktionary
 * REST Definition API (`https://en.wiktionary.org/api/rest_v1/page/definition/<word>`).
 */
async function lookupWiktionaryRestClues(
  rawWord: string
): Promise<{ sentence?: string; definition?: string; partOfSpeech?: string }> {
  const key = normalizeKey(rawWord);
  if (!key) return {};
  try {
    const res = await fetch(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(key)}`
    );
    if (!res.ok) return {};
    const data = (await res.json()) as { en?: WiktRestEntry[] };
    const entries = Array.isArray(data.en) ? data.en : [];
    const examples: string[] = [];
    let firstDef = '';
    let firstPos = '';

    for (const entry of entries) {
      const pos = (entry.partOfSpeech ?? '').trim().toLowerCase();
      for (const d of entry.definitions ?? []) {
        const rawHtml = d.definition ?? '';
        const text = stripLabels(stripWiktHtml(rawHtml));
        if (
          !firstDef &&
          text.length >= 8 &&
          text.length <= 220 &&
          !UNSUITABLE_DEF_LABELS.test(rawHtml) &&
          !formOfTarget(text)
        ) {
          firstDef = text;
          firstPos = pos;
        }
        for (const ex of d.examples ?? []) {
          const cleanEx = stripWiktHtml(ex);
          if (cleanEx) examples.push(cleanEx);
        }
        for (const pex of d.parsedExamples ?? []) {
          const cleanEx = stripWiktHtml(pex.example ?? '');
          if (cleanEx) examples.push(cleanEx);
        }
      }
    }

    const picked = pickExample(examples, rawWord);
    const sentence = isVerifiedBlankableSentence(picked, rawWord) ? picked : '';
    return {
      ...(sentence ? { sentence } : {}),
      ...(firstDef ? { definition: firstDef } : {}),
      ...(firstPos ? { partOfSpeech: firstPos } : {}),
    };
  } catch {
    return {};
  }
}

function extractDictApiClues(
  entries: DictApiEntry[],
  word: string
): { sentence?: string; definition?: string; partOfSpeech?: string } {
  const examples: string[] = [];
  let firstDef = '';
  let firstPos = '';

  for (const entry of entries) {
    for (const m of entry.meanings ?? []) {
      const pos = (m.partOfSpeech ?? '').trim().toLowerCase();
      for (const d of m.definitions ?? []) {
        const def = (d.definition ?? '').trim();
        if (!firstDef && def.length >= 6) {
          firstDef = def;
          firstPos = pos;
        }
        if (d.example && d.example.trim()) {
          examples.push(d.example.trim());
        }
      }
    }
  }

  const picked = pickExample(examples, word);
  const bestSentence = isVerifiedBlankableSentence(picked, word) ? picked : '';
  return {
    ...(bestSentence ? { sentence: bestSentence } : {}),
    ...(firstDef ? { definition: firstDef } : {}),
    ...(firstPos ? { partOfSpeech: firstPos } : {}),
  };
}

/**
 * Fetches real, human-written everyday English example sentences from Tatoeba
 * (CC BY 2.0, CORS-enabled public API).
 */
async function lookupTatoebaExample(rawWord: string): Promise<string> {
  const key = normalizeKey(rawWord);
  if (!key) return '';
  try {
    const url =
      `https://api.tatoeba.org/unstable/sentences?lang=eng&q=${encodeURIComponent(`"${key}"`)}` +
      `&word_count=4-22&limit=15&sort=relevance`;
    const res = await fetch(url);
    if (!res.ok) return '';
    const json = (await res.json()) as {
      data?: Array<{ text?: string; lang?: string; is_unapproved?: boolean }>;
    };
    const candidates = (json.data ?? [])
      .filter((row) => !row.is_unapproved && (!row.lang || row.lang === 'eng'))
      .map((row) => (row.text ?? '').trim())
      .filter(Boolean);
    const picked = pickExample(candidates, rawWord);
    return isVerifiedBlankableSentence(picked, rawWord) ? picked : '';
  } catch {
    return '';
  }
}

export function getCachedLiveWordClues(word: string): LiveWordClues | null {
  hydrateCluesCache();
  const key = normalizeKey(word);
  if (!key) return null;
  return cluesCache.get(key) ?? null;
}

/**
 * Looks up missing example sentence & word history live from Tatoeba (CC BY 2.0 real
 * human sentences), Free Dictionary API, and English Wiktionary (`origin=*` CORS-enabled
 * MediaWiki API). Cached in localStorage.
 */
export async function lookupLiveWordClues(
  rawWord: string,
  needs: { sentence?: boolean; wordHistory?: boolean; definition?: boolean } = {
    sentence: true,
    wordHistory: true,
  }
): Promise<LiveWordClues | null> {
  hydrateCluesCache();
  const key = normalizeKey(rawWord);
  if (!key || /\s/.test(key)) return null;

  const cached = cluesCache.get(key);
  if (cached !== undefined) {
    const missingSentence = needs.sentence && !cached?.sentence;
    const missingHistory = needs.wordHistory && !cached?.wordHistory;
    const missingDef = needs.definition && !cached?.definition;
    if (cached === null || (!missingSentence && !missingHistory && !missingDef)) {
      return cached;
    }
  }

  let pending = cluesInFlight.get(key);
  if (!pending) {
    pending = (async (): Promise<LiveWordClues | null> => {
      try {
        const result: LiveWordClues = { ...(cached ?? {}) };
        const wiktUrl = `https://en.wiktionary.org/wiki/${encodeURIComponent(key)}`;

        let tatoebaSentence = '';
        let dictApiSentence = '';
        let wiktRestSentence = '';
        let wiktExtractSentence = '';
        let dictApiDef: { definition?: string; partOfSpeech?: string } = {};
        let wiktExtractDef: { definition?: string; partOfSpeech?: string } = {};
        let wiktRestDef: { definition?: string; partOfSpeech?: string } = {};

        const tasks: Promise<void>[] = [];

        // 1. Tatoeba (1.9M real, human-written everyday English sentences — highest natural quality)
        if (needs.sentence && !result.sentence) {
          tasks.push(
            (async () => {
              tatoebaSentence = await lookupTatoebaExample(rawWord);
            })()
          );
        }

        // 2. Free Dictionary API (usage examples + definitions + human audio)
        if ((needs.sentence && !result.sentence) || (needs.definition && !result.definition)) {
          tasks.push(
            (async () => {
              try {
                const res = await fetch(
                  `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`
                );
                if (!res.ok) return;
                const data = (await res.json()) as DictApiEntry[];
                if (!Array.isArray(data)) return;
                const audioUrls = extractAudioUrls(data);
                if (audioUrls && !audioCache.get(key)) {
                  audioCache.set(key, audioUrls);
                  persistAudioCacheEntry(key, audioUrls);
                }
                const extracted = extractDictApiClues(data, rawWord);
                if (extracted.sentence) {
                  dictApiSentence = extracted.sentence;
                }
                if (extracted.definition) {
                  dictApiDef = {
                    definition: extracted.definition,
                    partOfSpeech: extracted.partOfSpeech,
                  };
                }
              } catch {
                // Offline or transient error — fall through gracefully
              }
            })()
          );
        }

        // 3. English Wiktionary REST Definition API (structured examples + rare-word definitions)
        if ((needs.sentence && !result.sentence) || (needs.definition && !result.definition)) {
          tasks.push(
            (async () => {
              const restClues = await lookupWiktionaryRestClues(rawWord);
              if (restClues.sentence) {
                wiktRestSentence = restClues.sentence;
              }
              if (restClues.definition) {
                wiktRestDef = {
                  definition: restClues.definition,
                  partOfSpeech: restClues.partOfSpeech,
                };
              }
            })()
          );
        }

        // 4. English Wiktionary MediaWiki API (authoritative Etymology + modern definitions + fallback examples)
        if (
          (needs.wordHistory && !result.wordHistory) ||
          (needs.sentence && !result.sentence) ||
          (needs.definition && !result.definition)
        ) {
          tasks.push(
            (async () => {
              try {
                const url =
                  `https://en.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1` +
                  `&format=json&redirects=1&origin=*&titles=${encodeURIComponent(key)}`;
                const res = await fetch(url);
                if (!res.ok) return;
                const data = (await res.json()) as {
                  query?: {
                    pages?: Record<string, { missing?: string; extract?: string }>;
                  };
                };
                const pages = Object.values(data.query?.pages ?? {});
                const page = pages[0];
                const extract = page && !('missing' in page) ? page.extract ?? '' : '';
                if (!extract) return;

                const etym = extractEtymology(extract);
                if (etym && !/^(?:unknown|uncertain)\.?$/i.test(etym) && !result.wordHistory) {
                  result.wordHistory = etym;
                  result.wordHistorySource = 'Wiktionary';
                  result.wiktionaryUrl = wiktUrl;
                }

                if (needs.definition && !result.definition) {
                  wiktExtractDef = extractWiktionaryDefinition(extract, rawWord);
                }

                if (needs.sentence && !result.sentence) {
                  wiktExtractSentence = extractWiktionaryExamples(extract, rawWord);
                }
              } catch {
                // Offline or transient error
              }
            })()
          );
        }

        await Promise.all(tasks);

        // Prefer Free Dictionary API definition, then Wiktionary extract (skips obsolete labels), then Wiktionary REST
        if (!result.definition) {
          if (dictApiDef.definition) {
            result.definition = dictApiDef.definition;
            result.definitionSource = 'Dictionary';
            if (dictApiDef.partOfSpeech && !result.partOfSpeech) {
              result.partOfSpeech = dictApiDef.partOfSpeech;
            }
          } else if (wiktExtractDef.definition) {
            result.definition = wiktExtractDef.definition;
            result.definitionSource = 'Wiktionary';
            result.wiktionaryUrl = wiktUrl;
            if (wiktExtractDef.partOfSpeech && !result.partOfSpeech) {
              result.partOfSpeech = wiktExtractDef.partOfSpeech;
            }
          } else if (wiktRestDef.definition) {
            result.definition = wiktRestDef.definition;
            result.definitionSource = 'Wiktionary';
            result.wiktionaryUrl = wiktUrl;
            if (wiktRestDef.partOfSpeech && !result.partOfSpeech) {
              result.partOfSpeech = wiktRestDef.partOfSpeech;
            }
          }
        }

        // Prefer Tatoeba's natural everyday sentences first, then DictionaryAPI, then Wiktionary REST, then Wiktionary extract
        if (!result.sentence) {
          if (tatoebaSentence) {
            result.sentence = tatoebaSentence;
            result.sentenceSource = 'Tatoeba';
          } else if (dictApiSentence) {
            result.sentence = dictApiSentence;
            result.sentenceSource = 'Dictionary';
          } else if (wiktRestSentence) {
            result.sentence = wiktRestSentence;
            result.sentenceSource = 'Wiktionary';
            result.wiktionaryUrl = wiktUrl;
          } else if (wiktExtractSentence) {
            result.sentence = wiktExtractSentence;
            result.sentenceSource = 'Wiktionary';
            result.wiktionaryUrl = wiktUrl;
          }
        }

        const hasAny = Boolean(result.sentence || result.wordHistory || result.definition);
        const finalValue = hasAny ? result : null;
        cluesCache.set(key, finalValue);
        if (finalValue) {
          persistCluesEntry(key, finalValue);
        }
        return finalValue;
      } catch {
        return null;
      } finally {
        cluesInFlight.delete(key);
      }
    })();
    cluesInFlight.set(key, pending);
  }

  return pending;
}
