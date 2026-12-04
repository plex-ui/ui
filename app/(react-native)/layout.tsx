import type { ReactNode } from 'react';
import { componentsSource, reactNativeComponentsSource } from '@/lib/source';
import { DocsShell } from '@/components/layout/DocsShell';

// The React Native pages have the one list of every component the React and Vue pages have: its links open the React
// Native page where there is one, the React page where React Native has none yet (owner 04.12: the list changing with
// the framework lost Message)
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsShell section="components" components={componentsSource.pageTree} native={reactNativeComponentsSource.pageTree}>
      {children}
    </DocsShell>
  );
}
