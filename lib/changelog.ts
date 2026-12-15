import type { TOCItemType } from 'fumadocs-core/toc';
import { isValidElement, type ReactElement, type ReactNode } from 'react';

/**
 * The changelog is one file, `content/docs/changelog.mdx` (the release scripts and every entry write there), but
 * the site serves it as several pages: `/docs/changelog` shows the latest releases, and `/docs/changelog/<yyyy-mm>`
 * shows every release of a month. On Vercel each read of a prerendered page counts against the ISR read quota by
 * its size, and the single page had grown to 5 MB of HTML.
 *
 * A release is a `## <version> (<yyyy-mm-dd>)` section; `## Unreleased` (no date) only shows on the main page.
 */

export const CHANGELOG_URL = '/docs/changelog';

/** Releases the main page shows; the older ones are on the month pages. */
export const CHANGELOG_RECENT_COUNT = 30;

export interface ChangelogRelease {
  /** The `##` heading's id */
  id: string;
  title: string;
  /** yyyy-mm-dd, from the heading */
  date?: string;
  /** yyyy-mm, the archive page it lives on */
  month?: string;
  /** Ids of the headings under it (### Added, ### Fixed) */
  subIds: string[];
}

export interface ChangelogMonth {
  /** yyyy-mm, the archive page's slug */
  slug: string;
  /** "November 2026" */
  label: string;
  url: string;
  releases: ChangelogRelease[];
  /** The newest release date in the month */
  lastDate: string;
}

export interface ChangelogLayout {
  releases: ChangelogRelease[];
  /** Releases on the main page */
  recent: ChangelogRelease[];
  /** Month pages, newest first */
  months: ChangelogMonth[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SLUG = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isChangelogMonthSlug(value: string | undefined): value is string {
  return typeof value === 'string' && MONTH_SLUG.test(value);
}

export function formatChangelogMonth(slug: string): string {
  const match = slug.match(MONTH_SLUG);
  if (!match) return slug;
  return `${MONTH_NAMES[Number(match[2]) - 1]} ${match[1]}`;
}

export function changelogMonthUrl(slug: string): string {
  return `${CHANGELOG_URL}/${slug}`;
}

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf((node as ReactElement<{ children?: ReactNode }>).props.children);
  return '';
}

/** The release date in a heading: "0.7.45 (2026-03-18)", or an id that ends in it ("0745-2026-03-18"). */
function releaseDate(title: string, id: string): string | undefined {
  const fromTitle = title.match(/\((\d{4}-\d{2}-\d{2})\)/);
  if (fromTitle) return fromTitle[1];
  const fromId = id.match(/(\d{4}-\d{2}-\d{2})(?:-\d+)?$/);
  return fromId?.[1];
}

/** The month an anchor on the changelog belongs to, read from a release heading's id, or undefined. */
export function changelogMonthOfAnchor(id: string): string | undefined {
  const match = id.match(/(\d{4})-(\d{2})-\d{2}(?:-\d+)?$/);
  if (!match) return undefined;
  const slug = `${match[1]}-${match[2]}`;
  return isChangelogMonthSlug(slug) ? slug : undefined;
}

/** Releases in the order of the file (newest first), from the page's table of contents. */
export function getChangelogReleases(toc: TOCItemType[]): ChangelogRelease[] {
  const releases: ChangelogRelease[] = [];
  for (const item of toc) {
    const id = item.url.startsWith('#') ? decodeURIComponent(item.url.slice(1)) : item.url;
    if (item.depth <= 2) {
      const title = textOf(item.title).trim();
      const date = releaseDate(title, id);
      releases.push({ id, title, date, month: date?.slice(0, 7), subIds: [] });
    } else {
      releases.at(-1)?.subIds.push(id);
    }
  }
  return releases;
}

export function getChangelogLayout(toc: TOCItemType[]): ChangelogLayout {
  const releases = getChangelogReleases(toc);
  const bySlug = new Map<string, ChangelogMonth>();
  for (const release of releases) {
    if (!release.month || !release.date) continue;
    let month = bySlug.get(release.month);
    if (!month) {
      month = {
        slug: release.month,
        label: formatChangelogMonth(release.month),
        url: changelogMonthUrl(release.month),
        releases: [],
        lastDate: release.date,
      };
      bySlug.set(release.month, month);
    }
    month.releases.push(release);
    if (release.date > month.lastDate) month.lastDate = release.date;
  }
  const months = [...bySlug.values()].sort((a, b) => b.slug.localeCompare(a.slug));
  // The latest dated releases, and `## Unreleased` (no date) on top of them
  let dated = 0;
  const recent = releases.filter((release) => !release.date || dated++ < CHANGELOG_RECENT_COUNT);
  return { releases, recent, months };
}

/** Every heading id of these releases: their `##` and the `###` under them. */
export function changelogHeadingIds(releases: ChangelogRelease[]): Set<string> {
  const ids = new Set<string>();
  for (const release of releases) {
    ids.add(release.id);
    for (const id of release.subIds) ids.add(id);
  }
  return ids;
}

/** The table of contents of a changelog page: its releases only (no "Added" / "Fixed" under each). */
export function changelogToc(releases: ChangelogRelease[], extra: TOCItemType[] = []): TOCItemType[] {
  return [
    ...releases.map((release) => ({ title: release.title, url: `#${release.id}`, depth: 2 })),
    ...extra,
  ];
}

export function pluralReleases(count: number): string {
  return `${count} ${count === 1 ? 'release' : 'releases'}`;
}
