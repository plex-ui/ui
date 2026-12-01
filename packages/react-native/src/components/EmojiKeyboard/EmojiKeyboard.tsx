import { cloneElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Platform, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Globe from "../../icons/plex/Globe"
import Keyboard from "../../icons/plex/Keyboard"
import { clearKeyboardPanel, lastKeyboardHeight, setKeyboardPanel, useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { Glass } from "../../internal/Glass"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport, type SheetViewport } from "../BottomSheet/context"
import { Button } from "../Button/Button"
import { EmojiGrid, EmojiHeading, gridMetrics, sectionAt, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import { EMOJI_SEARCH_CATEGORIES, EmojiStrip, FeelingsField, useStripJumps, type EmojiSearchCategory } from "../EmojiPicker/strip"
import type { IconProps } from "../Icon/createIcon"
import { IconButton } from "../IconButton/IconButton"
import { GboardDelete, IosDelete } from "../SystemKeyboard/glyphs"
import { keyboardPanelLook, keyboardTiming } from "../SystemKeyboard/SystemKeyboard"

export { EMOJI_KEYBOARD_GRID } from "../EmojiPicker/grid"

/**
 * The panel's measures. iOS, as a messenger's emoji panel measures on a 430pt phone: a strip of the groups 50 tall, its
 * items 28 every 36.5 from 12 in, their middles 25 under the panel's top, a chosen one's fill round and Unicode's groups
 * folded into one item (EMOJI_STRIP_SET), as the messenger's; the search field 7 under
 * the strip and 12 from the sides (the kit's phone field, 44 tall, where the messenger draws 36), the messenger's
 * feelings after its hint (EMOJI_FEELINGS); the grid 8 under it;
 * while searching the field stands 15 under the top with Cancel after it, and over the keyboard the panel keeps one row
 * of finds 9 under the field and 16 over the keys; the keyboard's and backspace's glass circles of 40 stand 34 from the
 * sides on the safe area. Android keeps Material's sizes.
 */
export const EMOJI_KEYBOARD = {
  ios: {
    strip: { height: 50, top: null, item: 28, inset: 12, gap: 8.5, icon: 22, emoji: 22 },
    field: { top: 7, searchTop: 15, inset: 12 },
    gridTop: 8,
    resultsGap: 9,
    compactBottom: 16,
    foot: { inset: 34, gap: 8, button: 40 },
  },
  android: {
    strip: { height: 48, top: null, item: 36, inset: 12, gap: 4, icon: 24, emoji: 22 },
    field: { top: 4, searchTop: 12, inset: 16 },
    gridTop: 8,
    resultsGap: 8,
    compactBottom: 12,
    foot: { inset: 16, gap: 8, button: 40 },
  },
} as const

export type EmojiKeyboardProps = {
  /** Every emoji the panel offers, in order: the app's data, each with its symbol, name and group. */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order, headings and strip icons. Unset, the groups stand in the order their first emoji comes. */
  groups?: readonly EmojiPickerGroup[]
  /** The symbols of emoji used lately, shown first under `recentsLabel`, a clock in the strip; none, no such group. */
  recents?: readonly string[]
  /** @default "Frequently Used" */
  recentsLabel?: string
  /** An emoji picked: the app puts it in its field. */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** An X at the end of the recent ones' heading clears them; unset, no X. */
  onClearRecents?: () => void
  /** @default "Clear" */
  clearRecentsLabel?: string
  /** The backspace at the panel's foot: the app takes the last character from its field; unset, no backspace. */
  onBackspace?: () => void
  /** @default "Delete" */
  backspaceLabel?: string
  /** The button at the foot's start that brings the keyboard back (the app focuses its field); unset, no button. */
  onKeyboard?: () => void
  /** @default "Keyboard" */
  keyboardLabel?: string
  /** Content of the app's own between the foot's two buttons (a switch to stickers, say). */
  bar?: ReactNode
  /** The search field's hint and name. @default "Search Emoji" */
  searchPlaceholder?: string
  /**
   * Feelings in the search field after its hint, as the messenger's: a press shows that feeling's emoji alone in the
   * grid and rounds it, the magnifier a back arrow that lets it go; typing hides them. On iOS; Android's field keeps its
   * hint alone. @default EMOJI_SEARCH_CATEGORIES ([] for none)
   */
  searchCategories?: readonly EmojiSearchCategory[]
  /** The back arrow's name, in the magnifier's place while a feeling is chosen. @default "Back" */
  backLabel?: string
  /** The button that ends a search. @default "Cancel" */
  cancelLabel?: string
  /** Shown when a search finds nothing. @default "No Emoji Found" */
  emptyLabel?: string
  /** The panel's height. Unset, the keyboard's own: its last height on a phone, the kit's drawn keyboard's before. */
  height?: number
  testID?: string
}

/**
 * A panel of emoji in the keyboard's place, at the end of a chat screen under its Composer, as a messenger's: a strip of
 * the groups, a search field with the messenger's feelings and a grid of the app's emoji in groups under their
 * headings, the recent ones first, the keyboard's button and a backspace at its foot. It takes the keyboard's height and
 * look (its color and top corners). The strip stays at the top, as the reactions panel's (ContextMenu's), its groups
 * kept while a feeling is chosen; the field scrolls away with the grid, the current group's heading staying under the
 * strip and the foot going on a scroll down. A press on the field starts a search: the strip goes, the field stands at the top with Cancel, and
 * while the keyboard is up the panel keeps one row of finds over it. A Composer over it keeps its sides and gap over a
 * keyboard. The app shows the panel in place of the keyboard and back (its field's blur, `onKeyboard`).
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
  bar,
  searchPlaceholder = "Search Emoji",
  searchCategories = EMOJI_SEARCH_CATEGORIES,
  backLabel = "Back",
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
  // The field's feelings; the chosen one's emoji fill the grid while nothing is typed
  const feelings = android ? [] : searchCategories
  const [feeling, setFeeling] = useState<string | null>(null)
  const chosenFeeling = query ? null : (feelings.find((item) => item.id === feeling) ?? null)
  // Over the keyboard the panel keeps one row of finds: where the keyboard stands under a focused field
  const keyboardUp = useKeyboardHeight(searching) > 0
  const drawn = useKeyboardInset()
  const compact = searching && keyboardUp

  // The grid's own scroll, which it reads to draw only the rows near the screen
  const [viewport] = useState(createSheetViewport)
  const [scrollY] = useState(() => new Animated.Value(0))
  const scrollRef = useCallback(
    (node: unknown) => {
      const view = node as { scrollTo?: (to: { y: number; animated: boolean }) => void } | null
      viewport.scrollWith(view?.scrollTo ? (offset) => view.scrollTo?.({ y: offset, animated: false }) : null)
    },
    [viewport],
  )
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: Platform.OS !== "web",
        listener: (event: { nativeEvent: { contentOffset: { y: number } } }) => viewport.set({ offset: event.nativeEvent.contentOffset.y }),
      }),
    [scrollY, viewport],
  )

  // The groups' places in the grid, for the strip's jumps, its current item and the heading at the top; the strip keeps
  // its groups while a feeling is chosen, none of them current, and a press on one lets the feeling go and jumps to it
  const [places, setPlaces] = useState<{ sections: GridSection[]; top: number }>({ sections: [], top: 0 })
  const onSections = useCallback((sections: GridSection[], top: number) => setPlaces({ sections, top }), [])
  const strip = useStripJumps(viewport, places, query.trim() !== "" || chosenFeeling != null, () => {
    setQuery("")
    setFeeling(null)
  })
  const metrics = useMemo(() => gridMetrics(width, android, web ? 1 : window.fontScale, "panel"), [width, android, web, window.fontScale])

  // The strip stands at the top (it goes while searching); under it the field over the grid's top, scrolling away with
  // it, or while searching standing still at the panel's top. The field's row: its top gap and the field. The field's
  // own height is measured: a change of the row's padding alone does not report a layout on the web
  const [fieldHeight, setFieldHeight] = useState(android ? 48 : 44)
  const fieldRow = (searching ? m.field.searchTop : m.field.top) + fieldHeight
  const headerRoom = fieldRow + (searching ? m.resultsGap : m.gridTop)
  const translate = useMemo(
    () => scrollY.interpolate({ inputRange: [0, Math.max(1, headerRoom)], outputRange: [0, -Math.max(1, headerRoom)], extrapolate: "clamp" }),
    [scrollY, headerRoom],
  )

  // The foot: the keyboard's button, the app's bar and the backspace on the safe area, going on a scroll down
  const footShown = !compact && (onKeyboard != null || onBackspace != null || bar != null)
  // Its circles stand on the safe area (on a phone with no home indicator, 8 over the edge)
  const footBottom = Math.max(insets.bottom, 8)
  const footRoom = footBottom + m.foot.button + m.foot.gap
  // A strip's jump moves the grid as no hand does: the foot stays as it was
  const jumped = useRef(0)
  const footHidden = useFootHidden(viewport, footShown, jumped)
  const [footShift] = useState(() => new Animated.Value(0))
  useEffect(() => {
    Animated.timing(footShift, { toValue: footHidden ? footRoom + 8 : 0, duration: 200, useNativeDriver: Platform.OS !== "web" }).start()
  }, [footHidden, footRoom, footShift])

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
    setFeeling(null)
    setSearching(false)
    field.current?.blur()
    viewport.scrollTo(0)
  }
  return (
    // The panel at its full height in a box that grows as it rises: its top edge comes up with what is under it, and
    // the grid lays out once
    <Animated.View style={[styles.rise, { height: risen }]}>
      <View
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        style={[styles.panel, { height: panelHeight, backgroundColor: look.color, borderTopLeftRadius: look.radius, borderTopRightRadius: look.radius }]}
        testID={testID}
      >
        {/* The strip at the top, the field under it: first in the reading order */}
        {searching ? null : (
          <EmojiStrip
            sections={strip.sections}
            current={strip.current}
            onJump={(index) => {
              jumped.current = Date.now()
              strip.jump(index)
            }}
            emojis={emojis}
            groups={groups}
            layout={m.strip}
            testID={testID}
          />
        )}
        <View style={styles.body}>
          <Animated.View style={[styles.header, { backgroundColor: searching ? look.color : undefined, transform: searching ? undefined : [{ translateY: translate }] }]}>
            <View style={[styles.fieldRow, { paddingTop: searching ? m.field.searchTop : m.field.top, paddingHorizontal: m.field.inset }]}>
              <View onLayout={(event: LayoutChangeEvent) => setFieldHeight(event.nativeEvent.layout.height)} style={styles.field}>
                <FeelingsField
                  inputRef={field}
                  value={query}
                  onChangeText={setQuery}
                  placeholder={searchPlaceholder}
                  feelings={feelings}
                  feeling={feeling}
                  onFeeling={setFeeling}
                  backLabel={backLabel}
                  onFocus={begin}
                  onKeyPress={(key) => {
                    if (key === "Escape") end()
                  }}
                  testID={testID}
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
          </Animated.View>

          <SheetViewportContext.Provider value={viewport}>
            <Animated.ScrollView
              ref={scrollRef}
              onScroll={onScroll}
              scrollEventThrottle={16}
              onLayout={(event: LayoutChangeEvent) => viewport.set({ height: event.nativeEvent.layout.height })}
              keyboardShouldPersistTaps="handled"
              // Over the keyboard the view ends under its one row of finds, the rest a scroll away
              style={compact ? { marginBottom: compactFoot } : undefined}
              contentContainerStyle={{ paddingTop: headerRoom, paddingBottom: compact ? 0 : footShown ? footRoom + 8 : insets.bottom + 8 }}
              testID={testID ? `${testID}-scroll` : undefined}
            >
              <EmojiGrid
                variant="panel"
                emojis={emojis}
                groups={groups}
                recents={recents}
                recentsLabel={recentsLabel}
                query={query}
                only={chosenFeeling?.emojis}
                emptyLabel={emptyLabel}
                // Over the keyboard one row shows: the message stands in it
                emptyHeight={compact ? metrics.rowHeight : undefined}
                onPick={pick}
                onClearRecents={onClearRecents}
                clearRecentsLabel={clearRecentsLabel}
                onSections={onSections}
                testID={testID}
              />
            </Animated.ScrollView>
          </SheetViewportContext.Provider>

          {/* The current group's heading under the strip, once its own has scrolled under it, pushed up by the next */}
          {searching || width === 0 || chosenFeeling != null ? null : (
            <StickyHeading viewport={viewport} places={places} metrics={metrics} color={look.color} testID={testID ? `${testID}-sticky` : undefined} />
          )}
        </View>

        {footShown ? (
          <Animated.View pointerEvents="box-none" style={[styles.foot, { paddingBottom: footBottom, paddingHorizontal: m.foot.inset, transform: [{ translateY: footShift }] }]}>
            <View style={styles.footEnd}>
              {onKeyboard ? <FootButton icon={android ? <Keyboard /> : <Globe />} label={keyboardLabel} onPress={onKeyboard} testID={testID ? `${testID}-keyboard` : undefined} /> : null}
            </View>
            <View pointerEvents="box-none" style={styles.footBar}>
              {bar}
            </View>
            <View style={[styles.footEnd, styles.footEndTrailing]}>
              {onBackspace ? (
                <FootButton icon={android ? <GboardDelete /> : <IosDelete />} label={backspaceLabel} onPress={onBackspace} testID={testID ? `${testID}-backspace` : undefined} />
              ) : null}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  )
}

/**
 * A button of the foot: on iOS a glass circle of 40 with its symbol at 20, as the Composer's "+" (the messenger's
 * keyboard and backspace circles); on Android an icon button of 40dp.
 */
function FootButton({ icon, label, onPress, testID }: { icon: ReactElement<IconProps>; label: string; onPress: () => void; testID?: string }) {
  const theme = useTheme()
  if (theme.isAndroid) return <IconButton size="lg" icon={icon} accessibilityLabel={label} onPress={onPress} testID={testID} />
  return (
    <Glass radius={EMOJI_KEYBOARD.ios.foot.button / 2} interactive style={styles.footCircle}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.footFill} testID={testID}>
        {cloneElement(icon, { size: 20, color: theme.colors.text })}
      </Pressable>
    </Glass>
  )
}

