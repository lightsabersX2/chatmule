# Changelog

Versions in the Chrome Web Store are listed as released. Newer code on `main` and `dev` is listed as unreleased until a version ships.

## Unreleased

### 0.9.4 candidate

- Chatmule keeps partial results while reading a long ChatGPT chat. You can save a file while the read is still running or after it stops.
- The message count updates as message text appears. Moving through a virtualised chat can change which messages are visible without blocking the saved excerpt.
- Exports format pasted Markdown documents, including fenced code, lists, tables and links. Status badges keep their shape in HTML, and check marks stay check marks in Markdown.

### 0.9.3 candidate

- Chatmule keeps the messages collected from a long ChatGPT chat when you close and reopen its popup on the same conversation. You can export the messages after stopping a read, or retry the read to collect more.
- Chatmule waits longer for older ChatGPT messages to appear. The popup reports how many messages it found and tells you when the total is unknown.

## 0.9.2, released 9 December 2026

- A chart that ChatGPT draws in dark mode keeps its dark background in the export. Before, its light text sat on a white card and could barely be read.

## 0.9.1, released 2 December 2026

- Opening the popup reads only the messages the page has loaded; it does not scroll or resize the page. On a long ChatGPT chat, **Load older messages** reads the earlier ones and shows how many it has found. **Stop** keeps the messages already shown.
- A new toolbar icon, a mustard tile with the mule, is easy to see on light and dark toolbars. The popup and Settings use the new teal, and the popup buttons have an ink outline.
- The popup's top-left corner always says Chatmule.
- Markdown and Obsidian exports keep punctuation next to links as plain text, and opening an exported file makes no image requests.
- When older messages are loaded, a changed chat, an edited message or a switched branch is caught instead of being mixed into the export.
- The message list stays compact when the popup is at its height limit.

## 0.8.0, released 30 November 2026

The first version in the Chrome Web Store.

- Chatmule exports the chat you have open on ChatGPT, Claude, Gemini, Grok or Google AI Mode as Markdown, PDF, a web page (HTML), plain text or JSON, or sends it to Obsidian as a note.
- On a long ChatGPT chat, Load the whole chat asks the page to fetch the older messages before the export.
- The web page and PDF exports keep the cards, tables and charts that ChatGPT draws, as a copy of how they looked.
