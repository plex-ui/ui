import { cloneElement, isValidElement, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Easing, Platform, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import Clock from "../../icons/plex/Clock"
import ConfettiParty from "../../icons/plex/ConfettiParty"
import HandWaving from "../../icons/plex/HandWaving"
import Heart from "../../icons/plex/Heart"
import SearchSm from "../../icons/plex/SearchSm"
import SimpleSad from "../../icons/plex/SimpleSad"
import SimpleSmile from "../../icons/plex/SimpleSmile"
import ThumbDown from "../../icons/plex/ThumbDown"
import ThumbUp from "../../icons/plex/ThumbUp"
import { lastInputKeyboard } from "../../internal/a11y"
import { isRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { useTransitionValue } from "../../internal/transition"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, createSheetViewport } from "../BottomSheet/context"
import { EmojiGrid, unicodeGroupIcon, useCurrentSection, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "../EmojiPicker/grid"
import type { IconProps } from "../Icon/createIcon"
import { FieldHeightContext, Input } from "../Input/Input"
import { AccessoryPanelContext } from "../Menu/Menu"
import { Text, textColor } from "../Text/Text"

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
    strip: { height: 42, top: 8, item: 28, inset: 11, gap: 8, icon: 22, emoji: 22, set: { width: 134, cell: 26, gap: 4, inset: 2, icon: 19, duration: 400 } },
    field: { top: 9, inset: 12, height: 36 },
    feelings: { item: 24, gap: 11, after: 11, end: 8, chosen: 28 },
    gridTop: 14 - 4.5,
    bottom: 9,
  },
  android: { strip: { height: 48, top: 6, item: 36, inset: 12, gap: 4, icon: 24, emoji: 22 }, field: { top: 8, inset: 12, height: null }, gridTop: 8, bottom: 8 },
} as const

/** A feeling in the panel's search field: its name, its icon and the emoji it shows. */
export type EmojiSearchCategory = { id: string; label: string; icon: ReactElement; emojis: readonly string[] }

/**
 * The feelings a messenger's emoji search offers after its hint, as its open-source iOS code shows the server's groups
 * (love, approval, disapproval, cheers, laughter, sadness, greeting), each with the kit's icon and the emoji it finds.
 */
