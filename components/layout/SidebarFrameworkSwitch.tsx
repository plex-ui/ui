'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { ComponentType, SVGProps } from 'react';
import { Select } from '@plexui/ui/components/Select';
import { ReactMark, VueMark } from '@/components/docs/FrameworkSwitch';
import { componentsFrameworkOf, componentsPageIn, type ComponentsFramework } from '@/lib/framework-urls';

type FrameworkOption = { value: ComponentsFramework; label: string };

const OPTIONS: FrameworkOption[] = [
  { value: 'react', label: 'React' },
  { value: 'vue', label: 'Vue' },
  { value: 'react-native', label: 'React Native' },
];

// React Native draws with React's mark, as the page switch does: the label tells them apart
const MARKS: Record<ComponentsFramework, ComponentType<SVGProps<SVGSVGElement>>> = {
  react: ReactMark,
  vue: VueMark,
  'react-native': ReactMark,
};

function FrameworkOptionView({ value, label }: FrameworkOption) {
  const Mark = MARKS[value];
  return (
    <span className="sidebar-framework-option">
      <Mark className="sidebar-framework-mark" />
      {label}
    </span>
  );
}

/**
 * Which framework's components the sidebar lists, over the list: React and Vue share one set of pages, React Native
 * has a set of its own (Message, Bottom Sheet), which the Components link of the top nav does not open (owner 03.12,
 * «меню сломано… где этот пункт если зайти с главной»). A choice opens the same component in that framework where
 * it has a page, else that framework's index. A select, as the three names side by side do not fit the sidebar.
 */
export function SidebarFrameworkSwitch() {
  const pathname = usePathname();
  const router = useRouter();
  const framework = componentsFrameworkOf(pathname);

  // Prefetch only when the select is pointed at, focused or touched: on Vercel each prefetch is an ISR read
  const prefetchOthers = () => {
    for (const { value } of OPTIONS) if (value !== framework) router.prefetch(componentsPageIn(pathname, value));
  };

  return (
    <div
      className="sidebar-framework-switch"
      onPointerEnter={prefetchOthers}
      onFocusCapture={prefetchOthers}
      onTouchStartCapture={prefetchOthers}
    >
      <Select<FrameworkOption>
        options={OPTIONS}
        value={framework}
        onChange={(option) => {
          if (option.value !== framework) router.push(componentsPageIn(pathname, option.value));
        }}
        aria-label="Framework"
        TriggerStartIcon={MARKS[framework]}
        OptionView={FrameworkOptionView}
        // Names the list, which globals.css lifts over the sidebar and its drawer
        optionClassName="sidebar-framework-list-option"
        block
      />
    </div>
  );
}
