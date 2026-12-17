# Kanji Cards: data sources and licences

The data files in this folder come from the sources below, each under its own licence.
Files built from CC BY-SA 4.0 data are distributed under CC BY-SA 4.0 as well.

| File | Contents | Source | Licence |
| --- | --- | --- | --- |
| `kanji-data.js` | Kanji, meanings, on'yomi and kun'yomi, JLPT level | [KANJIDIC](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) (Electronic Dictionary Research and Development Group), JLPT levels from [tanos.co.uk](http://www.tanos.co.uk/jlpt/), via [kanji-data](https://github.com/davidluzgouveia/kanji-data) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (KANJIDIC); MIT (kanji-data, below) |
| `words-data.js` | Kanji compounds, readings, English meanings, JLPT level | [jlpt-word-list](https://github.com/elzup/jlpt-word-list), from [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks), based on tanos.co.uk's lists. The English meanings are likely derived from [JMdict](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project) (EDRDG) | MIT (jlpt-word-list, below); distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) because of JMdict |
| `similar-data.js` | Look-alike kanji | [similar-kanji](https://github.com/siikamiika/similar-kanji), based on the JWPce similars list | MIT (similar-kanji, below) |
| `sentences-data.js` | Japanese sentences with English translations, each with its Tatoeba id and author | [Tatoeba](https://tatoeba.org) | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/); each sentence's author is credited in the file and in the app |
| `furigana-data.js` | Readings (furigana) of those sentences | [Tatoeba](https://tatoeba.org) transcriptions export | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) |
| `particles-data.js`, `reading-data.js`, `themes-data.js` | Particle sentences, reading passages, kanji themes | Written for this app | Part of this repository |

The EDRDG dictionary files (KANJIDIC, JMdict) are used in line with the
[EDRDG licence](https://www.edrdg.org/edrdg/licence.html): both pages credit them at the foot of every screen.
JLPT levels are credited to Jonathan Waller's JLPT Resources at [tanos.co.uk](http://www.tanos.co.uk/jlpt/).

Not included: `local/` (gitignored) holds past JLPT-style questions downloaded by
`tools/fetch-past-questions.mjs` for personal study only. They are not part of this repository.

## MIT licences

The following copyright notices apply to the data taken from each project. The permission notice below
applies to each of them.

- [kanji-data](https://github.com/davidluzgouveia/kanji-data): Copyright (c) 2019 David Gouveia
- [jlpt-word-list](https://github.com/elzup/jlpt-word-list): Copyright (c) 2020 Jamie Sinclair, Copyright (c) 2020 elzup
- [similar-kanji](https://github.com/siikamiika/similar-kanji): Copyright (c) 2017 siikamiika

> MIT License
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
