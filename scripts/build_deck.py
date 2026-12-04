"""Build the PT-BR A1–A2 Anki deck from data/words/*.tsv.

Steps: validate the word lists, generate missing audio with edge-tts, write build/<deck>.apkg.

    .venv/bin/python scripts/build_deck.py               # full build
    .venv/bin/python scripts/build_deck.py --check-only  # validate only
    .venv/bin/python scripts/build_deck.py --no-audio    # skip audio generation

Note GUIDs come from the headword, and the model and deck IDs are fixed, so re-importing an
updated .apkg into Anki updates existing cards and keeps their review history. Never change
MODEL_ID, DECK_ID or the guid recipe.
"""

import argparse
import asyncio
import csv
import hashlib
import re
import sys
from pathlib import Path

import edge_tts
import genanki

ROOT = Path(__file__).resolve().parent.parent
WORDS_DIR = ROOT / "data" / "words"
BUILD_DIR = ROOT / "build"
AUDIO_DIR = ROOT / "public" / "audio"

DECK_NAME = "Português BR A1–A2"
DECK_FILE = BUILD_DIR / "portugues-br-a1-a2.apkg"
MODEL_ID = 1733311000001
DECK_ID = 1733311000002
VOICE = "pt-BR-FranciscaNeural"
AUDIO_CONCURRENCY = 6

COLUMNS = ["pt", "en", "pos", "gender", "sentence_pt", "sentence_en"]
POS = {"noun", "verb", "adj", "adv", "pron", "det", "prep", "conj", "num", "interj", "phrase"}

# European Portuguese words and constructions that must not appear in a PT-BR deck.
EUROPEAN = [
    r"\bautocarros?\b", r"\bcomboios?\b", r"\btelemóve(l|is)\b", r"\bpequeno-almoço\b",
    r"\bfactos?\b", r"\bactividades?\b", r"\bacadémic", r"\becrãs?\b", r"\bequipas?\b",
    r"\bcasa de banho\b", r"\bfrigorífico", r"\bsumos?\b", r"\bchávenas?\b", r"\braparigas?\b",
    r"\bmiúdos?\b", r"\bparagens?\b", r"\bcarta de condução\b",
    r"\b(estou|estás|está|estamos|estão|estava|estavam) a \w+(ar|er|ir)\b",
    r"\becon[óo]mic", r"\bténis\b", r"\bbebé\b", r"\bcontacto\b",
]


def load_rows():
    rows, errors = [], []
    seen = {}
    for path in sorted(WORDS_DIR.glob("*.tsv")):
        topic = re.sub(r"^\d+-", "", path.stem)
        with path.open(encoding="utf-8", newline="") as f:
            reader = csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE)
            header = next(reader, None)
            if header != COLUMNS:
                errors.append(f"{path.name}: bad header {header}")
                continue
            for n, fields in enumerate(reader, start=2):
                where = f"{path.name}:{n}"
                if not any(fields):
                    continue
                if len(fields) != len(COLUMNS):
                    errors.append(f"{where}: {len(fields)} fields, expected {len(COLUMNS)}")
                    continue
                row = dict(zip(COLUMNS, (x.strip() for x in fields)))
                row["topic"] = topic
                row["where"] = where
                for key in ("pt", "en", "pos", "sentence_pt", "sentence_en"):
                    if not row[key]:
                        errors.append(f"{where}: empty {key}")
                if row["pos"] not in POS:
                    errors.append(f"{where}: unknown pos {row['pos']!r}")
                if row["pos"] == "noun" and row["gender"] not in ("m", "f"):
                    errors.append(f"{where}: noun {row['pt']!r} needs gender m/f")
                if row["pos"] != "noun" and row["gender"]:
                    errors.append(f"{where}: {row['pt']!r} is not a noun but has gender")
                text = f"{row['pt']} {row['sentence_pt']}".lower()
                for pattern in EUROPEAN:
                    if re.search(pattern, text):
                        errors.append(f"{where}: European Portuguese ({pattern}): {row['pt']} / {row['sentence_pt']}")
                key = row["pt"].lower()
                if key in seen:
                    errors.append(f"{where}: duplicate {row['pt']!r} (first at {seen[key]})")
                else:
                    seen[key] = where
                rows.append(row)
    return rows, errors


def audio_name(text):
    digest = hashlib.sha1(f"{VOICE}|{text}".encode()).hexdigest()[:16]
    return f"ptbr_{digest}.mp3"


