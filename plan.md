# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **Oral assessment that scales across a university faculty:** many courses and 1,000+ student offerings, not one course of about 400 (Matt, 3 Oct 2026). The gaps checked against the code that day include no course or staff model, no university single sign-on, a roster re-uploaded for every assessment, no per-student extra time and no grade export.
- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Done

- **Recapture of the old apps, judge panel, redesign (1–2 Nov 2026).** Matt decided on 1 Nov: recapture the oral screens, then one redesign of both apps, the university's brand mixed with Clay, judged by a separate panel against Nielsen's heuristics until it is better and prettier, then built in the app repo. All of it is done: the spec (`research/2026-11-01-redesign-spec.md`), the Design system and Redesign pages in RA-Work, three exploration takes (`research/redesign/explorations.md`), and three judge rounds with their fixes (`research/judging/round-1` to `round-3`). The panel's rubrics, calibration and noise measurements are in `research/judging/`; its stop rule is still only suggested (`research/judging/README.md`).
- **Build (2 Nov 2026).** Both apps on AI-Tutor-Agent `main` are rebuilt on the redesign: student app PR #40, instructor app PR #41, the shared design system and visual and accessibility CI PR #38. The built apps were judged against the round-3 frames (`research/judging/build-student.md`, `build-instructor.md`). PR #57 made `e2e/visual/states.json` the one list of screen states for the Figma frames, fixtures and tests, and PR #59 added the marking API the Marking screens need. PR #58 (assessment lifecycle) is still open.
- **Recapture of the rebuilt apps (2 Nov 2026).** The `oral-instructor` and `oral-student` sets now take their screens from `states.json` and their data from the app's own screenshot tests (`tools/capture/QA.md`). Pasted on 10 Nov 2026 (185 instructor and 94 student frames, placed by `layout.mjs`); 66 frames came out wrong. The converter faults behind them were fixed on 11 Nov (commit `1a624ed`, `QA.md` "What changed (11 Nov 2026)"), both sets were captured and pasted again, and every frame was diffed: all 279 under 2 (median 0.7), none with a 200px band over 12.

## Next steps

All suggested, not decided.

1. **Retire the old apps' frames** (the `43:` frames still on the Instructor and Student pages, 96 and 74), now that the rebuilt apps are pasted beside them (suggested).
2. **Judge the explorations** with the four lenses and hand each winner to its owning share (suggested).
3. **Write proposals for the CSE-scale gaps** that are still open, sized to the decision as `CLAUDE.md` says, and build them as PRs on AI-Tutor-Agent (suggested).
4. **Fix the small differences left after the 11 Nov paste** (suggested). Seen side by side with the page, too small to move the diff:
   - Two-digit row numbers in the Add students sheet's table get a gap ("1 0").
   - The bullets in that sheet's "2 rows need fixing" list sit against the text, and the sheet's focused close button has no ring.
   - A long code block's right-edge fade comes out as vertical bands (`Student questions / long code block`).
   - The older faults listed on 18–19 Oct (symbol spacing, border spinners, the webcam under a dialog, a focused textarea's ring, 180° arcs) weren't re-checked one by one; the screens they named are gone, and no frame of the rebuilt apps shows them in the diff.
   - The public regression sites (`mui-dashboard`, `google-icons`, `tailwind`, `wikipedia`) weren't re-run after the 11 Nov fixes; the change to how a plain box holding positioned boxes is ordered could move layers there.
5. **Plan the extension.** What runs where (checked in `capture.mjs`, 2 Nov): the converter, `prepare()` and the post-processing of the layers already run inside the page through `page.evaluate`, and fontkit is already bundled for the browser. The Node-only parts are Playwright (navigation, growing the window, screenshots, the network listeners, `bakeMasks`'s element screenshots), reading font files from network responses, the Keychain logins, the esbuild bundle and the clipboard and paste in `copy.mjs`. `@figit/dom-to-figma` and `@figit/fig-kiwi` are MIT. Suggested, not decided:
   - Move the page-side code into its own module that both `capture.mjs` and the extension load, so a fix lands once.
   - A first version that captures the visible window of the current tab, copies it, and leaves pasting to the user. Growing the window needs `chrome.debugger`, which shows Chrome's "debugging this browser" bar and gets a harder Web Store review, so it comes later.
   - Unchecked: whether Figma accepts a paste written from an extension's copy event, and how Firefox, which has no `chrome.debugger`, would grow the window.
