import { createMDX } from 'fumadocs-mdx/next';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

const LEGACY_HOOK_PAGES = [
  'use-animated-scroll-to',
  'use-auto-grow-textarea',
  'use-breakpoints',
  'use-characters-per-second',
  'use-document-visible',
  'use-esc-close-stack',
  'use-is-mounted',
  'use-latest-value',
  'use-previous',
  'use-scrollable',
  'use-simulated-progress',
  'use-stable-callback',
  'use-text-selection',
  'use-trailing-value',
];

// /docs/overview/* was flattened into /docs/* (shadcn-style sidebar).
// Each former overview sub-page now lives at the docs root.
const OVERVIEW_FLATTENED_PAGES = [
  ['installation', 'installation'],
  ['skills', 'skills'],
  ['ai-setup', 'ai-setup'],
  ['mcp', 'mcp'],
  ['shadcn-registry', 'registry'],
  ['changelog', 'changelog'],
];

// Blog posts that existed only to sell the Figma AI Bridge plugin. Removed
// along with the product; the slugs still hold search rankings, so send them
// to the blog index instead of 404ing.
const RETIRED_BRIDGE_POSTS = [
  'connect-claude-code-to-figma',
  'connect-codex-to-figma',
  'connect-cursor-to-figma',
  'figma-mcp-vs-ai-bridge',
  'best-figma-plugins-ai-code-generation',
  'figma-code-design-bridge-any-model',
  'figma-to-react-with-ai',
];

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  compiler: {
    // Feature flags read by Vue's esm-bundler build (the /vue previews).
    // Defining them drops devtools code and silences Vue's dev warning.
    define: {
      __VUE_OPTIONS_API__: true,
      __VUE_PROD_DEVTOOLS__: false,
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
    },
  },
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
    // The React Native pages draw @plexui/react-native from its source with react-native-web: `react-native` is
    // react-native-web in package.json, reached through a shim that keeps overlays in the example's screen; svg and
    // safe areas go to small shims (components/docs/react-native/shims).
    resolveAlias: {
      '@plexui/react-native': './packages/react-native/src/index.ts',
      '@plexui/react-native/icons': './packages/react-native/src/icons/plex/index.ts',
      '@plexui/react-native/icons/lucide': './packages/react-native/src/icons/lucide/index.ts',
      // react-native-web whose overlays open in the example's phone screen
      'react-native': './components/docs/react-native/shims/react-native.js',
      'react-native-svg': './components/docs/react-native/shims/svg.js',
      'react-native-safe-area-context': './components/docs/react-native/shims/safe-area.js',
      'expo-blur': './components/docs/react-native/missing-module.ts',
      'expo-glass-effect': './components/docs/react-native/missing-module.ts',
      '@react-native-masked-view/masked-view': './components/docs/react-native/missing-module.ts',
      'react-native-screens': './components/docs/react-native/missing-module.ts',
    },
  },
  async redirects() {
    return [
      // The paid Figma kit (/pricing) and the Figma AI Bridge plugin
      // (/bridge) were retired. Both ranked, so their traffic goes to the
      // components docs rather than a 404.
      {
        source: '/pricing',
        destination: '/components',
        permanent: true,
      },
      {
        source: '/bridge',
        destination: '/components',
        permanent: true,
      },
      {
        source: '/bridge/:path*',
        destination: '/components',
        permanent: true,
      },
      ...RETIRED_BRIDGE_POSTS.map((slug) => ({
        source: `/blog/${slug}`,
        destination: '/blog',
        permanent: true,
      })),
      // Form Examples split into Auth Forms and Settings Forms (plan 177).
      // The hash never reaches the server: Auth Forms forwards the anchors
      // of settings sections to Settings Forms (components/docs/HashForward).
      {
        source: '/components/form-examples',
        destination: '/components/auth-forms',
        permanent: true,
      },
      {
        source: '/vue/components/form-examples',
        destination: '/vue/components/auth-forms',
        permanent: true,
      },
      // Tabs is documented under its iOS name, Segmented Control (plan 178);
      // the component keeps both exports.
      {
        source: '/components/tabs',
        destination: '/components/segmented-control',
        permanent: true,
      },
      {
        source: '/vue/components/tabs',
        destination: '/vue/components/segmented-control',
        permanent: true,
      },
      // The Vue registry names its items by page, so the old install URL
      // takes the renamed item.
      {
        source: '/r/vue/tabs.json',
        destination: '/r/vue/segmented-control.json',
        permanent: true,
      },
      // Phone Layout is a utility, not a component of the screen: its page is
      // a section of Concepts (owner 16.11). The component keeps its export.
      {
        source: '/components/phone-layout',
        destination: '/docs/concepts#phone-layout',
        permanent: true,
      },
      {
        source: '/vue/components/phone-layout',
        destination: '/docs/concepts#phone-layout',
        permanent: true,
      },
      // The Composer stands under the Message page's chat (owner 01.12: one page for the two)
      {
        source: '/react-native/components/composer',
        destination: '/react-native/components/message#composer',
        permanent: true,
      },
      // Copy Tooltip is an example of the Tooltip page (owner 16.11); the Vue Tooltip registry item exports it.
      {
        source: '/components/copy-tooltip',
        destination: '/components/tooltip#copy-tooltip',
        permanent: true,
      },
      {
        source: '/vue/components/copy-tooltip',
        destination: '/vue/components/tooltip#copy-tooltip',
        permanent: true,
      },
      {
        source: '/r/vue/copy-tooltip.json',
        destination: '/r/vue/tooltip.json',
        permanent: true,
      },
      // Label is a section of Field (owner 16.11)
      {
        source: '/components/label',
        destination: '/components/field#label',
        permanent: true,
      },
      {
        source: '/vue/components/label',
        destination: '/vue/components/field#label',
        permanent: true,
      },
      {
        source: '/r/vue/label.json',
        destination: '/r/vue/field.json',
        permanent: true,
      },
      // Select Control is a section of Select (owner 16.11)
      {
        source: '/components/select-control',
        destination: '/components/select#select-control',
        permanent: true,
      },
      {
        source: '/vue/components/select-control',
        destination: '/vue/components/select#select-control',
        permanent: true,
      },
      {
        source: '/r/vue/select-control.json',
        destination: '/r/vue/select.json',
        permanent: true,
      },
      // Stat Card is now Stats Card, the name of the metric cards it follows
      // (owner 11.11); the component keeps StatCard as an alias.
      {
        source: '/components/stat-card',
        destination: '/components/stats-card',
        permanent: true,
      },
      {
        source: '/vue/components/stat-card',
        destination: '/vue/components/stats-card',
        permanent: true,
      },
      {
        source: '/r/vue/stat-card.json',
        destination: '/r/vue/stats-card.json',
        permanent: true,
      },
      // Button Link is a section of the Button page: a link styled as a
      // button, with Button's settings (owner 13.11). The Vue registry's
      // Button item exports ButtonLink.
      {
        source: '/components/button-link',
        destination: '/components/button#link',
        permanent: true,
      },
      {
        source: '/vue/components/button-link',
        destination: '/vue/components/button#link',
        permanent: true,
      },
      {
        source: '/r/vue/button-link.json',
        destination: '/r/vue/button.json',
        permanent: true,
      },
      // /docs/components/* and /docs/icons/* moved out of /docs to be
      // top-level peers of /docs and /blog (matches the top-nav
      // structure where Components / Icons are siblings of Docs).
      // Catch-alls so every old bookmark, search-engine index, and
      // external link continues to resolve.
      {
        source: '/docs/components/:path*',
        destination: '/components/:path*',
        permanent: true,
      },
      {
        source: '/docs/icons/:path*',
        destination: '/icons/:path*',
        permanent: true,
      },
      // Old Modal page (long-defunct) → components index.
      {
        source: '/components/modal',
        destination: '/components',
        permanent: true,
      },
      // /docs/foundations/icons (old Plex icons gallery) → /icons/plex
      // (single source of truth in the new Icons section).
      {
        source: '/docs/foundations/icons',
        destination: '/icons/plex',
        permanent: true,
      },
      // Phosphor + Remix icon libraries dropped in the 2026-04-26
      // overhaul (viewBox / corner-radius mismatches with the rest of
      // the set). The catch-all above already redirects
      // /docs/icons/{phosphor,remix} → /icons/{phosphor,remix}, but
      // those slug pages don't exist now — these redirects send them
      // on to the gallery index.
      {
        source: '/icons/phosphor',
        destination: '/icons',
        permanent: true,
      },
      {
        source: '/icons/remix',
        destination: '/icons',
        permanent: true,
      },
      {
        source: '/docs/overview/sizing',
        destination: '/',
        permanent: true,
      },
      {
        source: '/docs/overview/comparison',
        destination: '/',
        permanent: true,
      },
      {
        source: '/docs/overview/why-9-sizes',
        destination: '/',
        permanent: true,
      },
      {
        source: '/docs/overview/blocks',
        destination: '/',
        permanent: true,
      },
      {
        source: '/docs/overview/templates',
        destination: '/',
        permanent: true,
      },
      ...LEGACY_HOOK_PAGES.map((slug) => ({
        source: `/docs/hooks/${slug}`,
        destination: '/docs/hooks',
        permanent: true,
      })),
      // /docs/overview index → /docs (Introduction)
      {
        source: '/docs/overview',
        destination: '/docs',
        permanent: true,
      },
      // /docs/overview/* sub-pages → flat /docs/* counterparts
      ...OVERVIEW_FLATTENED_PAGES.map(([oldSlug, newSlug]) => ({
        source: `/docs/overview/${oldSlug}`,
        destination: `/docs/${newSlug}`,
        permanent: true,
      })),
    ];
  },
};

const withMDX = createMDX();
export default withMDX(config);
