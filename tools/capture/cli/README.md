# Lofting

Copy a web page, or a whole site, into Figma as editable layers: frames, text you can edit, pictures and icons, with
layers named after the page's UI components (MUI, shadcn/ui and others).

This is Lofting's command line and MCP server. Lofting is also a browser extension for Chrome and Firefox. See
[lofting.dev](https://lofting.dev). The code is on [GitHub](https://github.com/Matthew-odea/lofting).

Needs Node.js 20 or later, and Google Chrome.

## Copy a page

```sh
npx lofting https://mui.com/material-ui/getting-started/templates/dashboard/
```

It opens the page in Chrome, out of sight, copies the whole page (panels that scroll inside it too) and puts it on
your clipboard. Then paste into Figma with Cmd+V (Ctrl+V on Windows and Linux).

## Copy a whole site

```sh
npx lofting https://lofting.dev --site
```

It finds the site's pages from its sitemap, or from its links, and keeps one page of each kind: a shop's thousand
product pages count as one. The home page comes first. They paste as one frame per page, side by side, each named by
its address.

## Options

| Option | |
| --- | --- |
| `--site` | Copy the whole site |
| `--pages <n>` | With `--site`, how many pages to copy (default 10) |
| `--width <px>` | The browser window's width (default 1440) |
| `--out <file>` | Save the copy to an HTML file instead of the clipboard |
| `--copy` | With `--out`, put it on the clipboard as well |
| `--help`, `--version` | |

## Use it from Claude, Cursor or another AI tool

`npx lofting mcp` runs an MCP server over stdio, with three tools:

- `copy_page`: copies a page to the clipboard (and to a file), and says what it found.
- `copy_site`: copies a whole site, one page of each kind, as one paste.
- `list_site_pages`: lists the pages `copy_site` would copy.

You paste the copy into Figma yourself, with Cmd+V. Add it to your tool's MCP settings (Claude Desktop's
`claude_desktop_config.json`, Cursor's `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "lofting": { "command": "npx", "args": ["-y", "lofting", "mcp"] }
  }
}
```

In Claude Code, install it as a plugin:

```sh
/plugin install lofting --marketplace Matthew-odea/lofting
```

Or add the server on its own:

```sh
claude mcp add lofting -- npx -y lofting mcp
```

## Chrome

Lofting uses the Google Chrome installed on your computer. It never downloads a browser itself. Without Chrome, it
uses Playwright's Chromium if you have it, and tells you how to get it if not.

## The clipboard

- macOS: built in.
- Windows: through PowerShell, built in.
- Linux: needs `wl-copy` (wl-clipboard, on Wayland) or `xclip` (on X11).

Where it can't write to the clipboard, it saves the copy to a file and says where.

## What it can't do

- Pages behind a login. Its browser isn't signed in to anything. Use the
  [Chrome](https://chromewebstore.google.com/detail/bmjakekghfkgkamicoldfpnbkopfdfli) or
  [Firefox](https://addons.mozilla.org/en-US/firefox/addon/lofting/) extension for those: it copies the page in your
  own browser.
- Swap components for instances of your Figma library. The extension can do that, once you're signed in to Figma; here
  layers are only named after their components.
- Animations: it copies one moment, with movement stopped.
- What Figma can't draw: 3D tilts, tiled gradients, some filters, and text from CSS counters (code line numbers).
- A panel that scrolls inside the page and is taller than 20,000px is cut off there.

## Privacy

Lofting sends no counts or other data anywhere. Its browser loads the pages you name (with `--site`, that site's
sitemap and pages too), as any browser would, and the copy stays on your computer.

## Licence

Free to use. All rights reserved: see LICENSE. Lofting is not affiliated with Figma.
