#!/usr/bin/python3 -I
# The extension's clipboard helper: Chrome starts it (native messaging), sends {html}, and it puts the html on the macOS
# clipboard as plain HTML. Chrome tags every copy it makes with the page it came from (org.chromium.source-url), and
# Figma's desktop app drops a paste carrying that tag, so the copy has to come from outside Chrome. install.sh sets it up.
import json, os, struct, subprocess, sys, tempfile

PUT = "ObjC.import('AppKit'); function run([f]) { const pb = $.NSPasteboard.generalPasteboard; pb.clearContents; return pb.setDataForType($.NSData.dataWithContentsOfFile(f), $.NSPasteboardTypeHTML); }"

def reply(message):
    out = json.dumps(message).encode()
    sys.stdout.buffer.write(struct.pack('<I', len(out)) + out)
    sys.stdout.buffer.flush()

head = sys.stdin.buffer.read(4)
if len(head) == 4:
    message = json.loads(sys.stdin.buffer.read(struct.unpack('<I', head)[0]))
    html = message.get('html')
    if not isinstance(html, str) or '(figma)' not in html:
        reply({'ok': False, 'error': 'not a Figma capture'})  # copies nothing else, whoever asks
    else:
        fd, path = tempfile.mkstemp(suffix='.html')
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(html.encode())
            done = subprocess.run(['osascript', '-l', 'JavaScript', '-e', PUT, path], capture_output=True, text=True)
            reply({'ok': done.stdout.strip() == 'true', 'error': done.stderr.strip()})
        finally:
            os.remove(path)
