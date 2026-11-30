# Chatmule

**AI Chat Exporter.** Export your AI conversations to files you can keep and reuse.

![The Chatmule logo beside a mule in flying goggles, galloping across a desert with a satchel full of papers](docs/readme-hero.jpg)

Chatmule is free and open source, and your conversations are processed locally. It is a tool from [// circuitgarden.dev](https://circuitgarden.dev).

The website is [lightsabersx2.github.io/chatmule](https://lightsabersx2.github.io/chatmule/).

## What Chatmule does

- Chatmule works with ChatGPT, Claude, Gemini, Grok and Google AI Mode.
- Chatmule exports a chat as Markdown, PDF, a web page (HTML), plain text or JSON, or sends it to Obsidian.
- **Save to Obsidian** copies the note to your clipboard and asks Obsidian to create it in the vault and folder you set in Chatmule's Settings. Obsidian must be installed and needs no plugin. Chatmule cannot see whether Obsidian made the note, so check your vault the first time.
- Tables, code and formulas are kept in every format. The cards and charts that ChatGPT draws are kept in the web page and the PDF; in Markdown and plain text they become quote blocks, tables and lists.
- Chatmule exports the messages the page has loaded. On a long ChatGPT chat, **Load older messages** asks the page for the earlier ones. The file says when a read was stopped or may be incomplete.
- You can choose which messages to export.
- [Sample files](site/samples/) show each format, made from an invented chat.

## Install

[Add to Chrome](https://chromewebstore.google.com/detail/chatmule-ai-chat-exporter/gdgocnecejkoclkhnneojbdheoebjljn). Also works in Brave. After adding Chatmule, pin it from the Extensions icon, the puzzle piece in the toolbar, so the Chatmule button appears there.

To load a released version by hand instead, for example to read the code first:

1. Download the zip of a version from [Releases](https://github.com/lightsabersX2/chatmule/releases). Each release lists the commit and the SHA-256 of the zip.
2. Unpack it, open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Pin Chatmule from the Extensions icon.

[docs/install.md](docs/install.md) has more detail, and an experimental bookmarklet for Android that runs inside the chat page and does not have the extension's isolation.

## Where it has been tested

| Where | What has been tested |
|---|---|
| ChatGPT | Test pages built like ChatGPT, including a long chat, cards, charts and pictures. |
| Claude, Gemini, Grok, Google AI Mode | Test pages built like each site. Live, signed-in chats have not been tested. |
| Brave on a Mac | The toolbar button on the release package. |
| Chrome on a Mac | Reading and exporting the test pages. A click on the toolbar button in Chrome has not been tested. |
| Obsidian | The note text and its properties. Whether Obsidian creates the file has not been tested. |
| Edge, Firefox, phones | Not tested. |

## Use

1. Open a chat on one of the five sites.
2. Click the Chatmule button in the toolbar.
3. Pick a format. Your browser saves the file, normally in your Downloads folder.

For PDF, Chatmule opens a print page and you choose **Save as PDF** in the print dialog.

## Privacy

- The extension makes no network requests of its own. It has no server, no account and no analytics.
- The extension reads a page only when you click its button, and only the chat that is open in that tab.
- When you click **Load older messages**, the chat site sends the older messages from its own server, as it does when you scroll up.
- **Save to Obsidian** copies the note to your clipboard and opens an `obsidian://new` link, so whatever you had copied is replaced.
- Settings are stored in the browser on your computer. What else each version keeps, and for how long, is in the privacy policy.

The privacy policy is at [lightsabersx2.github.io/chatmule/privacy.html](https://lightsabersx2.github.io/chatmule/privacy.html).

`npm test` runs `scripts/check-no-network.js`. It searches the extension's source for known network calls and fails if it finds one, or if the manifest asks for more than the permissions below. It finds known patterns only, and it does not prove what a chat site or the app you open a file in will fetch.

## Permissions

| Permission | Why Chatmule asks for it |
|---|---|
| `activeTab` | Chatmule reads the tab you are on, at the moment you click the button. |
| `scripting` | Chatmule runs its reading code in that tab. |
| `storage` | Chatmule keeps your settings and short-term data in the browser. |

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

Open an issue in this repository and say which site, which format and which version (shown on `chrome://extensions`) the problem is about. Use a made-up chat, never a private one. Report a security problem privately, as [SECURITY.md](SECURITY.md) describes.

Changes per version are in [CHANGELOG.md](CHANGELOG.md).

## Licence

The code of Chatmule is released under the [MIT licence](LICENSE). The mule drawings in `site/img/` and `icons/` belong to Circuit Garden and are not covered by that licence.

## Not affiliated

Chatmule is an independent tool. It has no connection to, and is not approved or sponsored by, OpenAI, Anthropic, Google, xAI or Obsidian. Their product names belong to their owners and appear here only to say which pages and apps the tool works with.
