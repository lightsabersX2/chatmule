# Chatmule launch film: script

Vertical film, 1080 x 1920, 34.5 seconds. Adam chose angles 1 (the wanted poster) and 5 (what the mule will not do) on 2026-11-30. Every spoken word is shown as a caption in time with the voice.

| # | Spoken line | Picture |
|---|---|---|
| 1 | Wanted: your best AI chat. | A wanted poster in an empty desert, with the sample chat as its portrait. |
| 2 | Last seen somewhere in a sidebar. | The chat fades from the poster. |
| 3 | This is Chatmule. He brings it home. | The mule on the trail, and the wordmark as the name is spoken. |
| 4 | He fetches your chats from ChatGPT, Claude, Gemini, Grok and Google AI Mode. | The mule looks out over the desert. The five names light one at a time, as text with no logos. |
| 5 | Save the open chat as a file, or send it to Obsidian. | The real popup and the sample chat from the website demo. The chat becomes a web page, then a note in Obsidian. |
| 6 | He will not ask for an account. | The mule, deadpan. Each line stays as a list row and gets a cross. |
| 7 | He doesn't go online on his own. | The same. |
| 8 | And he won't ask for a tip. | The same. |
| 9 | Chatmule is 100% free of charge. | The mule walks into the sunset under the wordmark. |
| 10 | Visit circuitgarden.dev/tools to learn more. | The address takes the caption's place and lights part by part, then gives way to "to learn more." When the song lifts, a stamp reads FREE CHROME PLUGIN (not spoken) and the mule is far down the road. Small print at the very foot of the picture, below the safe zone (not spoken): "Independent project. Not affiliated with OpenAI, Anthropic, Google, xAI or Obsidian. The code is released under the MIT licence." |

Lines 9 and 10 are Adam's exact call to action.

## Blind review, 2026-11-30

A fresh reviewer read the first draft against `adam-english-writing`. Four lines changed:

- Line 5 said "One click saves the open chat". Real use is two clicks (the toolbar button, then a format), so the count is gone.
- Line 6 said "This mule"; every other line says "he".
- Line 7 said "He makes no network requests of his own", which is developer wording that does not land when heard once.
- Line 8 said "And he never sends a bill", which spent the payoff of line 9 one line early.

Line 4 said "He works with" until 2026-11-30. Adam changed it because "works with" can be read as a partnership, and Chatmule has no connection to the companies named. He also asked for the small print on the closing picture. The address stayed on screen to the end until Adam asked for it to leave: an address in a film cannot be clicked, and the link goes in the post text.

The "ChatGPT" in line 4 is cut in from another take of the same line (`SPLICE` in `voice/join.py`), which Adam preferred by ear.

Changes on 2026-11-30, from Adam's notes on version 7:

- The address is written "devv" for the voice, because "dev" came out with a long vowel. Adam picked seed 47 by ear.
- The pause after "Obsidian" is 0.3 s longer. Other pauses are shorter by the same amount, so the voice still ends where the song lifts.
- The "ch" in chat and Chatmule, and the "G" in Gemini, cracked on a phone speaker. `build/mix.py` turns down only those onsets above 2.5 kHz, by 2.5 to 7 dB.
- The rust highlight in the captions glides from word to word. Words spoken less than 160 ms apart light as one step, and a caption group shorter than 0.4 s joins its neighbour.

## Build

1. `voice/adam_lines.py` renders every line in Adam's voice (run from Voicelab), `voice/join.py` picks a take per line and joins them, and `voice/align_words.py` measures when each word is spoken.
2. `build/capture.mjs` captures the website demo, `build/cutout.mjs` removes the white ground around a drawing, and `build/fetch_sfx.py` fetches the sound effects.
3. `build/mix.py` mixes voice, song and effects. `build/render.mjs` renders `build/film.html` frame by frame.
4. `build/film.html?preview`, opened from a local web server in this folder, plays the film with sound and a scrub bar.
5. `build/share.mjs` makes the share pictures.

The Node scripts load Playwright from `node_modules`, or from the folder in the `PLAYWRIGHT` environment variable.

The art, the song, the voice takes, the frames and the renders are not in the repository.

## Claims

Each claim follows `README.md`: the five chat sites, saving as a file, Save to Obsidian, no account, and no network requests of the extension's own. The film does not say that Chatmule is in the Chrome Web Store, and it does not say that nothing leaves your computer.
