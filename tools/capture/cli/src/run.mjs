// A copy and what it found in words, shared by the command line (cli.mjs) and the MCP server (mcp.mjs).
import { captureSite, capturePage, newContext, openBrowser, sitePages } from './capture.mjs';

const plural = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;

// What a copy found, in a few plain lines.
export function summary(copy, seconds) {
  const lines = [];
  const what = copy.copied ? `${plural(copy.copied.length, 'page')} of ${copy.title}` : `"${copy.title}"`;
  lines.push(`Copied ${what} in ${seconds.toFixed(1)} s: ${plural(copy.layers, 'layer')}.`);
  if (copy.components.length) {
    const names = copy.components.slice(0, 8).join(', ') + (copy.components.length > 8 ? ` and ${copy.components.length - 8} more` : '');
    lines.push(`Components found${copy.kits.length ? ` (${copy.kits.join(', ')})` : ''}: ${names}. Their layers are named after them.`);
  }
  if (copy.copied) {
    lines.push(...copy.copied.map((label) => `  ${label}`));
    if (copy.copied.some((label) => label.includes(' like it)'))) lines.push('Pages made from the same template were copied once.');
    if (copy.skipped.length) lines.push(`Couldn't copy ${copy.skipped.join(', ')}.`);
    if (copy.more > 0) lines.push(`The site has ${plural(copy.more, 'more kind')} of page; copy more with --pages.`);
  }
  lines.push(...(copy.notes ?? []));
  return lines.join('\n');
}

// One page, or the whole site, in its own browser, closed afterwards.
export async function copy(url, { site = false, pages = 10, width = 1440, progress } = {}) {
  const browser = await openBrowser();
  try {
    const context = await newContext(browser, width);
    return site ? await captureSite(context, url, pages, progress) : await capturePage(context, url);
  } finally {
    await browser.close().catch(() => {});
  }
}

export const checkUrl = (url) => {
  let u;
  try {
    u = new URL(url);
  } catch {}
  if (!u || !/^https?:$/.test(u.protocol)) throw new Error(`Give a web address starting with http:// or https://, not "${url}".`);
  return u.href;
};

// The pages a whole-site copy picks from, one of each kind, home first.
export async function listPages(url) {
  const browser = await openBrowser();
  try {
    return await sitePages(await newContext(browser), url);
  } finally {
    await browser.close().catch(() => {});
  }
}
