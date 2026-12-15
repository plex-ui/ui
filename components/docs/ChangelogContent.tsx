import Link from 'next/link';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import type { MDXComponents } from 'mdx/types';
import { getMDXComponents } from '@/mdx-components';
import { pluralReleases, type ChangelogMonth } from '@/lib/changelog';

type MDXBody = (props: { components?: MDXComponents }) => ReactNode;

/**
 * Renders part of the changelog: the releases whose `##` heading id is in `releaseIds` (each with everything up to
 * the next release), and the text before the first release when `intro` is set. The MDX's top-level elements are
 * its blocks, so a release is its `##` and the blocks after it. A rule or blank line at the end is left out.
 */
export function ChangelogContent({
  body,
  releaseIds,
  intro,
}: {
  body: MDXBody;
  releaseIds: Set<string>;
  intro: boolean;
}) {
  const components = getMDXComponents();
  const tree = body({ components });
  const blocks = isValidElement(tree)
    ? (tree as ReactElement<{ children?: ReactNode }>).props.children
    : undefined;
  // Not the shape MDX compiles to: show the whole changelog rather than nothing
  if (blocks === undefined) return <>{tree}</>;

  const kept: ReactNode[] = [];
  let keep = intro;
  for (const block of Children.toArray(blocks)) {
    if (isValidElement(block) && block.type === components.h2) {
      keep = releaseIds.has((block.props as { id?: string }).id ?? '');
    }
    if (keep) kept.push(block);
  }
  // The page draws its own rule under the last release; the file has one between some releases only
  const hr = components.hr ?? 'hr';
  while (kept.length > 0) {
    const last = kept[kept.length - 1];
    const blank = typeof last === 'string' && last.trim() === '';
    if (!blank && !(isValidElement(last) && last.type === hr)) break;
    kept.pop();
  }
  return <>{kept}</>;
}

/** The month pages, newest first; the current one is not a link. No prefetch: a month page is large. */
export function ChangelogMonthList({ months, current }: { months: ChangelogMonth[]; current?: string }) {
  return (
    <ul>
      {months.map((month) => (
        <li key={month.slug}>
          {month.slug === current ? (
            <strong>{month.label}</strong>
          ) : (
            <Link href={month.url} prefetch={false}>
              {month.label}
            </Link>
          )}
          : {pluralReleases(month.releases.length)}
        </li>
      ))}
    </ul>
  );
}
