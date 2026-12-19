'use client';

import { useDocsSearch } from 'fumadocs-core/search/client';
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from 'fumadocs-ui/components/dialog/search';

/**
 * Fumadocs' default search dialog, raised above the site chrome. The
 * default overlay and panel sit at `z-50`, under the sticky navbar
 * (z-index 12000) and the mobile drawer (12002), which hid the input and
 * the close button on phones, where the panel opens 16px from the top.
 */
export default function DocsSearchDialog(props: SharedProps) {
  // Search once typing pauses, not on every keystroke (fumadocs' default is
  // 100ms, which fetched each prefix of a word typed at a normal pace)
  const { search, setSearch, query } = useDocsSearch({ type: 'fetch', delayMs: 300 });

  return (
    <SearchDialog
      search={search}
      onSearchChange={setSearch}
      isLoading={query.isLoading}
      {...props}
    >
      <SearchDialogOverlay className="z-[12010]" />
      <SearchDialogContent className="z-[12010]">
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList items={query.data !== 'empty' ? query.data : null} />
      </SearchDialogContent>
    </SearchDialog>
  );
}
