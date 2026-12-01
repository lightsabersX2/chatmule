# AGENTS.md

Instructions for every coding agent working on Chatmule. `README.md` describes the product, and `docs/technical-notes.md` describes how each chat site is read.

## Design Context

### Users

Chatmule is for everyone who chats with an AI and wants to keep a chat, not only technical people. Assume that the reader does not know what Markdown, JSON or a vault is. Name each format by what the file does for them, and put the technical word second.

The reader has a chat open in one tab and wants it saved in a few seconds. The job is: open the chat, click the mule, pick a format, get a file. Every screen should make that path obvious and keep the rest out of the way.

The reader should feel that the chat is safe, that the tool did what it said, and that nothing left the browser.

### Brand Personality

Chatmule is **trusty, cheerful and plain**.

- **Trusty.** The mule is a hard-working courier that always delivers. The UI never overpromises, and it says plainly when an export can be incomplete.
- **Cheerful.** The wink lives in the art (the mule in flying goggles, the desert, "Express chat delivery"), not in jokes inside buttons, errors or settings.
- **Plain.** Words in the tool are short, everyday and literal. Copy follows the `adam-english-writing` skill: full sentences with a named subject, British spelling, no hype.

Chatmule is a tool from Circuit Garden (`// circuitgarden.dev`), and the popup and settings page each carry one link there.

### Aesthetic Direction

The look is a vintage desert postcard printed in riso style: warm paper, rust, teal-green and mustard, with hand-drawn mule illustrations in `site/img/` and `icons/`. These drawings belong to Circuit Garden and are not under the MIT licence.

Tokens already in use (`site/site.css`, `popup/popup.css`, `options/options.css`):

| Role | Light | Dark (popup and settings) |
|---|---|---|
| Background, paper | `#f4e6c8` | `#46635b` |
| Text, ink | `#2a2622` | `#f4e6c8` |
| Muted text | `#5a4a3c` | `#e4d8bd` |
| Primary action, rust | `#a13a25` (hover `#84301f`) | mustard `#e2a83e` (hover `#eebb5c`) |
| Accent and focus, teal-green | `#46635b` | mustard light `#f7dc9c` |

Type: Iowan Old Style (serif) for headings, Avenir Next for body text, and Avenir Next Condensed in capitals for small labels. The popup and settings page follow the system light or dark mode. The website is light only.

Chatmule must never look like:

- **Generic AI SaaS:** purple or blue gradients, glassmorphism, sparkle icons, blue-on-white startup cards. The old blue proposal in `design/proposal.html` is the rejected direction.
- **A dark developer tool:** terminal black, neon, monospace everywhere.
- **Corporate flat design:** clean but without character, stock illustrations.
- **Western kitsch:** so much theme that the tool becomes hard to read. The theme stays in the art and the headlines, and the controls stay clean.

### Accessibility

Chatmule holds to WCAG 2.2 AA. Text needs a contrast of at least 4.5:1, or 3:1 for large text and for control edges and icons. Compute the ratio for every colour pair, including mustard and rust on paper, before you ship a change. Every control works with the keyboard and shows a visible focus ring. Motion respects `prefers-reduced-motion`, as the current CSS already does. Never let colour alone carry meaning.

### Design Principles

1. **One obvious path.** Open, click, pick. The format buttons are the main thing in the popup, and everything else comes second.
2. **Character in the art, clarity in the controls.** The mule and the postcard look carry the charm, while buttons, labels and messages stay plain and literal.
3. **Show, don't promise.** Show that the export worked (a count of messages found, the file name, a progress bar for a long chat) instead of reassuring words.
4. **Privacy you can see.** Never add anything that looks like an account, a sign-in, a cloud or tracking, and keep the "no network requests" promise visible where it matters.
5. **Warm paper, not white screens.** Use the paper, rust, green and mustard palette on every surface, in both light and dark mode, and add a new colour only with a contrast check and a reason. The one list of colours is `docs/colours.md`; films and ads take their colours from it too.
