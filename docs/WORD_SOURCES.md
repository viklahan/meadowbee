# MeadowBee word sources

## Current state (2026-12-16)

| What | Count | Status |
|---|---|---|
| Curated entries (`src/data/featuredWords.ts`) | 90 (30 / 30 / 30) | Shown. Hand-written, **not yet checked against Merriam-Webster**. |
| Generated entries (`wordEnricher.ts` templates) | 3,910 | **Hidden** (`INCLUDE_GENERATED_WORDS = false`). Placeholder definitions, guessed parts of speech, heuristic pronunciations. |

`src/data/wordBank.test.ts` fails if any generated entry reaches the app.

The 4,000-word list in `lexiconRaw.ts` is **not** the official Scripps list. It mimics the
Scripps structure (One/Two/Three Bee, 4,000 words) but the words themselves are filler.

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

The Scripps lists are copyrighted. Personal family study is fine. **Don't commit the list
or M-W definitions to a public GitHub repo** — keep imported data in a gitignored file
(e.g. `data/private/`) or keep the repo private.

## Import plan (not built yet)

1. A parent pastes or downloads the official list → `data/private/wordlist.txt` (one word per line, with tier).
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
