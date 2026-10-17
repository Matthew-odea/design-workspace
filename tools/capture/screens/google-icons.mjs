// Google Fonts' icon browser, the stress test for drawIcons: every icon on each screen should become a vector.
// A search keeps each grid to a few hundred icons; the unfiltered list is ~89,000px tall.
export const baseUrl = 'https://fonts.google.com';

// The page is at least the window's height plus the footer, so growing the window never stops it scrolling.
// Drop the window-height minimums: the page then lays out as it does when you scroll a normal-sized window.
// "View selected families" shows on some visits and covers the top right of the grid.
const dismiss = async (page) => {
  await page.addStyleTag({ content: '.mat-drawer-content, .gf-full-page, .router-outlet-container, gf-icons { min-height: 0 !important }' });
  const link = page.getByRole('link', { name: 'Dismiss', exact: true });
  if (await link.isVisible()) await link.click();
};

export default [
  { name: '1-symbols-outlined', path: '/icons?icon.query=arrow', before: dismiss },
  {
    name: '2-symbols-sharp-filled',
    path: '/icons?icon.style=Sharp&icon.query=home',
    before: async (page) => {
      await dismiss(page);
      await page.getByRole('switch', { name: 'Fill' }).click();
    },
  },
  { name: '3-icons-filled', path: '/icons?icon.set=Material+Icons&icon.style=Filled&icon.query=settings', before: dismiss },
  { name: '4-icons-two-tone', path: '/icons?icon.set=Material+Icons&icon.style=Two+tone&icon.query=home', before: dismiss },
  {
    name: '5-icon-detail',
    path: '/icons?icon.set=Material+Icons&icon.style=Outlined&icon.query=home',
    before: async (page) => {
      await dismiss(page);
      await page.getByRole('option', { name: 'Home Icon', exact: true }).click();
      await page.getByRole('button', { name: 'SVG' }).waitFor();
    },
  },
];
