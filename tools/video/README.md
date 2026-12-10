# Lofting demo film

A 28.5-second film of what Lofting does, for the website, the Chrome and Firefox stores, Product Hunt and Reddit. It is
built in [Remotion](https://www.remotion.dev) from real footage: the extension copying MUI's dashboard template and
Tailwind's whole site, those copies pasted into Figma, and the `lofting` command line copying MUI's dashboard. It opens
on the selling points, holds the camera still and cuts on the beat of a drum-machine track made in code. Its techniques (a camera over screenshots, patches, a beat
sheet, motion tokens, legibility and timing tests, a contact sheet) come from the Remotion films in gtm-tooling; none of
that repo's pictures, fonts or music are here.

Remotion is free for individuals and for companies of up to 3 people, which covers this personal project
(https://www.remotion.dev/license).

## Commands

```bash
cd tools/video
npm ci
npm test                      # beat sheet on the music's grid, captions, text size, camera stillness, colour, loudness meter
npm run typecheck
npm run dev                   # Remotion Studio (run `npm run audio` first, for the sound)
npm run deliver               # sound, both MP4s, two posters and a contact sheet -> ../../out/video/
npm run deliver:howto         # the how-to: its sound, lofting-howto-16x9.mp4, its thumbnail and a contact sheet -> ../../out/video/
npm run deliver:howto-short   # the how-to's YouTube Short: its sound, lofting-howto-short.mp4 and a contact sheet -> ../../out/video/
npm run stills -- Demo-1x1 100,300,500   # any frames, as a contact sheet in ../../out/video/
node scripts/framediff.mjs ../../out/video/lofting-demo-16x9.mp4            # the biggest frame-to-frame changes, to find jumps
node scripts/framediff.mjs ../../out/video/lofting-demo-16x9.mp4 --static   # fails on any still stretch over 0.7 s before the end card
npx tsx scripts/sound-check.ts ../../out/video/lofting-demo-16x9.mp4        # loudness, peak, the kick against the beat grid and the cuts, and a picture
npx tsx scripts/sync-check.ts                 # renders 3 s small and fails if Remotion puts the sound more than 2 ms off time
```

Compositions: `Demo-16x9` (1920x1080) and `Demo-1x1` (1080x1080), from one scene tree; `HowTo-16x9` and its thumbnail
`HowTo-thumb` (1280x720), and its YouTube Short `HowTo-9x16` (1080x1920), below. The deliver script renders one
cut at a time with `--concurrency=2`, as this Mac has 8 GB, with the sound as AAC. Remotion needs to be 4.0.530 or
later: older versions dropped the AAC encoder's start-up delay, so the sound played 42.7 ms late and every beat landed
late (`scripts/sync-check.ts` catches it). It runs the still-stretch and sound checks on the result and draws `out/video/lofting-demo-sound.png` (waveform over spectrogram, beat grid and cuts marked).

## Layout

| Path | Holds |
|---|---|
| `src/timeline.ts` | The beat sheet on a 120 bpm grid, the selling points, captions, background colours and every named moment, in 30fps frames |
| `src/footage.ts` | The footage files, where things are in them, each beat's shots, and the command line's real output |
| `src/camera.ts` | The camera: still on each shot, cuts between them, one slow push-in allowed |
| `src/Film.tsx` | The film: the intro, the window, a scene per beat, the terminal, captions, pointer, end card |
| `src/ui.tsx`, `src/tokens.ts`, `src/fonts.ts`, `src/layouts.ts` | Pieces, the site's colours and type, motion curves, and each cut's layout |
| `src/howto.ts`, `src/HowToFilm.tsx` | The how-to's two cuts (16:9 and the 9:16 Short): each one's steps, the stretches of the demo each step plays or holds, and its layout; the how-to film and its thumbnail |
| `scripts/audio.ts` | The sound, synthesised from code (no samples) on the film's beat grid |
| `scripts/sound.ts`, `scripts/sound-check.ts` | WAV in and out and a BS.1770 loudness meter; the check on level, beat and cuts |
| `scripts/sync-check.ts` | The check that Remotion's render plays the sound on time |
| `scripts/footage.mjs` | Shoots the browser footage with the real extension |
| `scripts/figma-shots.mjs` | Turns the Figma screenshots into footage, painting over the account avatar |
| `public/footage/` | The footage (all under 400 KB, so it is committed) |
| `public/fonts/` | Bricolage Grotesque and IBM Plex Sans, the site's typefaces (SIL Open Font License) |

## Footage

All real, all public pages; nothing from any employer's product.

1. **Browser:** `npm run footage` loads the extension unpacked in Playwright's Chromium (as `tools/capture/check-states.mjs`
   does), screenshots MUI's dashboard template at 2x, clicks the toolbar button through the worker's `run()` and
   screenshots the page with the extension's own "Copied" notice (no longer in the film: its second line asks you to
   reload the tab). Then it opens the toolbar pop-up (`status.html`) offering Tailwind's whole site, keeps its offer and
   button alone as `popup-offer.png` (the line about reloading is left out the same way), clicks its button, screenshots
   the chooser (`choose.html`) once the previews draw, and copies the pages. Re-shot 28 Nov 2026 after the redirect fix
   (9b3548e): the chooser now has 7 kinds of page, with "Installing with Vite" once. It keeps both copies in
   `../../out/video/paste/` for Figma. An unpacked copy sends no usage counts.
