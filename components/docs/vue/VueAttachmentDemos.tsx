'use client';

import { useEffect, useMemo, type ComponentProps } from 'react';
import { VueDemo } from './VueDemo';

type Attached = { key: string; src?: string; file?: File; name: string; width?: number; height?: number };

let nextKey = 0;

/** The attached pictures, as the viewer takes them */
const viewed = (attached: Attached[]) =>
  attached.filter((item) => item.src).map((item) => ({ src: item.src!, alt: item.name, width: item.width, height: item.height }));

/**
 * A VueDemo with `attach(files)`, `discard(attached, item)` and `viewed(attached)` in its context, which a page's own
 * context cannot carry. The URLs it makes for pictures are its own: one goes as its attachment is discarded, the rest
 * as the demo leaves.
 */
export function VueAttachmentDemo({ context, ...props }: ComponentProps<typeof VueDemo>) {
  const own = useMemo(() => {
    const made = new Set<string>();
    /** Files picked, pasted or dropped, ready to attach: a picture with a URL of its own (the viewer opens it too), any other file as it is */
    const attach = (files: FileList | null | undefined): Attached[] =>
      [...(files ?? [])].map((file) => {
        if (!file.type.startsWith('image/')) return { key: `attached-${nextKey++}`, name: file.name, file };
        const src = URL.createObjectURL(file);
        made.add(src);
        return { key: `attached-${nextKey++}`, name: file.name, src };
      });
    /** The attachments without one, its URL let go */
    const discard = (attached: Attached[], item: Attached) => {
      if (item.src && made.delete(item.src)) URL.revokeObjectURL(item.src);
      return attached.filter((other) => other.key !== item.key);
    };
    return { made, attach, discard };
  }, []);
  useEffect(
    () => () => {
      for (const src of own.made) URL.revokeObjectURL(src);
      own.made.clear();
    },
    [own],
  );
  return <VueDemo {...props} context={{ attach: own.attach, discard: own.discard, viewed, ...context }} />;
}
