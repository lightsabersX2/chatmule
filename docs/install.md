# Install

## Brave on Mac (extension)

1. Open `brave://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the folder you downloaded (the one that contains `manifest.json`). Do not choose a parent or the `src` folder.
4. Pin the extension from the puzzle icon so the button is visible.
5. Open a chat on chatgpt.com, claude.ai, gemini.google.com, grok.com, google.com (the AI Mode tab), click the button, choose a format. Files go to your Downloads folder. For PDF choose **Save as PDF**, then in the print window pick "Save as PDF" as the destination.

Notes:
- Loading unpacked means the folder is the extension. If you edit or delete files there, the extension changes. Click the reload arrow on its card after edits.
- Brave may show a "disable developer mode extensions" notice on start. That is Chromium's normal warning for unpacked extensions.
- After exporting, run `chat-exports sweep` in a terminal to move the files from Downloads into `~/ChatExports`, then `chat-exports list` to see what is saved and when (see `technical-notes.md`).
- On ChatGPT, opening the popup starts reading the whole chat at once: the page shows every message for a moment, and the chat site fetches the older ones from its own server. While it reads, a moving bar and a seconds counter show it is working, and the status line says what the page is doing. Wait for "This is the whole chat" before you export. If nothing new arrives for 20 seconds, the popup says so: press **Stop** to keep what was read, or reload the tab and try again. You can turn this off in Settings and click **Load the whole chat** yourself. Click **Stop** or close the popup to stop, and you keep what was read.
- After an update to the files, open `brave://extensions` and press the reload arrow on Chatmule.
- Keep Brave Shields on; the extension does not need them off.

## Brave on Android (bookmarklet)

Brave for Android cannot run extensions, so the same export code is packed into a bookmark.

1. On the Mac, open `bookmarklet.html` in a browser. Press **Copy bookmarklet code**.
2. Move the text to the phone (a note you sync, or a message to yourself) and copy it there. It is about 46 KB.
3. In Brave on the phone, bookmark any page, then open Bookmarks, the three dots, **Edit**. Name it `Export chat`. Replace the address with the copied code. It must begin with `javascript:` (some keyboards or apps strip it on paste; check).
4. Open a chat on a supported site. Tap the address bar, type `Export chat`, and tap the bookmark in the suggestions (do not press Go). A panel appears with Download Markdown, Copy Markdown, HTML, JSON and text.

What was verified, and what was not, is in `technical-notes.md` under known limits and in the final test report. Short version: the bookmarklet was loaded as a `javascript:` address (through the DevTools protocol, not by tapping a real bookmark) into desktop Brave on a page with a strict Content Security Policy and Trusted Types, and its panel and Markdown download worked. That test cannot prove how a real bookmark tap behaves on a site's CSP, and it has not been run on an Android phone or on the real chat sites.

If the bookmark does nothing: some Android Chromium versions limit very long bookmark addresses or ignore `javascript:` bookmarks that are tapped from the suggestion list. Then use the phone's own export in each app, or open the chat on the Mac.

## Rebuilding the bookmarklet

After changing anything in `src/`, run `node scripts/build-bookmarklet.js`. It rewrites `bookmarklet.html` and the `bookmarklet/` folder. No packages are needed.
