import { useCallback, useContext, useEffect, useRef, useState, type ComponentRef } from "react"
import { Platform, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import SearchSm from "../../icons/plex/SearchSm"
import { lastInputKeyboard } from "../../internal/a11y"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport } from "../BottomSheet/context"
import { BarFieldContext } from "../Button/Button"
import { EmojiGrid, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import { EmojiCategoryBar, useCategoryJumps } from "../EmojiPicker/strip"
import { Input } from "../Input/Input"
import { AccessoryPanelContext } from "../Menu/Menu"

/**
 * The sheet's measures. iOS, as WhatsApp's reactions sheet measures on a 430pt phone: the search field 26 under the
 * sheet's top (under its grabber), 18 from the sides, 44 tall, a bar's glass field; the grid 5.5 under it
 * (EMOJI_ACCESSORY_GRID); the bar of groups at the foot over the safe area (EMOJI_CATEGORY_BAR). Android: the field
 * under Material's handle (48 from the top), 16 from the sides, its search pill.
 */
export const ACCESSORY_EMOJI_PANEL = {
  ios: { field: { top: 26, inset: 18, height: 44 }, gridTop: 5.5 },
  android: { field: { top: 48, inset: 16, height: null }, gridTop: 8 },
} as const

export type ContextMenuAccessoryEmojiPanelProps = {
  /** Every emoji the sheet offers, in order: the app's data, each with its symbol, name and group. */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order, headings and icons. Unset, the groups stand in the order their first emoji comes. */
  groups?: readonly EmojiPickerGroup[]
  /** The symbols first in the grid under `recentsLabel`, a clock in the bar of groups: the bar's reactions, those used lately. */
  recents?: readonly string[]
  /** The recent ones' heading and name. @default "Frequently Used" */
  recentsLabel?: string
  /** An emoji picked: the app reacts with it. The menu closes. */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** The search field's hint and name. @default "Search" */
  searchPlaceholder?: string
  /** Shown when a search finds nothing. @default "No Emoji Found" */
  emptyLabel?: string
  /** The sheet's name for assistive technologies. @default "Emoji" */
  accessibilityLabel?: string
  testID?: string
}

/**
 * A context menu's accessory bar opened into a sheet of emoji, as WhatsApp's reactions: placed in a
 * `ContextMenu.Accessory` beside its items, it makes the bar's More a plus that brings the sheet up from the screen's
 * foot to the bar, the bar staying and the menu going. A search field at the top, the grid of the app's emoji in groups
 * under their headings (the recent ones first), the bar of groups at the foot; a pick calls `onSelect` and closes the
 * menu. It draws nothing until the sheet opens.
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
  searchPlaceholder = "Search",
  emptyLabel = "No Emoji Found",
  accessibilityLabel = "Emoji",
  testID,
  panel,
}: ContextMenuAccessoryEmojiPanelProps & { panel: { width: number; height: number; bottom: number; close: () => void } }) {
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

  // The groups' places in the grid, for the bar's jumps and its current group; the bar keeps its groups while the field
  // finds, none of them current, and a press on one lets the search go and jumps to it
  const [places, setPlaces] = useState<{ sections: GridSection[]; top: number }>({ sections: [], top: 0 })
  const onSections = useCallback((sections: GridSection[], top: number) => setPlaces({ sections, top }), [])
  const jumps = useCategoryJumps(viewport, places, query.trim() !== "", () => setQuery(""))

  // The app's latest handler and the menu's close, for a pick that stays the same, so the drawn cells need not draw again
  const latest = useRef({ onSelect, close: panel.close })
  useEffect(() => {
    latest.current = { onSelect, close: panel.close }
  })
  const pick = useCallback((emoji: EmojiPickerEmoji) => {
    latest.current.onSelect(emoji)
    latest.current.close()
  }, [])

  // On the web the focus comes into the sheet as it opens (the bar's More goes): to the field from the keyboard, else
  // to the sheet, which has no ring of its own
  useEffect(() => {
    if (!web) return
    if (lastInputKeyboard()) field.current?.focus()
    else (root.current as unknown as { focus?: (options?: { preventScroll?: boolean }) => void } | null)?.focus?.({ preventScroll: true })
  }, [web])

  const search = (
    <Input
      ref={field}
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
  )
  return (
    <View
      ref={root}
      role="group"
      aria-label={accessibilityLabel}
      {...(web ? ({ tabIndex: -1 } as object) : null)}
      style={[styles.panel, { width: panel.width, height: panel.height }]}
      testID={testID}
    >
      <View style={{ marginTop: m.field.top, marginHorizontal: m.field.inset }}>
        {/* iOS: the glass field of a bar's search, as WhatsApp's */}
        {m.field.height != null ? <BarFieldContext.Provider value={{ height: m.field.height, raised: false }}>{search}</BarFieldContext.Provider> : search}
      </View>
      <SheetViewportContext.Provider value={viewport}>
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={(event: LayoutChangeEvent) => viewport.set({ height: event.nativeEvent.layout.height })}
          keyboardShouldPersistTaps="handled"
          style={[styles.scroll, { marginTop: m.gridTop }]}
          contentContainerStyle={styles.content}
          testID={testID ? `${testID}-scroll` : undefined}
        >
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
      <EmojiCategoryBar sections={jumps.sections} current={jumps.current} onJump={jumps.jump} emojis={emojis} groups={groups} bottom={panel.bottom} testID={testID} />
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { outlineWidth: 0, outlineStyle: "none" as "solid" },
  scroll: { flex: 1 },
  content: { paddingBottom: 8 },
})
