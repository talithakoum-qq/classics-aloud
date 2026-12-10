"""Map timed captions for the matching LibriVox recording to Gutenberg #11.

Usage: python scripts/align-alice.py path/to/youtube-transcript.txt
The output contains only time and Gutenberg word positions, not caption text.
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHAPTER_SECONDS = [0, 1045, 2008, 2823, 4013, 5061, 6287, 7464, 8678, 9804, 10909, 11843]


def clean_text(raw):
    start = re.search(r"\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n", raw, re.I)
    end = re.search(r"\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK", raw, re.I)
    return re.sub(r"\n{3,}", "\n\n", raw[start.end() if start else 0 : end.start() if end else None].replace("\r", "")).strip()


def normalize(word):
    return "".join(ch for ch in unicodedata.normalize("NFKD", word.casefold()) if ch.isalnum())


def seconds(label):
    parts = [int(part) for part in label.split(":")]
    return sum(part * 60 ** index for index, part in enumerate(reversed(parts)))


def roman(label):
    values = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}
    total = 0
    for index, digit in enumerate(label):
        value = values[digit]
        total += -value if index + 1 < len(label) and value < values[label[index + 1]] else value
    return total


body = clean_text((ROOT / "books" / "11.txt").read_text(encoding="utf-8-sig"))
source_words = body.split()
normalized = [normalize(word) for word in source_words]
chapter_starts = {}
for match in re.finditer(r"^CHAPTER\s+([IVXLCDM]+)\.", body, re.I | re.M):
    chapter_starts[roman(match.group(1).upper())] = len(body[: match.start()].split())
assert len(chapter_starts) == 12

caption_lines = Path(sys.argv[1]).read_text(encoding="utf-8-sig").splitlines()
captions = []
for line in caption_lines:
    match = re.match(r"^\[([\d:]+)\]\s+(.+)$", line)
    if match:
        captions.append((seconds(match.group(1)), [normalize(token) for token in match.group(2).split() if normalize(token)]))

chapters = []
for chapter_number, chapter_second in enumerate(CHAPTER_SECONDS, 1):
    start = chapter_starts[chapter_number]
    end = chapter_starts.get(chapter_number + 1, len(source_words))
    finish_second = CHAPTER_SECONDS[chapter_number] if chapter_number < 12 else 12935
    index = {}
    for position in range(start, end - 2):
        key = tuple(normalized[position : position + 3])
        if all(key):
            index.setdefault(key, []).append(position)

    anchors = []
    last_position, last_second = start, chapter_second
    candidates = [(time, tokens) for time, tokens in captions if chapter_second <= time < finish_second]
    for time, tokens in candidates:
        if len(tokens) < 3:
            continue
        positions = set()
        for offset in range(len(tokens) - 2):
            for position in index.get(tuple(tokens[offset : offset + 3]), ()):
                positions.add(position - offset)
        best = None
        max_jump = max(120, (time - last_second) * 6 + 30)
        for position in positions:
            if position < last_position - 3 or position > min(end - 1, last_position + max_jump):
                continue
            matches = sum(
                token == normalized[position + offset]
                for offset, token in enumerate(tokens)
                if position + offset < end
            )
            if matches < 3:
                continue
            score = matches / len(tokens) - max(0, position - last_position) * 0.0004
            if best is None or score > best[0]:
                best = (score, position, matches)
        if best is None:
            continue
        position = max(last_position, best[1])
        anchors.append([time - chapter_second, position])
        last_position, last_second = position, time

    print(f"Chapter {chapter_number:02}: {len(anchors)}/{len(candidates)} captions matched, words {start}-{end}")
    chapters.append({"start": start, "end": end, "anchors": anchors})

output = {
    "bookId": 11,
    "librivoxId": 16702,
    "source": "https://www.youtube.com/watch?v=y3Yqc5wfMWU",
    "chapters": chapters,
}
(ROOT / "sync").mkdir(exist_ok=True)
(ROOT / "sync" / "11.json").write_text(json.dumps(output, separators=(",", ":")), encoding="utf-8")
