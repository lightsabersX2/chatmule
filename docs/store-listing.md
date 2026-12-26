# Chrome Web Store listing

Everything the developer dashboard asks for, ready to paste. The zip comes from `npm run package:store` and lands in `dist/`. The pictures are in `store/`.

## Store listing

**Name:** Chatmule: AI Chat Exporter

**Summary** (from `manifest.json`, 132 characters at most):
Chatmule saves the AI chat you have open as Markdown, PDF, a web page, text or JSON. Works on ChatGPT, Claude, Gemini and Grok.

**Category:** Productivity (the dashboard may show it as Workflow and planning or Tools)

**Language:** English

**Description:**

Chatmule saves the AI chat you have open as a file you keep.

You open a chat, click the Chatmule button in the toolbar and pick a format. Chatmule works with ChatGPT, Claude, Gemini, Grok and Google AI Mode.

What you get:
- Five formats: Markdown, PDF, a web page, plain text and JSON.
- Tables, code and formulas are kept. The cards and charts that ChatGPT draws are kept in the web page and the PDF, and become tables and lists in Markdown and plain text.
- On ChatGPT, 'Load the whole chat' collects a long chat, not only the messages on screen.
- Save to Obsidian copies the note to your clipboard and asks Obsidian to create it in your vault. Obsidian must be installed and needs no plugin.
- You can choose which messages to export.

Privacy:
- The extension makes no network requests of its own. It has no server, no account and no analytics.
- The extension reads a page only when you click its button, and only the chat that is open in that tab.
- When you load a whole chat on ChatGPT, ChatGPT fetches the older messages from its own server, as ChatGPT does when you scroll up.
- The popup and the settings page each hold one link to circuitgarden.dev. The extension sends nothing there.

Good to know:
- An export can be incomplete. A chat site can change its pages at any time, so check the file and keep your own copy of anything important.
- Each chat service has its own terms about saving chats. Read them if you are unsure.

Chatmule is free, and its code is open source under the MIT licence. Chatmule is a tool from Circuit Garden.

Chatmule is an independent tool. It has no connection to, and is not approved or sponsored by, OpenAI, Anthropic, Google, xAI or Obsidian. Their product names belong to their owners and appear here only to say which pages and apps the tool works with.

**Website:** https://lightsabersx2.github.io/chatmule/

**Support URL:** https://github.com/lightsabersX2/chatmule/issues

## Privacy practices tab

**Single purpose:** Chatmule exports the AI chat that is open in the current tab to a file or to an Obsidian note, when the person clicks its button.

**Permission justifications:**
- `activeTab`: Chatmule reads the chat in the tab the person is on, at the moment they click the toolbar button. Chatmule needs no access to any site in advance.
- `scripting`: Chatmule injects its reading code into that tab after the click, to turn the chat on the page into text.
- `storage`: Chatmule stores settings and keeps message selections as fingerprints without the chat text in browser session storage.
- Version 0.9.3 keeps a bounded copy of collected ChatGPT messages in the extension's memory for the current chat tab. The person can reopen the popup and export the excerpt after a stopped read. Closing or reloading the tab clears the copy. Chatmule makes no network requests of its own.
- Host permissions: none.
- Remote code: none. All code is in the package.

**Data usage:** Chatmule collects no user data. Tick none of the data types. Tick all three certifications (no selling of data, no use for unrelated purposes, no use for creditworthiness).

**Privacy policy URL:** https://lightsabersx2.github.io/chatmule/privacy.html

## 0.9.3 update notes

Chatmule keeps the messages collected from a long ChatGPT chat when you reopen the popup on the same conversation. You can export the messages after stopping a read. Chatmule also waits longer for earlier messages to appear.

## Pictures

Follow the [store media release check](store-media-release-check.md) before uploading listing images.

- Store icon, 128 x 128: `icons/icon128.png`
- Screenshots, 1280 x 800: `store/screenshot-1.png` to `store/screenshot-3.png`
- Small promo tile, 440 x 280: `store/promo-small.png`

## Steps that only the account owner can do

1. Register a developer account in the Chrome Web Store developer dashboard and pay the one-time registration fee.
2. Click New item and upload the zip from `dist/`.
3. Paste the texts above, upload the pictures and submit for review.
