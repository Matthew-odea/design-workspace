# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **Oral assessment that scales across a university faculty:** many courses and 1,000+ student offerings, not one course of about 400 (Matt, 3 Oct 2026). The gaps checked against the code that day include no course or staff model, no university single sign-on, a roster re-uploaded for every assessment, no per-student extra time and no grade export.
- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Done

- **Recapture of the old apps, judge panel, redesign (1–2 Nov 2026).** Matt decided on 1 Nov: recapture the oral screens, then one redesign of both apps, the university's brand mixed with Clay, judged by a separate panel against Nielsen's heuristics until it is better and prettier, then built in the app repo. All of it is done: the spec (`research/2026-11-01-redesign-spec.md`), the Design system and Redesign pages in RA-Work, three exploration takes (`research/redesign/explorations.md`), and three judge rounds with their fixes (`research/judging/round-1` to `round-3`). The panel's rubrics, calibration and noise measurements are in `research/judging/`; its stop rule is still only suggested (`research/judging/README.md`).
- **Build (2 Nov 2026).** Both apps on AI-Tutor-Agent `main` are rebuilt on the redesign: student app PR #40, instructor app PR #41, the shared design system and visual and accessibility CI PR #38. The built apps were judged against the round-3 frames (`research/judging/build-student.md`, `build-instructor.md`). PR #57 made `e2e/visual/states.json` the one list of screen states for the Figma frames, fixtures and tests, and PR #59 added the marking API the Marking screens need. PR #58 (assessment lifecycle) is still open.
- **Recapture of the rebuilt apps (2 Nov 2026).** The `oral-instructor` and `oral-student` sets now take their screens from `states.json` and their data from the app's own screenshot tests (`tools/capture/QA.md`). Not pasted into Figma yet.

## Next steps

All suggested, not decided.

1. **Paste the rebuilt apps' captures** onto the Instructor and Student pages (`npm run refresh -- oral-instructor oral-student`, then `node layout.mjs oral-instructor oral-student`, since every label is new), retire the frames of the old apps, and diff every frame as `tools/figma-playbook.md` says (suggested). That paste is also the re-check the converter faults in step 4 are waiting for.
2. **Judge the explorations** with the four lenses and hand each winner to its owning share (suggested).
3. **Write proposals for the CSE-scale gaps** that are still open, sized to the decision as `CLAUDE.md` says, and build them as PRs on AI-Tutor-Agent (suggested).
4. **Fix what's left after the converter fixes** (re-check of all 171 frames, 18 Oct, `tools/capture/QA.md`; the seven repeat faults it listed are fixed). Commit `9c18fad` (19 Oct) fixed the faults below in code, and `check-native.mjs` passes on spinners, half circles, focus rings, the webcam under a dialog and symbols (2 Nov), but no frame has been re-pasted and diffed since, so they stay open until the next paste of the oral sets (suggested). The screens named are from the sets before the rebuild:
   - A space next to a symbol run moves or drops ("⏱ 180m" lands as "⏱180 m", "Instructor ✓" as "Instructor✓"), and on `oral-instructor / 6-invite-resent` the row with "Invite sent ✓" wraps in the captured payload, so Copy Link drops a line. Likely the new symbol-run span.
   - CSS border spinners (one coloured side) draw as full circles (4 frames). Example: `oral-student / 1-invite-checking`.
   - The webcam picture paints above a dialog's dim backdrop (`oral-student / 4-submit-confirm-locked`, `4-submit-unanswered`).
   - A focused student textarea's ring is 4px where the page's is 2px (`oral-student / 3-timeout-sent`, `3-timeout-offline`).
   - Two 180° arcs draw as a rounded square (`oral-student / 9-camera-revoked`, `9-camera-regrant`).
5. **Plan the extension.** What runs where (checked in `capture.mjs`, 2 Nov): the converter, `prepare()` and the post-processing of the layers already run inside the page through `page.evaluate`, and fontkit is already bundled for the browser. The Node-only parts are Playwright (navigation, growing the window, screenshots, the network listeners, `bakeMasks`'s element screenshots), reading font files from network responses, the Keychain logins, the esbuild bundle and the clipboard and paste in `copy.mjs`. `@figit/dom-to-figma` and `@figit/fig-kiwi` are MIT. Suggested, not decided:
   - Move the page-side code into its own module that both `capture.mjs` and the extension load, so a fix lands once.
   - A first version that captures the visible window of the current tab, copies it, and leaves pasting to the user. Growing the window needs `chrome.debugger`, which shows Chrome's "debugging this browser" bar and gets a harder Web Store review, so it comes later.
   - Unchecked: whether Figma accepts a paste written from an extension's copy event, and how Firefox, which has no `chrome.debugger`, would grow the window.
