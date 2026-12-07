# Chatmule film 2: picture prompts for ChatGPT

All pictures are made in one ChatGPT chat, in order, so the model keeps the style it has just drawn. The style is held two ways at once: two reference images in the first message, and the style written out by name in every prompt.

## Reference images (attach both to the first message)

1. `~/Downloads/Assets/Post Mule Overlooking the Desert.png`: the scene style, light and grain.
2. `~/Downloads/Assets/assets_chatmule.png`: the mule's look from every side (red postal cap, envelope saddlebags, bedroll, deadpan eyes).

## First message

> I am making a short vertical film with this mule. Picture 1 shows the style: a vintage western travel poster, screen-printed, with risograph grain, flat colour fields, clean dark outlines and soft painted light. Picture 2 shows the mule: keep his red postal cap with the envelope badge, the envelope saddlebags, the rolled bedroll and his tired, deadpan eyes in every picture. Palette: warm paper cream, deep teal-navy, rust red, mustard yellow and a teal sky. I will ask for seven pictures, one at a time. Every picture is portrait 2:3, a full painted scene to the edges, with the top third calm (sky, wall or empty space) because text goes there. No words, letters, numbers or logos anywhere in the picture.

## The seven prompts

**A. Post office counter.** Inside a small frontier post office. The mule stands at the wooden counter with one single sheet of paper in front of him, looking at it. Pigeonhole shelves behind, warm afternoon light through a window. Same style and mule as before.

**B. Notice board.** A town square on a dusty main street. One sheet of paper is nailed alone to a big wooden notice board. Nobody around yet. Same style as before; the mule is not in this one.

**C. Everyone reads it.** The same notice board and street as the last picture. Now a crowd of townsfolk in western clothes, seen from behind and the side, lean in to read the sheet. A few copies of the sheet blow down the street in the wind. Faces small and simple, no real people. Same style as before.

**D. Empty drawer.** A dusty office with a tall wooden filing cabinet. The top drawer is pulled open and is completely empty. A shaft of light, floating dust. Same style as before; no mule.

**E. Stagecoach stop.** The mule stands by a wooden sign post at a stagecoach stop on an empty desert road, waiting, looking down the road. Heat haze, distant mesas. Same style and mule as before.

**F. The crate.** The same road. A stagecoach rides away in the distance, and it has left a huge wooden crate on the road, three times taller than the mule, its lid burst open and hundreds of loose papers spilling over the ground. The mule stands in front of it, staring at it, deadpan. Same style and mule as before.

**G. Delivered.** A ranch fence at golden hour. The mule holds one sealed envelope in his mouth and hands it over the fence. Only a hand and sleeve reach out to take it, no face. Same style and mule as before.

## Ordered 2026-12-01

