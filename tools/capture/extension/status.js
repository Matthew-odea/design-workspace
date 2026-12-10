// The pop-up the toolbar button opens with how a capture went, when the tab couldn't show it. worker.js sets it for one
// opening: put back to none here, so the next click captures again.
const q = new URLSearchParams(location.search);
document.getElementById('title').textContent = q.get('title');
document.getElementById('text').textContent = q.get('text');
chrome.action.setPopup({ tabId: Number(q.get('tab')), popup: '' });

// After a second page from one site, worker.js asks whether to copy the whole site. The permission to open the site's
// pages is asked for here, as browsers allow it only straight from a click.
const site = q.get('site');
if (site) {
  const button = document.getElementById('site');
  button.hidden = false;
  button.addEventListener('click', () => {
    const answer = (allowed) => chrome.runtime.sendMessage({ offer: { tab: Number(q.get('tab')), url: site, allowed } }).finally(() => window.close());
    chrome.permissions.request({ origins: [`${new URL(site).origin}/*`] }).then(answer, () => answer(false));
  });
}

// Once, after the third page copied: the store's reviews (rateNow() in worker.js).
const rate = q.get('rate');
if (rate) Object.assign(document.getElementById('rate'), { hidden: false, href: rate });
