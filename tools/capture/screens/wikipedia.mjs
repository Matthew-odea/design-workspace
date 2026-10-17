export const baseUrl = 'https://en.wikipedia.org';

const ARTICLE = '/wiki/Solar_System';

// Wikipedia has no cookie banner, but a fundraising banner sometimes sits above the article. It goes in
// #centralNotice; its empty parent #siteNotice has 24px margins that are part of the normal layout, so it stays.
// Closed menus are only made invisible, and two of them still report scrollable content, so the capture
// would think the page never stops scrolling. Taking them out of the layout changes nothing you can see.
const tidy = (page) =>
  page.addStyleTag({
    content: `#centralNotice, .vector-dropdown-checkbox:not(:checked) ~ .vector-dropdown-content { display: none !important; }`,
  });

export default [
  {
    name: '1-article',
    path: ARTICLE,
    before: async (page) => {
      await tidy(page);
      // Images below the fold load lazily, and the window grows to full height only just before the screenshot,
      // so load them all now or the lower half of the article is captured with empty image boxes.
      await page.evaluate(() =>
        Promise.all([...document.images].map((img) => ((img.loading = 'eager'), img.decode().catch(() => {})))),
      );
    },
  },
  {
    name: '2-languages',
    path: ARTICLE,
    grow: false, // the panel opens at the top of the page, so one window shows it; the full article is screen 1
    before: async (page) => {
      await tidy(page);
      await page.locator('#p-lang-btn-checkbox').click();
      await page.getByPlaceholder('Search languages').waitFor();
    },
  },
  {
    name: '3-page-preview',
    path: ARTICLE,
    grow: false, // as above: the card opens near the top of the page
    before: async (page) => {
      await tidy(page);
      await page.locator('.mw-parser-output p a[title="Sun"]').first().hover();
      await page.locator('.mwe-popups img.mwe-popups-thumbnail').waitFor();
      await page.locator('.mwe-popups img.mwe-popups-thumbnail').evaluate((img) => img.decode());
    },
  },
];
