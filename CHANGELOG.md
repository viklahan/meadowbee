# 📜 Changelog

All notable changes to **MeadowBee (by Beuk Studio)** are documented here. Build numbers match `APP_BUILD_NUMBER` in `src/buildVersion.ts` and the `/version.json` pre-boot PWA updater.

---

## Build #27 — Parent Hub All-Kids Progress & Together Mode
- **Added** a full **Together Mode (All Kids)** dashboard inside Parent Hub (`familyAnalytics.ts` & `ParentTogetherOverview.tsx`) featuring a Combined Family Totals KPI bar, side-by-side Kid Comparison cards, a color-coded stacked 7-day Family Activity chart with per-day child breakdown, merged Tricky Words with per-child attribution and bulk/individual pinning, Combined Bee Tier & 75-stage Meadow Map mastery progress, and Family Spelling Pattern insights with Focus All and printable family drill sheets.
- **Upgraded** Parent Hub Kid Account cards to display live at-a-glance points, mastered words, accuracy, rank, and Meadow Map stage counts for every child simultaneously while keeping Parent Hub inspection completely independent from the active child in Kid Mode.

## Build #26 — Zero-Suggestion Mobile Spelling Keyboard & Anti-Autocomplete Protection
- **Added** a shared `spellingInput.ts` helper and tactile `SpellingKeyboard` component that automatically opens a built-in, zero-suggestion QWERTY keyboard (`inputMode="none"`) on phones and touch tablets so iOS QuickType, Android Gboard, and Samsung Keyboard never reveal predictive word completions during spelling practice (with a 1-tap switch to the device keyboard if desired, while hardware keyboards always keep working).
- **Hardened** every word-practice form and input across **Voice Spelling Bee**, **Flash Cards**, **Mock Bee Stage**, **Family Bee Night**, **Family Word of the Day**, and **Word Bank** search with `autoComplete="off"`, `autoCorrect="off"`, `autoCapitalize="none"`, `spellCheck={false}`, `writingsuggestions="false"`, `aria-autocomplete="none"`, extension-autofill blocks, and per-word field names — while leaving the Landing Page bee-typing box untouched.

## Build #25 — Soft Watercolor Stationery Backgrounds Across All Cards
- **Painted** 4 bespoke, whisper-light watercolor stationery washes (Honey Gold, Wildflower Bouquet, Sunbeam Streak, and Sky Starlight) plus the neutral Botanical wash inside a shared `SoftCardBackdrop` component tuned for high-contrast readability in both Sunlit Day and Starlit Night modes.
- **Applied** thematic light card backgrounds across **Spelling Points**, **Today's Bouquet**, **Meadow Streak**, **Meadow Rank**, **Revision List**, **Personal & School Lists**, **Bee Level cards**, **Rewards Vault** (points cards, Treasure Chest gifts, Family Rewards, Rank Ladder, and Medallions), **Mini-Games Hub**, **Answer Revision List**, **Meadow Map** expeditions & stage cards, **Word Bank** controls, and **Parent Hub** dashboards.

## Build #24 — Unified Botanical Word Card Backdrops Across Every Page
- **Created** a shared `WordCardBackdrop` component combining the whisper-light watercolor botanical wash with an ultra-transparent diagonal italic serif letterpress print of the word itself.
- **Applied** the signature word-card backdrop across **Today's Daily Word List**, **Answer Revision List**, **Word Bank**, **Word Story Modal**, **Parent Hub**, **Family Word of the Day**, **Flash Cards**, **Voice Spelling Bee**, **Letter Scramble**, **Pattern Builder**, **Mock Bee Stage** (and post-stage scorecard), and **Family Bee Night** — strictly keeping the transparent word print hidden during active spelling prompts until solved or revealed.

## Build #23 — Doc Sync & Graceful Missing-Clue UX
- **Synced** `README.md`, `CHANGELOG.md`, `docs/PARENT_AND_KID_GUIDE.md`, and `docs/SELF_HOSTING_GUIDE.md` with current repository details (`viklahan/meadowbee.git`, 1,000-word custom list limit, 75-stage Meadow Map, and 120+ unit tests).
- **Improved** young-speller clue UX across `WordCluePanel.tsx`, `FlashcardsGame.tsx`, `FamilyWordOfDayCard.tsx`, and `wordOfTheDay.ts`: while live dictionary lookups run, buttons show calm loading text; unavailable clues are omitted cleanly instead of leaving dead disabled buttons or blank boxes; and **Family Word of the Day** prioritizes words with verified pre-filled definitions and sentences.

