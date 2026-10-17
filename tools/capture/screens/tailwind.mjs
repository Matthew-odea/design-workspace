export const baseUrl = 'https://tailwindcss.com';

// Images below the fold load lazily. The window only grows after the page settles, too late for them to arrive
// before the screenshot, so the "Tailwind in the wild" showcase came out blank. Load them all up front.
const loadAllImages = async (page) => {
  await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((img) => (img.loading = 'eager')));
  await page.waitForFunction(() => [...document.images].every((img) => img.complete), null, { timeout: 30000 });
};

// No cookie banner to dismiss on tailwindcss.com.
export default [
  { name: '1-home', path: '/', before: loadAllImages }, // full page, about 10,300px tall
  { name: '2-docs', path: '/docs/background-image', before: loadAllImages }, // grows to fit the sidebar nav, which is taller than the article
  {
    name: '3-search-open',
    path: '/',
    grow: false, // the page behind the dialog doesn't scroll, and growing would only stretch the dialog
    before: async (page) => {
      await page.getByRole('button', { name: 'Quick search' }).click();
      await page.locator('.DocSearch-Input').fill('gradient'); // typed into search, never submitted
      await page.locator('.DocSearch-Hit').first().waitFor({ timeout: 30000 });
    },
  },
];
