// The page as Figma's own web-capture format ("h2d", version 2): a snapshot of the DOM that Figma's editor turns into
// layers itself. Figma's desktop app takes this from a Chrome copy; it drops our finished layers (convert()) when Chrome
// has tagged the clipboard with the page they came from, which every Chrome copy is (QA.md, "The Chrome extension").
// Run it after page.mjs's fixes (icons drawn as SVG, dashes, masks, lifted dialogs), so Figma's import gets them too.
// Each element names its layer through owningReactComponent, which Figma's import uses before anything else.
import { muiName } from './page.mjs';
import { alike, linked as linkedTo, recognise } from './components.mjs';

// The styles Figma's own capture records, by their CSS names: the list in its capture script (mcp.figma.com's
// html-to-design/capture.js, read 10 Dec 2026). Recording only what it wrote on mui.com and Wikipedia lost gradient text
// (background-clip: text), text shadows and blend modes. Each element keeps the ones that differ from a plain <div>, as
// Figma's does: measured against each tag's own defaults, a <b> lost its bold and a <p> its bottom margin.
const STYLES = ['accent-color', 'backdrop-filter', 'background-attachment', 'background-blend-mode', 'background-clip',
  'background-origin', 'border-image-outset', 'border-image-repeat', 'border-image-slice', 'border-image-source',
  'border-image-width', 'clip-rule', 'color-scheme', 'column-count', 'column-fill', 'column-rule-color',
  'column-rule-style', 'column-rule-width', 'column-span', 'container-type', 'direction', 'font-feature-settings',
  'font-kerning', 'font-optical-sizing', 'font-palette', 'font-size-adjust', 'font-stretch', 'font-variation-settings',
  'grid-auto-columns', 'grid-auto-flow', 'grid-auto-rows', 'isolation', 'justify-self', 'line-break',
  'list-style-position', 'mask-mode', 'mask-origin', 'mix-blend-mode', 'order', 'outline-offset', 'stroke-dashoffset',
  'stroke-miterlimit', 'text-combine-upright', 'text-orientation', 'text-shadow', 'text-wrap-style', 'perspective',
  'perspective-origin', 'transform-style', 'translate', 'backface-visibility', 'transition-property',
  '-webkit-text-fill-color', 'will-change', 'writing-mode', 'rotate', 'scale', 'align-content', 'align-items', 'align-self', 'appearance', 'aspect-ratio', 'background-color',
  'background-image', 'background-position-x', 'background-position-y', 'background-repeat', 'background-size',
  ...['top', 'right', 'bottom', 'left'].flatMap((s) => [`border-${s}-color`, `border-${s}-style`, `border-${s}-width`]),
  'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius',
  'border-collapse', 'border-spacing', 'bottom', 'box-shadow', 'box-sizing', 'clear', 'clip', 'clip-path', 'color',
  'column-gap', 'column-width', 'contain', 'content', 'content-visibility', 'display', 'flex-basis', 'flex-direction',
  'flex-grow', 'flex-shrink', 'flex-wrap', 'float', 'font-family', 'font-size', 'font-style', 'font-weight',
  'grid-column-end', 'grid-column-start', 'grid-row-end', 'grid-row-start', 'grid-template-areas',
  'grid-template-columns', 'grid-template-rows', 'height', 'justify-content', 'justify-items', 'left', 'letter-spacing',
  'line-height', 'list-style-image', 'list-style-type', 'margin-bottom', 'margin-left', 'margin-right', 'margin-top',
  'mask-image', 'mask-position', 'mask-repeat', 'mask-size', 'max-height', 'max-width', 'min-height', 'min-width',
  'object-fit', 'opacity', 'outline-color', 'outline-style', 'outline-width', 'overflow', 'overflow-x', 'overflow-y',
  'padding-bottom', 'padding-left', 'padding-right', 'padding-top', 'position', 'quotes', 'right', 'row-gap',
  'text-align', 'text-decoration-color', 'text-decoration-line', 'text-decoration-style', 'text-indent',
  'text-overflow', 'text-transform', 'top', 'transform', 'transform-origin', 'vertical-align', 'visibility',
  'white-space', 'width', 'z-index'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'META', 'LINK', 'HEAD', 'TITLE', 'BASE']);
const camel = (p) => p.replace(/^-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase()); // -webkit-x as Figma's webkitX
// SVG paint that lives in CSS, written onto the copy as attributes so the markup draws on its own.
// A gradient's stops too: shadcn's charts colour them with a CSS variable (stop-color="var(--color-desktop)"), which
// Figma read as black, so the chart's fading area came out solid grey.
const SVG_PAINT = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
  'stroke-linejoin', 'stroke-dasharray', 'opacity', 'color', 'visibility', 'stop-color', 'stop-opacity'];
