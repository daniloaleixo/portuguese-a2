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
- `npm run build` runs `prebuild` (`scripts/build-cards.ts`: writes `src/generated/deck.json` and `data/order.txt`, and fails on Vercel if `order.txt` is stale) and `postbuild` (`scripts/sw-manifest.ts`: writes `out/sw.js` with the precache list). A custom build command that skips them breaks offline mode.
- `npm run cards` regenerates `deck.json` and `data/order.txt`; commit `order.txt`.
- After adding words, run `.venv/bin/python scripts/build_deck.py` to generate audio into `public/audio/`, then commit the new clips.
- Progress storage code is in `src/lib/storage/`.
- Never change the card ID recipe, the audio naming, or `MODEL_ID`, `DECK_ID` and the guid recipe in `scripts/build_deck.py`: they would orphan her progress and existing Anki imports.
