# Approved voice takes

Takes Adam has picked by ear. The audio is his cloned voice, so the files stay out of this public repo (`voice/approved/` is git-ignored); this note says which they are and how to rebuild them.

## The address: "Visit circuitgarden.dev/tools to learn more." (Adam, 2026-12-01)

| Use with | File in `voice/approved/` | How it was made |
|---|---|---|
| FAST speech and every call to action at 1.0 | `address-fast-devvy-cut-seed19.wav` | Ming, E1, seed 19, written "dot devvy slash tools"; the final "y" cut out by `sharing/voice/cut_y.py` (90 ms, 1.335 to 1.425 s). Adam: "has more energy, matches fast speech". |
| BRISK or MEDIUM speech | `address-brisk-devv-seed23.wav` | Ming, E1, seed 23, written "dot devv slash tools", uncut. Adam: "equally good, matches the medium paced speech". |

Both replace film 1's take (`chatmule-11-seed47`), whose "dev" Adam heard as odd. Rebuild: `sharing/voice/adam_lines.py`, film `cta2`, lines 2 and 1 (run from Voicelab as in `sharing/SCRIPT.md`).
