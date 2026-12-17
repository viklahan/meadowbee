# MeadowBee word sources

## Current state (2026-12-16)

| What | Count | Status |
|---|---|---|
| **Official 2027 Words of the Champions** (`data/private/woc-2027.json`, gitignored) | 4,000 (1,000 / 2,000 / 1,000) | Shown when the file is present. Spellings, tiers and printed alternate spellings only; definitions, origins, sentences and pronunciations are **blank and labelled "not loaded yet"** until filled from Merriam-Webster. |
| Curated entries (`src/data/featuredWords.ts`) | 90 → 75 extras | 15 are also official words: they keep their id and hand-written clues but take the official tier. Clues are **not yet checked against Merriam-Webster**. |
| Generated entries (`wordEnricher.ts` templates) | 3,910 | **Hidden** (`INCLUDE_GENERATED_WORDS = false`). Placeholder content; never used for official words. |

Without `data/private/woc-2027.json` (fresh clone, CI, `npm test`) the app falls back to the 90 hand-written words.

### Loading the official list

1. Put the Scripps "words only" PDF at `data/private/woc-2027.pdf`.
2. `pip install pymupdf`, then from `data/private/`: `python -P ../../scripts/parse-woc.py woc-2027.pdf woc-2027.json`
3. `npm test` — `officialList.test.ts` asserts exactly 4,000 unique words, 1,000 / 2,000 / 1,000, Firestore-safe ids.
4. Restart the dev server. Ids are `woc_<letters>` with no year, so progress carries over to next year's list.

Validated 2026-12-16 two ways (PyMuPDF line boxes vs pdftotext layout split): both 4,000, zero
mismatches; 58 "OR" alternates + 1 slash pair = 59 alternates in the JSON.

**Quirks printed in the 2027 PDF, kept verbatim (not corrected):** `bolivar (need to add)`,
`criticized OR criticized*` (identical variant), and "page XX" placeholders — the file looks like
a near-final draft. Both entries carry a `sourceNote`.

### Grading

`src/utils/spelling.ts` grades on letters only: accents folded (château → chateau), case,
spaces, hyphens and apostrophes dropped, and any printed alternate accepted. Whether real
bees require spoken hyphens/spaces/accents was **not verified** — tighten here if needed.

## Where the real words come from

| Source | What it gives you | Access |
|---|---|---|
| **School Spelling Bee Study List** (Scripps) | 450 words, part of Words of the Champions; the usual list for classroom and school bees | Parent account on spellingbee.com, or the Word Club app |
| **Words of the Champions** (Scripps) | 4,000 words in One/Two/Three Bee levels; the official Round 1–2 source for the 2026 national contest | Enrolled schools (from Aug 19, 2025), Amazon purchase, or the Word Club app |
| **Word Club app** (Scripps, free) | All 4,000 WotC words + the 450 school words, with audio by official pronouncer Dr. Jacques Bailly | App Store / Google Play |
| **Merriam-Webster Dictionary API** | Definition, part of speech (`fl`), pronunciation (`hwi.prs`, audio file name), etymology (`et`) | Free key at dictionaryapi.com: non-commercial use, 1,000 queries/day, up to two reference APIs |

All Words of the Champions words are in Merriam-Webster Unabridged, the Bee's official dictionary.

**Check first:** which list does Myra's school or district bee actually use? Many local
bees use the 450-word school list; some districts publish their own.

## Copyright caution

The Scripps lists are copyrighted (© The E.W. Scripps Company). This repo is **public**:
the PDF and JSON live in gitignored `data/private/` and must never be committed. Note that
`npm run build` bundles the list into `dist/` — a build deployed publicly would distribute it.

## Definitions: Merriam-Webster fill (not built yet — needs an API key)

1. ~~Get the official list~~ done: `data/private/woc-2027.json`.
2. `scripts/enrich-from-mw.ts` calls the M-W API using a key from `.env`, caches every
   response to `data/private/mw-cache/<word>.json`, and builds entries stamped
   `contentSource: 'merriam-webster'` with a fetch date. The 450-word list fits in one
   day's quota; all 4,000 words take 4 days.
3. A word with no M-W match is marked `blocked/needs-source`, never filled in.

## Sources

- [Scripps: What is Words of the Champions?](https://spellingbee.com/faq/what-words-champions)
- [Scripps study resources](https://spellingbee.com/resources)
- [2026 Spelling Bee Official Rules (PDF)](https://spellingbee.com/sites/default/files/inline-files/SCRIPPS--2026%20SPELLING%20BEE%20OFFICIAL%20RULES_FINAL.pdf)
- [Word Club app (App Store)](https://apps.apple.com/app/id1479862742)
- [Scripps Word Club launch announcement](https://ir.scripps.com/news-releases/news-release-details/scripps-national-spelling-bee-launches-word-club-app)
- [Merriam-Webster API FAQ](https://dictionaryapi.com/info/frequently-asked-questions)
- [Merriam-Webster API terms](https://dictionaryapi.com/info/terms-of-service)
- [Merriam-Webster JSON format docs](https://dictionaryapi.com/products/json)
