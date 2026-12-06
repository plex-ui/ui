import type { EmojiPickerEmoji } from '@plexui/ui/components/EmojiPicker';
import data from './react-native/demos/emoji-groups.json';

/** A skin tone modifier, light to dark. */
const TONES = ['\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'];
const MODIFIER_BASE = /\p{Emoji_Modifier_Base}/u;

/**
 * An emoji's five skin tones, for one that takes them: the tone after its one person or hand (the sample's guess from
 * Unicode's property; an app's data names them).
 */
const skinsOf = (symbol: string) => {
  const points = [...symbol];
  if (points.filter((point) => MODIFIER_BASE.test(point)).length !== 1 || !MODIFIER_BASE.test(points[0])) return undefined;
  const rest = points.slice(1).join('').replace(/^\u{FE0F}/u, '');
  return TONES.map((tone) => `${points[0]}${tone}${rest}`);
};

/** Sample data for the emoji picker demos: Unicode's emoji in Unicode's groups, each with its Unicode name in sentence case. */
export const EMOJI_PICKER_GROUPS = (data as { group: string }[]).map(({ group }) => ({ id: group, label: group }));
export const EMOJI_PICKER_EMOJIS: EmojiPickerEmoji[] = (data as { group: string; emojis: [string, string][] }[]).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group, ...(skinsOf(symbol) ? { skins: skinsOf(symbol) } : {}) })),
);
