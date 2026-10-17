# Design system scripts

Scripts for keeping a design system in Figma, run with the Figma MCP's use_figma. The Figma file has no design system yet; these scripts expect one laid out like this:

- A page named **Design system**, with a section named **Foundations** for the colour boards.
- **Variables** for every value: Primitives, Color (Light and Dark modes), Product (one mode per product, for the primary colour), Spacing, Radius and Size.
- **Text styles** for every text node, and **effect styles** for elevations and Focus.
- **Icons** as one component set named `Icon`, with a `Name` text property that takes a Material Symbols name and a `Size` variant (14, 16, 20).

## Changing it

1. Edit the variable or component in Figma, by hand or with use_figma.
   - For scripts, paste `helpers.js` at the top.
   - Bind every fill, stroke, padding, gap and radius to a variable, and give every text node a text style.
2. After changing a colour token, run `color-boards.js` with use_figma. It rebuilds the Foundations colour boards so their hex labels match.
3. Record the change on the page under a new dated heading, one bullet per change, ending with "Why:" and the reason.
4. If a page or top-level frame changed, regenerate `figma-map.md` as the project CLAUDE.md says.

## Gotchas

- Cloning a variant inside a component set drops its property links, so re-link them.
- A TEXT property has one default across all variants. Give per-variant wording its own text, not a shared property.
- Figma can't reorder a property's values. The default variant is the top-left one.
- `helpers.js` loads Inter and Material Symbols Rounded; a file that uses other fonts needs them added there.
