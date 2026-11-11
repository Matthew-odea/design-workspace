#!/bin/zsh
# Installs the clipboard helper for Chrome on this Mac, so captures paste into Figma's desktop app too.
#   tools/capture/extension/host/install.sh [chrome user-data-dir ...]
# Without it the extension still copies, but only Figma in the browser takes that copy (see copy-host.py).
# A Chrome started with --user-data-dir looks for helpers in that folder, so pass any such folder too.
set -e
here=${0:A:h}
name=com.capture_to_figma.copy
manifest=$(cat <<JSON
{
  "name": "$name",
  "description": "Puts Capture to Figma's layers on the clipboard",
  "path": "$here/copy-host.py",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://bcfckppilmjkjjkopedgbcodocoiflim/"]
}
JSON
)
for dir in "$HOME/Library/Application Support/Google/Chrome" "$@"; do
  mkdir -p "$dir/NativeMessagingHosts"
  print -r -- "$manifest" > "$dir/NativeMessagingHosts/$name.json"
  print "installed in $dir/NativeMessagingHosts"
done
