# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Next steps

All suggested, not decided.

1. **Finish the extension** (suggested). A first version is built (`tools/capture/extension/`, 11 Nov 2026, Matt asked for steps 1-4 of the extension plan): one click copies the whole page as a snapshot that both Figma apps take, and you paste it yourself. The page-side code moved into `page.mjs`, which `capture.mjs` and the extension share, and `check-native.mjs` checks both (`tools/capture/QA.md`, "The Chrome extension"). Left, all suggested:
   - Library instances are waiting on Figma (14 Nov 2026). Built (Matt asked for it): MUI, Ant Design, Bootstrap, Mantine, shadcn/ui and Chakra components are recognised, and the extension finds the library that has them in the reader's signed-in Figma, falling back to one linked in the options. But Figma's own switch for turning a paste's tags into instances (`h2d_link_components`) was on for Matt's account on 13 Nov and off on 14 Nov, so nothing swaps; the extension now checks it and pastes plain, named layers while it's off (`tools/capture/QA.md`, "Figma switched component linking off"). A test on 14 Nov showed another way that needs no switch: a copy in Figma's own format with real instances pasted as linked library instances, label included, in Figma in the browser (not the desktop app) (`tools/capture/QA.md`, "Instances without the switch"). A copy carrying both formats pastes nothing in the desktop app, so one copy can't serve both apps. Built anyway (14 Nov, Matt asked): our own layers with real instances, 98 on MUI's button page in the browser, and an optional Mac helper to take Chrome's label off for the desktop app. On the morning of 14 Nov the desktop app took none of our own layers, with or without the label, and the helper was switched off; from about midday it took all of them again, unchanged, and the cause wasn't found (`tools/capture/QA.md`, "Figma's desktop app takes our own layers again"). So the helper is on: through the extension, MUI's button page pasted into the desktop app with 98 library instances. The helper is needed: the desktop app still drops a copy labelled with another site's address, and pastes the same copy without the label (14 Nov, afternoon). Left: watch for the morning's failure coming back.
   - Pasting saved captures into the desktop app works again (14 Nov, midday): `copy.mjs --paste out/oral-student/invite-checking.html` pasted its frame. `copy.mjs --paste --each` now pastes several files one after another under one approval (Matt asked, 14 Nov). A small paste lands inside the frame under the middle of the view, so look for pasted frames at any depth (`tools/figma-playbook.md`).
   - Publish. Ready (13 Nov 2026): the icon, `node extension/pack.mjs` for the zip, the listing with a reason for each permission (`extension/store/listing.md`) and a privacy policy (`extension/store/privacy.md`). Left for Matt: a Chrome Web Store developer account (one-off fee), a public address for the privacy policy and its contact email, two 1280x800 screenshots, then upload. The same zip process makes the Firefox package (`out/capture-to-figma-<version>-firefox.zip`), for a free Firefox Add-ons account. `@figit/dom-to-figma`, `@figit/fig-kiwi` and fontkit are MIT.

## Product ideas

Matt's ideas (14 Nov 2026), not decided or ordered.

- **Capture that uses your team's components.** Capture a live page, but turn each element into an instance of the team's own Figma components, using the team's variables. Reddit threads say this is the gap in today's tools. Teams with a design system would pay; casual users keep using the free tools. Builds on the library-instances work in step 1.
- **Drift report.** Regularly compare the live product with the Figma library, and list where they disagree: hard-coded colours, components that no longer match, screens using the wrong button. It was the top complaint in the Config India thread. It sells to whoever owns the design system, and doesn't depend on Figma growing or shrinking.
- **A Figma file that mirrors production.** Every night, capture each screen of the real app in every state (empty, error, logged in) and at each screen width, into one Figma file, so designers always start from what actually shipped. Today's capture tools take only what's on screen at that moment; reaching every state is the hard part, which also makes it hard to copy. `capture.mjs`'s screen sets and `weekly.mjs` already do this for the oral apps, from fixtures.
