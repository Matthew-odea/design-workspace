// The copy on the system clipboard as HTML, which is what Figma reads on paste, in the browser and the desktop app.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// macOS: straight onto the pasteboard as HTML, as copy.mjs does. Unlike a copy made in Chrome, it carries no page address,
// which Figma's desktop app can refuse a paste for (QA.md, "The Chrome extension").
const MAC = `ObjC.import('AppKit');
function run([file]) {
  const html = $.NSString.stringWithContentsOfFileEncodingError(file, $.NSUTF8StringEncoding, null);
  if (html.isNil()) throw new Error('Could not read ' + file);
  const pasteboard = $.NSPasteboard.generalPasteboard;
  pasteboard.clearContents;
  if (!pasteboard.setStringForType(html, $.NSPasteboardTypeHTML)) throw new Error('Could not write to the clipboard');
}`;

// Windows: the file holds the clipboard's own HTML format (cfHtml), handed over as raw bytes so nothing re-encodes it.
const WINDOWS = "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.DataObject; $d.SetData('HTML Format', [IO.MemoryStream]::new([IO.File]::ReadAllBytes($env:LOFTING_FILE))); [System.Windows.Forms.Clipboard]::SetDataObject($d, $true)";

// Windows' HTML clipboard format: a header giving the byte offsets of the HTML and of the part to paste.
export function cfHtml(html) {
  const [before, after] = ['<html><body><!--StartFragment-->', '<!--EndFragment--></body></html>'];
  const header = (n) => `Version:0.9\r\nStartHTML:${n[0]}\r\nEndHTML:${n[1]}\r\nStartFragment:${n[2]}\r\nEndFragment:${n[3]}\r\n`;
  const pad = (v) => String(v).padStart(10, '0');
  const start = header(Array(4).fill(pad(0))).length;
  const fragment = start + Buffer.byteLength(before);
  const end = fragment + Buffer.byteLength(html);
  return header([start, end + Buffer.byteLength(after), fragment, end].map(pad)) + before + html + after;
}

// The commands that would put the file on the clipboard here, in the order to try them. stdin: the file goes in on stdin.
export function clipboardCommands(platform, env, file) {
  if (platform === 'darwin') return [{ cmd: 'osascript', args: ['-l', 'JavaScript', '-e', MAC, file] }];
  if (platform === 'win32') return [{ cmd: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-STA', '-Command', WINDOWS], env: { LOFTING_FILE: file } }];
  const commands = [];
  if (env.WAYLAND_DISPLAY) commands.push({ cmd: 'wl-copy', args: ['--type', 'text/html'], stdin: true });
  if (env.DISPLAY) commands.push({ cmd: 'xclip', args: ['-selection', 'clipboard', '-t', 'text/html', '-i', file] });
  return commands;
}

// Puts html on the clipboard. Throws, saying what to install, where it can't.
export function writeClipboard(html) {
  if (process.env.LOFTING_CLIPBOARD === 'off') throw new Error('The clipboard is switched off (LOFTING_CLIPBOARD=off).'); // for the checks
  const dir = mkdtempSync(join(tmpdir(), 'lofting-'));
  const file = join(dir, 'copy.html');
  try {
    writeFileSync(file, process.platform === 'win32' ? cfHtml(html) : html);
    const commands = clipboardCommands(process.platform, process.env, file);
    for (const { cmd, args, env, stdin } of commands) {
      // wl-copy and xclip stay running to serve the clipboard, so nothing waits on their output.
      const r = spawnSync(cmd, args, { input: stdin ? html : undefined, stdio: [stdin ? 'pipe' : 'ignore', 'ignore', 'ignore'], env: { ...process.env, ...env }, timeout: 60000, maxBuffer: 1 });
      if (!r.error && r.status === 0) return;
    }
    throw new Error(process.platform === 'linux' || !commands.length
      ? "Couldn't write HTML to the clipboard. Install wl-clipboard (Wayland) or xclip (X11)."
      : "Couldn't write HTML to the clipboard.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export const pasteKeys = process.platform === 'darwin' ? 'Cmd+V' : 'Ctrl+V';
