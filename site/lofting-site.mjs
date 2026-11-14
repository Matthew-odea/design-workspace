// The lofting.dev site as a screen set, for capturing into Figma: serve site/ first
// (python3 -m http.server 8765 --bind 127.0.0.1, from site/), then node tools/capture/capture.mjs site/lofting-site.mjs
export const baseUrl = 'http://127.0.0.1:8765';

export default [
  { name: 'home', path: '/', shows: 'The home page: what Lofting Capture does, for a first-time visitor.', source: 'site/index.html:1' },
  { name: 'features', path: '/features/', shows: 'The features page: what a capture contains, with close-ups, and what is not built yet.', source: 'site/features/index.html:1' },
  { name: 'privacy', path: '/privacy/', shows: "The privacy policy, linked from the home page and the store listing.", source: 'site/build.mjs:14' },
];
