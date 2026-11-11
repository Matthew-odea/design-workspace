# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **Oral assessment that scales across a university faculty:** many courses and 1,000+ student offerings, not one course of about 400 (Matt, 3 Oct 2026). The gaps checked against the code that day include no course or staff model, no university single sign-on, a roster re-uploaded for every assessment, no per-student extra time and no grade export.
- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Done

- **Recapture of the old apps, judge panel, redesign (1–2 Nov 2026).** Matt decided on 1 Nov: recapture the oral screens, then one redesign of both apps, the university's brand mixed with Clay, judged by a separate panel against Nielsen's heuristics until it is better and prettier, then built in the app repo. All of it is done: the spec (`research/2026-11-01-redesign-spec.md`), the Design system and Redesign pages in RA-Work, three exploration takes (`research/redesign/explorations.md`), and three judge rounds with their fixes (`research/judging/round-1` to `round-3`). The panel's rubrics, calibration and noise measurements are in `research/judging/`; its stop rule is still only suggested (`research/judging/README.md`).
- **Build (2 Nov 2026).** Both apps on AI-Tutor-Agent `main` are rebuilt on the redesign: student app PR #40, instructor app PR #41, the shared design system and visual and accessibility CI PR #38. The built apps were judged against the round-3 frames (`research/judging/build-student.md`, `build-instructor.md`). PR #57 made `e2e/visual/states.json` the one list of screen states for the Figma frames, fixtures and tests, and PR #59 added the marking API the Marking screens need. PR #58 (assessment lifecycle) is still open.
- **Recapture of the rebuilt apps (2 Nov 2026).** The `oral-instructor` and `oral-student` sets now take their screens from `states.json` and their data from the app's own screenshot tests (`tools/capture/QA.md`). Pasted on 10 Nov 2026 (185 instructor and 94 student frames, placed by `layout.mjs`); 66 frames came out wrong. The converter faults behind them were fixed on 11 Nov (commit `1a624ed`, `QA.md` "What changed (11 Nov 2026)"), both sets were captured and pasted again, and every frame was diffed: all 279 under 2 (median 0.7), none with a 200px band over 12. The old apps' frames were then moved to their own page, Old apps (before redesign), the same day.

## Next steps

All suggested, not decided.

1. **Judge the explorations** with the four lenses and hand each winner to its owning share (suggested).
2. **Write proposals for the CSE-scale gaps** that are still open, sized to the decision as `CLAUDE.md` says, and build them as PRs on AI-Tutor-Agent (suggested).
3. **Fix the small differences left after the 11 Nov paste** (suggested). Seen side by side with the page, too small to move the diff:
   - Two-digit row numbers in the Add students sheet's table get a gap ("1 0").
   - The bullets in that sheet's "2 rows need fixing" list sit against the text, and the sheet's focused close button has no ring.
   - A long code block's right-edge fade comes out as vertical bands (`Student questions / long code block`).
   - The older faults listed on 18–19 Oct (symbol spacing, border spinners, the webcam under a dialog, a focused textarea's ring, 180° arcs) weren't re-checked one by one; the screens they named are gone, and no frame of the rebuilt apps shows them in the diff.
   - The public regression sites (`mui-dashboard`, `google-icons`, `tailwind`, `wikipedia`) weren't re-run after the 11 Nov fixes; the change to how a plain box holding positioned boxes is ordered could move layers there.
4. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the top of the tab, one window high, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - Make the paste land. Figma's desktop app drops what the extension copies, because Chrome tags every copy with its source page and Figma ignores a paste carrying that tag; the same bytes without it paste fine (`tools/capture/QA.md`, "The Chrome extension"). Next: try Cmd+V into Figma in Chrome, where the page never sees the tag. If only the browser works, say so in the extension's message; for the desktop app, a small Figma plugin that reads the capture could replace the clipboard.
   - Grow the window to the whole page with `chrome.debugger`, which shows Chrome's "debugging this browser" bar and gets a harder Web Store review.
   - Publish: a Chrome Web Store developer account (one-off fee), a privacy policy (it reads the page), an icon and the store listing. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.
   - Firefox: a background script instead of a service worker, and no `chrome.debugger` for growing the window.
