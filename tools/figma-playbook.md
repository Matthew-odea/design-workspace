# Working in Figma

How to drive the RA-Work file, check that captures came out right, and build on them, with the Figma quirks worth knowing first. Adapted from an earlier playbook for the file these tools came from (18 Oct 2026). The tools are the source of truth; the usage notes at the top of each script are the reference.

## Talking to Figma

- **Read the Figma MCP's skill first:** the `figma-use` skill, or the MCP resource `skill://figma/figma-use/SKILL.md`. Pass `skillNames` as it says on use_figma calls.
- **use_figma** runs Plugin API JavaScript in the file.
  - Code is at most 50,000 characters; the result at most 20 KB.
  - Use `return` for output (`console.log` is lost), and return the id of everything you create or change.
  - Switch pages at most once per call, with `await figma.setCurrentPageAsync(page)`. To read another page without switching, use `await figma.getNodeByIdAsync(id)` and `await page.loadAsync()`.
  - There's no `fetch`. Anything from the web comes in another way (see Building screens).
  - `figma.root.name` is "Document", not the file's name.
  - Font style names are Figma's and vary by family: Inter has "Semi Bold", "Extra Bold" and "Extra Light". Check with `figma.listAvailableFontsAsync()`.
- **Quick looks:** `await node.screenshot({ scale: 0.5 })` inside use_figma returns an image inline.
- **Exact renders:** `get_screenshot` with `maxDimension` set to the frame's long edge (up to 65,536) and `contentsOnly: true` gives a 1:1 PNG at a short-lived URL. Download it straight away with `curl -sL -o <file> <url>`. Several calls can run at once.
- **Test a quirk on a throwaway frame:** make it at x = -9000, screenshot it, and delete it in the same call, without touching real frames.
- **Headless runs:** `tools/capture/figma.mjs` runs scripts through a headless Claude and reads the results from its transcript. Its prompt names every argument use_figma requires; a run that left out `description` failed.

## The maps

