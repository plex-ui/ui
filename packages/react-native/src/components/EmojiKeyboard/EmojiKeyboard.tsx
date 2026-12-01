import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from "react"
import { Animated, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import SearchSm from "../../icons/plex/SearchSm"
import { clearKeyboardPanel, lastKeyboardHeight, setKeyboardPanel, useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport } from "../BottomSheet/context"
import { Button } from "../Button/Button"
import { EmojiGrid, gridMetrics, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import { EMOJI_CATEGORY_BAR, EmojiCategoryBar, useCategoryJumps } from "../EmojiPicker/strip"
import { Input } from "../Input/Input"
import { GboardDelete, IosDelete } from "../SystemKeyboard/glyphs"
import { keyboardPanelLook, keyboardTiming } from "../SystemKeyboard/SystemKeyboard"
import { Text } from "../Text/Text"

export { EMOJI_KEYBOARD_GRID } from "../EmojiPicker/grid"

/**
 * The panel's measures. iOS: the search field 12 under the panel's top and 12 from the sides (the kit's phone field,
 * 44 tall), the grid 8 under it (EMOJI_KEYBOARD_GRID); while searching the field stands 15 under the top with Cancel
 * after it, and over the keyboard the panel keeps one row of finds 9 under the field and 16 over the keys. At its foot,
 * over the safe area, the bar of groups (EMOJI_CATEGORY_BAR, WhatsApp's) between the letters' key and the backspace, as
 * iOS's and Gboard's emoji keyboards have them: each key 44 wide, "ABC" 15/20 medium, the backspace's glyph 22 (24dp
 * on Android). Android keeps Material's sizes.
 */
export const EMOJI_KEYBOARD = {
  ios: {
    field: { top: 12, searchTop: 15, inset: 12 },
    gridTop: 8,
    resultsGap: 9,
    compactBottom: 16,
    key: { width: 44, glyph: 22 },
  },
  android: {
    field: { top: 8, searchTop: 12, inset: 16 },
    gridTop: 8,
    resultsGap: 8,
    compactBottom: 12,
    key: { width: 48, glyph: 24 },
  },
} as const

export type EmojiKeyboardProps = {
  /** Every emoji the panel offers, in order: the app's data, each with its symbol, name and group. */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order, headings and icons. Unset, the groups stand in the order their first emoji comes. */
  groups?: readonly EmojiPickerGroup[]
  /** The symbols of emoji used lately, shown first under `recentsLabel`, a clock in the bar of groups; none, no such group. */
  recents?: readonly string[]
  /** @default "Frequently Used" */
  recentsLabel?: string
  /** An emoji picked: the app puts it in its field. */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** An X at the end of the recent ones' heading clears them; unset, no X. */
  onClearRecents?: () => void
  /** @default "Clear" */
  clearRecentsLabel?: string
  /** The backspace at the foot's end: the app takes the last character from its field; unset, no backspace. */
  onBackspace?: () => void
  /** @default "Delete" */
  backspaceLabel?: string
  /** The letters' key at the foot's start, "ABC", that brings the keyboard back (the app focuses its field); unset, none. */
  onKeyboard?: () => void
  /** The letters' key's name. @default "Keyboard" */
  keyboardLabel?: string
  /** The search field's hint and name. @default "Search Emoji" */
  searchPlaceholder?: string
  /** The button that ends a search. @default "Cancel" */
  cancelLabel?: string
  /** Shown when a search finds nothing. @default "No Emoji Found" */
  emptyLabel?: string
  /** The panel's height. Unset, the keyboard's own: its last height on a phone, the kit's drawn keyboard's before. */
  height?: number
  testID?: string
}

/**
 * A panel of emoji in the keyboard's place, at the end of a chat screen under its Composer: a search field over a grid
 * of the app's emoji in groups under their headings, the recent ones first, and at its foot the bar of groups between
 * the letters' key and the backspace, as iOS's and Gboard's emoji keyboards. It takes the keyboard's height and look
 * (its color and top corners). A press on the field starts a search: Cancel after the field ends it, and while the
 * keyboard is up the panel keeps one row of finds over it. A Composer over it keeps its sides and gap over a keyboard.
 * The app shows the panel in place of the keyboard and back (its field's blur, `onKeyboard`).
 */
export function EmojiKeyboard({
  emojis,
  groups,
  recents,
  recentsLabel = "Frequently Used",
  onSelect,
  onClearRecents,
  clearRecentsLabel = "Clear",
  onBackspace,
  backspaceLabel = "Delete",
  onKeyboard,
  keyboardLabel = "Keyboard",
  searchPlaceholder = "Search Emoji",
  cancelLabel = "Cancel",
  emptyLabel = "No Emoji Found",
  height,
  testID,
}: EmojiKeyboardProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = android ? EMOJI_KEYBOARD.android : EMOJI_KEYBOARD.ios
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const web = Platform.OS === "web"
  const [width, setWidth] = useState(0)
  const look = keyboardPanelLook(android ? "android" : "ios", theme.scheme === "dark" ? "dark" : "light", width || window.width)
  // The keyboard's own height where it has come up (Android's over its navigation bar, which the panel covers too)
  const [last] = useState(lastKeyboardHeight)
  const full = height ?? (last > 0 ? last + (android ? insets.bottom : 0) : look.height)

  // A search: started by the field's focus, ended by Cancel
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState("")
  const field = useRef<ComponentRef<typeof TextInput>>(null)
  // Over the keyboard the panel keeps one row of finds: where the keyboard stands under a focused field
  const keyboardUp = useKeyboardHeight(searching) > 0
  const drawn = useKeyboardInset()
  const compact = searching && keyboardUp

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

  // The groups' places in the grid, for the bar's jumps and its current group; the bar keeps its groups while a search
  // finds, none of them current, and a press on one ends the search and jumps to it
  const [places, setPlaces] = useState<{ sections: GridSection[]; top: number }>({ sections: [], top: 0 })
  const onSections = useCallback((sections: GridSection[], top: number) => setPlaces({ sections, top }), [])
  const metrics = useMemo(() => gridMetrics(width, android, web ? 1 : window.fontScale, "panel"), [width, android, web, window.fontScale])

  // The field's row: its top gap and the field, whose own height is measured (a change of the row's padding alone does
  // not report a layout on the web)
  const [fieldHeight, setFieldHeight] = useState(android ? 48 : 44)
  const fieldRow = (searching ? m.field.searchTop : m.field.top) + fieldHeight

  // The panel's height: the keyboard's, or over the keyboard the field and a row of finds (a docs stage's screen ends
  // over its drawn keyboard with the safe area still under it, as a Composer's)
  const compactFoot = m.compactBottom + (web && drawn > 0 ? insets.bottom : 0)
  const compactHeight = fieldRow + m.resultsGap + metrics.rowHeight + compactFoot
  // Its own field's keys stand under it from the search's start until they are down again after it: it stands over
  // them then, not in their place. The drawn keys move: the panel gives up as much of its height as they take, so what
  // stands over the two moves on its own as they do
  const [overKeys, setOverKeys] = useState(false)
  if (searching && !overKeys) setOverKeys(true)
  if (!searching && overKeys && drawn === 0) setOverKeys(false)
  const over = searching || overKeys
  const panelHeight = web && over ? Math.min(full, Math.max(compactHeight, full - drawn)) : compact ? compactHeight : full
  // A Composer over the panel stands as over a keyboard
  const [by] = useState(() => Symbol("EmojiKeyboard"))
  // In the keys' place it stands at once; where none were up it rises as they would, and what stands over it with it
  const keysUp = useKeyboardHeight(true) > 0
  const [rise] = useState(() => new Animated.Value(keysUp ? 1 : 0))
  const risenShare = useRef(keysUp ? 1 : 0)
  useEffect(() => {
    const animation = Animated.timing(rise, { toValue: 1, ...keyboardTiming(android, theme.reducedMotion), useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [rise, android, theme.reducedMotion])
  const risen = useMemo(() => rise.interpolate({ inputRange: [0, 1], outputRange: [0, panelHeight] }), [rise, panelHeight])
  // Before the first paint: the keys it stands in for go in the same frame, and what stands over it never jumps. While
  // it searches with its own field the keys come under it: it stands over them, not in their place
  useLayoutEffect(() => {
    const publish = (share: number) => setKeyboardPanel(by, panelHeight, { shown: panelHeight * share, inPlace: !over })
    publish(risenShare.current)
    const listener = rise.addListener(({ value }) => {
      risenShare.current = value
      publish(value)
    })
    return () => rise.removeListener(listener)
  }, [by, panelHeight, over, rise])
  useLayoutEffect(() => () => clearKeyboardPanel(by), [by])

  // The app's latest handler, for a pick handler that stays the same, so the drawn cells need not draw again
  const latest = useRef(onSelect)
  useEffect(() => {
    latest.current = onSelect
  })
  const pick = useCallback((emoji: EmojiPickerEmoji) => latest.current(emoji), [])

  const begin = () => {
    if (searching) return
    setSearching(true)
    viewport.scrollTo(0)
  }
  const end = () => {
    setQuery("")
    setSearching(false)
    field.current?.blur()
    viewport.scrollTo(0)
  }
  const jumps = useCategoryJumps(viewport, places, query.trim() !== "", end)
  const ink = android ? theme.material.onSurface : theme.colors.text
  return (
    // The panel at its full height in a box that grows as it rises: its top edge comes up with what is under it, and
    // the grid lays out once
    <Animated.View style={[styles.rise, { height: risen }]}>
      <View
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        style={[styles.panel, { height: panelHeight, backgroundColor: look.color, borderTopLeftRadius: look.radius, borderTopRightRadius: look.radius }]}
        testID={testID}
      >
        <View style={[styles.fieldRow, { paddingTop: searching ? m.field.searchTop : m.field.top, paddingHorizontal: m.field.inset }]}>
          <View onLayout={(event: LayoutChangeEvent) => setFieldHeight(event.nativeEvent.layout.height)} style={styles.field}>
            <Input
              ref={field}
              variant="soft"
              pill
              value={query}
              onChangeText={setQuery}
              onFocus={begin}
              onKeyPress={(event) => {
                if (event.nativeEvent.key === "Escape") end()
              }}
              onSubmitEditing={() => field.current?.blur()}
              placeholder={searchPlaceholder}
              accessibilityLabel={searchPlaceholder}
              startAdornment={<SearchSm />}
              returnKeyType="search"
              autoCorrect={false}
              testID={testID ? `${testID}-field` : undefined}
            />
          </View>
          {searching ? (
            <View style={styles.cancel}>
              <Button variant="ghost" color={android ? "primary" : "accent"} size="sm" onPress={end} testID={testID ? `${testID}-cancel` : undefined}>
                {cancelLabel}
              </Button>
            </View>
          ) : null}
        </View>

        <SheetViewportContext.Provider value={viewport}>
          <ScrollView
            ref={scrollRef}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onLayout={(event: LayoutChangeEvent) => viewport.set({ height: event.nativeEvent.layout.height })}
            keyboardShouldPersistTaps="handled"
            // Over the keyboard the view ends under its one row of finds, the rest a scroll away
            style={[styles.scroll, { marginTop: searching ? m.resultsGap : m.gridTop, marginBottom: compact ? compactFoot : 0 }]}
            contentContainerStyle={styles.content}
            testID={testID ? `${testID}-scroll` : undefined}
          >
            <EmojiGrid
              variant="panel"
              emojis={emojis}
              groups={groups}
              recents={recents}
              recentsLabel={recentsLabel}
              query={query}
              emptyLabel={emptyLabel}
              // Over the keyboard one row shows: the message stands in it
              emptyHeight={compact ? metrics.rowHeight : undefined}
              onPick={pick}
              onClearRecents={onClearRecents}
              clearRecentsLabel={clearRecentsLabel}
              onSections={onSections}
              testID={testID}
            />
          </ScrollView>
        </SheetViewportContext.Provider>

        {compact ? null : (
          <EmojiCategoryBar
            sections={jumps.sections}
            current={jumps.current}
            onJump={jumps.jump}
            emojis={emojis}
            groups={groups}
            bottom={insets.bottom}
            start={
              onKeyboard ? (
                <Pressable accessibilityRole="button" accessibilityLabel={keyboardLabel} onPress={onKeyboard} style={[styles.key, { width: m.key.width, height: (android ? EMOJI_CATEGORY_BAR.android : EMOJI_CATEGORY_BAR.ios).height }]} testID={testID ? `${testID}-keyboard` : undefined}>
                  <Text accessible={false} weight="medium" allowFontScaling={false} style={[styles.keyText, { color: ink }]}>
                    ABC
                  </Text>
                </Pressable>
              ) : null
            }
            end={
              onBackspace ? (
                <Pressable accessibilityRole="button" accessibilityLabel={backspaceLabel} onPress={onBackspace} style={[styles.key, { width: m.key.width, height: (android ? EMOJI_CATEGORY_BAR.android : EMOJI_CATEGORY_BAR.ios).height }]} testID={testID ? `${testID}-backspace` : undefined}>
                  {android ? <GboardDelete size={m.key.glyph} color={ink} /> : <IosDelete size={m.key.glyph} color={ink} />}
                </Pressable>
              ) : null
            }
            testID={testID}
          />
        )}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  rise: { width: "100%", overflow: "hidden" },
  panel: { width: "100%", overflow: "hidden" },
  fieldRow: { flexDirection: "row", alignItems: "center" },
  field: { flex: 1 },
  cancel: { alignSelf: "stretch", justifyContent: "center" },
  scroll: { flex: 1 },
  content: { paddingBottom: 8 },
  key: { alignItems: "center", justifyContent: "center" },
  keyText: { fontSize: 15, lineHeight: 20 },
})