// Text in an SVG takes its font from the page's CSS too; without it Figma draws a chart's labels in its default serif.
const SVG_FONT = ['font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline'];

const base64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

// A UI library's component (components.mjs) as the component of the same name in a Figma library, from the library's
// table (extension/library.mjs): a value for each variant property where the element's classes or data attributes name
// one ("outlined", "sizeSmall", "sm" for Small), its state, its text and which of its parts (a start icon) it has. Only
// values the library offers, as Figma drops an instance whose variant doesn't exist. Null for anything else.
// Only a component whose whole content the instance can carry swaps: one that holds no other component (icons and MUI's
// ripple aside: a Stack or an AppBar would lose everything in it), no picture (an avatar's photo), at most one line of
// text, and isn't inline (a link in a paragraph would break the paragraph's flow).
const DECORATION = /Icon$|^Icon|^TouchRipple$|Ripple$/;
const leaf = (el) => {
  if (getComputedStyle(el).display === 'inline') return false;
  if (el.querySelector('img, picture, video, canvas, iframe')) return false;
  for (const inner of el.querySelectorAll('*')) {
    const name = recognise(inner)?.name;
    if (name && !DECORATION.test(name)) return false;
  }
  // Lines from the text alone: an icon sits a little above or below it.
  const range = document.createRange();
  const boxes = [];
  for (const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); walk.nextNode(); ) {
    if (!walk.currentNode.data.trim()) continue;
    range.selectNodeContents(walk.currentNode);
    boxes.push(...[...range.getClientRects()].filter((r) => r.width && r.height));
  }
  boxes.sort((a, b) => a.top - b.top);
  return boxes.every((b, i) => !i || b.top - boxes[i - 1].top < boxes[i - 1].height / 2);
};

export function fromLibrary(el, library) {
  const found = recognise(el);
  const entry = found && library.components[found.name];
  if (!entry || !leaf(el)) return null;
  // Its text needs somewhere to go, and an icon alone is its content, which an instance shows as the library's own icon.
  const text = (() => {
    const copy = el.cloneNode(true);
    for (const icon of copy.querySelectorAll('svg, [data-icon], .material-icons, [class*="material-symbols"], .anticon')) icon.remove();
    return copy.textContent.trim();
  })();
  if (text && !entry.text) return null;
  if (!text && el.querySelector('svg, [data-icon], .material-icons, [class*="material-symbols"], .anticon')) return null;
  const said = new Set(found.words.flatMap(alike));
  const plain = (o) => o.toLowerCase().replace(/\s+/g, '');
  const variantProps = {};
  for (const [prop, options] of Object.entries(entry.variants ?? {})) {
    const p = plain(prop);
    let hit = options.find((o) => alike(plain(o)).some((w) => said.has(w) || said.has(p + w)));
    if (!hit && p === 'state') {
      const state = ['disabled', 'focused', 'selected'].find((s) => found.states[s]) ?? 'enabled';
      hit = options.find((o) => plain(o) === state) ?? (state === 'enabled' ? options.find((o) => /^(default|rest|normal)$/i.test(o)) : undefined);
    }
    if (!hit && p in found.states) hit = options.find((o) => (found.states[p] ? /^(true|yes|on)$/i : /^(false|no|off)$/i).test(o));
    if (hit) variantProps[prop] = hit;
  }
  if (entry.text && text) variantProps[entry.text] = text;
  for (const [prop, part] of Object.entries(entry.parts ?? {})) variantProps[prop] = found.part(part);
  return { assetKey: entry.key, variantProps };
}

