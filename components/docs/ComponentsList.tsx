import Link from '@/components/layout/HoverPrefetchLink';
import { Badge } from '@plexui/ui/components/Badge';
import componentsMeta from '@/content/components/meta.json';
import reactNativeComponentsMeta from '@/content/react-native/components/meta.json';
import vueComponentsMeta from '@/content/vue/components/meta.json';
import { COMPONENT_GROUPS, NATIVE_ONLY_GROUPS } from '@/lib/component-groups';

/**
 * Slug → display title overrides. Default behaviour is "title-case the slug",
 * e.g. `button-group` → `Button Group`. Anything where the displayed name
 * shouldn't follow that rule (initialisms, marketing names) goes here.
 */
const TITLE_OVERRIDES: Record<string, string> = {
  'otp-input': 'OTP Input',
  'floating-label-input': 'Float Input',
};

function slugToTitle(slug: string): string {
  if (TITLE_OVERRIDES[slug]) return TITLE_OVERRIDES[slug];
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * The component pages under their groups (lib/component-groups.ts), each a plain three-column text grid, as
 * shadcn/ui lists them on /components: links only, no card chrome.
 *
 * The pages come from `content/components/meta.json` (React) or `content/vue/components/meta.json` (Vue, generated
 * by `scripts/sync-vue-meta.mjs`), so a framework lists the pages it has; and the React Native components without a
 * React page, marked, as the sidebar lists them (owner 04.12: Message was nowhere in the menu the top nav opens).
 */
export function ComponentsList({ framework = 'react' }: { framework?: 'react' | 'vue' }) {
  const meta = framework === 'vue' ? vueComponentsMeta : componentsMeta;
  const base = framework === 'vue' ? '/vue/components' : '/components';
  const pages = new Set(meta.pages);
  const native = new Set(reactNativeComponentsMeta.pages);
  const groups = COMPONENT_GROUPS.map((group) => ({
    ...group,
    slugs: [
      ...group.slugs.filter((slug) => pages.has(slug)),
      ...Object.keys(NATIVE_ONLY_GROUPS).filter((slug) => NATIVE_ONLY_GROUPS[slug] === group.id && native.has(slug)),
    ].sort((a, b) => slugToTitle(a).localeCompare(slugToTitle(b))),
  })).filter((group) => group.slugs.length > 0);

  return (
    <div className="not-prose my-8 flex flex-col gap-10">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`components-${group.id}`}>
          {/* A group heading stands above its names: larger and semibold, with a rule under it, so it does not read
              as one more component */}
          <h2
            id={`components-${group.id}`}
            className="m-0 mb-5 border-b border-fd-border pb-3 text-lg font-semibold leading-7 text-fd-foreground"
          >
            {group.label}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-x-12 gap-y-4 p-0 text-base sm:grid-cols-2 lg:grid-cols-3">
            {group.slugs.map((slug) => {
              const nativeOnly = !pages.has(slug);
              return (
                <li key={slug} className="m-0 flex items-center gap-2 p-0">
                  <Link
                    href={nativeOnly ? `/react-native/components/${slug}` : `${base}/${slug}`}
                    className="text-fd-foreground transition-colors hover:text-fd-muted-foreground"
                  >
                    {slugToTitle(slug)}
                  </Link>
                  {nativeOnly && <Badge size="sm">React Native</Badge>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
