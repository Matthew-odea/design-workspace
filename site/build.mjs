// node site/build.mjs: writes site/privacy/index.html from the extension's privacy policy, so there is one copy to edit.
// shortcut: handles only what privacy.md uses (a heading, paragraphs, **bold**, `code`, <address>); use a Markdown package if it grows.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const md = readFileSync(new URL('../tools/capture/extension/store/privacy.md', here), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');
const blocks = md.trim().split(/\n\s*\n/).map((b) => b.replace(/\n/g, ' '));
if (!blocks[0].startsWith('# ')) throw new Error('privacy.md should start with its title');
const title = blocks[0].slice(2);
const body = blocks.slice(1).map((b) => `  <p>${inline(b)}</p>`).join('\n');
writeFileSync(new URL('privacy/index.html', here), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="What the Lofting browser extension does with the pages you copy into Figma: they go to your clipboard and nowhere else.">
<link rel="canonical" href="https://lofting.dev/privacy/">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="https://lofting.dev/og.png">
<meta property="og:url" content="https://lofting.dev/privacy/">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../icon.png">
<link rel="stylesheet" href="../style.css">
<header><img src="../icon.png" alt=""><a href="/">Lofting</a></header>
<main>
  <h1>${esc(title)}</h1>
${body}
</main>
<footer><a href="/">Lofting</a></footer>
</html>
`);
