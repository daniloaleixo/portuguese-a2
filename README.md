<div align="center">

# 🇧🇷 Português A2

### Flashcards for Brazilian Portuguese that work like Anki, with nothing to install.

1,597 everyday PT-BR words, each with an example sentence and native audio.<br/>
Open it in your phone's browser, add it to the home screen, and study a few minutes a day.

<br/>

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![FSRS](https://img.shields.io/badge/scheduler-FSRS-2F9E44?style=for-the-badge)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-deployed-000000?style=for-the-badge&logo=vercel&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-22C55E?style=for-the-badge)](LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/daniloaleixo)

<br/>

**[▶️ Open the app](https://portuguese-a2.vercel.app)** ·
**[How it works](#-how-it-works)** ·
**[Quickstart](#-quickstart)** ·
**[Adding words](#-adding-words)** ·
**[Contributing](#-contributing)**

</div>

---

## ✨ At a glance

<table>
<tr>
<td align="center"><h2>1,597</h2>words, A1–A2</td>
<td align="center"><h2>3,194</h2>cards<br/><sub>PT → EN and EN → PT</sub></td>
<td align="center"><h2>3,187</h2>audio clips<br/><sub>words and sentences</sub></td>
<td align="center"><h2>0</h2>servers, accounts<br/>or databases</td>
</tr>
</table>

- 🧠 **Anki-style spaced repetition**: rate each card Again / Hard / Good / Easy; [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) decides when it comes back.
- 🔊 **Native-sounding audio** for every word and example sentence (voice `pt-BR-FranciscaNeural`).
- 🎨 **Gender colors**: masculine nouns in blue, feminine in pink.
- 📱 **Installable app** that runs full screen from the home screen and works offline.
- 💾 **Progress stays on your device**, with a one-tap backup file you can restore anywhere.
- 🇧🇷 **Brazilian Portuguese only**: *você*, *ônibus*, *celular*, *café da manhã*. The build rejects European forms.

---

## 📱 Using it

1. Open **[portuguese-a2.vercel.app](https://portuguese-a2.vercel.app)** on your phone.
2. **iPhone:** tap Share → *Add to Home Screen*, then open it from the home screen. On iPhone, Safari and the home-screen app keep separate storage, so the site only lets you study in the installed app.<br/>
   **Android / desktop:** you can study straight away in the browser; installing is optional.
3. Tap **Start studying**. Reviews come first, then up to 15 new cards a day (you can change this in Settings).
4. Every few weeks, tap **Settings → Backup** and keep the file somewhere safe.

---

## 🧠 How it works

```mermaid
flowchart LR
    T[("📄 data/words/*.tsv<br/>source of truth")] --> P["🐍 build_deck.py<br/>validate + edge-tts audio"]
    P --> A[("🔊 public/audio/*.mp3")]
    P --> K["📦 Anki .apkg"]
    T --> B["⚙️ build-cards.ts<br/>validate + order"]
    B --> D[("🗂️ deck.json<br/>+ data/order.txt")]
    D --> N["▲ Next.js static export"]
    A --> N
    N --> S["🛟 sw-manifest.ts<br/>offline precache list"]
    S --> V["🚀 Vercel"]
```

The same word lists feed two outputs: the website and an Anki deck (`.apkg`) for anyone who prefers Anki itself.

### Study rules

| Rule | What it means |
|---|---|
| **Reviews before new cards** | Due cards come first. "Again" cards come back later in the same session. |
| **New word, recognition first** | A new word arrives as PT → EN. Its EN → PT card unlocks from the next day. |
| **Siblings never meet on the same day** | Once you study one direction of a word, the other waits until tomorrow. |
| **Topics are interleaved** | New words rotate through core, verbs, people, home & food, city & travel, time & work. The order is frozen in `data/order.txt`, so editing a list never reshuffles cards you haven't seen. |
| **The day starts at 4:00** | Like Anki, so a late-night session still counts for that day. |

### Your progress is sacred

Everything lives in `localStorage` under one key with a `schemaVersion`. Losing a learner's progress is treated as the worst possible bug:

- every change to the stored shape ships with a migration and a test;
- data the app can't read is kept as a rescue copy, never deleted;
- the app asks the browser for persistent storage, so Safari doesn't wipe it;
- backup and restore are built in, and restore always asks before replacing anything;
- each card's ID is its headword plus direction (`se lembrar|en-pt`), so fixing a translation, sentence or audio keeps its history.

---

## 🚀 Quickstart

Requires **Node.js 22+**.

```bash
git clone git@github.com:daniloaleixo/portuguese-a2.git
cd portuguese-a2
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Generates the cards file, then starts the dev server |
| `npm test` | Runs the Vitest suite (scheduling, queue, storage, migrations, backup, UI) |
| `npm run lint` | Runs ESLint |
| `npm run build` | Generates cards → static export to `out/` → writes the offline file list into `out/sw.js` |
| `npm start` | Serves `out/` locally |
| `npm run cards` | Regenerates `src/generated/deck.json` and `data/order.txt` |

> [!NOTE]
> The service worker only gets its precache list in `postbuild`. Always deploy with `npm run build`; `vercel.json` already does this.

---

## ➕ Adding words

Word lists are tab-separated files in [`data/words/`](data/words), one per topic:

```text
pt	en	pos	gender	sentence_pt	sentence_en
a praia	beach	noun	f	A gente foi à praia no domingo.	We went to the beach on Sunday.
se lembrar	to remember	verb		Você se lembra do nome dela?	Do you remember her name?
```

- `pos` is one of `noun verb adj adv pron det prep conj num interj phrase`.
- Nouns need `gender` `m` or `f`; everything else leaves it empty.
- Headwords must be unique across all files.

Then generate the audio and the cards (audio needs Python and the venv):

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/build_deck.py --check-only   # validate only
.venv/bin/python scripts/build_deck.py                # audio + Anki deck
npm run cards                                          # refresh order.txt
```

Commit the TSV, the new clips in `public/audio/` and `data/order.txt`.

---

## 🗂️ Project layout

```text
portuguese-a2/
├── data/
│   ├── words/*.tsv      📄 The word lists: the source of truth
│   └── order.txt        🔢 Frozen order in which new words appear
├── public/audio/        🔊 Word and sentence clips (edge-tts)
├── scripts/
│   ├── build_deck.py    🐍 Validates TSVs, generates audio, writes the Anki deck
│   ├── build-cards.ts   ⚙️ Validates TSVs, writes deck.json and order.txt
│   └── sw-manifest.ts   🛟 Writes the offline precache list into out/sw.js
├── src/
│   ├── app/             ▲ Next.js App Router shell and web manifest
│   ├── components/      🖼️ Home, Study, Settings, install screen
│   └── lib/
│       ├── deck/        🗂️ Cards, audio names, new-card order
│       ├── srs/         🧠 FSRS scheduling, session queue, 4:00 study day
│       └── storage/     💾 Schema, migrations, backup and restore
├── tests/               🧪 Vitest suites
└── docs/superpowers/    📚 Design spec and implementation plan
```

---

## 🤝 Contributing

Contributions are welcome, especially from Portuguese speakers. Good places to start:

- 🇧🇷 **Fix the content**: a wrong translation, an unnatural sentence, a European Portuguese form that slipped through.
- ➕ **Add words** to a topic, or propose a new topic.
- 🐛 **Report bugs**, especially on iPhone or Android, with the device and browser.
- 💡 **Suggest features** by opening an issue first, so we can agree before you build.

Before opening a pull request:

1. `npm run lint` and `npm test` pass.
2. Content is Brazilian Portuguese (*você*, Brazilian spelling and vocabulary); interface text is English.
3. **Never break saved progress.** A change to the stored data shape bumps `schemaVersion` and adds a migration with a test, in [`src/lib/storage/`](src/lib/storage).
4. **Don't change** the card ID recipe, the audio file naming, or `MODEL_ID`, `DECK_ID` and the guid recipe in `scripts/build_deck.py`. Changing them orphans learners' progress and existing Anki imports.
5. Use [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`, `chore:`).

---

## 🗺️ Roadmap

- [x] FSRS study with four buttons and next-interval hints
- [x] Installable offline app with audio caching
- [x] Backup, restore and schema migrations
- [x] Auto-deploy on every push to `main`
- [ ] More A2 topics and words
- [ ] Simple grammar notes on tricky words

---

<div align="center">

### ☕ Support the project

This project is free and open source, and it will stay that way.<br/>
If it helped you learn some Portuguese, a coffee keeps new words coming.

<a href="https://buymeacoffee.com/daniloaleixo" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"/></a>

<sub>Released under the <a href="LICENSE">MIT License</a></sub><br/>
<sub>Feito com ❤️ e ☕ por <a href="https://github.com/daniloaleixo">@daniloaleixo</a></sub>

</div>
