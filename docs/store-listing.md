# Chrome Web Store listing

Everything the developer dashboard asks for, ready to paste. The zip comes from `npm run package:store` and lands in `dist/`. The pictures are in `store/`.

## Store listing

**Name:** Chatmule: AI Chat Exporter

**Summary** (from `manifest.json`, 132 characters at most; Codex owns the manifest):
Export your AI conversations to files you can keep and reuse. ChatGPT, Claude, Gemini, Grok and Google AI Mode.

**Category:** Productivity (the dashboard may show it as Workflow and planning or Tools)

**Language:** English

**Description** (for version 0.9.0; the published 0.8.0 listing keeps its own text until then):

Export your AI conversations to files you can keep and reuse.

Export conversations as Markdown, PDF, HTML, plain text or JSON. Save them as files or send them to Obsidian.

You open a chat, click the Chatmule button in the toolbar and pick a format. Chatmule works with ChatGPT, Claude, Gemini, Grok and Google AI Mode in a desktop browser.

What you get:
- Five formats: Markdown, PDF, a web page (HTML), plain text and JSON.
- Tables, code and formulas are kept. The cards and charts that ChatGPT draws are kept in the web page and the PDF, and become tables and lists in Markdown and plain text.
- On a long ChatGPT chat, Load older messages reads the earlier messages too. The file says when a read was stopped or may be incomplete.
- Save to Obsidian copies the note to your clipboard and asks Obsidian to create it in your vault. Obsidian must be installed and needs no plugin. Chatmule cannot see whether Obsidian made the note.
- You can choose which messages to export.

Privacy:
- Your conversations are processed locally. The extension makes no network requests of its own, and it has no server, no account and no analytics.
- The extension reads a page only after you click its button, and only the chat that is open in that tab. Opening it does not scroll the page.
- When you click Load older messages, the chat site sends the older messages from its own server, as it does when you scroll up.
- Chatmule keeps no chat text after the popup closes, except in a PDF print page you have open.
- The popup and the settings page each hold one link to circuitgarden.dev. The extension sends nothing there.

Good to know:
- An export can be incomplete. A chat site can change its pages at any time, so check the file and keep your own copy of anything important.
- File attachments in a chat, such as a .zip file, are not exported.
- Each chat service has its own terms about saving chats. Read them if you are unsure.

Chatmule is free, and its code is open source under the MIT licence. Chatmule is a tool from Circuit Garden.

Chatmule is an independent tool. It has no connection to, and is not approved or sponsored by, OpenAI, Anthropic, Google, xAI or Obsidian. Their product names belong to their owners and appear here only to say which pages and apps the tool works with.

**Website:** https://lightsabersx2.github.io/chatmule/ (planned to move to https://circuitgarden.dev/tools/chatmule/)

**Support URL:** https://github.com/lightsabersX2/chatmule/issues

## Privacy practices tab

**Single purpose:** Chatmule exports the AI chat that is open in the current tab to a file or to an Obsidian note, when the person clicks its button.

**Permission justifications:**
- `activeTab`: Chatmule reads the chat in the tab the person is on, at the moment they click the toolbar button. Chatmule needs no access to any site in advance.
- `scripting`: Chatmule injects its reading code into that tab after the click, to turn the chat on the page into text.
- `storage`: Chatmule keeps the person's settings in the browser, such as the file name pattern and the Obsidian vault name. In session storage it keeps which messages the person chose, as fingerprints without the chat text, until the browser restarts or until the popup is opened a day later. (0.8.0 text, which the dashboard holds now: it also kept the last whole chat in session storage, reused for one hour.)
- Host permissions: none.
- Remote code: none. All code is in the package.

**Data usage:** Chatmule collects no user data. Tick none of the data types. Tick all three certifications (no selling of data, no use for unrelated purposes, no use for creditworthiness).

**Privacy policy URL:** https://lightsabersx2.github.io/chatmule/privacy.html

## Pictures

Follow the [store media release check](store-media-release-check.md) before uploading listing images.

- Store icon, 128 x 128: `icons/icon128.png`
- Screenshots, 1280 x 800: `store/screenshot-1.png` to `store/screenshot-3.png`. These show the website demo, not the extension, and the old icon. Replace them with captures of the 0.9.0 popup before the 0.9.0 submission.
- Small promo tile, 440 x 280: `store/promo-small.png`

## Steps that only the account owner can do

1. Register a developer account in the Chrome Web Store developer dashboard and pay the one-time registration fee.
2. Click New item and upload the zip from `dist/`.
3. Paste the texts above, upload the pictures and submit for review.
