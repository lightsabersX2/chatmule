# Chatmule: technical notes

Saves the chat that is open in a tab on **chatgpt.com**, **claude.ai**, **gemini.google.com**, **grok.com**, **google.com** (the AI Mode tab) as Markdown, JSON, plain text or a self-contained HTML file, and prints that HTML to PDF with the browser's own print dialog. Everything is made inside the browser on your computer.

Written from scratch for private use. No code, name, icon or text is taken from another exporter. The licence is not chosen yet; decide before publishing anything.

## What it does

- A Manifest V3 extension for Brave (and other Chromium browsers) on desktop. Click the toolbar button on a chat tab, then pick a format.
- Markdown has a heading per turn, fenced code with language, tables, nested lists, links, quotes and LaTeX kept as `$...$` and `$$...$$`.
- **Save to Obsidian** puts the chat in your vault as a note. The popup copies the note to the clipboard and opens an `obsidian://new` link, which Obsidian handles on this computer; no network is used. The note lands in the vault and folder you set in Settings (the folder is `Chat exports` until you change it) and starts with properties: `type: chat-export`, `llm` (ChatGPT, Claude, Gemini, Grok or Google AI Mode), `source`, `source-url`, `chat-title`, `messages`, `created` and `modified` (the export time, like every other vault note), `status: inbox`, `created-by` (your name from Settings, when one is set), `created-tool: chatmule`. The clipboard holds the chat until you copy something else. The bookmarklet build on Android does not have this button.
- A bookmarklet build of the same code for Brave on Android (`bookmarklet.html`). It offers Markdown (download or copy), HTML, JSON and text.
- Word export is not included.


## What it never does

