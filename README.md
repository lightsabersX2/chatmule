# Chatmule

**AI Chat Exporter.** Chatmule is a browser extension that saves the AI chat you have open as a file you keep.

![The Chatmule logo beside a mule in flying goggles, galloping across a desert with a satchel full of papers](docs/readme-hero.jpg)

Chatmule is free, open source and needs no account. It is a tool from [// circuitgarden.dev](https://circuitgarden.dev).

The website is [lightsabersx2.github.io/chatmule](https://lightsabersx2.github.io/chatmule/).

## What Chatmule does

- Chatmule works with ChatGPT, Claude, Gemini, Grok and Google AI Mode.
- Chatmule saves a chat as Markdown, PDF, a web page, plain text or JSON.
- One button, **Save to Obsidian**, puts the chat in your Obsidian vault as a note. Obsidian must be installed and needs no plugin, and you set the vault name and the folder in Chatmule's Settings.
- Tables, code, formulas and the cards and charts that ChatGPT draws are kept. In Markdown and plain text, cards and charts become quote blocks, tables and lists.
- On ChatGPT, **Load older messages** asks the page for earlier messages. You can export the messages collected so far after stopping the read or reopening the popup on the same conversation. The export reports whether the read was stopped or its coverage is uncertain.
- You can choose which messages to export.

## Install

Chatmule is in the Chrome Web Store: [Add to Chrome](https://chromewebstore.google.com/detail/chatmule-ai-chat-exporter/gdgocnecejkoclkhnneojbdheoebjljn). It also works in Brave.

The code on this branch can be newer than the store version. To try it, you load the folder yourself in Chrome, Brave or another Chromium browser:

1. [Download the folder](https://github.com/lightsabersX2/chatmule/archive/refs/heads/main.zip) and unpack it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Pin Chatmule from the puzzle icon, so its button shows in the toolbar.

[docs/install.md](docs/install.md) has more detail, and a bookmarklet for Brave on Android.

## Use

1. Open a chat on one of the five sites.
2. Click the Chatmule button in the toolbar.
3. Pick a format. Your browser saves the file, normally in your Downloads folder.

For PDF, Chatmule opens a print page and you choose **Save as PDF** in the print dialog.

## Privacy

- The extension makes no network requests of its own. It has no server, no account and no analytics.
- The extension reads a page only when you click its button, and only the chat that is open in that tab.
- When you load older messages on ChatGPT, the chat site fetches the older messages from its own server, as it does when you scroll up.
- **Save to Obsidian** copies the note to your clipboard and opens an `obsidian://new` link, so whatever you had copied is replaced.
- Settings are stored in the browser on your computer.

The privacy policy is at [lightsabersx2.github.io/chatmule/privacy.html](https://lightsabersx2.github.io/chatmule/privacy.html).

`npm test` runs `scripts/check-no-network.js`. The script fails if network code appears in the extension, or if the manifest asks for more than the permissions below.

## Permissions

| Permission | Why Chatmule asks for it |
|---|---|
| `activeTab` | Chatmule reads the tab you are on, at the moment you click the button. |
| `scripting` | Chatmule runs its reading code in that tab. |
| `storage` | Chatmule keeps your settings in the browser. |

Chatmule asks for no access to any site in advance, and it has no background script.

## Good to know

- An export can be incomplete. A chat site can change its pages at any time, and then messages, pictures or formatting can be missing. Check the file, and keep your own copy of anything important.
- Each chat service has its own terms about saving chats. Read them if you are unsure.
- An exported file is an ordinary file. It can hold private details, your own and other people's, and anyone who can open the file can read them.

## Development

Chatmule has no build step and no dependencies. The tests need Node.js and Google Chrome.

```bash
npm test
```

```bash
npm run test:e2e
```

`npm test` runs the no-network check, the unit tests and the page tests on saved sample pages. `npm run test:e2e` loads the extension in a real browser. [docs/technical-notes.md](docs/technical-notes.md) describes how each site is read and the known limits.

## Report a problem

Open an issue in this repository and say which site and which format the problem is about. Do not paste a private chat into an issue.

## Licence

The code of Chatmule is released under the [MIT licence](LICENSE). The mule drawings in `site/img/` and `icons/` belong to Circuit Garden and are not covered by that licence.

## Not affiliated

Chatmule is an independent tool. It has no connection to, and is not approved or sponsored by, OpenAI, Anthropic, Google, xAI or Obsidian. Their product names belong to their owners and appear here only to say which pages and apps the tool works with.
