# Changelog

Versions in the Chrome Web Store are listed as released. Newer code on `main` and `dev` is listed as unreleased until a version ships.

## Unreleased

### 0.9.5

- Export shared Codex sessions from ChatGPT. Exports include prompts, written updates and replies in order.
- Settings explain which exports each option affects. The menus match the Chatmule theme in light and dark mode.

### 0.9.4

- You can export the messages found so far during or after a long ChatGPT read. Chatmule checks that the messages match the open conversation before export.
- Chatmule waits for earlier messages to appear and tries scrolling if the first read runs out of time. The popup reports how many messages Chatmule found. The total remains unknown.
- Pasted Markdown documents keep their headings, lists, tables and links. Mermaid source appears in a code block, and references to external interactive visualisations appear as text.
- Number badges keep their shape in HTML, and check marks stay check marks in Markdown.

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
