# Chatmule film 2: sharing a chat (draft)

Vertical film, 1080 x 1920, about 30 seconds. The subject is Adam's brief of 2026-11-30: sharing an AI chat is frustrating. A share link can be read by anyone who has it, and it is not a file you can keep. The provider's export is one zip of the whole account. Chatmule saves the one chat you have open as a file. Same look, voice, song and caption style as film 1 (`../SCRIPT.md`).

| # | Spoken line | Picture |
|---|---|---|
| 1 | You want to share one AI chat. | The mule at a frontier post office counter, one sheet of paper in front of him. (new picture A) |
| 2 | So you make a share link. | The chat sheet nailed to the town notice board. (new picture B) |
| 3 | Now anyone with the link can read the chat, and pass the link on. | The same board with a crowd of townsfolk reading, and copies blowing down the street. (new picture C) |
| 4 | And a link is not a file you can keep. | An open filing drawer in a dusty office, empty. (new picture D) |
| 5 | So you export your data instead. | The mule waits at the stagecoach stop, the road empty. (new picture E) |
| 6 | Later, you get an email with a link to one zip of your whole account. | The stagecoach has dropped a huge crate on the road, papers spilling out. The mule stares at it, deadpan. (new picture F) |
| 7 | Or you install Chatmule in Chrome or Brave. | The real popup over the sample chat, as in film 1. |
| 8 | Chatmule saves just the chat you have open, as a file. | The popup's format buttons light one by one: Markdown, PDF, web page, plain text, JSON. |
| 9 | Make it a PDF, or send it to Obsidian. | The mule hands one sealed envelope over a ranch fence (new picture G), then the Obsidian window from film 1. |
| 10 | Chatmule is 100% free of charge. | The mule on the sunset road under the wordmark (film 1 art). |
| 11 | Visit circuitgarden.dev/tools to learn more. | The address on the caption line, then "to learn more", then the FREE CHROME PLUGIN stamp and the small print, as in film 1. |

Lines 10 and 11 are Adam's call to action from film 1, unchanged.

## Claims and their sources

