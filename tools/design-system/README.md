# Design system scripts

Scripts for keeping a design system in Figma, run with the Figma MCP's use_figma. RA-Work has one since 2 Nov 2026 (built from AI-Tutor-Agent's `design/research/2026-11-01-redesign-spec.md` §6 and §7; ids and usage in `design/research/redesign/builder-brief.md`). The scripts expect it laid out like this:

- A page named **Design system**, with a `Changes` log, a section named **Foundations** for the colour boards and a section named **Components**.
- **Variables** for every value: Primitives, Color (Light and Dark modes, tokens grouped by job: `surface/`, `text/`, `line/`, `brand/`, `link/`, `status/`, `overlay/`, `shadow/`), Spacing (`space/<px>`), Radius, Size, Type and Motion. RA-Work has no Product collection, because both apps share one primary; `color-boards.js` moves a `Product / …` board beside the others if one exists.
- **Text styles** for every text node (the spec's type steps, such as `body/medium`), and **effect styles** `elevation/raised`, `elevation/overlay` and `focus`.
- **Icons** as one component set named `Icon`, with a `Name` text property that takes a Material Symbols name and a `Size` variant (16, 20, 24).

## Changing it

1. Edit the variable or component in Figma, by hand or with use_figma.
   - For scripts, paste `helpers.js` at the top. To draw on another page, put `const PAGE_NAME = '<page>';` above it.
   - Bind every fill, stroke, padding, gap and radius to a variable, and give every text node a text style.
2. After changing a colour token, run `color-boards.js` with use_figma. It rebuilds the Foundations colour boards so their hex labels match.
3. Record the change on the page under a new dated heading, one bullet per change, ending with "Why:" and the reason.
4. If a page or top-level frame changed, regenerate the project's `figma-map.md` with `node tools/capture/regen-map.mjs`.

## Gotchas

- Cloning a variant inside a component set drops its property links, so re-link them.
- A TEXT property has one default across all variants. Give per-variant wording its own text, not a shared property.
- Figma can't reorder a property's values. The default variant is the top-left one.
- `helpers.js` loads Plus Jakarta Sans, Fira Code and Material Symbols Rounded; a file that uses other fonts needs them added there.
- A focus ring (the `focus` effect) only shows on a frame that clips content, and frames from `figma.createAutoLayout` clip by default, so use the helpers' `hrow`/`vcol` for anything that holds a focusable or shadowed child.
- The plugin API can't turn OpenType features off, so Fira Code's ligatures have to be turned off by hand in the `mono` styles.
