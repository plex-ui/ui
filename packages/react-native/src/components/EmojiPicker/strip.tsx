import { cloneElement, isValidElement, useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactElement, type ReactNode, type RefObject } from "react"
import { Animated, Easing, Platform, ScrollView, StyleSheet, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from "react-native"
import ArrowLeftSm from "../../icons/plex/ArrowLeftSm"
import Clock from "../../icons/plex/Clock"
import ConfettiParty from "../../icons/plex/ConfettiParty"
import HandWaving from "../../icons/plex/HandWaving"
import Heart from "../../icons/plex/Heart"
import SearchSm from "../../icons/plex/SearchSm"
import SimpleSad from "../../icons/plex/SimpleSad"
import SimpleSmile from "../../icons/plex/SimpleSmile"
import ThumbDown from "../../icons/plex/ThumbDown"
import ThumbUp from "../../icons/plex/ThumbUp"
import { isRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { useTransitionValue } from "../../internal/transition"
import { useTheme } from "../../theme/ThemeProvider"
import type { SheetViewport } from "../BottomSheet/context"
import type { IconProps } from "../Icon/createIcon"
import { FieldHeightContext, Input } from "../Input/Input"
import { Text, textColor } from "../Text/Text"
import { unicodeGroupIcon, useCurrentSection, type EmojiPickerEmoji, type EmojiPickerGroup, type GridSection } from "./grid"

/**
 * The parts an emoji panel's top shares, as the messenger draws its emoji keyboard's and its reactions panel's alike:
 * the strip of the groups and the search field with its feelings.
 *
 * iOS's strip: the recent ones' clock, then Unicode's groups folded into one item (`EMOJI_STRIP_SET`): the first
 * group's icon while the recent ones are in view; while the grid is in the groups, a capsule of 134 on the chosen
 * item's fill, the groups' icons in it every 30 from 2 in (items of 26, icons of 19), the current one darker, the row
 * scrolling to keep it two items from the ends; it opens and closes over 0.4s. A chosen item's fill is round. The
 * field's feelings (`EMOJI_FEELINGS`): 24 each, 11 apart and 11 after the hint, 8 from the field's end while they fit
 * (else they scroll with the hint), the chosen one in a circle of 28, the magnifier a back arrow meanwhile.
 */
export const EMOJI_STRIP_SET = { width: 134, cell: 26, gap: 4, inset: 2, icon: 19, duration: 400 } as const
export const EMOJI_FEELINGS = { item: 24, gap: 11, after: 11, end: 8, chosen: 28 } as const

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

type Places = { sections: GridSection[]; top: number }

/**
 * The strip's groups and its jumps. While the grid shows every group, its own and the one at the view's top current;
 * while a search or a feeling filters it, the groups it showed last with none current: a press ends the filter
 * (`unfilter`) and jumps once the groups are back, as the messenger's strip stays while its field finds.
 */
export function useStripJumps(viewport: SheetViewport, places: Places, filtered: boolean, unfilter: () => void) {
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

export type EmojiStripLayout = {
  /** The strip's height. */
  height: number
  /** The items' top; null, in the strip's middle. */
  top: number | null
  inset: number
  gap: number
  item: number
  icon: number
  emoji: number
}

/**
 * The strip of the groups: a tab for each, its fill round while chosen; on iOS the recent ones' clock and then
 * Unicode's groups folded into one item (GroupSet). Its own row scrolls sideways.
 */
export function EmojiStrip({
  sections,
  current,
  onJump,
  emojis,
  groups,
  layout,
  style,
  testID,
}: {
  sections: readonly GridSection[]
  current: number
  onJump: (index: number) => void
  emojis: readonly EmojiPickerEmoji[]
  groups?: readonly EmojiPickerGroup[]
  layout: EmojiStripLayout
  style?: StyleProp<ViewStyle>
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const ink = textColor(theme, "secondary")
  const chosenFill = android ? theme.material.secondaryContainer : theme.color("--color-background-secondary-soft-alpha")
  const groupFor = (section: GridSection) => groups?.find((group) => `group:${group.id}` === section.id)
  const firstOf = (section: GridSection) => emojis.find((emoji) => `group:${emoji.group}` === section.id)?.symbol
  const iconOf = (section: GridSection) => (section.id === "recents" ? <Clock /> : (groupFor(section)?.icon ?? unicodeGroupIcon(section)))
  const draw = (section: GridSection, size: number, color: string) => {
    const icon = iconOf(section)
    if (isValidElement(icon)) return cloneElement(icon as ReactElement<IconProps>, { size, color })
    if (icon != null) return icon
    return (
      <Text accessible={false} allowFontScaling={false} style={{ fontSize: size * (layout.emoji / layout.icon), lineHeight: layout.item }}>
        {firstOf(section)}
      </Text>
    )
  }
  const tab = (section: GridSection, index: number) => {
    const chosen = index === current
    return (
      <Pressable
        key={section.id}
        accessibilityRole="tab"
        accessibilityLabel={section.label}
        accessibilityState={{ selected: chosen }}
        aria-selected={chosen}
        onPress={() => onJump(index)}
        testID={testID ? `${testID}-strip-${section.id}` : undefined}
        style={[styles.item, { width: layout.item, height: layout.item, borderRadius: layout.item / 2, backgroundColor: chosen ? chosenFill : "transparent" }]}
      >
        {draw(section, layout.icon, android && chosen ? theme.material.onSecondaryContainer : ink)}
      </Pressable>
    )
  }
  // iOS folds Unicode's groups into one item after the recent ones' clock
  const groupsFrom = !android && sections[0]?.id === "recents" ? 1 : 0
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="tablist"
      style={[styles.strip, { height: layout.height }, style]}
      contentContainerStyle={{
        paddingHorizontal: layout.inset,
        gap: layout.gap,
        ...(layout.top == null ? { alignItems: "center" } : { paddingTop: layout.top, alignItems: "flex-start" }),
      }}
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
              item={layout.item}
              icon={layout.icon}
              fill={chosenFill}
              draw={(section, size, on) => draw(section, size, on ? textColor(theme, "primary") : ink)}
              onJump={(index) => onJump(index + groupsFrom)}
              reducedMotion={theme.reducedMotion}
              testID={testID}
            />
          ) : null}
        </>
      )}
    </ScrollView>
  )
}

