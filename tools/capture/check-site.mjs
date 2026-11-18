// Self-check for site.mjs's choice of pages: same site only, no files, one page per kind, home first, the limit.
//   node check-site.mjs
import assert from 'node:assert/strict';
import { pick } from './site.mjs';

const start = 'https://shop.test/';
const got = pick(
  [
    'https://shop.test/',
    'https://www.shop.test/about/',
    'https://shop.test/about#team',
    'https://other.test/pricing',
    'mailto:hi@shop.test',
    'https://shop.test/brochure.pdf',
    'https://shop.test/products/red-hat',
    'https://shop.test/products/blue-shirt',
    'https://shop.test/products/green-sock',
    'https://shop.test/blog/2026/11/launch',
    'https://shop.test/blog/2025/01/hello',
    'https://shop.test/help/returns',
  ],
  start,
  10,
);
assert.deepEqual(got, [
  { path: '/', label: '/', section: '/' },
  { path: '/about', label: '/about', section: '/' },
  { path: '/products/red-hat', label: '/products/red-hat (and 2 like it)', section: '/products' },
  { path: '/help/returns', label: '/help/returns', section: '/help' },
  { path: '/blog/2026/11/launch', label: '/blog/2026/11/launch (and 1 like it)', section: '/blog' },
]);
assert.equal(pick(['https://shop.test/a', 'https://shop.test/b', 'https://shop.test/c'], start, 2).length, 2);
console.log('site.mjs picks pages as expected');
