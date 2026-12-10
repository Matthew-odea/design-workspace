# Chrome Web Store listing

What to paste into the Web Store's developer dashboard for each field. The privacy policy is `privacy.md`, which needs
to be hosted at a public URL first; the dashboard asks for the link.

## Name

Lofting for Figma: copy any website

Lofting is the product's name (Matt, 14 Nov 2026), chosen so it can grow past capture; the site will be lofting.dev.
Figma's trademark guidelines say not to put "Figma" in a product name or domain, and allow saying a product is "for
Figma" (https://www.figma.com/using-the-figma-brand/), so the name leaves it out and the description says what it
works with. The extension is called plain "Lofting" for now (Matt, 15 Nov 2026); that may change if more products
are added. From 0.3.2 (9 Dec 2026, Matt asked for search words in the store name) it is "Lofting for Figma: copy
any website", the "for Figma" form Figma's guidelines allow; the toolbar button still says plain "Lofting". The description's last line says it isn't Figma's.

## Short description (132 characters at most)

Copy a web page, or a whole site, into Figma as editable layers. Click the button, then paste into Figma.

## Description

Lofting copies the page you're on as editable layers: frames, text you can edit, pictures and icons, named
after the page's own components where it can tell (MUI's buttons come out as "Button / contained").

1. Open the page you want and click the Lofting button.
2. Wait for the tick on the button, or "Copied" on the page.
3. Switch to Figma, in the browser or the desktop app, and press Cmd+V (Ctrl+V on Windows).

It takes the whole page, not just the part on screen, including panels that scroll inside the page. Before it copies,
it scrolls down the page once so pictures that load late are there, and it stops animations where they are. Password
fields come out as dots. It works on pages you're logged in to and on sites running on your own computer (localhost).
Your view of the page stays where it was while it works.

To copy one part of the page, right-click the Lofting button, choose "Copy part of the page" and click the part you
want. In Chrome, the same menu copies the page at a phone, tablet, laptop or desktop width, or in light or dark mode,
without changing your window. Alt+Shift+L (Option+Shift+L on a Mac) copies the page without the mouse, so menus you
have open stay open.

To copy a whole site, right-click the Lofting button and choose "Copy the whole site", or say yes when it offers, after
you copy a second page from one site. It asks to open that site's pages, then shows them, one of each kind, with a
preview and how long they'll take, for you to pick from. The pages you pick paste as one: a frame per page, side by
side, named by its address.

While it captures, Chrome shows "Lofting started debugging this browser". The extension uses Chrome's
debugger to take the screenshots and sizes it needs, and only while it captures.

The capture changes the page, so reload the tab before you use it again. Clicking Lofting again on the same tab reloads
it for you and copies it afresh.

The copy goes to your clipboard and nowhere else. The extension sends one anonymous count for each capture (whether it
worked, how many layers, which UI library), never the page's address or anything on it; turn it off in its options.

## Category

Tools (or Developer Tools)

## Single purpose

Copy the current page to the clipboard as editable Figma layers.

## Permission justifications

- **activeTab:** reads the tab you clicked the button on, and only that tab, to capture it.
- **scripting:** runs the capture's code in that tab, to read its layout, text, styles and pictures.
- **debugger:** Chrome's debugger is the only way an extension can (1) enlarge the page's viewport so a panel that scrolls
  inside the page shows in full, (2) screenshot a picture drawn with a mask, which can't be copied any other way,
  (3) read a picture from another site that won't let the page read it, from the browser's own cache, and (4) take a
  picture of the window to show over the page while it captures, so the view doesn't jump. It's attached only during
  a capture and detached straight after.
- **clipboardWrite:** puts the captured layers on the clipboard, for pasting into Figma.
- **system.memory:** checks free memory before enlarging the viewport, so a long page can't run the computer out of
  memory; it stops early and says so instead.
- **storage:** keeps the component list of a Figma library the reader chose in the options, and remembers, for the
  browser session only, which tabs are mid-capture, so if Chrome stops the extension part way it can say so on that tab,
  and whether the reader turned off the anonymous counts; and, for the browser session only, how many pages were copied
  from each site (its name only), to offer the whole site after the second; and how many pages have been copied, up to
  three, to ask once for a rating.
- **nativeMessaging:** talks to an optional helper on the reader's Mac, which they install themselves from the options
  page. After a capture it removes the mark Chrome puts on every copy saying which page it came from, because Figma's
  desktop app ignores a copy with that mark when it holds a library's components. It changes nothing else, and only
  a copy the extension just made. Without the helper the extension works as before.
- **contextMenus:** adds "Copy the whole site", "Copy part of the page" and, in Chrome, copying at another width or in
  light or dark mode to the toolbar button's right-click menu.
- **Optional access to any http or https site, asked for one site at a time:** when the reader chooses "Copy the whole
  site", the extension asks for that one site only, to read its sitemap, download its pages' HTML for the previews the
  reader picks from, and open the pages picked in the same tab to capture them. Nothing is asked for until then, and no other site is opened.
- **www.figma.com:** finds, in the reader's own signed-in Figma, the library whose components match the page's
  (MUI, Ant Design, Bootstrap, Mantine, shadcn/ui, Chakra), so they paste as that library's components. It sends only
  component names ("Button").
- **api.figma.com (optional, asked for in the options):** reads the component names and properties of a Figma library
  the reader links to, with their own access token, so MUI components paste as that library's components.

## Data use (the dashboard's privacy practices form)

- Collects: website content, read from the tab you choose, to make the copy. It goes to your clipboard only.
- Sold, transferred or used for anything else: no.
- Remote code: none. Every script ships in the package.

## Screenshots (1280x800)

Drafts taken 14 Nov 2026, both of MUI's public dashboard template, for Matt to accept or retake:

- `screenshot-1-copied.png`: the page with "Copied. Paste into Figma with Cmd+V." showing. It is the page only, so the
  extension's toolbar button isn't in it.
- `screenshot-2-pasted.png`: the same page pasted in Figma in the browser, in a scratch file ("Lofting demo",
  in Matt's Figma drafts), with the layers panel open on its named layers.

## Small promo tile (440x280)

`promo-tile.png`, rendered from `promo-tile.html` (the command is at its top): the icon, the name and one line on the
site's yellow. The store requires it.

## Firefox Add-ons

Submitted 15 Nov 2026 as https://addons.mozilla.org/en-US/firefox/addon/lofting/ (desktop only, All Rights Reserved,
Web Development), with the privacy policy pasted as text, which is what that form takes. The notes to reviewers
explain the innerHTML warnings: the capture rewrites the clicked tab's icons and form controls so Figma can draw them.

The same listing text works, with two changes: in Firefox, say that a panel that scrolls inside the page is cut off
where it ends on screen, as Firefox doesn't let extensions enlarge the page; and leave out copying at another width or
in light or dark mode, which need Chrome's debugger. Upload `out/lofting-capture-<version>-firefox.zip`
(made by `node extension/pack.mjs`); it declares the anonymous counts as optional "technical and interaction data"
(`data_collection_permissions`), which Firefox lets the reader turn off when installing, and the extension sends
nothing unless it's on. Mozilla asks for the source of `capture.js`, which is bundled: give it this folder and
`../page.mjs`, `../snapshot.mjs` and `../fonts.mjs`, built with `node extension/build.mjs`.