async def generate_audio(texts):
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    todo = [t for t in dict.fromkeys(texts) if not (AUDIO_DIR / audio_name(t)).exists()]
    print(f"audio: {len(todo)} to generate, {len(set(texts)) - len(todo)} cached")
    sem = asyncio.Semaphore(AUDIO_CONCURRENCY)
    failed = []
    done = 0

    async def one(text):
        nonlocal done
        target = AUDIO_DIR / audio_name(text)
        tmp = target.with_suffix(".part")
        async with sem:
            for attempt in range(4):
                try:
                    await edge_tts.Communicate(text, VOICE).save(str(tmp))
                    tmp.rename(target)
                    break
                except Exception as exc:  # network hiccups and throttling
                    if attempt == 3:
                        failed.append((text, exc))
                    await asyncio.sleep(2 ** attempt)
        done += 1
        if done % 100 == 0:
            print(f"audio: {done}/{len(todo)}")

    await asyncio.gather(*(one(t) for t in todo))
    return failed


CSS = """
.card { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; font-size: 22px;
        text-align: center; color: #222; background: #fafafa; line-height: 1.4; }
.nightMode.card, .night_mode .card { color: #eee; background: #1e1e1e; }
.word { font-size: 40px; font-weight: 600; margin: 12px 0; }
.meaning { font-size: 30px; margin: 12px 0; }
.meta { font-size: 16px; color: #888; font-style: italic; }
.g-m { color: #1f6feb; } .g-f { color: #d6336c; }
.nightMode .g-m { color: #6ea8fe; } .nightMode .g-f { color: #f783ac; }
.sentence { margin-top: 18px; font-size: 22px; }
.translation { font-size: 18px; color: #777; margin-top: 4px; }
hr#answer { margin: 16px 0; }
"""

PT_FRONT = '<div class="word g-{{Gender}}">{{Portuguese}}</div>{{WordAudio}}'
EN_FRONT = '<div class="meaning">{{English}}</div><div class="meta">{{PartOfSpeech}}</div>'
DETAILS = """<div class="sentence">{{SentencePT}} {{SentenceAudio}}</div>
<div class="translation">{{SentenceEN}}</div>"""

MODEL = genanki.Model(
    MODEL_ID,
    "Português BR (word + sentence)",
    fields=[{"name": n} for n in (
        "Portuguese", "English", "PartOfSpeech", "Gender",
        "SentencePT", "SentenceEN", "WordAudio", "SentenceAudio",
    )],
    templates=[
        {
            "name": "PT → EN",
            "qfmt": PT_FRONT,
            "afmt": '{{FrontSide}}<hr id="answer">'
                    '<div class="meaning">{{English}}</div><div class="meta">{{PartOfSpeech}}</div>' + DETAILS,
        },
        {
            "name": "EN → PT",
            "qfmt": EN_FRONT,
            "afmt": '{{FrontSide}}<hr id="answer">'
                    '<div class="word g-{{Gender}}">{{Portuguese}}</div>{{WordAudio}}' + DETAILS,
        },
    ],
    css=CSS,
)


def build_deck(rows, with_audio):
    deck = genanki.Deck(DECK_ID, DECK_NAME)
    media = []
    for row in rows:
        word_audio = sentence_audio = ""
        if with_audio:
            for text in (row["pt"], row["sentence_pt"]):
                path = AUDIO_DIR / audio_name(text)
                if path.exists():
                    media.append(str(path))
            if (AUDIO_DIR / audio_name(row["pt"])).exists():
                word_audio = f"[sound:{audio_name(row['pt'])}]"
            if (AUDIO_DIR / audio_name(row["sentence_pt"])).exists():
                sentence_audio = f"[sound:{audio_name(row['sentence_pt'])}]"
        pos = row["pos"] + (f" ({row['gender']})" if row["gender"] else "")
        deck.add_note(genanki.Note(
            model=MODEL,
            fields=[row["pt"], row["en"], pos, row["gender"],
                    row["sentence_pt"], row["sentence_en"], word_audio, sentence_audio],
            tags=[row["topic"], row["pos"]],
            guid=genanki.guid_for("ptbr-a2", row["pt"].lower()),
        ))
    package = genanki.Package(deck)
    package.media_files = sorted(set(media))
    BUILD_DIR.mkdir(exist_ok=True)
    package.write_to_file(DECK_FILE)
    print(f"wrote {DECK_FILE.relative_to(ROOT)}: {len(rows)} notes, {2 * len(rows)} cards, "
          f"{len(package.media_files)} audio files")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check-only", action="store_true")
    parser.add_argument("--no-audio", action="store_true")
    args = parser.parse_args()

    rows, errors = load_rows()
    for e in errors:
        print("ERROR", e)
    print(f"{len(rows)} rows, {len(errors)} errors")
    if errors:
        sys.exit(1)
    if args.check_only:
        return
    if not args.no_audio:
        texts = [t for r in rows for t in (r["pt"], r["sentence_pt"])]
        failed = asyncio.run(generate_audio(texts))
        for text, exc in failed:
            print(f"AUDIO FAILED {text!r}: {exc}")
    build_deck(rows, with_audio=not args.no_audio)


if __name__ == "__main__":
    main()