2. **Figma, by hand through `~/.claude/scripts/cdp.py` in the debug Chrome** (28 Nov 2026), on a temporary page named
   Video in the Lofting demo file, deleted afterwards. Every shot is `cdp.py ... --size 1600x1000 'shot fig-<name>.png'`:
   - `fig-empty`: the empty Video page. `fig-landed`: after clicking the canvas and `paste out/video/paste/mui.html`.
     The paste was checked against the page with `tools/capture/diff.py`: mean 2.7, no band over 12.
   - `fig-layers`: the layers panel dragged wider, and the "Get the discount" text deep-selected (a cmd+click sent over
     `cdp.py pipe`), which opens the tree down to it.
   - `fig-text`, `fig-edited`: "Overview" deep-selected, zoomed to it and set to 150%, then Enter, cmd+A, typed
     "Edited in Figma".
   - `fig-site`, `fig-site-near` (re-shot 28 Nov 2026 from the 7-page copy, on a new Video page, deleted afterwards):
     `paste out/video/paste/tailwind.html` (30 MB, one frame holding a frame per page), shift+1 to fit, the frame's
     layers opened, Escape; then zoom 11% and the canvas scrolled to the tops of the pages. The tab was told the system
     is in light mode (`Emulation.setEmulatedMedia`), since Figma follows it and the other shots are light.
   - `node scripts/figma-shots.mjs <folder of fig-*.png>` writes them to `public/footage/`.
3. **Command line:** the built package, `node tools/capture/cli/dist/lofting.mjs <MUI dashboard address>` (what
   `npx lofting` runs), on 28 Nov 2026; its four lines of output are copied into `src/footage.ts` and typed out in a
   drawn terminal. `npx lofting` only works for others once the package is on npm.

The file sits in a workplace Figma team's drafts, so the shots were checked for any team name before use: the editor
shows only "Drafts".

## Beat sheet

30fps, 855 frames, 28.5 seconds, on a 120 bpm grid (a beat is 15 frames): every cut, click, selling point and caption
lands on a beat. The camera holds still in each shot and cuts; the one push-in is slow, on the tops of the pasted pages.
The background changes colour on each cut, through the site's yellow, blue, green and pink, easing over 12 frames.
Captions and the big words are the only words, so it works with the sound off.

| Frames | Background | On screen | Footage |
|---|---|---|---|
| 0-120 | yellow | Lofting / Web pages into Figma, as layers. Then, one a beat from f15: Free. No limit. Whole sites. Chrome and Firefox. Command line and MCP. | none |
| 120-210 | blue | Click Lofting: the whole page is copied. | MUI's dashboard; the pointer clicks Lofting's button (f150), the badge works and ticks; cut close on the ticked button (f165), ringed |
| 210-270 | green | Paste into Figma. | Figma's empty canvas, a ⌘ V key pressed on the beat (f225), the frame lands |
| 270-360 | pink | Real layers, named after their components. | The layers panel: AppBar, Paper, Card, Button / contained ringed a beat apart |
| 360-450 | yellow | Every word is editable text. | "Overview" selected on the beat, typed over with "Edited in Figma" |
| 450-510 | blue | Or copy the **whole site**. | tailwindcss.com; cut close as the pop-up offers the whole site (f465), the pointer takes it (f495) |
| 510-600 | green | Pick the pages you want. | The chooser: Tailwind's 7 kinds of page rise in; cut to the button (f555), the pointer clicks "Copy 7 pages" (f570) |
| 600-690 | pink | Each page lands as its own frame. | Figma: the page list named by address, ringed; cut (f645) to the tops of the pages, each ringed, slow push-in |
| 690-780 | yellow | Also a command line and MCP server. | A terminal: `npx lofting <MUI dashboard>` typed, Enter on the beat, its real output line by line, then `npx lofting mcp` |
| 780-855 | blue | (end card) | Lofting's icon and name, the five selling points as chips, lofting.dev and `npx lofting`; still from f813 (1.4 s) |

