# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Next steps

All suggested, not decided.

1. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the whole page as a snapshot that both Figma apps take, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - Library instances are waiting on Figma (14 Nov 2026). Built (Matt asked for it): MUI, Ant Design, Bootstrap, Mantine, shadcn/ui and Chakra components are recognised, and the extension finds the library that has them in the reader's signed-in Figma, falling back to one linked in the options. But Figma's own switch for turning a paste's tags into instances (`h2d_link_components`) was on for Matt's account on 13 Nov and off on 14 Nov, so nothing swaps; the extension now checks it and pastes plain, named layers while it's off (`tools/capture/QA.md`, "Figma switched component linking off"). Left: decide whether the extension makes instances some other way, or waits for Figma.
   - Publish. Ready (13 Nov 2026): the icon, `node extension/pack.mjs` for the zip, the listing with a reason for each permission (`extension/store/listing.md`) and a privacy policy (`extension/store/privacy.md`). Left for Matt: a Chrome Web Store developer account (one-off fee), a public address for the privacy policy and its contact email, two 1280x800 screenshots, then upload. The same zip process makes the Firefox package (`out/capture-to-figma-<version>-firefox.zip`), for a free Firefox Add-ons account. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.