// mark: mark the library's components in the snapshot for Figma to swap, which it does only while its switch is on
// (worker.js checks); either way they're noted for our own layers.
export async function snapshot(title = document.title, given = {}, library = null, mark = true) {
  // A plain <div> in a blank frame gives the defaults to leave out.
  const blank = document.body.appendChild(document.createElement('iframe'));
  blank.style.cssText = 'position: fixed; left: -10000px; width: 100px; height: 100px; visibility: hidden';
  const plain = blank.contentDocument.body.appendChild(blank.contentDocument.createElement('div'));
  const plainStyle = blank.contentWindow.getComputedStyle(plain);
  const def = Object.fromEntries(STYLES.map((p) => [p, plainStyle.getPropertyValue(p)]));

  let next = 0;
  const id = () => `h2d-node-${next++}`;
  const assets = {};
  const unfetched = [];
  let components = 0;
  const fonts = {};
  const pending = [];
  const ctx = document.createElement('canvas').getContext('2d');
  const [sx, sy] = [scrollX, scrollY];
  const rectOf = (r) => ({ x: r.x + sx, y: r.y + sy, width: r.width, height: r.height });

  const asset = (url) => {
    if (!url || assets[url]) return;
    if (given[url]) return void (assets[url] = { url, blob: given[url] });
    assets[url] = { url, blob: null };
    pending.push(fetch(url).then((r) => r.blob()).then(async (blob) => {
      const data = await new Promise((done) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result);
        reader.readAsDataURL(blob);
      });
      assets[url].blob = { type: blob.type, base64Blob: data.replace(/^data:[^;]*/, 'data:application/octet-stream') };
    }).catch(() => {
      // Another site's picture that won't share itself: the extension reads it from the browser's cache and gives it.
      delete assets[url];
      unfetched.push(url);
    }));
  };

  const font = (cs) => {
    const family = cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
    const key = family.toLowerCase();
    fonts[key] ??= { familyName: family, faces: [], usages: [] };
    const usage = { fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, fontStretch: cs.fontStretch, fontSize: cs.fontSize };
    if (fonts[key].usages.some((u) => Object.keys(usage).every((k) => u[k] === usage[k]))) return;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} "${family}"`;
    const m = ctx.measureText('Hg');
    fonts[key].usages.push({ ...usage, metrics: { fontBoundingBoxAscent: m.fontBoundingBoxAscent, fontBoundingBoxDescent: m.fontBoundingBoxDescent } });
  };

  // The whole page, from the top (the extension scrolls there first), so boxes are where the page lays them out. Leave
  // out what's wholly off it, and stop boxes at its bottom edge, or Figma grows the frame to them. An element off the
  // page stays when something inside it shows. A box with no size (display: contents, an empty span) reports the
  // page's corner, so it doesn't count.
  const page = { width: document.documentElement.scrollWidth, height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) };
  const shows = (r) => (r.width > 0 || r.height > 0) && r.right >= 0 && r.bottom >= 0 && r.left <= page.width && r.top <= page.height;

  // The top of a piece's first and last line, kept off the snapshot, for breaking lines where the browser did.
  const lined = (node, boxes) => {
    if (boxes.length) Object.defineProperty(node, 'lines', { value: [boxes[0].top, boxes.at(-1).top] });
    return node;
  };
  // An inline box that draws nothing of its own.
  const bare = (el) => {
    const s = getComputedStyle(el);
    return s.display === 'inline' && s.position === 'static' && s.opacity === '1' && s.textDecorationLine === 'none' && s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.backgroundImage === 'none' && s.maskImage === 'none' &&
      ['Top', 'Right', 'Bottom', 'Left'].every((d) => !parseFloat(s[`border${d}Width`]) && !parseFloat(s[`padding${d}`]));
  };
  let floats;
  const hasFloat = () => (floats ??= [...document.querySelectorAll('body *')].some((e) => getComputedStyle(e).float !== 'none'));

  const text = (nodes, cs) => {
    const range = document.createRange();
    range.setStart(nodes[0], 0);
    range.setEnd(nodes.at(-1), nodes.at(-1).length);
    if (!shows(range.getBoundingClientRect())) return null;
    const boxes = [...range.getClientRects()].filter((r) => r.width > 0);
    const lines = new Set(boxes.map((r) => Math.round(r.top + r.height / 2)));
    font(cs);
    let value = nodes.map((n) => n.data).join('');
    // Figma trims a text's edge spaces, which the page draws between inline pieces ("text-5xl text-white" lost its
    // gaps). A no-break space survives, and at the end of a line it draws nothing; centred text keeps its own.
    const keeps = /^pre|break-spaces/.test(cs.whiteSpace); // otherwise a run of spaces and newlines draws as one space
    // Only a space the browser draws: one it collapsed at a line's edge drew in Figma, underlined in a link (MDN's footer).
    const edge = document.createRange();
    const drawn = (node, from, to) => (edge.setStart(node, from), edge.setEnd(node, to), [...edge.getClientRects()].some((r) => r.width > 0));
    const first = nodes[0].data.length - nodes[0].data.trimStart().length;
    const last = nodes.at(-1).data.length - nodes.at(-1).data.trimEnd().length;
    if (/^(start|left|justify)$/.test(cs.textAlign)) value = value.replace(keeps ? /^ +| +$/g : /^\s+|\s+$/g, (m, at) => (keeps || (at ? drawn(nodes.at(-1), nodes.at(-1).length - last, nodes.at(-1).length) : drawn(nodes[0], 0, first)) ? '\u00a0'.repeat(keeps ? m.length : 1) : ''));
    const node = lined({ nodeType: 3, id: id(), text: value, rect: rectOf(range.getBoundingClientRect()), lineCount: Math.max(1, lines.size) }, boxes);
    Object.defineProperty(node, 'dom', { value: nodes }); // for splitting it into lines
    return node;
  };

  // Figma's SVG import reads lab() and lch() as black (oklch() it reads), and Chrome gives colours that way: shadcn's
  // charts are coloured in lab(). So those go in as rgba().
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const srgb = (value) => value.replace(/\b(?:lab|lch|color)\([^)]*\)/g, (c) => {
    const alpha = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c);
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = c.replace(/\s*\/\s*[\d.]+%?\s*\)$/, ')');
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
    return `rgba(${r}, ${g}, ${b}, ${alpha ? (alpha[2] ? alpha[1] / 100 : +alpha[1]) : 1})`;
  });

  const svg = (el) => {
    const copy = el.cloneNode(true);
    const from = [el, ...el.querySelectorAll('*')];
    const to = [copy, ...copy.querySelectorAll('*')];
    from.forEach((src, i) => {
      const cs = getComputedStyle(src);
      for (const p of SVG_PAINT) to[i].setAttribute(p, srgb(cs.getPropertyValue(p)));
      // A gradient fill page.mjs swapped for its first stop, for our own layers (shadcn's chart areas came out solid).
      for (const p of ['fill', 'stroke']) if (src.dataset?.[`${p}Url`]) to[i].setAttribute(p, src.dataset[`${p}Url`]), to[i].style.removeProperty(p);
      if (src instanceof SVGTextContentElement) {
        // Figma's SVG import drops a family name in double quotes, as Chrome gives them ("IBM Plex Sans"); single quotes work.
        for (const p of SVG_FONT) to[i].setAttribute(p, cs.getPropertyValue(p).replace(/"/g, "'"));
        font(cs);
      }
      // Figma's SVG import ignores filters, and MUI's charts brighten every area with filter: brightness(120%), so
      // put the brightness into the paint itself.
      const bright = /^brightness\(([\d.]+)(%?)\)$/.exec(cs.filter);
      if (bright) {
        const k = bright[2] ? bright[1] / 100 : +bright[1];
        for (const p of ['fill', 'stroke']) {
          const c = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(.*)\)$/.exec(to[i].getAttribute(p) ?? '');
          if (c) to[i].setAttribute(p, `rgba(${[c[1], c[2], c[3]].map((v) => Math.min(255, Math.round(v * k))).join(', ')}, ${c[4].replace(/^,\s*/, '') || 1})`);
        }
        to[i].removeAttribute('filter');
        to[i].style?.removeProperty('filter');
      }
    });
    const box = el.getBoundingClientRect();
    copy.setAttribute('width', `${box.width}px`);
    copy.setAttribute('height', `${box.height}px`);
    return copy.outerHTML;
  };

  const element = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || el.dataset?.captureCover !== undefined) return null; // the extension's picture over the window
    const tag = el.tagName.toUpperCase();
    const styles = {};
    // A z-index only counts on a positioned box or a flex or grid item; Chrome reports it anyway, and Figma's import
    // obeys it, so a plain box's stray z-index: 1 (Stripe's hero) lifted its section's background over the header.
    const zApplies = cs.position !== 'static' || /flex|grid/.test(el.parentElement ? getComputedStyle(el.parentElement).display : '');
    for (const p of STYLES) {
      if (p === 'z-index' && !zApplies) continue;
      const v = cs.getPropertyValue(p);
      // A size is the box's own, never the plain <div>'s; an inline box has none (Figma's never gives one).
      if (p === 'width' || p === 'height' ? v !== 'auto' : v !== def[p]) styles[camel(p)] = v;
    }
    // page.mjs draws each list marker as a box of its own, and Figma's import drew the item's own as well: two bullets.
    if (el.querySelector(':scope > [data-pseudo="::marker"]')) styles.listStyleType = 'none';
    if (styles.webkitTextFillColor === cs.color) delete styles.webkitTextFillColor; // as Figma's: only where it isn't the text's colour
    const attributes = {};
    for (const { name, value } of el.attributes) if (!/^(class|style|on)/.test(name) && !name.startsWith('data-')) attributes[name] = value;
    const box = el.getBoundingClientRect();
    const node = { nodeType: 1, id: id(), tag, attributes, styles, rect: rectOf(box), childNodes: [] };
    // Figma's import clips a <details> whatever its overflow, which cut off MDN's sidebar chevrons, hung out to its
    // left. As a <div> it clips only when the page does.
    if (tag === 'DETAILS' && cs.overflow === 'visible') node.tag = 'DIV';
    const name = el instanceof HTMLElement || el instanceof SVGElement ? muiName(el) : null;
    if (name) node.owningReactComponent = name;
    // A design-system component, as Figma's own capture reads it: Figma swaps the layer for an instance of that library
    // component on paste. data-figma-variant-props is JSON, e.g. {"Status":"In progress"}.
    const assetKey = el.getAttribute('data-figma-asset-key');
    if (assetKey) {
      let variantProps;
      try {
        variantProps = JSON.parse(el.getAttribute('data-figma-variant-props'));
      } catch {}
      node.figmaComponentMetadata = { assetKey, ...(variantProps && { variantProps }) };
      components++;
    } else if (library) {
      let linked = null;
      try {
        linked = fromLibrary(el, library);
      } catch {} // a library's property the page can't be asked about: the element stays plain layers
      if (linked) linkedTo.set(el, linked);
      if (linked && mark) (node.figmaComponentMetadata = linked), components++;
    }
    if (tag === 'SVG') {
      if (!shows(box)) return null;
      node.content = svg(el);
      return node;
    }
    if (el instanceof HTMLImageElement) {
      attributes.currentSrc = el.currentSrc || el.src;
      asset(attributes.currentSrc);
    }
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) attributes.value = el.value;
    for (const url of cs.backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)) asset(new URL(url[1], location.href).href);
    let run = [];
    const inline = (n) => n?.nodeType === Node.ELEMENT_NODE && /^inline/.test(getComputedStyle(n).display);
    const flush = () => {
      // Whitespace alone is a space when it sits between two inline boxes ("text-5xl text-white" lost its spaces) or
      // where the page keeps it.
      // Only spaces, tabs and newlines collapse: trim() also drops a no-break space, which Wikipedia puts alone in a
      // span ("4.6&nbsp;billion" came out "4.6billion"). A space alone in an inline box is kept too, where it's drawn: the
      // box left empty made Figma start the text after it back at the left (Wikipedia's "; 10 years ago").
      const keep = run.some((t) => /[^ \t\n\r\f]/.test(t.data)) || (run.length && (/^pre|break-spaces/.test(cs.whiteSpace) || (inline(run[0].previousSibling) && inline(run.at(-1).nextSibling)) || (inline(el) && run.length === el.childNodes.length)));
      const t = keep && text(run, cs);
      if (t) node.childNodes.push(t);
      run = [];
    };
    // What shows inside a web component is in its shadow root, and a slot there shows what the page put in it, as
    // Figma's own capture reads them: MDN's menus, search and examples are web components, and came out empty.
    const shown = el instanceof HTMLSlotElement && el.getRootNode() instanceof ShadowRoot && el.assignedNodes().length ? el.assignedNodes() : (el.shadowRoot ?? el).childNodes;
    for (const child of shown) {
      if (child.nodeType === Node.TEXT_NODE) {
        run.push(child);
        continue;
      }
      flush();
      if (child.nodeType === Node.ELEMENT_NODE && !SKIP.has(child.tagName.toUpperCase()) && child !== blank) {
        const c = element(child);
        const boxes = [...child.getClientRects()].filter((r) => r.width > 0);
        // A plain inline box over two lines holding only boxes and spaces ("; 10 years ago" in Wikipedia's infobox):
        // Figma starts what's in it at its left edge, over the first line, so its boxes go in on their own, each where it
        // was drawn.
        // An empty one, such as a span whose space the line broke at, is left out for the same reason.
        if (c && bare(child) && new Set(boxes.map((r) => Math.round(r.top))).size > 1 && c.childNodes.every((k) => k.nodeType === 1 || !k.text.trim())) node.childNodes.push(...c.childNodes);
        else if (c && !(child.tagName === 'SPAN' && !c.childNodes.length && bare(child))) node.childNodes.push(lined(Object.defineProperty(c, 'el', { value: child }), boxes));
      }
    }
    flush();
    if (!node.childNodes.length && !shows(box) && el !== document.documentElement) return null;
    // A run of text over several lines is one piece, so split it into a piece a line, where the browser broke it.
    const perLine = (c) => {
      if (c.nodeType !== 3 || c.lineCount < 2 || !c.dom) return [c];
      const range = document.createRange();
      const lines = [];
      for (const t of c.dom) {
        for (let i = 0; i < t.length; i++) {
          range.setStart(t, i);
          range.setEnd(t, i + 1);
          const r = [...range.getClientRects()].find((b) => b.width > 0);
          const line = lines.at(-1);
          if (r && (!line || r.top > line.top + 2)) lines.push({ top: r.top, text: t.data[i], boxes: [r] });
          else if (line) {
            line.text += t.data[i];
            if (r) line.boxes.push(r);
          }
        }
      }
      return lines.map(({ top, text, boxes }) => {
        const [left, right] = [Math.min(...boxes.map((b) => b.left)), Math.max(...boxes.map((b) => b.right))];
        const bottom = Math.max(...boxes.map((b) => b.bottom));
        const piece = { nodeType: 3, id: id(), text: text.replace(/\s+$/, '').replace(/^\s+/, ''), rect: rectOf(new DOMRect(left, top, right - left, bottom - top)), lineCount: 1 };
        return lined(piece, [{ top }]);
      }).filter((p) => p.text).map((p, i, all) => {
        // The run's own edges stay, as no-break spaces Figma won't trim: the space after a link ("a linkand").
        if (i === 0 && /^[\s\u00a0]/.test(c.text)) p.text = `\u00a0${p.text}`;
        if (i === all.length - 1 && /[\s\u00a0]$/.test(c.text)) p.text += '\u00a0';
        return p;
      });
    };
    // A box inside a paragraph (Wikipedia's pronunciation, with its dotted underline, and its audio button) becomes a
    // frame, and Figma starts the text after it back at the paragraph's left, over the first line. So the rest of the
    // box's line goes in a box of its own, where the browser put it, and the lines after it start at the left as they
    // should.
    const boxed = (c) => {
      const s = getComputedStyle(c);
      if (s.float !== 'none' || /absolute|fixed/.test(s.position) || s.display === 'none') return false; // out of the line
      return s.display !== 'inline' || /^(IMG|SVG|CANVAS|VIDEO|INPUT|SELECT|TEXTAREA|BUTTON|IFRAME)$/i.test(c.tagName) || ['borderTopWidth', 'borderBottomWidth', 'borderLeftWidth', 'paddingLeft'].some((k) => parseFloat(s[k]) > 0) || s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none';
    };
    // Itself a box, or an inline element holding one (Wikipedia's pronunciation is three spans down).
    const boxy = (c) => c?.nodeType === 1 && (boxed(c) || (getComputedStyle(c).display === 'inline' && [...c.querySelectorAll('*')].some(boxed)));
    // A box out of the flow (Stripe's hero background, absolute at z-index 1) isn't on any line: wrapped in a line's box,
    // it painted over the page's header in Figma.
    const away = (c) => c?.nodeType === 1 && (/absolute|fixed/.test(getComputedStyle(c).position) || getComputedStyle(c).float !== 'none');
    if (/^(block|list-item|flow-root|table-cell|inline|inline-block)$/.test(cs.display) && node.childNodes.some((c) => boxy(c.el)) && node.childNodes.some((c) => c.nodeType === 3 || !(boxy(c.el) || away(c.el)))) {
      const union = (rects) => {
        const [x, y] = [Math.min(...rects.map((r) => r.x)), Math.min(...rects.map((r) => r.y))];
        return { x, y, width: Math.max(...rects.map((r) => r.x + r.width)) - x, height: Math.max(...rects.map((r) => r.y + r.height)) - y };
      };
      // A text run's part on the line, and the rest.
      const split = (c) => {
        const pieces = perLine(c);
        if (pieces.length < 2) return [c, null];
        const at = c.text.indexOf(pieces[0].text) + pieces[0].text.length;
        const rest = { ...pieces[1], text: c.text.slice(at).replace(/^[ \t\n]+/, ''), rect: union(pieces.slice(1).map((p) => p.rect)), lineCount: pieces.length - 1 };
        return [pieces[0], lined(rest, pieces.slice(1).map((p) => ({ top: p.lines[0] })))];
      };
      const out = [];
      let group = null;
      let mid = null; // the middle of the box's line, in the window
      const close = () => {
        // Nothing to show (the space between two boxes) needs no box.
        if (!group?.some((g) => g.nodeType !== 3 || /[^ \t\n\u00a0]/.test(g.text))) return void (group = null);
        // The paragraph's text styles, which its text would have taken from it, on a box the height of its lines.
        const inherited = Object.fromEntries(Object.entries(styles).filter(([k]) => /^(font|color$|lineHeight|letterSpacing|wordSpacing|textTransform|textShadow|direction)/.test(k)));
        const rect = union(group.map((g) => g.rect));
        const lh = parseFloat(cs.lineHeight);
        if (lh > rect.height) Object.assign(rect, { y: rect.y - (lh - rect.height) / 2, height: lh });
        out.push(Object.defineProperty({ nodeType: 1, id: id(), tag: 'SPAN', attributes: {}, styles: { ...inherited, display: 'inline-block', whiteSpace: 'nowrap' }, rect, childNodes: group }, 'ends', { value: true }));
        group = null;
      };
      for (const c of node.childNodes) {
        if (away(c.el)) {
          out.push(c);
          continue;
        }
        if (boxy(c.el)) {
          close();
          out.push(c);
          const r = c.el.getBoundingClientRect();
          [mid, group] = [r.top + r.height / 2, []];
          continue;
        }
        if (!group || !c.lines || c.lines[0] > mid) {
          close();
          out.push(c);
          continue;
        }
        if (c.lines[1] <= mid) {
          group.push(c);
          continue;
        }
        const [head, rest] = c.nodeType === 3 ? split(c) : [null, c]; // an element over two lines stays whole
        if (head) group.push(head);
        close();
        if (rest) out.push(rest);
      }
      close();
      node.childNodes = out;
    }
    // Figma can't flow text round a float. On a page with floats, break each line of a paragraph where the browser did,
    // so a line beside a float keeps its words (Wikipedia's text ran under its pictures, or a line's last word wrapped
    // onto the next line's text). A paragraph wholly beside a float also takes the width its lines use, with a little
    // room over, as Figma's text measures a hair wider. Text counts in a bare span too (later given a style): page.mjs
    // puts each line of a run in one when the run shares a line with its neighbours (Wikipedia's text before its
    // references ran under its infobox).
    const runsOnly = [...el.children].every((c) => /^(inline|none|contents)/.test(getComputedStyle(c).display));
    if (!/^inline/.test(cs.display) && runsOnly && /^(start|left|justify)$/.test(cs.textAlign) && hasFloat() && [...el.childNodes].some((c) => (c.nodeType === Node.TEXT_NODE || (c.tagName === 'SPAN' && [...c.attributes].every((a) => a.name === 'style'))) && c.textContent.trim())) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const right = Math.max(...[...range.getClientRects()].map((r) => r.right));
      const inner = box.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
      if (right > box.left && inner - right > 24) {
        const width = Math.min(box.width, right - box.left + Math.max(8, (right - box.left) * 0.05) + parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth));
        styles.width = `${width}px`;
        node.rect.width = width;
      }
      node.childNodes = node.childNodes.flatMap(perLine);
      // A piece starts a line when its first line is below the last line so far: a piece that wraps reports one tall box,
      // which made the piece continuing its second line look like a new one.
      const starts = [];
      let last = null;
      for (const [i, c] of node.childNodes.entries()) {
        if (!c.lines) continue;
        if (last !== null && c.lines[0] > last + 2 && !node.childNodes[i - 1]?.ends) starts.push(c); // the rest of a box's line ends its line itself
        last = last === null ? c.lines[1] : Math.max(last, c.lines[1]);
      }
      // A line drops the space it starts with, which a no-break space (above) wouldn't, so take it off.
      const lead = (n) => (n.nodeType === 3 ? n : n.childNodes?.find((k) => k.nodeType === 3 || k.childNodes?.length));
      for (const c of starts) {
        let t = c;
        while (t && t.nodeType !== 3) t = lead(t);
        if (t?.text.startsWith('\u00a0')) t.text = t.text.slice(1);
        node.childNodes.splice(node.childNodes.indexOf(c), 0, { nodeType: 1, id: id(), tag: 'BR', attributes: {}, styles: {}, rect: { ...c.rect, width: 0 }, childNodes: [] });
      }
    }
    // A box that runs past the window's bottom (a page-length background, the body) stops at it, as Figma would grow
    // the frame to it: Wikipedia's article came out 43,080px tall.
    if (box.bottom > page.height) {
      const height = Math.max(0, page.height - Math.max(box.top, 0));
      node.rect.height = height;
      Object.assign(styles, { height: `${height}px`, minHeight: '0px', maxHeight: 'none' });
      if (box.top < page.height) styles.overflow = 'hidden';
    }
    return node;
  };

  // Figma's import gets the order wrong for a box with a z-index inside plain boxes beside other content: Stripe's hero
  // background (z-index 1, in a section after the header) painted over the header (z-index 2). In CSS such a box
  // paints in its stacking context's order, so move it there, into that context's own layers, and order those as CSS
  // paints them: negative z-index first, positive last. Not past a box that clips, which would stop clipping it.
  const stacking = (s) => s.zIndex !== 'auto' || s.opacity !== '1' || s.transform !== 'none' || s.filter !== 'none' || s.isolation === 'isolate' || s.mixBlendMode !== 'normal' || /fixed|sticky/.test(s.position) || s.maskImage !== 'none' || s.clipPath !== 'none';
  const zOf = (n) => (n.nodeType === 1 && n.styles.zIndex ? +n.styles.zIndex : 0);
  const lift = (ctx) => {
    const lifted = [];
    const visit = (n, clipped) => {
      n.childNodes = n.childNodes.filter((c) => {
        if (c.nodeType !== 1) return true;
        const s = c.el && getComputedStyle(c.el);
        if (n !== ctx && !clipped && c.styles.zIndex && c.styles.zIndex !== 'auto') return lifted.push(c), lift(c), false;
        if (s && stacking(s)) lift(c);
        else visit(c, clipped || (s && s.overflow !== 'visible'));
        return true;
      });
    };
    visit(ctx, false);
    if (!lifted.length) return;
    ctx.childNodes = [...ctx.childNodes, ...lifted].map((c, i) => [c, i]).sort(([a, i], [b, j]) => zOf(a) - zOf(b) || i - j).map(([c]) => c);
  };

  try {
    const root = element(document.documentElement);
    lift(root);
    // The page ends at the window's edges; Figma's frame grew to fit what hangs past them (IKEA's drawers: 1816px wide).
    // Figma's import makes the frame clip only when the body clips too.
    for (const n of [root, root.childNodes.find((c) => c.tag === 'BODY')]) if (n) Object.assign(n.styles, { overflow: 'hidden', overflowX: 'hidden', overflowY: 'hidden' });
    await Promise.all(pending);
    const view = { x: 0, y: 0, width: innerWidth, height: innerHeight };
    const whole = { x: 0, y: 0, ...page };
    Object.assign(root.styles, { height: `${page.height}px`, overflow: 'hidden' }); // the page, clipped
    root.rect = { ...whole };
    const doc = { documentTitle: title, root, documentRect: whole, viewportRect: view, devicePixelRatio, version: 2, assets, fonts };
    Object.defineProperty(doc, 'count', { value: next }); // elements and text runs, for the extension's message
    Object.defineProperty(doc, 'unfetched', { value: unfetched });
    Object.defineProperty(doc, 'components', { value: components });
    return doc;
  } finally {
    blank.remove();
  }
}

// Only the element the reader picked and what's inside it, moved to the frame's top left: the extension's "Copy part of
// the page". Boxes lift() moved out of it, to paint in the page's order, come back into it, last. The page's own
// background stays, on the frame.
export function crop(doc, el) {
  let part;
  const lifted = [];
  const walk = (n) => {
    for (const c of n.childNodes ?? []) {
      if (c.el === el) part = c;
      else if (c.el && el.contains(c.el)) lifted.push(c);
      else walk(c);
    }
  };
  walk(doc.root);
  if (!part) throw new Error("The part you picked isn't drawn on the page, so there was nothing to copy. Try a box around it.");
  part.childNodes.push(...lifted);
  const { x, y, width, height } = part.rect;
  const shift = (n) => {
    if (n.rect) n.rect = { ...n.rect, x: n.rect.x - x, y: n.rect.y - y };
    n.childNodes?.forEach(shift);
  };
  shift(part);
  const box = { x: 0, y: 0, width, height };
  const body = doc.root.childNodes.find((c) => c.tag === 'BODY');
  if (body) Object.assign(body, { rect: { ...box }, childNodes: [part] });
  Object.assign(doc.root, { rect: { ...box }, childNodes: [body ?? part] });
  Object.assign(doc.root.styles, { width: `${width}px`, height: `${height}px` });
  return Object.assign(doc, { documentRect: { ...box }, viewportRect: { ...box } });
}

// The clipboard HTML Figma's capture writes: its metadata, then the snapshot, each base64 in a comment. Figma swaps tagged
// components for library instances only for the sources its remote config lists, which is Figma Make's own ("make-local",
// checked 13 Nov 2026), so a page with tags says it's that.
export const snapshotHtml = (doc) =>
  `<meta charset="utf-8"><span data-metadata="<!--(figmeta)${base64(JSON.stringify({ dataType: 'h2d', source: doc.components ? 'make-local' : 'mcp', capturedAtIso: new Date().toISOString() }))}(/figmeta)-->"></span>` +
  `<span data-h2d="<!--(figh2d)${base64(JSON.stringify(doc))}(/figh2d)-->"></span>`;
