# Capture tool QA

How close `capture.mjs` comes to each page it was tested on, and what it can't get right. Each frame was pasted into Figma, rendered 1:1 with `get_screenshot`, and compared with the page's `.png`. These are the public test sites (`screens/mui-dashboard.mjs`, `google-icons.mjs`, `tailwind.mjs`, `wikipedia.mjs`); re-run them after changing `capture.mjs`, and add the app's own sets once they've been compared the same way.

## Complex pages sampled (10 Dec 2026)

Ten public pages not tested before, captured the way the extension does it (`tab.mjs`'s steps and `snapshot.mjs`'s snapshot, in a headless Chromium at 1440 wide), pasted into Figma in Chrome, rendered 1:1 and compared with a full-page screenshot by `diff.py`. Mean difference before and after this round's fixes:

| page | before | after | what's left |
| --- | --- | --- | --- |
| GitHub pull request, files changed (facebook/react#38602) | 2.9 | 2.9 | the caret triangles drawn with CSS borders are missing; a diff hunk's blue header row stops short of the table's width |
| Stripe home (stripe.com/gb) | 17.4 | 15.8 | the Söhne font; the developers wave keeps hard edges (its parent's radial mask); the rest is the page turning dark as it scrolls, caught mid-way by the screenshot |
| React docs, useState (react.dev) | 8.8 | 5.2 | Meta's Optimistic fonts, which Figma doesn't have, so the stand-in's widths open gaps before inline code |
| shadcn/ui dashboard | 4.6 | 1.8 | |
| Vercel home | 3.7 | 2.6 | |
| MDN, box-shadow | 10.0 | 7.3 | the live example's result (a frame inside a web component); the code font |
| Guardian UK front | 38.7 | 36.1 | mostly ads and stories that changed between screenshot and capture |
| IKEA product page (BILLY) | 21.8 | 14.3 | the rest is pictures the screenshot caught before they loaded |
| Font Awesome 4 icon list | 6.6 | 6.6 | |
| Wikipedia, a long table | | | not rendered: at 37,867px it's over Figma's 32,768px export limit |
| Wikipedia article (Figma), sampled after the round above | 9.1 | 8.9 | a list inside an infobox cell gets double line spacing, so "Evan Wallace" lands a row down |

Fixed, each with a case in `check-native.mjs`'s page that its snapshot checks:

- **Canvases, videos and frames came out blank or grey.** A WebGL canvas reads back blank, and a canvas drawn from another site's pictures can't be read at all (Stripe's five hero waves and its carousel). A frame is another page, which Figma draws as a grey box: the Guardian's consent dialog covered its whole first screen in grey, and its ads were grey. Each is now screenshot alone, as masked pictures already were, and put in as a picture with its own inline style (Vercel's hero fades in by an inline opacity, so it came out invisible until the style was kept).
- **Stripe's hero covered its header.** Chrome reports a `z-index` on a box it doesn't apply to (neither positioned nor a flex or grid item), and Figma's import obeys it. Figma also misorders a z-indexed box nested in plain boxes when another box sits beside it. The snapshot now leaves out a z-index that doesn't apply, and moves a z-indexed box up to its stacking context, in z order, as Chrome paints it.
- **Absolutely placed boxes inside a line** were grouped into the line's inline boxes, so they moved with it.
- **Gradient text drew as a gradient box** ("500m+" on Stripe). The snapshot's style list now has every property Figma's own capture script sends (read from `capture.js` on 10 Dec 2026), `background-clip` and `-webkit-text-fill-color` among them.
- **Double bullets** (react.dev). A list item whose marker `page.mjs` draws is sent with `list-style-type: none`, so Figma doesn't add its own.
- **react.dev's text font was named ".\x7f".** Its Optimistic Text font file calls itself that, and it was used as the family. A name that isn't one is now ignored and the page's own family stays. Figma doesn't have Optimistic Text either, so those 489 of 1,038 text layers still show Figma's missing-font warning, now under the font's real name.
- **shadcn's chart areas came out solid grey.** The SVG's gradient fills were swapped for their first stop's colour, and Chrome writes colours as `lab()`, which Figma's SVG import reads as black. The snapshot keeps the gradient and writes `lab()`, `lch()` and `color()` as `rgba()`.
- **Vercel's headings broke mid-word** ("Infrastruct / ure"). A `text-wrap: balance` heading is narrowed to its widest line so Figma breaks it in the same places, and Figma's text measures a little wider. It now gets 5% (at least 8px) of room, or 1px if that room moves a line.
- **MDN's menus, search and examples were empty.** They're web components, and neither the snapshot nor `page.mjs` looked inside shadow roots. Both now do, and a slot shows what the page put in it, as Figma's own capture does.
- **Icons drawn through a mask on a `::before` were missing,** and a line icon (`fill="none"`, `stroke="currentColor"`) was filled in, so MDN's chevrons came out as triangles.
- **A `<details>` always clips in Figma**, whatever its overflow, which cut off MDN's sidebar chevrons hung out to its left. One that doesn't clip on the page goes in as a `<div>`.
- **Collapsed spaces at a line's edge were drawn,** underlined in a link (MDN's footer links had a stray underlined space either side).
- **The frame grew past the window** (IKEA's frame was 1816px wide, to fit drawers parked off to the right). The page's root and body are sent clipping, which Figma's import needs both of.
- **Wikipedia's paragraphs beside its infobox ran across it,** with a line's last word joined to the next line's first ("prototypeand"). `page.mjs` puts each line of a run of text in a span when the run shares a line with its neighbours (references), and the snapshot only narrowed and broke a paragraph beside a float when it had bare text. A span with no attributes but a style now counts as text.
- **`[edit]` came out as `["edit]" / "`.** A `::before` or `::after` with alt text (`content: "[" / ""`) was copied as the whole value. Only the text before the alt text is drawn now; MDN's `\200b` markers were hit too.
- **Wrapped text in Wikipedia's infobox overlapped its first line** ("; 10 years ago" drew over "September"). Figma starts what's in an inline box at the box's left edge, so a plain inline box over two lines (no background, border, padding or underline) holding only boxes and spaces goes in as its boxes, each where it was drawn. A plain span left empty (its space collapsed at a line break) is left out, and a space alone in an inline box is kept where it's drawn: Figma started the text after an empty box back at the left too.
- **"Copy part of the page"** (0.3.3): Wikipedia's infobox alone pasted as a 310 x 793 frame, mean 4.5 against a screenshot of the element.

## The Chrome extension (11 Nov 2026)

`extension/` captures the tab you're on with one click and puts the layers on the clipboard, for Cmd+V in Figma. It runs `page.mjs`, the same page-side steps as `capture.mjs`, which moved there out of `capture.mjs` unchanged: `capture.mjs`'s payloads came out byte-identical before and after on `check-native.mjs`'s page, `mui-dashboard / 1-dashboard` and `google-icons / 1-symbols-outlined`.

- **Same layers as `capture.mjs`.** On `check-native.mjs`'s page (served with `connect-src 'self'`) every check passes through both, with the same 89 layers, the same 25 text layers in the same fonts, and the masked picture's pixels equal. On mui.com's dashboard, a GitHub repo page and Google Fonts' icons it copied 762, 669 and 829 layers in 2-3s, with every icon drawn. mui.com's templates page copied 852 layers in 1.5s from a real click (CDP's `Extensions.triggerAction`).
- **What it copies: a page snapshot, so both Figma apps take it (11 Nov 2026).** Chrome tags every copy with the page it came from (`org.chromium.source-url` on the macOS clipboard), from a page, an extension page, the async clipboard API or an incognito context, and nothing in Chrome can leave it off. Figma's desktop app drops our finished layers (`convert()`'s payload) when that tag is on the clipboard: no frame, no error. The same bytes without the tag paste, and Chrome 156, Chromium 153 and Electron 44.10.0 (the desktop app's own) hand Figma's code identical data either way, so the drop is inside Figma's compiled editor. Figma's desktop app does take Figma's own web-capture format from a tagged Chrome copy: a JSON snapshot of the page (`dataType: "h2d"`, `<!--(figh2d)…` in text/html) that Figma's editor turns into layers itself. That's how other extensions reach the desktop app; the free "Copy to Figma" one runs Figma's capture script (mcp.figma.com/mcp/html-to-design/capture.js). So the extension now copies our own snapshot (`snapshot.mjs`), taken after `page.mjs`'s fixes, with each element's MUI name in `owningReactComponent`, which Figma's import names a layer by before anything else. On mui.com's templates page, through the extension: it pasted into both the desktop app and Figma in Chrome, 2,092 layers, 292 with MUI names, diff mean 4.0 with no band over 12. Figma's own capture of the page: 5.3, generic names ("Container" ×455). Our finished layers: 3.6, but Figma in the browser only. Closing the gaps (11 Nov 2026, window-only through the extension, pasted into Figma in Chrome and rendered 1:1; mean difference from the page):
  | page | snapshot, 11 Nov | snapshot, 12 Nov | our finished layers |
  | --- | --- | --- | --- |
  | Google Fonts icons | 2.3 | 2.2 | 2.0 |
  | mui.com dashboard | 4.1 | 3.8 | 3.6 |
  | Tailwind docs | 5.0 | 4.4 | – |
  | Wikipedia article | 5.4 | 3.8 | 2.9 |
  | Tailwind home | 11.1 | 13.6 (a smaller window; the headline) | 162 (no dark background, no headline) |
  Fixes on the way: leave out what's wholly outside the window, and stop boxes at its bottom edge (Wikipedia was 27,829 elements and 43,080px tall); compare styles against a plain `<div>`, as Figma's capture does, and give inline boxes no size (Wikipedia's paragraphs vanished, a `<b>` lost its bold); record Figma's whole style list (`float`, `clear`, background position and size); keep the space between inline pieces and at a text's edge as a no-break space, which Figma doesn't trim (Tailwind's "text-5xl text-white" labels; Figma's own capture loses those spaces); narrow a paragraph beside a float to the width its lines use, since Figma can't flow text round one; a box with no size doesn't count as in the window. 12 Nov: SVG paint under `filter: brightness()` takes the brightness into its colour, since Figma's SVG import ignores filters (MUI's chart areas, 8.2 to 5.3 over the chart); a no-break space alone in a span is kept (`trim()` dropped it: "4.6billion"); a paragraph narrowed beside a float gets 5% room over and a line break wherever the browser broke, so Figma neither wraps a line early onto the next line's text nor pulls a short word up. Left: Figma has only Inter's text cut, not the display cut Inter's variable font uses at large sizes, so Tailwind's 96px headline is about 9% wider (Figma's own capture too); taking it back in letter-spacing overshot and moved a line break, so it's left. Tailwind's home types its class names in a loop, so its demo card differs by moment.
- What's lost against `convert()`: its fixes on the layers themselves (Inter's "Semi Bold" spelling, text opacity, chart brightness and gradients); the Sessions chart's blues came out a little light. The extension still builds the finished layers, for `check-native.mjs`. A picture another site won't share is left out of the snapshot.
- **The whole page (13 Nov 2026).** The extension now takes the whole page, not the window. It passes down the page once so lazy pictures load, then snapshots it at full height; Figma's own capture does the same. A panel that scrolls inside the page needs the viewport grown, as `capture.mjs` grows its window, which only Chrome's debugger can do, so the extension attaches it for the capture (Chrome shows "started debugging this browser" meanwhile). MUI's dashboard came out at 1,798px with the whole panel, diff 2.8; Tailwind's home 10,331px at 8.3, Tailwind's docs 7,489px at 3.5, Wikipedia's Orrery 8,624px at 6.3. Lines in a paragraph on a page with floats now break where the browser broke them, which fixed Wikipedia's overlapping lines.
- **What the reader sees (13 Nov 2026).** The capture scrolls down the page, grows it and rewrites it, which jolted the view. The extension now lays a picture of the window over the tab first, with "Capturing this page for Figma…" on it, and lifts it once the page is back where the reader had scrolled it. Then "Copied. Paste into Figma with Cmd+V." shows over the page for six seconds, with any notes, as the toolbar badge was easy to miss. On Wikipedia's Orrery, scrolled 2,000px down, every frame during the capture matched the first, and the page came back at 2,000px. Chrome's own "started debugging this browser" bar still pushes the page down when the capture starts, and the page under the picture is still rewritten once it lifts (reload it to use it).
- **Every state (13 Nov 2026).** A review of the click-to-clipboard flow found that a failure showed only a red ! on the toolbar button, with its reason in the hover text. Now any failure opens the button's pop-up with the reason in plain words, and the badge's ! opens it again if Chrome couldn't (it opens pop-ups only in the window in front). Fixed with it: a second click mid-capture left the picture over the page for good; a failure among the masked pictures left the page blank; a tab captured already grew and covered the page before refusing; a hung step held the page (each now has a time limit); a failed copy left its listener to swallow the reader's next Cmd+C. `check-states.mjs` puts the extension through a capture, a second capture, a second click, DevTools open, Cancel on the debugging bar, the tab going elsewhere or closing, and a Chrome page. Not checked: a tab sent to the background mid-capture (the time limit is the backstop), and Chrome stopping the worker mid-capture (the next start marks that tab, and a click on the picture lifts it).
- **Boxes inside a paragraph, and other sites' pictures (13 Nov 2026).** A box inside a paragraph (Wikipedia's pronunciation, with its dotted underline, and its audio button) becomes a frame, and Figma started the text after it back at the paragraph's left, over the first line. The rest of that line now goes in a box of its own, where the browser put it, and the lines after start at the left. Orrery's diff went from 6.3 to 5.8. Splitting a run into lines on a page with floats also kept the space after a link. Pictures from another site that won't let the page read them are now read from the browser's cache through the debugger, before the capture rewrites the page (which lets the cache drop them; so does a refused fetch, so they aren't tried first). Inter's display cut can't be matched: Figma's font list has only Inter (checked 13 Nov 2026), no Inter Display.
- **Design-system components (13 Nov 2026).** An element with `data-figma-asset-key` (a published library component's or component set's key) and `data-figma-variant-props` (JSON, e.g. `{"Variant":"Outlined","Size":"Small","Label":"In progress"}`, properties by name, text properties included) pastes as an instance of that component. Tried in RA-Work with a company's own design system's `<Button>` and SmartButtonOutlined: both came in as instances, the button with its variants and label. Figma does this only for the paste sources its remote config lists, which is Figma Make's `make-local` alone (its `h2d_link_components_config`, read 13 Nov 2026); with our usual `mcp` nothing was swapped. So a snapshot with tags says it's `make-local`, and one without stays `mcp`. A component only in the file, not published, isn't swapped. If Figma changes that list, tagged pages paste as plain layers again.
- **MUI components as any library's (14 Nov 2026).** The options page takes a link to a Figma library file and an access token, reads the file's published component sets through Figma's REST API (`extension/library.mjs`), and keeps those named after an MUI component ("<Button>" or "Button"; not "Card / header"). For each it keeps the variant properties and their options, the first text property, and boolean properties for an icon, avatar or adornment. In a capture, an MUI element (`MuiButton-root`) takes its library component's key, a variant value for each property where its classes name one (`MuiButton-outlined`, `MuiButton-sizeSmall`; `Mui-disabled` for State), its text with icons left out, and whether it has each part (`MuiButton-startIcon`). Only values the library offers are sent. Nothing is built in: no library, no key.
- **Other UI libraries (14 Nov 2026).** `components.mjs` recognises components from MUI (`MuiButton-root` and its modifier classes), Mantine (`mantine-Button-root`, `data-variant`, `data-size`), Ant Design (`ant-btn ant-btn-primary ant-btn-sm`, and v5's `ant-btn-color-*`), Bootstrap (`btn btn-outline-secondary btn-sm`; only on a page that loads Bootstrap, as "card" and "alert" are ordinary class names; daisyUI's matching classes count), Chakra (`chakra-button`; its variants are in generated classes, so only its state) and shadcn/ui (`data-slot`, with `data-variant` and `data-size`). Size and variant words are matched across libraries (sm and Small, outline and Outlined, destructive and dangerous and Error). On each library's own docs page (14 Nov 2026) its buttons came out with their variants and disabled states, and Wikipedia's Orrery had nothing recognised. Layers from these libraries are named like MUI's ("Button / outline / sm").
- **Finding the library by itself (14 Nov 2026).** Matt chose automatic, with the linked library as backup. `extension/figma.mjs` asks the reader's signed-in figma.com, through the addresses Figma's web app uses (not its public API), for each component name on the page (`/api/search/library_assets?query=Button`, which searches every library they can use), takes the library with most of them, and reads each set's variants, text and icon properties from its canvas (`/api/file_proxy/state_group/<key>/canvas`, Figma's file format, decoded with `@figit/fig-kiwi`; it needs a format version, `fv=100` on 14 Nov 2026). What's read is kept by key and version. On MUI's button page it found a company's own design system with no link or token. It first tagged 445 elements, layout ones included (Stack, AppBar, a link in a paragraph), which an instance would have emptied; now only a component the instance can carry swaps: not inline, holding no other component (icons and MUI's ripple aside), no picture, one line of text. A library property named "Icon?" once broke the capture as a selector; part names now keep letters and digits only, and a component the page can't be asked about stays plain layers. If Figma changes these addresses, the linked library is used, or nothing. Nor does an element whose text the library set has no text property for (a Stack), or one that is only an icon (an icon button): an instance would show the library's own icon. A button with text and an icon swaps, and its icon is the library's until changed in Figma. On MUI's button page that left 98: 72 buttons, 18 icon buttons with labels, badges and headings.
- **Figma switched component linking off (14 Nov 2026).** Pasted on 14 Nov, those 98 tags and the hand-tagged `<Button>` that swapped on 13 Nov all came in as plain layers: this account's `h2d_link_components` flag, true on 13 Nov, was false (it's in the flags Figma's web app pages carry, e.g. `/files/recent`). So the extension reads that flag first, and finds no library while it's off: no tags, no lookups, and no promise of instances. Components still paste as layers named after them. If Figma turns it back on, linking comes back by itself.
- **Instances without the switch, in Figma's own copy format (14 Nov 2026).** A copy in Figma's own format (fig-kiwi, as when copying between Figma files) with an INSTANCE pointing at a variant of the library's `<Button>`, plus that set's canvas data from `/api/file_proxy/state_group/<key>/canvas` (the component, its styles, variables and icons, all marked with the library's key), pasted into RA-Work in the browser as a real library instance (remote, Outlined / Medium / Primary) while the switch was off. The label took as a text override on the label layer (`symbolOverrides` with that layer's guid and `textData`); a `componentPropAssignments` entry was ignored. Figma's desktop app drops this format from a Chrome copy, so it's for Figma in the browser only. A Chrome copy carrying both formats (Figma's, then our snapshot, or the other way round) pasted as instances in the browser either way, and as nothing at all in the desktop app (14 Nov, through `copy.mjs --paste --clipboard`): the desktop app drops the whole paste rather than falling back to the snapshot. So one copy can't serve both apps. Tried by hand, not built.
- **Our own layers with real instances, built (14 Nov 2026).** `figma.mjs`'s `withInstances` swaps each layer `snapshot.mjs` matched to a library component (noted in `components.mjs`'s `linked`) for an instance of the right variant, with its text and icons as overrides on the layers the set's properties drive, and adds each set's canvas (blobs renumbered after ours). `convert()` covers the whole page for it. Through the extension on MUI's button page: 98 real instances of a company's own design system (72 buttons, 18 icon buttons, 6 headings, 2 badges) on the whole 10,331px page, pasted into Figma in the browser. A helper for the Mac (`extension/helper/install.sh`, Chrome native messaging) takes Chrome's label off the copy; it works (the clipboard kept only Figma's HTML).
- **Figma's desktop app no longer takes our own layers at all (14 Nov 2026).** Not the 98-instance page, not one instance, not a single plain frame, and not a saved capture through `copy.mjs --paste` (oral-student invite-checking), all written to the clipboard without Chrome's label; the snapshot from a labelled Chrome copy still pasted. The app updated itself on 12 Nov (126.11.9), after the 11 Nov test that pasted these bytes. So the helper was switched off (`USE_HELPER` in `worker.js`, `OFFER_HELPER` in `options.js`). It took them again later the same day (next entry).
- **Figma's desktop app takes our own layers again, cause not found (14 Nov 2026, from about midday).** The same files that pasted nothing that morning pasted unchanged: one plain frame, one library `<Button>` (a remote instance), the 98-instance MUI button page (98 of 98 remote: 72 `<Button>`, 18 `<IconButton>`, 6 `<Typography>`, 2 `<Badge>`), and `copy.mjs --paste out/oral-student/invite-checking.html`. Then through the extension with the helper on: MUI's button page, 98 remote instances in the desktop app. Nothing of ours changed in between. The app was the same version (126.11.9) and the same running process (started 11:19, before the failed tests). The morning's pastes did not land somewhere unseen: a search of every page at any depth found none. The one known event in between is that Matt copied a frame inside the desktop app; whether that matters is untested. So the helper is on again (`USE_HELPER`, `OFFER_HELPER`, `nativeMessaging` in `manifest.json`, `helper` in `pack.mjs`). Learnt on the way, all by pasting into RA-Work:
  - A copy made by the desktop app itself has format version 106, like ours, and its metadata has four fields ours lacks (`editorType`, `environment`, `selectedNodeData`, `imageHashes`). None is needed: our three (`dataType`, `fileKey` "TEST", `pasteID` 123) paste, as does each variant with one of Figma's fields added or removed.
  - The desktop app's own copy carries Chrome's label (`org.chromium.source-url`, a figma.com address) and pastes with it. So the rule isn't "any label". A label from another site is still dropped (14 Nov, afternoon): the 98-instance page with `org.chromium.source-url` set to mui.com's address pasted nothing, and the same bytes without the label pasted straight after. So the helper is needed.
  - When a copy's metadata has the `pasteID` of the app's own last copy, the app pastes that copy from memory and ignores the layers on the clipboard. Give a test copy its own `pasteID`.
  - The first paste into a file the desktop app has only just opened can be lost with no sign: `copy.mjs --paste` of the MUI dashboard into a new file reported "pasted" and left the page empty; the same command a minute later pasted it. `copy.mjs` waits for the window's title, which shows before the file is ready. Not known to be the morning's cause: RA-Work had been open for a while then.
  - A small paste lands inside whatever frame is under the middle of the view, not on the page. Fourteen test pastes looked lost until searched for at any depth. Look with `page.findAll`, not `page.children`, and name each test copy so one look covers a batch.
