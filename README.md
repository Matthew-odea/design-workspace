# design-workspace

`tools/capture` captures live web pages as editable Figma layers. `CLAUDE.md` says where everything is.

```bash
cd tools/capture
npm ci && npx playwright install chromium
node capture.mjs https://example.com example     # one page to out/example.html and .png
node copy.mjs out/example.html                   # onto the clipboard; paste into Figma with Cmd+V
```

It needs macOS for clipboard pasting and saved logins, and Node (tested on v23.10.0).

The project it works on, with its own screen sets and maps, is set in `tools/workspace.json`. The oral assessment's design records, which used to live here, are now in AI-Tutor-Agent's `design/` folder.
