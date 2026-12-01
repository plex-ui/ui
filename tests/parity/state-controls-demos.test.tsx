import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { DateTime } from 'luxon';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ButtonLinkDemo, ButtonOverviewDemo } from '../../components/docs/ButtonDemos';
import { DateInputOverviewDemo } from '../../components/docs/DateInputDemos';
import { DatePickerOverviewDemo } from '../../components/docs/DatePickerDemos';
import { DateRangePickerOverviewDemo } from '../../components/docs/DateRangePickerDemos';
import { VueDemo, type VueDemoControl, type VueDemoOption, type VueDemoWhen } from '../../components/docs/vue/VueDemo';
import { VuePhoneRowsDemo } from '../../components/docs/vue/VuePhoneRowsDemo';
import { VueDateInputDemo } from '../../components/docs/vue/VueDateInputDemos';
import { VueDatePickerDemo, VueDateRangePickerDemo } from '../../components/docs/vue/VueDatePickerDemos';
import { phoneRows } from '../../components/docs/phoneRowsTemplate';
import { flushVue } from './harness';

vi.mock('../../components/docs/VuePreview', async () => ({
  VuePreview: (await import('../../components/docs/VuePreviewRuntime')).default,
}));
// Non-scoped parity CSS aliases primitive .Root classes and the embed-only filter.
// These tests mount demos directly, without a PreviewEmbed host.
vi.mock('../../components/docs/PreviewEmbed.module.css', () => ({ default: { Root: 'PreviewEmbedRoot' } }));
vi.mock('@plexui/ui/components/DatePicker', async () => import('../../packages/ui/src/components/DatePicker'));
vi.mock('@plexui/vue/components/DatePicker', async () => import('../../packages/vue/src/components/DatePicker'));
vi.mock('@plexui/ui/components/DateRangePicker', async () => import('../../packages/ui/src/components/DateRangePicker'));
vi.mock('@plexui/vue/components/DateRangePicker', async () => import('../../packages/vue/src/components/DateRangePicker'));

