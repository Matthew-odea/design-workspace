// Self-check for the lofting package: the clipboard commands each system would run, the command line, and the MCP server
// over stdio (list its tools, list a site's pages, copy a page and a site), all against a small site served here.
//   node check.mjs [path to lofting]     the built dist/lofting.mjs by default, or an installed copy's bin
// The clipboard is left alone (LOFTING_CLIPBOARD=off): each copy is read back from the file it saves.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { cfHtml, clipboardCommands } from './src/clipboard.mjs';

const here = new URL('.', import.meta.url).pathname;
const bin = resolve(process.argv[2] ?? `${here}dist/lofting.mjs`);
const env = { ...process.env, LOFTING_CLIPBOARD: 'off' };

// Windows' HTML format: the offsets in its header point at the HTML and at the copy itself, in bytes.
const html = '<meta charset="utf-8"><span>Café</span>';
const cf = Buffer.from(cfHtml(html));
const at = (name) => +cf.toString().match(new RegExp(`${name}:(\\d+)`))[1];
assert.equal(cf.subarray(at('StartFragment'), at('EndFragment')).toString(), html);
assert.match(cf.subarray(at('StartHTML'), at('EndHTML')).toString(), /^<html><body><!--StartFragment-->.*<!--EndFragment--><\/body><\/html>$/);
assert.equal(at('EndHTML'), cf.length);
// The command each system runs. Only macOS's is run for real, by hand (see CLAUDE.md); these say what the others would run.
assert.deepEqual(clipboardCommands('darwin', {}, '/t/c.html').map((c) => [c.cmd, c.args.at(-1)]), [['osascript', '/t/c.html']]);
const [win] = clipboardCommands('win32', {}, 'C:\\t\\c.html');
assert.equal(win.cmd, 'powershell.exe');
assert.deepEqual(win.env, { LOFTING_FILE: 'C:\\t\\c.html' });
assert.ok(win.args.includes('-STA') && win.args.at(-1).includes("SetData('HTML Format'"));
assert.deepEqual(clipboardCommands('linux', { WAYLAND_DISPLAY: 'wayland-0', DISPLAY: ':0' }, '/t/c.html').map((c) => [c.cmd, ...c.args]), [
  ['wl-copy', '--type', 'text/html'],
  ['xclip', '-selection', 'clipboard', '-t', 'text/html', '-i', '/t/c.html'],
]);
assert.equal(clipboardCommands('linux', { WAYLAND_DISPLAY: 'wayland-0' }, 'f')[0].stdin, true);
assert.deepEqual(clipboardCommands('linux', {}, 'f'), []);
console.log('clipboard commands: as expected');

// A small site with no sitemap: a home page linking to the others, three pages of one kind, and a masked picture.
const PIC = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#c00"/></svg>';
const page = (title, body) => `<!doctype html><title>${title}</title><nav><a href="/">Home</a> <a href="/about">About</a> <a href="/products/a">A</a> <a href="/products/b">B</a> <a href="/products/c">C</a></nav><main>${body}</main>`;
const server = createServer((req, res) => {
  if (req.url === '/pic.svg') return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end(PIC);
  const body = { '/': page('Lofting check', '<h1>Hello from Lofting</h1><button class="MuiButton-root">Go</button><img src="/pic.svg" style="mask-image: linear-gradient(black, transparent)"><div style="position:fixed;bottom:0">We use cookies. <button>Accept</button></div>'), '/about': page('About', '<h1>About us</h1>') }[req.url] ?? (req.url.startsWith('/products/') ? page('Product', `<h1>Product ${req.url.slice(10)}</h1>`) : null);
  res.writeHead(body ? 200 : 404, { 'content-type': 'text/html' }).end(body ?? 'Not found');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const site = `http://127.0.0.1:${server.address().port}/`;
const dir = mkdtempSync(join(tmpdir(), 'lofting-check-'));

// A saved copy, decoded: Figma's snapshot, with every text in it.
const snapshotOf = (file) => {
  const saved = readFileSync(file, 'utf8');
  if (!file.startsWith(dir)) rmSync(file); // the MCP server's, in the system's temporary folder
  const doc = JSON.parse(Buffer.from(saved.match(/\(figh2d\)(.*?)\(\/figh2d\)/)[1], 'base64').toString());
  const texts = [];
  (function walk(n) {
    if (n.nodeType === 3) texts.push(n.text);
    n.childNodes?.forEach(walk);
  })(doc.root);
  return { doc, text: texts.join(' ') };
};

try {
  // Not execFileSync: the site is served from this process, which has to stay free to answer.
  const run = async (...args) => (await promisify(execFile)(process.execPath, [bin, ...args], { env, maxBuffer: 1e8 })).stdout;
  assert.equal((await run('--version')).trim(), JSON.parse(readFileSync(`${here}package.json`, 'utf8')).version);
  assert.match(await run('--help'), /lofting mcp/);
  const out = join(dir, 'home.html');
  assert.match(await run(site, '--out', out), /Copied "Lofting check" in [\d.]+ s: [\d,]+ layers\.\nComponents found \(MUI\): Button/);
  const home = snapshotOf(out);
  assert.match(home.text, /Hello from Lofting/);
  assert.doesNotMatch(home.text, /We use cookies/, 'a cookie banner is left out');
  assert.ok(Object.keys(home.doc.assets).some((k) => k.startsWith('data:image/png')), 'the masked picture comes out as a picture of itself');
  console.log('command line: copies a page to a file');

  const client = new Client({ name: 'lofting-check', version: '0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [bin, 'mcp'], env, stderr: 'inherit' }));
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ['copy_page', 'copy_site', 'list_site_pages']);
    assert.ok(tools.filter((t) => t.name.startsWith('copy')).every((t) => /paste it into Figma themselves with (Cmd|Ctrl)\+V/.test(t.description)));
    const text = async (name, args) => {
      const r = await client.callTool({ name, arguments: args });
      assert.ok(!r.isError, r.content[0].text);
      return r.content[0].text;
    };
    const list = await text('list_site_pages', { url: site });
    assert.match(list, /3 kinds of page, from the site's links/);
    assert.match(list, /1\. \/\n2\. \/about\n3\. \/products\/a \(and 2 like it\)/);
    const one = await text('copy_page', { url: site, width: 1024 });
    assert.match(one, /It isn't on the clipboard: The clipboard is switched off/);
    const page1 = snapshotOf(one.match(/Saved to (.+)$/m)[1]);
    assert.equal(page1.doc.documentRect.width, 1024);
    assert.match(page1.text, /Hello from Lofting/);
    const two = await text('copy_site', { url: site, pages: 2 });
    assert.match(two, /Copied 2 pages of 127\.0\.0\.1/);
    const merged = snapshotOf(two.match(/Saved to (.+)$/m)[1]);
    assert.equal(merged.doc.root.childNodes.length, 2);
    assert.match(merged.text, /Hello from Lofting.*About us/);
    const bad = await client.callTool({ name: 'copy_page', arguments: { url: 'file:///etc/hosts' } });
    assert.ok(bad.isError && /http:\/\/ or https:\/\//.test(bad.content[0].text));
    console.log('MCP server: lists its tools and a site\'s pages, copies a page and a site');
  } finally {
    await client.close();
  }
} finally {
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
console.log(`lofting checks pass (${bin})`);