All seven were made in one ChatGPT chat ("Mule Post Office Scene", Adam's account) with both references attached to the first message, which also held prompt A. The files are `art/chatmule-film2-A-post-office.png` to `art/chatmule-film2-G-delivered.png`, 1024 x 1536 each, with `art/contact-sheet.jpg` beside them. The art folder is git-ignored. Each prompt also repeated "no words or letters"; none of the seven shows text.

Small departures from the prompts: in E the mule looks at the viewer, not down the road, and in F the crate is about two and a half times his height.

## Edits, 2026-12-01

In the same chat, four edits gave the papers a meaning without words: B and C got a rust chain-link symbol on the sheet and on the blowing copies, A got two speech bubbles on the counter sheet, and F got a small speech bubble on every loose paper. Files: `art/chatmule-film2-B-notice-board-link.png`, `-C-crowd-link.png`, `-A-post-office-chat.png`, `-F-crate-chats.png`. B, C and F kept their composition; A came back as a new, closer picture. The first request for A got no answer and was sent again.

## Draft 3 pictures, 2026-12-01

In the same chat, two new pictures. Files `art/chatmule-film2-H-paper-plane.png` and `art/chatmule-film2-I-sledgehammer.png`, 1024 x 1536.

**H. Paper plane.** A frontier main street seen from below. On the flat roof of a tall two-storey saloon a townsman throws a folded paper plane with a rust chain-link symbol on its wing; a woman in a long dress and bonnet waits in the street below with her arms raised. Calm plain street between 62 and 72 % of the height. ChatGPT added the mule watching from the left, which fits.

**I. Sledgehammer.** Behind the post office the mule stands on his hind legs and swings a giant sledgehammer over his head at one tiny walnut on a tree stump. Face deadpan; the walnut and the face kept out of the caption band.

The sign logo is not a ChatGPT edit: `art/logo-stamp.png` is the stamp-style logo cut from the asset sheet (`art/refs/mule-sheet.png`), laid on the blank sign in picture E.

## Draft 5 pictures, 2026-12-01

- **H2** (`art/chatmule-film2-H2-paper-plane-safe.png`) and **I2** (`art/chatmule-film2-I2-sledgehammer-safe.png`): Adam's own edits of H and I, uploaded and recomposed for 9:16 in ChatGPT with exact percentages ("the woman between 50 and 72 % of the width", "the walnut at about 52 % of the height, nothing between 62 and 72 %"). In H the woman stood at 97 % of the width, which no 9:16 crop can show; in I the hammer and the walnut could not both clear the top bar and the caption line.
- **J-plate** (`art/chatmule-film2-J-plate.png`): picture J without the mule and the sun, asked for in text. The editor's erase brush returned the picture unchanged.
- **K** (`art/chatmule-film2-K-mule-back.png`): the mule seen from behind on a transparent background, trimmed to his outline.
- **L** (`art/chatmule-film2-L-plane.png`): a paper plane with a rust envelope on its wing, transparent, trimmed. The email arrives as this plane.
- `art/sun-J.png` is the sun disc cut from J with a soft round edge; not a ChatGPT picture of its own.

## Checks for each picture before it goes in the film

- The mule matches the sprite sheet: cap, badge, saddlebags, bedroll, eyes.
- No letters or logos anywhere, including on papers, the crate and the sign post.
- The top third is calm enough for a caption plate.
- Every face and story object inside the safe zone of a 9:16 crop: nothing beyond about 12 % from the left or right edge, nothing important above 11 % or below 78 % of the height, nothing that matters between 62 and 72 %. `build/render.mjs --check` proves it once the picture is in the film.
- One light per scene, and the same time of day as the scene next to it (A to F daylight, G golden hour, the closing scenes sunset).

## Draft 6 pictures, 2026-12-02

- **F3** (`art/chatmule-film2-F3-crate-no-mule.png`): F with the mule removed, asked for in text in ChatGPT. ChatGPT also blanked the hanging sign and recomposed the crate slightly larger; kept, because the problem should carry no brand.
- **I3** (`art/chatmule-film2-I3-sledgehammer-hand.png`): I2 with the mule removed and the sledgehammer held by a hand and forearm in a denim sleeve from the top-left corner, so the viewer swings it.

## Draft 7 picture, 2026-12-07

- **J2** (`art/chatmule-film2-J2-night.png`, 1024 x 1536): J at night, for the end card (the sun sinks, J crossfades into it). Prompt, with J attached: "Using the attached painting as the reference, make the SAME painting (same riso western illustration style, same 2:3 portrait format, same winding dirt road, same mesas, same agave plants and rocks, same horizon line and composition) but at night. The sun has fully set: remove the sun disc. Sky deep indigo to violet with a thin glowing orange band along the horizon and a scatter of stars. Mesas, agave plants and rocks in dark silhouette. The winding dirt road is still there and completely EMPTY: no mule, no animal, no person. No text, no logo, no letters." First try accepted.
- **F4** (`art/chatmule-film2-F4-crate-acme.png`, 1024 x 1536): F3 with "ACME GPT" painted on the hanging sign and as a painted label plate on the crate front (the problem comes from a made-up AI service). Made in ChatGPT with F3 attached, three steps. First prompt: "Edit this exact image. Change NOTHING except two things. (1) The empty hanging wooden sign ... now has the words "ACME GPT" painted ... (2) The same words ... stencilled in faded dark-red paint across the upper half of the front face of the big wooden crate ... Everything else must stay identical ... The spelling must be exactly ACME GPT." Follow-up: "keep the ORIGINAL image's exact framing and zoom ... tiny inpainting edit". Third (a suggested chip): "make it look more like a label on the crate"; that one is F4. Composition matches F3 (crate, sign, papers, barrel, stagecoach in the same places).

## H3 plane-boy-man (2026-12-07)
File: `art/chatmule-film2-H3-plane-boy-man.png`, 1024x1536. ChatGPT image edit of `art/chatmule-film2-H2-paper-plane-safe.png` (attached as reference). The woman-catcher cliché is replaced by a young boy throwing and an adult man catching. The mule cameo of H2 is gone.

Prompt: "Create an image: the SAME picture as the attached one, same style, same composition, same positions, same colours, same 2:3 portrait format. Change only this: the thrower becomes a young boy (about 10, flat cap, rolled-up sleeves, friendly, neutral pose), and the catcher becomes an adult man (hat, waistcoat, reaching up with one hand). The paper plane carries a clear rust-red chain-link symbol on its wing, and no envelope. No text, no logos, no mule in front."

H3 was dropped as too cartoon-like. The film uses H4 (`art/chatmule-film2-H4-plane-boy-man.png`), Adam's own ChatGPT picture.