- **Share link:** "Anyone who has access to a shared link can view the linked conversation", and OpenAI asks users not to share sensitive content because anyone with the link can pass it on. Source: [OpenAI, ChatGPT Shared Links FAQ](https://help.openai.com/en/articles/7925741-chatgpt-shared-links-faq). Business, Enterprise and Edu workspaces limit links to members, so the film speaks of "a share link" and does not say every link is public.
- **Export:** ChatGPT and Claude both email a download link to one ZIP of the account's data, and both links expire after 24 hours. OpenAI says an export can take up to 7 days. Sources: [OpenAI, Exporting your ChatGPT history](https://help.openai.com/en/articles/7260999), [Anthropic, Export your Claude data](https://support.claude.com/en/articles/9450526). The film says "later", because some exports arrive within minutes and some take days.
- **Chatmule:** saves the open chat as Markdown, PDF, web page, plain text or JSON, and sends it to Obsidian (`README.md`). Runs in Chrome and Brave (the website's download button). It is not in the Chrome Web Store, and the film does not say it is.
- **Not said:** that Chatmule is the only way. Other export extensions exist, so "only" would be false.
- No logos of OpenAI, Anthropic, Google, xAI or Obsidian. The small print from film 1 closes the film.

## Pictures to order from ChatGPT

Seven new pictures, A to G. The prompts are in `IMAGE-PROMPTS.md`. All seven are made in one ChatGPT chat with the same two reference images attached, so the style and the mule do not drift.

## Build (draft, 2026-12-01)

1. `voice/adam_lines.py` renders lines 1 to 9 in Adam's voice (run from Voicelab). "Chatmule" is written "Chat Mule" for the voice in lines 7 and 8: the joined spelling came out as Chatmail or ChatMill on every seed, and only seed 3 says it clearly in line 7. Lines 10 and 11 reuse Adam's picks from film 1.
2. `voice/join.py` joins the takes, and `voice/align_words.py` times each word. Its word list is film 2's own: film 1's list made the transcriber hear "a challenge" for "a share link".
3. `build/mix.py` plays two bars of the song's intro twice (55.125 to 59.45 s in the song), so the song lifts at 30.79 s, just after the voice ends at 30.6 s. The film is 38.83 s.
4. `build/film.html` and `build/render.mjs` draw and render it. Captions hold at most three words and 17 letters, so none wraps. When "Obsidian" is spoken the picture blurs behind the note, so the note never covers the mule.

## Draft 2, 2026-12-01 (Adam's notes on draft 1)

- The voice plays 10 % slower (`TEMPO` in `voice/join.py`, ffmpeg atempo), with longer pauses where the story turns. The song plays two intro bars three times and lifts at 35.11 s; the film is 42.61 s.
- Captions are smaller and sit on the LOW text line (centre y 1290), with a peach highlight and navy text. The three text lines HIGH, MID and LOW are a standard for every vertical film, written in `adam-video/references/format-social-reel.md`. The wordmark sits on HIGH, the stamp on MID, captions and the address on LOW, and the popup and Obsidian windows moved up out of the caption line.
- The papers say what they are, without words: speech bubbles on the counter sheet (A) and on the papers from the crate (F), a chain-link symbol on the notice board and the blowing copies (B, C). These are ChatGPT edits in the same chat; A came back as a new, closer picture, which works better with low captions.
- The mule blinks every 2.6 to 3.4 s in A, E, F and G: a fur-coloured lid drops over each painted eye for 0.18 s (`EYES` in `build/film.html`, eye positions measured per picture).
- Picture F is 15 % larger and 120 px higher, so the mule's head clears the caption line.

## Blind review, 2026-11-30

A fresh reviewer read the lines against `adam-english-writing`. Four lines changed:

- Line 3 had two "it"s, one for the chat and one for the link.
- Line 6 said the email brings the zip and that it comes "days later". The email holds a link, and an export can take minutes or days.
- Line 8 said "He" before the mule is named.
- Line 9 said "keep" a third time, and "send it as a PDF" where Chatmule makes the PDF.

## Draft 3, 2026-12-01 (Adam's notes on draft 2)

The script now opens on a hook and says "link" less. Draft 2's lines 1, 2, 5 and 8 and the call to action keep their takes; the rest are new (`sharing3` in `voice/adam_lines.py`).

| # | Spoken line | Picture |
|---|---|---|
| 1 | You wanted one chat. You got a zip of everything. | Hook: the crate lands on the road with a shake, ".zip" is stamped on it. |
| 2 | Rewind. | The crate scrubs backwards under tape lines. |
| 3 | You want to share one AI chat. | The post office counter (A). |
| 4 | So you make a share link. | The sheet nailed to the board (B). |
| 5 | Now anyone with the link can read the chat, and pass it on. | The crowd reads it (C); on "pass", a townsman throws it as a paper plane from a roof and a woman catches it (new picture H, the camera tilts down with the plane). |
| 6 | And you still don't have a file. | The empty drawer (D). |
| 7 | So you export your data instead. | The stop (E): a "Data controls" card, the pointer clicks Export, it says Requested. |
| 8 | Later, you get an email with a zip of your whole account. | An email card ("Your data export is ready", export.zip), then on "zip" the crate again. |
| 9 | That's a sledgehammer to crack a nut. | The mule swings a sledgehammer at a walnut (new picture I); punch in and shake on "crack". |
| 10 | Instead, you install Chatmule in Chrome or Brave. | Back at the stop: a browser bar drops in, the Chatmule badge pops into it, and the blank sign gets the Chatmule stamp logo. |
| 11 | Chatmule saves just the chat you have open, as a file. | The popup opens from the badge, the ring visits the formats, and on "as a file" the window folds into one file card (MD). |
| 12 | Save it as a PDF, or straight to Obsidian. | The card flips to PDF, back to MD on "or", and flies into the Obsidian note. |
| 13, 14 | The call to action, unchanged. | Sunset, wordmark, address pill, stamp, small print. |

- Narration: the story plays in MEDIUM (atempo 0.9); the hook and the call to action in FAST (atempo 1.0). The modes are in `adam-video/references/craft-voice.md`.
- Line 4 ended in "lin": the take was cut 80 ms after its last loud frame, which clipped the final "k". Takes now keep 160 ms (`TAIL` in `voice/join.py`).
- The song plays its two intro bars four times and lifts at 39.44 s, after the voice ends at 39.14 s. The film is 46.94 s.
- Line 8 says "an email with a zip". The email actually holds a download link to the zip; Adam asked for this wording, and the email card on screen shows the zip as a named file.
- "Save it ... straight to Obsidian" follows the button's own name, Save to Obsidian (README).
- The brand sits in one place in the story: the blank sign at the stop gets the stamp logo from the asset sheet (`art/logo-stamp.png`) at the moment Chatmule is installed. Before that the sign is blank on purpose.
- Every caption plate rises in from 96 % with its words 35 ms apart and lifts out; cards, the bar and the file rise in and out. The address pill rises out of a mask and each part warms to gold as it is spoken, in place of draft 2's bounce.
- The stamp sits between the wordmark and MID (top 700) at Adam's request. The sunset is larger and starts past the near mule, so the far mule walks above the address pill.
- Picture F's blink lid was on the bridge of the nose (a black line at 0:18) and the eyes never blinked; both eyes are re-measured.
- Every sound belongs to something on screen: see `../CREDITS.md`.

## Draft 4, 2026-12-01

From draft 4 on, the scene-by-scene description and the log of Adam's notes live in one place: `storyboard.json`, shown as `storyboard.html` with a still from the film for every line (`python3 -I sharing/build/storyboard.py` from the video folder). This file keeps the claims, their sources and the build notes.

- Speech: BRISK, a speed per line from its role (`voice/join.py`, adam-video `craft-voice.md`).
- Picture J (`art/chatmule-film2-J-sunset.png`) replaces the 2.46x sunset crop; `build/render.mjs` now stops a render when any picture shows above 1.5x for 0.3 s or more (`--lowres` runs only the check). The check fails on draft 3, as it should, and passes on draft 4.
- Pictures H and I are Adam's own marked edits in ChatGPT.
- Colours come from `../../docs/colours.md`.
- The address is Adam's pick B: "devvy" with the "y" cut (`voice/cut_y.py`). Both approved address takes are listed in `../voice/APPROVED.md`.

## Draft 5, 2026-12-01

Scene by scene and Adam's notes: `storyboard.json` / `storyboard.html`. Build changes:

- The hook is Adam's line; the free line is a new take at full speed (`sharing5` in `voice/adam_lines.py`). The pause before the call to action is 0.85 s; the extra time sits in the story's pauses, so the voice ends at 43.37 s just before the song lifts at 43.76 s (two intro bars four times).
- `build/render.mjs --check` runs two gates before any render: low-res (no picture above 1.5x for 0.3 s) and safe zone (every subject in `SUBJECTS` in `film.html`). Both pass on draft 5.

## Draft 6, 2026-12-02

Adam on draft 5: too much going on, the hook too long, the tempo fast and slow, the voice says "you" but shows the mule, the paper plane does not read as a link. Draft 6 tells one problem and one promise in seven lines (32 s instead of 51 s, the answer at 7.6 s instead of 28 s). Scene by scene and the log: `storyboard.json` / `storyboard.html`.

- Two versions from one file, `build/film6.html` (built by `build/make6.py` from `film.html`'s styles and `build/draw6.js`): A, the western (default), and B, the screen (`?v=b`). Lines 3 to 7 are shared; B shows the problem as an AI chat answer, the export email and the file list.
- The share-link strand is cut. The mule appears only with the answer: F3 and I3 have no mule (I3 shows the viewer's hand on the sledgehammer).
- Hook: "You wanted one brilliant AI idea saved. You got a zip of your whole account." (`sharing6` in `voice/adam_lines.py`, seed 42, 3.9 s). Every other line keeps a take Adam has heard.
- Pace: speeds 0.97 to 1.0, pauses 0.5 to 0.7 s (`voice/join.py`). The song's intro is one bar shorter and the two-bar loop is not repeated, so it lifts at 24.3 s, 1.5 s after the last word (`build/mix.py`, `VERSION=a|b`).
- `build/render.mjs --check` now has three gates: low-res, safe zone and uncovered frame edges (draft 5's blue band). `FILM`, `CUES`, `FRAMES`, `OUT` and `STILLS` select a version.
- The end card is picture J as one painting with a slow push in; the separately moving mule is gone.
- `voice/accent_check.py` holds the accent measures that did not work (see adam-video `craft-voice.md`).
- Blind reviews: the bakery answer in B was shortened to "Name it Second Rise. Press the baking date into each crust."; the install frame got the badge shown large before it flies into the bar; the bar sits below the top bar zone. Kept on purpose: Adam's hook wording (the reviewer wanted to drop "brilliant"), ".zip" stamped on the word rather than from the first frame, and the "Free Chrome plugin" stamp, which is Adam's text.

## Film 3: the share link (script approved by Adam, 2026-12-07)

1. Maybe you sent someone a link to your AI chat.
2. Now anyone can read the chat, and pass it on.
3. But a link is not your own copy.
4. Chatmule saves just the chat you have open, as a file.
5. The code is public, so you can see what Chatmule does.
6. Chatmule is 100% free of charge.
7. Visit circuitgarden.dev/tools to learn more.

Build: `build/make3.py` + `draw3.js` -> `film3.html`; voice `voice/join3.py`; sound `build/mix3.py`; render with `FILM=film3.html CUES=audio/cues-3.json VOICE=voice/takes/adam/film3`. Takes for lines 1, 2, 3 and 5 are provisional until Adam picks (review page in `review3/`). The film does not mention the Chrome Web Store.

Sign section (lines 5 and 6, Adam 2026-12-07): the checklist card is gone. The sign at the stop swings to "Public code", the mule delivers the letter, and close on the sign it swings to "Free". Run `build/sign3.mjs` once to cut the sign layer into `art/` (not in git). Adam approved the take of line 5 with seed 5.
