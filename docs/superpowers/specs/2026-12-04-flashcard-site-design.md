# Flashcard site: design

Date: 2026-12-04. Status: approved.

## Intent

A website that works like a simpler Anki, for one learner: Danilo's girlfriend, an English speaker
studying Brazilian Portuguese at A1–A2 level. She doesn't want to install an app. She opens the
site in her phone's browser, optionally adds it to the home screen, and studies the deck already
built in this repo: 1,597 words, two cards per word, with Portuguese audio.

Success: she studies on her phone most days, her progress is never lost, and the site feels no
harder to use than Anki.

## Goals

- Anki-style spaced-repetition study of the existing deck, in the browser, on a phone first.
- Progress saved on her device, with no server, no accounts and nothing to maintain.
- Progress survives normal use, including iPhone Safari's habit of wiping site data.
- Hosted on Vercel.

## Non-goals

- Accounts, login, or syncing progress between devices.
- Editing cards or adding her own words.
- Statistics beyond the home screen.
- More than one deck.
- A Portuguese-language interface: UI text is English, like the deck's explanations.

## Anti-goals (failure even if it technically works)

- **Losing her progress.** That is the worst possible bug.
- Feeling more complicated than Anki.
- Needing an app-store install.

## Decided

### Content

- Source of truth stays `data/words/*.tsv` (columns `pt, en, pos, gender, sentence_pt, sentence_en`).
  The topic is the file name without its number prefix (`02-verbs.tsv` → `verbs`).
- Two cards per word, as in the `.apkg`:
  - **PT → EN:** front shows the Portuguese word, gender-colored, with audio. Back shows the
    English meaning, the part of speech, and the example sentence with its audio and translation.
  - **EN → PT:** front shows English plus the part of speech and the prompt "say it in Portuguese".
    Back shows the Portuguese word with audio, then the sentence block.
- Nouns are colored by gender: masculine blue, feminine red. This matches the `.apkg`.
- Audio is the existing edge-tts set, voice `pt-BR-FranciscaNeural`. Each file is named
  `ptbr_<first 16 hex chars of sha1("pt-BR-FranciscaNeural|" + text)>.mp3`, exactly as
  `scripts/build_deck.py` names them. The site computes the same names; it never generates audio.

### Screens (mockup approved, option A)

- **Home:** cards due for review, new cards left today, day streak, a "Start studying" button,
  "X of 1,597 words seen", and a settings link.
- **Study:**
  - The top shows a progress count ("12 / 33") and a close button.
  - She taps "Show answer", then rates the card with four buttons: Again / Hard / Good / Easy.
    Each button shows when the card will come back next ("1 min", "1 day", "4 days").
  - On a word with audio, the Portuguese word plays automatically when it first appears. That is
    the front of a PT → EN card and the back of an EN → PT card. Autoplay can be turned off in
    settings. Each 🔊 icon replays its clip.
  - When the session ends, a short "Done for today" screen sends her back home.
- **Settings:** new cards per day (default 15), audio autoplay on/off, Backup and Restore.

### Study rules

- Scheduling uses FSRS through the `ts-fsrs` library, with its default parameters.
- **Session order:** cards due for review come before new cards. "Again" cards return later in the
  same session when they fall due, as in Anki.
- **New cards per day:** 15 *cards* by default, changeable in settings. The home screen counts
  cards, as Anki does.
- **Sibling rule:** once she studies either direction of a word, the other direction is held back
  until the next day. The two directions never appear on the same day.
- **Direction order (my call):** a new word arrives as PT → EN first, since recognition is easier
  than recall. Its EN → PT card becomes eligible from the next study day onward and counts toward
  that day's new-card limit. At steady state she meets about 7–8 new words a day.
- **New-card order (my call):** topics are interleaved round-robin, and within each topic words
  keep their TSV order, because each file lists its most basic words first.
  - The resulting order is frozen in a committed file, `data/order.txt`, with one headword per line.
  - The prebuild step appends headwords that are new to the TSVs at the end, and drops headwords
    that no longer exist.
  - Editing or reordering a TSV never reshuffles cards she hasn't seen yet.
