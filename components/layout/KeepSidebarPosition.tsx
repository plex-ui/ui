'use client';

import { usePathname } from 'fumadocs-core/framework';
import { useSidebar } from 'fumadocs-ui/components/sidebar/base';
import { useLayoutEffect } from 'react';

/** The list fades out over 12px at both ends; the current page's link stays clear of the fade. */
const EDGE = 16;

/** How far each section's list was scrolled. It outlives the sidebar, which a change of framework mounts anew. */
const positions = new Map<string, number>();

/** Scrolls the list only when the current page's link is out of sight, and then to the middle. */
function revealCurrentPage(list: HTMLElement) {
  const link = list.querySelector<HTMLElement>('a[data-active="true"]');
  if (!link) return;
  const view = list.getBoundingClientRect();
  const item = link.getBoundingClientRect();
  if (item.top >= view.top + EDGE && item.bottom <= view.bottom - EDGE) return;
  list.scrollTop += item.top - view.top - (view.height - item.height) / 2;
}

/**
 * Keeps the sidebar's list where the reader left it. The React, Vue and React Native pages share one list but have a
 * layout each, so a link from one framework to another (Index Bar to Tab View) mounts the sidebar anew, at its top,
 * with the page just picked far down the list (owner 29.12). The list takes its last position back before the browser
 * paints; a page opened by its address, by the arrows or by the search shows its link in the list too.
 */
export function KeepSidebarPosition({ section }: { section: string }) {
  const pathname = usePathname();
  // The phone's drawer mounts its list each time it opens
  const { open, mode } = useSidebar();

  useLayoutEffect(() => {
    const list = document.querySelector<HTMLElement>(
      `${mode === 'drawer' ? '#nd-sidebar-mobile' : '#nd-sidebar'} .overscroll-contain`
    );
    // On a phone the sidebar is first the desktop's, hidden: a list that is not drawn reads 0, not the reader's place
    if (!list || list.getBoundingClientRect().height === 0) return;
    const position = positions.get(section);
    if (position !== undefined) list.scrollTop = position;
    revealCurrentPage(list);
    const save = () => positions.set(section, list.scrollTop);
    save();
    list.addEventListener('scroll', save, { passive: true });
    return () => list.removeEventListener('scroll', save);
  }, [pathname, section, open, mode]);

  return null;
}
