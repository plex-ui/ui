'use client';

import type { ComponentProps } from 'react';
import { VueDemo } from './VueDemo';

type Attached = { key: string; src?: string; file?: File; name: string; width?: number; height?: number };

let nextKey = 0;

/** Files picked, pasted or dropped, ready to attach: a picture with a URL of its own (the viewer opens it too), any other file as it is */
const attach = (files: FileList | null | undefined): Attached[] =>
  [...(files ?? [])].map((file) => ({
    key: `attached-${nextKey++}`,
    name: file.name,
    ...(file.type.startsWith('image/') ? { src: URL.createObjectURL(file) } : { file }),
  }));

/** The attached pictures, as the viewer takes them */
const viewed = (attached: Attached[]) =>
  attached.filter((item) => item.src).map((item) => ({ src: item.src!, alt: item.name, width: item.width, height: item.height }));

/** A VueDemo with `attach(files)` and `viewed(attached)` in its context, which a page's own context cannot carry */
export function VueAttachmentDemo({ context, ...props }: ComponentProps<typeof VueDemo>) {
  return <VueDemo {...props} context={{ attach, viewed, ...context }} />;
}
