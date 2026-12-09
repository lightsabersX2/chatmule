# Changelog

Versions in the Chrome Web Store are listed as released. Newer code on `main` and `dev` is listed as unreleased until a version ships.

## Unreleased

The next release is being prepared. Its notes are added here when the release is approved.

## 0.9.2, waiting for upload to the Chrome Web Store

- A chart that ChatGPT draws in dark mode keeps its dark background in the export. Before, its light text sat on a white card and could barely be read.

## 0.9.1, released 2 December 2026

- On ChatGPT, opening the popup reads the whole chat at once. A moving bar, a seconds counter and a status line show what the page is doing, and after 20 seconds without new messages the popup says so and offers Stop or a reload.
- The export buttons are dimmed while the chat is read, and exporting before the read finishes saves only what has been read so far.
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
