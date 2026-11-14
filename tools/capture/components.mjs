// Which UI library's component an element is, from the marks each library leaves in the page: MUI's and Mantine's
// classes (MuiButton-root, mantine-Button-root), Ant Design's and Bootstrap's (ant-btn, btn), Chakra's (chakra-button)
// and shadcn/ui's data-slot. Gives the component's name ("Button"), the words that describe its variant (classes and
// data attributes: "outlined", "sizesmall", "sm"), its states and a test for its parts (a start icon). snapshot.mjs
// matches these to a Figma library's components; page.mjs names layers with them.

const pascal = (s) => s.replace(/(^|[-_])(\w)/g, (_, __, c) => c.toUpperCase());
const words = (el, prefix) => [...el.classList].filter((c) => c.startsWith(prefix)).map((c) => c.slice(prefix.length).toLowerCase());
const data = (el) => ['variant', 'size', 'color', 'state', 'orientation', 'position'].map((k) => el.getAttribute(`data-${k}`)?.toLowerCase()).filter(Boolean);
const STATE_CLASS = { disabled: 'disabled', focused: 'focusVisible', checked: 'checked', selected: 'selected', error: 'error', expanded: 'expanded' };
const aria = (el) => ({
  disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled'),
  checked: el.getAttribute('aria-checked') === 'true' || el.getAttribute('data-state') === 'checked' || el.hasAttribute('data-checked') || el.checked === true,
  selected: el.getAttribute('aria-selected') === 'true' || el.getAttribute('data-state') === 'active',
  expanded: el.getAttribute('aria-expanded') === 'true' || el.getAttribute('data-state') === 'open',
  error: el.getAttribute('aria-invalid') === 'true' || el.hasAttribute('data-invalid'),
  focused: el.hasAttribute('data-focus-visible'),
});
const either = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] || b[k]]));

// Ant Design's and Bootstrap's short names.
const ANT = { btn: 'Button', 'input-affix-wrapper': 'Input', 'checkbox-wrapper': 'Checkbox', 'radio-wrapper': 'Radio', 'radio-button-wrapper': 'RadioButton', 'select-selector': 'Select', 'picker': 'DatePicker', 'tabs-tab': 'Tab' };
const BOOTSTRAP = { btn: 'Button', badge: 'Badge', alert: 'Alert', card: 'Card', 'form-control': 'Input', 'form-select': 'Select', 'form-check': 'Checkbox', 'form-switch': 'Switch', 'nav-link': 'NavLink', 'list-group-item': 'ListItem', 'page-link': 'PaginationItem', 'spinner-border': 'Spinner', 'spinner-grow': 'Spinner', 'progress': 'Progress', 'toast': 'Toast', 'breadcrumb-item': 'BreadcrumbItem', 'accordion-item': 'AccordionItem', 'dropdown-item': 'DropdownItem', 'navbar': 'Navbar', 'modal-content': 'Modal', 'tooltip': 'Tooltip', 'popover': 'Popover' };
// Bootstrap's names are plain words other sites use too ("card", "alert"), so they count only on a page that loads
// Bootstrap: its CSS variables (5) or a stylesheet named after it (4). daisyUI's Tailwind classes follow Bootstrap's
// names (btn btn-primary), and count too.
let bootstrap;
const hasBootstrap = () =>
  (bootstrap ??= !!getComputedStyle(document.documentElement).getPropertyValue('--bs-body-font-family') || !!document.querySelector('link[href*="bootstrap"], script[src*="bootstrap"]') || !!getComputedStyle(document.documentElement).getPropertyValue('--color-base-100'));
const SHADCN_PARTS = { startIcon: '[data-slot="icon"]:first-child, svg:first-child', endIcon: 'svg:last-child' };

