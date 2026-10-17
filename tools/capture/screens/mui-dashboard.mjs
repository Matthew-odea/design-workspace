export const baseUrl = 'https://mui.com';

const PATH = '/material-ui/getting-started/templates/dashboard/';

// The cookie banner only shows until it's answered once, so it may not be there.
const noCookies = (page) =>
  page.getByRole('button', { name: 'Essential only' }).click({ timeout: 3000 }).catch(() => {});

// The colour mode is remembered between visits, so set it every time rather than trust the default.
const mode = (name) => async (page) => {
  await noCookies(page);
  await page.locator('#frame-color-mode-toggle').click();
  await page.getByRole('menuitem', { name }).click();
  await page.mouse.move(700, 25); // off the menu, onto the empty middle of the top bar
};

export default [
  { name: '1-dashboard', path: PATH, before: mode('Light') },
  {
    name: '2-date-picker',
    path: PATH,
    grow: false,
    before: async (page) => {
      await mode('Light')(page);
      await page.getByRole('button', { name: 'Apr 17, 2023' }).click();
      await page.getByRole('dialog').waitFor();
      // Opening the calendar scrolls the main panel 12px; scroll it back (the calendar moves with it).
      await page.evaluate(() => document.querySelectorAll('*').forEach((el) => el.scrollTop && (el.scrollTop = 0)));
    },
  },
  { name: '3-dark', path: PATH, before: mode('Dark') },
];
