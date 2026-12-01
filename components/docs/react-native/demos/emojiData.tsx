import type { ReactElement } from 'react';
import { Apple, ConfettiParty, Flag, Heart, Lightbulb, Paw, Plane, SimpleSmile, User } from '@plexui/react-native/icons';
import data from './emoji-groups.json';

export type Emoji = { symbol: string; name: string; group: string };

/** The strip's icons, one for each of Unicode's groups: the kit's own, never an emoji in an icon's place. */
const ICONS: Record<string, ReactElement> = {
  'Smileys & Emotion': <SimpleSmile />,
  'People & Body': <User />,
  'Animals & Nature': <Paw />,
  'Food & Drink': <Apple />,
  'Travel & Places': <Plane />,
  Activities: <ConfettiParty />,
  Objects: <Lightbulb />,
  Symbols: <Heart />,
  Flags: <Flag />,
};

/**
 * Sample data for the emoji demos: Unicode's emoji (no skin tones) in Unicode's groups, each with its Unicode name in
 * sentence case, and each group with its strip icon. An app brings its own, with keywords and the names its users
 * search by.
 */
export const EMOJI_GROUPS = (data as { group: string }[]).map(({ group }) => ({ id: group, label: group, icon: ICONS[group] }));
export const EMOJIS: Emoji[] = (data as { group: string; emojis: [string, string][] }[]).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group })),
);

/** The text less its last character as a reader sees it (an emoji of several code points, a flag). */
export function dropLast(text: string) {
  const parts = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (part) => part.segment);
  return parts.slice(0, -1).join('');
}
