# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Next steps

All suggested, not decided.

1. **Refresh the oral sets in Figma** (suggested). The 13 Nov converter fixes (`tools/capture/QA.md`, "What changed (13 Nov 2026)") reach the real frames only once they're captured and pasted again: `npm run refresh -- oral-instructor oral-student` from `tools/capture`, with the apps served.
2. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the whole page as a snapshot that both Figma apps take, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - Check library instances in Figma end to end (suggested). Built 14 Nov 2026 (Matt asked for it): MUI, Ant Design, Bootstrap, Mantine, shadcn/ui and Chakra components are recognised, and the extension finds the library that has them in the reader's signed-in Figma, falling back to one linked in the options. On mui.com it found a company's own design system with no link or token and tagged 98 components; a hand-tagged button pasted as a real instance. Left: paste that capture and look at the instances, once the Figma connection works again, and delete the old 445-swap test frame "Buttons - Material UI" on RA-Work's Instructor page.
   - Publish. Ready (13 Nov 2026): the icon, `node extension/pack.mjs` for the zip, the listing with a reason for each permission (`extension/store/listing.md`) and a privacy policy (`extension/store/privacy.md`). Left for Matt: a Chrome Web Store developer account (one-off fee), a public address for the privacy policy and its contact email, two 1280x800 screenshots, then upload. The same zip process makes the Firefox package (`out/capture-to-figma-<version>-firefox.zip`), for a free Firefox Add-ons account. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.
