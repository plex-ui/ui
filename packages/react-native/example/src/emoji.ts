import type { EmojiPickerEmoji, EmojiPickerGroup } from "@plexui/react-native"
import data from "./emoji-groups.json"

/**
 * Sample data for the emoji picker: Unicode's fully qualified emoji (no skin tones), each with its Unicode name in
 * sentence case, in Unicode's groups. An app brings its own, with keywords and its own names.
 */
export const EMOJI_GROUPS: EmojiPickerGroup[] = (data as { group: string }[]).map(({ group }) => ({ id: group, label: group }))

export const EMOJIS: EmojiPickerEmoji[] = (data as { group: string; emojis: [string, string][] }[]).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group })),
)
