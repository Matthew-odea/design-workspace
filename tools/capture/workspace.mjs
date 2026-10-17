// tools/workspace.json: the Figma file and the app repo this workspace is about, read by the scripts here.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';

export const workspace = JSON.parse(readFileSync(new URL('../workspace.json', import.meta.url), 'utf8'));
export const expand = (path) => path.replace(/^~(?=\/)/, homedir());
