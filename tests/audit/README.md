# Release acceptance

The pull-request workflow runs normal Chrome and unit tests, then checks the exact
release ZIP, generated bookmarklet equivalence and reproducibility. The desktop
release gate below is a separate required check for an extension release. Hosted
CI does not stand in for native toolbar interaction.

Run `npm run test:acceptance` on macOS with Chrome, Brave, Node 22 or later,
Xcode command-line tools, Accessibility permission and a secondary display. Set
`CHATMULE_TEST_WINDOW` to coordinates on the secondary display when needed.
Optionally set `CHATMULE_ACCEPTANCE_SHOTS` to a directory for the two native PNGs
and the synthetic PDF. The gate runs the full headless E2E suite and the native
toolbar test with the release ZIP, original production permissions and a new
browser profile. The native test checks the wordmark, both color schemes, PDF
and real CommonMark rendering for Markdown and Obsidian. Its local HTTPS fixture
records asset requests. It uses macOS's system cmark-gfm for the test only.

Record the candidate SHA, ZIP SHA-256, native gate result and any unverified
platforms. The installed Obsidian clipboard and URI handoff requires a separate
disposable vault and browser profile. For the optional native handoff in the same harness, set
`CHATMULE_OBSIDIAN_TEST_VAULT` to the verified temporary vault path and
`CHATMULE_OBSIDIAN_TEST_PID` to its isolated Obsidian process. Prepare disposable
clipboard contents first. The harness requires that this is the only Obsidian
process. Record actual note creation or leave that check open. Keep Android bookmarklet testing separate from Chrome acceptance.
No command here publishes the package or changes remote settings.
