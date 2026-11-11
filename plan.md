# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Next steps

All suggested, not decided.

1. **Fix the small differences left after the 11 Nov paste** (suggested). Seen side by side with the page, too small to move the diff:
   - Two-digit row numbers in the Add students sheet's table get a gap ("1 0").
   - The bullets in that sheet's "2 rows need fixing" list sit against the text, and the sheet's focused close button has no ring.
   - A long code block's right-edge fade comes out as vertical bands (`Student questions / long code block`).
   - The older faults listed on 18–19 Oct (symbol spacing, border spinners, the webcam under a dialog, a focused textarea's ring, 180° arcs) weren't re-checked one by one; the screens they named are gone, and no frame of the rebuilt apps shows them in the diff.
   - The public regression sites (`mui-dashboard`, `google-icons`, `tailwind`, `wikipedia`) weren't re-run after the 11 Nov fixes; the change to how a plain box holding positioned boxes is ordered could move layers there.
2. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the top of the tab, one window high, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - The desktop app without the helper: Figma's own Chrome extension pastes a JSON snapshot of the page (`(figh2d)`) that Figma's editor converts itself, before the part that drops Chrome's copies. Matt asked for a spike on 11 Nov 2026. It would put Figma's converter in place of ours, and the paste route sits behind a Figma feature switch (`h2d_paste`).
   - Ship the helper: today it's `host/install.sh` and a Python script, macOS only, and it needs the extension id fixed by manifest.json's `key`. The Web Store assigns its own id, so the helper's `allowed_origins` must add it, and a public user needs an installer (or, instead, a Figma plugin that takes the capture).
   - Grow the window to the whole page with `chrome.debugger`, which shows Chrome's "debugging this browser" bar and gets a harder Web Store review.
   - Publish: a Chrome Web Store developer account (one-off fee), a privacy policy (it reads the page), an icon and the store listing. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.
   - Firefox: a background script instead of a service worker, and no `chrome.debugger` for growing the window.
