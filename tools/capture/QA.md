# Capture tool QA

How close `capture.mjs` comes to each page it was tested on, and what it can't get right. Each frame was pasted into Figma, rendered 1:1 with `get_screenshot`, and compared with the page's `.png`. These are the public test sites (`screens/mui-dashboard.mjs`, `google-icons.mjs`, `tailwind.mjs`, `wikipedia.mjs`); re-run them after changing `capture.mjs`, and add the app's own sets once they've been compared the same way.

How to read the table:
- **Verdict** is how the frame looks at 1:1, at a glance, next to the screenshot.
- **Diff** is the mean per-pixel difference (0–255) between the page `.png` and the Figma render, now and in the round before. Live pages change between captures, so the second number is a rough guide.
- Each file is in `out/<site>/`: `<screen>.png` is the page, `<screen>.figma.png` is the Figma render.

Every pasted frame is editable. Text is TEXT layers, icons are vectors, and photos are image fills. Nothing is flattened.

| Site | Screen | Verdict | Diff | Main remaining differences |
|---|---|---|---|---|
| mui-dashboard | 1-dashboard | minor | 1.25 / 1.32 | Page Title cells in the data grid run to the column edge with no "…". The Brazil flag is square. The USA donut slice sits about 1px off. |
| mui-dashboard | 2-date-picker | minor | 1.70 / 1.72 | As 1-dashboard. The calendar matches. |
| mui-dashboard | 3-dark | minor | 1.34 / 1.36 | As 1-dashboard. |
| google-icons | 1-symbols-outlined | minor | 2.00 / 1.92 | Google Sans Flex text is about 3% narrower and lighter, so some lines wrap differently (converter limit, optical size). "Sort by" is still drawn full size. The V in the Material Design footer logo is missing. |
| google-icons | 2-symbols-sharp-filled | minor | 2.08 / 2.01 | As 1. Two FILL 1 icons (Space Dashboard and a house) have the outlined shape (fontkit limit). |
| google-icons | 3-icons-filled | minor | 2.81 / 2.77 | As 1. |
| google-icons | 4-icons-two-tone | minor | 2.68 / 2.63 | As 1. The Two Tone icons now draw, in both tones. |
| google-icons | 5-icon-detail | minor | 2.17 / 2.12 | As 1. The selected ring, the preview icon and the 2-line clamp now match. |
| tailwind | 1-home | noticeable | 7.36 / 7.49 | The hero headline wraps onto 3 lines where the page has 2 (Inter's optical size, a converter limit). The code sample's line numbers are missing (CSS counters). The 3D card isn't tilted. The hero is JS-driven, so it froze at a slightly different moment. This is the first time this frame landed in Figma. |
| tailwind | 2-docs | minor | 1.98 / 2.02 | The GitHub icon is a black square, because the converter loses the hole in the path. The book cover isn't tilted. ⌘K shows as "TK". The gutter hatching is missing. |
| tailwind | 3-search-open | noticeable | 3.61 / 3.68 | In the first three results, the highlighted word "gradient" shows only its "g". The result icons and "esc" are blank. The hero behind the backdrop wraps as in 1-home. This is the first time this frame landed in Figma. |
| wikipedia | 1-article | noticeable | 8.43 / 8.43 | Measured at 0.73x, because Figma renders at most 32,768px. The body text now matches. The references are still messy: citation lines overlap, and the lock and ↗ icons are missing. 中文, ★ and → are missing or wrong (no fallback font). Backlink letters and quote marks are missing (CSS counters and quotes). |
| wikipedia | 2-languages | minor | 3.26 / 3.48 | The language panel now shows. 中文 and the ★ marks are missing. The ToC chevrons and the "247 languages" chevron are missing. One text run that starts mid-line overlaps "larger star system" (converter limit). |
| wikipedia | 3-page-preview | minor | 3.76 / 3.93 | As 2-languages. The card's pointer notch is missing: it's clipped to a rectangle. |

The oral sets were pasted on 17 Oct 2026 and compared by eye with `get_screenshot`, without a pixel diff, so their Diff is blank. Their frames are on RA-Work's Instructor and Student pages, named by their labels in each set's `flow`.

| Site | Screen | Verdict | Diff | Main remaining differences |
|---|---|---|---|---|
| oral-student | 0-no-link | indistinguishable | — | No visible differences; layout, fonts, monospace example link and disabled Go button all match. |
| oral-student | 1-invite | indistinguishable | — | No visible differences; the document icon, bullet list, help button and Start Assessment button all match. |
| oral-student | 2-consent | minor | — | The two filled green check-circle icons beside the bullet points render only as tiny green slivers; the rest of the modal, overlay and camera icon match. |
| oral-student | 2-device-check | noticeable | — | The Input device dropdown is empty in Figma: its 'Default microphone' text and chevron are missing, so it looks like a blank text field; everything else matches. |
| oral-student | 2-overview | minor | — | The clock icon next to 'Estimated total: ~4 min' renders as a broken arc fragment; everything else matches. |
| oral-student | 3-question-oral | noticeable | — | The webcam preview in the bottom right is a plain black box (the page shows the green test-camera feed and timestamp), the checkmark and Next chevron icons render as fragments, and the timer shows 0:23 against the page's 0:24. |
| oral-student | 3-question-written | minor | — | Small stroked icons (the clock in the timer pill, the answered checkmark, the Submit Answer check-circle, and the Previous/Next chevrons) render as broken fragments, and the timer reads 9:53 against 9:54; layout and text match. |
| oral-student | 4-results | minor | — | The info icon in the AI-generated notice and the three expand chevrons on the question rows render as broken fragments; the score ring, grade badge, text and layout match. |
| oral-instructor | 0-not-found | indistinguishable | — | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 1-sign-in | indistinguishable | — | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 2-assessments | indistinguishable | — | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 3-create | noticeable | — | All radio buttons (Student Access, Answer Mode, Assessment Type) are missing, the Display Deadline field lost its dd/mm/yyyy placeholder and calendar icon, and the bullet before 'Advanced settings' is gone. |
| oral-instructor | 4-add-students | minor | — | The arrows in 'Settings → API Tokens' are missing, the CSV example shows '<=' where the page shows a ligature, the drop zone's dashed border is solid, and the upload icon is drawn slightly differently. |
| oral-instructor | 5-generate-questions | minor | — | The stepper check marks are thin slashes, the Note info icon is broken, the brief text wraps one word later, and the textarea resize handle is missing. |
| oral-instructor | 5-generating | minor | — | The spinner is a full circle instead of a partial arc, the brief text wraps one word later, and the stepper check marks and Note info icon are malformed as on 5-generate-questions. |
| oral-instructor | 5-question-editor | minor | — | The clock icons before each '180m' time are missing (it shows '180 m'), and the question text wraps slightly wider. |
| oral-instructor | 6-monitor | noticeable | — | The 'All Status' dropdown is an empty grey box with no text or chevron, the search icon is distorted, the progress labels don't wrap ('4 / 4 answered100%'), the 'Not Started' pills are a different shape, and the stepper check marks are slashes. |
| oral-instructor | 7-results | minor | — | The arrows after each 'View' link are missing, and the score text has odd spacing (e.g. '27.3 /30 (91 %)'). |
| oral-instructor | 7-student-result | minor | — | The expand chevrons on the question rows are tiny or malformed, and the truncated question text cuts off a few characters earlier. |

## Known limits

These can't be fixed in `capture.mjs`, or weren't this round.

- **Auto-layout text sits up to 0.5px off.** Figma lays out the children of auto-layout frames itself on paste and puts some on half pixels, so their text can't be moved. Seen in table cells and chips.
- **Multi-line text.** Lines after the first follow the payload's line spacing, so each can land up to 0.5px from Chrome's rounded position.
- **Line breaks.** The converter wraps text in its box plus 2–3px, so a line up to 3px too long for Chrome still fits. A title Chrome wraps onto two lines can be one line, clipped, and paragraphs can break a word later. Fixing this means taking Chrome's own line breaks.
- **Tabular numbers.** The converter lays digits out at their own widths and ignores `font-variant-numeric: tabular-nums`, so right-aligned counts come out narrower and up to 5px off.
- **Text that starts mid-line and wraps.** The converter can split it in the wrong place, so part of it lands over the start of the line. Seen on Wikipedia 2 and 3 ("larger star system") and in the references on 1. Fixing this means placing every glyph from the browser's own layout.
- **One font per text layer.** Characters the font lacks get no fallback: 中文, ★ and → on Wikipedia, ⌘ on Tailwind. They're drawn as the first glyph the converter drew, or left out.
- **Variable-font optical size.** The converter lays text out in a fixed instance: Google Sans Flex at opsz 18, and Inter's text cut. Chrome picks the optical size from the font size, so at display sizes the text is wider or narrower than on the page. Seen on the Tailwind hero and the Google Fonts body text.
- **Transforms.**
  - Rotated elements that have children are drawn unrotated at their enlarged box (Tailwind's book cover and 3D card). A rotated icon button is worse: its unrotated icon is also squeezed into the rotated box.
  - Scales on elements that hold images or SVG aren't redrawn ("Sort by" on Google Fonts is inside an element that holds an SVG).
- **CSS generated content.** `counter()`, `open-quote` and `close-quote` can't be read from the page. So code line numbers (Tailwind), backlink letters and quote marks (Wikipedia) are missing. `header::after` on Wikipedia moves the layout when copied, so it's left out.
- **Masks.**
  - Masks made of several layers, and radial masks, are left out. Figma masks take one layer. A glow made of a 9-layer `::before` mask comes out as a thin line or not at all.
  - An SVG `mask=` is dropped, on a path (the V in the Google Fonts footer logo) or a `<foreignObject>` (masked progress rings come out as squares of gradient; a set's `before` can redraw them as plain circles).
- **Figma can't draw these:**
  - tiled or repeating gradients (MUI LinearProgress buffer dots, the Tailwind gutter hatching);
  - `hue-rotate`, `brightness` and `saturate` filters on anything but images and SVG shapes;
  - large blurs with negative spread, which Figma draws a little darker (MUI elevation 16 and 24);
  - slivers under a pixel wide, which Chrome antialiases into a visible edge (the 1px ends of progress bars).

  Animations are captured as one frozen frame.
- **Native browser parts** such as the resize grip of a `resize`-able box have no layer.
- **Vector holes.** The converter's vector network loses the hole in some paths (the Tailwind GitHub icon).
- **FILL 1 Material Symbols.** fontkit ignores the substitution that swaps in the filled glyph shapes, so two icons on Google Fonts 2 have the outlined shape.
- **Ellipsis in the MUI data grid.** Page Title cells run to the column edge without "…" (mui-dashboard). Also on Tailwind 3, where the first three highlights show only their "g": the layers hold all 8 glyphs, so Figma is clipping them. The cause isn't known yet.
- **Truncated text** is laid out again by Figma with its own truncation, sometimes as soon as it's pasted. So a cell can end a letter or two later than on the page, and a clamped paragraph's "…" follows Figma's line breaks.
- **Text without derived glyph data** makes Figma silently reject the whole paste. No payload this round had any.
- **Renders taller than 32,768px** come back scaled down. `get_screenshot` rendered Wikipedia 1-article at 1051x32768, not 1440x44928, so it was compared at 0.73x.
- **Pastes can take over 2 minutes to appear.** A 13MB paste of 32 frames took that long this round. Poll for at least 3 minutes before you decide a paste failed. When you look for new frames, compare by exact name or against the list of ids that were already there. New ids share the old ones' prefix, and that's how pastes this round were wrongly counted as failed. One paste really was lost: it came straight after a `use_figma` call. In the second pass, the first paste of each new site was lost too, and the second landed within a minute. The final batch of 14 frames, pasted 20 seconds after the last `use_figma` call, landed within 2 minutes.
