# design-workspace

Product and design notes, plans and proposals for the oral assessment platform, plus the tools behind them. `CLAUDE.md` says where everything is.

The main tool is `tools/capture`, which captures live web pages as editable Figma layers:

```bash
cd tools/capture
npm ci && npx playwright install chromium
node capture.mjs https://example.com example     # one page to out/example.html and .png
node copy.mjs out/example.html                   # onto the clipboard; paste into Figma with Cmd+V
```

It needs macOS for clipboard pasting and saved logins, and Node (tested on v23.10.0).
