import { cloneElement, isValidElement, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react"
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import Clock from "../../icons/plex/Clock"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import type { SheetViewport } from "../BottomSheet/context"
import type { IconProps } from "../Icon/createIcon"
import { Text, textColor } from "../Text/Text"
import { unicodeGroupIcon, useCurrentSection, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "./grid"

/**
 * The emoji panels' bar of groups at their foot, as WhatsApp's reactions sheet draws it (measured on a 430pt phone at
 * 3x): every group's icon in one row, the recent ones' clock first, 40 apart around the row's middle, each icon 20 (a
 * glyph of 16), the current one dark in a circle of 32 (the secondary soft fill's active shade), the others secondary;
 * the row 42 tall over the safe area, a hairline over it. A row too narrow for 40 each shares its width. Android:
 * Material's secondary container in a circle of 40 under a 24dp icon, 48 apart at most, on a row of 48. `start` and
 * `end` stand at the row's ends: a keyboard panel's own keys, as iOS's and Gboard's emoji keyboards have the letters'
 * key and the backspace there.
 */
export const EMOJI_CATEGORY_BAR = {
  ios: { height: 42, pitch: 40, circle: 32, icon: 20, inset: 8 },
  android: { height: 48, pitch: 48, circle: 40, icon: 24, inset: 8 },
} as const

type Places = { sections: GridSection[]; top: number }

/**
 * The bar's groups and its jumps. While the grid shows every group, its own and the one at the view's top current;
 * while a search filters it, the groups it showed last with none current: a press ends the search (`unfilter`) and
 * jumps once the groups are back.
 */
export function useCategoryJumps(viewport: SheetViewport, places: Places, filtered: boolean, unfilter: () => void) {
  const [kept, setKept] = useState(places)
  if (places.sections.length > 0 && places !== kept) setKept(places)
  const shown = places.sections.length > 0 ? places : kept
  const live = useCurrentSection(viewport, places)
  const pending = useRef<string | null>(null)
  const scrollTo = useCallback(
    (at: Places, id: string) => {
      const index = at.sections.findIndex((section) => section.id === id)
      if (index >= 0) viewport.scrollTo(index === 0 ? 0 : at.top + at.sections[index].top)
    },
    [viewport],
  )
  useEffect(() => {
    if (pending.current == null || filtered || places.sections.length === 0) return
    const id = pending.current
    pending.current = null
    scrollTo(places, id)
  }, [places, filtered, scrollTo])
  const jump = (index: number) => {
    const section = shown.sections[index]
    if (!section) return
    if (filtered) {
      pending.current = section.id
      unfilter()
    } else scrollTo(places, section.id)
  }
  return { sections: shown.sections, current: filtered ? -1 : live, jump }
}

/** The bar of groups at an emoji panel's foot (EMOJI_CATEGORY_BAR): a tab for each group, a press jumps to it. */
export function EmojiCategoryBar({
  sections,
  current,
  onJump,
  emojis,
  groups,
  start,
  end,
  bottom = 0,
  style,
  testID,
}: {
  sections: readonly GridSection[]
  current: number
  onJump: (index: number) => void
  emojis: readonly EmojiPickerEmoji[]
  groups?: readonly EmojiPickerGroup[]
  /** At the row's start (a keyboard panel's letters key). */
  start?: ReactNode
  /** At the row's end (a keyboard panel's backspace). */
  end?: ReactNode
  /** The room under the row: the safe area. */
  bottom?: number
  style?: StyleProp<ViewStyle>
  /** The panel's: the bar is `${testID}-categories`, a group's tab `${testID}-category-${id}`. */
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = android ? EMOJI_CATEGORY_BAR.android : EMOJI_CATEGORY_BAR.ios
  const ink = android ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  const chosenInk = android ? theme.material.onSecondaryContainer : textColor(theme, "primary")
  const chosenFill = android ? theme.material.secondaryContainer : theme.color("--color-background-secondary-soft-alpha-active")
  const groupFor = (section: GridSection) => groups?.find((group) => `group:${group.id}` === section.id)
  const firstOf = (section: GridSection) => emojis.find((emoji) => `group:${emoji.group}` === section.id)?.symbol
  const draw = (section: GridSection, color: string) => {
    const icon = section.id === "recents" ? <Clock /> : (groupFor(section)?.icon ?? unicodeGroupIcon(section))
    if (isValidElement(icon)) return cloneElement(icon as ReactElement<IconProps>, { size: m.icon, color })
    if (icon != null) return icon
    // A group of the app's own with no icon: its first emoji
    return (
      <Text accessible={false} allowFontScaling={false} style={{ fontSize: m.icon, lineHeight: m.circle }}>
        {firstOf(section)}
      </Text>
    )
  }
  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: bottom, paddingHorizontal: m.inset, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: android ? theme.material.outlineVariant : theme.colors.separator },
        style,
      ]}
      testID={testID ? `${testID}-categories` : undefined}
    >
      <View style={[styles.row, { height: m.height }]}>
        {start != null ? <View style={styles.end}>{start}</View> : null}
        <View accessibilityRole="tablist" style={styles.tabs}>
          {sections.map((section, index) => {
            const chosen = index === current
            return (
              <Pressable
                key={section.id}
                accessibilityRole="tab"
                accessibilityLabel={section.label}
                accessibilityState={{ selected: chosen }}
                aria-selected={chosen}
                onPress={() => onJump(index)}
                testID={testID ? `${testID}-category-${section.id}` : undefined}
                style={[styles.tab, { maxWidth: m.pitch, height: m.height }]}
              >
                {chosen ? <View style={[styles.circle, { width: m.circle, backgroundColor: chosenFill }]} /> : null}
                {/* Over the circle: on the web a placed circle would paint over an icon that is not */}
                <View style={styles.icon}>{draw(section, chosen ? chosenInk : ink)}</View>
              </Pressable>
            )
          })}
        </View>
        {end != null ? <View style={styles.end}>{end}</View> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexShrink: 0 },
  row: { flexDirection: "row", alignItems: "center" },
  tabs: { flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", alignSelf: "stretch" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  // A row too narrow for the circle shrinks it with its tab
  circle: { position: "absolute", maxWidth: "100%", aspectRatio: 1, borderRadius: 999 },
  end: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
  icon: { position: "relative", alignItems: "center", justifyContent: "center" },
})
