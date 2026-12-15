import { source } from '@/lib/source';
import type { TOCItemType } from 'fumadocs-core/toc';
import { notFound, redirect } from 'next/navigation';
import { getMDXComponents } from '@/mdx-components';
import { PageNav } from '@/components/docs/PageNav';
import { DocsViewportState } from '@/components/layout/DocsViewportState';
import { getDocsSectionRedirect } from '@/lib/docs-redirects';
import {
  DocsPageWithMobileTOC,
  DocsBody,
  DocsDescription,
  DocsTitle,
} from '@/components/docs/DocsPageWithMobileTOC';
import {
  getSectionFromSlug,
  shouldShowLeftSidebar,
  shouldShowPageNav,
  shouldShowRightToc,
} from '@/lib/docs-layout-rules';
import Link from 'next/link';
import {
  CHANGELOG_RECENT_COUNT,
  CHANGELOG_URL,
  changelogToc,
  getChangelogLayout,
  pluralReleases,
  type ChangelogLayout,
  type ChangelogMonth,
} from '@/lib/changelog';
import { ChangelogContent, ChangelogMonthList } from '@/components/docs/ChangelogContent';
import { H2 } from '@/components/docs/AnchorHeading';
import { ChangelogHashRedirect } from '@/components/docs/ChangelogHashRedirect';

function getCustomToc(slug?: string[]): TOCItemType[] {
  if (!slug || slug.length === 0) return [];

  if (slug[0] === 'foundations' && slug[1] === 'design-tokens') {
    return [
      { title: 'Text colors', url: '#text-colors', depth: 2 },
      { title: 'Semantic colors', url: '#semantic-colors', depth: 2 },
      { title: 'Fonts', url: '#fonts', depth: 2 },
      { title: 'Radius', url: '#radius', depth: 2 },
      { title: 'Shadows', url: '#shadows', depth: 2 },
      { title: 'Breakpoints', url: '#breakpoints', depth: 2 },
      { title: 'Motion', url: '#motion', depth: 2 },
    ];
  }

  if (slug[0] === 'foundations' && slug[1] === 'colors') {
    return [
      { title: 'Grayscale', url: '#grayscale', depth: 2 },
      { title: 'Alphas', url: '#alphas', depth: 2 },
      { title: 'Primary colors', url: '#primary-colors', depth: 2 },
    ];
  }

  return [];
}

/**
 * `/docs/changelog` (the latest releases) and `/docs/changelog/<yyyy-mm>` (a month) both render
 * content/docs/changelog.mdx; see lib/changelog.ts. Undefined for other pages, null for an unknown month.
 */
function getChangelogView(slug?: string[]) {
  if (slug?.[0] !== 'changelog' || slug.length > 2) return undefined;
  const page = source.getPage(['changelog']);
  if (!page) return undefined;
  const layout = getChangelogLayout(page.data.toc ?? []);
  if (slug.length === 1) return { page, layout, month: undefined };
  const month = layout.months.find((item) => item.slug === slug[1]);
  return month ? { page, layout, month } : null;
}

function changelogMonthTitle(month: ChangelogMonth) {
  return `Changelog: ${month.label}`;
}

function changelogMonthDescription(month: ChangelogMonth) {
  return `Plex UI release notes from ${month.label}: ${pluralReleases(month.releases.length)} with new components, changes and fixes, newest first.`;
}

const OLDER_RELEASES_ID = 'older-releases';
const ALL_MONTHS_ID = 'all-months';

function ChangelogBody({
  body,
  layout,
  month,
}: {
  body: Parameters<typeof ChangelogContent>[0]['body'];
  layout: ChangelogLayout;
  month?: ChangelogMonth;
}) {
  const monthSlugs = layout.months.map((item) => item.slug);
  if (!month) {
    return (
      <>
        <ChangelogContent body={body} releaseIds={new Set(layout.recent.map((r) => r.id))} intro />
        <hr />
        <H2 id={OLDER_RELEASES_ID}>Older releases</H2>
        <p>
          This page shows the latest {CHANGELOG_RECENT_COUNT} releases. Every release is also on the page of its
          month:
        </p>
        <ChangelogMonthList months={layout.months} />
        <ChangelogHashRedirect months={monthSlugs} />
      </>
    );
  }
  return (
    <>
      <p>
        Every release from {month.label}, newest first. The latest releases are on the{' '}
        <Link href={CHANGELOG_URL} prefetch={false}>
          Changelog
        </Link>{' '}
        page.
      </p>
      <ChangelogContent body={body} releaseIds={new Set(month.releases.map((r) => r.id))} intro={false} />
      <hr />
      <H2 id={ALL_MONTHS_ID}>All months</H2>
      <ChangelogMonthList months={layout.months} current={month.slug} />
      <ChangelogHashRedirect months={monthSlugs} />
    </>
  );
}