export const EMOJI_SEARCH_CATEGORIES: readonly EmojiSearchCategory[] = [
  { id: "love", label: "Love", icon: <Heart />, emojis: ["\u2764\uFE0F", "\u{1F60D}", "\u{1F970}", "\u{1F618}", "\u{1F495}", "\u{1F496}", "\u{1F498}", "\u{1F49D}", "\u{1F497}", "\u{1F493}", "\u{1F49E}", "\u{1F63B}", "\u{1F48B}", "\u{1F61A}", "\u{1F619}", "\u2764\uFE0F\u200D\u{1F525}", "\u{1F48C}", "\u{1F339}", "\u{1F491}", "\u{1F48F}"] },
  { id: "approval", label: "Approval", icon: <ThumbUp />, emojis: ["\u{1F44D}", "\u{1F44C}", "\u{1F44F}", "\u{1F64C}", "\u{1F4AF}", "\u2705", "\u{1F91D}", "\u{1F60E}", "\u{1F197}", "\u2714\uFE0F", "\u{1F4AA}", "\u{1F525}", "\u2B50", "\u{1F3C6}", "\u{1F947}", "\u{1F919}"] },
  { id: "disapproval", label: "Disapproval", icon: <ThumbDown />, emojis: ["\u{1F44E}", "\u{1F645}", "\u274C", "\u{1F6AB}", "\u{1F612}", "\u{1F644}", "\u{1F624}", "\u{1F926}", "\u{1F928}", "\u{1F611}", "\u26D4", "\u{1F595}"] },
  { id: "cheers", label: "Cheers", icon: <ConfettiParty />, emojis: ["\u{1F389}", "\u{1F973}", "\u{1F37E}", "\u{1F942}", "\u{1F38A}", "\u{1F37B}", "\u{1F388}", "\u{1F386}", "\u{1F387}", "\u2728", "\u{1F381}", "\u{1F370}", "\u{1F382}"] },
  { id: "laughter", label: "Laughter", icon: <SimpleSmile />, emojis: ["\u{1F602}", "\u{1F923}", "\u{1F606}", "\u{1F601}", "\u{1F604}", "\u{1F603}", "\u{1F600}", "\u{1F605}", "\u{1F639}", "\u{1F638}", "\u{1F643}", "\u{1F61C}", "\u{1F61D}", "\u{1F92A}"] },
  { id: "sadness", label: "Sadness", icon: <SimpleSad />, emojis: ["\u{1F622}", "\u{1F62D}", "\u{1F61E}", "\u{1F614}", "\u{1F61F}", "\u{1F97A}", "\u{1F63F}", "\u{1F494}", "\u{1F979}", "\u{1F625}", "\u{1F613}", "\u{1F629}", "\u{1F62B}", "\u2639\uFE0F", "\u{1F641}"] },
  { id: "greeting", label: "Greeting", icon: <HandWaving />, emojis: ["\u{1F44B}", "\u{1F917}", "\u{1F64B}", "\u{1F590}\uFE0F", "\u270B", "\u{1F919}", "\u{1F60A}", "\u{1F642}"] },
]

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

  // The search's feelings after the field's hint, which they draw themselves (its place read from the field's text),
  // so the hint goes with them as they scroll; the chosen one's emoji fill the grid while nothing is typed
  const feelings = android ? [] : searchCategories
  const [feeling, setFeeling] = useState<string | null>(null)
  const chosenFeeling = query ? null : (feelings.find((item) => item.id === feeling) ?? null)
  const fieldBox = useRef<ComponentRef<typeof View>>(null)
  const [textStart, setTextStart] = useState<number | null>(null)
  const placeHint = useCallback(() => {
    const input = field.current as unknown as { measureLayout?: (to: unknown, done: (x: number) => void, fail: () => void) => void } | null
    if (fieldBox.current && input?.measureLayout) input.measureLayout(fieldBox.current, (x) => setTextStart(x), () => undefined)
  }, [])
  const hinting = feelings.length > 0 && query === ""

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
  const drawIcon = (icon: ReactNode, fallback: string | undefined, size: number, color: string) => {
    if (isValidElement(icon)) return cloneElement(icon as ReactElement<IconProps>, { size, color })
    if (icon != null) return icon
    return (
      <Text accessible={false} allowFontScaling={false} style={{ fontSize: size * (m.strip.emoji / m.strip.icon), lineHeight: m.strip.item }}>
        {fallback}
      </Text>
    )
  }
  const stripIcon = (icon: ReactNode, fallback: string | undefined, chosen: boolean) =>
    drawIcon(icon, fallback, m.strip.icon, android && chosen ? theme.material.onSecondaryContainer : ink)
  const f = ACCESSORY_EMOJI_PANEL.ios.feelings
  const feelingInk = theme.color("--mobile-label-secondary")
  const focusField = () => field.current?.focus()
  const groupFor = (section: GridSection) => groups?.find((group) => `group:${group.id}` === section.id)
  const firstOf = (section: GridSection) => emojis.find((emoji) => `group:${emoji.group}` === section.id)?.symbol
  const iconOf = (section: GridSection) => (section.id === "recents" ? <Clock /> : (groupFor(section)?.icon ?? unicodeGroupIcon(section)))

  // iOS folds Unicode's groups into one item after the recent ones' clock, as the messenger's strip
  const sections = places.sections
  const groupsFrom = !android && sections[0]?.id === "recents" ? 1 : 0
  const tab = (section: GridSection, index: number) => {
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
        {stripIcon(iconOf(section), firstOf(section), chosen)}
      </Pressable>
    )
  }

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
        contentContainerStyle={{ paddingHorizontal: m.strip.inset, paddingTop: m.strip.top, gap: m.strip.gap, alignItems: "flex-start" }}
        testID={testID ? `${testID}-strip` : undefined}
      >
        {android ? (
          sections.map(tab)
        ) : (
          <>
            {sections.slice(0, groupsFrom).map(tab)}
            {sections.length > groupsFrom ? (
              <GroupSet
                sections={sections.slice(groupsFrom)}
                current={current >= groupsFrom ? current - groupsFrom : null}
                fill={chosenFill}
                draw={(section, size, on) => drawIcon(iconOf(section), firstOf(section), size, on ? textColor(theme, "primary") : ink)}
                onJump={(index) => jump(index + groupsFrom)}
                reducedMotion={theme.reducedMotion}
                testID={testID}
              />
            ) : null}
          </>
        )}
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
          <View ref={fieldBox} onLayout={placeHint} style={{ marginTop: m.field.top, marginHorizontal: m.field.inset, marginBottom: m.gridTop }}>
            <FieldHeightContext.Provider value={android ? null : m.field.height}>
            <Input
              ref={field}
              size="sm"
              variant="soft"
              pill
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => field.current?.blur()}
              placeholder={hinting && textStart != null ? undefined : searchPlaceholder}
              accessibilityLabel={searchPlaceholder}
              startAdornment={<SearchSm />}
              returnKeyType="search"
              autoCorrect={false}
              testID={testID ? `${testID}-field` : undefined}
            />
            </FieldHeightContext.Provider>
            {hinting ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={[styles.feelings, { left: textStart ?? 0, opacity: textStart == null ? 0 : 1 }]}
                contentContainerStyle={[styles.feelingsRow, { paddingEnd: f.end }]}
                testID={testID ? `${testID}-feelings` : undefined}
              >
                {/* The hint, a press on it or after it into the field, as the field's own would take it */}
                <Pressable accessible={false} aria-hidden onPress={focusField} style={styles.feelingsHint}>
                  <Text variant="body" numberOfLines={1} style={{ color: theme.colors.labelTertiary }}>
                    {searchPlaceholder}
                  </Text>
                </Pressable>
                <Pressable accessible={false} aria-hidden onPress={focusField} style={[styles.feelingsHint, { flexGrow: 1, minWidth: f.after }]} />
                {feelings.map((item, index) => {
                  const on = item.id === chosenFeeling?.id
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={item.label}
                      accessibilityState={{ selected: on }}
                      aria-pressed={on}
                      onPress={() => setFeeling(on ? null : item.id)}
                      style={[styles.feeling, { width: f.item, height: f.item, marginStart: index > 0 ? f.gap : 0 }]}
                      testID={testID ? `${testID}-feeling-${item.id}` : undefined}
                    >
                      {on ? <View style={[styles.feelingChosen, { width: f.chosen, height: f.chosen, borderRadius: f.chosen / 2, backgroundColor: chosenFill }]} /> : null}
                      {isValidElement(item.icon) ? cloneElement(item.icon as ReactElement<IconProps>, { size: f.item, color: feelingInk }) : item.icon}
                    </Pressable>
                  )
                })}
              </ScrollView>
            ) : null}
          </View>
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

