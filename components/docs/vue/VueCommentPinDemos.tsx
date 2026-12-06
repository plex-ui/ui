'use client';

import { useMemo, type ComponentProps } from 'react';
import { commentPinCursor } from '@plexui/vue/components/CommentPin';
import { VueDemo } from './VueDemo';

/** The pin's pointer, read in the element's scheme */
const cursorOf = (element: Element) => commentPinCursor(element);

/** The spot a press lands on, as fractions of the box it was on */
const spotOf = (event: MouseEvent) => {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
};

/** A VueDemo with `cursorOf(element)` and `spotOf(event)` in its context, which a page's own context cannot carry */
export function VueCommentPinDemo({ context, ...props }: ComponentProps<typeof VueDemo>) {
  const own = useMemo(() => ({ cursorOf, spotOf, ...context }), [context]);
  return <VueDemo {...props} context={own} />;
}