export function recognise(el) {
  if (!(el instanceof Element)) return null;
  const cls = el.classList;
  // MUI: MuiButton-root MuiButton-outlined MuiButton-sizeSmall, states as Mui-disabled.
  const mui = [...cls].filter((c) => /^Mui\w+-root$/.test(c)).at(-1);
  if (mui) {
    const prefix = mui.slice(0, -5);
    const states = Object.fromEntries(Object.entries(STATE_CLASS).map(([k, c]) => [k, cls.contains(`Mui-${c}`)]));
    return { library: 'MUI', name: prefix.slice(3), words: words(el, `${prefix}-`), states: either(states, aria(el)), part: (p) => !!el.querySelector(`.${CSS.escape(`${prefix}-${p}`)}`) };
  }
  // Mantine: mantine-Button-root, the variant and size as data-variant and data-size.
  const mantine = [...cls].find((c) => /^mantine-\w+-root$/.test(c));
  if (mantine) {
    const name = mantine.slice(8, -5);
    return { library: 'Mantine', name, words: data(el), states: aria(el), part: (p) => !!el.querySelector(`.${CSS.escape(`mantine-${name}-${p}`)}, .mantine-${name}-section[data-position="${/start|left/i.test(p) ? 'left' : 'right'}"]`) };
  }
  // Ant Design: ant-btn ant-btn-primary ant-btn-sm (and, from v5, ant-btn-color-primary ant-btn-variant-solid).
  const ant = [...cls].find((c) => /^ant-[a-z]+(-wrapper|-selector|-affix-wrapper|-tab)?$/.test(c) && !/-(icon|text|inner|content|prefix|suffix|input)$/.test(c));
  if (ant) {
    const short = ant.slice(4);
    const states = { disabled: cls.contains(`${ant}-disabled`), checked: cls.contains(`${ant}-checked`), selected: cls.contains(`${ant}-active`) || cls.contains(`${ant}-selected`), error: cls.contains(`${ant}-status-error`), expanded: cls.contains(`${ant}-open`), focused: cls.contains(`${ant}-focused`) };
    return { library: 'Ant Design', name: ANT[short] ?? pascal(short), words: words(el, `${ant}-`).flatMap((w) => [w, w.replace(/^(color|variant)-/, '')]), states: either(states, aria(el)), part: (p) => !!el.querySelector(`.${ant}-icon, .anticon`) && /icon/i.test(p) };
  }
  // Bootstrap: btn btn-outline-secondary btn-sm; a badge's colour as bg-primary.
  const boot = Object.keys(BOOTSTRAP).find((b) => cls.contains(b));
  if (boot && hasBootstrap()) {
    const w = words(el, `${boot}-`).flatMap((x) => x.split('-'));
    w.push(...words(el, 'bg-'), ...words(el, 'text-bg-'));
    const states = { disabled: cls.contains('disabled'), selected: cls.contains('active'), checked: false, error: cls.contains('is-invalid'), expanded: false, focused: false };
    return { library: 'Bootstrap', name: BOOTSTRAP[boot], words: w, states: either(states, aria(el)), part: (p) => /icon/i.test(p) && !!el.querySelector(/start|left/i.test(p) ? 'i:first-child, svg:first-child' : 'i:last-child, svg:last-child') };
  }
  // Chakra: chakra-button; its variant is in generated classes, so only its states.
  const chakra = [...cls].find((c) => /^chakra-[a-z]+(-[a-z]+)?$/.test(c) && !/__/.test(c));
  if (chakra) return { library: 'Chakra', name: pascal(chakra.slice(7)), words: data(el), states: aria(el), part: (p) => !!el.querySelector(`.chakra-${chakra.slice(7)}__icon`) && /icon/i.test(p) };
  // shadcn/ui: data-slot="button", with data-variant and data-size where it sets them.
  const slot = el.getAttribute('data-slot');
  if (slot && !/-(icon|label|content|trigger|item-indicator)$/.test(slot)) {
    return { library: 'shadcn/ui', name: pascal(slot), words: data(el), states: aria(el), part: (p) => !!SHADCN_PARTS[p] && !!el.querySelector(SHADCN_PARTS[p]) };
  }
  return null;
}

// Elements a Figma library has a component for, with what to make each an instance of (snapshot.mjs fills it, convert()
// in page.mjs reads it): our own layers carry real instances when the helper strips Chrome's label off the copy.
export const linked = new WeakMap();

// Words that mean the same across libraries, for matching a library's variant names ("Small", "Outlined") to a page's.
const SAME = [['small', 'sm'], ['medium', 'md'], ['large', 'lg'], ['extrasmall', 'xs'], ['extralarge', 'xl'], ['outlined', 'outline'], ['contained', 'solid', 'filled'], ['error', 'danger', 'dangerous', 'destructive']];
export const alike = (word) => SAME.find((s) => s.includes(word)) ?? [word];
