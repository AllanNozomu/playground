# Kanji Cards: TODO

Things that could not be done yet, or were left for later.

## Blocked

- **Official JLPT sample questions.** jlpt.jp was down for maintenance (December 2026), so the
  official samples and practice workbooks could not be downloaded. When it is back, add them to the
  local-only past questions (`tools/fetch-past-questions.mjs`, written to the gitignored `local/`).
  Their terms allow personal study only: never commit them. Most are PDFs, so they need converting.
- **Use real JLPT N5/N4 reading questions as models.** The new N5/N4 passages follow the official
  format guidelines (length, spacing, one question per short text), not real sample questions,
  because those could not be opened. Compare and adjust once jlpt.jp is back.

## Data gaps

- **分 is missing from `kanji-data.js`**, though it is basic N5. Check for other common kanji the
  source left out, and add them.
- **350 kanji have no example sentences** in Browse (1,861 of 2,211 do). Loosen the filters in
  `tools/build-sentences.mjs` (length, native speakers only) for the kanji that have none.
- **Few compound words at N5/N4** (37 and 70), because a word only counts at a level if all its kanji
  are at that level or easier. Could allow kanji from one level up.
- **Past questions are all old level 1 (about N1)**, with no other levels and no explanations.

## Content to review or extend

- **Native-speaker review** of the particle sentences (`particles-data.js`) and reading passages
  (`reading-data.js`). Both were written for this app and have not been checked by a native speaker.
- **More reading passages**, especially N3 (only 3). N3 passages were not rewritten to the official
  format the way N5/N4 were.
- **Particle quiz from Tatoeba sentences.** Real sentences, but the wrong choices still need picking
  so that none of them is also correct.
- **Sentence ordering (JLPT ★ questions)** from Tatoeba sentences. Needs a Japanese word splitter.
- **Listening practice** with Tatoeba audio. The licence depends on who recorded each sentence:
  check it per recording, or keep the audio local-only.

## Smaller options

- Use look-alike kanji as the wrong choices in Meaning → Kanji (e.g. 末 vs 未).
- In Browse, option to show only compound words up to the level being browsed.
- The scripts that built `words-data.js` and `similar-data.js` are not in the repo (only the one for
  `sentences-data.js` is). Add them so those files can be rebuilt.
