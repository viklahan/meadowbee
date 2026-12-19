/**
 * Fills official-list clue gaps that Merriam-Webster left blank, from Wiktionary.
 *
 *   npx tsx scripts/enrich-from-wiktionary.ts [--tier two_bee] [--limit 900] [--offline] [--dry-run]
 *
 * - Only words with a blank definition, sentence, word history or pronunciation AFTER the
 *   MW fill (data/private/mw-<year>.json) are looked up. MW stays first; Wiktionary only
 *   fills blanks, and the app labels each such field "Wiktionary" (V, 2026-12-18).
 * - Two sources, both Wiktionary data under CC BY-SA 4.0:
 *     freedictionaryapi.com  senses, usage examples, IPA (limit 1,000 requests/hour/IP)
 *     en.wiktionary.org      page text, for the English "Etymology" paragraph
 *   Requests are paced (≥3.7 s apart for freedictionaryapi.com) to stay under the limit.
 * - Every response (including "no page" 404s) is cached raw in data/private/wikt-cache/,
 *   so re-runs resume and never re-ask. Errors and rate-limit replies are never cached.
 * - data/private/wikt-<year>.json is rebuilt from the cache at the end (or alone with
 *   --offline). Everything stays in gitignored data/private/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { applyMwClues, buildOfficialEntries, type OfficialListFile } from '../src/data/officialList';
import type { MwCluesFile } from '../src/data/mwClues';
import { extractWiktClues, type FreeDictResponse, type WiktCluesFile, type WiktResult } from '../src/data/wiktClues';
import type { BeeTier, WordEntry } from '../src/types';

const PRIVATE = path.resolve(import.meta.dirname, '..', 'data', 'private');
const CACHE = path.join(PRIVATE, 'wikt-cache');
const USER_AGENT = 'MeadowBee-word-fill/1.0 (non-commercial family spelling practice)';

type Kind = 'freedict' | 'page';
interface CacheRecord {
  word: string;
  kind: Kind;
  fetchedAt: string;
  /** null = the source has no page for this word (404). */
  body: unknown;
}

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const OFFLINE = args.includes('--offline');
const DRY = args.includes('--dry-run');
const LIMIT = Number(flag('limit') ?? 900);
const TIER = flag('tier') as BeeTier | undefined;

const GAP_MS: Record<Kind, number> = { freedict: 3700, page: 3000 };
const MAX_RETRIES = 5;
const lastAt: Record<Kind, number> = { freedict: 0, page: 0 };
const used: Record<Kind, number> = { freedict: 0, page: 0 };
let stopped: string | null = null;

const cachePath = (kind: Kind, word: string) => path.join(CACHE, kind, `${encodeURIComponent(word.toLowerCase())}.json`);

function readCache(kind: Kind, word: string): CacheRecord | null {
  const p = cachePath(kind, word);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as CacheRecord) : null;
}

function urlFor(kind: Kind, word: string): string {
  const w = encodeURIComponent(word);
  return kind === 'freedict'
    ? `https://freedictionaryapi.com/api/v1/entries/en/${w}`
    : `https://en.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&redirects=1&titles=${w}`;
}

/** Cached record, or a fresh fetch (cached on success). null = not available this run. */
async function lookup(kind: Kind, word: string): Promise<CacheRecord | null> {
  const hit = readCache(kind, word);
  if (hit || OFFLINE) return hit;
  if (stopped || used.freedict + used.page >= LIMIT * 2 || used[kind] >= LIMIT) return null;

  let body: unknown;
  let res: Response | null = null;
  try {
    for (let attempt = 0; ; attempt++) {
      const wait = lastAt[kind] + GAP_MS[kind] - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastAt[kind] = Date.now();
      used[kind]++;
      res = await fetch(urlFor(kind, word), { headers: { 'User-Agent': USER_AGENT } });
      if (res.status !== 429) break;
      if (attempt >= MAX_RETRIES) {
        stopped = `${kind}: still rate limited (HTTP 429) after ${MAX_RETRIES} waits, run again later`;
        return null;
      }
      // Back off as the server asks (Retry-After seconds), else a minute.
      const retryAfter = Number(res.headers.get('retry-after'));
      const backoff = (Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60) * 1000;
      console.log(`  ${kind} rate limited; waiting ${Math.round(backoff / 1000)} s`);
      await new Promise((r) => setTimeout(r, backoff));
    }
    if (res.status === 404) body = null;
    else if (!res.ok) {
      stopped = `${kind}: HTTP ${res.status}`;
      return null;
    } else body = await res.json();
  } catch (e) {
    stopped = `${kind}: request failed: ${(e as Error).message}`;
    return null;
  }
  if (kind === 'page') {
    // MediaWiki answers 200 with a "missing" page instead of 404.
    const pages = (body as { query?: { pages?: Record<string, { missing?: string; extract?: string }> } })?.query?.pages;
    const page = pages ? Object.values(pages)[0] : undefined;
    body = page && !('missing' in page) ? { extract: page.extract ?? '' } : null;
  }
  const rec: CacheRecord = { word, kind, fetchedAt: new Date().toISOString(), body };
  fs.mkdirSync(path.dirname(cachePath(kind, word)), { recursive: true });
  fs.writeFileSync(cachePath(kind, word), JSON.stringify(rec));
  return rec;
}

