# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **Oral assessment that scales across a university faculty:** many courses and 1,000+ student offerings, not one course of about 400 (Matt, 3 Oct 2026). The gaps checked against the code that day include no course or staff model, no university single sign-on, a roster re-uploaded for every assessment, no per-student extra time and no grade export.
- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Steps

All steps below are suggested, not decided.

1. **Write proposals for the CSE-scale gaps**, starting with whichever the student teams will build first, sized to the decision as `CLAUDE.md` says.
2. **Fix the converter faults that repeat across the oral captures** (diff of all 171 frames, 18 Oct, `tools/capture/QA.md`), most frames first:
   - Circles and arcs in stroked icons are lost (about 102 frames): alert, check, info, clock and search icons lose their circle, spinners draw as full circles, chevrons shrink to dashes. Example: `oral-student / 9-not-found`.
   - Missing or wrong characters (35): → missing, ← drawn as "R", ✓ as "M". Partly the one-font-per-layer limit. Example: `oral-instructor / 4-add-students`.
   - Native dropdowns land as empty boxes (19). Example: `oral-student / 2-device-check`.
   - The webcam preview is a black box (16). Example: `oral-student / 3-recording`.
   - Focus rings with a gap become one thick border (8), dashed borders come out solid (8), and native radios, date placeholders, the audio player, list bullets, the score ring's rotation and layer order on `3-help` and `2-account-menu` are wrong in a few each.
3. **Plan the extension.** Work out which parts of `capture.mjs` can run in a page as a content script, and which need Node: Playwright, fontkit, the Keychain and the macOS clipboard.
