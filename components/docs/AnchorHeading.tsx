import type { ComponentProps } from 'react';

type HeadingProps = ComponentProps<'h2'>;
type HeadingTag = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/**
 * fumadocs' MDX heading (a link to its own anchor, a link icon on hover) with the icon drawn by CSS
 * (`.plex-anchor-heading::after` in app/globals.css) instead of an inline lucide SVG. The SVG was ~1.4 KB of HTML
 * and RSC per heading, and on Vercel every byte of a prerendered page counts against the ISR read quota.
 */
function AnchorHeading({ as: As, id, className, children, ...props }: HeadingProps & { as: HeadingTag }) {
  if (!id) {
    return (
      <As className={className} {...props}>
        {children}
      </As>
    );
  }
  return (
    <As
      id={id}
      className={['plex-anchor-heading flex scroll-m-28 flex-row items-center gap-2', className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      <a data-card="" href={`#${id}`} className="peer">
        {children}
      </a>
    </As>
  );
}

export function H2(props: HeadingProps) {
  return <AnchorHeading as="h2" {...props} />;
}

export function H3(props: HeadingProps) {
  return <AnchorHeading as="h3" {...props} />;
}

export function H4(props: HeadingProps) {
  return <AnchorHeading as="h4" {...props} />;
}

export function H5(props: HeadingProps) {
  return <AnchorHeading as="h5" {...props} />;
}

export function H6(props: HeadingProps) {
  return <AnchorHeading as="h6" {...props} />;
}