- **Serif chart labels (6 Dec 2026, fixed).** MUI's dashboard, copied by `npx lofting` and pasted into the desktop app, had its chart text in a serif: text inside an SVG takes its font from the page's CSS, which the copied SVG markup doesn't carry. `snapshot.mjs` now writes each SVG text's font onto it, with family names in single quotes, because Figma's SVG import drops a name in double quotes (`"IBM Plex Sans"` came out Inter; `'IBM Plex Sans'` came out IBM Plex Sans, tried with `createNodeFromSvg`). Weight 600 imports as IBM Plex Sans Bold. `check-native.mjs` checks the font is written. Not yet pasted into the desktop app since the fix.
- **A cookie banner in command-line copies (6 Dec 2026, fixed for the command line).** `npx lofting` opens every page as a first visit, so a site's cookie banner was copied with it. It now leaves out a fixed or sticky box that mentions cookies or consent and has a button. The extension still copies what the reader sees. `cli/check.mjs` checks it.
- **A drawing built from clips inside clips (14 Nov 2026, fixed by drawing it as a picture).** The lofting.dev home page's inline SVG of a ship, whose fills are clipped to the hull and then to a region, pasted as two bare rectangles of colour with the outline on top: the converter ignores `clip-path`. `page.mjs` already draws an SVG with a filter or mask as a picture; it now does the same for one with a clip inside a clip (91 layers before, 5 after, for that drawing alone). A single clip is left as vectors, since the chart and flag fixes cover those. The drawing is no longer editable shapes in Figma.
- **Squeezed words at a line end (14 Nov 2026, fixed).** Lines pasted with their last words squeezed together: "not ascr eenshot ." on the first lofting.dev draft, then "Your design system'so wn omp onent s" on its features page. First blamed on the draft's system font; wrong, the restyled site names Google fonts and still hit it. Cause: when a line is so full that the space it breaks at doesn't fit, `@figit/dom-to-figma`'s wrapping (`calculateWrappedLayout`) leaves that space out, but its glyphs are numbered in sequence as if nothing were missing, so every glyph after the break stood for the character before its own. `page.mjs` now counts the space back in straight after converting, before any step that reads a glyph's character number. The features page's heading pastes correctly (mean 3.3, was 3.6; home 1.3, privacy 1.7), and `check-native.mjs` passes. Not re-checked: the saved captures of other sites, which may have had the same fault unnoticed. Still there: the site's slightly rotated cards paste unrotated (the known limit below), and an apostrophe in a Bricolage Grotesque heading sits tight against the next letter.
- **Several pages in one paste (19 Nov 2026).** For "Copy the whole site". A copy holding two pages' snapshots one after the other (two `data-h2d` spans) pasted only the first page into Figma in the browser. One snapshot with both pages inside one root (`pages.mjs`'s `merge`: node ids renumbered, each page moved right by the pages before it plus 200px, as an absolutely placed `<div>`) pasted as one frame holding a frame per page, side by side. Figma drops each page's wrapper and keeps its `<body>` as the page's frame, so the name (`owningReactComponent`) goes on the body. With a transparent root the frame between the pages is empty. Through the extension on lofting.dev from its sitemap: 3 pages in 15 seconds, pasted as "lofting.dev" holding "/", "/features" and "/privacy", each looking like its page (looked at, not diffed). Not tried: the desktop app.
- **Picking the pages, with previews (19 Nov 2026).** Matt asked for a grid to pick from before copying. The chooser (`extension/choose.html`) lists every kind of page the site has, from its HTML alone: a company site's 24 kinds from 682 sitemap addresses in 1.4 seconds, ui.shadcn.com's 28 from 405 in 0.3. Share pictures said little (one company site used one for every page), and a live page in a frame is refused by many sites (one sends `X-Frame-Options: DENY` and `frame-ancestors 'none'`), so each card draws the page's own HTML, without its scripts, in a sandboxed `srcdoc` frame shrunk to the card, which no framing rule applies to. That company site's pages came out close to the real ones; shadcn's /create and /typeset, built by scripts, came out mostly blank. A page whose HTML has under 200 characters of text shows its share picture, else its address. Two addresses that the server sends on to one page show once, at the address they end at: on tailwindcss.com, /docs and /docs/installation both go to /docs/installation/using-vite and were offered as two cards, so the copy held that page twice (28 Nov 2026). Following them costs about a second before the grid shows there; a page sent to another site is left out.
- **Ten heavy pages in one paste (20 Nov 2026).** A company site's first 10 kinds of page through the extension: 54 and 75 seconds on two runs, a 38 MB copy, which Figma in the browser took in one paste (about a minute). The first paste lifted 23 pictures and boxes, and each page's floating chat button, out of their pages into the outer frame, and named the pages "Container". Three causes, all fixed in `merge`: Figma drops a page's wrapper with no look of its own (it now clips and has the page's background, and carries the name); an element fixed to the window is placed against the whole paste (it's now absolute within its page); and what a page draws behind itself (a negative `z-index`) goes behind the nearest stacking context, which was the whole paste (each page is now its own, `z-index: 0`). Then the 10 pages came in as 10 frames named by address with nothing outside them. Not fixed: That site's home page has blank bands where its sections fade in as you scroll; a single-page capture goes through the same steps.
- **Firefox (13 Nov 2026).** `node extension/pack.mjs` also makes a Firefox package: the same code, with the worker as a background script and without the `debugger` and `system.memory` permissions, which Firefox doesn't give extensions. So in Firefox a panel that scrolls inside the page is cut off where it ends on screen, masked pictures may come out unmasked, and other sites' pictures that won't share themselves are left out; the message after a capture says which of these happened. The picture over the window is the tab's own screenshot there. Mozilla's linter (`web-ext lint`) finds no errors. `check-firefox.mjs` captures a test page in a headless Firefox 160, and what it copied pasted into Figma in the browser with its text, link and panel.
- **Memory (13 Nov 2026).** Growing the viewport for a page's own scroll (Wikipedia's 43,000px article, at 2x) ran the debug Chrome out of memory and it quit. A real browser draws the whole viewport. Now only panels inside the page grow, as the page's own scroll needs none. Each 4,000px step is priced first, at width x height x density² x 4 bytes, twice over. It's taken at the screen's density if the memory free covers that, at 1x if only that fits, or not at all, with a note in the result. Masked pictures are screenshotted by their own box at full density, so they don't need the page drawn. Chrome reports about 1.2GB free on this Mac at normal pressure, so a fixed floor like 1GB would have stopped captures that were fine.
- **Checked (13 Nov 2026).** `check-native.mjs` now decodes the snapshot the extension copies and checks it, with cases added to its page for each fault found above. Its first run found one more: a paragraph that is one run of text (no links in it) had no line breaks pinned, as a break can only go between pieces. Such a run is now split into a piece a line where the browser broke it, and Figma joins them into one text layer with line breaks.
- **What it does differently.** Fonts come from the page's `@font-face` rules, fetched from the browser's cache, not off the network; a picture with masks is screenshotted over white and over black and its transparency worked out from the two, since Chrome's tab screenshot has no transparent background; there are no logins, since the browser is already signed in.
- **What it can't do yet.** It can't cancel the page's timers or stop its MutationObservers, which `capture.mjs` catches with an init script before the page loads; and it leaves the tab rewritten, so the tab needs a reload before it's used again. No screenshot is kept to diff against.

