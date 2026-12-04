# Flashcard Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static Next.js site on Vercel where one learner studies the PT-BR deck in `data/words/*.tsv` with Anki-style spaced repetition, with progress kept in her browser.

**Architecture:**
- A Node prebuild step turns the TSVs into `src/generated/deck.json`, which the app bundles. Audio clips are served from `public/audio/`.
- All logic is pure TypeScript under `src/lib/` and covered by Vitest:
  - deck parsing and ordering,
  - scheduling (FSRS) and the session queue,
  - storage (schema, migrations, backup).
- One client-side page switches between Home, Study, Settings and the iPhone install screen. A hand-written service worker makes the app work offline.

**Tech Stack:** Next.js 16 (App Router, `output: 'export'`), React, TypeScript, `ts-fsrs` 6, Vitest, `tsx` for the prebuild script. Node 22.

**Spec:** `docs/superpowers/specs/2026-12-04-flashcard-site-design.md`

## Global Constraints

- **No server code.** `output: 'export'`; no API routes, no server actions, no middleware.
- **`localStorage` access only in the browser.** Only inside effects or event handlers in client components, never during render. Server and client must render the same first HTML.
- **Stored progress** lives under one `localStorage` key, `"ptbr-flashcards"`, with a `schemaVersion` field.
  - Any change to its shape needs a version bump plus a migration plus a test.
  - Data from an older version is never discarded.
