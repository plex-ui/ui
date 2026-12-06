'use client';

import type { ComponentProps } from 'react';
import { EMOJI_PICKER_EMOJIS, EMOJI_PICKER_GROUPS } from '../emojiPickerData';
import { VueDemo } from './VueDemo';

/** A VueDemo with the sample emoji (`emojis`, `groups`) in its context, loaded on the client rather than sent with the page. */
export function VueEmojiPickerDemo({ context, ...props }: ComponentProps<typeof VueDemo>) {
  return <VueDemo {...props} context={{ emojis: EMOJI_PICKER_EMOJIS, groups: EMOJI_PICKER_GROUPS, ...context }} />;
}
