// Capture a whole site: find its pages, keep one of each kind, and capture them all as one screen set.
//   node site.mjs <url> [--limit 20] [--page <figma page id>]
// The pages come from the site's sitemap (sitemap.xml, or those robots.txt names), else from following its own links
// from <url>, and one page of each kind is kept (pages.mjs, shared with the extension). It writes the set to
// out/sites/<host>.mjs and captures it to out/<host>/, like any set (capture.mjs). Then, as for any set: paste
// out/<host>/ (copy.mjs, or cdp.py's paste), and `node layout.mjs out/sites/<host>.mjs` lays the frames out as a site
// map on --page (the paste page by default): a column per top-level section, each frame named by its address.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { workspace } from './workspace.mjs';
import { fromSitemaps, host, pick, settle } from './pages.mjs';

const here = new URL('.', import.meta.url).pathname;

// No sitemap: the links on start, then on the pages it links to, in the order found, visiting at most `visits` pages.
export async function fromLinks(start, visits) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const found = [start];
  try {
    for (let i = 0; i < found.length && i < visits; i++) {
      if (pick(found.slice(i, i + 1), start, 1).length === 0) continue; // another site's page: don't visit it
      await page.goto(found[i], { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      for (const href of await page.evaluate(() => [...document.links].map((a) => a.href)).catch(() => [])) if (!found.includes(href)) found.push(href);
    }
  } finally {
    await browser.close();
  }
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : fallback);
  const limit = Number(option('--limit', 20));
  const figmaPage = option('--page', workspace.figma.pastePage);
  const [start] = args;
  if (!start?.includes('://')) {
    console.error('Usage: node site.mjs <url> [--limit 20] [--page <figma page id>]');
    process.exit(1);
  }
  let urls = await fromSitemaps(start);
  const source = urls.length ? 'its sitemap' : 'its links';
  if (!urls.length) urls = await fromLinks(start, limit * 2);
  const pages = await settle(pick([new URL('/', start).href, start, ...urls], start, limit), start); // home, linked or not
  console.log(`${pages.length} pages from ${source} (${urls.length} addresses found):\n${pages.map((p) => `  ${p.label}`).join('\n')}`);

  const name = host(start);
  const screens = pages.map((p, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${p.path.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'home'}`, ...p }));
  const sections = [...new Set(screens.map((s) => s.section))];
  const flow = {
    page: figmaPage,
    row: name,
    stages: sections.map((sec) => [sec, screens.filter((s) => s.section === sec).map((s) => s.name)]),
    labels: Object.fromEntries(screens.map((s) => [s.name, s.label])),
  };
  mkdirSync(`${here}out/sites`, { recursive: true });
  const file = `${here}out/sites/${name}.mjs`;
  writeFileSync(file, `// Written by site.mjs from ${start}.\nexport const baseUrl = ${JSON.stringify(new URL(start).origin)};\nexport default ${JSON.stringify(screens.map(({ name, path }) => ({ name, path })), null, 1)};\nexport const flow = ${JSON.stringify(flow, null, 1)};\n`);
  console.log(`Wrote ${file}. Capturing it…`);
  execFileSync(process.execPath, [`${here}capture.mjs`, file], { stdio: 'inherit' });
  console.log(`Next: paste out/${name}/, then node layout.mjs ${file}`);
}
