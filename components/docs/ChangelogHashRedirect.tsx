'use client';

import { useEffect } from 'react';
import { changelogMonthOfAnchor, changelogMonthUrl } from '@/lib/changelog';

/**
 * Old links point at a release on the single changelog page (`/docs/changelog#0745-2026-03-18`). When the anchor
 * is not on this page, a release heading's id ends in its date, so send the link to that month's page.
 */
export function ChangelogHashRedirect({ months }: { months: string[] }) {
  useEffect(() => {
    const follow = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id || document.getElementById(id)) return;
      const month = changelogMonthOfAnchor(id);
      if (!month || !months.includes(month)) return;
      const target = changelogMonthUrl(month);
      if (window.location.pathname.replace(/\/$/, '') === target) return;
      window.location.replace(`${target}#${encodeURIComponent(id)}`);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [months]);
  return null;
}
