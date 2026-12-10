"""Inline Alice text, timed map, and chapter metadata in app.js.

Run after changing books/11.txt or sync/11.json. Alice then opens without
separate text, timing, or catalog requests from the reader.
"""

import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
app_path = root / "app.js"
source = app_path.read_text(encoding="utf-8")
start = "// ALICE_EMBED_START"
end = "// ALICE_EMBED_END"
assert source.count(start) == source.count(end) == 1

titles = [
    "Down the Rabbit Hole", "The Pool of Tears", "A Caucus Race and a Long Tale",
    "The Rabbit Sends in a Little Bill", "Advice from a Caterpillar", "Pig and Pepper",
    "A Mad Tea-Party", "The Queen's Croquet-Ground", "The Mock Turtle's Story",
    "The Lobster Quadrille", "Who Stole the Tarts?", "Alice's Evidence",
]
durations = [1046, 962, 815, 1190, 1048, 1225, 1178, 1214, 1127, 1105, 934, 1088]
sections = [
    {
        "number": number,
        "title": f"Chapter {number}: {title}",
        "mp3": "https://www.archive.org/download/aliceinwonderland_2106_librivox/"
        f"alicesadventuresinwonderland_{number:02}_carroll_64kb.mp3",
        "seconds": duration,
        "reader": "Vin Cramer",
    }
    for number, (title, duration) in enumerate(zip(titles, durations), 1)
]
text = (root / "books" / "11.txt").read_text(encoding="utf-8-sig")
sync = json.loads((root / "sync" / "11.json").read_text(encoding="utf-8"))
embedded = (
    f"const ALICE_TEXT={json.dumps(text, ensure_ascii=False)};\n"
    f"const ALICE_SYNC={json.dumps(sync, ensure_ascii=False, separators=(',', ':'))};\n"
    f"const ALICE_SECTIONS={json.dumps(sections, ensure_ascii=False, separators=(',', ':'))};\n"
)
before, remainder = source.split(start, 1)
_, after = remainder.split(end, 1)
app_path.write_text(before + start + "\n" + embedded + end + after, encoding="utf-8")
print(f"Embedded Alice assets in {app_path.name}: {len(embedded):,} characters")
