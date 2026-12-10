# Lofting: privacy policy

Last updated 6 December 2026.

Lofting is a browser extension, for Chrome and Firefox, that copies the page you're on to your clipboard as Figma layers.

**What it reads.** When you click its button, it reads the page in that tab: its text, layout, styles, pictures and
fonts. To do that it fetches the page's own stylesheets, fonts and pictures again, from the same addresses the page
loaded them from, and reads some pictures from your browser's cache. It reads nothing from any other tab, and nothing
until you click.

**The whole site, if you choose it.** "Copy the whole site", in the button's right-click menu or offered after you copy
a second page from one site, first asks your permission to open that site's pages. Once you allow it, it reads the
site's list of pages (its sitemap) or the links on the page you're on, and downloads each of those pages' HTML, as your
browser would, to show you a small preview of each, drawn without running the page's scripts. Then it opens the pages
you pick, one after another in the same tab, reads each as above, and takes the tab back to the page you were on. It
opens no other site. You can remove that permission in the extension's settings.

**Where it goes.** Only to your clipboard. Nothing from the page is sent to its developer. The only things from it
sent anywhere else are the component names and font names described below.

**Anonymous counts.** After each capture, the extension sends lofting.dev one count: whether the capture worked or what
kind of error stopped it, how many layers it made, for the whole site how many pages, how many components it recognised and how many pasted as your
library's, which UI libraries it recognised (such as MUI), whether the Mac helper is installed, how long it took, and
the extension's version and browser. It never sends the page's address, its title or anything on it, and nothing that
tells one person from another. lofting.dev keeps each count with the day it arrived, not the address it came from.
Turn the counts off in the extension's options. In Firefox they are Firefox's own "technical and interaction data"
choice, which you can turn off when you install the extension or later in its permissions.

**Your Figma libraries.** When the page has components from a UI library it recognises (MUI, Ant Design, Bootstrap,
Mantine, shadcn/ui, Chakra), it asks figma.com, as you, signed in in this browser, which of your Figma libraries has
components of those names ("Button", "Chip"), and reads those components' variants. It sends Figma those names and
nothing else from the page, and keeps what it read of each component in the browser's local storage, so it reads it
once.

**A Figma library you link, if you choose one.** In the options you can give it a link to a Figma library file and a Figma
access token. It uses the token once, to read that file's component names and properties from Figma's API
(api.figma.com), and doesn't keep the token. It keeps the list of components in the browser's local storage until you
choose "Stop using it".

**What it keeps.** Besides a chosen library's component list, and your choice if you turn the counts off: while a capture is running, it notes the tab's number in the browser's session storage, so it can tell
you if the capture stopped part way. That note is deleted when the capture ends, and the browser clears it when it
closes. It also counts, in the same session storage, how many pages you've copied from each site, by the site's name
alone (example.com), so that after a second page from one site it can offer to copy the whole site; the browser clears
that when it closes too. In local storage it counts the pages you've copied, up to three, so that once, after the
third, it can ask you to rate it in the store. That pop-up links to Lofting's reviews on chromewebstore.google.com or
addons.mozilla.org, which open only if you click the link. Nothing else is stored.

**Your clipboard.** The copy replaces what was on your clipboard, as any copy does.

**The helper for Mac, if you install it.** The options page offers a small helper program you can install yourself. After
a capture it removes, from that copy on your clipboard, the note Chrome adds saying which page the copy came from, so
Figma's desktop app accepts your library's components. It runs only when the extension asks it to, reads nothing else,
keeps nothing and sends nothing anywhere. Run its installer with `--remove` to take it off.

**Fonts, with the helper and a library.** When the helper is installed and your library's components can go into the
copy, the extension builds the layers itself, and for that it downloads the fonts the page's text uses from Fontsource,
a free copy of Google Fonts, at cdn.jsdelivr.net. It asks for each font by its family name and weight ("Roboto", 700),
and sends nothing else from the page.

**The command line and MCP server.** Lofting also comes as `npx lofting`, a command line and MCP server for AI tools. It
sends no counts or other data anywhere. It opens the page you name, or that site's pages with `--site`, in Chrome on your
computer, and the copy stays there.

**This website.** lofting.dev counts its visits with Cloudflare Web Analytics, which sets no cookies and doesn't follow
you to other sites. Its home page has a demo film from YouTube. The page loads nothing from YouTube until you press
play; then the film plays from youtube-nocookie.com, YouTube's privacy-enhanced mode, and YouTube's own privacy policy
applies to it.

Lofting is not affiliated with Figma.

**Contact.** Questions: hello@lofting.dev
