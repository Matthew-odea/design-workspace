// tools/workspace.json: the Figma file, the project and the app repo the scripts here work on.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const here = new URL('.', import.meta.url).pathname;
export const workspace = JSON.parse(readFileSync(new URL('../workspace.json', import.meta.url), 'utf8'));
export const expand = (path) => path.replace(/^~(?=\/)/, homedir());
// The project folder holds its screen sets (screens/), its Figma and screen maps (figma-map.js, figma-map.md,
// screen-map.md) and the weekly run's notes (research/). It lives with the project, not with this tool.
export const project = workspace.project ? `${expand(workspace.project).replace(/\/$/, '')}/` : null;
export const needProject = () => {
  if (!project || !existsSync(project)) throw new Error(`Set "project" in tools/workspace.json to the project folder (now ${workspace.project ?? 'unset'}).`);
  return project;
};
// A project's screen sets find this tool through CAPTURE_HOME: its out/ folder and its node_modules.
process.env.CAPTURE_HOME ??= here;
// A set by name: the project's screens/<set>.mjs, else this tool's own screens/<set>.mjs. A path is used as given.
export const setFile = (set) => {
  if (set.endsWith('.mjs')) return resolve(set);
  const own = project && `${project}screens/${set}.mjs`;
  return own && existsSync(own) ? own : `${here}screens/${set}.mjs`;
};