## Build #22 — Unique Chapter Stage Thumbnails & Strict Zero-Fabrication Audit
- **Assigned** 25 completely unique storybook illustrations per Bee expedition (zero duplicate thumbnails inside any chapter or across a Bee's 25 stages) with 6 new custom watercolor stage landscapes and dedicated chapter landmark banners, keeping uncleared stages muted in grayscale until completed.
- **Removed** all remaining synthetic sentence and origin fallbacks from `clueSafety.ts` and all game/print callers, backed by `wordIntegrity.test.ts` verifying zero lost words and zero fabricated clues.

## Build #21 — True Word Randomization Everywhere
- **Added** high-entropy Fisher-Yates shuffling and rolling session anti-repeat history (`wordShuffle.ts`) across Daily Meadow, Mini-Games, Voice Bee, Letter Scramble, Flash Cards, Pattern Builder, Mock Bee Stage, and Revision rounds so word sequences never repeat predictably.

## Build #19–#20 — Proper-Noun Live Lookups & Storybook Library / Rewards Art
- **Upgraded** `liveDictionary.ts` with case-preserving Wiktionary, Tatoeba, Datamuse, and English Wikipedia summary lookups for proper nouns and cultural loanwords (such as *Kutani*, *Meissen*, and *Rorschach*), eliminating generic *"English Lexicon"* boilerplate.
- **Added** watercolor banners to the Rewards Vault and Word Bank Explorer, plus whisper-light botanical washes and transparent letterpress word prints on Word Bank cards.

## Build #12–#18 — 1,000-Word Custom Lists, Illustrated Meadow Maps, Holiday Stickers & Mini-Games Art
- **Raised** Custom Word List capacity to **1,000 words per list** across `firestore.rules`, `firebase-blueprint.json`, and the CSV/TXT importer.
- **Expanded** the Meadow Map to **75 illustrated stages** (3 Bee expeditions × 5 chapters × 5 stages) with custom storybook panoramas, added the **Christmas Holiday Sticker Pack** giveaway, and added illustrated cards across the Mini-Games Hub.

## Build #11 — Crystal-Clear Audio, Zero-Fabrication Clues, Scripps 2:00 + 0:30 Clock & Competition Modes
- **Upgraded** pronunciation audio (`speechEngine.ts`, `liveDictionary.ts`, `mwClues.ts`) with multi-source human studio audio preloading (official Merriam-Webster CDN audio → cached `dictionaryapi.dev` → Wikimedia Commons → Neural/Enhanced TTS fallback), pitch-preserved `0.78×` studio human audio in Slow & Clear mode, zero overlapping SFX before speech, and a clean post-cancel TTS settle gap.
- **Enforced** strict zero-fabrication across all clues and stats: removed synthetic fallback sentences from `clueSafety.ts`, removed custom-word fabrication in `memoryTricks.ts`, upgraded MW & Wiktionary sentence selectors to reject short fragments, and display `—` for unpracticed accuracy metrics.
- **Added** authentic **Scripps 2:00 Regular Time + 0:30 Finish Time (2:30 total)** stage clock (`scrippsClock.ts`) with brass stage bell transition (`asmrAudio.playStageBell()`) and locked pronouncer clues during Finish Time in Voice Spelling Bee Stage Mode, Mock Spelling Bee Stage, and Family Bee Night.
- **Added** **Mock Spelling Bee Stage** (`MockBeeStage.tsx`) with Survival & 10-Word formats, 3 Hearts or 1-Strike rules, and a client-side `1600×1200` printable/downloadable **Champion Certificate PNG** (`certificateExport.ts`).
- **Added** **Pattern Builder** (`PatternBuilderGame.tsx`) targeting 7 orthographic spelling pattern families, plus **Pass-and-Play Family Bee Night** (`FamilyBeeNight.tsx`) for 2–4 local players with privacy handoffs and per-player Bee Tier handicaps.
- **Added** true **Spaced-Repetition Scheduling** (`nextReviewAtMs` in `spacedRepetition.ts` + Firestore), **Spelling Pattern Weakness Breakdown** & live **Competition Coverage** in Parent Hub, cross-device **Cloud-Synced Family Word of the Day** (`/users/{parentId}/wordOfDay/{dateKey}`), **Reading Comfort Mode** (dyslexia-friendly spacing), streamlined mobile Daily Meadow drawers, and reactive `useWordBank()` updates in Word Bank Explorer and Parent Hub.

## Build #10 — True Download-Once 4,075-Word Caching & Bulletproof Mobile PWA Updates
- **Improved** official word-list loading (`officialListRemote.ts`) to be true **Download-Once Cache-First**: once all 4,075 words are stored in IndexedDB, phones open straight into all 4,075 words with **0 Firestore reads** on startup and perform a quiet background version check at most once every 7 days.
- **Added** automatic Firebase ID-token refresh retry, per-chunk cellular retry, automatic reconnect recovery (`online` + app resume), and a one-tap **Retry 4,075-Word Download** button if a fresh install starts offline.
- **Hardened** the mobile PWA updater (`appUpdater.ts` & `main.tsx`) to unregister stale Service Workers, clear only HTTP Cache Storage (preserving IndexedDB & login), and navigate via a cache-busting query param (`?_mbv=N`) that cleans itself up after booting.
- **Added** a mobile-friendly **App Version & Offline Word Bank** card inside **Family Accounts** and **Help → Android & Offline** displaying the live Build #, cached word count, **Check for App Update**, and **Reload Word List** actions.

## Build #9 — Interactive Website Tour & Open-Source Storybook Showcase
- **Added** interactive 7-chapter **Website Tour** modal (`WebsiteTourModal.tsx`) accessible via the **Tour** button on the welcome page, the `?tour=1` deep link, and **Take Visual Tour** inside the Help Guide.
- **Added** Day/Night, Desktop/Mobile, and Voice Bee/Scramble chapter switchers with keyboard navigation (`←`, `→`, `Esc`).
- **Added** custom 16:9 Beuk Studio storybook GitHub hero banner and 10 live desktop/mobile tour screenshots (`public/tour/`), excluded from the PWA Service Worker precache (`globIgnores`) to keep offline installs fast and lean.
- **Added** complete documentation suite: redesigned `README.md`, `docs/TOUR.md`, `docs/ARCHITECTURE.md` (with 4 Mermaid diagrams), `docs/PARENT_AND_KID_GUIDE.md`, `docs/PWA_OFFLINE_GUIDE.md`, `docs/STICKER_GIVEAWAY_GUIDE.md`, `docs/SELF_HOSTING_GUIDE.md`, `CONTRIBUTING.md`, and `.github/` issue & PR templates.
- **Fixed** dark-mode surface contrast on Boss Milestone and locked stage cards in `MeadowMapView.tsx`.

## Build #8 — Free 12-Sticker Pack Giveaway Studio
- **Added** the public **Free 12-Sticker Pack Giveaway** (`?stickers=free` deep link, welcome banner, and Rewards Vault entry) featuring 6 Meadow Characters and 6 Meadow & Crest Emblems.
- **Added** 6 custom die-cut character & hive illustrations (`Clover Bunny`, `Sunny Chick`, `Pippin Fox`, `Bluebell Owl`, `Daisy Lamb`, and `Golden Skep Hive`).
- **Added** 100% client-side HTML5 Canvas exporter (`src/utils/stickerExport.ts`) generating `1024×1024` transparent die-cut PNGs and `300 DPI` (`2550×3300 px`) US Letter printable sheets, backed by automated unit tests.

## Build #7 — Hybrid Native Phone Keyboard + Optional Letter Pad
- **Improved** Voice Spelling Bee input so tapping the answer box on phones and tablets opens the device's **native keyboard** (with autocorrect, autocapitalize, and spellcheck disabled).
- **Added** an instant **Letter Pad** toggle so kids and parents can switch between the native keyboard and the tactile on-screen A–Z keypad anytime.
- **Hardened** PWA update recovery with pre-boot `/version.json` cache busting and reload-loop protection.

## Build #6 — Google Account Picker & Multi-Family Auth Polish
- **Fixed** Google Sign-In silently auto-reusing a single cached Gmail session by enforcing `prompt: 'select_account'` on `GoogleAuthProvider`.
- **Improved** Family Accounts switcher UX and clearer error messaging for unauthorized preview domains.

## Build #5 — Pre-Boot Self-Healing PWA & Amplify Cache Hygiene
- **Added** `src/sw.ts` (`injectManifest` Workbox Service Worker) and `src/utils/appUpdater.ts` pre-boot version gate against `/version.json`.
- **Added** `customHttp.yml` no-cache headers for AWS Amplify (`index.html`, `sw.js`, `manifest.webmanifest`, `version.json`).

## Build #4 — Parent Hub, CSV/TXT Import & Printable Study Sheets
- **Added** 4-digit Parent PIN gate, bulk CSV/TXT custom word list importer (up to 100 words), and clean printable study sheets.
- **Added** Parent-approved **Family Wishes** alongside Spendable vs. Lifetime Rank Points.

## Build #3 — 12-Stage Meadow Map & Red → Green Guided Revision
- **Added** illustrated 12-stage Meadow Map across **Clover Valley**, **Honeybrook Ridge**, and **Summit Meadow** with Stages 4, 8, and 12 Boss Milestones.
- **Added** gentle 3-round **Red → Orange → Green** guided revision engine and automated mastery tests.

## Build #2 — Day & Night Storybook Theme & Bee Swarm Header
- **Added** automatic time-of-day **Sunlit Day Meadow** and **Starlit Night Meadow** palettes with interactive bee/firefly swarm animation.

## Build #1 — Initial MeadowBee Launch
- **Launched** Voice Spelling Bee, Letter Scramble, Daily Bouquet, Web Speech Bee Judge clues, Zinnia Bee's Cozy Meadow Rewards Vault, and Firebase family sync.