/** An `export const` of a Vue page */
function pageExport(page: string, key: string): unknown {
  const mdx = readFileSync(`content/vue/components/${page}.mdx`, 'utf8');
  const marker = `export const ${key} = `;
  const start = mdx.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${key}`);
  const rest = mdx.slice(start + marker.length);
  const end = rest.search(/\nexport const |\n\{\/\*|\n<UsageBlock>/);
  return new Function(`return ${rest.slice(0, end).trim()}`)();
}

function example(page: string, name: string) {
  const read = (key: string) => pageExport(page, key);
  const template = read(name);
  const rawControls = read(`${name}Controls`);
  if (typeof template !== 'string' || !Array.isArray(rawControls)) throw new Error('Invalid demo');
  const controls: VueDemoControl[] = rawControls.map((control: unknown) => {
    if (!control || typeof control !== 'object' || !('name' in control) || typeof control.name !== 'string' || !('type' in control) || !('default' in control)) throw new Error('Invalid control');
    const when = 'when' in control && control.when && typeof control.when === 'object' ? { when: control.when as VueDemoWhen } : {};
    if (control.type === 'boolean' && typeof control.default === 'boolean') return { name: control.name, type: 'boolean', default: control.default, ...when };
    if (control.type === 'range' && typeof control.default === 'number' && 'min' in control && typeof control.min === 'number' && 'max' in control && typeof control.max === 'number' && 'step' in control && typeof control.step === 'number') {
      return { name: control.name, type: 'range', default: control.default, min: control.min, max: control.max, step: control.step, ...when };
    }
    // An option is its value, or a value under a label (`none` for an unset time)
    const isOption = (option: unknown): option is VueDemoOption => typeof option === 'string'
      || (!!option && typeof option === 'object' && 'value' in option && typeof option.value === 'string' && 'label' in option && typeof option.label === 'string');
    if (control.type !== 'select' || typeof control.default !== 'string' || !('options' in control) || !Array.isArray(control.options) || !control.options.every(isOption)) throw new Error('Invalid select');
    return { name: control.name, type: 'select', default: control.default, options: control.options, ...when };
  });
  return { template, controls };
}
// The Button Overview as its page mounts it: its phone template, and its controls as the page gives them
const button = {
  template: pageExport('button', 'overview') as string,
  phoneTemplate: pageExport('button', 'overviewPhone') as string,
  controls: pageExport('button', 'overviewControls') as VueDemoControl[],
};
// The Button page's Link example: ButtonLink, a link styled as a button (the Button Link page was folded into it)
const buttonLink = {
  template: pageExport('button', 'link') as string,
  phoneTemplate: pageExport('button', 'linkPhone') as string,
  controls: pageExport('button', 'linkControls') as VueDemoControl[],
};
const dateInput = example('date-input', 'overview');
// The Date Picker Overview as its page mounts it: its phone row, and the controls it keeps on desktop
const datePicker = {
  ...example('date-picker', 'overview'),
  phoneTemplate: phoneRows(pageExport('date-picker', 'overviewPhone') as string),
  desktopControlNames: pageExport('date-picker', 'overviewDesktopControls') as string[],
};
// The Date Range Picker Overview as its page mounts it (plan 178 row 33): its phone rows, and the controls it keeps on desktop
const dateRangePicker = {
  ...example('date-range-picker', 'overview'),
  phoneTemplate: phoneRows(pageExport('date-range-picker', 'overviewPhone') as string),
  desktopControlNames: pageExport('date-range-picker', 'overviewDesktopControls') as string[],
  stageClassName: 'flex-1 flex items-center justify-center py-12 w-full',
};
const interact = async (action: () => void) => { await act(async () => { action(); await flushVue(); }); };
// A setting is a segmented radiogroup up to five options and a menu from six (scripts/check-demo-controls.mjs)
type Page = ReturnType<typeof within>;
const settingOf = (page: Page, name: string) => page.queryByRole('radiogroup', { name }) ?? page.queryByRole('button', { name, exact: true });
async function chooseSetting(page: Page, name: string, option: string) {
  const group = page.queryByRole('radiogroup', { name });
  if (group) return interact(() => fireEvent.click(within(group).getByRole('radio', { name: option, exact: true })));
  await interact(() => fireEvent.click(page.getByRole('button', { name, exact: true })));
  const list = await within(document.body).findByRole('listbox');
  await interact(() => fireEvent.click(within(list).getByRole('option', { name: option, exact: true })));
}
// A viewport that can turn from a desktop into a phone and back, firing the media queries' change listeners
function viewport() {
  let wide = true;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return wide ? query.includes('min-width') && 1024 >= Number(/min-width: (\d+)px/.exec(query)?.[1]) : !query.includes('min-width'); },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener: (listener: () => void) => listeners.add(listener),
    removeListener: (listener: () => void) => listeners.delete(listener),
    dispatchEvent: () => true,
    onchange: null,
  }));
  return (next: 'desktop' | 'phone') => interact(() => { wide = next === 'desktop'; listeners.forEach((listener) => listener()); });
}
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  document.documentElement.style.setProperty('--breakpoint-md', '768px');
  // jsdom has no layout. Give Popper a visible anchor and viewport so
  // hideWhenDetached does not hide an otherwise mounted calendar.
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 40));
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width') && 1024 >= Number(/min-width: (\d+)px/.exec(query)?.[1]), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => true, onchange: null }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); document.documentElement.style.removeProperty('--breakpoint-md'); });

describe.each(['React', 'Vue'])('%s state-only demo consolidation', (framework) => {
  test('button: loading blocks the button without visual disablement; disabled remains independent', async () => {
    const view = render(framework === 'React' ? <ButtonOverviewDemo /> : <VuePhoneRowsDemo {...button} />);
    await interact(() => {});
    const page = within(view.container);
    const send = page.getByRole<HTMLButtonElement>('button', { name: 'Send' });
    expect(send.disabled).toBe(false);
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'loading' })));
    expect(send.disabled).toBe(true);
    expect(send.hasAttribute('data-loading')).toBe(true);
    expect(send.hasAttribute('data-disabled')).toBe(false);
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'disabled' })));
    expect(send.hasAttribute('data-disabled')).toBe(true);
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'loading' })));
    expect(send.disabled).toBe(true);
    expect(send.hasAttribute('data-loading')).toBe(false);
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'disabled' })));
    expect(send.disabled).toBe(false);
    expect(page.getByRole('button', { name: 'Send' })).toBe(send);
  });

  test('button: one Overview carries every setting, each offered where it acts, desktop ones off the phone (owner 11.11)', async () => {
    const show = viewport();
    const view = render(framework === 'React' ? <ButtonOverviewDemo /> : <VuePhoneRowsDemo {...button} />);
    await interact(() => {});
    const page = within(view.container);
    const send = () => view.container.querySelector<HTMLButtonElement>('[data-demo-stage] button')!;
    const choose = (name: string, option: string) => chooseSetting(page, name, option);
    const toggle = (name: string) => interact(() => fireEvent.click(page.getByRole('switch', { name, exact: true })));
    const offered = (name: string) => view.container.querySelector(`[data-demo-controls] [aria-label="${name}"]`) !== null;
    // Where the icon stands: before the label, after it, or none
    const iconAt = () => { const html = send().innerHTML; const icon = html.indexOf('<svg'); return icon < 0 ? 'none' : icon < html.indexOf('Send') ? 'start' : 'end'; };
    const look = () => ['data-variant', 'data-size', 'data-pill', 'data-uniform', 'data-selected', 'data-block'].map((name) => send().getAttribute(name));
    expect([iconAt(), send().textContent]).toEqual(['none', 'Send']);
    expect(look()).toEqual(['solid', 'md', null, null, null, null]);
    // An icon size with an icon, uniform with an icon alone, a gutter where uniform does not replace it
    expect([offered('iconSize'), offered('uniform'), offered('gutterSize')]).toEqual([false, false, true]);
    await choose('icon', 'start');
    expect([iconAt(), send().textContent]).toEqual(['start', 'Send']);
    // The label is an element beside the icon, so the icon is not a button's only child (an icon-only button's look)
    expect(send().querySelector('svg')?.matches(':only-child')).toBe(false);
    expect([offered('iconSize'), offered('uniform')]).toEqual([true, false]);
    await choose('icon', 'end');
    expect(iconAt()).toBe('end');
    expect(send().querySelector('svg')?.matches(':only-child')).toBe(false);
    await choose('icon', 'only');
    expect([send().textContent, send().getAttribute('aria-label')]).toEqual(['', 'Send']);
    expect(offered('uniform')).toBe(true);
    await toggle('uniform');
    expect(offered('gutterSize')).toBe(false);
    await choose('variant', 'soft');
    await toggle('pill');
    await toggle('selected');
    await toggle('block');
    expect(look()).toEqual(['soft', 'md', '', '', '', '']);
    // A phone button is always a capsule and has no selected look: those settings give their defaults there
    await show('phone');
    expect(look()).toEqual(['soft', 'md', null, null, null, '']);
    expect(send().getAttribute('aria-label')).toBe('Send');
    await show('desktop');
    expect(look()).toEqual(['soft', 'md', '', '', '', '']);
  });

  test('button link: a link styled as a button; external opens a new tab, disabled is a span with the link role', async () => {
    const show = viewport();
    const view = render(framework === 'React' ? <ButtonLinkDemo /> : <VuePhoneRowsDemo {...buttonLink} />);
    await interact(() => {});
    const page = within(view.container);
    const link = () => view.container.querySelector<HTMLElement>('[data-demo-stage] [data-variant]')!;
    const toggle = (name: string) => interact(() => fireEvent.click(page.getByRole('switch', { name, exact: true })));
    // An anchor with Button's look, its label then an arrow
    expect([link().tagName, link().textContent?.trim(), link().dataset.variant, link().dataset.size]).toEqual(['A', 'View API Keys', 'solid', 'md']);
    expect(link().innerHTML.indexOf('<svg')).toBeGreaterThan(link().innerHTML.indexOf('View API Keys'));
    expect(link().hasAttribute('target')).toBe(false);
    const arrow = link().querySelector('svg')!.innerHTML;
    // external: a new tab, safely, and the arrow points up and out
    await toggle('external');
    expect([link().getAttribute('target'), link().getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer']);
    expect(link().querySelector('svg')!.innerHTML).not.toBe(arrow);
    // The same link on a phone, at the top of the screen
    await show('phone');
    expect([link().tagName, link().getAttribute('target')]).toEqual(['A', '_blank']);
    await show('desktop');
    // disabled: a span with the link role, not an anchor
    await toggle('disabled');
    expect([link().tagName, link().getAttribute('role'), link().getAttribute('aria-disabled')]).toEqual(['SPAN', 'link', 'true']);
  });

  test('date input preserves a typed date through disabled and accepts edits after re-enabling', async () => {
    const view = render(framework === 'React' ? <DateInputOverviewDemo /> : <VueDateInputDemo {...dateInput} state={{ date: null }} />);
    await interact(() => {});
    const page = within(view.container);
    const input = page.getByRole<HTMLInputElement>('textbox');
    await interact(() => { input.focus(); fireEvent.input(input, { target: { value: '15.01.2025' } }); });
    expect(input.value).toBe('15.01.2025');
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'disabled' })));
    expect(input.disabled).toBe(true);
    expect(input.value).toBe('15.01.2025');
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'disabled' })));
    expect(input.disabled).toBe(false);
    expect(page.getByRole('textbox')).toBe(input);
    await interact(() => { fireEvent.input(input, { target: { value: '16.02.2026' } }); input.blur(); });
    expect(input.value).toBe('16.02.2026');
  });

  test('date picker preserves its selection and trigger through disabled, then opens again', async () => {
    const view = render(framework === 'React' ? <DatePickerOverviewDemo /> : <VueDatePickerDemo {...datePicker} />);
    await interact(() => {});
    const page = within(view.container);
    const trigger = page.getByRole('button', { name: 'Select date' });
    await interact(() => fireEvent.click(trigger));
    const selected = DateTime.local().set({ day: 15 });
    const day = await waitFor(() => within(document.body).getByRole('button', { name: selected.toLocaleString(DateTime.DATE_HUGE), exact: true }));
    await interact(() => fireEvent.click(day));
    expect(trigger.textContent).toContain(selected.toFormat('MM/dd/yy'));
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'disabled' })));
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    expect(trigger.textContent).toContain(selected.toFormat('MM/dd/yy'));
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'disabled' })));
    expect(trigger.getAttribute('aria-disabled')).not.toBe('true');
    expect(view.container.querySelector('#date-picker-base')).toBe(trigger);
    await interact(() => fireEvent.click(trigger));
    await waitFor(() => expect(within(document.body).getByRole('button', { name: selected.toLocaleString(DateTime.DATE_HUGE), exact: true }).getAttribute('aria-pressed')).toBe('true'));
  });

  test('date picker: one Overview carries every setting, each offered where it acts (owner 11.11)', async () => {
    // Today is the 15th of November 2026, so 30 days back is the 16th of October
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 15, 12) });
    const view = render(framework === 'React' ? <DatePickerOverviewDemo /> : <VueDatePickerDemo {...datePicker} />);
    await interact(() => {});
    const page = within(view.container);
    const trigger = () => view.container.querySelector<HTMLElement>('#date-picker-base')!;
    const choose = (name: string, option: string) => chooseSetting(page, name, option);
    const toggle = (name: string) => interact(() => fireEvent.click(page.getByRole('switch', { name, exact: true })));
    const offered = (name: string) => settingOf(page, name) !== null || page.queryByRole('slider', { name }) !== null;
    const calendar = () => within(document.body);
    const open = async () => { await interact(() => fireEvent.click(trigger())); await waitFor(() => calendar().getByRole('button', { name: 'Next month' })); };
    const close = () => interact(() => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }));
    const day = (date: DateTime) => calendar().getByRole<HTMLButtonElement>('button', { name: date.toLocaleString(DateTime.DATE_HUGE), exact: true });
    // A time format comes with a time, a year range with the dropdown caption, an align offset with an edge
    expect([offered('triggerTimeFormat'), offered('yearRange'), offered('alignOffset')]).toEqual([false, false, false]);
    // The dropdown icon: the double chevron (two glyphs, one for a phone), a chevron, or none
    const glyphs = () => trigger().querySelectorAll('[data-no-autosize]').length;
    const dropdownGlyphs = glyphs();
    await choose('dropdownIconType', 'chevronDown');
    expect(glyphs()).toBe(dropdownGlyphs - 1);
    await choose('dropdownIconType', 'none');
    expect(glyphs()).toBe(dropdownGlyphs - 2);
    await choose('dropdownIconType', 'dropdown');
    // The trigger's frame and icons
    await choose('variant', 'soft');
    await choose('size', 'md');
    await toggle('pill');
    await toggle('block');
    expect([trigger().dataset.variant, trigger().dataset.size, trigger().hasAttribute('data-pill'), trigger().hasAttribute('data-block')]).toEqual(['soft', 'md', false, true]);
    // The calendar icon leads the trigger
    const leadsWithIcon = () => trigger().firstElementChild?.tagName.toLowerCase() === 'svg';
    expect(leadsWithIcon()).toBe(true);
    await toggle('triggerShowIcon');
    expect(leadsWithIcon()).toBe(false);
    // A picked date in the chosen format, then a time as a part of its own
    await choose('triggerDateFormat', 'MMM d, yyyy');
    await open();
    const selected = DateTime.local().set({ day: 15 });
    await interact(() => fireEvent.click(day(selected)));
    await close();
    expect(trigger().textContent).toContain(selected.toFormat('MMM d, yyyy'));
    // A picked date can be cleared, unless the picker is not clearable
    const clear = () => trigger().querySelector('[aria-label="Clear current value"]');
    expect(clear()).not.toBeNull();
    await toggle('clearable');
    expect(clear()).toBeNull();
    await toggle('clearable');
    await toggle('showTime');
    expect(offered('triggerTimeFormat')).toBe(true);
    expect(trigger().querySelector('[data-date-part="time"]')?.textContent).toMatch(/^\d{2}:\d{2}$/);
    await choose('triggerTimeFormat', 'h:mm a');
    expect(trigger().querySelector('[data-date-part="time"]')?.textContent).toMatch(/^\d{1,2}:\d{2} (AM|PM)$/);
    await toggle('showTime');
    expect(offered('triggerTimeFormat')).toBe(false);
    expect(trigger().querySelector('[data-date-part]')).toBeNull();
    // The dropdown caption: month and year selects, and the years they offer
    const years = async () => {
      await open();
      await interact(() => fireEvent.click(calendar().getByRole('button', { name: /^Year/ })));
      const listed = (await waitFor(() => calendar().getAllByRole('option'))).map((option) => option.textContent?.trim());
      await close();
      await close();
      return [listed[0], listed.at(-1), listed.length];
    };
    await choose('captionLayout', 'dropdown');
    expect(offered('yearRange')).toBe(true);
    expect(await years()).toEqual(['2026', '1906', 121]);
    await choose('yearRange', '2020–2030');
    expect(await years()).toEqual(['2030', '2020', 11]);
    // Limits: with min or max the years are those they allow, so a range of its own is not offered
    await choose('limits', 'to today');
    expect(offered('yearRange')).toBe(false);
    expect(await years()).toEqual(['2026', '1906', 121]);
    await choose('captionLayout', 'buttons');
    // Up to today: no month after this one
    await open();
    expect(calendar().getByRole('button', { name: 'Next month' }).hasAttribute('disabled')).toBe(true);
    await close();
    // 30 days either side of today: the 16th of October to the 15th of December
    await choose('limits', '±30 days');
    await open();
    await interact(() => fireEvent.click(calendar().getByRole('button', { name: 'Previous month' })));
    expect([day(DateTime.local(2026, 10, 15)).disabled, day(DateTime.local(2026, 10, 16)).disabled]).toEqual([true, false]);
    expect(calendar().getByRole('button', { name: 'Previous month' }).hasAttribute('disabled')).toBe(true);
    await close();
    await choose('limits', 'none');
    await open();
    expect(calendar().getByRole('button', { name: 'Next month' }).hasAttribute('disabled')).toBe(false);
    await close();
    // Placement: the side and alignment reach the calendar
    const placement = async () => {
      await open();
      const content = document.body.querySelector('[data-side]');
      const placed = [content?.getAttribute('data-side'), content?.getAttribute('data-align')];
      await close();
      return placed;
    };
    expect(await placement()).toEqual(['bottom', 'center']);
    await choose('side', 'top');
    await choose('align', 'start');
    expect(offered('alignOffset')).toBe(true);
    expect(await placement()).toEqual(['top', 'start']);
    await choose('align', 'center');
    expect(offered('alignOffset')).toBe(false);
    await toggle('disabled');
    expect(trigger().getAttribute('aria-disabled')).toBe('true');
  });

  test('date range picker: one Overview carries limits, shortcuts, maxRangeDays and the month stepper (row 33)', async () => {
    // Today is the 15th of November 2026
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 15, 12) });
    const show = viewport();
    const view = render(framework === 'React' ? <DateRangePickerOverviewDemo /> : <VueDateRangePickerDemo {...dateRangePicker} />);
    await interact(() => {});
    const page = within(view.container);
    const trigger = () => view.container.querySelector<HTMLElement>('[data-demo-stage] [data-slot="select-control"]')!;
    const choose = (name: string, option: string) => chooseSetting(page, name, option);
    const toggle = (name: string) => interact(() => fireEvent.click(page.getByRole('switch', { name, exact: true })));
    const calendar = () => within(document.body);
    const open = async () => { await interact(() => fireEvent.click(trigger())); await waitFor(() => calendar().getAllByRole('button', { name: /^Next month/ })); };
    const close = () => interact(() => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }));
    const shortcut = (label: string) => calendar().queryByRole<HTMLButtonElement>('button', { name: label, exact: true });
    const day = (date: DateTime) => calendar().getAllByRole<HTMLButtonElement>('button', { name: date.toLocaleString(DateTime.DATE_HUGE), exact: true })[0];
    // No shortcuts until the setting asks for them
    await open();
    expect(shortcut('Last 7 days')).toBeNull();
    await close();
    await toggle('shortcuts');
    await open();
    expect([shortcut('Last 7 days')?.disabled, shortcut('Last 30 days')?.disabled]).toEqual([false, false]);
    await close();
    // maxRangeDays 7 rules out a longer shortcut
    await choose('maxRangeDays', '7 days');
    await open();
    expect([shortcut('Last 7 days')?.disabled, shortcut('Last 30 days')?.disabled]).toEqual([false, true]);
    await close();
    await choose('maxRangeDays', 'none');
    // Limits: the last 30 days up to today, so no day after today
    await choose('limits', 'last 30 days');
    await open();
    expect([day(DateTime.local(2026, 11, 15)).disabled, day(DateTime.local(2026, 11, 16)).disabled]).toEqual([false, true]);
    await close();
    await choose('limits', 'none');
    // The month stepper: a whole month in the trigger gets arrows to the previous and the next one
    await choose('triggerStepperUnit', 'month');
    await open();
    await interact(() => fireEvent.click(day(DateTime.local(2026, 11, 1))));
    await interact(() => fireEvent.click(day(DateTime.local(2026, 11, 30))));
    await close();
    expect(within(view.container.querySelector('[data-demo-stage]')!).queryAllByRole('button', { name: /previous month/i }).length).toBeGreaterThan(0);
    // weekStartsOn: the calendar's weeks start on Monday
    const firstWeekday = async () => {
      await open();
      const header = document.body.querySelector('[class*="WeekdayHeader"] > * > span')?.textContent?.trim();
      await close();
      return header;
    };
    const sunday = await firstWeekday();
    await choose('weekStartsOn', 'Monday');
    expect([sunday, await firstWeekday()]).toEqual(['Su', 'Mo']);
    // On a phone the shortcuts are a Period row above the Dates row; the frame, format and placement stay on desktop
    await show('phone');
    const rows = [...view.container.querySelectorAll('[data-slot="field"][data-row]')].map((row) => row.querySelector('label')?.textContent?.trim());
    expect(rows).toEqual(['Period', 'Dates']);
    for (const name of ['variant', 'size', 'pill', 'block', 'clearable', 'triggerShowIcon', 'dropdownIconType', 'triggerDateFormat', 'side', 'sideOffset', 'align']) {
      const control = settingOf(page, name) ?? page.queryByRole('switch', { name, exact: true }) ?? page.queryByRole('slider', { name });
      expect(!control || !!control.closest('[data-demo-desktop-only]'), name).toBe(true);
    }
    for (const name of ['triggerStepperUnit', 'shortcuts', 'limits', 'maxRangeDays', 'weekStartsOn', 'disabled']) {
      expect(settingOf(page, name) ?? page.queryByRole('switch', { name, exact: true }), name).not.toBeNull();
    }
    // The Period row disables a shortcut the limits rule out, as the calendar does
    await choose('maxRangeDays', '7 days');
    const period = view.container.querySelector<HTMLElement>('[data-slot="field"][data-row] [data-slot="select-control"]')!;
    await interact(() => fireEvent.click(period));
    const list = await within(document.body).findByRole('listbox');
    const disabled = (name: string) => within(list).getByRole('option', { name }).getAttribute('aria-disabled') === 'true';
    expect([disabled('Last 7 days'), disabled('Last 30 days')]).toEqual([false, true]);
    await close();
    await toggle('shortcuts');
    expect([...view.container.querySelectorAll('[data-slot="field"][data-row]')]).toHaveLength(1);
  }, 20000);

  test('date picker on a phone: the compact date of a row; frame, format, icons and placement stay on desktop', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => true, onchange: null }));
    const view = render(framework === 'React' ? <DatePickerOverviewDemo /> : <VueDatePickerDemo {...datePicker} />);
    await interact(() => {});
    const page = within(view.container);
    const trigger = () => view.container.querySelector<HTMLElement>('#date-picker-base')!;
    expect(trigger().closest('[data-slot="field"]')?.hasAttribute('data-row')).toBe(true);
    for (const name of ['variant', 'size', 'pill', 'block', 'triggerShowIcon', 'dropdownIconType', 'triggerDateFormat', 'side', 'sideOffset', 'align']) {
      const control = settingOf(page, name) ?? page.queryByRole('switch', { name, exact: true }) ?? page.queryByRole('slider', { name });
      expect(!control || !!control.closest('[data-demo-desktop-only]')).toBe(true);
    }
    for (const name of ['clearable', 'showTime', 'captionLayout', 'limits', 'disabled']) {
      expect(settingOf(page, name) ?? page.queryByRole('switch', { name, exact: true })).not.toBeNull();
    }
    // No calendar icon: the date leads the capsule
    expect(trigger().firstElementChild?.tagName.toLowerCase()).not.toBe('svg');
    await interact(() => fireEvent.click(page.getByRole('switch', { name: 'showTime', exact: true })));
    await chooseSetting(page, 'triggerTimeFormat', 'h:mm a');
    await interact(() => fireEvent.click(trigger()));
    const selected = DateTime.local().set({ day: 15 });
    const day = await waitFor(() => within(document.body).getByRole('button', { name: selected.toLocaleString(DateTime.DATE_HUGE), exact: true }));
    await interact(() => fireEvent.click(day));
    expect(trigger().querySelector('[data-date-part="date"]')?.textContent).toBe(selected.toFormat('MMM d, yyyy'));
    expect(trigger().querySelector('[data-date-part="time"]')?.textContent).toMatch(/^\d{1,2}:\d{2} (AM|PM)$/);
  });

  test('date picker: desktop choices stay off the phone row and come back on desktop', async () => {
    const show = viewport();
    const view = render(framework === 'React' ? <DatePickerOverviewDemo /> : <VueDatePickerDemo {...datePicker} />);
    await interact(() => {});
    const page = within(view.container);
    const trigger = () => view.container.querySelector<HTMLElement>('#date-picker-base')!;
    const frame = () => [trigger().dataset.variant, trigger().dataset.size, trigger().firstElementChild?.tagName.toLowerCase() === 'svg'];
    await chooseSetting(page, 'variant', 'soft');
    await chooseSetting(page, 'size', 'sm');
    expect(frame()).toEqual(['soft', 'sm', true]);
    await show('phone');
    expect(trigger().closest('[data-slot="field"]')?.hasAttribute('data-row')).toBe(true);
    const [variant, size, icon] = frame();
    expect([variant === 'soft', size === 'sm', icon]).toEqual([false, false, false]);
    await show('desktop');
    expect(trigger().closest('[data-slot="field"]')).toBeNull();
    expect(frame()).toEqual(['soft', 'sm', true]);
  });
});
