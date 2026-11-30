# Install

## Chrome or Brave on a computer

[Add Chatmule from the Chrome Web Store](https://chromewebstore.google.com/detail/chatmule-ai-chat-exporter/gdgocnecejkoclkhnneojbdheoebjljn). Brave installs extensions from the same store.

1. Click **Add to Chrome** on the store page and confirm.
2. Pin Chatmule from the Extensions icon, the puzzle piece in the toolbar, so its button is visible.
3. Open a chat on chatgpt.com, claude.ai, gemini.google.com, grok.com or google.com (the AI Mode tab), click the button and choose a format. Files go to your Downloads folder. For PDF, Chatmule opens a print page, and you pick **Save as PDF** as the destination.

Notes for version 0.9.0:
- Opening the popup reads the messages the page has loaded. It does not scroll or resize the page.
- On a long ChatGPT chat, click **Load older messages** to read the earlier ones. The page may grow or scroll for a moment while the chat site sends them. Click **Stop** or close the popup to stop, and the messages read so far stay. The export says when a read was stopped or may be incomplete.
- Keep Brave Shields on; the extension does not need them off.

## Load a released version by hand

Use this to read the code before you run it, or to try a version before it reaches the store.

1. Download the zip of a version from [Releases](https://github.com/lightsabersX2/chatmule/releases) and check its SHA-256 against the one in the release notes.
2. Unpack it and open `chrome://extensions` (or `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder that contains `manifest.json`. Do not choose a parent or the `src` folder.
5. Pin the extension from the Extensions icon.

Notes:
- Loading unpacked means the folder is the extension. If you edit or delete files there, the extension changes. Click the reload arrow on its card after edits.
- The browser may show a "disable developer mode extensions" notice on start. That is Chromium's normal warning for unpacked extensions.

## Brave on Android (bookmarklet, experimental)

Brave for Android cannot run extensions, so the same export code is packed into a bookmark. The bookmarklet runs inside the chat page, with that page's access, so it does not have the isolation the extension has.

1. On the Mac, open `bookmarklet.html` in a browser. Press **Copy bookmarklet code**.
2. Move the text to the phone (a note you sync, or a message to yourself) and copy it there. It is about 46 KB.
3. In Brave on the phone, bookmark any page, then open Bookmarks, the three dots, **Edit**. Name it `Export chat`. Replace the address with the copied code. It must begin with `javascript:` (some keyboards or apps strip it on paste; check).
4. Open a chat on a supported site. Tap the address bar, type `Export chat`, and tap the bookmark in the suggestions (do not press Go). A panel appears with Download Markdown, Copy Markdown, HTML, JSON and text.

What was verified, and what was not, is in `technical-notes.md` under known limits and in the final test report. Short version: the bookmarklet was loaded as a `javascript:` address (through the DevTools protocol, not by tapping a real bookmark) into desktop Brave on a page with a strict Content Security Policy and Trusted Types, and its panel and Markdown download worked. That test cannot prove how a real bookmark tap behaves on a site's CSP, and it has not been run on an Android phone or on the real chat sites.

If the bookmark does nothing: some Android Chromium versions limit very long bookmark addresses or ignore `javascript:` bookmarks that are tapped from the suggestion list. Then use the phone's own export in each app, or open the chat on the Mac.

## Rebuilding the bookmarklet

After changing anything in `src/`, run `node scripts/build-bookmarklet.js`. It rewrites `bookmarklet.html` and the `bookmarklet/` folder. No packages are needed.