## What changed (13 Nov 2026)

Fixes for the small differences left after the 11 Nov paste (`plan.md` step 1), in `page.mjs`, so `capture.mjs` and the extension both get them. Each has a case in `check-native.mjs` that fails without the fix. The two oral screens were captured again from the fixture-backed set, pasted into Figma in the browser, rendered 1:1 and diffed, and the test frames deleted.

- **"10" read "1 0".** The Add students table's row numbers are `tabular-nums`, and Chrome draws a tabular "1" with its own wider glyph. Our glyphs went where Chrome drew each character, but with the proportional "1", so it sat at the left of its slot. Text is now shaped with the page's own font features (`font-variant-numeric` and `font-feature-settings`), and a glyph that shaping swaps is drawn. The same fix stops a code block with `'calt' 0` getting Fira Code's ligatures, which our ligature fix had drawn anyway.
- **Bullets against the text.** Chrome draws an outside disc, circle or square as a shape, not the "•" character, starting two thirds of the font's ascent plus 8px before the line (Chromium's `ListMarker::InlineMarginsForOutside` and `RelativeSymbolMarkerRect`). The copy ended at the item's edge, against the text. It's now that shape, at that size and place: within a pixel of Chrome's on six fonts and sizes. Numbered markers still end at the edge, as in Chrome. This changes the page before the extension's snapshot too.
- **The focused close button's ring.** Moving a modal dialog to the end of the body takes the focus out of it, and with it `:focus-visible`'s outline. So does hiding all but a masked picture to screenshot it. The focused element's outline and box-shadow are now copied inline after the screenshot, so they outlast the focus. Only the ring: a focus look in other properties (a background) still goes. This changes the page before the extension's snapshot too.
- **A code block's fade as vertical bands.** The scroll cue is four background gradients, each sized (32px or 12px wide) and placed at one end, two of them `background-attachment: local`. The converter stretched them over the whole box and mixed them into one. A background of gradients that are sized or placed is now a layer per gradient, the size of its tile, cut to where backgrounds paint, under the box's children; a `local` one sits on the scrolled content, so the right-hand fade, past the box's edge, is left out. Not done (the converter's fill is kept): a picture layer, a tile that repeats into the box, lengths other than px and %, and round corners on a box that doesn't clip.
- **Icons lifted over positioned boxes** (a regression from the 11 Nov change). Going by a box's lowest z-index made a box with nothing positioned inside (every icon's SVG counts as one) lowest at infinity, so it was moved above all its siblings. On mui.com's dashboard that moved about 500 boxes across its three screens; `check-native.mjs` now has an icon under a positioned box for it. Such a box stays where it is again, as before 11 Nov.

