// `lofting mcp`: the same copies as tools for an AI assistant, over stdio. Each copy goes on the clipboard and into a file,
// and the person pastes it into Figma themselves.
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { pasteKeys, writeClipboard } from './clipboard.mjs';
import { checkUrl, copy, listPages, summary } from './run.mjs';

const PASTE = `The copy is on the user's clipboard: they paste it into Figma themselves with ${pasteKeys}, where it lands as editable layers. Tell them to. It is also saved as an HTML file, whose path the result gives.`;

// A copy as the tool's answer: what it found, where the clipboard stands, and the saved file.
async function answer(url, options) {
  const started = performance.now();
  const result = await copy(checkUrl(url), options);
  const text = summary(result, (performance.now() - started) / 1000);
  const dir = join(tmpdir(), 'lofting');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new URL(result.url ?? url).hostname}-${Date.now()}.html`);
  writeFileSync(file, result.html);
  let clipboard;
  try {
    writeClipboard(result.html);
    clipboard = `It's on the clipboard: paste into Figma with ${pasteKeys}.`;
  } catch (err) {
    clipboard = `It isn't on the clipboard: ${err.message}`;
  }
  return { content: [{ type: 'text', text: `${text}\n${clipboard}\nSaved to ${file}` }] };
}

const failed = (err) => ({ isError: true, content: [{ type: 'text', text: String(err?.message ?? err) }] });

export async function serve() {
  const server = new McpServer({ name: 'lofting', version: VERSION });
  server.registerTool('copy_page', {
    title: 'Copy a page into Figma',
    description: `Opens a web page in a headless Chrome and copies it as Figma layers, named after its UI components (MUI, shadcn/ui and others). ${PASTE} Pages behind a login can't be reached: the browser isn't signed in.`,
    inputSchema: { url: z.string().describe('The page, starting with http:// or https://'), width: z.number().int().min(320).max(3840).optional().describe('The browser window width in pixels (default 1440)') },
  }, ({ url, width }) => answer(url, { width }).catch(failed));
  server.registerTool('copy_site', {
    title: 'Copy a whole site into Figma',
    description: `Finds a site's pages (its sitemap, else its links), keeps one page of each kind with the home page first, and copies them as one paste: a frame per page, side by side, named by its address. ${PASTE} Use list_site_pages first to see which pages it would copy.`,
    inputSchema: { url: z.string().describe("The site's address, starting with http:// or https://"), pages: z.number().int().min(1).max(50).optional().describe('How many pages to copy (default 10)') },
  }, ({ url, pages }) => answer(url, { site: true, pages }).catch(failed));
  server.registerTool('list_site_pages', {
    title: "List a site's pages",
    description: 'Lists the pages copy_site would pick from, in its order: one of each kind, home first, each with a label saying how many pages share its template. Copies nothing.',
    inputSchema: { url: z.string().describe("The site's address, starting with http:// or https://") },
  }, async ({ url }) => {
    try {
      const { from, found, pages } = await listPages(checkUrl(url));
      const lines = pages.map((p, i) => `${i + 1}. ${p.label}`);
      return { content: [{ type: 'text', text: `${pages.length} kinds of page, from the site's ${from === 'sitemap' ? 'sitemap' : 'links'} (${found} addresses found). copy_site copies the first 10 unless told otherwise:\n${lines.join('\n')}` }] };
    } catch (err) {
      return failed(err);
    }
  });
  await server.connect(new StdioServerTransport());
}