/**
 * iOS: Unicode's groups as one item of the strip, as the messenger's reactions panel folds its emoji. While the
 * recent ones are in view, the first group's icon alone; while the grid is in the groups, a capsule on the chosen
 * item's fill with every group's icon, the current one darker, its row scrolling to keep it two items from the ends.
 */
function GroupSet({
  sections,
  current,
  fill,
  draw,
  onJump,
  reducedMotion,
  testID,
}: {
  sections: readonly GridSection[]
  current: number | null
  fill: string
  draw: (section: GridSection, size: number, current: boolean) => ReactNode
  onJump: (index: number) => void
  reducedMotion: boolean
  testID?: string
}) {
  const strip = ACCESSORY_EMOJI_PANEL.ios.strip
  const set = strip.set
  const open = current != null
  const width = useTransitionValue(open ? set.width : strip.item, { duration: set.duration, easing: Easing.out(Easing.cubic), reducedMotion })
  const row = useRef<ComponentRef<typeof ScrollView>>(null)
  const scrolled = useRef(0)
  // A browser's row right to left scrolls to negative offsets: the row's offsets are read and set from its start
  const sign = useRef(1)
  const count = sections.length
  // The current group kept in view two items from the row's ends (the messenger's scrollRectToVisible); closed, the
  // row back at its start
  useEffect(() => {
    if (Platform.OS === "web") sign.current = isRTL((row.current as { getScrollableNode?: () => unknown } | null)?.getScrollableNode?.()) ? -1 : 1
    const pitch = set.cell + set.gap
    const end = Math.max(0, set.inset * 2 + count * set.cell + (count - 1) * set.gap - set.width)
    let next = 0
    if (current != null) {
      const from = set.inset + current * pitch - set.inset - pitch * 2
      const to = set.inset + current * pitch + set.cell + set.inset + pitch * 2
      next = scrolled.current
      if (from < next) next = from
      else if (to > next + set.width) next = to - set.width
      next = Math.min(end, Math.max(0, next))
    }
    if (next !== scrolled.current) {
      scrolled.current = next
      row.current?.scrollTo({ x: sign.current * next, animated: !reducedMotion })
    }
  }, [current, count, reducedMotion, set])
  return (
    <Animated.View style={[styles.set, { width, height: strip.item, borderRadius: strip.item / 2, backgroundColor: open ? fill : "transparent" }]}>
      <ScrollView
        ref={row}
        horizontal
        scrollEnabled={open}
        showsHorizontalScrollIndicator={false}
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          scrolled.current = sign.current * event.nativeEvent.contentOffset.x
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: set.inset, gap: set.gap, height: strip.item, alignItems: "center" }}
        testID={testID ? `${testID}-strip-set` : undefined}
      >
        {sections.map((section, index) => {
          // Closed, only the first group's icon shows: the others are out of reach
          const hidden = !open && index > 0
          const on = index === current
          return (
            <Pressable
              key={section.id}
              accessibilityRole="tab"
              accessibilityLabel={section.label}
              accessibilityState={{ selected: on }}
              aria-selected={on}
              aria-hidden={hidden || undefined}
              accessibilityElementsHidden={hidden}
              importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
              focusable={!hidden}
              // React Native Web's Pressable sets a tab stop of its own over `focusable`
              {...(hidden ? ({ tabIndex: -1 } as object) : null)}
              onPress={() => onJump(index)}
              testID={testID ? `${testID}-strip-${section.id}` : undefined}
              style={[styles.stripItem, { width: set.cell, height: set.cell }]}
            >
              {draw(section, open ? set.icon : strip.icon, on)}
            </Pressable>
          )
        })}
      </ScrollView>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  set: { overflow: "hidden" },
  panel: { outlineWidth: 0, outlineStyle: "none" as "solid" },
  strip: { flexGrow: 0, flexShrink: 0 },
  hairline: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, zIndex: 1 },
  stripItem: { alignItems: "center", justifyContent: "center" },
  feelings: { position: "absolute", top: 0, bottom: 0, right: 0 },
  feelingsRow: { flexGrow: 1, alignItems: "center" },
  feelingsHint: { alignSelf: "stretch", justifyContent: "center" },
  feeling: { alignItems: "center", justifyContent: "center" },
  feelingChosen: { position: "absolute" },
  scroll: { flex: 1 },
})