The oral screens, mean difference from the page (11 Nov paste, now):
- `Add students / CSV problems`: 1.7, 1.6. "10", both bullets and the close button's ring now match the page.
- `Student questions / long code block`: 1.6, 0.9. The fade is one 12px shadow at the right edge, as on the page.

The public regression sites, captured again with these fixes (and the 11 Nov ones), pasted and diffed (18 Oct, now):

| Site | Screen | 18 Oct | 13 Nov |
| --- | --- | --- | --- |
| mui-dashboard | 1-dashboard | 1.25 | 1.1 |
| mui-dashboard | 2-date-picker | 1.70 | 1.1 |
| mui-dashboard | 3-dark | 1.34 | 1.2 |
| google-icons | 1-symbols-outlined | 2.00 | 0.9 |
| google-icons | 2-symbols-sharp-filled | 2.08 | 0.9 |
| google-icons | 3-icons-filled | 2.81 | 1.1 |
| google-icons | 4-icons-two-tone | 2.68 | 1.3 |
| google-icons | 5-icon-detail | 2.17 | 1.0 |
| tailwind | 1-home | 7.36 | 6.4 |
| tailwind | 2-docs | 1.98 | 1.4 |
| tailwind | 3-search-open | 3.61 | 1.4 |
| wikipedia | 1-article (at 0.73x) | 8.43 | 6.3 |
| wikipedia | 2-languages | 3.26 | 3.1 |
| wikipedia | 3-page-preview | 3.76 | 3.3 |

None got worse. Live pages change between captures, so read these as a rough guide. Tailwind's home has 200px bands over 12 at 4,200-4,400px and 6,800-7,000px. One is the gutter hatching and the untilted card (known limits). The other is the dark-mode demo: the light screenshot is cut to its left half with the old CSS `clip: rect()`, which the converter ignores, and it sits in a grid cell, where Figma's layout keeps the dark one on top. So the card is all dark where the page splits it. Wikipedia 1-article's bands over 12 are near its foot (navigation boxes and footer), as before.

The older faults from 18-19 Oct, checked again: the rebuilt apps show none of the screens they were found on. Border spinners, the webcam under a dialog, a focused textarea's ring with its gap and 180° arcs each have a case in `check-native.mjs`, which passes. The only symbols left in the rebuilt apps are ⌘ (the search box's ⌘K, on 176 instructor screens) and ↵ (the command menu). Both sit where Chrome draws them, with the spacing right. ⌘ comes out a little smaller and higher (Noto Sans Symbols 2's shape, see Known limits), and ↵ smaller (Figma's own fallback).

## What changed (11 Nov 2026)

Fixes for the faults the 10 Nov paste of the rebuilt apps showed (66 of 279 frames flagged). `check-native.mjs` gained a case for each.

- **Modal dialogs and sheets.** Both apps open them with `showModal()`, so they paint in the browser's top layer over a `::backdrop`, and the converter sees neither: every dialog, sheet and the command menu lost its dim, and the top bar drew over a sheet's title and close button. After the screenshot, each modal `<dialog>` moves to the end of the body, fixed where it showed and above everything, with a box for its backdrop under it. Leaving the top layer restarts CSS animations, so each is put back where it was paused, and one that had finished (the fade-in) is cancelled.
- **Offline screens.** A screen whose steps take the browser offline gave the converter no fonts, so every text layer was dropped (`overview-offline`, `students-offline`, `problem-offline-banner`). The capture goes back online after the screenshot, with the page's `online` event stopped and `navigator.onLine` held false, so the page doesn't redraw.
- **Symbols.** Figma spells the family "Noto Sans Symbols2", so runs named "Noto Sans Symbols 2" drew nothing ("⌘K" showed "K"). And "↵" is in neither Noto symbols font, so a run of it drew nothing in Figma either. Runs now go to Symbols 2 only for the characters in its file (`NOTO_SYMBOLS_2`, read as `NOTO_SYMBOLS` was), a character in neither keeps the page's font, which Figma falls back from, and the family is written as Figma spells it.
- **Fira Code.** Google Fonts' file for Fira Code 400 is named "Fira Code Light" inside (the variable font's default instance), and that name was put first, so Figma drew a stand-in at Fira Code's spacing: gaps in the export dialog's file name. A file name that is the page's family plus a weight word is ignored, so the layer is Fira Code Regular. The glyphs are Regular's (weight class 400, stem widths checked against Fontsource's 300 and 400).
- **Two modals at once.** The extension dialog opens over the student sheet; both were given the same height, so the sheet painted over the dialog's backdrop. They now keep the browser's order, read by hit-testing each dialog's centre (a dialog under another is inert, so only the ones above it are met).
- **Offline, again.** Listening for `online` after the page did was too late: the app still drew "Back online". The listener now goes in capture.mjs's init script, ahead of the page's own.
- **Line breaks in text** (found on the re-diff; it was there on 10 Nov too, under the flag threshold). In text that keeps its breaks (`whitespace-pre-line` feedback, code blocks) the converter has fewer glyphs than characters but numbers them one per character, so the glyph re-placement put every glyph after the first break at another letter's place: scattered feedback paragraphs, a code block without its indents. Each glyph is now numbered by its outline, matched against the font's, and the stand-in for a break is dropped. Blank lines in such text also hold a no-break space, as in a textarea.
- **A sheet's footer under its body** (found on the re-diff). A plain box that holds only positioned boxes is moved above the siblings that paint below it, at the highest z-index inside it. The Add students sheet's body holds a sticky table header at z-index 10, so the whole body went over the sheet's footer, which comes later at z 0, and Cancel and Add 38 students were hidden. It now goes by the lowest z-index inside it. Checked on that screen's payload; `check-native.mjs` has no case for it, as a small page didn't reach this rule. The public regression sites were re-run on 13 Nov 2026 (above), which found one regression from it, now fixed.

Both sets were then captured and pasted again (279 frames) and every frame rendered and diffed: all under 2, median 0.7 (it was 1.1 on 10 Nov, with 66 frames flagged), none with a 200px band over 12. What's still visibly different is in `plan.md`, step 4.

## Recapture of the rebuilt apps (2 Nov 2026, later)

Both apps on `main` (AI-Tutor-Agent `f917827`) were rebuilt on the redesign, so the old sets' routes, selectors and fixtures no longer applied. The sets now come from the app repo's own screenshot tests: one screen per desktop state in `e2e/visual/states.json`, with its invented data (`fixtures/facts.json`). `oral-instructor` runs each state's steps from `instructor.spec.ts` and `instructor-workspace.spec.ts`, bundled with `oral-test-shim.mjs` in place of Playwright Test, so the instructor fixtures live in one place, the app repo. `oral-student` renders the student app's `/__states` gallery. Both run on the tests' frozen clock, Sydney time zone and `en-AU` locale (`capture.mjs` gained a set `locale`). The old `screens/fixtures/oral/` is gone.

All 270 screens captured, one set at a time: 176 instructor (the two phone-only states are left out, since a set has one window size) and 94 student. None failed and `oral-shared.mjs check` found nothing blocked or leaked. Every screenshot was looked at; each shows its named state. Every capture is the same height as its Linux desktop-light baseline to within 40px (font metrics differ between macOS and Linux). Nothing was pasted into Figma, so every screen is "not in Figma yet" in `screen-map.md`, and the Figma-side faults in `plan.md` weren't re-diffed.

Screen-set fixes on the way:
- **1,000-row lists grew to 44,000px.** `capture.mjs` grows the window until no panel scrolls, which opened the Students table and the Questions list out to every row. The instructor screens now use the page's own height in a 900px window, as the tests' full-page screenshot does (`grow: false`).
- **Each instructor screen starts from nothing,** as a test does: the last screen's routes, init scripts (the sign-in token), console listeners, storage and offline switch are cleared first. Without that, a signed-in token leaked into the sign-in screens.
- **Fonts get through.** The tests abort every request outside the apps; the set lets the converter's font hosts fall through to the guard, which allows them.

Still visible in the screenshots, as the app and its tests render them:
- `help-default` and `help-contact` cut the help panel at the window's bottom; it scrolls inside itself, and the tests' picture is cut the same way.
- `problem-something-went-wrong` logs the crash it shows (`(data ?? []).map is not a function`), which its test sets up on purpose.

## Recapture of the old apps (2 Nov 2026)

All 171 oral screens (97 `oral-instructor`, 74 `oral-student`) captured again from the fixture-backed sets, with the converter changes from gtm-tooling, one set at a time; `oral-shared.mjs check` found no request outside the guard. Every screenshot was looked at; none is blank or half-loaded. Nothing was pasted into Figma this round, so the Figma-side faults in `plan.md` weren't re-diffed. The screenshots are also in `out/judging/round-0/`, listed in `research/judging/round-0/manifest.json`.

Screen-set fixes:
- **3-created** failed every run: it typed a fixed due date (27 Oct 2026), which had gone by, and the form refuses a past date. It now types a date ten days ahead.
- **2-device-check, 2-device-check-camera, 2-device-check-no-camera** showed "I'm ready, start" greyed out, as if disabled. The button enables about a second after the check appears, and the capture froze its colour transition at the start. They now wait for the enabled button, with the pointer moved off it.
- **3-timeout-offline** never showed its toast: it waited only for the offline banner, and the timer was frozen before it ran out. It now waits for "your answer is saved and will submit when you reconnect".
- **7-pdf-failed** now shows its error toast (the 19 Oct timer fix).

Still visible in the screenshots. These are how the app renders, not capture faults:
- Toasts paint under a dialog's dim backdrop (`oral-instructor / 6-invites-failed`, `9-role-granted`, `9-role-failed`) and over the account menu or page header (most toast screens; on `oral-student / 6-pdf-failed`, the header's Download PDF button paints over the toast).
- The student offline banner covers the assessment title (`oral-student / 9-offline`, `3-timeout-offline`).
- Frozen animations: the flashing timer on `oral-student / 3-timer-critical` is caught part-faded, and the pulsing dot on `5-evaluating` is one dot.

