import { cloneElement, isValidElement, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Clock from "../../icons/plex/Clock"
import Globe from "../../icons/plex/Globe"
import Keyboard from "../../icons/plex/Keyboard"
import SearchSm from "../../icons/plex/SearchSm"
import { clearKeyboardPanel, lastKeyboardHeight, setKeyboardPanel, useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { Glass } from "../../internal/Glass"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport, type SheetViewport } from "../BottomSheet/context"
import { Button } from "../Button/Button"
import { EmojiGrid, EmojiHeading, gridMetrics, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import type { IconProps } from "../Icon/createIcon"
import { IconButton } from "../IconButton/IconButton"
import { Input } from "../Input/Input"
import { GboardDelete, IosDelete } from "../SystemKeyboard/glyphs"
import { keyboardPanelLook } from "../SystemKeyboard/SystemKeyboard"
import { Text, textColor } from "../Text/Text"

export { EMOJI_KEYBOARD_GRID } from "../EmojiPicker/grid"

/**
 * The panel's measures. iOS, as a messenger's emoji panel measures on a 430pt phone: a strip of the groups 50 tall, its
 * items 28 square (radius 8) every 36.5 from 12 in, their middles 25 under the panel's top; the search field 7 under
 * the strip and 12 from the sides (the kit's phone field, 44 tall, where the messenger draws 36); the grid 8 under it;
 * while searching the field stands 15 under the top with Cancel after it, and over the keyboard the panel keeps one row
 * of finds 9 under the field and 16 over the keys; the keyboard's and backspace's glass circles of 40 stand 34 from the
 * sides on the safe area. Android keeps Material's sizes.
 */
export const EMOJI_KEYBOARD = {
  ios: {
    strip: { height: 50, item: 28, radius: 8, inset: 12, gap: 8.5, icon: 22, emoji: 22 },
    field: { top: 7, searchTop: 15, inset: 12 },
    gridTop: 8,
    resultsGap: 9,
    compactBottom: 16,
    foot: { inset: 34, gap: 8, button: 40 },
  },
  android: {
    strip: { height: 48, item: 36, radius: 18, inset: 12, gap: 4, icon: 24, emoji: 22 },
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
 * the groups, a search field and a grid of the app's emoji in groups under their headings, the recent ones first, the
 * keyboard's button and a backspace at its foot. It takes the keyboard's height and look (its color and top corners);
 * the strip and the field scroll away with the grid, the current group's heading staying at the top and the foot going
 * on a scroll down. A press on the field starts a search: the strip goes, the field stands at the top with Cancel, and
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

  // The groups' places in the grid, for the strip's jumps, its current item and the heading at the top
  const [places, setPlaces] = useState<{ sections: GridSection[]; top: number }>({ sections: [], top: 0 })
  const onSections = useCallback((sections: GridSection[], top: number) => setPlaces({ sections, top }), [])
  const current = useCurrentSection(viewport, places)
  const metrics = useMemo(() => gridMetrics(width, android, web ? 1 : window.fontScale, "panel"), [width, android, web, window.fontScale])

  // The header: the strip and the field over the grid's top, scrolling away with it; while searching, the field alone
  // The field's row: its top gap and the field (at the panel's top while searching, under the strip before). The
  // field's own height is measured: a change of the row's padding alone does not report a layout on the web
  const [fieldHeight, setFieldHeight] = useState(android ? 48 : 44)
  const fieldRow = (searching ? m.field.searchTop : m.field.top) + fieldHeight
  const headerRoom = searching ? fieldRow + m.resultsGap : m.strip.height + fieldRow + m.gridTop
  const translate = useMemo(
    () => scrollY.interpolate({ inputRange: [0, Math.max(1, headerRoom)], outputRange: [0, -Math.max(1, headerRoom)], extrapolate: "clamp" }),
    [scrollY, headerRoom],
  )

  // The foot: the keyboard's button, the app's bar and the backspace on the safe area, going on a scroll down
  const footShown = !compact && (onKeyboard != null || onBackspace != null || bar != null)
  // Its circles stand on the safe area (on a phone with no home indicator, 8 over the edge)
  const footBottom = Math.max(insets.bottom, 8)
  const footRoom = footBottom + m.foot.button + m.foot.gap
  const footHidden = useFootHidden(viewport, footShown)
  const [footShift] = useState(() => new Animated.Value(0))
  useEffect(() => {
    Animated.timing(footShift, { toValue: footHidden ? footRoom + 8 : 0, duration: 200, useNativeDriver: Platform.OS !== "web" }).start()
  }, [footHidden, footRoom, footShift])

  // The panel's height: the keyboard's, or over the keyboard the field and a row of finds (a docs stage's screen ends
  // over its drawn keyboard with the safe area still under it, as a Composer's)
  const compactFoot = m.compactBottom + (web && drawn > 0 ? insets.bottom : 0)
  const compactHeight = fieldRow + m.resultsGap + metrics.rowHeight + compactFoot
  const panelHeight = compact ? compactHeight : full
  // A Composer over the panel stands as over a keyboard
  const [by] = useState(() => Symbol("EmojiKeyboard"))
  useEffect(() => {
    setKeyboardPanel(by, panelHeight)
  }, [by, panelHeight])
  useEffect(() => () => clearKeyboardPanel(by), [by])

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
  const jump = (index: number) => {
    const section = places.sections[index]
    if (section) viewport.scrollTo(index === 0 ? 0 : places.top + section.top)
  }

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
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.panel, { height: panelHeight, backgroundColor: look.color, borderTopLeftRadius: look.radius, borderTopRightRadius: look.radius }]}
      testID={testID}
    >
      {/* The strip and the field: first in the reading order, over the grid's top */}
      <Animated.View style={[styles.header, { backgroundColor: searching ? look.color : undefined, transform: searching ? undefined : [{ translateY: translate }] }]}>
        {searching ? null : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            style={{ height: m.strip.height }}
            contentContainerStyle={{ paddingHorizontal: m.strip.inset, gap: m.strip.gap, alignItems: "center" }}
            testID={testID ? `${testID}-strip` : undefined}
          >
            {places.sections.map((section, index) => {
              const chosen = index === current
              const recentsItem = section.id === "recents"
              return (
                <Pressable
                  key={section.id}
                  accessibilityRole="tab"
                  accessibilityLabel={section.label}
                  accessibilityState={{ selected: chosen }}
                  aria-selected={chosen}
                  onPress={() => jump(index)}
                  testID={testID ? `${testID}-strip-${section.id}` : undefined}
                  style={[styles.stripItem, { width: m.strip.item, height: m.strip.item, borderRadius: m.strip.radius, backgroundColor: chosen ? chosenFill : "transparent" }]}
                >
                  {stripIcon(recentsItem ? <Clock /> : groupFor(section)?.icon, firstOf(section), chosen)}
                </Pressable>
              )
            })}
          </ScrollView>
        )}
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

      {/* The current group's heading at the top, once its own has scrolled under it, pushed up by the next */}
      {searching || width === 0 ? null : <StickyHeading viewport={viewport} places={places} metrics={metrics} color={look.color} testID={testID ? `${testID}-sticky` : undefined} />}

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

/** The group at the top of the grid's view: the last whose heading has reached the view's top. */
function sectionAt(offset: number, places: { sections: GridSection[]; top: number }) {
  let index = 0
  for (let i = 0; i < places.sections.length; i++) if (places.top + places.sections[i].top <= offset + 1) index = i
  return index
}

function useCurrentSection(viewport: SheetViewport, places: { sections: GridSection[]; top: number }) {
  return useSyncExternalStore(
    viewport.listen,
    () => sectionAt(viewport.offset, places),
    () => 0,
  )
}

/** Whether the foot has gone: 12 into a scroll down, back 12 into a scroll up or at the top. */
function useFootHidden(viewport: SheetViewport, shown: boolean) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!shown) return
    let last = viewport.offset
    let from = last
    let down = false
    return viewport.listen(() => {
      const offset = viewport.offset
      if (offset === last) return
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
  }, [viewport, shown])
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
  panel: { width: "100%", overflow: "hidden" },
  header: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 1 },
  stripItem: { alignItems: "center", justifyContent: "center", borderCurve: "continuous" },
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
