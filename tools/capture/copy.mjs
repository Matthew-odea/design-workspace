// Put captures on the macOS clipboard as HTML, which is what Figma reads on paste.
//   node copy.mjs out/<name>.html | out/<set> ...   one capture, or several (a set folder is every .html in it), as one paste
//   node copy.mjs --paste out/<set> ...             the same, then paste it onto the paste page (figma.pastePage in
//                                                   tools/workspace.json) once you approve
//                                                   it in a pop-up. This is how agents paste.
//   node copy.mjs --paste --clipboard               paste what's already on the clipboard, such as the extension's copy
//   node copy.mjs --paste --each a.html b.html ...  each file as a paste of its own, byte for byte, one after another
//                                                   under one approval: for trying several copies in a row. Name each
//                                                   copy's frame differently, and look for them at any depth
//                                                   (page.findAll): a small paste lands inside the frame under the
//                                                   middle of the view, which may be the paste before it.
// Several captures paste as one, side by side, 200px apart, in the order given (a set folder in name order).
// --paste asks first, in a pop-up: Approve, Deny, or Wait a minute (it asks again a minute later). Only on
// Approve does it bring Figma to the front, for about 3 seconds (a few more for a big paste), paste from its Edit
// menu, then put your app and your clipboard back. With no answer in 30 seconds it pastes anyway, since that most
// likely means nobody is at the computer to be interrupted.
// It exits 0 once pasted, 2 if you deny it and 4 if Figma couldn't be pasted into.
// Figma ignores a paste while it's in the background, so it has to come to the front.
import { execFileSync, spawnSync } from 'node:child_process';
import { getHeapStatistics } from 'node:v8';
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { workspace } from './workspace.mjs';
import { composeClipboardHtml, decodeFigmaData, encodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';

const { fileKey, fileName: FILE, pastePage } = workspace.figma; // FILE is what Figma shows as its window title
const PASTE_PAGE = `figma://file/${fileKey}?node-id=${pastePage.replace(':', '-')}`;
const GAP = 200;

const jxa = `ObjC.import('AppKit');
const FILE = ${JSON.stringify(FILE)};
function run([file, mode, prompt, target, reading]) {
  const files = file ? file.split('\\n') : [null]; // several with --each; null with --clipboard: paste it as it is
  const pasteboard = $.NSPasteboard.generalPasteboard;
  const put = (f) => {
    if (!f) return;
    const html = $.NSString.stringWithContentsOfFileEncodingError(f, $.NSUTF8StringEncoding, null);
    if (html.isNil()) throw new Error('Could not read ' + f);
    pasteboard.clearContents;
    if (!pasteboard.setStringForType(html, $.NSPasteboardTypeHTML)) throw new Error('Could not write to the clipboard');
  };
  if (mode !== 'paste') return put(files[0]);

  const events = Application('System Events');
  events.includeStandardAdditions = true;
  for (;;) {
    // By name, since "whichever app is in front" would be Figma again by the time it's used.
    const back = events.processes.byName(events.processes.whose({ frontmost: true })[0].name());
    events.activate();
    let answer;
    try {
      answer = events.displayDialog(prompt.replace('{app}', back.name()), {
        withTitle: 'Paste into Figma', buttons: ['Deny', 'Wait a minute', 'Approve'], defaultButton: 'Approve', givingUpAfter: 30,
      });
    } catch {
      answer = { buttonReturned: 'Deny' }; // closed with Escape
    }
    back.frontmost = true;
    if (answer.buttonReturned === 'Deny') return 'denied';
    if (answer.buttonReturned === 'Wait a minute') {
      delay(60);
      continue;
    }

    // Keep what's on the clipboard, to put it back once Figma has read the capture.
    const saved = pasteboard.pasteboardItems.js.map((item) => {
      const copy = $.NSPasteboardItem.alloc.init;
      for (const type of item.types.js) copy.setDataForType(item.dataForType(type), type);
      return copy;
    });
    try {
      for (const f of files) {
        put(f);
        pasteInto(events);
      }
    } catch (e) {
      return 'failed: ' + e.message; // Figma wasn't there to paste into; the finally below still tidies up
    } finally {
      back.frontmost = true;
      if (file) {
        // --clipboard pasted what was already there, so there's nothing to put back
        delay(2);
        pasteboard.clearContents;
        pasteboard.writeObjects($(saved));
      }
    }
    return 'pasted';
  }

  function squash(text) {
    return text.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function pasteInto(events) {
    const app = Application.currentApplication();
    app.includeStandardAdditions = true;
    app.openLocation(target); // brings Figma to the front, on the right file and page
    // Figma can take a few seconds to switch to the file when it was on another tab, and a paste before then is
    // lost without a sign, so wait for the window to show the file (for up to 6 seconds).
    const figma = events.processes.byName('Figma');
    let onFile = false;
    for (let i = 0; i < 12 && !onFile; i++) {
      try {
        // Compared without spaces and punctuation: the window says "RA Work" for the file RA-Work.
        onFile = figma.frontmost() && squash(figma.windows[0].name()).includes(squash(FILE));
      } catch {}
      if (!onFile) delay(0.5);
    }
    // Pasting anyway once put 38 test frames into whichever other file was showing (19 Oct), so give up instead.
    if (!onFile) throw new Error('Figma did not switch to ' + FILE + ', so nothing was pasted');
    delay(1);
    const edit = figma.menuBars[0].menus.byName('Edit');
    try {
      edit.menuItems.byName('Select None').click(); // otherwise the paste lands inside whatever is selected
    } catch {} // greyed out when nothing is selected
    edit.menuItems.byName('Paste').click();
    delay(+reading); // Figma reads a big paste for longer, and drops it if it loses the front first
  }
}`;

// Merging a set of big captures (Wikipedia's are 8MB each) needs more memory than Node allows by default.
if (getHeapStatistics().heap_size_limit < 8e9) {
  process.exit(spawnSync(process.execPath, ['--max-old-space-size=12288', ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 1);
}

// Each capture is a document holding one page holding one frame. Keep the first document and page, and move every
// capture's frames onto that page, each to the right of the last. Node ids and blob numbers are shifted so they
// don't collide.
function merge(files) {
  let merged, page;
  let next = 0;
  let x = 0;
  const names = [];
  for (const file of files) {
    const message = decodeFigmaData(parseClipboardHtml(readFileSync(file, 'utf8')).fig).message;
    const [doc, canvas] = ['DOCUMENT', 'CANVAS'].map((type) => message.nodeChanges.find((n) => n.type === type));
    merged ??= { ...message, nodeChanges: [doc, canvas], blobs: [] };
    page ??= canvas.guid;
    const [ids, blobs] = [next, merged.blobs.length];
    const onPage = (guid) => guid.sessionID === canvas.guid.sessionID && guid.localID === canvas.guid.localID;
    const shift = (o) => {
      if (!o || typeof o !== 'object' || ArrayBuffer.isView(o)) return;
      for (const [key, value] of Object.entries(o)) {
        if (key.endsWith('Blob') && typeof value === 'number') o[key] = value + blobs;
        else if (typeof value?.localID === 'number' && typeof value.sessionID === 'number') {
          o[key] = onPage(value) ? page : { sessionID: value.sessionID, localID: value.localID + ids };
        } else shift(value);
      }
    };
    for (const node of message.nodeChanges) {
      if (node === doc || node === canvas) continue;
      next = Math.max(next, node.guid.localID + ids + 1);
      if (onPage(node.parentIndex.guid)) {
        node.transform = { ...node.transform, m02: x, m12: 0 };
        node.parentIndex.position = String.fromCharCode(33 + names.length); // layer order on the page
        x += node.size.x + GAP;
        names.push(node.name);
      }
      shift(node);
      merged.nodeChanges.push(node);
    }
    merged.blobs.push(...message.blobs);
  }
  return { html: composeClipboardHtml(encodeFigmaData(merged).base64), names };
}

const paste = process.argv.includes('--paste');
if (paste && !(fileKey && FILE && pastePage)) {
  console.error('Set figma.fileKey, fileName and pastePage in tools/workspace.json before pasting.');
  process.exit(1);
}
const asCopied = process.argv.includes('--clipboard');
const each = process.argv.includes('--each');
const targets = process.argv.slice(2).filter((a) => !['--paste', '--clipboard', '--each'].includes(a));
if ((asCopied ? !paste || targets.length : !targets.length) || (each && (!paste || asCopied))) {
  console.error('Usage: node copy.mjs [--paste [--each]] out/<name>.html | out/<set> ...  or  node copy.mjs --paste --clipboard');
  process.exit(1);
}
const files = targets.flatMap((t) =>
  statSync(t).isDirectory() ? readdirSync(t).filter((f) => f.endsWith('.html')).sort().map((f) => `${t}/${f}`) : [t],
);
const { html, names } = asCopied ? { html: '', names: ['what is on the clipboard'] } : each ? { html: '', names: files } : merge(files);
const merged = asCopied || each ? '' : `${tmpdir()}/figma-capture-${process.pid}.html`; // ours to delete afterwards
const file = each ? files.join('\n') : merged;
if (merged) writeFileSync(merged, html);
const osascript = (...args) =>
  execFileSync('osascript', ['-l', 'JavaScript', '-e', jxa, file, ...args], { encoding: 'utf8' }).trim();
const list = names.length > 12 ? [...names.slice(0, 12), `and ${names.length - 12} more`] : names;
let code = 0;
if (!paste) {
  osascript('copy');
  console.log(`Copied ${names.length} capture${names.length > 1 ? 's' : ''}. Paste into Figma with Cmd+V.`);
} else {
  const size = each ? Math.max(...files.map((f) => statSync(f).size)) : html.length;
  const reading = asCopied ? 3 : Math.min(8, 1 + size / 5e6); // seconds: 1, and one more for every 5MB
  const prompt = `Claude is ready to paste ${names.length} capture${names.length > 1 ? 's' : ''} into ${FILE}${each ? ', one after another' : ''}:\n${list.join('\n')}\n\nFigma will come to the front for about ${Math.round((reading + 3) * (each ? files.length : 1))} seconds, then you'll be back in {app}. Your clipboard is put back afterwards.\n\nIf you don't answer, it pastes in 30 seconds.`;
  const result = osascript('paste', prompt, PASTE_PAGE, String(reading));
  console.log(`${result}: ${names.join(', ')}`);
  code = result === 'denied' ? 2 : result.startsWith('failed') ? 4 : 0;
}
if (merged) rmSync(merged, { force: true });
process.exit(code);
