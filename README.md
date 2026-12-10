# Lofting

Lofting copies a web page, or a whole site, into Figma as layers you can edit: frames, real text, images and icons. Where it can tell, layers are named after the page's UI components, so an MUI button comes out as "Button / contained". It knows MUI, shadcn/ui, Ant Design, Bootstrap, Mantine and Chakra.

It's free, with no account and no page limit. Site: https://lofting.dev

## Get it

- **Chrome:** https://chromewebstore.google.com/detail/bmjakekghfkgkamicoldfpnbkopfdfli
- **Firefox:** https://addons.mozilla.org/en-US/firefox/addon/lofting/
- **Command line and MCP server:** `npx lofting <url>`, or `npx lofting mcp` for Claude, Cursor and other AI tools. Its own README is in [tools/capture/cli](tools/capture/cli/README.md).

With the extension, open a page, click the Lofting button, wait for the tick, then paste into Figma with Cmd+V (Ctrl+V on Windows). It works on pages behind a login, because it copies the tab you already have open. To copy several pages of one site, right-click the button and choose Copy the whole site.

## What's in this repo

- `tools/capture/` turns a live page into Figma layers. The code that runs in the page is in `page.mjs`, and the extension, the command line and the scripts here all share it.
  - `extension/` is the Chrome and Firefox extension.
  - `cli/` is the `lofting` npm package.
  - `QA.md` records how close each tested site comes out, and what can't be fixed.
- `site/` is lofting.dev, including its privacy policy.
- `tools/video/` is the demo film, made in Remotion from real footage.
- `tools/design-system/` has scripts that build a design system in Figma.
- `tools/figma-playbook.md` covers checking a paste against its page, and Figma's quirks.
- `plan.md` is what's being worked on next. `CLAUDE.md` is the detailed map of the repo.

## Run it from source

You need Node (tested on 23.10; the npm package needs 20 or later).

```bash
cd tools/capture
npm ci && npx playwright install chromium

node extension/build.mjs                      # then load tools/capture/extension unpacked in chrome://extensions
node capture.mjs https://example.com example  # one page, saved to out/example.html and .png
node copy.mjs out/example.html                # onto the clipboard, ready to paste into Figma
```

`copy.mjs` and saved logins need macOS.

## What it can't do

There's no Safari version. In Firefox, a panel that scrolls inside the page is cut off where it ends on screen, because Firefox doesn't let extensions resize the viewport. Rotated elements paste unrotated, and animations paste as one frozen frame. The extension rewrites the page while it captures, so reload the page afterwards. The full list is under "Known limits" in `tools/capture/QA.md`.

## Privacy

The copy is built in your browser and goes only to your clipboard. The extension sends one anonymous count per capture, which you can turn off. The command line sends nothing. The details are at https://lofting.dev/privacy/.

## Licence

Free to use. All rights reserved: no licence is granted to copy, change or redistribute the code. The terms are in [LICENSE](LICENSE), and the npm package carries the same in [tools/capture/cli/LICENSE](tools/capture/cli/LICENSE). Lofting is not affiliated with Figma.
