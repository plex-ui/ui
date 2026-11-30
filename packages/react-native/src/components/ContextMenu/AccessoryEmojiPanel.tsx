import { cloneElement, isValidElement, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Platform, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import Clock from "../../icons/plex/Clock"
import SearchSm from "../../icons/plex/SearchSm"
import { lastInputKeyboard } from "../../internal/a11y"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport } from "../BottomSheet/context"
import { EmojiGrid, useCurrentSection, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import type { IconProps } from "../Icon/createIcon"
import { Input } from "../Input/Input"
import { AccessoryPanelContext } from "../Menu/Menu"
import { Text, textColor } from "../Text/Text"

/**
 * The panel's measures. iOS, as a messenger's reactions panel measures on a 430pt phone (@3x): a strip of the groups
 * 44 tall over a hairline, its items 28 round every 35 from 11 in, a symbol of 20 in each; the search field 7 under the
 * strip and 12 from the sides, 36 tall; the grid's first row 11 under the field (EMOJI_ACCESSORY_GRID: columns of at
 * least 42 across the panel less 3 a side, rows of 44, the emoji 30, the first group with no heading over it). Android
 * keeps the emoji keyboard's strip and Material's sizes.
 */
export const ACCESSORY_EMOJI_PANEL = {
  ios: { strip: { height: 44, item: 28, inset: 11, gap: 7, icon: 20, emoji: 22 }, field: { top: 7, inset: 12 }, gridTop: 11, bottom: 8 },
  android: { strip: { height: 48, item: 36, inset: 12, gap: 4, icon: 24, emoji: 22 }, field: { top: 8, inset: 12 }, gridTop: 8, bottom: 8 },
} as const

export type ContextMenuAccessoryEmojiPanelProps = {
  /** Every emoji the panel offers, in order: the app's data, each with its symbol, name and group. */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order, headings and strip icons. Unset, the groups stand in the order their first emoji comes. */
  groups?: readonly EmojiPickerGroup[]
  /** The symbols of emoji used lately, first in the grid with no heading over them, a clock in the strip. */
  recents?: readonly string[]
  /** The recent ones' name in the strip. @default "Frequently Used" */
  recentsLabel?: string
  /** An emoji picked: the app reacts with it. The menu closes. */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** The search field's hint and name. @default "Search Emoji" */
  searchPlaceholder?: string
  /** Shown when a search finds nothing. @default "No Emoji Found" */
  emptyLabel?: string
  /** The panel's name for assistive technologies. @default "Emoji" */
  accessibilityLabel?: string
  testID?: string
}

/**
 * A context menu's accessory bar opened into a panel of emoji, as a messenger's reactions: placed in a
 * `ContextMenu.Accessory` beside its items, it makes the bar's More a chevron that opens the bar into the panel (the
 * menu goes as it opens). A strip of the groups over a hairline, a search field and the grid, the recent ones first
 * with no heading over them; a pick calls `onSelect` and closes the menu. It draws nothing until the bar opens.
 */
export function ContextMenuAccessoryEmojiPanel(props: ContextMenuAccessoryEmojiPanelProps) {
  const panel = useContext(AccessoryPanelContext)
  return panel ? <PanelBody {...props} panel={panel} /> : null
}
ContextMenuAccessoryEmojiPanel.displayName = "ContextMenu.AccessoryEmojiPanel"
/** Read by the accessory bar: this part is its panel, not an item of its row. */
ContextMenuAccessoryEmojiPanel.accessoryPanel = true

function PanelBody({
  emojis,
  groups,
  recents,
  recentsLabel = "Frequently Used",
  onSelect,
  searchPlaceholder = "Search Emoji",
  emptyLabel = "No Emoji Found",
  accessibilityLabel = "Emoji",
  testID,
  panel,
}: ContextMenuAccessoryEmojiPanelProps & { panel: { width: number; height: number; close: () => void } }) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = android ? ACCESSORY_EMOJI_PANEL.android : ACCESSORY_EMOJI_PANEL.ios
  const web = Platform.OS === "web"
  const [query, setQuery] = useState("")
  const field = useRef<ComponentRef<typeof TextInput>>(null)
  const root = useRef<ComponentRef<typeof View>>(null)

  // The grid's own scroll, which it reads to draw only the rows near the screen
  const [viewport] = useState(createSheetViewport)
  const scrollRef = useCallback(
    (node: unknown) => {
      const view = node as { scrollTo?: (to: { y: number; animated: boolean }) => void } | null
      viewport.scrollWith(view?.scrollTo ? (offset) => view.scrollTo?.({ y: offset, animated: false }) : null)
    },
    [viewport],
  )
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => viewport.set({ offset: event.nativeEvent.contentOffset.y }), [viewport])

  // The groups' places in the grid, for the strip's jumps and its current item
  const [places, setPlaces] = useState<{ sections: GridSection[]; top: number }>({ sections: [], top: 0 })
  const onSections = useCallback((sections: GridSection[], top: number) => setPlaces({ sections, top }), [])
  const current = useCurrentSection(viewport, places)
  const jump = (index: number) => {
    const section = places.sections[index]
    if (section) viewport.scrollTo(index === 0 ? 0 : places.top + section.top)
  }

  // The app's latest handler and the menu's close, for a pick that stays the same, so the drawn cells need not draw again
  const latest = useRef({ onSelect, close: panel.close })
  useEffect(() => {
    latest.current = { onSelect, close: panel.close }
  })
  const pick = useCallback((emoji: EmojiPickerEmoji) => {
    latest.current.onSelect(emoji)
    latest.current.close()
  }, [])

  // On the web the focus comes into the panel as it opens (the bar's More goes): to the field from the keyboard, else
  // to the panel, which has no ring of its own
  useEffect(() => {
    if (!web) return
    if (lastInputKeyboard()) field.current?.focus()
    else (root.current as unknown as { focus?: (options?: { preventScroll?: boolean }) => void } | null)?.focus?.({ preventScroll: true })
  }, [web])

  const ink = textColor(theme, "secondary")
  const chosenFill = android ? theme.material.secondaryContainer : theme.color("--color-background-secondary-soft-alpha")
  const stripIcon = (icon: ReactNode, fallback: string | undefined, chosen: boolean) => {
    const color = android && chosen ? theme.material.onSecondaryContainer : ink
    if (isValidElement(icon)) return cloneElement(icon as ReactElement<IconProps>, { size: m.strip.icon, color })
    if (icon != null) return icon
    return (
      <Text accessible={false} allowFontScaling={false} style={{ fontSize: m.strip.emoji, lineHeight: m.strip.item }}>
        {fallback}
      </Text>
    )
  }
  const groupFor = (section: GridSection) => groups?.find((group) => `group:${group.id}` === section.id)
  const firstOf = (section: GridSection) => emojis.find((emoji) => `group:${emoji.group}` === section.id)?.symbol

  return (
    <View
      ref={root}
      role="group"
      aria-label={accessibilityLabel}
      {...(web ? ({ tabIndex: -1 } as object) : null)}
      style={[styles.panel, { width: panel.width, height: panel.height }]}
      testID={testID}
    >
      {/* The hairline under the strip stands in its foot, the items on the strip's whole height */}
      <View pointerEvents="none" style={[styles.hairline, { top: m.strip.height - StyleSheet.hairlineWidth, backgroundColor: android ? theme.material.outlineVariant : theme.colors.separator }]} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        style={[styles.strip, { height: m.strip.height }]}
        contentContainerStyle={{ paddingHorizontal: m.strip.inset, gap: m.strip.gap, alignItems: "center" }}
        testID={testID ? `${testID}-strip` : undefined}
      >
        {places.sections.map((section, index) => {
          const chosen = index === current
          return (
            <Pressable
              key={section.id}
              accessibilityRole="tab"
              accessibilityLabel={section.label}
              accessibilityState={{ selected: chosen }}
              aria-selected={chosen}
              onPress={() => jump(index)}
              testID={testID ? `${testID}-strip-${section.id}` : undefined}
              style={[styles.stripItem, { width: m.strip.item, height: m.strip.item, borderRadius: m.strip.item / 2, backgroundColor: chosen ? chosenFill : "transparent" }]}
            >
              {stripIcon(section.id === "recents" ? <Clock /> : groupFor(section)?.icon, firstOf(section), chosen)}
            </Pressable>
          )
        })}
      </ScrollView>
      <SheetViewportContext.Provider value={viewport}>
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={(event: LayoutChangeEvent) => viewport.set({ height: event.nativeEvent.layout.height })}
          keyboardShouldPersistTaps="handled"
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: m.bottom }}
          testID={testID ? `${testID}-scroll` : undefined}
        >
          <View style={{ paddingTop: m.field.top, paddingHorizontal: m.field.inset, paddingBottom: m.gridTop }}>
            <Input
              ref={field}
              size="sm"
              variant="soft"
              pill
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => field.current?.blur()}
              placeholder={searchPlaceholder}
              accessibilityLabel={searchPlaceholder}
              startAdornment={<SearchSm />}
              returnKeyType="search"
              autoCorrect={false}
              testID={testID ? `${testID}-field` : undefined}
            />
          </View>
          <EmojiGrid
            variant="accessory"
            emojis={emojis}
            groups={groups}
            recents={recents}
            recentsLabel={recentsLabel}
            query={query}
            emptyLabel={emptyLabel}
            onPick={pick}
            onSections={onSections}
            testID={testID}
          />
        </ScrollView>
      </SheetViewportContext.Provider>
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { outlineWidth: 0, outlineStyle: "none" as "solid" },
  strip: { flexGrow: 0, flexShrink: 0 },
  hairline: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, zIndex: 1 },
  stripItem: { alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1 },
})