- **Card ID** is `"<pt.toLowerCase()>|pt-en"` or `"<pt.toLowerCase()>|en-pt"`, e.g. `se lembrar|en-pt`.
- **Study day** starts at 04:00 local time.
- **Defaults:** 15 new cards a day; autoplay on; backup reminder after 21 days.
- **Audio names:** `ptbr_<first 16 hex of sha1("pt-BR-FranciscaNeural|" + text)>.mp3`, identical to `scripts/build_deck.py`.
- **Content:** UI text in English; card content stays PT-BR; noun gender colors are masculine blue `#1f6feb` and feminine `#d6336c`.
- **Next.js docs:** before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/`, as `CLAUDE.md` requires.
  - Next 16 may differ from what you remember.
  - Check at least: static exports, the metadata manifest file, and `"use client"`.

## Review Focus

1. **iPhone audio after the first tap.**
   - iOS blocks `play()` that isn't inside a user gesture, so autoplay on the next card would silently fail.
   - Expected: after she taps "Start studying", every card's autoplay works.
   - Fix: one shared `<audio>` element, unlocked in that tap handler. Task 7 has a test that `unlock()` is called from the start handler.
2. **Audio through the service worker on iOS.**
   - Safari sends `Range` requests for media, and a cached full response breaks playback.
   - Expected: cached clips play offline.
   - Fix: the player fetches the clip and plays a blob URL, so the media element never asks the service worker directly. Task 8 test: `/audio/` requests are served cache-first; Task 7 test: the player uses `fetch` and `URL.createObjectURL`.
3. **Corrupt or unreadable stored data.**
   - Example: half-written JSON, or a `schemaVersion` newer than the app.
   - Expected: nothing is overwritten. The raw string is copied to a rescue key, and the app says so instead of silently starting at zero.
   - Tests in Task 4.
4. **Studying across the 04:00 boundary and midnight.**
   - Example: a review at 01:30 counts for the previous study day for the new-card limit, the sibling rule and the streak.
   - Tests in Tasks 3 and 5.
5. **Restoring a backup from another file or an older schema.**
   - Example: wrong JSON, someone else's file, an older `schemaVersion`.
   - Expected: invalid files are rejected with a message and current progress stays untouched; old versions are migrated.
   - Tests in Task 4.

---

## File structure

```
package.json, tsconfig.json, next.config.ts, vitest.config.ts
scripts/build_deck.py           (modify: AUDIO_DIR → public/audio)
scripts/build-cards.ts          prebuild: TSV → src/generated/deck.json, keeps data/order.txt
data/order.txt                  committed new-card order, one headword per line
public/audio/*.mp3              moved from build/audio, committed
public/sw.js                    service worker
public/icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
src/generated/deck.json         generated, gitignored
src/lib/deck/types.ts           Word, CardId, Direction
src/lib/deck/parse.ts           TSV parsing + validation (mirrors build_deck.py)
src/lib/deck/order.ts           round-robin order + order.txt merge
src/lib/deck/audio-name.ts      audioName(text)
src/lib/srs/day.ts              study-day math (04:00 boundary)
src/lib/srs/scheduler.ts        ts-fsrs wrapper, interval labels
src/lib/srs/queue.ts            what to study next, sibling rule, new limit
src/lib/srs/stats.ts            home numbers, streak, backup reminder
src/lib/storage/schema.ts       Progress type, versions, migrate()
src/lib/storage/store.ts        load/save with rescue on corruption
src/lib/storage/backup.ts       export/parse backup files
src/lib/platform.ts             iOS / standalone detection
src/lib/audio-player.ts         shared audio element, unlock, play
src/app/layout.tsx, page.tsx, manifest.ts, globals.css
src/components/App.tsx, Home.tsx, Study.tsx, CardView.tsx, Settings.tsx, InstallGate.tsx
src/components/useProgress.ts
tests/**/*.test.ts              mirrors src/lib
```

---

### Task 1: Project scaffold, audio move, first commit

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `tests/smoke.test.ts`
- Modify: `scripts/build_deck.py:28` (`AUDIO_DIR`), `.gitignore`
- Move: `build/audio/*.mp3` → `public/audio/`

**Interfaces:**
- Produces:
  - `npm test` (Vitest) and `npm run build` (static export to `out/`).
  - `@/` path alias pointing to `src/`.

- [ ] **Step 1: Ask before the first commit.** The repo has no commits. Ask Danilo whether to commit the existing files (word lists, `scripts/build_deck.py`, spec, this plan, `CLAUDE.md`, `.gitignore`, `requirements.txt`) as the first commit. If yes:
  - Create a `main` branch first; git reports `main` as the main branch.
  - Commit with `chore: word lists, deck build script, site design and plan`.
- [ ] **Step 2: Scaffold.**
  - Create a Next.js app in place: TypeScript, App Router, `src/` dir, no Tailwind, ESLint on. Do not overwrite `CLAUDE.md` or `.gitignore`; merge the ignore entries `node_modules/`, `.next/`, `out/`, `src/generated/`.
  - Add dev dependencies `vitest`, `tsx`, `@types/node`, and the dependency `ts-fsrs@^6`.
  - Scripts:
    - `"prebuild": "tsx scripts/build-cards.ts"`; until Task 2 exists, use a placeholder that exits 0.
    - `"test": "vitest run"`.
- [ ] **Step 3:** `next.config.ts` sets `output: 'export'`, `images: { unoptimized: true }`, `trailingSlash: false`. Check the option names against `node_modules/next/dist/docs/`.
- [ ] **Step 4: Smoke test.** Write `tests/smoke.test.ts`, which asserts `1 + 1 === 2`. Run `npm test`; expect 1 passed.
- [ ] **Step 5: Move the audio.**
  - `mkdir -p public/audio && mv build/audio/*.mp3 public/audio/`.
  - In `scripts/build_deck.py`, set `AUDIO_DIR = ROOT / "public" / "audio"` and update the docstring line that mentions build/audio, if any.
  - Run `.venv/bin/python scripts/build_deck.py --check-only`. Expected: `1597 rows, 0 errors`.
  - Run `ls public/audio | wc -l`. Expected: `3187`.
- [ ] **Step 6: Build.** Run `npm run build`. Expected: it succeeds and `out/index.html` exists.
- [ ] **Step 7: Commit** (only if Danilo agreed to commits in Step 1).

```bash
git add -A && git commit -m "chore: scaffold Next.js static site, move audio to public/audio"
```

### Task 2: Deck parsing, order file, prebuild

**Files:**
- Create: `src/lib/deck/types.ts`, `src/lib/deck/parse.ts`, `src/lib/deck/order.ts`, `src/lib/deck/audio-name.ts`, `scripts/build-cards.ts`, `data/order.txt` (generated, committed)
- Test: `tests/deck/parse.test.ts`, `tests/deck/order.test.ts`, `tests/deck/audio-name.test.ts`

**Interfaces:**
- Produces:
  - Deck types:

    ```ts
    type Direction = 'pt-en' | 'en-pt'
    type CardId = string  // `${pt.toLowerCase()}|${Direction}`
    interface Word { pt: string; en: string; pos: string; gender: '' | 'm' | 'f';
      sentencePt: string; sentenceEn: string; topic: string;
      wordAudio: string; sentenceAudio: string }  // file names under /audio/
    interface Deck { words: Word[] }  // already in new-card order
    ```

  - Functions:
    - `cardId(word: Word, dir: Direction): CardId`
    - `parseTsv(fileName: string, text: string): { rows: Omit<Word,'wordAudio'|'sentenceAudio'>[]; errors: string[] }`
    - `audioName(text: string): string`
    - `roundRobin(byTopic: string[][]): string[]`
    - `mergeOrder(existing: string[], headwordsByTopic: string[][]): string[]`
  - Data: `src/generated/deck.json` (shape `Deck`).

- [ ] **Step 1: Write failing tests.**
  - `audioName("a praia")` equals the value from `python3 -c 'import hashlib;print("ptbr_"+hashlib.sha1("pt-BR-FranciscaNeural|a praia".encode()).hexdigest()[:16]+".mp3")'`. Paste the literal.
  - `parseTsv` reports an error for each of these: bad header, wrong field count, unknown pos, noun without `m`/`f`, non-noun with gender, `"o autocarro"`, `"estou a comer"`.
  - `parseTsv` accepts `"o gelado"` (not on the European list).
  - `parseTsv("02-verbs.tsv", …)` gives topic `verbs`.
  - `roundRobin([["a","b","c"],["x"],["p","q"]])` → `["a","x","p","b","q","c"]`.
  - `mergeOrder(["b","a","gone"], [["a","b","new1"],["new2"]])` → `["b","a","new1","new2"]`. Kept words keep their position, removed words drop out, new words are appended in round-robin order.
  - Headwords compare lowercased: `mergeOrder(["Oi"], [["oi"]])` → `["oi"]`.
- [ ] **Step 2:** Run `npm test`. Expect failures (modules missing).
- [ ] **Step 3: Implement the four modules.**
  - Port the validation and the `EUROPEAN` regex list from `scripts/build_deck.py:37-91` exactly, including the cross-file duplicate check, done in the script over all files.
  - `audioName` uses `node:crypto`. It is only ever called at build time.
- [ ] **Step 4: Write `scripts/build-cards.ts`.**
  1. Read `data/words/*.tsv` sorted by name and parse them; check duplicates across files. On any error, print each one and `process.exit(1)`.
  2. Read `data/order.txt` (missing means an empty list) and run `mergeOrder`.
     - If the result differs and `process.env.VERCEL` is set, exit 1 with "data/order.txt is stale: run npm run cards and commit it".
     - Otherwise write the file.
  3. For each word, check that `public/audio/<name>` exists for both clips. A missing clip is an error.
  4. Write `src/generated/deck.json` in order.

  Add `"cards": "tsx scripts/build-cards.ts"` and point `prebuild` at it.
- [ ] **Step 5: Verify.**
  - Run `npm test` (all pass).
  - Run `npm run cards`. Expected: `data/order.txt` has 1597 lines, `src/generated/deck.json` exists, and its first words alternate topics (`core`, `verbs`, `people`, …).
- [ ] **Step 6: Commit.** `feat: prebuild deck.json and frozen new-card order from TSVs`

### Task 3: Study day and scheduler

**Files:**
- Create: `src/lib/srs/day.ts`, `src/lib/srs/scheduler.ts`
- Test: `tests/srs/day.test.ts`, `tests/srs/scheduler.test.ts`

**Interfaces:**
- Produces:
  - Day functions:
    - `studyDay(at: Date): string`: local `YYYY-MM-DD` of `at` minus 4 hours.
    - `nextDayStart(at: Date): Date`: the next local 04:00 after `at`.
    - `daysBetween(a: string, b: string): number`
  - The stored card type:

    ```ts
    type StoredCard = { due: string; stability: number; difficulty: number; elapsed_days: number;
      scheduled_days: number; learning_steps: number; reps: number; lapses: number;
      state: 0|1|2|3; last_review?: string; introducedOn: string }
    ```

    These are ts-fsrs `Card` fields with dates as ISO strings. Match the field names to the installed ts-fsrs `Card` type. `introducedOn` is the study day of the first rating.
  - Scheduler functions:
    - `type Grade = 1|2|3|4` (Again, Hard, Good, Easy)
    - `rate(card: StoredCard | undefined, grade: Grade, now: Date): StoredCard`
    - `previewLabels(card: StoredCard | undefined, now: Date): Record<Grade, string>`

- [ ] **Step 1: Write failing tests.**
  - `studyDay(new Date(2026,11,5,1,30))` → `"2026-12-04"`.
  - `studyDay(new Date(2026,11,5,4,0))` → `"2026-12-05"`.
  - `nextDayStart(new Date(2026,11,4,23,0))` → local 2026-12-05 04:00.
  - `nextDayStart(new Date(2026,11,5,2,0))` → local 2026-12-05 04:00.
  - `rate(undefined, 3, now)` returns `reps === 1`, `introducedOn === studyDay(now)`, `due > now`.
  - Rating an existing card keeps its `introducedOn`.
  - The stored card is JSON round-trippable: `rate(JSON.parse(JSON.stringify(c)), 3, later)` doesn't throw.
  - `previewLabels(undefined, now)[1]` is `"1 min"`; labels use `min`, `h`, `day(s)`, `mo`.
  - Run the tests with `TZ=Europe/Lisbon` set in `vitest.config.ts` (`test.env`) so the dates are deterministic.
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3: Implement.**
  - Use `fsrs(generatorParameters())` from ts-fsrs with defaults; `createEmptyCard(now)` for new cards; `f.next(card, now, grade)` to rate; `f.repeat(card, now)` for the labels.
  - Convert ISO strings to and from `Date` at the boundary.
- [ ] **Step 4:** Run `npm test`; all pass.
- [ ] **Step 5: Commit.** `feat: FSRS scheduling and 04:00 study day`

### Task 4: Progress schema, store, backup

**Files:**
- Create: `src/lib/storage/schema.ts`, `src/lib/storage/store.ts`, `src/lib/storage/backup.ts`
- Test: `tests/storage/schema.test.ts`, `tests/storage/store.test.ts`, `tests/storage/backup.test.ts`

**Interfaces:**
- Consumes: `StoredCard`, `studyDay` (Task 3); `CardId` (Task 2).
- Produces:
  - Schema:

    ```ts
    const STORAGE_KEY = 'ptbr-flashcards'
    const CURRENT_VERSION = 1
    interface Progress { schemaVersion: 1; createdAt: string;
      cards: Record<CardId, StoredCard>; studyDays: string[];   // sorted, unique
      settings: { newPerDay: number; autoplay: boolean };
      lastBackupAt: string | null }
    ```

  - Functions:
    - `emptyProgress(now: Date): Progress` (`newPerDay: 15`, `autoplay: true`)
    - `migrate(raw: unknown): Progress`: throws `ProgressError` with a readable message on invalid shape or `schemaVersion > CURRENT_VERSION`; runs `migrations[v]` step by step for older versions.
    - `loadProgress(storage: Pick<Storage,'getItem'|'setItem'>, now: Date): { progress: Progress; rescuedKey: string | null }`
    - `saveProgress(storage, p: Progress): void`
    - `backupFile(p: Progress, now: Date): { filename: string; json: string }`: filename `portugues-progress-YYYY-MM-DD.json`.
    - `parseBackup(text: string): Progress`: throws `ProgressError`.

- [ ] **Step 1: Write failing tests.**
  - Store tests use an in-memory fake `Storage` built on `Map`.
  - Empty storage: `loadProgress` returns `emptyProgress` with `rescuedKey === null` and writes nothing.
  - Round trip: `save` then `load` returns an equal object.
  - Corrupt JSON (`"{oops"`):
    - The raw string is copied to `ptbr-flashcards.rescued-<ISO time>`.
    - `rescuedKey` names that key.
    - The returned progress is empty.
    - The original key is not overwritten by `load`.
  - `schemaVersion: 99`: same rescue behavior as corrupt JSON.
  - Migrations: a fake test-only `migrations[0]` from `{schemaVersion:0, …}` shows `migrate` chains steps. Export `migrations` so tests can extend it. This pins the mechanism before v2 exists.
  - Backup round trip: `parseBackup(backupFile(p, now).json)` deep-equals `p`.
  - `parseBackup` rejects `"hello"`, `"{}"`, and `{"schemaVersion":1,"cards":"x"}`, each with a `ProgressError` whose message is shown to her (e.g. "This file isn't a progress backup").
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3: Implement.**
  - Validate by hand (`typeof` checks on every field). No schema library.
  - The backup JSON is the `Progress` object itself, pretty-printed.
- [ ] **Step 4:** Run `npm test`; all pass.
- [ ] **Step 5: Commit.** `feat: versioned progress storage with rescue, backup and restore`

### Task 5: Session queue, sibling rule, home stats

**Files:**
- Create: `src/lib/srs/queue.ts`, `src/lib/srs/stats.ts`
- Test: `tests/srs/queue.test.ts`, `tests/srs/stats.test.ts`

**Interfaces:**
- Consumes: `Deck`, `cardId`, `Direction` (Task 2); `rate`, `studyDay`, `nextDayStart`, `daysBetween` (Task 3); `Progress` (Task 4).
- Produces:
  - Queue:
    - `nextCard(deck: Deck, p: Progress, now: Date): { word: Word; dir: Direction; id: CardId } | null`
    - `remaining(deck: Deck, p: Progress, now: Date): number`: cards still to show this session, for the "12 / 33" counter.
    - `applyRating(p: Progress, id: CardId, grade: Grade, now: Date): Progress`: pure; returns a new object, adds `studyDay(now)` to `studyDays`.
  - Stats:
    - `homeStats(deck: Deck, p: Progress, now: Date): { due: number; newLeft: number; streak: number; wordsSeen: number; totalWords: number; backupReminder: boolean }`

- [ ] **Step 1: Write failing tests**, using a 5-word fixture deck and fixed `now` values.
  - **Priority order:**
    1. Learning or relearning cards due ≤ now.
    2. Review cards due before `nextDayStart(now)`.
    3. New cards.
    4. If only learning cards remain and the earliest is due within 20 minutes, show it early.
    5. Otherwise `null`.
  - **New limit:**
    - With `newPerDay: 2`, after two new cards are rated today, `nextCard` returns no new card.
    - Next study day it returns new cards again.
    - A card rated at 01:30 counts toward the previous study day.
  - **Direction order:**
    - A new word's first card is `pt-en`.
    - Its `en-pt` card is never offered on the study day `pt-en` was introduced.
    - From the next day, `en-pt` is offered as a new card before later words' `pt-en`, and it counts toward the limit.
  - **Sibling rule:**
    - If `x|pt-en` was rated today (any rating), `x|en-pt` is not offered today even when it is a due review.
    - The opposite direction is held back too.
  - **Again re-queues:** after `applyRating(…, 1, now)` on a new card, the same card returns once `now + 1 min` has passed.
  - **Stats:**
    - Streak: `studyDays` `["2026-12-02","2026-12-03","2026-12-04"]` at 2026-12-04 10:00 → `3`; at 2026-12-05 10:00 → `3` (today not studied yet still counts yesterday's run); at 2026-12-06 10:00 → `0`.
    - Backup reminder:
      - `lastBackupAt` 22 days ago → `true`; 20 days ago → `false`.
      - Never backed up → based on `createdAt`, so `true` only once she has studied for over 21 days.
    - `wordsSeen` counts words with at least one card in `p.cards`.
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3: Implement.**
  - Walk `deck.words` in order for new cards.
  - A word's "last studied day" is `studyDay(last_review)` of either card. Compute it on demand; no extra stored field.
- [ ] **Step 4:** Run `npm test`; all pass.
- [ ] **Step 5: Commit.** `feat: study queue with new-card limit, sibling rule and home stats`

### Task 6: Platform detection and install screen

**Files:**
- Create: `src/lib/platform.ts`, `src/components/InstallGate.tsx`, `src/app/manifest.ts`, `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`
- Modify: `src/app/layout.tsx`
- Test: `tests/platform.test.ts`

**Interfaces:**
- Produces:
  - `needsIosInstall(env: { userAgent: string; maxTouchPoints: number; standalone: boolean | undefined; displayModeStandalone: boolean }): boolean`
  - `<InstallGate />`

- [ ] **Step 1: Write failing tests.**
  - iPhone Safari UA, not standalone → `true`.
  - iPhone with `standalone: true` → `false`.
  - iPadOS: Macintosh UA with `maxTouchPoints: 5` → `true`.
  - Desktop Mac with `maxTouchPoints: 0` → `false`.
  - Android Chrome → `false`.
  - iPhone Chrome (`CriOS`) → `true`. On iOS every browser has separate storage from the home-screen app, and only Safari can add one. The install screen then says "Open this page in Safari".
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3: Implement `needsIosInstall`, then `InstallGate`.**
  - Three steps with simple inline SVG or emoji illustrations: Share ⬆︎ → "Add to Home Screen" → open the new icon.
  - One line explaining why: "Your progress is saved inside the app on your home screen."
- [ ] **Step 4: Manifest and icons.**
  - `manifest.ts`: name "Português", `display: "standalone"`, `start_url: "/"`, `background_color` and `theme_color` matching the UI, the three icons.
  - Icons come from `icon.svg`, a simple "Pt" mark, rendered to PNG once with `sharp`, a one-off command whose outputs are committed.
  - In `layout.tsx`, set metadata for `apple-touch-icon`, `appleWebApp: { capable: true, title: "Português" }`, and a viewport with `viewport-fit=cover`.
  - Verify the metadata API names in the Next 16 docs.
- [ ] **Step 5: Android and desktop install button.** These platforms don't need to install, so the button is optional for her.
  - Listen for `beforeinstallprompt`, keep the event, and expose it.
  - Home (Task 7) shows a small "Install app" button only while the event is available.
- [ ] **Step 6:** Run `npm test` and `npm run build`. Expected: pass; `out/manifest.webmanifest` exists.
- [ ] **Step 7: Commit.** `feat: installable app and iPhone install screen`

### Task 7: Audio player and screens

**Files:**
- Create: `src/lib/audio-player.ts`, `src/components/useProgress.ts`, `src/components/App.tsx`, `Home.tsx`, `Study.tsx`, `CardView.tsx`, `Settings.tsx`, `src/app/globals.css`
- Modify: `src/app/page.tsx` (renders `<App />`)
- Test: `tests/audio-player.test.ts`, `tests/use-progress.test.ts` (jsdom environment for these two)

**Interfaces:**
- Consumes everything above.
- Produces:
  - Audio player:
    - `createPlayer(): { unlock(): void; play(file: string): Promise<void> }`. One shared `HTMLAudioElement`. `play` fetches `/audio/<file>`, sets `src` to an object URL, and revokes the previous URL.
  - Progress hook:
    - `useProgress(): { ready: boolean; progress: Progress | null; rescuedKey: string | null; update(fn: (p: Progress) => Progress): void }`
    - Loads in an effect and saves on every update.
    - On first load it calls `navigator.storage?.persist?.()` once.

- [ ] **Step 1: Write failing tests.**
  - Player: `play("x.mp3")` calls `fetch("/audio/x.mp3")` and then sets the element's `src` to the `blob:` URL. Mock `fetch`, `URL.createObjectURL` and `HTMLMediaElement.prototype.play`.
  - `unlock()` calls `play()` on the shared element synchronously.
  - `useProgress`:
    - Renders with `ready: false` on the first render; nothing touches `localStorage` during render.
    - After the effect, `ready: true`.
    - `update` persists to `localStorage`.
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3: Implement the player and the hook.**
- [ ] **Step 4: Implement the screens,** following the approved mockup at `.superpowers/brainstorm/557433-1796387395/content/study-screen.html` (option A).
  - **App:**
    - Shows `InstallGate` when `needsIosInstall` (evaluated in an effect), otherwise Home, Study or Settings by local state.
    - Before `ready`, render an empty shell so the static HTML matches.
    - If `rescuedKey` is set, show a notice on Home: "We couldn't read your saved progress. A copy was kept; please send Danilo a backup from Settings."
  - **Home:**
    - Stat tiles: to review, new today, day streak.
    - "Start studying" (disabled when nothing is due); its handler calls `player.unlock()` first.
    - "X of 1,597 words seen" (use `totalWords`) and a settings link.
    - The backup reminder banner with a "Back up now" button.
  - **Study:**
    - Top bar with `done / done+remaining` and ✕; a progress bar.
    - `CardView` shows the front, then "Show answer", then the back with Again/Hard/Good/Easy buttons, each labelled with `previewLabels`.
    - Autoplay when autoplay is on: the word clip on a `pt-en` front, and on an `en-pt` back.
    - 🔊 buttons replay the word or sentence clip.
    - "Done for today" screen when `nextCard` is `null`.
  - **CardView:**
    - Noun headwords use class `g-m` or `g-f` (colors from Global Constraints).
    - The part of speech shows as `noun (f)`.
    - An `en-pt` front shows English + pos + "say it in Portuguese".
  - **Settings:**
    - New cards per day: number input, 1–100.
    - Autoplay toggle.
    - "Back up progress" downloads `backupFile(...)` via a Blob link and then sets `lastBackupAt`.
    - "Restore from backup" uses a file input → `parseBackup` → `confirm`-style in-page dialog ("Replace your current progress (N cards studied) with this backup (M cards)?"). Not `window.confirm`.
    - Shows the error message from `ProgressError` on failure.
  - **CSS:**
    - Mobile-first; buttons at least 44px tall; safe-area padding; `prefers-color-scheme: dark` support.
- [ ] **Step 5:** Run `npm test` and `npm run build`; both pass.
- [ ] **Step 6: Manual check.**
  - Serve `out/` with `npx serve out` at a 390×844 viewport, using the `playwright-cli` skill or Danilo's browser.
  - Study 3 cards, reload, and confirm the counts persist.
  - Back up, clear `localStorage`, restore, and confirm the counts return.
- [ ] **Step 7: Commit.** `feat: home, study and settings screens`

### Task 8: Service worker (offline)

**Files:**
- Create: `public/sw.js`, `src/lib/register-sw.ts`
- Modify: `src/components/App.tsx` (call `registerSw()` in an effect)
- Test: `tests/sw.test.ts`

**Interfaces:**
- Produces:
  - `registerSw(): void`: no-op in development or when `serviceWorker` is unsupported.
  - `public/sw.js` exports nothing; `self` handlers. Write the routing as a plain function `route(url: URL, mode: string): 'navigate' | 'static' | 'audio' | 'passthrough'`, defined at the top of `sw.js` and also exported via `if (typeof module !== 'undefined') module.exports = { route }`, so Vitest can import it.

- [ ] **Step 1: Write failing tests** for `route`:
  - `mode: 'navigate'` → `'navigate'`
  - `/_next/static/chunks/a.js` → `'static'`
  - `/audio/ptbr_x.mp3` → `'audio'`
  - `/manifest.webmanifest` and `/icon-192.png` → `'static'`
  - A cross-origin URL → `'passthrough'`
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3: Implement the handlers.**
  - **Install:** open cache `app-v1`, fetch `/`, cache it, extract every `/_next/static/…` URL from its HTML with a regex, cache those plus the manifest and icons, then `skipWaiting()`.
  - **Activate:** `clients.claim()`.
  - **Fetch:**
    - Navigations go network-first, falling back to cached `/`.
    - Static files go cache-first into `app-v1`.
    - Audio goes cache-first into `audio-v1`, stored after the first fetch.
- [ ] **Step 4: Verify.**
  - Run `npm test` and `npm run build`.
  - Serve `out/` and load it once; in devtools, set offline and reload. Expected: the app loads, and a clip played earlier plays offline.
- [ ] **Step 5: Commit.** `feat: offline service worker`

### Task 9: Update CLAUDE.md and deploy to Vercel

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Update `CLAUDE.md`.** Add only what a future session would get wrong:
  - `npm run cards` regenerates `deck.json` and `data/order.txt`; commit `order.txt`.
  - After adding words, run `.venv/bin/python scripts/build_deck.py` to generate audio into `public/audio/`, then commit the new clips.
  - Never change the card ID recipe, audio naming, or `MODEL_ID`, `DECK_ID` and the guid recipe in `build_deck.py`.
- [ ] **Step 2: Commit.** `docs: CLAUDE.md for the site workflow`
- [ ] **Step 3: Deploy.**
  - Ask Danilo first, because this is outward-facing: deploy with the Vercel CLI (`vercel` then `vercel --prod`), or push to a GitHub repo connected to Vercel?
  - Follow the `vercel:deploy` skill for the chosen route. The framework preset is Next.js; no environment variables.
- [ ] **Step 4: Check on a phone.**
  - Open the production URL on an iPhone in Safari and confirm the install screen.
  - Add it to the home screen, study 2 cards with audio, close and reopen, and confirm progress kept.
