// Turns a recorded API response into a fixture of invented data, for screen sets that serve fixtures with page.route.
//   node build-fixture.mjs <recorded.json> <fixture.json> <items.json>
// Keep recordings in out/ (git-ignored): they're real responses. <items.json> lists one object per item to make
// (title, company, city, state, stateShort, lat, lng, status, daysAgo, pay, set: {'a.b': value}). Names, phones,
// addresses, free text and ids become invented ones; enums, dates and catalogue ids are kept, since the app labels them.
// It fails if any recorded value survives into the fixture.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';

const [src, out, itemsFile] = process.argv.slice(2);
const recorded = JSON.parse(readFileSync(src, 'utf8'));
const template = Array.isArray(recorded) ? recorded[0] : recorded;
const items = JSON.parse(readFileSync(itemsFile, 'utf8'));

const ENUM = /^[A-Z][A-Z0-9_]*$/;
const ENUM_KEY = /status|type|reason|source|component|result|code|short|currency|unit|level|freq|position|kind|category|mode|state|day|gender|role|channel|method|priority/i;
const isEnum = (key, v) => ENUM.test(v) && (v.includes('_') || ENUM_KEY.test(key));
const DATE = /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?(Z|[+-]\d{2}:?\d{2})?$/;
const TIME = /^\d{2}:\d{2}(:\d{2})?$/;
const TZ = /^[A-Za-z]+\/[A-Za-z_]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEXID = /^[0-9a-f]{24}$/i;
const CATALOG = /clppe|jobTitle|jobCategory|industry|specialisation|skill|subCategory|currency/i;

const fakeId = (v, salt) => {
  const h = createHash('sha256').update(`${salt}:${v}`).digest('hex');
  return UUID.test(v) ? `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}` : h.slice(0, v.length);
};
const digits = (v, salt) => [...createHash('sha256').update(`${salt}:${v}`).digest('hex')].map((c) => parseInt(c, 16) % 10).join('').slice(0, v.length);

const PEOPLE = ['Jordan Avery', 'Casey Morgan', 'Riley Brooks', 'Taylor Quinn', 'Morgan Ellis'];
function scrub(v, key, path, it, i) {
  if (Array.isArray(v)) return v.map((x, j) => scrub(x, key, `${path}[${j}]`, it, i));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x, k, `${path}.${k}`, it, i)]));
  if (typeof v === 'number') {
    if (/latitude/i.test(key)) return it.lat;
    if (/longitude/i.test(key)) return it.lng;
    return v;
  }
  if (typeof v !== 'string' || v === '') return v;
  if (UUID.test(v) || HEXID.test(v)) return CATALOG.test(key) ? v : fakeId(v, `item${i}`);
  if (DATE.test(v) || TIME.test(v) || TZ.test(v) || isEnum(key, v)) return v;
  if (/phone/i.test(key)) return /^\d+$/.test(v) ? '5555550100' : '+15555550100'; // 555-01xx numbers are reserved as fictional
  if (/^\d+$/.test(v)) return digits(v, `item${i}`);
  const inPerson = /\.person\b|reportToContact|contact/i.test(path);
  const inCompany = /businessUnit|company|customer|branch/i.test(path);
  if (/email/i.test(key)) return inPerson ? 'person@example.com' : `jobs@${it.company.toLowerCase().replace(/[^a-z]/g, '')}.example`;
  if (/phone/i.test(key)) return '+15555550100';
  if (/^displayJobTitle$|^jobTitle$|^title$/i.test(key)) return it.title;
  if (/^name$/i.test(key)) return inCompany && !inPerson ? it.company : PEOPLE[(i + path.length) % PEOPLE.length];
  if (/companyName/i.test(key)) return it.company;
  if (/^streetNumber$/i.test(key)) return String(100 + i * 25);
  if (/^route$/i.test(key)) return 'Market Street';
  if (/^locality$/i.test(key)) return it.city;
  if (/^postalCode$/i.test(key)) return '00000';
  if (/^administrativeLevel1$/i.test(key)) return it.state;
  if (/^administrativeLevel1Short$/i.test(key)) return it.stateShort;
  if (/^administrativeLevel2/i.test(key)) return 'Sample County';
  if (/^country$/i.test(key)) return 'United States';
  if (/formattedAddress/i.test(key)) return `${100 + i * 25} Market Street, ${it.city}, ${it.stateShort} 00000, USA`;
  if (/description|summary|notes?$/i.test(key)) return it.description ?? `Sample description for the ${it.title} role.`;
  return 'Sample';
}

const now = Date.now();
const result = items.map((it, i) => {
  const item = scrub(structuredClone(template), '', '', it, i);
  if (it.status) item.status = it.status;
  if (it.daysAgo != null) item.createdAt = new Date(now - it.daysAgo * 864e5).toISOString();
  if (it.pay != null && item.subOrder) item.subOrder.grossPay = it.pay;
  for (const [k, v] of Object.entries(it.set ?? {})) {
    const keys = k.split('.');
    keys.slice(0, -1).reduce((o, x) => o[x], item)[keys.at(-1)] = v;
  }
  return item;
});

const leaks = new Set();
const json = JSON.stringify(result);
(function walk(v, key) {
  if (Array.isArray(v)) return v.forEach((x) => walk(x, key));
  if (v && typeof v === 'object') return Object.entries(v).forEach(([k, x]) => walk(x, k));
  if (typeof v !== 'string' || v.length < 3 || isEnum(key, v) || DATE.test(v) || TIME.test(v) || TZ.test(v)) return;
  if ((UUID.test(v) || HEXID.test(v)) && CATALOG.test(key)) return;
  if (/^(locality|country|administrativeLevel1(Short)?)$/.test(key)) return; // public place names; invented ones may coincide
  if (json.includes(JSON.stringify(v))) leaks.add(key);
})(template, '');
if (leaks.size) throw new Error(`Recorded values survived under: ${[...leaks].join(', ')}`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(Array.isArray(recorded) ? result : result[0], null, 2)}\n`);
console.log(`Wrote ${result.length} item(s) to ${out}; no recorded values survived.`);
