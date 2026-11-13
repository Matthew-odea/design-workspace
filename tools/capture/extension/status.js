// The pop-up the toolbar button opens with how a capture went, when the tab couldn't show it. worker.js sets it for one
// opening: put back to none here, so the next click captures again.
const q = new URLSearchParams(location.search);
document.getElementById('title').textContent = q.get('title');
document.getElementById('text').textContent = q.get('text');
chrome.action.setPopup({ tabId: Number(q.get('tab')), popup: '' });