export default async function Page(props: {
  params: Promise<{ slug?: string[] }>;
}) {
  const params = await props.params;
  const sectionRedirect = getDocsSectionRedirect(params.slug);
  if (sectionRedirect) {
    redirect(sectionRedirect);
  }

  const changelog = getChangelogView(params.slug);
  if (changelog === null) notFound();
  const page = changelog ? changelog.page : source.getPage(params.slug);
  if (!page) notFound();

  const section = getSectionFromSlug(params.slug);
  const customToc = changelog
    ? changelog.month
      ? changelogToc(changelog.month.releases, [{ title: 'All months', url: `#${ALL_MONTHS_ID}`, depth: 2 }])
      : changelogToc(changelog.layout.recent, [
          { title: 'Older releases', url: `#${OLDER_RELEASES_ID}`, depth: 2 },
        ])
    : getCustomToc(params.slug);
  const sourceToc =
    customToc.length > 0 ? customToc : (page.data.toc ?? []);
  const tocItems: TOCItemType[] | undefined = shouldShowRightToc(section, sourceToc)
    ? sourceToc
    : undefined;

  const showLeftSidebar = shouldShowLeftSidebar(section);
  const showRightToc = Boolean(tocItems && tocItems.length > 0);
  const showPageNav = shouldShowPageNav(section);
  const pageClassName = [
    'plex-docs-page',
    showLeftSidebar ? '' : 'plex-docs-page--no-left-sidebar',
    showRightToc ? '' : 'plex-docs-page--no-right-sidebar',
  ]
    .filter(Boolean)
    .join(' ');

  const MDX = page.data.body;
  const changelogMonth = changelog?.month;
  const title = changelogMonth ? changelogMonthTitle(changelogMonth) : page.data.title;
  const description = changelogMonth ? changelogMonthDescription(changelogMonth) : page.data.description;
  const pageUrl = `https://plexui.com${changelogMonth ? changelogMonth.url : page.url}`;
  const dateModified = changelogMonth
    ? changelogMonth.lastDate
    : (page.data as { lastModified?: Date }).lastModified?.toISOString();

  const toc = showRightToc ? (tocItems ?? []) : [];

  const techArticleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    description,
    url: pageUrl,
    ...(dateModified && { dateModified }),
    publisher: { '@type': 'Organization', name: 'Plex UI', url: 'https://plexui.com' },
    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
  };

  // BreadcrumbList: walk the slug and emit one ListItem per path level
  // so Google can render `Plex UI › Docs › Foundations › Colors` in
  // the SERP entry. Intermediate segments are kebab-case URL parts —
  // title-case them for display.
  const slugParts = params.slug ?? [];
  const breadcrumbItems: Array<{ name: string; url: string }> = [
    { name: 'Plex UI', url: 'https://plexui.com' },
    { name: 'Docs', url: 'https://plexui.com/docs' },
  ];
  for (let i = 0; i < slugParts.length - 1; i++) {
    const seg = slugParts[i];
    breadcrumbItems.push({
      name: seg
        .split('-')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
        .join(' '),
      url: `https://plexui.com/docs/${slugParts.slice(0, i + 1).join('/')}`,
    });
  }
  if (slugParts.length > 0) {
    breadcrumbItems.push({ name: title, url: pageUrl });
  }
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return (
    <DocsPageWithMobileTOC
      toc={toc}
      showRightToc={showRightToc}
      full={page.data.full}
      className={pageClassName}
      footer={{ enabled: false }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(techArticleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <DocsViewportState
        showLeftSidebar={showLeftSidebar}
        showRightSidebar={showRightToc}
      />
      <div className="plex-docs-title-row">
        <DocsTitle className="plex-docs-title">{title}</DocsTitle>
        {showPageNav && <PageNav compact className="plex-docs-nav plex-docs-nav-top" />}
      </div>
      <DocsDescription className="plex-docs-description">
        {description}
      </DocsDescription>
      <DocsBody className="plex-docs-body">
        {changelog ? (
          <ChangelogBody body={MDX} layout={changelog.layout} month={changelogMonth} />
        ) : (
          <MDX components={getMDXComponents()} />
        )}
      </DocsBody>
      {showPageNav && <PageNav className="plex-docs-nav plex-docs-nav-bottom" />}
    </DocsPageWithMobileTOC>
  );
}

export function generateStaticParams() {
  const changelog = source.getPage(['changelog']);
  const months = changelog ? getChangelogLayout(changelog.data.toc ?? []).months : [];
  return [
    ...source.generateParams(),
    ...months.map((month) => ({ slug: ['changelog', month.slug] })),
  ];
}

export async function generateMetadata(props: {
  params: Promise<{ slug?: string[] }>;
}): Promise<import('next').Metadata> {
  const params = await props.params;
  const changelog = getChangelogView(params.slug);
  if (changelog === null) notFound();
  const page = changelog ? changelog.page : source.getPage(params.slug);
  if (!page) notFound();

  const slug = params.slug;
  const changelogMonth = changelog?.month;
  const title = changelogMonth ? changelogMonthTitle(changelogMonth) : page.data.title;
  const description = changelogMonth ? changelogMonthDescription(changelogMonth) : page.data.description;
  const canonicalPath = slug ? `/docs/${slug.join('/')}` : '/docs';
  const fullUrl = `https://plexui.com${canonicalPath}`;
  // OG titles bypass the layout's `%s — Plex UI` template, so brand
  // the title manually for shared links.
  const brandedTitle = `${title} — Plex UI`;
  // A month page shares the changelog's image
  const ogSlug = changelog ? 'changelog' : slug?.join('/');
  const ogImageUrl = `https://plexui.com/api/og?type=docs${ogSlug ? `&slug=${ogSlug}` : ''}`;

  return {
    title,
    description,
    alternates: { canonical: fullUrl },
    openGraph: {
      title: brandedTitle,
      description,
      url: fullUrl,
      siteName: 'Plex UI',
      type: 'article',
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@ui_plex',
      title: brandedTitle,
      description,
      images: [ogImageUrl],
    },
  };
}
