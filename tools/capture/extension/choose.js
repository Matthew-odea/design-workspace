// The whole site's chooser, which worker.js opens: the site's pages, one of each kind, as a grid to pick from, with how
// long copying the picked pages will take. Each card's picture and words come from the page's own HTML (pages.mjs's
// about()), fetched without opening or drawing the page, so the grid costs seconds, not a capture a page.
const q = new URLSearchParams(location.search);
const [tab, url, first] = [Number(q.get('tab')), q.get('url'), Number(q.get('picked'))];
const SECONDS = 8; // a page, roughly: a 10-page company site took 54 and 75 seconds, lofting.dev's 3 took 15 (20 Nov 2026)
const $ = (id) => document.getElementById(id);
const host = __pages.host(url);
document.title = `Copy pages from ${host} · Lofting`;

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const about = (seconds) => (seconds < 60 ? `about ${Math.max(10, Math.round(seconds / 10) * 10)} seconds` : `about ${plural(Math.round(seconds / 60), 'minute')}`);
const boxes = () => [...document.querySelectorAll('input[name=page]')];
function sum() {
  const n = boxes().filter((b) => b.checked).length;
  $('count').textContent = n ? `${plural(n, 'page')} picked · ${about(n * SECONDS)}` : 'No pages picked';
  $('warn').textContent = n > 30 ? 'A lot of pages: your tab is busy while they copy, and the paste is large.' : 'Keep the tab in front while the pages copy.';
  $('copy').disabled = !n;
  $('copy').textContent = n ? `Copy ${plural(n, 'page')}` : 'Copy';
}

function card(page, i) {
  const li = document.createElement('li');
  li.innerHTML = `<label><input type="checkbox" name="page"><div class="card"><span class="tick"></span><div class="shot"><div class="stand-in"></div></div><div class="words"><div class="title"></div><div class="path"></div><div class="like"></div></div></div></label>`;
  const box = li.querySelector('input');
  box.value = page.path;
  box.checked = i < first;
  box.addEventListener('change', sum);
  li.querySelector('.stand-in').textContent = page.path;
  li.querySelector('.title').textContent = page.path === '/' ? 'Home' : page.path.split('/').pop();
  li.querySelector('.path').textContent = page.path;
  const like = page.label.match(/\(and (\d+) like it\)/)?.[1];
  li.querySelector('.like').textContent = like ? `Stands for ${plural(Number(like) + 1, 'page')} made from one template` : '';
  return li;
}

// The page drawn from its own HTML, shrunk into its card: without its scripts (a frame that may run none), so it costs
// a little drawing, not a capture. A page built by its scripts alone draws blank, so one whose HTML has almost no text
// shows its share picture instead, if it has one.
const WIDTH = 1440;
function drawn(html, at) {
  const clean = html
    .replace(/<(script|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, '');
  const words = clean.replace(/<style\b[\s\S]*?<\/style\s*>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (words.length < 200) return null;
  const base = `<base href="${at.replace(/"/g, '&quot;')}">`;
  const frame = document.createElement('iframe');
  frame.sandbox = ''; // no scripts, forms, pop-ups or navigation, and none of this page's access
  frame.loading = 'lazy';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.srcdoc = /<head\b[^>]*>/i.test(clean) ? clean.replace(/<head\b[^>]*>/i, (m) => m + base) : base + clean;
  return frame;
}

// Each page's HTML, for its title and preview, six at a time, as its card comes into view: a site with hundreds of kinds
// of page downloads only those the reader scrolls to.
function previews(pages, items) {
  const queue = [];
  let running = 0;
  const pump = () => {
    while (running < 6 && queue.length) {
      const i = queue.shift();
      running++;
      preview(pages[i], items[i]).finally(() => (running--, pump()));
    }
  };
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) (seen.unobserve(e.target), queue.push(items.indexOf(e.target)));
    pump();
  }, { rootMargin: '400px' });
  items.forEach((item) => seen.observe(item));
}
async function preview(page, item) {
  const at = new URL(page.path, url).href;
  const html = await fetch(at, { credentials: 'include' }).then((r) => (r.ok ? r.text() : ''), () => '');
  const { title, description, image } = __pages.about(html, at);
  if (title) item.querySelector('.title').textContent = title;
  if (description) item.querySelector('label').title = description;
  const shot = drawn(html, at) ?? (image && Object.assign(document.createElement('img'), { src: image, alt: '', referrerPolicy: 'no-referrer', onerror: (e) => e.target.remove() }));
  if (shot) item.querySelector('.shot').prepend(shot);
}

async function start() {
  const found = await chrome.runtime.sendMessage({ find: { tab, url } });
  if (!found || found.error) {
    $('heading').textContent = `Couldn't find the pages of ${host}`;
    $('found').textContent = found?.error ?? 'Close this window and try again.';
    return;
  }
  const { pages, from, found: addresses } = found;
  $('heading').textContent = `Copy pages from ${host}`;
  $('found').textContent = `${plural(pages.length, 'kind')} of page, from ${from === 'sitemap' ? `the ${plural(addresses, 'address', 'addresses')} in its sitemap` : 'the links on this page'}. Pages made from one template show once. Pick the ones to copy: they paste as one frame each, side by side.`;
  const items = pages.map(card);
  $('pages').append(...items);
  // Every card is as wide as the first; the drawn previews scale to it.
  new ResizeObserver(() => document.body.style.setProperty('--scale', (items[0].querySelector('.shot').clientWidth / WIDTH).toFixed(4))).observe(items[0]);
  document.querySelector('.tools').hidden = false;
  sum();
  $('all').onclick = () => (boxes().forEach((b) => (b.checked = true)), sum());
  $('none').onclick = () => (boxes().forEach((b) => (b.checked = false)), sum());
  $('copy').onclick = async () => {
    const picked = new Set(boxes().filter((b) => b.checked).map((b) => b.value));
    await chrome.runtime.sendMessage({ copy: { tab, url, pages: pages.filter((p) => picked.has(p.path)) } }).catch(() => {}); // no reply comes
    window.close();
  };
  previews(pages, items);
}

$('cancel').onclick = () => window.close();
addEventListener('keydown', (e) => e.key === 'Escape' && window.close());
start();
