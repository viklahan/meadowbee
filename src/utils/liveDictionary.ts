/**
 * Pronunciation AUDIO for the "Hear pronunciation" button, looked up live from
 * dictionaryapi.dev with in-memory caching and in-flight deduplication.
 *
 * This module no longer looks up definitions, sentences or word history at runtime
 * (V, 2026-12-19): those come only from the pre-run fills (scripts/enrich-from-mw.ts, then
 * scripts/enrich-from-wiktionary.ts) and are uploaded with the official list, so every
 * device shows the same reviewed, labelled text and it works offline.
 */

export interface LiveWordAudioUrls {
  us?: string;
  uk?: string;
  any?: string;
}

interface DictApiEntry {
  phonetics?: Array<{ text?: string; audio?: string }>;
}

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

export function getCachedAudioUrl(word: string, accent: 'us' | 'uk' | 'auto' = 'us'): string | null {
  const key = normalizeKey(word);
  if (!key) return null;
  return pickAudioUrlForAccent(audioCache.get(key) ?? undefined, accent);
}

/**
 * Fetches a human pronunciation MP3 URL for any word (including curated words).
 */
export async function lookupWordAudioUrl(
  rawWord: string,
  accent: 'us' | 'uk' | 'auto' = 'us'
): Promise<string | null> {
  const key = normalizeKey(rawWord);
  if (!key || /\s/.test(key)) return null;
  if (audioCache.has(key)) {
    return pickAudioUrlForAccent(audioCache.get(key) ?? undefined, accent);
  }

  let pending = audioInFlight.get(key);
  if (!pending) {
    pending = (async (): Promise<LiveWordAudioUrls | null> => {
      try {
        const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`);
        if (!res.ok) {
          audioCache.set(key, null);
          return null;
        }
        const data = (await res.json()) as DictApiEntry[];
        const urls = Array.isArray(data) ? extractAudioUrls(data) ?? null : null;
        audioCache.set(key, urls);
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

