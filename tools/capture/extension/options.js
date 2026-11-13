// The options page: reads a Figma library through Figma's API (library.mjs) and keeps its table for worker.js.
import { loadLibrary } from './library.mjs';

const $ = (id) => document.getElementById(id);
const show = ({ library }) => {
  $('clear').hidden = !library;
  const names = Object.keys(library?.components ?? {});
  $('status').textContent = library ? `Using ${library.name}: ${names.length} components named after MUI's (${names.slice(0, 12).join(', ')}${names.length > 12 ? '…' : ''}).` : 'Not using a library: MUI components paste as plain layers.';
};
show(await chrome.storage.local.get('library'));
$('load').addEventListener('click', async () => {
  $('status').textContent = 'Reading the library…';
  try {
    if (!(await chrome.permissions.request({ origins: ['https://api.figma.com/*'] }))) throw new Error("The extension needs to reach Figma's API to read the library.");
    const library = await loadLibrary($('link').value.trim(), $('token').value.trim());
    if (!Object.keys(library.components).length) throw new Error(`${library.name} has no components named after MUI's ("<Button>", "Button").`);
    await chrome.storage.local.set({ library });
    $('token').value = '';
    show({ library });
  } catch (err) {
    $('status').textContent = err.message;
  }
});
$('clear').addEventListener('click', async () => {
  await chrome.storage.local.remove('library');
  show({});
});
