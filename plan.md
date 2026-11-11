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
2. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the top of the tab, one window high, as a page snapshot that both Figma apps take, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - The snapshot's leftovers (`tools/capture/QA.md`, "What it copies"): a paragraph beside a float drawing two lines over each other, and chart colours. Suggested.
   - A snapshot check in `check-native.mjs`: today it checks only the finished layers the extension also builds. Suggested.
   - Try tagging elements as Figma library components (`data-figma-asset-key`, which Figma's capture reads), so captures paste as instances of the design system. Suggested.
   - Grow the window to the whole page with `chrome.debugger`, which shows Chrome's "debugging this browser" bar and gets a harder Web Store review.
   - Publish: a Chrome Web Store developer account (one-off fee), a privacy policy (it reads the page), an icon and the store listing. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.
   - Firefox: a background script instead of a service worker, and no `chrome.debugger` for growing the window.
