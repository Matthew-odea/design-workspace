# Design workspace

This repo is the capture tool: `tools/capture` turns live web pages into editable Figma layers. It is written to work on any web app. The project it works on is set in `tools/workspace.json`: today that's the oral assessment apps, whose design records, screen sets and maps live in AI-Tutor-Agent's `design/` folder (`~/development/AI-Tutor-Agent/design`; its `README.md` says what's there). Until 2 Nov 2026 those records lived here, so this repo's history has them.

## People

- **Matt** owns this repo and does the product and design work.

## Where things live

- **The project:** `project` in `tools/workspace.json`, now AI-Tutor-Agent's `design/`. It holds the project's screen sets (`screens/`), its Figma and screen maps (`figma-map.js`, `figma-map.md`, `screen-map.md`) and the weekly run's notes (`research/`). The scripts here find a set by name there first, then in `tools/capture/screens/`, and write the maps and notes there.
- **The app:** `weekly.repo` in `tools/workspace.json` (`~/development/AI-Tutor-Agent`, GitHub `Matthew-odea/AI-Tutor-Agent`). Changes to it go through PRs there, under its own `CLAUDE.md`.
- **Figma:** the file in `tools/workspace.json` (RA-Work). Captures paste onto its `pastePage` first, named `<set> / <screen>`, and refresh.mjs's swap or `layout.mjs` moves them into place, replacing the old ones. The key and name are again at the top of the project's `figma-map.js`, since that runs inside Figma.

## Repo layout

- `plan.md`: the tool's goals and next steps. Keep it current as steps finish.
- `tools/workspace.json`: the Figma file, the project folder and the app repo the tools work on. The scripts read it; change it there, not in the scripts.
- `tools/capture/`: turns a live page into editable Figma layers, named after their MUI components. Usage is at the top of `capture.mjs` and `copy.mjs`. What runs inside the page is in `page.mjs` (with `fonts.mjs`), shared by `capture.mjs` and the Chrome extension in `extension/` (usage at the top of `extension/build.mjs`), so a converter fix lands in both. The extension copies `snapshot.mjs`'s page snapshot (Figma's own capture format), which Figma's desktop app takes from Chrome where it drops finished layers. `QA.md` records how close each tested site comes out and what can't be fixed. Captures land in `out/`, which is kept out of git.
  - `screens/` has the public sites (`mui-dashboard`, `google-icons`, `tailwind`, `wikipedia`): the converter's regression tests. A project's own sets live in the project; a set passed as a path to `capture.mjs` can live anywhere. Sets that live elsewhere find this tool through `CAPTURE_HOME`, which the scripts here set, for its `out/` folder and its packages.
  - `npm run refresh -- <set> ...` re-captures sets side by side and pastes them, then writes `out/flow-swap.js`, which moves new frames onto their pages when run with use_figma. A set's `flow` export says where its frames go: the page, the journey's stages and each screen's label. `node layout.mjs <set> ...` writes `out/flow-layout.js`, which places a set's frames there the first time.
  - `weekly.mjs` re-captures the project's sets when the app's `main` changes in the paths `weekly` lists, in its own worktree, and writes the merged PRs to the project's `research/<date>-<name>-changes.md`. `weekly.plist` schedules it; it isn't installed.
  - `screen-map.mjs` writes the project's `screen-map.md` (`--check` fails while it's stale); `regen-map.mjs` rewrites `figma-map.md` from the Figma file, then `screen-map.md`.
  - `node check-native.mjs`, `node check-anonymise.mjs` and `node check-dashes.mjs` are the converter's self-checks. `check-native.mjs` runs its page through both `capture.mjs` and the extension, and checks the snapshot the extension copies. `node check-firefox.mjs` loads the extension's Firefox package in a headless Firefox and captures a page with it. `node check-states.mjs` checks the extension's states: a capture, and each way one can fail, must say why in the toolbar button's pop-up and leave the page as it was.
- `site/`: the static site for lofting.dev: the home page (`index.html`) and the privacy policy, which `node site/build.mjs` writes to `privacy/index.html` from `tools/capture/extension/store/privacy.md`. Edit the policy there, then rebuild. It is live at https://lofting.dev: deploy with `node site/build.mjs && npx wrangler@4 deploy -c site/wrangler.jsonc` (Cloudflare, Matt's personal account; `.assetsignore` keeps the scripts off the site). `worker.js` also answers `/count`, where the extension sends one anonymous count a capture (`count()` in `extension/worker.js`; what's kept is in `count.mjs`, checked by `node site/count.test.mjs`), into the D1 database `lofting-counts` (`schema.sql`). Read them with `npx wrangler@4 d1 execute lofting-counts --remote -c site/wrangler.jsonc --command "$(grep -v '^--' site/counts.sql)"`.
- Releases of the extension: `rtk release` from the repo root sets `tools/capture/extension/manifest.json`'s version and tags it. Browsers take only plain numbers there, so `.rtk.json` pins the post-release version: set its `post_release_value` to the new version before releasing. Then `node tools/capture/extension/pack.mjs` and upload the zips (`extension/store/listing.md`).
- `tools/design-system/`: use_figma scripts for a design system in Figma; the README says what they expect.
- `tools/figma-playbook.md`: how to drive Figma, check every pasted frame against its page (`diff.py`, `strips.py`, `payload.mjs` in `tools/capture`), build on captures, and the Figma quirks. Read it before working in the Figma file.

## Rules

- Commit here. Push to the private GitHub repo (`origin`, Matthew-odea/design-workspace) only when Matt asks; he first did on 15 Nov 2026.
- In Figma, add nothing that isn't needed: no titles, subtitles, notes, placeholders, boxes or backgrounds. Keep layouts loose, so things can be moved around.
- Whenever you add, move, rename or delete a page or a top-level frame in the Figma file, regenerate the project's `figma-map.md` in the same turn with `node tools/capture/regen-map.mjs`, which also rewrites `screen-map.md`. Never retype either. A new page also needs a line in `figma-map.js`'s `about`.
- After changing a project's screen set (a screen, its `flow` label or stage, `shows`, `source` or `route`), run `node tools/capture/screen-map.mjs` in the same turn and commit the map with the set, in the project's repo. Every screen needs `shows` (what it shows and when a user sees it) and `source` (the `file:line` that renders it).
- After a paste, render every pasted frame and run `diff.py` on it, as `tools/figma-playbook.md` says. Check every frame, not a sample.
- Paste in the background when you can: open the Figma file in the debug Chrome and use `cdp.py`'s `paste <file>` op (click the canvas first). It needs no pop-up, takes no focus and leaves the clipboard alone, and the frames show up in Matt's desktop app because it is the same file (tried 14 Nov 2026 with one capture). Use `copy.mjs --paste` when the paste has to go through the desktop app itself, such as testing what that app accepts; it asks Matt in a pop-up first and gives him back his app and clipboard. Never drive Figma's desktop app with keystrokes.
- No student data in this repo or in Figma. Capture the oral apps from their fixture-backed screen sets only, never from production: the apps' local `.env` files point at the production API.
- Cite evidence so anyone can check it: a file path, a PR or issue number, or a link.
