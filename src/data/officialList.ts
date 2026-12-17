import type { BeeTier, WordEntry } from '../types';
import { spellingKey } from '../utils/spelling';

/**
 * Scripps "Words of the Champions" list, as produced by scripts/parse-woc.py.
 *
 * The list is copyrighted (The E.W. Scripps Company) and the repo is public, so the JSON
 * lives in data/private/ (gitignored) and is picked up at build/dev time when present.
 * A fresh clone, CI, or the Node test runner simply gets an empty list.
 */
export interface OfficialListEntry {
  word: string;
  variants: string[];
  page: number;
  marks?: Record<string, number>;
  sourceNote?: string;
}

export interface OfficialListFile {
  source: string;
  tiers: Record<BeeTier, OfficialListEntry[]>;
}

export interface OfficialList {
  /** e.g. "2027", from the file name woc-2027.json */
  year: string;
  source: string;
  entries: WordEntry[];
}

const TIERS: BeeTier[] = ['one_bee', 'two_bee', 'three_bee'];

/** Stable across list years so progress on a word carries over: woc_<letters>. */
export function officialWordId(word: string): string {
  return `woc_${spellingKey(word)}`;
}

/**
 * Turns the parsed list into playable entries. Only what the list prints is used:
 * spelling, tier, alternates, and any printed note. Every clue field stays '' — the UI
 * shows those as "not verified yet" until a real dictionary source fills them.
 */
export function buildOfficialEntries(file: OfficialListFile): WordEntry[] {
  const out: WordEntry[] = [];
  const seen = new Set<string>();
  for (const tier of TIERS) {
    (file.tiers[tier] ?? []).forEach((src, i) => {
      const word = src.word.trim();
      const id = officialWordId(word);
      if (!word || word.length > 48 || id === 'woc_' || seen.has(id)) return;
      seen.add(id);
      out.push({
        id,
        word,
        tier,
        listNumber: i + 1,
        partOfSpeech: '',
        syllables: '',
        pronunciation: '',
        origin: '',
        wordHistory: '',
        definition: '',
        sentence: '',
        contentSource: 'official',
        alternateSpellings: src.variants.filter((v) => v.trim() && v.trim() !== word),
        ...(src.sourceNote ? { sourceNote: src.sourceNote } : {}),
      });
    });
  }
  return out;
}

function loadFromPrivateData(): OfficialList | null {
  let modules: Record<string, unknown> = {};
  try {
    // Vite replaces this call at build time; under plain Node (tests) it throws → no list.
    modules = import.meta.glob('../../data/private/woc-*.json', { eager: true, import: 'default' });
  } catch {
    return null;
  }
  const paths = Object.keys(modules).sort();
  const latest = paths[paths.length - 1];
  if (!latest) return null;
  const file = modules[latest] as OfficialListFile;
  const year = latest.match(/woc-(\d{4})\.json$/)?.[1] ?? '';
  return { year, source: file.source, entries: buildOfficialEntries(file) };
}

export const OFFICIAL_LIST: OfficialList | null = loadFromPrivateData();
