# Design workspace

This is where the oral assessment platform's product and design work lives: the evidence, the proposals and the decisions. Figma holds what the product looks like. The code is in another repo. This repo also holds `tools/capture`, which turns live pages into editable Figma layers. It is written to work on any web app, not just this one.

## People

- **Matt** owns this workspace and does the product and design work.
- Two student teams have worked on the AI-Tutor-Agent codebase in their own fork since the October 2026 handover.
- Product changes land as our own PRs on `Matthew-odea/AI-Tutor-Agent`, under that repo's `CLAUDE.md` (tests, review, CI).

## Users

- **Instructors** create an assessment, upload a student roster, generate questions, watch progress and release results. App: `oral-assessment-instructor` (https://instructor.chat9021.org).
- **Students** open an emailed invite link, take the assessment (spoken or written answers, optionally on camera) and see their results. App: `oral-assessment-student` (https://student.chat9021.org).

## Where things live

- **Code:** `~/development/AI-Tutor-Agent` (GitHub `Matthew-odea/AI-Tutor-Agent`, branch `main`). The two apps above are React/Vite frontends talking to the FastAPI backend in `src/main/`. API shapes are in `shared/types/api.ts`, generated from the backend's OpenAPI schema. The repo's own `CLAUDE.md` and `docs/ARCHITECTURE.md` describe it; the code wins where they disagree.
  - The apps' local `.env` files point at the production API. Never capture or explore against them; the screen sets serve invented data instead (see below).
- **Figma:** [RA-Work](https://www.figma.com/design/Mei6MvKKeZ8KAUO2476ScB/RA-Work). The Instructor (`18:2`) and Student (`18:3`) pages have captures of the apps, laid out by the steps of each user's journey. The Design system page (`68:2`) holds the redesign's tokens as variables, its styles and its components; the Redesign page (`68:3`) holds the redesigned screens, named `<app> / <stage> / <screen> / <state>`, which both apps on `main` are built from (`research/2026-11-01-redesign-spec.md` is the brief). Captures paste onto the Instructor page first, named `<set> / <screen>`, and refresh.mjs's swap or `layout.mjs` moves them into place, replacing the old ones. Its key, name and that paste page's id are in `tools/workspace.json`, and the key and name again at the top of `tools/figma-map.js`.
  - `figma-map.md` lists every page and top-level frame with its node id and position. Look frames up there instead of searching the file.
- **Screens:** `screen-map.md` lists every captured screen of both apps by journey stage: what it shows, its route, the file and line that renders it, its Figma frame, and the command that captures it again. Start there to find a screen, in the code or in Figma.

## Glossary

- **Assessment:** one oral or written test, with its questions, roster and settings.
- **Answer mode:** `oral` (recorded speech) or `written` (typed).
- **Proctored, allow review, feedback release:** per-assessment settings for camera recording, going back to revise answers, and whether results show straight away or when the instructor releases them.
- **Invite token:** the per-student link that signs a student in to one assessment.

## Repo layout

- `plan.md`: goals and next steps. Keep it current as steps finish.
- `research/`: raw inputs, dated (`YYYY-MM-DD-topic.md`): feedback, session notes, data pulls, and the weekly capture's change notes.
- `proposals/`: write-ups for decisions that need sign-off, with their status near the top. An approved proposal is the record of the decision.
- `tools/workspace.json`: the Figma file and the app repo the tools work on. The scripts read it; change it there, not in the scripts.
- `tools/capture/`: turns a live page into editable Figma layers, named after their MUI components. Usage is at the top of `capture.mjs` and `copy.mjs`. What runs inside the page is in `page.mjs` (with `fonts.mjs`), shared by `capture.mjs` and the Chrome extension in `extension/` (usage at the top of `extension/build.mjs`), so a converter fix lands in both. `QA.md` records how close each tested site comes out and what can't be fixed. Captures land in `out/`, which is kept out of git.
  - `screens/` has a screen set per site or app. `oral-instructor` and `oral-student` capture the two apps served locally by `node screens/oral-shared.mjs serve`, one screen per state in the app repo's screen-state registry (`e2e/visual/states.json`), with the invented data of its screenshot tests and anything else blocked: the instructor set runs each state's own test steps, the student set the student app's `/__states` gallery. The public sites (`mui-dashboard`, `google-icons`, `tailwind`, `wikipedia`) are the converter's regression tests.
  - `npm run refresh -- <set> ...` re-captures sets side by side and pastes them, then writes `out/flow-swap.js`, which moves new frames onto their pages when run with use_figma. A set's `flow` export says where its frames go: the page, the journey's stages and each screen's label. `node layout.mjs <set> ...` writes `out/flow-layout.js`, which places a set's frames there the first time.
  - `weekly.mjs` re-captures the oral sets when `main` changes in the app's folders, in its own worktree, and writes the merged PRs to `research/<date>-oral-assessment-changes.md`. `weekly.plist` schedules it; it isn't installed.
  - `node check-native.mjs`, `node check-anonymise.mjs` and `node check-dashes.mjs` are the converter's self-checks. `check-native.mjs` runs its page through both `capture.mjs` and the extension.
- `tools/design-system/`: use_figma scripts for a design system in Figma; the README says what they expect.
- `tools/figma-map.js`: the script behind `figma-map.md`; `node tools/capture/regen-map.mjs` runs it and rewrites both maps.
- `research/judging/`: the judge panel that scores each design iteration with four lenses (Nielsen, WCAG, walkthrough, visual), its rubrics, calibration, noise measurements and every round's scorecards. Its `README.md` says how a round runs. `tools/judging/` has the scripts a round uses: which frames changed, the stop rule, noise, and a manifest from the app repo's screenshot baselines.
- `tools/figma-playbook.md`: how to drive Figma, check every pasted frame against its page (`diff.py`, `strips.py`, `payload.mjs` in `tools/capture`), build on captures, and the Figma quirks. Read it before working in the Figma file.

## Rules

- This repo's git stays local: commit here, never push. Changes to AI-Tutor-Agent go through PRs on its GitHub repo, as that repo's `CLAUDE.md` says.
- In Figma, add nothing that isn't needed: no titles, subtitles, notes, placeholders, boxes or backgrounds. Keep layouts loose, so things can be moved around.
- Whenever you add, move, rename or delete a page or a top-level frame in the Figma file, regenerate `figma-map.md` in the same turn with `node tools/capture/regen-map.mjs`, which also rewrites `screen-map.md`. Never retype either. A new page also needs a line in the script's `about`.
- Keep `screen-map.md` current: after changing a screen set (a screen, its `flow` label or stage, `shows`, `source` or `route`) or regenerating `figma-map.md`, run `node tools/capture/screen-map.mjs` in the same turn. Every screen needs `shows` (what it shows and when a user sees it) and `source` (the `file:line` that renders it). The pre-commit hook refuses a commit while the map is stale or a screen lacks either; enable it once per clone with `git config core.hooksPath .githooks`. `weekly.mjs` regenerates the map itself.
- After a paste, render every pasted frame and run `diff.py` on it, as `tools/figma-playbook.md` says. Check every frame, not a sample.
- Paste only with `copy.mjs --paste`. It asks Matt in a pop-up first and gives him back his app and clipboard. Never drive Figma with keystrokes.
- No student data in this repo or in Figma. Capture from the fixture-backed screen sets only, never from production. Strip personal details out of real feedback before saving it.
- Check claims about what the product does against the code or the live product. Never describe a feature that hasn't been verified.
- Cite evidence so anyone can check it: a file path, a PR or issue number, or a link.
