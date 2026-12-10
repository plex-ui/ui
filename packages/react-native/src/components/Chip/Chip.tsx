import { useAndroidGlass } from "../../internal/BarBackdrop"
import { holdProps } from "../../internal/row"
import { useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import ChevronDownMd from "../../icons/plex/ChevronDownMd"
import CloseBold from "../../icons/plex/CloseBold"
import XCircleFilled from "../../icons/plex/XCircleFilled"
import { spaceToggles } from "../../internal/a11y"
import { FocusRing, useFocusRing } from "../../internal/focusRing"
import { Glass } from "../../internal/Glass"
import { curves } from "../../internal/motion"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { MaterialArrowDropDown } from "../Icon/material"
import { SegmentedControlRowContext } from "../SegmentedControl/SegmentedControl"
import { Text, TextColorProvider, textStyle } from "../Text/Text"

export type ChipProps = {
  /** The label. Leave it out with an `icon` for a chip of the symbol alone, a circle named by `accessibilityLabel`. */
  children?: ReactNode
  /** A filter chip: chosen or not. Leave it out for an action chip. */
  selected?: boolean
  defaultSelected?: boolean
  onSelectedChange?: (selected: boolean) => void
  /** An action chip's press. */
  onPress?: () => void
  /** A symbol before the label. */
  icon?: ReactNode
  /** A symbol after the label. */
  trailingIcon?: ReactNode
  /**
   * The chip opens a menu (a filter that picks among options): a chevron after the label (iOS `chevron.down`, Material
   * `arrow_drop_down`: 18dp in a 32dp chip, 24dp in a glass one, `--chip-menu-icon-size-android`) unless `trailingIcon`
   * is given, and `aria-haspopup` for a screen reader. `true` is a menu;
   * `"listbox"` and `"dialog"` name what it opens.
   */
  menu?: boolean | "menu" | "listbox" | "dialog"
  /** Whether the chip's menu is open (`aria-expanded`). */
  expanded?: boolean
  accessibilityLabel?: string
  /**
   * iOS: `tag`, a capsule of the gray fill 40pt tall (a tag cloud in a sheet, as Maps' Filters), or `glass`, a glass
   * capsule 44pt tall (a filter in a row over content, as Maps' filters under its search); in a `Toolbar.Row` its label
   * is the segmented control's there, 15 Medium, so the rows of one bar read alike. Android: `tag` is Material's 32dp
   * chip; `glass` a capsule of the glass of its bar's circles (Telegram's), 46dp tall with a Medium 15 label 16 in, as
   * the bar's capsule, so a row of filters over content reads without a band under it; a chosen one in the selection
   * color.
   * @default "tag"
   */
  appearance?: "tag" | "glass"
  /**
   * iOS: `sm`, a step under the regular chip, as a filter row a step under Maps' 44: 36pt tall, the label 15/20, the
   * insides in proportion, the target still 44. Android keeps Material's 32dp chip. @default "md"
   */
  size?: "md" | "sm"
  /**
   * iOS: the color a chosen chip takes, the app's accent as iOS tints a chosen filter, or the Plex primary (a brand
   * whose selection marks are its primary). Android keeps Material's selected chip in the primary. @default "accent"
   */
  selectionColor?: "accent" | "primary"
  /** An input chip: called when the reader takes the value back (a cross on Android; see `removeStyle` on iOS). */
  onRemove?: () => void
  /** The remove action's name, for screen readers. @default "Remove" */
  removeLabel?: string
  /**
   * How an input chip is removed on iOS. `token`, as Apple's tokens (search tokens in Mail, Photos and Files; Mail's
   * recipients): no cross; a press selects the chip in the accent (and lets the last chosen token go) and a second press, or Delete on a
   * keyboard on the web, removes
   * it; VoiceOver offers `removeLabel` as an action. `button`: a cross after the label in the field's clear button
   * (xmark.circle.fill, 17pt in the tertiary label, a 44pt target). Android keeps Material's 18dp cross with either.
   * @default "token"
   */
  removeStyle?: "token" | "button"
  disabled?: boolean
  /** A touch and hold on the chip (half a second): what a word means, say. */
  onLongPress?: () => void
  /** The name a screen reader gives the hold's action ("Show meaning"). */
  longPressLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * iOS 26's glass capsule under a finger, as Maps' filters move (measured frame by frame at 60 fps): at the touch it grows
 * to 1.12 about its centre within a frame and turns white over the next two; its label dims to 17% and its chevron goes
 * out at once 150ms on (UIScrollView holds its content's touches so long) or at the release, if that comes first; let
 * go, it is its size again within a frame and the label and the chevron come back over 250ms, easing in and out. A
 * drag of 10 or more is a scroll's: the capsule goes back as let go, with no highlight.
 */
const LIFT = { scale: 1.12, grow: 16, whiten: 33, highlightAfter: 150, label: 0.17, back: 250, settle: 33, slop: 10 }

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/** The chosen token's way to let go, so that choosing another lets it go */
let disarmToken: (() => void) | null = null

/** Chooses a token (letting the one chosen before go) or lets it go: `disarm` is the token's own way to let go. */
function armToken(disarm: () => void, on: boolean) {
  if (on) {
    if (disarmToken !== disarm) disarmToken?.()
    disarmToken = disarm
  } else if (disarmToken === disarm) {
    disarmToken = null
  }
}

/**
 * A compact choice or action. Android: a chip (a 32dp capsule filled with the text color at 5%, Regular 14, a selected
 * one in the Plex primary), or with `glass` a 46dp capsule of the bar's glass, Medium 15, a selected one in the
 * selection color. iOS has no chip control: the filter capsules of iOS 26 apps (Maps), measured on
 * an iPhone: a `tag` 40pt tall in the gray fill, or a `glass` capsule 44pt tall, the label 17/22 Regular; a selected
 * one in the app's accent (its tint) with a white label. The web has
 * no Chip; the props follow Toggle-like controls (`selected`, `onSelectedChange`) and Badge's `onRemove`.
 */
/**
 * The chip as drawn and the touch target it stands centered in: Android Material's 32dp chip and a `glass` capsule of 46
 * (its bar's capsule) in a 48dp target; iOS a `tag` of 40, a `glass` capsule of 44 and a small one (`size="sm"`) of 36,
 * in a 44pt target.
 */
function chipBox(android: boolean, size: ChipProps["size"], appearance: ChipProps["appearance"]) {
  if (android) return { height: appearance === "glass" ? ANDROID_GLASS_CHIP : 32, target: 48 }
  return { height: size === "sm" ? 36 : appearance === "glass" ? 44 : 40, target: 44 }
}

/** Android's glass chip: the bar's capsule, 46dp. */
const ANDROID_GLASS_CHIP = 46

/** A Chip's measures, for a part of the app's own beside one (a tip pointing at a chip, a row of chips): `useChipMetrics`. */
export type ChipMetrics = {
  /** The chip as drawn: Android 32; iOS 40 (`tag`), 44 (`glass`), 36 (`size="sm"`). */
  height: number
  /** The touch target the chip lays out in, centered: 48 on Android, 44 on iOS. */
  target: number
  /** Between two chips in a row: 8, Material's chip spacing; iOS has no chips of its own and the kit spaces them the same. */
  gap: number
}

/**
 * A Chip's height, its touch target and the gap between chips in a row on this platform, for the chip's `size` and
 * `appearance`: a tip anchored to the chip as drawn (its target is `(target - height) / 2` past it each way), a row of
 * chips spaced as the kit's.
 */
export function useChipMetrics({ size = "md", appearance = "tag" }: { size?: ChipProps["size"]; appearance?: ChipProps["appearance"] } = {}): ChipMetrics {
  const theme = useTheme()
  return { ...chipBox(theme.isAndroid, size, appearance), gap: 8 }
}

export function Chip({
  children,
  selected: selectedProp,
  defaultSelected,
  onSelectedChange,
  onPress,
  icon,
  trailingIcon,
  menu,
  expanded,
  accessibilityLabel,
  appearance = "tag",
  size = "md",
  selectionColor = "accent",
  onRemove,
  removeLabel = "Remove",
  removeStyle = "token",
  onLongPress,
  longPressLabel,
  disabled = false,
  testID,
  style,
}: ChipProps) {
  const theme = useTheme()
  const [own, setOwn] = useState(defaultSelected ?? false)
  // iOS's token: an input chip with no cross, chosen by a first press and removed by a second (or by Delete); it is
  // never a filter as well
  const token = !theme.isAndroid && onRemove != null && removeStyle === "token"
  const filter = !token && (selectedProp !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined)
  const [armed, setArmedState] = useState(false)
  // One token is chosen at a time, as in a token field: choosing one lets the last one go (a tap on a native view
  // never moves focus, so a blur alone cannot)
  const [disarm] = useState(() => () => setArmedState(false))
  const setArmed = (on: boolean) => {
    armToken(disarm, on)
    setArmedState(on)
  }
  useEffect(() => () => armToken(disarm, false), [disarm])
  const selected = filter ? (selectedProp ?? own) : token && armed
  const press = () => {
    if (disabled) return
    if (token) {
      if (armed) {
        setArmed(false)
        onRemove?.()
        return
      }
      setArmed(true)
    }
    if (filter) {
      if (selectedProp === undefined) setOwn(!selected)
      onSelectedChange?.(!selected)
    }
    onPress?.()
  }
  const android = theme.isAndroid
  const glass = !android && appearance === "glass"
  const m = theme.material
  // Android: the label and the fill of either state, which a selection blends between. An off chip is filled with
  // the text color at 5%; a `glass` one is the glass of the bar's circles (Telegram's: white at 80% over a light blur,
  // its rim and soft shadow) with no fill of its own, and a chosen one the selection color, as iOS's
  const barGlass = useAndroidGlass("bar")
  const glassy = android && appearance === "glass"
  const chosen = selectionColor === "primary" ? "primary" : "accent"
  const androidColor = { off: m.onSurface, on: glassy ? theme.color(`--color-text-${chosen}-solid`, "#FFFFFF") : theme.color("--color-text-primary-solid") }
  const androidFill = {
    off: glassy ? withAlpha(m.onSurface, 0) : withAlpha(m.onSurface, 0.05),
    on: glassy ? (chosen === "primary" ? theme.color("--color-background-primary-solid") : theme.colors.accent) : theme.color("--color-background-primary-solid"),
  }
  // Android dims a disabled chip to half, as its other controls
  const color = android
    ? selected
      ? androidColor.on
      : androidColor.off
    : selected
      ? selectionColor === "primary"
        ? theme.color("--color-text-primary-solid", "#FFFFFF")
        : theme.color("--color-text-accent-solid", "#FFFFFF")
      : disabled
        ? theme.colors.textDisabled
        : theme.colors.text
  const fill = android
    ? selected
      ? androidFill.on
      : androidFill.off
    : selected
      ? // The app's accent, as iOS tints a chosen filter; a disabled selected chip fades to 40%, so it still stands
        // apart from an off one
        withAlpha(selectionColor === "primary" ? theme.color("--color-background-primary-solid") : theme.colors.accent, disabled ? 0.4 : 1)
      : glass
        ? "transparent"
        : theme.color("--color-background-secondary-soft-alpha")
  // Android blends the fill and the label from one state to the other in 120ms, linear; iOS changes at once
  const [blend] = useState(() => new Animated.Value(selected ? 1 : 0))
  const blends = android && !theme.reducedMotion
  useEffect(() => {
    const to = selected ? 1 : 0
    if (!blends) {
      blend.stopAnimation()
      blend.setValue(to)
      return
    }
    const animation = Animated.timing(blend, { toValue: to, duration: 120, easing: Easing.linear, useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [blend, blends, selected])
  const fillPaint = blends ? blend.interpolate({ inputRange: [0, 1], outputRange: [androidFill.off, androidFill.on] }) : fill
  const labelPaint = blends ? blend.interpolate({ inputRange: [0, 1], outputRange: [androidColor.off, androidColor.on] }) : color
  const small = !android && size === "sm"
  const { height, target } = chipBox(android, size, appearance)
  // iOS: in a Toolbar.Row a chip writes as the segmented control there, 15 Medium (Calendar's segments), so a bar's
  // rows of segments and of filters read alike (owner 01.12); the regular one keeps the row's 44, the small its 36
  const { inRow } = useContext(SegmentedControlRowContext)
  const rowed = !android && inRow
  const label = glassy || (!android && (small || rowed)) ? { fontSize: 15, lineHeight: 20 } : android ? { fontSize: 14, lineHeight: 18 } : { fontSize: 17, lineHeight: 22 }
  // Android's glass chip writes as its bar's capsule, Medium 15
  const weight = rowed || glassy ? "medium" : "regular"
  const leading = icon
  // iOS: a 17pt symbol draws about 20 (the label's size), a 15pt one about 17
  const iconSize = android ? 18 : small ? 17 : 20
  // A menu chip's chevron: Material's 18dp arrow_drop_down; iOS's chevron.down as Maps draws it, 10.7 by 6.3 (the
  // Plex chevron at 18 draws its glyph 10.5 by 6, 9.3 at 16 for the small chip), in the secondary label (the label's
  // color on a chosen chip), 6.7 from the label and 11.7 from the capsule's end. The glyph stands in a 24 grid with 5
  // of air at each side: the margins take the air back, so the spaces count from the glyph
  const chevronSize = small ? 16 : 18
  const chevronAir = (chevronSize * 5) / 24
  const ownChevron = trailingIcon == null && menu && !android
  // Android's arrow_drop_down: Material's 18 in its 32 chip; 24 in the glass chip (46, Medium 15), the triangle 10 by 5,
  // about 0.9 of its capitals as a maps app's filter chips draw it, where 18 read as a speck (the owner's;
  // `--chip-menu-icon-size-android`). In the glass chip the triangle stands 8 after the label and 12 before the capsule's
  // end, as iOS's chevron (6.7 and 11.7) and a maps app's chips (8 and 10), its box's air taken back (the owner's: no more
  // room to the end than the label's from the start); its box stands over the label's line, adding no height to the chip
  // (Codex on 0.184.0)
  const ownArrow = trailingIcon == null && menu && android
  const arrowSize = glassy ? theme.length("--chip-menu-icon-size-android", 24) : 18
  const arrowAir = (arrowSize * 7) / 24
  const glassArrow = glassy && ownArrow
  const arrowEnd = glassArrow ? 12 - arrowAir : 12
  const trailing = trailingIcon ?? (menu ? android ? <MaterialArrowDropDown size={arrowSize} /> : <ChevronDownMd size={chevronSize} /> : null)
  const leadingColor = color
  // A symbol alone (Maps' filter button before its chips): a circle as tall as the chip, named by accessibilityLabel
  const symbolOnly = leading != null && (children == null || children === "") && trailing == null && !onRemove
  // An input chip's cross stands in a target of its own after the chip's press: on iOS the field's clear button
  const cross = onRemove != null && !token
  const interactive = filter || !!onPress || !!onLongPress || token
  // iOS's glass capsule lifts under the finger (LIFT); an input chip's cross keeps the plain press
  const lifts = glass && interactive && !disabled && !cross
  const clearSize = 17 * 1.2
  // The chip is drawn inside a 48dp (44pt) touch target, as Compose's minimum interactive size and the HIG ask: the
  // target is the layout box, the chip a layer inside it, so every press in the target reaches it (chipBox)
  const inset = (target - height) / 2
  // A capsule, which stays one when a large text size makes it taller
  const radius = 999
  const [pressed, setPressed] = useState(false)
  // iOS's glass capsule lifts under the finger (LIFT): its size, its white and its label's highlight
  const [lift] = useState(() => new Animated.Value(0))
  const [white] = useState(() => new Animated.Value(0))
  const [highlight] = useState(() => new Animated.Value(0))
  const touch = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> | null } | null>(null)
  // A browser's pointer, followed past the chip till it lets go: the window's listeners, taken away with the lift
  const unwatch = useRef<(() => void) | null>(null)
  // The press is the lift's (a finger or the pointer went down on it), so it draws no dimming of its own; a key's
  // press, or one the lift is not for, dims as any chip's. `pressing` follows the press for the handlers
  const [owned, setOwned] = useState(false)
  const pressing = useRef(false)
  useEffect(
    () => () => {
      if (touch.current?.timer) clearTimeout(touch.current.timer)
      unwatch.current?.()
    },
    [],
  )
  // The web's keyboard focus ring round the capsule (iOS's focus ring, Material's focus indicator), and round an
  // input chip's cross when that is focused
  const focus = useFocusRing()
  const crossFocus = useFocusRing()
  const ring = focus.shown ? <FocusRing theme={theme} radius={height / 2} top={inset} bottom={inset} /> : null
  // iOS's glass filter: a glass capsule (its rim and sheen), filled with the accent once chosen
  // a chosen one stays glass, tinted with its color: the color with a faint rim of its own, as Maps' chosen filter
  // Lifted, the glass turns white inside its rim (Maps' filter in the light: white through; at night and over a tint a
  // white veil, `--mobile-glass-lift`)
  const liftWhite = theme.color("--mobile-glass-lift", selected ? "rgba(255, 255, 255, 0.2)" : theme.scheme === "dark" ? "rgba(255, 255, 255, 0.18)" : "#FFFFFF")
  const glassLayer = glass ? (
    <>
      <Glass pointerEvents="none" radius={radius} tint={selected ? fill : undefined} style={[StyleSheet.absoluteFill, { top: inset, bottom: inset }]} />
      {lifts ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { top: inset + 1, bottom: inset + 1, left: 1, right: 1, borderRadius: radius, backgroundColor: liftWhite, opacity: white }]}
        />
      ) : null}
    </>
  ) : null
  // Android's glass chip: the glass of the bar's circles under the chip's fill (none until chosen)
  const androidBacking = glassy ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, barGlass, { top: inset, bottom: inset, borderRadius: radius }]} /> : null
  const layer = glassLayer ?? (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: inset, bottom: inset, borderRadius: radius, backgroundColor: fillPaint, borderCurve: "continuous" }]}>
      {/* Android's press: the list selector over the chip, 6% black and 5% white at night (the dark theme's); over a
          selected chip's solid fill its label's color at 12%, which shows on either scheme */}
      {android && pressed && !disabled ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: selected ? withAlpha(color, 0.12) : theme.scheme === "dark" ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.06)" }]} />
      ) : null}
    </Animated.View>
  )
  const box = {
    // The label's own air inside the chip, then the target's outside it: 48 (44) at the regular size, and taller
    // with the text at a large font scale instead of cutting it (Compose's chips have a minimum height, not a height)
    minHeight: target,
    paddingVertical: inset + (height - label.lineHeight) / 2,
    // Android: 12 at the sides, 8 before an icon and 6 after it
    // iOS's glass capsule: 12 at either end, as Maps' filters
    // Android's glass chip: 16 at the ends, 12 before an icon, as its bar's capsule
    paddingLeft: symbolOnly ? (height - iconSize) / 2 : leading != null ? (glassy ? 12 : android ? 8 : small ? 10 : 12) : glassy ? 16 : android ? 12 : glass ? (small ? 10 : 12) : small ? 14 : 16,
    // Android: 8 after a trailing icon (Compose's FilterChip), iOS 12
    paddingRight: symbolOnly ? (height - iconSize) / 2 : cross ? 0 : trailing != null ? (glassy ? arrowEnd : android ? 8 : small ? 10 : 12) : glassy ? 16 : android ? 12 : glass ? (small ? 10 : 12) : small ? 14 : 16,
    gap: 6,
    // iOS dims a pressed chip; a glass one lifts instead (LIFT)
    opacity: !android && pressed && !owned ? 0.7 : 1,
  }
  // The highlight: the label and its symbol dim to LIFT.label, a menu's chevron goes out
  const labelLight = highlight.interpolate({ inputRange: [0, 1], outputRange: [1, LIFT.label] })
  const chevronLight = highlight.interpolate({ inputRange: [0, 1], outputRange: [1, ownChevron ? 0 : LIFT.label] })
  const labelText = (
    <Text color={color} weight={weight} numberOfLines={1} selectable={false} style={{ fontSize: label.fontSize, lineHeight: label.lineHeight }}>
      {children}
    </Text>
  )
  // A chip is no span of the words around it: in a paragraph its label keeps its own face and limits of growth
  const body = (
    <TextColorProvider value={color}>
      {/* In a View: on the web the absolute layer paints over a bare (unpositioned) svg, never over a View */}
      {leading != null ? (
        <Animated.View style={lifts ? { opacity: labelLight } : null}>
          <IconDefaultsProvider size={iconSize} color={leadingColor}>
            {leading}
          </IconDefaultsProvider>
        </Animated.View>
      ) : null}
      {symbolOnly ? null : android ? (
        // Text's own face and tracking, in a color that blends
        <Animated.Text
          numberOfLines={1}
          selectable={false}
          style={[textStyle(theme, { weight }), { fontSize: label.fontSize, lineHeight: label.lineHeight, letterSpacing: theme.tracking(label.fontSize), color: labelPaint }]}
        >
          {children}
        </Animated.Text>
      ) : (
        lifts ? (
          <Animated.View style={{ opacity: labelLight }}>{labelText}</Animated.View>
        ) : (
          labelText
        )
      )}
      {trailing != null ? (
        <Animated.View style={[ownChevron ? { marginLeft: 0.7 - chevronAir, marginRight: -chevronAir - 0.3 } : null, ownArrow ? { marginVertical: Math.min(0, (label.lineHeight - arrowSize) / 2) } : null, glassArrow ? { marginStart: 8 - 6 - arrowAir } : null, lifts ? { opacity: chevronLight } : null]}>
          <IconDefaultsProvider size={ownChevron ? chevronSize : iconSize} color={ownChevron && !selected && !disabled ? theme.colors.labelSecondary : leadingColor}>
            {trailing}
          </IconDefaultsProvider>
        </Animated.View>
      ) : null}
    </TextColorProvider>
  )
  const run = (value: Animated.Value, toValue: number, duration: number, delay = 0, easing = Easing.linear) => {
    value.stopAnimation()
    Animated.timing(value, { toValue, duration, delay, easing, useNativeDriver: false }).start()
  }
  const liftDown = (x: number, y: number) => {
    if (!lifts) return
    if (touch.current?.timer) clearTimeout(touch.current.timer)
    setOwned(true)
    if (!theme.reducedMotion) run(lift, 1, LIFT.grow)
    run(white, 1, LIFT.whiten)
    highlight.stopAnimation()
    highlight.setValue(0)
    touch.current = {
      x,
      y,
      timer: setTimeout(() => {
        if (touch.current) touch.current.timer = null
        highlight.setValue(1)
      }, LIFT.highlightAfter),
    }
  }
  const liftUp = (taken: boolean) => {
    unwatch.current?.()
    unwatch.current = null
    const held = touch.current
    if (!held) return
    touch.current = null
    // A press a scroll held back shows at the release, just after: the lift keeps it a moment, then gives it up
    setTimeout(() => {
      if (!pressing.current && !touch.current) setOwned(false)
    }, LIFT.back)
    if (held.timer) clearTimeout(held.timer)
    run(lift, 0, LIFT.grow)
    // A tap lets go before the highlight: it lights at the release
    if (!taken && held.timer) highlight.setValue(1)
    run(highlight, 0, LIFT.back, LIFT.settle, curves.easeInOut)
    run(white, 0, LIFT.back, LIFT.settle + LIFT.back, curves.easeInOut)
  }
  const liftMove = (x: number, y: number) => {
    const held = touch.current
    if (held && Math.hypot(x - held.x, y - held.y) >= LIFT.slop) liftUp(true)
  }
  type Point = { pageX?: number; pageY?: number; clientX?: number; clientY?: number; button?: number; pointerId?: number }
  type Listen = (type: string, listener: (event: Point) => void, capture: boolean) => void
  const at = (point: Point) => [point.pageX ?? point.clientX ?? 0, point.pageY ?? point.clientY ?? 0] as const
  // A browser's pointer, followed on the window: let go or moved off the chip, the lift still hears it
  const watchPointer = (down: Point) => {
    const view = globalThis as unknown as { addEventListener?: Listen; removeEventListener?: Listen }
    if (!view.addEventListener || !view.removeEventListener) return
    const own = (event: Point) => event.pointerId === down.pointerId
    const move = (event: Point) => {
      if (own(event)) liftMove(...at(event))
    }
    const up = (event: Point) => {
      if (own(event)) liftUp(false)
    }
    const cancel = (event: Point) => {
      if (own(event)) liftUp(true)
    }
    unwatch.current?.()
    view.addEventListener("pointermove", move, true)
    view.addEventListener("pointerup", up, true)
    view.addEventListener("pointercancel", cancel, true)
    unwatch.current = () => {
      view.removeEventListener?.("pointermove", move, true)
      view.removeEventListener?.("pointerup", up, true)
      view.removeEventListener?.("pointercancel", cancel, true)
    }
  }
  // The finger's own events, ahead of the press (which a scroll holds back): the pointer's in a browser, the touch's
  // on a phone
  const liftHandlers = !lifts
    ? {}
    : Platform.OS === "web"
      ? {
          onPointerDown: ({ nativeEvent }: { nativeEvent: Point }) => {
            if ((nativeEvent.button ?? 0) !== 0) return
            liftDown(...at(nativeEvent))
            watchPointer(nativeEvent)
          },
        }
      : {
          onTouchStart: ({ nativeEvent }: { nativeEvent: Point }) => liftDown(...at(nativeEvent)),
          onTouchMove: ({ nativeEvent }: { nativeEvent: Point }) => liftMove(...at(nativeEvent)),
          onTouchEnd: () => liftUp(false),
          onTouchCancel: () => liftUp(true),
        }
  // Android dims a disabled chip, its fill with it, to half (as its other disabled controls)
  const dim = android && disabled ? styles.dim : null
  const handlers = {
    // A symbol alone keeps the target's width past its circle (36 on iOS's small chip, 32 on Android's)
    hitSlop: symbolOnly && height < target ? { left: (target - height) / 2, right: (target - height) / 2 } : undefined,
    ...(filter ? spaceToggles(press) : {}),
    // A menu chip is a button that opens its menu, even when it shows a chosen filter
    accessibilityRole: filter && !menu ? ("checkbox" as const) : ("button" as const),
    accessibilityLabel,
    accessibilityState: {
      disabled,
      checked: filter && !menu ? selected : undefined,
      // A chosen token says so before the next press removes it
      selected: token ? armed : filter && menu && Platform.OS !== "web" ? selected : undefined,
      expanded,
    },
    "aria-checked": filter && !menu ? selected : undefined,
    // react-native-web drops `selected` on a button: the web reads a chosen token as pressed
    "aria-pressed": token && Platform.OS === "web" ? armed : undefined,
    "aria-haspopup": menu ? (menu === true ? ("menu" as const) : menu) : undefined,
    "aria-expanded": menu ? expanded : undefined,
    disabled,
    onPress: press,
    onFocus: focus.onFocus,
    // Leaving a token lets its selection go
    onBlur: () => {
      focus.onBlur()
      if (token && armed) setArmed(false)
    },
    // A token: VoiceOver's action and a keyboard's Delete remove it
    ...(token
      ? {
          onKeyDown: (event: { nativeEvent: { key?: string } }) => {
            if ((event.nativeEvent.key === "Backspace" || event.nativeEvent.key === "Delete") && !disabled) onRemove?.()
          },
          "aria-keyshortcuts": "Delete Backspace",
        }
      : {}),
    // A token's delete action for VoiceOver, and a hold of its own (what a word means), named for a screen reader
    ...holdProps(
      { run: disabled ? undefined : onLongPress, label: longPressLabel },
      null,
      token ? [{ name: "delete", label: removeLabel }] : [],
      (event) => {
        if (event.nativeEvent.actionName === "delete" && !disabled) onRemove?.()
      },
    ),
    onPressIn: () => {
      pressing.current = true
      setPressed(true)
      focus.pressIn()
    },
    onPressOut: () => {
      pressing.current = false
      setPressed(false)
      // The lift's press ends with it: a later key's press dims again
      if (!touch.current) setOwned(false)
    },
  }
  // An input chip holds its cross beside the chip's own press, never a button inside a button; each takes the
  // target's full height
  if (cross) {
    return (
      <View testID={testID} style={[styles.chip, { minHeight: target }, dim, style]}>
        {androidBacking}
        {layer}
        {ring}
        {interactive ? (
          <Pressable {...handlers} style={[styles.part, box, styles.ownRing]}>
            {body}
          </Pressable>
        ) : (
          <View style={[styles.part, box]}>{body}</View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeLabel}
          disabled={disabled}
          onPress={onRemove}
          onFocus={crossFocus.onFocus}
          onBlur={crossFocus.onBlur}
          onPressIn={crossFocus.pressIn}
          style={[styles.part, android ? { paddingLeft: 4, paddingRight: 8 } : { width: 44, justifyContent: "center" }, styles.ownRing]}
        >
          <View>
            {/* Android: Material 3's input chip's cross in on-surface-variant, lighter than the label (the owner's) */}
            {android ? <CloseBold size={18} color={selected || disabled ? color : theme.material.onSurfaceVariant} /> : <XCircleFilled size={clearSize} color={theme.color("--mobile-label-tertiary")} />}
            {crossFocus.shown ? <FocusRing theme={theme} radius={(android ? 18 : clearSize) / 2} /> : null}
          </View>
        </Pressable>
      </View>
    )
  }
  if (!interactive) {
    return (
      <View testID={testID} style={[styles.chip, styles.part, box, dim, style]}>
        {androidBacking}
        {layer}
        {body}
      </View>
    )
  }
  if (lifts) {
    // The app's own transform (a chip moved or turned) stays, the lift's scale after it
    const given = StyleSheet.flatten(style)?.transform
    const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, LIFT.scale] })
    // A transform written as a string is the app's alone: no scale is put after it
    const transform = typeof given === "string" ? given : [...(given ?? []), { scale }]
    return (
      <AnimatedPressable
        {...handlers}
        {...liftHandlers}
        testID={testID}
        style={[styles.chip, styles.part, box, dim, styles.ownRing, style, { transform }]}
      >
        {layer}
        {ring}
        {body}
      </AnimatedPressable>
    )
  }
  return (
    <Pressable {...handlers} testID={testID} style={[styles.chip, styles.part, box, dim, styles.ownRing, style]}>
      {androidBacking}
      {layer}
      {ring}
      {body}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "stretch", alignSelf: "flex-start" },
  part: { flexDirection: "row", alignItems: "center" },
  dim: { opacity: 0.5 },
  // The browser's square ring round the target gives way to the chip's own (FocusRing)
  ownRing: Platform.OS === "web" ? ({ outlineWidth: 0, outlineStyle: "none" } as unknown as ViewStyle) : {},
})
