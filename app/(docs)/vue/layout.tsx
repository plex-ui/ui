import type { ReactNode } from 'react';
import { componentsSource, reactNativeComponentsSource } from '@/lib/source';
import { DocsShell } from '@/components/layout/DocsShell';

// The Vue component pages share the React ones' sidebar, its links mapped to the Vue pages, and the React Native ones
// without a React page, marked
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsShell section="components" components={componentsSource.pageTree} native={reactNativeComponentsSource.pageTree}>
      {children}
    </DocsShell>
  );
}