- It never makes a network request. There is no analytics, error reporting, update check, remote font, script, style or config, and no CDN.
- It never reads cookies, other tabs, your history or any site except the tab you click it on.
- It never downloads or uploads images, and it never sends a request for one. A picture the chat page has already loaded (for example an image ChatGPT made) is copied from the page into the HTML and PDF as a JPEG `data:` address, at most 1600 px on the long side and 24 MB in all, through a canvas. A picture from another site that gave no permission for that (ChatGPT's web images) is instead cut out of a screenshot of the visible tab, which the popup takes with `captureVisibleTab` under the `activeTab` permission, only for pictures that are fully on screen and only when the page is open in the front tab. The whole-chat read scrolls them into view one at a time; the quick read on opening only takes the ones already on screen. A picture that could not be copied either way, or is under 64 px (icons, avatars), stays a link in the HTML. The settings page has a switch (`pictures`). Markdown, text and JSON always keep links only, so they stay small; pictures that exist only inside the page (`blob:` or `data:`) become the text `[image]` there.
- Cards and boxes that ChatGPT draws as mock-ups (dark panels, buttons, steps, checklists) are copied into the HTML and PDF with the colours, borders and layout the page gave them, as plain markup with listed style properties only (no script, no link that runs code). Markdown, text and JSON keep the plain text of the card. A card that is too big stays plain text too. With the `pictures` switch off, cards are plain text in the HTML as well.
- It has no runtime dependencies, no build step for the extension, no `eval` and no `new Function`.

## Permissions and why

| Permission | Why |
| --- | --- |
| `activeTab` | Lets the extension read the one tab you clicked it on, only after the click. This replaces broad site access. |
| `scripting` | Injects the reading code into that tab when you click. |
| `storage` | Hands the chat from the popup to the print page through `chrome.storage.session` (memory only, cleared when the browser closes, removed again after the print page reads it). |

No host permissions, no `cookies`, no `tabs`, no `webRequest`, no `<all_urls>`, no content scripts and no background worker. The extension pages carry the policy `connect-src 'none'`, `default-src 'none'` and `script-src 'self'`.

## How to check the no-network claim yourself

1. `npm run check` (or `node scripts/check-no-network.js`). It fails if the shipped files contain `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `eval(`, `new Function`, dynamic `import(`, remote `src`/`href`, or any `http(s)://` host other than the three chat sites, and if the manifest asks for any permission beyond the three above. The allowlist for justified exceptions is empty.
2. Read the code: about 1,000 lines in total. `src/core/render.js` (output formats), `src/core/dom.js` (page to blocks), `src/sites/*.js` (one small module per site), `popup/popup.js`.
3. Watch it: open `brave://extensions`, turn on Developer mode, click "service worker" or inspect the popup, and look at the Network tab while exporting. It stays empty. A site's own traffic on the chat tab is not the extension.
4. `npm test` runs the check, the unit tests and the browser tests. `npm run test:e2e` loads the extension into a throwaway Brave profile and drives the popup (see `tests/e2e.js`).

## Known limits

- It reads the page as drawn. The sites change their markup often. If an export is empty, the selectors in `src/sites/<site>.js` are the first place to look. ChatGPT changed its markup (seen live 2026-11-26): turns now sit in `[data-content-search-turn-key]` with `[data-user-message-bubble]` and `[data-response-body]`. Both the new and the old layout are handled. The fixtures in `tests/fixtures` are synthetic; the new ChatGPT layout was also checked on one real chat, by injecting the same code into a logged-in tab (not through the installed extension, which is not installed anywhere yet).
- Only messages that are rendered on the page are exported. ChatGPT keeps only the turns near the screen in the page (a 72-exchange chat showed 3). Opening the popup therefore starts **Load the whole chat** at once (setting `readWhole`, on by default since 2026-11-30, when an export of a 12-exchange chat held only the last 3 because the popup had exported the quick read). It first makes the chat window very tall for a moment so the page draws every turn, and only if that fails scrolls the chat to the top in small steps, reads every turn as it appears and puts the page back. It stops when you press Stop, close the popup (within about two seconds), scroll the page yourself or press Escape, and what was read so far stays available, marked as partial. While it reads, the page sends the popup the message count and a phase (`loading`, `checking` that nothing more comes, or `scrolling` for the fallback). The popup redraws the status every second with a moving bar and a seconds counter, dims the export buttons, and after 20 seconds without a new message says so and offers Stop or a reload (feedback 2026-11-30: the read "feels stuck").
- File cards and attachments inside replies (for example a generated SKILL.md or a .zip button) are not exported, only the chat text.
- Claude "thinking" blocks, artifacts, ChatGPT canvas, tool output and citations are not treated specially; whatever text is in the reply is kept, the rest may be missing.
- Claude and Gemini are covered by fixtures only; it has not been run in a browser extension session.
- Pictures are embedded only in HTML and PDF, and only when the page has loaded them and lets the browser copy them. Tested on a fixture; not yet checked against a real ChatGPT image (it may be served from a host that blocks the copy, then the link stays). Not embedded: pictures in Markdown, text and JSON, files and attachments.
- PDF layout is whatever the browser's print engine makes of the HTML.
- On Android the bookmarklet is untested on a phone. See `install.md` for what was and was not verified.

## Where exports go: `chat-exports`

Browsers save to `~/Downloads`. `scripts/chat-exports.js` (also on PATH as `~/.agents/bin/chat-exports`) gathers them in one folder, `~/ChatExports` (mode 700, outside iCloud and every repository), and keeps `LEDGER.tsv` with name, size, saved time and checksum.

- `chat-exports sweep` moves new exports from Downloads into `~/ChatExports` and logs them.
- `chat-exports list` shows every saved file with its age, and flags files that are not in the ledger.
- `chat-exports purge --older-than 30` is a dry run; add `--yes` to delete. `--all` covers everything.

Only files named like the extension's output (`chatgpt|claude|gemini|grok-YYYY-MM-DD-title.md|json|txt|html`) are ever touched. Chrome and Brave still keep their own downloads list, so clear that too if the chat is sensitive. Nothing in `~/ChatExports` belongs in a repository.

## The popup and the settings page

- The popup shows the chat's title and how many messages were found, then six choices: Markdown, PDF, Web page, Plain text, JSON and Copy Markdown.
- **Choose messages** opens a list with one tick box per message. Only ticked messages are exported, and the file is then marked as partial.
- **Settings** (link in the popup, or the extension's Options in `brave://extensions`) holds the file name pattern, your name, whether to include the chat's address, the export date, the message count and message times, and for Web page and PDF the text size, colours, a contents list and a new page per prompt. Paper size, margins and page numbers are chosen in the browser's print window.
- Settings are kept in `chrome.storage.local` in this browser. With no settings changed, every file is identical to what earlier versions produced.
- There is no right-click menu and no button inside the chat page. Both would need a background worker or code that runs on every visit to the chat sites, and `scripts/check-no-network.js` forbids both.

## Charts, cards and calculators (ChatGPT)

ChatGPT draws these as a tree of elements marked `data-d-component` (seen on the live site 2026-11-26). They are read like this:

- **Charts** are SVG pictures that already sit in the page as `data:` addresses. The web page and PDF exports keep the picture, cleaned of scripts, event handlers and outside links, inside the file itself, so opening the export loads nothing. Markdown, plain text and JSON get one line with the words written in the chart.
- **Calculators** are exported as they stand when you export: each label with its value, and each slider as "Slider set to 10 (range 0 to 40)". The export is not interactive.
- **Bars** keep their length in per cent: a progress bar in the web page and PDF, a row of `#` in Markdown and text.
- **Cards** and bordered boxes become quote blocks, so the grouping stays visible. A row of label and value becomes one line.
- Buttons are left out. Icons inside a card are copied as the same small drawing in the web page and PDF (plain shapes only, every value checked). In Markdown, text and tables a tick, a cross or an arrow becomes a character (`✓`, `✗`, `↓`), so a table of ticks and a row of boxes joined by arrows still read right; other icons are left out there.
- Cards the page lays out side by side are copied together with their grid, and widths are kept as shares, so the boxes stay side by side at any page width.
- A text the assistant wrote as a separate document (a prompt to hand over, a draft) keeps its label and its own box. The saved file holds no script, so there is no copy button: one click on the text selects all of it.
- Charts that ChatGPT shows as a picture from its own server (for example from the data analysis tool) stay as a link, as before. Gemini's charts and widgets have not been examined yet.
- The extension's own pages now allow `data:` pictures (`img-src 'self' data:`), which the print page needs. A `data:` picture is part of the page and cannot fetch anything.

## Scope

Chatmule reads LLM chat pages only. `scripts/check-llm-only.js` runs in `npm test` and fails if `src/sites` holds a module that is not an LLM site.

The look follows circuitgarden.dev (see `design/proposal.html`); the font is a system stack (Avenir Next, Segoe UI, system UI), so no font file is shipped.
