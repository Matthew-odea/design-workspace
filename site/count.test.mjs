// node site/count.test.mjs: what the count endpoint keeps of a good count, and that it drops anything else.
import assert from 'node:assert/strict';
import { row } from './count.mjs';

const [day, ...rest] = row({ v: '0.2.0', browser: 'chrome', ok: true, layers: 812.4, components: 30, instances: 0, kits: ['MUI', '<script>'], helper: false, library: true, notes: 1, seconds: 9, url: 'https://secret.example' });
assert.match(day, /^\d{4}-\d\d-\d\d$/);
assert.deepEqual(rest, ['0.2.0', 'chrome', 1, null, 812, 30, 0, 'MUI', 0, 1, 1, 9, null]);
assert.deepEqual(row({ ok: true, pages: 7, layers: 900, kits: [] }).slice(-1), [7]); // the whole site
assert.equal(row({ ok: false, error: 'refused', pages: 0 })[4], 'refused');
assert.deepEqual(row({ ok: false, error: 'timeout', v: 'x; drop table', browser: 'safari', layers: -5, kits: 'MUI' }).slice(1), [null, null, 0, 'timeout', 0, null, null, null, null, null, null, null, null]);
assert.equal(row({ layers: 3 }), null);
assert.equal(row(null), null);
console.log('ok (count.mjs)');
