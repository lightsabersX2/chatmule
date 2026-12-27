# Chrome Web Store listing

Listing text and release checks for the existing Chatmule item. The package script writes `dist/chatmule-0.9.4.zip`. The listing images are in `store/`.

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
- On ChatGPT, **Load older messages** asks the page to load earlier parts of a long conversation. You can export the messages found so far when Chatmule can match them to the open conversation. The file shows whether the export may be incomplete.
- Save to Obsidian copies the note to your clipboard and asks Obsidian to create it in your vault. Obsidian must be installed and needs no plugin.
- You can choose which messages to export.

Privacy:
- Chatmule makes no network requests of its own. Chatmule has no server, account or analytics.
- The extension reads a page only when you click its button, and only the chat that is open in that tab.
- When you choose **Load older messages**, ChatGPT loads the earlier messages from its own server, as it does when you scroll up.
- The popup and the settings page each hold one link to circuitgarden.dev. The extension sends nothing there.

Good to know:
- An export can be incomplete. A chat site can change its pages at any time, so check the file and keep your own copy of anything important.
- Each chat service has its own terms about saving chats. Read them if you are unsure.

Chatmule is free, and its code is open source under the MIT licence. Chatmule is a tool from Circuit Garden.

Circuit Garden develops Chatmule independently. OpenAI, Anthropic, Google, xAI and Obsidian do not sponsor or endorse Chatmule.

**Website:** https://lightsabersx2.github.io/chatmule/

**Support URL:** https://github.com/lightsabersX2/chatmule/issues

## Privacy practices tab

**Single purpose:** Chatmule exports the AI chat that is open in the current tab to a file or to an Obsidian note, when the person clicks its button.

**Permission justifications:**
- `activeTab`: Chatmule reads the chat in the tab the person is on, at the moment they click the toolbar button. Chatmule needs no access to any site in advance.
- `scripting`: Chatmule injects its reading code into that tab after the click, to turn the chat on the page into text.
- `storage`: Chatmule stores settings and keeps message selections as fingerprints without the chat text in browser session storage.
- Chatmule 0.9.4 keeps a temporary copy of the messages found during a long ChatGPT read in the chat tab’s memory. The person can export from that copy when Chatmule can match the messages to the open conversation. Closing or reloading the tab clears the copy.
- The tab also holds the last read’s counts and stop reason. Chatmule keeps no chat text or addresses in that record.
- Host permissions: none.
- Remote code: none. All code is in the package.

**Data usage:** Circuit Garden receives no user data from the extension. Chatmule processes conversations in the browser.

**Privacy policy URL:** https://circuitgarden.dev/tools/chatmule/privacy

## 0.9.4 update notes

You can export the messages found so far during or after a long ChatGPT read when Chatmule can match them to the open chat. Chatmule waits for earlier messages and can try scrolling if the first read runs out of time. Markdown, web page and PDF exports preserve common formatting in pasted Markdown documents. Number badges keep their shape in web page and PDF exports.

## Pictures

Follow the [store media release check](store-media-release-check.md) before uploading listing images.

- Store icon, 128 x 128: `icons/icon128.png`
- Screenshots, 1280 x 800: `store/screenshot-1.png` to `store/screenshot-3.png`
- Small promo tile, 440 x 280: `store/promo-small.png`

## Update the existing item

1. Build from the exact release commit with `npm run package:store`. Record the Git commit and the SHA-256 of `dist/chatmule-0.9.4.zip` in the draft PR.
2. Test the unmodified ZIP. Unpack it and verify both Markdown and HTML exports in Brave using the same long ChatGPT conversation. Record counts and outcomes without including conversation content.
3. In the Chrome Web Store Developer Dashboard, use the existing Chatmule item `gdgocnecejkoclkhnneojbdheoebjljn`. Confirm the submitted package against the recorded ZIP. If a ZIP is already under review, keep the submission as it is while reconciling the evidence.
4. The privacy policy source is `site/privacy.html` in Chatmule. Circuit Garden serves the public copy from a separate website repository. Before publication, verify that the public copy describes 0.9.4.
5. Obtain approval for the exact release before merging or publishing.

[Google’s instructions for updating an existing item](https://developer.chrome.com/docs/webstore/update/)
