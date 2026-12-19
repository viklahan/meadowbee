/**
 * Pronunciation AUDIO for the "Hear pronunciation" button, looked up live from
 * dictionaryapi.dev with Wiktionary / Wikimedia Commons human-audio fallback,
 * persistent localStorage URL caching, in-flight deduplication, and background
 * deck preloading so first-listen pronunciation is crisp and instant.
 *
 * This module never looks up or fabricates definitions, sentences, or word history
 * at runtime: those come strictly from verified dictionary sources.
 */

export interface LiveWordAudioUrls {
  us?: string;
  uk?: string;
  any?: string;
}

interface DictApiEntry {
  phonetics?: Array<{ text?: string; audio?: string }>;
}

const PERSIST_CACHE_KEY = 'meadowbee_audio_urls_v1';
const MAX_PERSISTED_WORDS = 500;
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