## Sound

`scripts/audio.ts`, all synthesised: a drum machine and a bassline at 120 bpm in A minor. A tight kick (a sine falling
from 150 to 48 Hz with a 3 ms click) on every beat, a clap of three noise bursts on the backbeat, closed hats in eighths
through the intro and sixteenths after, open hats on the off-beat from the whole-site section. The bass (a filtered saw
and sine, ducked under each kick) plays an eighth-note riff over A, F, C and G a bar each; in the intro it lands only with
each selling point. Two beats of rising snare roll lead into "Or copy the whole site." The end card gets one last kick,
clap and low A that dies away over about a second and a half. A quiet tick on each click. No pads, plucks, bells or
arpeggios. Mastered to -14 LUFS integrated (BS.1770, measured in code), sample peak -1.7 dBFS in the MP4s.

## How-to

"How to copy a website into Figma", a 65-second YouTube how-to made from the same footage. It plays the demo's footage
(`Film` with `footage`, no intro, captions or end card) a stretch at a time and holds on frames in between, so the camera
stays still and each step stays up for 5 to 7 seconds, long enough to read its caption twice. A numbered caption is the
only words, so it works with the sound off. It opens on a 3-second title card ("Free, with the Lofting extension for
Chrome and Firefox") and ends on the demo's end card for 4 seconds. Each step changes the background colour, as in the demo.

1. Add Lofting to Chrome or Firefox from its store page. (A card naming the two stores: there is no store footage.)
2. Open the page you want to copy. Pages behind a login work too. (MUI's dashboard.)
3. Click the Lofting button and wait for the tick.
4. In Figma, press ⌘V. On Windows it's Ctrl+V.
5. The page lands as a frame, with layers named after their components.
6. The text stays editable.
7. To copy more than one page, right-click the button and choose Copy the whole site. (The footage shows the pop-up's offer.)
8. Pick the pages you want from the previews.
9. Each page pastes as its own frame.
10. It also runs from a terminal: npx lofting followed by the address.

`npx tsx scripts/audio.ts howto` makes its sound: the demo's kick, clap and bass at the how-to's length, without the
selling-point stabs, the snare roll, the hats or the clicks, at -20 LUFS. The thumbnail is "Website → Figma" on the
site's yellow beside the MUI dashboard pasted into Figma. `src/__tests__/howto.test.ts` checks the steps are in order with
no gaps, each at least 4.5 seconds, the whole under 70, and every caption fits above the window at the size floor.

### The Short

`HowTo-9x16`, a 37.5-second vertical YouTube Short cut from the same steps, footage and code: `HOWTO_CUTS` in
`src/howto.ts` holds each cut's steps, layout and safe box, and `HowTo` takes a `format`. It opens on a 2-second title
card, then 7 numbered steps: click the Lofting button, ⌘V in Figma, the layers, the editable text, the whole-site offer,
the chooser and the pasted pages; it ends on the end card for 3 seconds. The store card and the terminal are left out.
Lines are at most about 21 characters, up to three to a caption, with the number above them.

YouTube's buttons cover about the right 15% and the bottom 20% of a Short, so the window, captions, title and end card
all sit inside x 0 to 918 and y 0 to 1536: the window is a little left of centre and the bottom fifth is only background.
The window uses the demo's 1:1 crops. Its sound is the how-to's, at the Short's length and -20 LUFS
(`npx tsx scripts/audio.ts howto-short`). `src/__tests__/howto.test.ts` checks its wording, its 30 to 45 seconds, that
nothing sits under the buttons, and, for both cuts, the timing, caption size and footage text size.
