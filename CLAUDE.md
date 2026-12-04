# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An Anki-style flashcard website for one learner studying **Brazilian Portuguese (PT-BR) at A2 level**.

- Card content is PT-BR (você forms, Brazilian vocabulary and spelling, never European Portuguese).
- UI text, hints and grammar explanations are in English.
- Scheduling is spaced repetition like Anki: each review is rated (Again / Hard / Good / Easy) and sets the card's next due date.

## Stack

- Next.js (App Router), deployed to Vercel.
- No backend, no database, no accounts: **all progress lives in the browser's `localStorage`**.
- Read the version-matched docs in `node_modules/next/dist/docs/` before writing Next.js code.

## Rules

- **Never lose her progress.** The stored data carries a schema version. Any change to its shape ships with a migration from the previous version; never rename or drop a storage key without one. Treat data loss as the worst possible bug.
- `localStorage` does not exist during server rendering: read and write it only in client components, inside effects or event handlers, so pages don't crash or hit hydration mismatches.

## Workflow

- Use `npm run lint`, not `npx eslint`.
- `npm run build` runs `prebuild` (`scripts/build-cards.ts`: writes `src/generated/deck.json` and `data/order.txt`, and fails on Vercel if `order.txt` is stale) and `postbuild` (`scripts/sw-manifest.ts`: writes `out/sw.js` with the precache list and build id). A custom build command must run both:
  - Skipping `prebuild` fails the build on a fresh checkout, because `src/generated/deck.json` is gitignored and the app imports it.
  - Skipping `postbuild` ships `public/sw.js` unchanged: the template, with no precache list, so the app doesn't work offline.
- Deploy: `npx vercel deploy --prod --scope daniloaleixos-projects` (personal team, never `numa`). `vercel.json` sets `framework: null` + `outputDirectory: out` on purpose: with the Next.js preset Vercel collects files before `postbuild`, so the live `sw.js` would be the bare template. Check after deploying: `curl https://portuguese-a2.vercel.app/sw.js` must list `/_next/...` URLs.
- `npm run dev` runs `predev` (the same `scripts/build-cards.ts`) first, so it works on a fresh clone.
- `npm run cards` regenerates `deck.json` and `data/order.txt`; commit `order.txt`.
- After adding words, run `.venv/bin/python scripts/build_deck.py` to generate audio into `public/audio/`, then commit the new clips.
- Progress storage code is in `src/lib/storage/`.
- Never change the card ID recipe, the audio naming, or `MODEL_ID`, `DECK_ID` and the guid recipe in `scripts/build_deck.py`: they would orphan her progress and existing Anki imports.
