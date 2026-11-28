// lofting: copy a web page, or a whole site, into Figma as editable layers, from the command line or as an MCP server.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pasteKeys, writeClipboard } from './clipboard.mjs';
import { checkUrl, copy, summary } from './run.mjs';

const HELP = `Copy a web page into Figma as editable layers.

Usage:
  lofting <url>                 copy the page to the clipboard, then paste it into Figma
  lofting <url> --site          copy the whole site: one page of each kind, side by side in one paste
  lofting mcp                   run as an MCP server (stdio), for Claude, Cursor and other AI tools

Options:
  --pages <n>      with --site, how many pages to copy (default 10)
  --width <px>     the browser window's width (default 1440)
  --out <file>     save the copy to an HTML file instead of the clipboard
  --copy           with --out, put it on the clipboard as well
  --help           show this
  --version        show the version

It opens the page in the Google Chrome on this computer, without your logins: for a page behind a login, use the
Lofting browser extension (https://lofting.dev). Lofting sends no counts or other data anywhere.`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { site: { type: 'boolean' }, pages: { type: 'string' }, width: { type: 'string' }, out: { type: 'string' }, copy: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' } },
  });
  if (values.version) return console.log(VERSION);
  if (positionals[0] === 'mcp') return (await import('./mcp.mjs')).serve();
  if (values.help || positionals.length !== 1) {
    console.log(HELP);
    return void (process.exitCode = values.help ? 0 : 1);
  }
  const number = (v, name, fallback) => {
    if (v === undefined) return fallback;
    if (!/^\d+$/.test(v) || +v < 1) throw new Error(`--${name} takes a whole number, not "${v}".`);
    return +v;
  };
  const options = { site: !!values.site, pages: number(values.pages, 'pages', 10), width: number(values.width, 'width', 1440), progress: (t) => console.error(t) };
  const url = checkUrl(positionals[0]);
  const started = performance.now();
  console.error(options.site ? `Finding the pages of ${new URL(url).host}…` : `Copying ${url}…`);
  const result = await copy(url, options);
  const text = summary(result, (performance.now() - started) / 1000);
  let saved = values.out && resolve(values.out);
  if (saved) writeFileSync(saved, result.html);
  if (!saved || values.copy) {
    try {
      writeClipboard(result.html);
      console.log(`${text}\nPaste into Figma with ${pasteKeys}.`);
    } catch (err) {
      saved ??= resolve(`lofting-${new URL(result.url ?? url).hostname}.html`);
      writeFileSync(saved, result.html);
      console.log(`${text}\n${err.message} Saved the copy to ${saved} instead.`);
      process.exitCode = 3;
    }
  } else console.log(text);
  if (saved && process.exitCode !== 3) console.log(`Saved the copy to ${saved}.`);
}

main().catch((err) => {
  console.error(String(err?.message ?? err));
  process.exitCode = 1;
});
