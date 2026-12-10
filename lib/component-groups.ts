/**
 * The groups of the component pages, in the order the sidebar, the /components list and the page arrows show them
 * (owner 16.11: a flat list of 67 mixed components, patterns and a utility). Every page of
 * content/components/meta.json is in exactly one group (tests/parity/docs-sync.test.ts); inside a group the pages
 * are in alphabetical order. Patterns are whole screens composed from the components, not components.
 */
export type ComponentGroup = { id: string; label: string; slugs: readonly string[] };

export const COMPONENT_GROUPS: readonly ComponentGroup[] = [
  {
    id: 'actions',
    label: 'Actions',
    slugs: ['button', 'button-group', 'context-menu', 'menu', 'swipe-actions', 'text-link'],
  },
  {
    id: 'text-input',
    label: 'Text Input',
    slugs: ['field', 'file-upload', 'floating-label-input', 'input', 'input-group', 'markdown-editor', 'mention-list', 'otp-input', 'tag-input', 'textarea'],
  },
  {
    id: 'selection',
    label: 'Selection',
    slugs: [
      'checkbox',
      'color-picker',
      'date-input',
      'date-picker',
      'date-range-picker',
      'emoji-picker',
      'radio-group',
      'segmented-control',
      'select',
      'slider',
      'stepper',
      'switch',
      'toggle-group',
    ],
  },
  {
    id: 'navigation',
    label: 'Navigation',
    slugs: ['breadcrumb', 'index-bar', 'navigation-row', 'page', 'page-control', 'sidebar', 'tab-bar', 'toolbar'],
  },
  {
    id: 'overlays',
    label: 'Overlays',
    slugs: ['dialog', 'image-viewer', 'popover', 'tip', 'toast', 'tooltip'],
  },
  {
    id: 'feedback',
    label: 'Feedback',
    slugs: ['alert', 'empty-message', 'indicators', 'progress', 'progress-steps', 'shimmer-text', 'skeleton'],
  },
  {
    id: 'content',
    label: 'Content',
    slugs: [
      'accordion',
      'attachment',
      'avatar',
      'avatar-group',
      'badge',
      'card',
      'code-block',
      'comment-pin',
      'data-table',
      'kbd',
      'markdown',
      'reaction-chip',
      'rolling-number',
      'separator',
      'sortable',
      'stats-card',
      'table',
      'unread-dot',
    ],
  },
  {
    id: 'patterns',
    label: 'Patterns',
    slugs: ['auth-forms', 'settings-forms'],
  },
];

/**
 * The groups of the React Native pages that have no React page (the others are in their React page's group): the
 * sheets with the overlays, the chip and the picture choice with the selection controls, the list and the text with the
 * content.
 */
export const NATIVE_ONLY_GROUPS: Readonly<Record<string, ComponentGroup['id']>> = {
  'action-sheet': 'overlays',
  'action-tiles': 'actions',
  'bottom-actions': 'actions',
  'bottom-sheet': 'overlays',
  chip: 'selection',
  'conversation-list': 'content',
  'elastic-scroll-view': 'navigation',
  'emoji-keyboard': 'selection',
  'intro-header': 'content',
  list: 'content',
  'media-mark': 'content',
  carousel: 'content',
  message: 'content',
  pager: 'navigation',
  'phone-input': 'text-input',
  'picture-choice': 'selection',
  'progress-scale': 'feedback',
  reveal: 'feedback',
  'scroll-edge': 'navigation',
  'section-heading': 'content',
  'sign-in-button': 'actions',
  spoiler: 'content',
  'system-keyboard': 'text-input',
  'tab-view': 'navigation',
  text: 'content',
};

/** The page order: the groups, one after another */
export const COMPONENT_PAGE_ORDER: readonly string[] = COMPONENT_GROUPS.flatMap((group) => group.slugs);

/** The group a page is in */
export const componentGroupOf = (slug: string): ComponentGroup | undefined =>
  COMPONENT_GROUPS.find((group) => group.slugs.includes(slug));