/**
 * iOS: Unicode's groups as one item of the strip, as the messenger folds its emoji. While the recent ones are in view,
 * the first group's icon alone; while the grid is in the groups, a capsule on the chosen item's fill with every group's
 * icon, the current one darker, its row scrolling to keep it two items from the ends.
 */
function GroupSet({
  sections,
  current,
  item,
  icon,
  fill,
  draw,
  onJump,
  reducedMotion,
  testID,
}: {
  sections: readonly GridSection[]
  current: number | null
  item: number
  icon: number
  fill: string
  draw: (section: GridSection, size: number, current: boolean) => ReactNode
  onJump: (index: number) => void
  reducedMotion: boolean
  testID?: string
}) {
  const set = EMOJI_STRIP_SET
  const open = current != null
  const width = useTransitionValue(open ? set.width : item, { duration: set.duration, easing: Easing.out(Easing.cubic), reducedMotion })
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
    <Animated.View style={[styles.set, { width, height: item, borderRadius: item / 2, backgroundColor: open ? fill : "transparent" }]}>
      <ScrollView
        ref={row}
        horizontal
        scrollEnabled={open}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          scrolled.current = sign.current * event.nativeEvent.contentOffset.x
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: set.inset, gap: set.gap, height: item, alignItems: "center" }}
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
              style={[styles.item, { width: set.cell, height: set.cell }]}
            >
              {draw(section, open ? set.icon : icon, on)}
            </Pressable>
          )
        })}
      </ScrollView>
    </Animated.View>
  )
}

