# Plan

What we're doing next and why. Update it as steps finish; delete steps once they're done and recorded elsewhere.

## Goals

- **Oral assessment that scales across a university faculty:** many courses and 1,000+ student offerings, not one course of about 400 (Matt, 3 Oct 2026). The gaps checked against the code that day include no course or staff model, no university single sign-on, a roster re-uploaded for every assessment, no per-student extra time and no grade export.
- **A capture tool anyone can use:** `tools/capture` as a Chrome and Firefox extension, probably public (Matt, 17 Oct 2026).

## Steps

All steps below are suggested, not decided.

1. **Lay today's screens out by journey.** All 19 are on RA-Work's Capture tests page (17 Oct). Move copies to a page per app, a column per stage of the user's journey, and give each set a `flow` export so `weekly.mjs` keeps them current.
2. **Write proposals for the CSE-scale gaps**, starting with whichever the student teams will build first, sized to the decision as `CLAUDE.md` says.
3. **Plan the extension.** Work out which parts of `capture.mjs` can run in a page as a content script, and which need Node: Playwright, fontkit, the Keychain and the macOS clipboard.
