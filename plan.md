# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **Oral assessment that scales across a university faculty:** many courses and 1,000+ student offerings, not one course of about 400 (Matt, 3 Oct 2026). The gaps checked against the code that day include no course or staff model, no university single sign-on, a roster re-uploaded for every assessment, no per-student extra time and no grade export.
- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Steps

**Decided (Matt, 1 Nov 2026):** recapture the oral screens, then do one redesign of both apps, done really well: the university's brand mixed with Clay, plus touches of other top-tier SaaS. Everything on a page must justify itself from the user's point of view. A separate UX judge scores each iteration against Nielsen's 10 heuristics; iterate until it's better and prettier, then build it in the app repo.

**Redesign spec written (2 Nov 2026, overnight, under Matt's go-ahead for major changes):** `research/2026-11-01-redesign-spec.md` is the brief every builder follows: IA, every screen and state, copy, tokens, components, three exploration briefs and the four-share builder split. Its section 4.5 lists the API changes some screens need first.

**Design system built in Figma (2 Nov 2026, overnight):** RA-Work's Design system page has the spec's tokens as variables (Color in Light and Dark), text and effect styles, and every §7 component with its variants and states. The Redesign page is empty, ready for the four builder shares, and `research/redesign/builder-brief.md` gives them the ids, helper code and frame names.

**Explorations built (2 Nov 2026, overnight):** three takes each on the microphone check, the spoken answer and the marking queue, 30 frames in the Redesign page's `Explorations` section. Rationale in `research/redesign/explorations.md`; judge manifest in `research/judging/explorations/manifest.json`.

**Student round-1 fixes done (2 Nov 2026, overnight):** every severity 2–4 judge problem on student frames was fixed in Figma (`research/judging/round-1/fixes-student.md`), and all 194 student frames are exported for round 2 (`research/judging/round-2/manifest-student.json`). Two fixes need new API routes: a student asking for their invite link again, and a new link from an expired one (spec §4.5).

**Instructor round-1 fixes done (2 Nov 2026, overnight):** every severity 2–4 judge problem on instructor frames was fixed in Figma or recorded as not changed with its reason (`research/judging/round-1/fixes-instructor.md`), and all 220 instructor frames are exported for round 2 (`research/judging/round-2/manifest-instructor.json`). Eight more API needs are in spec §4.5, among them changing a student's email, a per-student question lock, cancelling generation and keeping progress on roster re-upload.

**Student round-2 fixes done (2 Nov 2026, overnight):** every severity 2–4 judge problem on student frames was fixed in Figma (`research/judging/round-2/fixes-student.md`), including a two-row phone header with "Need more time?", and all 194 student frames are exported for round 3 (`research/judging/round-3/manifest-student.json`).

**Instructor round-2 fixes done (2 Nov 2026, overnight):** every severity 2–4 judge problem on instructor frames was fixed in Figma or recorded with its reason (`research/judging/round-2/fixes-instructor.md`), and the instructor frames are exported for round 3 (`research/judging/round-3/manifest-instructor.json`). Two more API needs are in spec §4.5: changing an assessment's due date, and telling instructors who the admins are.

**Judge noise measured (2 Nov 2026, overnight):** a judge run's overall harshness drifts between runs, which explains the round 2 to 3 walkthrough drop (9.76 to 9.32): unchanged frames fell just as far (`research/judging/noise/results.md`). From round 4, rounds re-judge only changed frames plus 40 unchanged ones that measure drift (`tools/judging/changed.py`). `tools/judging/stop.py` checks each lens's drift-corrected change against its noise threshold. The stop rule in `research/judging/README.md` is suggested and still needs Matt's sign-off.

The steps below are suggested, not decided.

0. **Judge the explorations** with the four lenses and hand each winner to its owning share (suggested).

1. **Write proposals for the CSE-scale gaps**, starting with whichever the student teams will build first, sized to the decision as `CLAUDE.md` says.
2. **Fix what's left after the converter fixes** (re-check of all 171 frames, 18 Oct, `tools/capture/QA.md`; the seven repeat faults it listed are fixed). Commit `9c18fad` (19 Oct) fixed the faults below in code, and `check-native.mjs` passes on spinners, half circles, focus rings, the webcam under a dialog and symbols (2 Nov), but no frame has been re-pasted and diffed since, so they stay open until the next oral recapture:
   - A space next to a symbol run moves or drops ("⏱ 180m" lands as "⏱180 m", "Instructor ✓" as "Instructor✓"), and on `oral-instructor / 6-invite-resent` the row with "Invite sent ✓" wraps in the captured payload, so Copy Link drops a line. Likely the new symbol-run span.
   - CSS border spinners (one coloured side) draw as full circles (4 frames). Example: `oral-student / 1-invite-checking`.
   - The webcam picture paints above a dialog's dim backdrop (`oral-student / 4-submit-confirm-locked`, `4-submit-unanswered`).
   - A focused student textarea's ring is 4px where the page's is 2px (`oral-student / 3-timeout-sent`, `3-timeout-offline`).
   - Two 180° arcs draw as a rounded square (`oral-student / 9-camera-revoked`, `9-camera-regrant`).
3. **Plan the extension.** What runs where (checked in `capture.mjs`, 2 Nov): the converter, `prepare()` and the post-processing of the layers already run inside the page through `page.evaluate`, and fontkit is already bundled for the browser. The Node-only parts are Playwright (navigation, growing the window, screenshots, the network listeners, `bakeMasks`'s element screenshots), reading font files from network responses, the Keychain logins, the esbuild bundle and the clipboard and paste in `copy.mjs`. `@figit/dom-to-figma` and `@figit/fig-kiwi` are MIT. Suggested, not decided:
   - Move the page-side code into its own module that both `capture.mjs` and the extension load, so a fix lands once.
   - A first version that captures the visible window of the current tab, copies it, and leaves pasting to the user. Growing the window needs `chrome.debugger`, which shows Chrome's "debugging this browser" bar and gets a harder Web Store review, so it comes later.
   - Unchecked: whether Figma accepts a paste written from an extension's copy event, and how Firefox, which has no `chrome.debugger`, would grow the window.
