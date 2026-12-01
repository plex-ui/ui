import { useCallback, useContext, useEffect, useRef, useState, type ComponentRef } from "react"
import { Platform, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import { lastInputKeyboard } from "../../internal/a11y"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport } from "../BottomSheet/context"
import { EmojiGrid, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import { EMOJI_FEELINGS, EMOJI_SEARCH_CATEGORIES, EMOJI_STRIP_SET, EmojiStrip, FeelingsField, useStripJumps, type EmojiSearchCategory } from "../EmojiPicker/strip"
import { AccessoryPanelContext } from "../Menu/Menu"

export { EMOJI_SEARCH_CATEGORIES, type EmojiSearchCategory } from "../EmojiPicker/strip"

/**
 * The panel's measures. iOS, as a messenger's reactions panel lays it out in its open-source code: a strip of the
 * groups over a hairline 42 down, its items 28 round 8 down, every 36 from 11 in, an icon of 22 in each; the search
 * field 9 under the hairline and 12 from the sides, 36 tall and round; the grid's first items 14 under the field
 * (EMOJI_ACCESSORY_GRID: items 36 every 44 from 6 in, every 45 down, the first group with no heading over it), 9 under
 * the last. In the field, after its hint, the search's feelings: 24 each, 11 apart and 11 after the hint, 8 from the
 * field's end while they fit (else they scroll with the hint), the chosen one in a circle of 28. Unicode's groups are
 * one item of the strip (`set`), as the messenger folds its emoji: the first group's icon while the recent ones are
 * in view; while the grid is in the groups, a capsule of 134 on the chosen item's fill, the groups' icons in it every
 * 30 from 2 in (items of 26, the icons at 22/26 of the strip's), the current one darker, the row scrolling to keep it
 * two items from the ends; the capsule opens and closes over 0.4s. Android keeps the emoji keyboard's strip and
 * Material's sizes.
 */
export const ACCESSORY_EMOJI_PANEL = {
  ios: {
    strip: { height: 42, top: 8, item: 28, inset: 11, gap: 8, icon: 22, emoji: 22, set: EMOJI_STRIP_SET },
    field: { top: 9, inset: 12, height: 36 },
    feelings: EMOJI_FEELINGS,
    gridTop: 14 - 4.5,
    bottom: 9,
  },
  android: { strip: { height: 48, top: 6, item: 36, inset: 12, gap: 4, icon: 24, emoji: 22 }, field: { top: 8, inset: 12, height: null }, gridTop: 8, bottom: 8 },
} as const

export type ContextMenuAccessoryEmojiPanelProps = {
  /** Every emoji the panel offers, in order: the app's data, each with its symbol, name and group. */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order, headings and strip icons. Unset, the groups stand in the order their first emoji comes. */
  groups?: readonly EmojiPickerGroup[]
  /**
   * The symbols first in the grid, with no heading over them and a clock in the strip: as the messenger's, the bar's own
   * reactions and then those used lately, so the bar's stand in the first row where they stood in the bar.
   */
  recents?: readonly string[]
  /** The recent ones' name in the strip. @default "Frequently Used" */
  recentsLabel?: string
  /** An emoji picked: the app reacts with it. The menu closes. */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** The search field's hint and name. @default "Search" */
  searchPlaceholder?: string
  /**
   * Feelings in the search field after its hint, as the messenger's: a press shows that feeling's emoji alone in the
   * grid and rounds it, a second press all of them again; typing hides them. On iOS; Android's field keeps its hint
   * alone. @default EMOJI_SEARCH_CATEGORIES ([] for none)
   */
  searchCategories?: readonly EmojiSearchCategory[]
  /** Shown when a search finds nothing. @default "No Emoji Found" */
  emptyLabel?: string
  /** The panel's name for assistive technologies. @default "Emoji" */
  accessibilityLabel?: string
  testID?: string
}

/**
 * A context menu's accessory bar opened into a panel of emoji, as a messenger's reactions: placed in a
 * `ContextMenu.Accessory` beside its items, it makes the bar's More a chevron that opens the bar into the panel (the
 * menu goes as it opens). A strip of the groups over a hairline (on iOS the recent ones' clock, then Unicode's groups
 * folded into one item that opens while the grid is in them, as the messenger's), a search field and the grid, the
 * recent ones first with no heading over them; a pick calls `onSelect` and closes the menu. It draws nothing until
 * the bar opens.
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
  searchCategories = EMOJI_SEARCH_CATEGORIES,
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

  // The search's feelings after the field's hint; the chosen one's emoji fill the grid while nothing is typed
  const feelings = android ? [] : searchCategories
  const [feeling, setFeeling] = useState<string | null>(null)
  const chosenFeeling = query ? null : (feelings.find((item) => item.id === feeling) ?? null)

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

  // The groups' places in the grid, for the strip's jumps and its current item; the strip keeps its groups while the
  // field finds, none of them current, and a press on one lets the search go and jumps to it
  const [places, setPlaces] = useState<{ sections: GridSection[]; top: number }>({ sections: [], top: 0 })
  const onSections = useCallback((sections: GridSection[], top: number) => setPlaces({ sections, top }), [])
  const strip = useStripJumps(viewport, places, query.trim() !== "" || chosenFeeling != null, () => {
    setQuery("")
    setFeeling(null)
  })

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
      <EmojiStrip sections={strip.sections} current={strip.current} onJump={strip.jump} emojis={emojis} groups={groups} layout={m.strip} testID={testID} />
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
          <FeelingsField
            inputRef={field}
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            feelings={feelings}
            feeling={feeling}
            onFeeling={setFeeling}
            size="sm"
            height={android ? null : m.field.height}
            style={{ marginTop: m.field.top, marginHorizontal: m.field.inset, marginBottom: m.gridTop }}
            testID={testID}
          />
          <EmojiGrid
            variant="accessory"
            emojis={emojis}
            groups={groups}
            recents={recents}
            recentsLabel={recentsLabel}
            query={query}
            only={chosenFeeling?.emojis}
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
  hairline: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, zIndex: 1 },
  scroll: { flex: 1 },
})
