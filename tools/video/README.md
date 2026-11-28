# Lofting demo film

A 31-second film of what Lofting does, for the website, the Chrome and Firefox stores, Product Hunt and Reddit. It is
built in [Remotion](https://www.remotion.dev) from real footage: the extension copying MUI's dashboard template and
Tailwind's whole site, and those copies pasted into Figma. Its techniques (a camera over screenshots, patches, a beat
sheet, motion tokens, legibility and timing tests, a contact sheet) come from the Remotion films in gtm-tooling; none of
that repo's pictures, fonts or music are here.

Remotion is free for individuals and for companies of up to 3 people, which covers this personal project
(https://www.remotion.dev/license).

## Commands

```bash
cd tools/video
npm ci
npm test                      # beat sheet, caption timing and size, text size on screen, camera speed, colour, copy
npm run typecheck
npm run dev                   # Remotion Studio (run `npm run audio` first, for the sound)
npm run deliver               # sound, both MP4s, two posters and a contact sheet -> ../../out/video/
npm run stills -- Demo-1x1 100,300,500   # any frames, as a contact sheet in ../../out/video/
node scripts/framediff.mjs ../../out/video/lofting-demo-16x9.mp4   # the biggest frame-to-frame changes, to find jumps
```

Compositions: `Demo-16x9` (1920x1080) and `Demo-1x1` (1080x1080), from one scene tree. The deliver script renders one
cut at a time with `--concurrency=2`, as this Mac has 8 GB.

## Layout

| Path | Holds |
|---|---|
| `src/timeline.ts` | The beat sheet, the captions and every named moment, in 30fps frames |
| `src/footage.ts` | The footage files, where things are in them, and the camera's keys per beat |
| `src/camera.ts` | The camera: a rect of footage to keep in view, eased between keys, fitted into the window |
| `src/Film.tsx` | The film: the window, a scene per beat, captions, pointer, end card |
| `src/ui.tsx`, `src/tokens.ts`, `src/fonts.ts`, `src/layouts.ts` | Pieces, the site's colours and type, motion curves, and each cut's layout |
| `scripts/audio.ts` | The sound, synthesised from code (no samples) on the film's own moments |
| `scripts/footage.mjs` | Shoots the browser footage with the real extension |
| `scripts/figma-shots.mjs` | Turns the Figma screenshots into footage, painting over the account avatar |
| `public/footage/` | The footage (all under 400 KB, so it is committed) |
| `public/fonts/` | Bricolage Grotesque and IBM Plex Sans, the site's typefaces (SIL Open Font License) |

## Footage

All real, all public pages; nothing from any employer's product.

1. **Browser:** `npm run footage` loads the extension unpacked in Playwright's Chromium (as `tools/capture/check-states.mjs`
   does), screenshots MUI's dashboard template at 2x, clicks the toolbar button through the worker's `run()` and
   screenshots the page with the extension's own "Copied" notice. Then it opens the toolbar pop-up (`status.html`)
   offering Tailwind's whole site, clicks its button, screenshots the chooser (`choose.html`) once the previews draw, and
   copies the 8 pages. It keeps both copies in `../../out/video/paste/` for Figma. An unpacked copy sends no usage counts.
2. **Figma, by hand through `~/.claude/scripts/cdp.py` in the debug Chrome** (28 Nov 2026), on a temporary page named
   Video in the Lofting demo file, deleted afterwards. Every shot is `cdp.py ... --size 1600x1000 'shot fig-<name>.png'`:
   - `fig-empty`: the empty Video page. `fig-landed`: after clicking the canvas and `paste out/video/paste/mui.html`.
     The paste was checked against the page with `tools/capture/diff.py`: mean 2.7, no band over 12.
   - `fig-layers`: the layers panel dragged wider, and the "Get the discount" text deep-selected (a cmd+click sent over
     `cdp.py pipe`), which opens the tree down to it.
   - `fig-text`, `fig-edited`: "Overview" deep-selected, zoomed to it and set to 150%, then Enter, cmd+A, typed
     "Edited in Figma".
   - `fig-site`, `fig-site-near`: the MUI frame hidden, `paste out/video/paste/tailwind.html` (31 MB, one frame
     holding a frame per page), zoomed to fit with the page list open, then at 11% on the tops of the pages.
   - `node scripts/figma-shots.mjs <folder of fig-*.png>` writes them to `public/footage/`.

The file sits in a workplace Figma team's drafts, so the shots were checked for any team name before use: the editor
shows only "Drafts".

## Beat sheet

30fps, 930 frames, 31 seconds. Captions are the only words, so it works with the sound off.

| Frames | Caption | Footage |
|---|---|---|
| 0-150 | Click Lofting on any web page. / The whole page is copied. | MUI's dashboard in a browser; the pointer clicks Lofting's button, the badge works, the extension's own "Copied" notice lands |
| 150-255 | Paste into Figma. | Figma's empty canvas, a ⌘ V key, the frame lands (1440x1798, the inner panel grown out) |
| 255-375 | Real layers, named after their components. | The layers panel: Paper / elevation, Card, Button / contained ringed one after another |
| 375-480 | Every word is editable text. | "Overview" selected, typed over with "Edited in Figma" |
| 480-585 | Or copy the **whole site**. | tailwindcss.com; the toolbar pop-up offers the whole site, the pointer takes it |
| 585-690 | Pick the pages you want. | The chooser: Tailwind's 8 kinds of page rise in; the pointer clicks "Copy 8 pages" |
| 690-810 | Each page lands as its own frame. | Figma: the page list named by address, then the tops of the pages side by side |
| 810-930 | (end card) | Lofting's icon, "Lofting", "Free for Chrome and Firefox", lofting.dev; the last 2 seconds hold still |
