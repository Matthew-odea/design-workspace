#!/bin/zsh
# Installs the extension's helper for Chrome on this Mac, so captures paste as your Figma library's components in
# Figma's desktop app too (the helper, below, says why). Without it the extension still works, with plain layers there.
#   zsh install.sh [extension id ...]     the ids allowed to use it: by default the one the options page's download
#                                         names, or, run from the repo, the id Chrome gives the unpacked extension folder
#   zsh install.sh --remove
set -e
NAME=com.design_workspace.capture_clipboard
HOME_DIR="$HOME/Library/Application Support/Capture to Figma"
here=${0:A:h}
# Chrome, Chrome Beta and Chromium, and the debug profile cdp.py drives.
hosts=("$HOME/Library/Application Support/Google/Chrome" "$HOME/Library/Application Support/Google/Chrome Beta" "$HOME/Library/Application Support/Chromium" "$HOME/.chrome-debug-profile")

if [[ $1 == --remove ]]; then
  for h in $hosts; do rm -f "$h/NativeMessagingHosts/$NAME.json"; done
  rm -rf "$HOME_DIR"
  echo "Removed the helper."
  exit 0
fi

EXTENSION_IDS=() # the options page's download fills in the extension's own id
ids=("$@")
(( $#ids )) || ids=($EXTENSION_IDS)
if (( ! $#ids )); then
  # An unpacked extension's id: the first 32 hex digits of its folder's SHA-256, written a-p.
  ids=($(printf %s "${here:h}" | shasum -a 256 | head -c 32 | tr '0-9a-f' 'a-p'))
fi
mkdir -p "$HOME_DIR"
cat > "$HOME_DIR/capture-clipboard" <<'HELPER'
#!/bin/zsh
# The extension's helper (Chrome native messaging): takes Chrome's label off the copy the extension just made, so
# Figma's desktop app takes it. Chrome marks every copy with the page it came from (org.chromium.source-url), and the
# desktop app drops a copy in Figma's own format, the only one that carries a library's components, while it has that
# mark. Only a Figma copy is touched. install.sh registers it with Chrome.
#   {"ping":true}  -> {"ok":true}
#   {"strip":true} -> {"ok":true,"stripped":<Chrome's types removed>}

# Chrome's framing: a 4-byte length, in this Mac's byte order, then that much JSON.
len=$(dd bs=1 count=4 2>/dev/null | od -An -tu4 | tr -d ' \n')
[[ -z $len ]] && exit 0
msg=$(dd bs=1 count=$len 2>/dev/null)
reply() { printf "\\x$(printf %02x ${#1})\\x00\\x00\\x00%s" "$1"; } # replies are under 256 bytes

if [[ $msg == *'"strip"'* ]]; then
  n=$(osascript -l JavaScript -e '
ObjC.import("AppKit");
const pb = $.NSPasteboard.generalPasteboard;
const html = pb.stringForType($.NSPasteboardTypeHTML);
let removed = 0;
if (!html.isNil() && html.js.includes("(figma)")) {
  const items = pb.pasteboardItems.js.map((item) => {
    const copy = $.NSPasteboardItem.alloc.init;
    for (const t of item.types.js) {
      if (t.js.startsWith("org.chromium.")) removed++;
      else copy.setDataForType(item.dataForType(t), t);
    }
    return copy;
  });
  pb.clearContents;
  pb.writeObjects($(items));
}
removed' 2>/dev/null)
  reply "{\"ok\":true,\"stripped\":${n:-0}}"
else
  reply '{"ok":true}'
fi
HELPER
chmod +x "$HOME_DIR/capture-clipboard"
origins=$(printf '"chrome-extension://%s/",' $ids)
for h in $hosts; do
  [[ -d $h ]] || continue
  mkdir -p "$h/NativeMessagingHosts"
  cat > "$h/NativeMessagingHosts/$NAME.json" <<EOF
{
  "name": "$NAME",
  "description": "Capture to Figma: lets Figma's desktop app take captures with your library's components",
  "path": "$HOME_DIR/capture-clipboard",
  "type": "stdio",
  "allowed_origins": [${origins%,}]
}
EOF
done
echo "Installed the helper for extension ${ids[*]}. Captures now paste as your Figma library's components in the desktop app too."
