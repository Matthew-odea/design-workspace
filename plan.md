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
2. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the whole page as a snapshot that both Figma apps take, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - Paste MUI components as a company's own design system instances without tagging the app (suggested). Tagging works (13 Nov 2026, `tools/capture/QA.md`, "Design-system components"): an element with `data-figma-asset-key` and `data-figma-variant-props` pastes as that library component, with its variants and text. The library mirrors MUI (`<Button>` with Variant, Size, Color and Label), so the extension could map `muiName`'s "Button / outlined / sizeSmall" to the library's keys itself, from a table made once with the Figma MCP's `search_design_system`.
   - Publish. Ready (13 Nov 2026): the icon, `node extension/pack.mjs` for the zip, the listing with a reason for each permission (`extension/store/listing.md`) and a privacy policy (`extension/store/privacy.md`). Left for Matt: a Chrome Web Store developer account (one-off fee), a public address for the privacy policy and its contact email, two 1280x800 screenshots, then upload. The same zip process makes the Firefox package (`out/capture-to-figma-<version>-firefox.zip`), for a free Firefox Add-ons account. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.