## What changed (19 Oct 2026)

The second round of fixes, for what the 18 Oct re-diff of all 171 frames still showed. These were checked structurally, in the payloads, and by `check-native.mjs`. The batched test paste never reached RA-Work (twice), so this round has no Figma render diff yet; the next full recapture's diff is the one to read.

- **Glyphs where Chrome drew them.** Figma draws the converter's glyphs, spaced by its own font's widths and broken onto lines by its own slack. Each glyph now goes where Chrome drew its character, across the run of text nodes React writes ("{done} / {total} answered"), and a symbol wider than Chrome's is scaled to fit. This fixes tabular digits ("27.3 /30 (91 %)" on 7-results, 8-release-*, 7-report-generated), the "⏱180 m" and "Instructor✓" spacing, text Chrome wrapped and the converter didn't ("4 / 4 answered100%" and the "Not Started" pills on the 6-* monitor screens; a wrapped layer now keeps its width), and runs that start mid-line (Wikipedia's "formed about 4.6"). It runs after the older per-layer nudges, so they don't move these glyphs twice.
- **Pending timers stopped.** "Invite sent ✓" on 6-invite-resent turns back into a wider button after 3s, so the row was read half before and half after, and Copy Link wrapped. Once the page settles, the page's timers of a second or more and its intervals are cancelled. This also keeps 7-pdf-failed's error toast.
- **Arcs split where they cross an axis.** The converter sizes a path by its points; a half circle that starts and ends on a diagonal has no point at its edge, so the camera-off icon on 9-camera-revoked and 9-camera-regrant was stretched 1.4 times and clipped square. Paths with arcs are rewritten in absolute commands, with every arc split at each axis it crosses. This replaces the 18 Oct arc-flag fix, which it includes.
- **Border spinners.** A round box with one border side coloured, turning, now draws each coloured side as its quarter of the ring at the angle the spin stopped at (1-invite-checking, 2-loading, 9-settings-loading, 5-generating).
- **Raised layers lifted together.** A box that paints above a lifted one, in the same stacking context, is lifted too, so the dialog on 4-submit-confirm-locked and 4-submit-unanswered stays above the webcam.
- **Rings with a gap drawn as a box.** Replaces the 18 Oct outline: the ring is its own box round the element, which works on boxes that clip too. The written answer on 3-timeout-sent and 3-timeout-offline gets its 2px ring, not 4px.
- **The select's text and arrow where Chrome draws them:** 4px inside the padding, and an 8px arrow 5px inside the right border, positioned absolutely. "All Status" on the 6-* screens sat 12px right.
- **Ligatures.** The converter turns shaping off. Where shaping swaps glyphs but keeps one per character, the swapped glyph is drawn: Fira Code's `<=` on 4-add-students.
- **Screen set:** 9-camera-revoked now holds the revoked state, as holdToasts holds toasts: starting proctoring cleared it under load.

## What changed (18 Oct 2026)

Fixes in `capture.mjs` for the faults that repeated across the 171 oral frames, each checked by pasting its example screens and running `diff.py` on them (mean before → after). `node check-native.mjs` checks them all on a made-up page.

- **Circles in stroked icons.** SVG lets an arc's one-digit flags run into the next number (`a9 9 0 11-18 0`), which the converter's path parser read as ordinary numbers, so every Heroicons circle, alert, info and clock icon, and spinner, came out a stray arc. Each arc's numbers are now written out one by one. oral-student 9-not-found 0.1 → 0.0, and the icons on every other example.
- **Arrows, ticks and clocks.** The converter fetches only each font's Latin subset from Fontsource, so → ← ✓ ▸ ▾ ⏱ ⌘ drew as glyph 0 ("R" for ←) or nothing. Runs of symbols now name Noto Sans Symbols or Noto Sans Symbols 2, whichever has each character (read from its file), and a font loader fetches their symbols subset. oral-instructor 4-add-students, 1-forgot-password, 5-question-add, 5-generation-done, 3-create-custom; Tailwind's ⌘K.
- **Dropdowns, radios, checkboxes, date fields and audio players.** What the browser draws inside a form control isn't in the page, so the converter drew empty boxes, and an audio player's fallback text. Each is now drawn as a layer laid over the control: the selected option and arrow, Chrome's 13px radio or checkbox, the field's format or value in the computer's locale with the calendar icon, and a player bar. oral-student 2-device-check, oral-instructor 6-monitor; 3-create's radios and date (0.4 → 0.4, with the radios and "dd/mm/yyyy, --:-- --" now drawn); oral-student 3-recorded 1.4 → 0.3, 3-uploading 1.3 → 0.3.
- **Webcam preview.** A `<video>` came out black; it's now the frame it was showing, as a picture. oral-student 3-recording 1.1 → 0.6.
- **Rings with a gap.** Tailwind's ring-offset is two plain rings, and the converter turned the wider one into a stroke as wide as both, covering the gap. On a box that doesn't clip it's now an outline with an offset, which the converter draws with the gap. A clipping box (an input) keeps its shadows, reordered, since Figma paints the last one on top where CSS paints the first. oral-student 9-camera-revoked 1.1 → 0.6; the Subject field on oral-instructor 6-invite-modal.
- **Dashed borders.** The converter cuts a dashed border into pieces, but not on an auto-layout frame, where it kept one solid stroke. That stroke is now dashed as Chrome dashes it, three widths on and two off. oral-instructor 4-csv-drag 0.9 → 0.8.
- **Inside list markers.** Only outside markers were drawn; `list-inside` bullets and numbers are now drawn at the start of the first line. oral-instructor 4-csv-error 0.9 → 0.7, and the help list on 3-help.
- **The score ring's arc.** `bakeDashes` took the rotation off the box holding an SVG, not off a rotated SVG itself, so the converter dropped the turn. oral-student 4-results 0.7 → 0.5.
- **Popups painting under later content.** A positioned box with a z-index stayed in its parent's frame, under whatever followed that parent. One that something later paints over is now lifted into the frame of the box it stacks in, above that frame's layers by z-index, and pinned top-left so Figma resizing its new parent doesn't move it. oral-student 3-help 18.4 → 0.6, oral-instructor 2-account-menu 1.1 → 0.5; MUI DataGrid's column separators on mui-dashboard now paint over the next header cell, as in CSS.
- **Blank lines in a textarea.** The converter lays text out by line boxes and an empty line has none; empty lines now hold a no-break space. oral-instructor 6-invite-modal 1.6 → 1.0.
- **Screen set:** oral-student 2-device-check and 2-device-check-camera now wait for the microphone to be granted, since under load the screen was captured on "Requesting microphone access".

The oral table below was re-checked after these fixes, on the full recapture and paste.

How to read the table:
- **Verdict** is how the frame looks at 1:1, at a glance, next to the screenshot.
- **Diff** is the mean per-pixel difference (0–255) between the page `.png` and the Figma render, now and in the round before. Live pages change between captures, so the second number is a rough guide.
- Each file is in `out/<site>/`: `<screen>.png` is the page, `<screen>.figma.png` is the Figma render.

Every pasted frame is editable. Text is TEXT layers, icons are vectors, and photos are image fills. Nothing is flattened.

| Site | Screen | Verdict | Diff | Main remaining differences |
|---|---|---|---|---|
| mui-dashboard | 1-dashboard | minor | 1.25 / 1.32 | Page Title cells in the data grid run to the column edge with no "…". The Brazil flag is square. The USA donut slice sits about 1px off. |
| mui-dashboard | 2-date-picker | minor | 1.70 / 1.72 | As 1-dashboard. The calendar matches. |
| mui-dashboard | 3-dark | minor | 1.34 / 1.36 | As 1-dashboard. |
| google-icons | 1-symbols-outlined | minor | 2.00 / 1.92 | Google Sans Flex text is about 3% narrower and lighter, so some lines wrap differently (converter limit, optical size). "Sort by" is still drawn full size. The V in the Material Design footer logo is missing. |
| google-icons | 2-symbols-sharp-filled | minor | 2.08 / 2.01 | As 1. Two FILL 1 icons (Space Dashboard and a house) have the outlined shape (fontkit limit). |
| google-icons | 3-icons-filled | minor | 2.81 / 2.77 | As 1. |
| google-icons | 4-icons-two-tone | minor | 2.68 / 2.63 | As 1. The Two Tone icons now draw, in both tones. |
| google-icons | 5-icon-detail | minor | 2.17 / 2.12 | As 1. The selected ring, the preview icon and the 2-line clamp now match. |
| tailwind | 1-home | noticeable | 7.36 / 7.49 | The hero headline wraps onto 3 lines where the page has 2 (Inter's optical size, a converter limit). The code sample's line numbers are missing (CSS counters). The 3D card isn't tilted. The hero is JS-driven, so it froze at a slightly different moment. This is the first time this frame landed in Figma. |
| tailwind | 2-docs | minor | 1.98 / 2.02 | The GitHub icon is a black square, because the converter loses the hole in the path. The book cover isn't tilted. ⌘K shows as "TK". The gutter hatching is missing. |
| tailwind | 3-search-open | noticeable | 3.61 / 3.68 | In the first three results, the highlighted word "gradient" shows only its "g". The result icons and "esc" are blank. The hero behind the backdrop wraps as in 1-home. This is the first time this frame landed in Figma. |
| wikipedia | 1-article | noticeable | 8.43 / 8.43 | Measured at 0.73x, because Figma renders at most 32,768px. The body text now matches. The references are still messy: citation lines overlap, and the lock and ↗ icons are missing. 中文, ★ and → are missing or wrong (no fallback font). Backlink letters and quote marks are missing (CSS counters and quotes). |
| wikipedia | 2-languages | minor | 3.26 / 3.48 | The language panel now shows. 中文 and the ★ marks are missing. The ToC chevrons and the "247 languages" chevron are missing. One text run that starts mid-line overlaps "larger star system" (converter limit). |
| wikipedia | 3-page-preview | minor | 3.76 / 3.93 | As 2-languages. The card's pointer notch is missing: it's clipped to a rectangle. |

The oral sets were captured and pasted again after the converter fixes, and re-checked with `diff.py` on 18 Oct 2026. Diff is the mean from that run. The 62 screens read by eye on 18 Oct (strips and zoomed crops) have that verdict; the rest are "close" where the mean is 3 or under with no 200px band over 12, and no frame has a band over 12. "Close" is by the numbers only: faults like a misdrawn icon or a missing toast barely move the mean, so read the last column. The faults that repeat most are listed in `plan.md`. Their frames are on RA-Work's Instructor and Student pages, named by their labels in each set's `flow`.

| Site | Screen | Verdict | Diff | Main remaining differences |
|---|---|---|---|---|
| oral-student | 0-no-link | indistinguishable | 0.6 | No visible differences. |
| oral-student | 1-invite | indistinguishable | 0.4 | No visible differences. |
| oral-student | 1-invite-checking | close | 0.1 | The spinner is a full circle instead of a partial arc: it is a CSS border with only the top side coloured, and the converter colours the whole border. |
| oral-student | 1-invite-closed | close | 0.1 | None visible. |
| oral-student | 1-invite-expired | close | 0.1 | None visible. |
| oral-student | 1-invite-failed | close | 0.2 | None visible. |
| oral-student | 1-invite-feedback | close | 0.2 | None visible. |
| oral-student | 1-invite-invalid | close | 0.2 | None visible. |
| oral-student | 1-invite-no-token | close | 0.1 | None visible. |
| oral-student | 2-consent | indistinguishable | 0.4 | No visible differences; the two check-circles now draw. |
| oral-student | 2-consent-not-saved | close | 1.0 | None visible. |
| oral-student | 2-device-check | close | 0.6 | The Input device dropdown is now drawn with its text and arrow; the card's shadow is slightly darker. |
| oral-student | 2-device-check-camera | close | 0.6 | As 2-device-check. The ✓ after "Sound detected" now draws. |
| oral-student | 2-device-check-no-camera | close | 0.6 | As 2-device-check. |
| oral-student | 2-loading | close | 0.1 | As 1-invite-checking: the spinner is a full circle instead of a partial arc: it is a CSS border with only the top side coloured, and the converter colours the whole border. |
| oral-student | 2-mic-denied | indistinguishable | 0.4 | No visible differences. |
| oral-student | 2-mic-missing | close | 0.4 | None visible. |
| oral-student | 2-mic-requesting | close | 0.3 | None visible. |
| oral-student | 2-overview | close | 0.7 | None visible. |
| oral-student | 2-overview-proctored | close | 0.9 | None visible. |
| oral-student | 2-overview-written | close | 0.9 | The second bullet wraps a word later. |
| oral-student | 3-answer-saved | close | 0.3 | None visible. |
| oral-student | 3-camera-minimised | close | 0.4 | The countdown digits sit a pixel or two off. |
| oral-student | 3-draft-recovered | close | 0.4 | None visible. |
| oral-student | 3-help | indistinguishable | 0.6 | No visible differences; the modal now paints over the page, the help list has its bullets and the webcam preview shows its frame. |
| oral-student | 3-last-question | close | 0.3 | None visible. |
| oral-student | 3-mic-starting | close | 0.3 | The timer digits sit a pixel or two off. |
| oral-student | 3-paused | close | 0.3 | None visible. |
| oral-student | 3-question-oral | indistinguishable | 0.5 | No visible differences; the webcam preview shows its frame. |
| oral-student | 3-question-written | close | 0.3 | The timer reads 9:53 against the page's 9:54 (captured a moment later), and the textarea's resize grip is missing. |
| oral-student | 3-ready-to-record | close | 0.3 | None visible. |
| oral-student | 3-recorded | close | 0.3 | The audio player is a drawn, simplified version of Chrome's player. |
| oral-student | 3-recording | indistinguishable | 0.3 | No visible differences. |
| oral-student | 3-saving | close | 0.3 | As 3-recorded. |
| oral-student | 3-timeout-offline | minor | 1.1 | The focused textarea's ring is drawn 4px thick where the page's is 2px. |
| oral-student | 3-timeout-recording | close | 0.4 | None visible. |
| oral-student | 3-timeout-sent | minor | 0.9 | As 3-timeout-offline: the focused textarea's ring is 4px thick against the page's 2px. New since the converter fixes (0.3 before). |
| oral-student | 3-timeout-skipped | close | 0.3 | None visible. |
| oral-student | 3-timer-critical | close | 0.2 | As 3-timer-warning. |
| oral-student | 3-timer-danger | close | 0.2 | As 3-timer-warning (0:18 against 0:19). |
| oral-student | 3-timer-expired | close | 0.2 | None visible. |
| oral-student | 3-timer-warning | close | 0.3 | The timer can read a second behind the page (captured a moment later). |
| oral-student | 3-upload-failed | close | 0.3 | As 3-recorded. |
| oral-student | 3-uploading | close | 0.3 | As 3-recorded. |
| oral-student | 3-written-locked | close | 0.3 | None visible. |
| oral-student | 4-ready-to-submit | close | 0.0 | None visible. |
| oral-student | 4-results | indistinguishable | 0.5 | No visible differences; the score ring's arc, the info icon and the chevrons match. |
| oral-student | 4-submit-confirm | indistinguishable | 0.3 | No visible differences. |
| oral-student | 4-submit-confirm-locked | minor | 0.6 | The webcam preview paints above the dialog's dim backdrop, so it shows bright where the page dims it. |
| oral-student | 4-submit-failed | close | 0.3 | None visible. |
| oral-student | 4-submit-unanswered | minor | 0.6 | As 4-submit-confirm-locked. |
| oral-student | 4-submitted | close | 0.1 | None visible. |
| oral-student | 5-evaluating | close | 0.2 | None visible. |
| oral-student | 5-not-released | indistinguishable | 0.2 | No visible differences; the padlock now draws whole. |
| oral-student | 5-not-submitted | close | 0.2 | None visible. |
| oral-student | 5-taking-longer | close | 0.2 | None visible. |
| oral-student | 6-no-results | close | 0.1 | None visible. |
| oral-student | 6-pdf-failed | close | 0.6 | None visible. |
| oral-student | 6-results-error | close | 0.0 | None visible. |
| oral-student | 6-results-unmarked | indistinguishable | 0.5 | No visible differences; the score ring's arc starts at the top. |
| oral-student | 9-access-denied | close | 0.0 | None visible. |
| oral-student | 9-browser-unsupported | close | 0.3 | As 3-question-written. |
| oral-student | 9-camera-regrant | close | 0.6 | As 9-camera-revoked. |
| oral-student | 9-camera-revoked | minor | 0.6 | The no-entry icon's circle is drawn as a rounded square, a little larger: its two 180° arcs are each turned into one curve. |
| oral-student | 9-closed | close | 0.1 | None visible. |
| oral-student | 9-crash | close | 0.2 | None visible. |
| oral-student | 9-crash-unsaved | close | 0.5 | None visible. |
| oral-student | 9-deadline-passed | close | 0.1 | None visible. |
| oral-student | 9-no-questions | close | 0.0 | None visible. |
| oral-student | 9-not-found | close | 0.0 | None visible. |
| oral-student | 9-not-open | indistinguishable | 0.0 | No visible differences; the alert icon and close X match. |
| oral-student | 9-offline | close | 0.3 | As 3-question-written. |
| oral-student | 9-proctoring-degraded | close | 0.5 | None visible. |
| oral-student | 9-proctoring-warning | indistinguishable | 0.6 | No visible differences; the webcam preview shows its frame. |
| oral-instructor | 0-not-found | indistinguishable | 0.3 | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 1-forgot-password | close | 0.1 | The ← before "Back to Sign In" now draws, from Noto Sans Symbols, a little longer than Chrome's. |
| oral-instructor | 1-reset-link-sent | close | 0.3 | As 1-forgot-password. |
| oral-instructor | 1-sign-in | indistinguishable | 0.1 | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 1-sign-in-unavailable | close | 0.1 | None visible. |
| oral-instructor | 1-sign-in-wrong | indistinguishable | 0.1 | No visible differences; the alert icon and close X match. |
| oral-instructor | 2-account-menu | indistinguishable | 0.5 | No visible differences; the menu now paints over the buttons. |
| oral-instructor | 2-assessments | indistinguishable | 0.4 | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 2-assessments-delete | close | 0.4 | None visible; only sub-pixel text antialiasing differs. |
| oral-instructor | 2-assessments-empty | close | 0.2 | None visible. |
| oral-instructor | 2-delete-failed | indistinguishable | 0.4 | No visible differences. |
| oral-instructor | 3-create | close | 0.4 | The radios, the "dd/mm/yyyy, --:-- --" placeholder with its calendar icon and the ▸ before "Advanced settings" now draw; the date text is a pixel or two narrower. |
| oral-instructor | 3-create-custom | close | 0.5 | As 3-create, and the two heads-up warnings wrap a word later. |
| oral-instructor | 3-create-errors | close | 0.4 | As 3-create. The focused Create Assessment button's ring has its gap. |
| oral-instructor | 3-create-scheduled | close | 0.5 | As 3-create, on all four date fields. |
| oral-instructor | 3-create-written | close | 0.4 | As 3-create. |
| oral-instructor | 3-created | close | 0.8 | As 4-add-students. |
| oral-instructor | 4-add-students | close | 0.7 | The CSV example shows "<=" where the page shows a Fira Code ligature (a known limit). The → arrows, the dashed drop zone and the upload icon match. |
| oral-instructor | 4-csv-drag | close | 0.8 | As 4-add-students. |
| oral-instructor | 4-csv-drag-wrong | close | 0.8 | As 4-add-students. |
| oral-instructor | 4-csv-error | close | 0.7 | As 4-add-students. The error list has its bullets. |
| oral-instructor | 4-csv-preview | close | 0.7 | As 4-add-students. |
| oral-instructor | 4-csv-uploaded | indistinguishable | 0.9 | No visible differences. |
| oral-instructor | 4-ed-failed | close | 0.7 | As 4-add-students. |
| oral-instructor | 4-ed-imported | close | 0.7 | As 4-add-students. |
| oral-instructor | 5-brief-failed | close | 0.9 | None visible. |
| oral-instructor | 5-brief-saved | close | 1.0 | None visible. |
| oral-instructor | 5-brief-short | indistinguishable | 0.8 | No visible differences; the focused textarea's ring has its gap. |
| oral-instructor | 5-generate-questions | close | 1.2 | The brief wraps a word later, and the textarea's resize grip is missing. |
| oral-instructor | 5-generating | minor | 1.0 | As 5-generate-questions, and the spinner is a full circle instead of a partial arc: it is a CSS border with only the top side coloured, and the converter colours the whole border. |
| oral-instructor | 5-generation-done | close | 0.9 | The brief wraps a word later. The success icon, the ✓ and the → arrows draw. |
| oral-instructor | 5-generation-failed | close | 1.0 | The brief wraps a word later. |
| oral-instructor | 5-generation-partial | close | 0.9 | As 5-generation-done. |
| oral-instructor | 5-generation-queued | close | 1.0 | The brief wraps a word later. |
| oral-instructor | 5-no-brief | close | 0.8 | None visible. |
| oral-instructor | 5-question-add | minor | 0.9 | As 5-question-editor, and "Minimum 10 characters" has a wider space after the 10. The type and difficulty dropdowns now draw. |
| oral-instructor | 5-question-added | close | 1.2 | As 5-question-editor. |
| oral-instructor | 5-question-delete | close | 1.1 | As 5-question-editor. |
| oral-instructor | 5-question-deleted | close | 0.9 | As 5-question-editor. |
| oral-instructor | 5-question-edit-error | close | 0.7 | As 5-question-editor. |
| oral-instructor | 5-question-editing | close | 0.8 | As 5-question-editor. |
| oral-instructor | 5-question-editor | minor | 0.8 | The ⏱ before each time limit is monochrome and larger (a known limit), and the space after it lands inside the time: "⏱180 m" for "⏱ 180m". |
| oral-instructor | 5-question-save-failed | close | 0.7 | As 5-question-editor. |
| oral-instructor | 5-question-saved | close | 1.0 | As 5-question-editor. |
| oral-instructor | 5-questions-editable | close | 1.1 | As 5-question-editor. |
| oral-instructor | 5-questions-empty | close | 0.2 | None visible. |
| oral-instructor | 6-all-evaluated | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-all-submitted | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-evaluate-failed | close | 1.5 | As 6-monitor. |
| oral-instructor | 6-evaluating | close | 1.3 | As 6-monitor. |
| oral-instructor | 6-invite-modal | close | 1.0 | As 6-monitor behind the dialog. The email body keeps its blank lines and the Subject field's ring has its gap; the textarea's resize grip is missing. |
| oral-instructor | 6-invite-not-emailed | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-invite-resent | noticeable | 4.5 | New since the converter fixes (1.4 before). In Jordan Okafor's row, Copy Link drops to a second line, so the row is taller, every row below moves down, and the "In Progress" text sits below its pill. The wrap is already in the captured payload: there is a 31px gap after "Invite sent ✓" where the page has 8px, and the space before the ✓ is gone. That points at the new symbol-run span. Otherwise as 6-monitor. |
| oral-instructor | 6-invites-failed | close | 1.0 | As 6-invite-modal. |
| oral-instructor | 6-invites-partial | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-invites-sent | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-link-copied | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-monitor | minor | 1.4 | The progress labels don't wrap ("4 / 4 answered100%"), the "Not Started" pills are one rounded blob where the page wraps them in two pieces (both known limits), and "All Status" sits about 12px right of the page's. The dropdown, search icon and stepper ticks match. |
| oral-instructor | 6-monitor-empty | close | 0.8 | "All Status" sits about 12px right of the page's. |
| oral-instructor | 6-monitor-no-match | close | 0.9 | As 6-monitor-empty. The focused search field's ring has its gap. |
| oral-instructor | 6-reminder-failed | close | 1.3 | As 6-monitor. |
| oral-instructor | 6-reminder-sent | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-resend-failed | close | 1.4 | As 6-monitor. |
| oral-instructor | 7-answer-open | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-distribution | close | 1.3 | As 7-results, and the agreement note wraps a word later. |
| oral-instructor | 7-flagged | close | 1.3 | As 7-results. |
| oral-instructor | 7-footage-gaps | close | 0.5 | As 7-student-result. |
| oral-instructor | 7-human-score | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-human-score-error | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-human-score-saved | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-no-footage | close | 0.5 | As 7-student-result. |
| oral-instructor | 7-no-report | close | 1.1 | As 7-results. |
| oral-instructor | 7-no-results | close | 1.2 | None visible beyond sub-pixel text offsets in the stat cards. |
| oral-instructor | 7-override | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-override-error | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-override-failed | close | 1.1 | As 7-student-result. |
| oral-instructor | 7-override-saved | close | 1.0 | As 7-student-result. |
| oral-instructor | 7-pdf-failed | noticeable | 1.6 | The "Request failed with status code 500" toast is missing. It isn't in the captured payload either, so the capture missed it (screen-set timing), not the converter. Otherwise as 7-results. |
| oral-instructor | 7-report-failed | close | 1.2 | As 7-results. |
| oral-instructor | 7-report-generated | close | 1.4 | As 7-results. |
| oral-instructor | 7-results | minor | 1.3 | The scores have odd spacing ("27.3 /30 (91 %)"). The arrows after each View now draw. |
| oral-instructor | 7-student-result | close | 0.5 | Truncated question text can end a few characters earlier. The chevrons match. |
| oral-instructor | 7-student-result-error | close | 0.0 | None visible. |
| oral-instructor | 8-release-confirm | close | 1.5 | As 7-results. |
| oral-instructor | 8-release-failed | close | 1.4 | As 7-results. |
| oral-instructor | 8-released | close | 1.4 | As 7-results. |
| oral-instructor | 8-released-warning | close | 1.4 | As 7-results. |
| oral-instructor | 9-assessment-error | close | 0.0 | None visible. |
| oral-instructor | 9-crash | close | 0.1 | None visible. |
| oral-instructor | 9-list-error | close | 0.2 | None visible. |
| oral-instructor | 9-offline | close | 0.4 | None visible. |
| oral-instructor | 9-role-failed | close | 1.0 | As 9-role-granted. |
| oral-instructor | 9-role-granted | close | 1.0 | "Instructor ✓" loses its space ("Instructor✓"); otherwise only sub-pixel text offsets in the user rows. |
| oral-instructor | 9-settings | close | 0.8 | As 9-role-granted. |
| oral-instructor | 9-settings-empty | close | 0.5 | None visible. |
| oral-instructor | 9-settings-error | close | 0.5 | None visible. |
| oral-instructor | 9-settings-loading | close | 0.5 | As 1-invite-checking on oral-student: the spinner is a full circle instead of a partial arc: it is a CSS border with only the top side coloured, and the converter colours the whole border. |

## Known limits

These can't be fixed in `capture.mjs`, or weren't this round.

- **Text is drawn in Figma's layout until edited.** Each glyph now sits where Chrome drew it, so line breaks, tabular digits and runs that start mid-line match the page. Editing a text layer in Figma lays it out again with Figma's own metrics, which can break a line in a different place.
- **Waiting timers are stopped.** Once the page has settled, the page's pending timers of a second or more, and all its intervals, are cancelled, so a state that times out (a toast, "Invite sent ✓") stays for the layers. A screen whose state only arrives on such a timer after that point is captured without it.
- **Symbols are drawn from Noto.** ⏱ ✓ → and the like come from Noto Sans Symbols or Noto Sans Symbols 2, scaled to the width Chrome gave them, so their shape differs a little from the fallback font Chrome used. None of the oral screens shows a colour emoji; a page that does would get Noto's one-colour glyph.
- **Ligatures that change the glyph count.** Shaping is redrawn where it keeps one glyph per character (Fira Code's `<=`, `!=`, `->`). A ligature that merges characters into one glyph (an `fi` ligature) still draws as its separate characters.
- **Native controls are drawn, not captured.** The select, radio, checkbox, date and audio layers are drawings of Chrome's controls, not the controls themselves: a styled `appearance: none` select keeps only its text, and the audio bar is a simplified player.
- **Dates use the computer's locale.** Chrome writes a date field's format in the computer's locale, and the overlay takes it from Node's, so it's right on the machine that captures, not on one whose Node and Chrome locales differ.
- **Auto-layout text sits up to 0.5px off.** Figma lays out the children of auto-layout frames itself on paste and puts some on half pixels, so their text can't be moved. Seen in table cells and chips.
- **One font per text layer, outside the symbol blocks.** Symbols get a Noto font of their own (see above), but other characters the font lacks still get no fallback: 中文 on Wikipedia is drawn as the first glyph the converter drew, or left out.
- **Variable-font optical size.** The converter lays text out in a fixed instance: Google Sans Flex at opsz 18, and Inter's text cut. Chrome picks the optical size from the font size, so at display sizes the text is wider or narrower than on the page. Seen on the Tailwind hero and the Google Fonts body text.
- **Transforms.**
  - Rotated elements that have children are drawn unrotated at their enlarged box (Tailwind's book cover and 3D card). A rotated icon button is worse: its unrotated icon is also squeezed into the rotated box.
  - Scales on elements that hold images or SVG aren't redrawn ("Sort by" on Google Fonts is inside an element that holds an SVG).
- **CSS generated content.** `counter()`, `open-quote` and `close-quote` can't be read from the page. So code line numbers (Tailwind), backlink letters and quote marks (Wikipedia) are missing. `header::after` on Wikipedia moves the layout when copied, so it's left out.
- **Masks.**
  - Masks made of several layers, and radial masks, are left out. Figma masks take one layer. A glow made of a 9-layer `::before` mask comes out as a thin line or not at all.
  - An SVG `mask=` is dropped, on a path (the V in the Google Fonts footer logo) or a `<foreignObject>` (masked progress rings come out as squares of gradient; a set's `before` can redraw them as plain circles).
- **Figma can't draw these:**
  - tiled or repeating gradients (MUI LinearProgress buffer dots, the Tailwind gutter hatching);
  - `hue-rotate`, `brightness` and `saturate` filters on anything but images and SVG shapes;
  - large blurs with negative spread, which Figma draws a little darker (MUI elevation 16 and 24);
  - slivers under a pixel wide, which Chrome antialiases into a visible edge (the 1px ends of progress bars).

  Animations are captured as one frozen frame.
- **Figma's import ignores some styles it's sent** (10 Dec 2026, on a test page through the snapshot): `text-shadow`, and `mix-blend-mode` (`multiply` drew as normal). The values are in the snapshot; Figma drops them.
- **Web fonts Figma doesn't have** (Stripe's Söhne, react.dev's Optimistic, MDN's code font) are drawn in a stand-in, which is wider or narrower, so inline code and links shift along their line (react.dev, MDN). The snapshot can't carry a font file.
- **Frames inside web components** stay grey boxes (MDN's live example). The screenshot that draws a frame only reaches the page's own elements.
- **CSS border triangles** (GitHub's dropdown carets, a box with three transparent borders) are missing in the snapshot's paste.
- **A radial mask on a parent of a screenshot canvas** isn't applied to the screenshot (Stripe's developers wave keeps hard edges).
- **CSS `clip: rect()`** isn't read, so a picture cut by it shows whole (Tailwind's dark-mode demo, 13 Nov 2026).
- **Native browser parts** such as the resize grip of a `resize`-able box have no layer.
- **Vector holes.** The converter's vector network loses the hole in some paths (the Tailwind GitHub icon).
- **FILL 1 Material Symbols.** fontkit ignores the substitution that swaps in the filled glyph shapes, so two icons on Google Fonts 2 have the outlined shape.
- **Ellipsis in the MUI data grid.** Page Title cells run to the column edge without "…" (mui-dashboard). Also on Tailwind 3, where the first three highlights show only their "g": the layers hold all 8 glyphs, so Figma is clipping them. The cause isn't known yet.
- **Truncated text** is laid out again by Figma with its own truncation, sometimes as soon as it's pasted. So a cell can end a letter or two later than on the page, and a clamped paragraph's "…" follows Figma's line breaks.
- **Text without derived glyph data** makes Figma silently reject the whole paste. No payload this round had any.
- **Renders taller than 32,768px** come back scaled down. `get_screenshot` rendered Wikipedia 1-article at 1051x32768, not 1440x44928, so it was compared at 0.73x.
- **Pastes can take over 2 minutes to appear.** A 13MB paste of 32 frames took that long this round. Poll for at least 3 minutes before you decide a paste failed. When you look for new frames, compare by exact name or against the list of ids that were already there. New ids share the old ones' prefix, and that's how pastes this round were wrongly counted as failed. One paste really was lost: it came straight after a `use_figma` call. In the second pass, the first paste of each new site was lost too, and the second landed within a minute. The final batch of 14 frames, pasted 20 seconds after the last `use_figma` call, landed within 2 minutes.

### Boxed arrows, a tick drawn as "v", and a lost strike-through (15 Nov 2026, fixed)

lofting.dev's home page, in its Figma copy:

- Each "→" in the page-to-clipboard diagram sat in a white box, and the "See all three close up →" button was wider. The symbol pass wrapped each arrow in a `<span>`, which the page's own `.flow span` and `a.button span` rules then styled. The wrapper is now a `figma-symbol` element, which no page rule matches.
- The table's ticks drew as "v". They are `::before` content, which the symbol pass (text nodes only) never saw. A pseudo-element made only of symbols now gets the symbol family as well.
- "Our server" lost its line. The converter knows underline only (`cssToFigmaTextDecorationMap`). `page.mjs` now sets `STRIKETHROUGH` and draws the line itself, one rect a line.

Left as they are: dashed borders paste solid (the converter's own choice, see `parseUniformDashPattern`), and apostrophes in Bricolage Grotesque headings sit tight.

### A confirm opened from a side sheet drew at the sheet's foot (15 Nov 2026, fixed)

The oral instructor app's "Start their attempt over?" dialog, opened from the student panel (state `student-panel-reset-confirm`), pasted at 1000, 648, the panel's lower corner, with no dim behind it; the page has it centred (diff.py mean 20.4). Both are modal `<dialog>`s, the confirm inside the panel. `liftDialogs` moved the panel to the body first, which took the confirm out of the browser's top layer, and only then measured the confirm. It now measures every dialog, and reads its `::backdrop`, before moving any. Recaptured, the frame's mean is 0.6. The extension picks the fix up at its next build.

### An Expo web app pasted in stand-in fonts with blank icons (15 Nov 2026, fixed)

The Ladder phone app's Expo web build (18 screens, RA-Work's Ladder page) pasted with 907 of 933 text layers in missing fonts: headings in a thin, spaced-out stand-in for Mochiy Pop One, and every Ionicons and MaterialCommunityIcons icon blank. Expo loads fonts under private names (`Inter_700Bold`, `MochiyPopOne_400Regular`, `ionicons`), and its dev server puts the file name in the query (`/assets/?unstable_path=…/Inter_700Bold.ttf`). `capture.mjs` keyed each font by its URL's path, which is just `/assets/`, so every file landed under "" and `prepare()` (which keys a `@font-face` by its src's last segment) found none. It now keys each font both ways. `ICON_FONT` also lacked the lower-case names Expo web gives the icon sets on the page (`ionicons`, `material-community`, `material`, `feather`, `entypo`, `evilicons`, `foundation`); they're added. Recaptured, every icon is a vector and no text misses a font.

Left as they are: text React Native Web draws in the system font (inactive tab labels) arrives as `-apple-system`, which Figma lacks; those were set to SF Pro by hand after the paste. Long screens drift a few pixels per section against the page as Inter's line heights round differently, so diff.py means run 4 to 12 on the tallest (16-settings) with nothing out of place in the strips.