The maps live in the project folder (`project` in `tools/workspace.json`; for RA-Work, AI-Tutor-Agent's `design/`), with `figma-map.js`, the script behind the first.

- `figma-map.md` lists every page and top-level frame with its id, position and size. Look frames up there instead of searching the file. People edit the file by hand too, so if an id from the map doesn't resolve, regenerate before going on.
- `screen-map.md` lists every captured screen with what it shows, its route, its code and its Figma frame.
- `node tools/capture/regen-map.mjs` regenerates both, about $0.03 on Haiku. To check one without the whole map, swap figma-map.js's return for a hash and the text's length, and compare them with the same hash of the local file.

## Getting screens in

1. **Capture:** `node capture.mjs --profile <dir> screens/<set>.mjs [--only <screen>,...]` screenshots each screen to `out/<set>/<screen>.png` and converts it to Figma layers in `out/<set>/<screen>.html`. About 30 seconds a screen.
2. **Paste:** `node copy.mjs --paste out/<set> ...` merges everything into one paste, asks Matt in a pop-up, and lands frames on the paste page (the Instructor page) named `<set> / <screen>`.
   - To try several copies in a row (test pastes), `node copy.mjs --paste --each a.html b.html ...` pastes each file as it is, one after another, under one approval.
   - A paste smaller than the frame under the middle of the view lands inside that frame, not on the page. So look for pasted frames with `page.findAll`, not `page.children`, and give each test copy's frame its own name.
3. **Place:** after a paste with new screens, `node layout.mjs <set> ...` writes `out/flow-layout.js`; run it with use_figma to put the frames on their page by journey stage. After that, `refresh.mjs` swaps new captures into the same places.
4. **Build on copies:** the swap leaves alone any frame with layers added on top, so it stops updating. Copy a captured frame before drawing on it.

### Writing a screen set

- **Wait for anything that mounts late.** A widget that appears mid-capture shifts the element paths `capture.mjs` uses to fix layers after converting, so the fixes land on the wrong layers. Wait for it in `before`.
- **Viewport-unit sections never stop growing.** `100svh` sections grow with the window, so the window never fits. Freeze those heights at the first window's before capturing.
- **Paste order is name order**, and "10" sorts before "2". It only matters where the paste lands, since `layout.mjs` and the swap place frames by their `flow`.
- **Watch memory.** Read `sysctl -n kern.memorystatus_vm_pressure_level` (1 normal, 2 warning, 4 critical) before a big run, and run sets one at a time when it isn't 1. A big paste merges tens of MB in Node.

## Checking what landed

A capture can look right in the browser and still come out wrong in Figma, so check every frame, not a sample. On one site, two spot-checked frames looked fine while the other 21 had overlapping text, solid shapes and missing images.

1. Render each pasted frame 1:1 with `get_screenshot` (all at once) and curl each into `out/<set>/<screen>.figma.png`.
2. `python3 diff.py out/<set> ...` (from `tools/capture`) prints each frame's mean difference and the 200px bands over 12. Around 1 to 3 is a close match; double figures mean something big moved.
3. `python3 strips.py <folder> out/<set> ...` makes side-by-side strips. Read the strips for the bands it flagged, then the rest; some faults, such as a wrong font or a missing space, barely move the number.
4. To see why a layer is wrong before pasting again, `node payload.mjs out/<set>/<screen>.html '<text>'` lists the layers around it, in paint order, with positions and sizes.
5. Fix the cause in `capture.mjs` or the set, capture again, paste, swap, and render again. `QA.md` records each fix and what's still different.

## Building screens

- **Add only what's needed.** No titles, subtitles, notes, placeholders, boxes or backgrounds on the canvas. Keep layouts loose.
- **Start from captures.** Copy the captured screen and change it, rather than drawing from nothing. Build one screen, then clone it for the next.
- **Reuse the real icons and images.** Captured frames hold icons as vector frames and images as fills with an `imageHash`. Clone an icon and recolour it; put an image's hash in a new rectangle's fill. For an icon the captures lack, get the SVG (for Material Symbols, `unpkg.com/@material-symbols/svg-400/rounded/<name>.svg`) and use `figma.createNodeFromSvg`.
- **Uploading a new image:** make a rectangle, call `upload_assets` with its id, then POST the file to the URL it returns.
- **Keep a redesign frame's content in one child**, so the map doesn't list every layer as "added on top".
- **Several screens: one brief, many builders.** Write one shared brief (ids, decisions, style, helper code), give each builder its own frames, and list the decisions already made as "don't change", or a builder will "fix" them.
- **Ask before FigJam.** No FigJam boards until asked.

## Figma and converter quirks

`capture.mjs` handles these, but they matter whenever you build by hand.

- **No perspective.** A layer can be moved, scaled, rotated flat and skewed, so a rectangle becomes at most a parallelogram. A 3D tilt needs a picture of it.
- **Masks don't apply to frames that clip.** Put clipped frames inside an unclipped frame above the mask.
- **Shadow spread is ignored unless the frame clips.** A negative-spread shadow comes out big and dark on an unclipped frame.
- **Gradient stops end at the edge.** CSS stops past 100% have to be brought in, with the gradient stretched to match.
- **No SVG filters.** Blur, noise and SVG masks don't exist in Figma; such an SVG has to come in as a picture.
- **No balanced wrapping.** `text-wrap: balance` headings break elsewhere unless the box is narrowed to the widest line.
- **A text layer can't start mid-line.** Every line starts at the layer's left edge, so a run that shares a line with another needs a layer per line.
- **A missing font falls back silently**, usually wider, so words collide. Check `node.hasMissingFont`.
- **Paint order is the layer order.** Figma has no z-index.
- **Fixed boxes pinned to the bottom move** when Figma resizes their parent. Pin them top-left.
