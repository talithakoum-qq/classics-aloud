# Classics, aloud

A zero-build paged reader for public-domain Project Gutenberg texts. It orders selected books by reading difficulty, displays Gutenberg cover art and complete text, and plays LibriVox recordings directly in the reader for matched works. The 14 Gutenberg plain-text editions are bundled in `books/`, so reading does not depend on a live Gutenberg request; `/api/book` remains a fallback. Readers can choose chapters and download the current MP3. For Alice, `sync/11.json` maps timed captions from the same LibriVox recording to Gutenberg #11 word positions. The captions are auto-generated, so short errors remain possible. `scripts/align-alice.py` regenerates that map from an exported timed transcript; the transcript text is not bundled. Other recordings still use approximate chapter or whole-book timing. A reader can click a word to correct the current position. The recording can be paused with Space or the sticky top button. The reader scrolls only when a highlighted phrase leaves the visible area. Browser Speech Synthesis remains an optional mode with moving phrase highlighting, including a timing fallback when word-boundary events stop.

## Deploy

Import this repository into Vercel and deploy as a static site. No environment variables or build command are required.