- **Starting point (my call):** she starts fresh. The deck was built on 2026-12-04, and no Anki
  history needs importing.
- **The study day starts at 4:00 local time**, as in Anki. The streak counts consecutive study
  days with at least one review.

### Storage and safety (option 1)

- All progress lives in `localStorage` on her device, under a single key with a `schemaVersion`.
- On first launch the site calls `navigator.storage.persist()`. With home-screen install, this
  stops Safari wiping her data after 7 days without a visit.
- The site is an installable web app: it has a manifest and icons and runs full screen once added
  to the home screen.
- **On iPhone, add to the home screen first (decided).** On iPhone the home-screen app and Safari
  keep separate storage, so progress made in a Safari tab would not carry over.
  - When the site is opened in iOS Safari and is not running as the installed app (not
    `display-mode: standalone` / `navigator.standalone`), it shows only an install screen with
    three illustrated steps: Share → Add to Home Screen → open it from the home screen.
  - Studying happens only in the installed app.
  - On Android and desktop, where the tab and the installed app share storage, she can study in the
    browser straight away. An "Install" prompt is offered but not required.
- **Backup** downloads her progress as a JSON file. **Restore** loads such a file, validates it,
  and migrates older schema versions. Restore always asks before replacing existing progress.
  The home screen shows a gentle reminder when the last backup is more than 21 days old.
- **Card identity:** each card has a stable ID built from the lowercase headword and the
  direction, e.g. `se lembrar|en-pt`. Progress is keyed by that ID. Fixing a translation, sentence
  or audio keeps the progress. Renaming a headword resets only that word.
- Any change to the stored shape needs a version bump and a migration, with a test. Data from an
  older schema version is never discarded.

### Stack (approach A)

- Next.js App Router with `output: 'export'`: a fully static site on Vercel, with no server code.
- Code that touches `localStorage` runs only in the browser, in client components inside effects or
  event handlers. That way the build-time rendering never crashes and the page never shows a
  hydration mismatch.
- A prebuild step reads `data/words/*.tsv` and writes one cards JSON file that the app bundles or
  fetches. It also validates the TSV with the same rules as `scripts/build_deck.py`. The step is
  written in Node, because the Vercel build has no Python venv.
- **Audio lives in `public/audio/` and is committed to git (my call).** Vercel builds from git, so
  the clips have to be in the repo. 45 MB is acceptable, and it avoids an extra storage service.
  `scripts/build_deck.py` is changed to read and write `public/audio/` instead of `build/audio/`,
  so the deck and the site share one set of files.
- **Offline (my call):** a service worker caches the app and the cards file on install. Audio is
  cached the first time each clip plays. Precaching all 45 MB would be a heavy first visit on
  mobile data.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| A. Next.js static export | Matches the earlier choice and `CLAUDE.md`. Deploys to Vercel with zero setup. More framework than needed, and `localStorage` must be guarded. | **Chosen** |
| B. Vite + React SPA | Leanest fit for a browser-only app, with a mature home-screen/offline plugin. Departs from the earlier Next.js decision. | Not chosen |
| Plain HTML/JS | Lightest, but the study flow, settings and backup are all hand-built. | Dropped |

Storage options considered: (1) local only, persistent, installable, with backup file (chosen);
(2) moving progress between devices by QR code or file (manual, easy to forget); (3) automatic
sync through a hosted key-value store and one small function (not needed, since she studies on
one device).

## Left to the builder

- Visual design beyond the approved mockup: colors, typography, dark mode. Dark mode is welcome but
  not required.
- How the session queue is built internally, and the exact interleaving algorithm for new cards,
  within the rules above.
- Which service-worker approach to use with a static Next.js export.
- The exact JSON shape of the cards file and of the stored progress, as long as the progress shape
  is versioned.
- Tests. Cover at least scheduling and queue rules, the sibling rule, the 4:00 day boundary, and
  storage migrations, backup and restore.
