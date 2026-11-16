// The options page: reads a Figma library through Figma's API (library.mjs) and keeps its table for worker.js.
import { loadLibrary } from './library.mjs';

const $ = (id) => document.getElementById(id);
const show = ({ library }) => {
  $('clear').hidden = !library;
  const names = Object.keys(library?.components ?? {});
  $('status').textContent = library ? `Using ${library.name}: ${names.length} components with names a UI library uses (${names.slice(0, 12).join(', ')}${names.length > 12 ? '…' : ''}).` : 'Not using a library: components paste as plain layers.';
};
show(await chrome.storage.local.get('library'));

// The helper (helper/install.sh): offered where Chrome can reach one, with its installer naming this extension.
const OFFER_HELPER = true; // with USE_HELPER in worker.js
if (OFFER_HELPER && chrome.runtime.sendNativeMessage && /Mac/.test(navigator.platform)) {
  $('helper').hidden = false;
  const check = () =>
    chrome.runtime.sendNativeMessage('dev.lofting.capture_clipboard', { ping: true }, (r) => {
      $('installed').textContent = !chrome.runtime.lastError && r?.ok ? 'The helper is installed.' : "The helper isn't installed.";
    });
  check();
  window.addEventListener('focus', check); // back from running the installer in Terminal
  $('download').addEventListener('click', async () => {
    const script = (await (await fetch('helper/install.sh')).text()).replace('EXTENSION_IDS=()', `EXTENSION_IDS=(${chrome.runtime.id})`);
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([script], { type: 'text/x-sh' })), download: 'install-capture-helper.sh' });
    a.click();
  });
}
$('load').addEventListener('click', async () => {
  $('status').textContent = 'Reading the library…';
  try {
    if (!(await chrome.permissions.request({ origins: ['https://api.figma.com/*'] }))) throw new Error("The extension needs to reach Figma's API to read the library.");
    const library = await loadLibrary($('link').value.trim(), $('token').value.trim());
    if (!Object.keys(library.components).length) throw new Error(`${library.name} has no components with a plain name, such as "Button" or "<Button>".`);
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

// The anonymous counts (count() in worker.js). Firefox keeps this choice itself, as its "technical and interaction
// data" permission, which the reader also sees when installing; Chrome keeps it in storage.
const CONSENT = { data_collection: ['technicalAndInteraction'] };
const firefox = !chrome.debugger;
$('counts').checked = firefox ? !!(await chrome.permissions.getAll()).data_collection?.includes('technicalAndInteraction') : (await chrome.storage.local.get('counts')).counts !== false;
$('counts').addEventListener('change', async ({ target }) => {
  if (!firefox) return chrome.storage.local.set({ counts: target.checked });
  target.checked = target.checked ? await chrome.permissions.request(CONSENT).catch(() => false) : !(await chrome.permissions.remove(CONSENT).catch(() => false));
});