/**
 * Whether the foot has gone: 12 into a scroll down, back 12 into a scroll up or at the top. A move within 0.4s of a
 * strip's jump (`jumped`, its time) is the jump's: it starts the distance again.
 */
function useFootHidden(viewport: SheetViewport, shown: boolean, jumped: { current: number }) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!shown) return
    let last = viewport.offset
    let from = last
    let down = false
    return viewport.listen(() => {
      const offset = viewport.offset
      if (offset === last) return
      if (Date.now() - jumped.current < 400) {
        last = offset
        from = offset
        return
      }
      // A turn starts the distance again
      if (offset > last !== down) {
        down = offset > last
        from = last
      }
      if (offset <= 0) setHidden(false)
      else if (down && offset - from > 12) setHidden(true)
      else if (!down && from - offset > 12) setHidden(false)
      last = offset
    })
  }, [viewport, shown, jumped])
  return shown && hidden
}

/** The heading of the group at the top, over the grid, in the panel's color. */
function StickyHeading({
  viewport,
  places,
  metrics,
  color,
  testID,
}: {
  viewport: SheetViewport
  places: { sections: GridSection[]; top: number }
  metrics: ReturnType<typeof gridMetrics>
  color: string
  testID?: string
}) {
  const offset = useSyncExternalStore(viewport.listen, () => viewport.offset, () => 0)
  const index = sectionAt(offset, places)
  const section = places.sections[index]
  if (!section || places.top + section.top > offset + 1) return null
  const next = places.sections[index + 1]
  const push = next ? Math.min(0, places.top + next.top - offset - metrics.heading.height) : 0
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...(Platform.OS === "web" ? ({ "aria-hidden": true } as object) : null)}
      style={[styles.sticky, { backgroundColor: color, transform: [{ translateY: push }] }]}
      testID={testID}
    >
      <EmojiHeading label={section.label} metrics={metrics} />
    </View>
  )
}

const styles = StyleSheet.create({
  rise: { width: "100%", overflow: "hidden" },
  panel: { width: "100%", overflow: "hidden" },
  body: { flex: 1, overflow: "hidden" },
  header: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 1 },
  fieldRow: { flexDirection: "row", alignItems: "center" },
  field: { flex: 1 },
  cancel: { alignSelf: "stretch", justifyContent: "center" },
  sticky: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 1 },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", zIndex: 1 },
  footEnd: { width: EMOJI_KEYBOARD.ios.foot.button, alignItems: "flex-start" },
  footCircle: { width: EMOJI_KEYBOARD.ios.foot.button, height: EMOJI_KEYBOARD.ios.foot.button, borderRadius: EMOJI_KEYBOARD.ios.foot.button / 2 },
  footFill: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: EMOJI_KEYBOARD.ios.foot.button / 2 },
  footEndTrailing: { alignItems: "flex-end" },
  footBar: { flex: 1, alignItems: "center" },
})
