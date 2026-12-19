import { source, componentsSource, iconsSource, vueComponentsSource } from '@/lib/source';
import { COMPONENTS_COUNT, ICONS_COUNT } from '@/lib/counts';
import { getDocsSectionRedirect } from '@/lib/docs-redirects';
import { findPath } from 'fumadocs-core/page-tree';
import type { StructuredData } from 'fumadocs-core/mdx-plugins';
import { createSearchAPI, type AdvancedIndex } from 'fumadocs-core/search/server';
import {
  CHANGELOG_URL,
  changelogHeadingIds,
  getChangelogLayout,
  type ChangelogRelease,
} from '@/lib/changelog';

// Separate fumadocs sources (post-2026-04-26 URL split — see
// .memory/decisions/0013-component-and-icon-pages-at-top-level.md)
// each get their own search index. The route merges results from
// all of them so a single user query covers /docs/*, /components/*,
// /vue/components/* and /icons/* in one response.

type AnySource =
  | typeof source
  | typeof componentsSource
  | typeof iconsSource
  | typeof vueComponentsSource;

// MDX pages print `{COMPONENTS_COUNT}` / `{ICONS_COUNT}` from lib/counts;
// the indexer only sees the expression, so fill in the numbers here.
const fillCounts = (text: string) =>
  text
    .replace(/\bCOMPONENTS_COUNT\b/g, String(COMPONENTS_COUNT))
    .replace(/\bICONS_COUNT\b/g, String(ICONS_COUNT));

const fillStructuredData = (data: StructuredData): StructuredData => ({
  headings: data.headings.map((h) => ({ ...h, content: fillCounts(h.content) })),
  contents: data.contents.map((c) => ({ ...c, content: fillCounts(c.content) })),
});

/** Same index as fumadocs' default `createFromSource`, with:
 *  - `skip`: pages left out (docs leaves that redirect to an anchor),
 *  - `crumbPrefix`: prepended to the breadcrumbs, so Vue results read
 *    "Vue > Components" and can't be mistaken for the React pages. */
function buildIndexes(
  src: AnySource,
  { skip, crumbPrefix = [] }: { skip?: (slugs: string[]) => boolean; crumbPrefix?: string[] } = {},
): AdvancedIndex[] {
  const tree = src.getPageTree();
  return src
    .getPages()
    .filter((page) => !skip?.(page.slugs))
    .map((page) => {
      const path = findPath(tree.children, (node) => node.type === 'page' && node.url === page.url);
      const breadcrumbs = [...crumbPrefix];
      if (path) {
        path.pop();
        if (typeof tree.name === 'string' && tree.name) breadcrumbs.push(tree.name);
        for (const segment of path) {
          if (typeof segment.name === 'string' && segment.name) breadcrumbs.push(segment.name);
        }
      }
      return {
        id: page.url,
        url: page.url,
        title: page.data.title,
        description: page.data.description,
        breadcrumbs,
        structuredData: fillStructuredData(page.data.structuredData),
      };
    });
}

/** The changelog is one page in the source but several on the site (lib/changelog.ts): index the latest releases
 *  under /docs/changelog and each older one under its month's page, so a result opens the page that shows it. */
function splitChangelogIndex(index: AdvancedIndex): AdvancedIndex[] {
  const toc = source.getPage(['changelog'])?.data.toc ?? [];
  const layout = getChangelogLayout(toc);
  const recent = new Set(layout.recent.map((release) => release.id));
  const part = (
    url: string,
    title: string,
    releases: ChangelogRelease[],
    intro: boolean,
  ): AdvancedIndex => {
    const ids = changelogHeadingIds(releases);
    const has = (heading: string | undefined) => (heading ? ids.has(heading) : intro);
    return {
      ...index,
      id: url,
      url,
      title,
      structuredData: {
        headings: index.structuredData.headings.filter((h) => ids.has(h.id)),
        contents: index.structuredData.contents.filter((c) => has(c.heading)),
      },
    };
  };
  return [
    part(CHANGELOG_URL, index.title, layout.recent, true),
    ...layout.months.map((month) =>
      part(
        month.url,
        `Changelog: ${month.label}`,
        month.releases.filter((release) => !recent.has(release.id)),
        false,
      ),
    ),
  ];
}

const docsApi = createSearchAPI('advanced', {
  indexes: () =>
    buildIndexes(source, { skip: (slugs) => !!getDocsSectionRedirect(slugs) }).flatMap((index) =>
      index.url === CHANGELOG_URL ? splitChangelogIndex(index) : [index],
    ),
});
const componentsApi = createSearchAPI('advanced', {
  indexes: () => buildIndexes(componentsSource),
});
const iconsApi = createSearchAPI('advanced', {
  indexes: () => buildIndexes(iconsSource),
});
const vueComponentsApi = createSearchAPI('advanced', {
  indexes: () => buildIndexes(vueComponentsSource, { crumbPrefix: ['Vue'] }),
});

/**
 * The index is built once per deployment and a new deployment starts with
 * a fresh CDN cache, so an answer never goes stale while it is cached: the
 * CDN keeps it (one function call per query and region, not per keystroke
 * of every visitor), and the browser keeps it for a few minutes. Short
 * queries answer with hundreds of results (a single letter is over 1 MB),
 * which made uncached search the site's largest origin transfer.
 */
const SEARCH_CACHE_CONTROL = 'public, max-age=300, s-maxage=31536000';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get('query') ?? '';
  const [docs, components, vueComponents, icons] = await Promise.all([
    docsApi.search(query),
    componentsApi.search(query),
    vueComponentsApi.search(query),
    iconsApi.search(query),
  ]);
  return Response.json([...docs, ...components, ...vueComponents, ...icons], {
    headers: { 'Cache-Control': SEARCH_CACHE_CONTROL },
  });
}