const blank = (s: string) => !s.trim();
function needsWikt(e: WordEntry): boolean {
  return blank(e.definition) || blank(e.sentence) || blank(e.wordHistory) || blank(e.pronunciation);
}

async function resolve(e: WordEntry): Promise<WiktResult | null> {
  const dict = await lookup('freedict', e.word);
  if (!dict) return null;
  // Page text is only needed for word history, and only if there is a page at all.
  let pageText = '';
  if (dict.body && blank(e.wordHistory)) {
    const page = await lookup('page', e.word);
    if (!page) return null;
    pageText = (page.body as { extract?: string } | null)?.extract ?? '';
  }
  return extractWiktClues(e.word, dict.body as FreeDictResponse | null, pageText, dict.fetchedAt);
}

async function main() {
  const listFile = fs.readdirSync(PRIVATE).filter((f) => /^woc-\d{4}\.json$/.test(f)).sort().pop();
  if (!listFile) throw new Error('No data/private/woc-<year>.json — load the official list first.');
  const year = listFile.match(/\d{4}/)![0];
  const list = JSON.parse(fs.readFileSync(path.join(PRIVATE, listFile), 'utf8')) as OfficialListFile;
  const mwPath = path.join(PRIVATE, `mw-${year}.json`);
  const mw = fs.existsSync(mwPath) ? (JSON.parse(fs.readFileSync(mwPath, 'utf8')) as MwCluesFile) : null;

  let entries = buildOfficialEntries(list).filter((e) => !TIER || e.tier === TIER);
  if (mw) entries = applyMwClues(entries, mw);
  const targets = entries.filter(needsWikt);
  const noDef = targets.filter((e) => blank(e.definition)).length;
  console.log(`${entries.length} words${TIER ? ` (${TIER})` : ''}; ${targets.length} have a blank field after Merriam-Webster (${noDef} with no definition)`);
  if (DRY) return;

  const words: WiktCluesFile['words'] = {};
  let filled = 0, blocked = 0, pending = 0;
  const reasons: Record<string, number> = {};
  for (const [i, e] of targets.entries()) {
    const r = await resolve(e);
    if (!r) { pending++; continue; }
    words[e.id] = r;
    if (r.status === 'filled') filled++;
    else { blocked++; reasons[r.reason] = (reasons[r.reason] ?? 0) + 1; }
    if ((i + 1) % 100 === 0) console.log(`  ${i + 1}/${targets.length} …`);
  }

  const outPath = path.join(PRIVATE, `wikt-${year}.json`);
  const prev: WiktCluesFile | null = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : null;
  const processed = new Set(entries.map((e) => e.id));
  const out: WiktCluesFile = {
    source: 'Wiktionary (CC BY-SA 4.0) via freedictionaryapi.com and en.wiktionary.org',
    generatedAt: new Date().toISOString(),
    words: {
      ...Object.fromEntries(Object.entries(prev?.words ?? {}).filter(([id]) => !processed.has(id))),
      ...words,
    },
  };
  fs.writeFileSync(outPath, JSON.stringify(out, null, 1));

  console.log(`\n${targets.length} looked up: ${filled} filled, ${blocked} blocked ${JSON.stringify(reasons)}, ${pending} not fetched yet`);
  console.log(`requests this run: freedictionaryapi.com ${used.freedict}, en.wiktionary.org ${used.page}`);
  if (stopped) console.log(`stopped ${stopped}`);
  console.log(`wrote ${path.relative(process.cwd(), outPath)} (${Object.keys(out.words).length} words total)`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