/**
 * The search field with the messenger's feelings after its hint (iOS; Android's keeps its hint alone): they draw the
 * hint themselves (its place read from the field's text), so it goes with them as they scroll. A press on a feeling
 * chooses it (its emoji alone in the grid) and makes the magnifier a back arrow that lets it go; a second press too.
 * Typing hides them.
 */
export function FeelingsField({
  inputRef,
  value,
  onChangeText,
  placeholder,
  feelings,
  feeling,
  onFeeling,
  backLabel = "Back",
  size,
  height,
  onFocus,
  onKeyPress,
  style,
  testID,
}: {
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>
  value: string
  onChangeText: (text: string) => void
  placeholder: string
  feelings: readonly EmojiSearchCategory[]
  /** The chosen feeling's id, null with none. */
  feeling: string | null
  onFeeling: (id: string | null) => void
  backLabel?: string
  size?: ComponentProps<typeof Input>["size"]
  /** The field's height on iOS in place of its size's; null, its size's. */
  height?: number | null
  onFocus?: () => void
  onKeyPress?: (key: string) => void
  style?: StyleProp<ViewStyle>
  /** The panel's: the field is `${testID}-field`, its feelings `${testID}-feeling-${id}`, the back arrow `${testID}-back`. */
  testID?: string
}) {
  const theme = useTheme()
  const f = EMOJI_FEELINGS
  const chosen = value ? null : (feelings.find((item) => item.id === feeling) ?? null)
  const hinting = feelings.length > 0 && value === ""
  const box = useRef<ComponentRef<typeof View>>(null)
  const [textStart, setTextStart] = useState<number | null>(null)
  const placeHint = useCallback(() => {
    const input = inputRef.current as unknown as { measureLayout?: (to: unknown, done: (x: number) => void, fail: () => void) => void } | null
    if (box.current && input?.measureLayout) input.measureLayout(box.current, (x) => setTextStart(x), () => undefined)
  }, [inputRef])
  // The back arrow stands where the magnifier stood: the text's start is read again
  const backing = chosen != null
  useEffect(() => {
    placeHint()
  }, [backing, placeHint])
  const focusField = () => inputRef.current?.focus()
  const chosenFill = theme.isAndroid ? theme.material.secondaryContainer : theme.color("--color-background-secondary-soft-alpha")
  const feelingInk = theme.color("--mobile-label-secondary")
  return (
    <View ref={box} onLayout={placeHint} style={style}>
      <FieldHeightContext.Provider value={height ?? null}>
        <Input
          ref={inputRef}
          size={size}
          variant="soft"
          pill
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onKeyPress={onKeyPress ? (event) => onKeyPress(event.nativeEvent.key) : undefined}
          onSubmitEditing={() => inputRef.current?.blur()}
          placeholder={hinting && textStart != null ? undefined : placeholder}
          accessibilityLabel={placeholder}
          startAdornment={
            chosen ? (
              <Pressable accessibilityRole="button" accessibilityLabel={backLabel} hitSlop={12} onPress={() => onFeeling(null)} testID={testID ? `${testID}-back` : undefined}>
                <ArrowLeftSm />
              </Pressable>
            ) : (
              <SearchSm />
            )
          }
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
              {placeholder}
            </Text>
          </Pressable>
          <Pressable accessible={false} aria-hidden onPress={focusField} style={[styles.feelingsHint, { flexGrow: 1, minWidth: f.after }]} />
          {feelings.map((item, index) => {
            const on = item.id === chosen?.id
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: on }}
                aria-pressed={on}
                onPress={() => onFeeling(on ? null : item.id)}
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
  )
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0, flexShrink: 0 },
  item: { alignItems: "center", justifyContent: "center" },
  set: { overflow: "hidden" },
  feelings: { position: "absolute", top: 0, bottom: 0, right: 0 },
  feelingsRow: { flexGrow: 1, alignItems: "center" },
  feelingsHint: { alignSelf: "stretch", justifyContent: "center" },
  feeling: { alignItems: "center", justifyContent: "center" },
  feelingChosen: { position: "absolute" },
})
