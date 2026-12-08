import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react"
import { Animated, Platform, StyleSheet, Text as NativeText, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import { CAP_CENTER } from "../../internal/capCenter"
import { Pressable } from "../../internal/Pressable"
import CloseBold from "../../icons/plex/CloseBold"
import Disclosure from "../../icons/plex/Disclosure"
import { useAndroidGlass } from "../../internal/BarBackdrop"
import { flattenChildren } from "../../internal/children"
import { mirrored, useRTL } from "../../internal/direction"
import { Glass, useAndroidClear } from "../../internal/Glass"
import { Glint, type GlintOptions } from "../../internal/Glint"
import { curves } from "../../internal/motion"
import { androidClearFill, barSurface, withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { FontWeightName, Theme } from "../../theme/types"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text, TextColorProvider, type TextProps } from "../Text/Text"

export type BadgeColor = "secondary" | "accent" | "success" | "danger" | "warning" | "info" | "discovery" | "caution" | "record"
export type BadgeVariant = "solid" | "soft" | "outline" | "counter" | "label"
export type BadgeSize = "sm" | "md" | "lg" | "xl"

/**
 * A badge's glint: how it moves (`sweep`, a short slanted light now and then, `orbit`, a line going round, or
 * `spectrum`, the whole outline in colors flowing round), its color (a spectrum's `colors`), the line's width at its
 * middle, how much it covers (0 to 1), one pass and the rest between sweeps in ms, and the soft light inside the edge.
 */
export type BadgeGlint = GlintOptions

export type BadgeProps = {
  children: ReactNode
  /**
   * The fill: `soft`, `solid` or `outline` in the color, or `counter`, a solid capsule as an unread count (20.666 tall
   * round a 13 Medium count at `md`; `pill` does not change it). On Android a counter of a whole number moves as its
   * count changes, and a count of 0 hides it. `label`, a label over content (a last seen, a role, New over a card or a
   * picture): a capsule, 24 tall with 10 at its ends and a 13 Medium label at `md`; a `secondary` label is the quiet one,
   * iOS's tertiary fill with a hairline rim in the secondary label color, any other color its solid fill (see
   * `mobileMaterial` over a picture). @default "soft"
   */
  variant?: BadgeVariant
  /**
   * The size. The Plex badge: 20, 22, 24 or 32 tall (36 on a phone for `xl`). A label: 20, 24, 28 or 32, round a 12, 13,
   * 15 or 17 label (iOS's caption, footnote, subheadline and body). A counter: its count 11, 13, 15 or 17, the capsule
   * in the same proportion (20.666 round 13). @default "sm"; a counter's and a label's "md"
   */
  size?: BadgeSize
  /** A capsule. @default false */
  pill?: boolean
  /** @default "secondary" */
  color?: BadgeColor
  /** Adds a cross at the end that calls this when pressed. */
  onRemove?: () => void
  /** @default "Remove" */
  removeLabel?: string
  /** Shows the cross as a mark, for a badge inside a control that takes the press. */
  removable?: boolean
  /**
   * A `label` over a picture, a video or a color: `glass`, the platform's glass at the label's size, the label in the
   * primary label color (a colored label tints it, as a chosen glass filter); `clear`, iOS 26's clear glass with the
   * kit's #f5f5f5 label in both themes. Android has no glass: `glass` stands on the glass of its bar circles (a
   * see-through card with a rim), `clear` on a dark fill, black at 50%. @default "flat"
   */
  mobileMaterial?: "flat" | "glass" | "clear"
  /**
   * The badge leads somewhere (a member's plan, a profile's progress): a button, with a chevron after its label (the
   * list's drill-in chevron at the label's size) unless `disclosure` is false. On a phone it takes touches 44 (48 on
   * Android) tall around it through `hitSlop`, as Button does, so its layout stays the badge's: the reach goes as far as
   * its parent leaves room (a row of its own 44 tall gives all of it). A pressable badge draws no remove cross.
   */
  onPress?: () => void
  /** The chevron of a pressable badge. @default true with `onPress` */
  disclosure?: boolean
  /**
   * A light on the outline, as an app marks a verified photo's label. By default a sweep: a short light leaning
   * forward crosses the badge in a second, lighting its outline where it passes, and comes again after a second's
   * rest. `motion: "orbit"` runs a line round the outline instead, over half of it, once round in eight seconds (both
   * still with reduced motion). `motion: "spectrum"` lights the whole outline in colors blending into each other that
   * flow round it clockwise, once round in 7.5 seconds, as Spotify rings its Wrapped chip: peach, light blue,
   * violet and green by default, or `colors`, in a 1.5pt line with a faint glow inside it in the same colors, so it
   * shows on a label's own color too. White on a label in glass (`mobileMaterial` glass or clear, over a
   * picture), in the label's ink on any other badge. `true`, or its look: `motion`, `color`, `colors`, `width`,
   * `length`, `duration`, `pause`, `glow`; a brand sets them with `--badge-glint-motion`, `--badge-glint-color`,
   * `--badge-glint-colors` (comma separated), `--badge-glint-width`, `--badge-glint-length`, `--badge-glint-duration`
   * and `--badge-glint-pause` (ms). @default false
   */
  glint?: boolean | BadgeGlint
  /**
   * The label's weight, on every fill: without it a counter and a label are the platform's medium, the other fills the
   * Plex badge's semibold (or the brand's `--badge-font-weight`).
   */
  weight?: FontWeightName
  /**
   * The label's case: `lowercase` sets it in lower case and centres it optically, its x-height's middle on the badge's
   * centre ((cap height - x-height) / 2 higher, about 1.1 at 13pt), as words without capitals sit; `uppercase` sets it
   * in capitals, centred by them; `none` leaves the words as given, centred by the capitals. The case follows the
   * reader's language rules (`toLocaleLowerCase`). @default "none"
   */
  textCase?: "none" | "lowercase" | "uppercase"
  /** A pressable badge's name for screen readers, when its label alone would not say where it leads. */
  accessibilityLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The counter (`variant="counter"`): a solid capsule 20.666 tall with 6.333 around a Medium 13 label at `md`, never
 * narrower than it is tall; the other sizes take a count of 11, 15 or 17 in the same proportion. The neutral badge is
 * the accent, as an unread count; the others the solid fill of their color.
 */
const COUNTER = { height: 20.666, padding: 6.333, fontSize: 13 }
const COUNTER_FONT: Record<BadgeSize, number> = { sm: 11, md: 13, lg: 15, xl: 17 }

/**
 * The label (`variant="label"`): a capsule round a Medium label, as a label over content, in iOS's text sizes: caption
 * 1, footnote (24 tall with 10 at its ends round 13/18, `md`), subheadline and body. Each a token a brand may set:
 * `--badge-label-size`, `--badge-label-gutter`, `--badge-label-font-size` for `md`, and `-sm`, `-lg`, `-xl` after them
 * for the other sizes.
 */
const LABEL: Record<BadgeSize, { height: number; padding: number; fontSize: number; lineHeight: number }> = {
  sm: { height: 20, padding: 8, fontSize: 12, lineHeight: 16 },
  md: { height: 24, padding: 10, fontSize: 13, lineHeight: 18 },
  lg: { height: 28, padding: 12, fontSize: 15, lineHeight: 20 },
  xl: { height: 32, padding: 14, fontSize: 17, lineHeight: 22 },
}

/**
 * The quiet label's glass on iOS over a picture: dense, so its words read over a light photo as over a dark one, as
 * Android's label on its bar circles' card: the card's color at 80% (white in light, the dark card at night). An app
 * gives its own through `--badge-label-glass-background`.
 */
export function labelGlassTint(theme: Theme): string {
  return theme.color("--badge-label-glass-background", withAlpha(barSurface(theme.material, theme.scheme), 0.8))
}

/** A badge's material: a label's glass over a picture, else its flat fill. */
type BadgeMaterial = "flat" | "glass" | "clear"

/**
 * A label's colors. The quiet (`secondary`) one: iOS's tertiary system fill (118 118 128 at 12%, 24% in dark) with a
 * hairline rim (black at 8%, white at 16% in dark) and the secondary label color, so it reads over a picture as on a
 * plain screen (`--badge-label-background`, `--badge-label-border`, `--badge-label-color`). A colored one: its solid
 * fill and text, no rim. Over a picture: the glass draws the fill, the label in the primary label color (a colored one
 * keeps its solid text over its tinted glass); clear glass takes the kit's #f5f5f5 label (Android: over the clear gray).
 */
export function labelBadgeColors(theme: Theme, color: BadgeColor, material: BadgeMaterial = "flat") {
  const dark = theme.scheme === "dark"
  const quiet = color === "secondary"
  const solid = quiet ? null : color === "record" ? recordSolid(theme) : { background: theme.color(`--color-background-${color}-solid`), text: theme.color(`--color-text-${color}-solid`, "#FFFFFF") }
  if (material === "clear" && quiet) {
    return {
      background: theme.isAndroid ? androidClearFill(theme) : theme.color("--mobile-glass-clear-background", "rgba(153, 153, 153, 0.17)"),
      text: theme.color("--mobile-glass-clear-label", "#f5f5f5"),
      border: undefined,
    }
  }
  if (material !== "flat") return solid ? { ...solid, border: undefined } : { background: "transparent", text: theme.colors.text, border: undefined }
  if (solid) return { ...solid, border: undefined }
  return {
    background: theme.color("--badge-label-background", dark ? "rgba(118, 118, 128, 0.24)" : "rgba(118, 118, 128, 0.12)"),
    text: theme.color("--badge-label-color", theme.colors.labelSecondary),
    border: theme.color("--badge-label-border", dark ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.08)"),
  }
}

/** A recording's badge: the platform's record red (`theme.colors.record`) under white words, in both schemes. */
function recordSolid(theme: Theme) {
  return { background: theme.colors.record, text: theme.color("--color-text-record-solid", "#FFFFFF") }
}

export function counterBadgeColors(theme: Theme, color: BadgeColor) {
  if (color === "record") return { ...recordSolid(theme), border: undefined }
  const tone = color === "secondary" ? "accent" : color
  return { background: theme.color(`--color-background-${tone}-solid`), text: theme.color(`--color-text-${tone}-solid`, "#FFFFFF"), border: undefined }
}

export function badgeColors(theme: Theme, variant: BadgeVariant, color: BadgeColor) {
  if (variant === "counter") return counterBadgeColors(theme, color)
  if (variant === "label") return labelBadgeColors(theme, color)
  // A recording's red: solid, its soft fill the red at 15% under the red, its outline the red
  if (color === "record") {
    const red = theme.colors.record
    if (variant === "solid") return { ...recordSolid(theme), border: undefined }
    if (variant === "outline") return { background: "transparent", text: red, border: red }
    return { background: withAlpha(red, 0.15), text: red, border: undefined }
  }
  // The accent has a solid and a soft step and one text color (styles' accent tokens): soft on the soft fill, the
  // outline's text and line in that text color
  if (color === "accent") {
    const text = theme.color("--color-text-accent")
    if (variant === "solid") return { background: theme.color("--color-background-accent-solid"), text: theme.color("--color-text-accent-solid", "#FFFFFF"), border: undefined }
    if (variant === "outline") return { background: "transparent", text, border: text }
    return { background: theme.color("--color-background-accent-soft"), text, border: undefined }
  }
  if (variant === "outline") return { background: "transparent", text: theme.color(`--color-text-${color}-outline`), border: theme.color(`--color-border-${color}-outline`) }
  if (variant === "solid") return { background: theme.color(`--color-background-${color}-solid`), text: theme.color(`--color-text-${color}-solid`), border: undefined }
  return { background: theme.color(`--color-background-${color}-soft-alpha`), text: theme.color(`--color-text-${color}-soft`), border: undefined }
}

/**
 * A short label of a status or a count, as @plexui/ui's Badge (`--badge-*`: the size, gutter, radius and semibold
 * type of each size; soft, solid and outline fills of the semantic colors). A brand sets a badge of its own round it
 * (a date on a capsule): `--badge-background`, `--badge-color`, `--badge-font-family` (`mono` for its mono face),
 * `--badge-font-weight`, `--badge-text-transform`, `--badge-letter-spacing`, and the size's `--badge-size-*`,
 * `--badge-font-size-*`, `--badge-gutter-*`. Material 3's badge is a dot or a count on
 * an icon (TabBar draws that), so Android draws the Plex badge too, in the same tokens. With
 * `variant="counter"` a badge is a counter, as an unread count: solid, a capsule (`pill` aside), 20.666 tall at `md`.
 * On Android a counter of a whole number grows in from 0, shrinks away at 0 and rolls its changed digits. With
 * `variant="label"` it is a label over content (24 tall and 13 Medium at `md`, a capsule; the quiet one translucent
 * with a hairline rim), over a picture in the platform's glass (`mobileMaterial`). `weight` and `textCase` set the
 * label's weight and case on every fill. With `onPress` it leads somewhere, a chevron after it.
 */
export function Badge(props: BadgeProps) {
  const theme = useTheme()
  return props.variant === "counter" && theme.isAndroid ? <AndroidCounter {...props} /> : <BadgeView {...props} />
}

/** A counter's count: its label when that is a whole number ("12" or 12), or null ("99+", "New"). */
function countOf(children: ReactNode): string | null {
  const parts = flattenChildren(children)
  const only = parts.length === 1 ? parts[0] : null
  const text = typeof only === "string" || typeof only === "number" ? String(only).trim() : ""
  return /^\d+$/.test(text) ? text : null
}

const isZero = (count: string | null) => count != null && Number(count) === 0

/** How far a changed digit rolls: in from below and out above as the count rises, the other way as it falls. */
const ROLL = 17

/** A change of count: 430ms, the width and the digits over its first half. */
const CHANGE = { duration: 430, easing: curves.ease }
/** 0 to a count: the counter grows in from nothing, overshooting at 2. */
const APPEAR = { duration: 220, easing: curves.overshoot(2) }
/** A count to 0: the counter shrinks away, then is gone. */
const HIDE = { duration: 150, easing: curves.ease }

/**
 * The pulse of a change on its (eased) progress: up to 1.1 over the first half easing out, back over the second easing
 * in. Followed through these points, as the two halves take two curves.
 */
const PULSE_STEPS = Array.from({ length: 21 }, (_, index) => index / 20)
const PULSE = PULSE_STEPS.map((progress) => 1 + 0.1 * (progress <= 0.5 ? curves.easeOut(progress * 2) : curves.easeIn(2 - progress * 2)))

/** A counter's count on the move: the one drawn, the one rolling out (and which way), and its progress. */
type CountMotion = { count: string; from: string | null; up: boolean; change: Animated.Value; scale: Animated.AnimatedMultiplication }

/**
 * How a counter moves from one label to the next: at once for a label that is not a count (or with reduced motion), else
 * it hides at 0, appears from 0, or rolls from one count to another.
 */
function changeOf(from: string | null, to: string | null, reducedMotion: boolean) {
  if (from == null || to == null || reducedMotion) return "instant"
  if (isZero(to)) return "hide"
  if (isZero(from)) return "appear"
  return "roll"
}

/** Android's counter: a whole-number count moves as it changes; any other label is drawn as it is. */
function AndroidCounter(props: BadgeProps) {
  const theme = useTheme()
  const count = countOf(props.children)
  const zero = isZero(count)
  const [presence] = useState(() => new Animated.Value(zero ? 0 : 1))
  const [change] = useState(() => new Animated.Value(1))
  // The last change of label (`from` the one before); the count drawn: the old one while it shrinks away, none once a 0
  // has hidden the counter; the count rolling out
  const [step, setStep] = useState({ count, from: count })
  const [shown, setShown] = useState<string | null>(zero ? null : count)
  const [roll, setRoll] = useState<{ from: string; up: boolean } | null>(null)
  if (step.count !== count) {
    setStep({ count, from: step.count })
    const kind = changeOf(step.count, count, theme.reducedMotion)
    // A hiding counter keeps its old count as it shrinks
    if (kind !== "hide") setShown(zero ? null : count)
    setRoll(kind === "roll" && step.count != null ? { from: step.count, up: Number(count) > Number(step.count) } : null)
  }
  const moved = useRef(step)
  // Before the paint, so a new count never shows a frame at rest before it moves
  useLayoutEffect(() => {
    if (moved.current === step) return
    moved.current = step
    const kind = changeOf(step.from, step.count, theme.reducedMotion)
    if (kind === "instant") {
      presence.setValue(isZero(step.count) ? 0 : 1)
      change.setValue(1)
    } else if (kind === "hide") {
      Animated.timing(presence, { toValue: 0, ...HIDE, useNativeDriver: false }).start(({ finished }) => {
        if (finished) setShown(null)
      })
    } else if (kind === "appear") {
      // From where it stands, should it be still shrinking away
      change.setValue(1)
      Animated.timing(presence, { toValue: 1, ...APPEAR, useNativeDriver: false }).start()
    } else {
      change.setValue(0)
      Animated.timing(change, { toValue: 1, ...CHANGE, useNativeDriver: false }).start(({ finished }) => {
        if (finished) setRoll(null)
      })
    }
  }, [step, theme.reducedMotion, presence, change])
  if (count == null) return <BadgeView {...props} />
  if (shown == null) return null
  const pulse = change.interpolate({ inputRange: PULSE_STEPS, outputRange: PULSE })
  return <BadgeView {...props} motion={{ count: shown, from: roll?.from ?? null, up: roll?.up ?? true, change, scale: Animated.multiply(presence, pulse) }} />
}

/** A brand's badge weight, named or numeric (400, 500, 600, 700), as the face's weights. */
function badgeWeight(weight: unknown): "regular" | "medium" | "semibold" | "bold" {
  if (weight === "regular" || weight === "medium" || weight === "semibold" || weight === "bold") return weight
  const n = typeof weight === "number" ? weight : typeof weight === "string" ? Number(weight) : NaN
  if (!Number.isFinite(n)) return "semibold"
  return n >= 700 ? "bold" : n >= 590 ? "semibold" : n >= 500 ? "medium" : "regular"
}

function BadgeView({
  children,
  variant = "soft",
  size: sizeProp,
  pill = false,
  color = "secondary",
  onRemove,
  removeLabel = "Remove",
  removable = false,
  mobileMaterial = "flat",
  onPress,
  disclosure,
  accessibilityLabel,
  testID,
  style,
  glint = false,
  weight: weightProp,
  textCase = "none",
  motion,
}: BadgeProps & { motion?: CountMotion }) {
  const theme = useTheme()
  const counter = variant === "counter"
  const labelBadge = variant === "label"
  // The counter and the label are the platform's own, in iOS's sizes: a brand's badge tokens do not reach them
  const fixed = counter || labelBadge
  // A counter and a label are `md` unless asked (a counter 20.666, a label 24), the Plex badge `sm`
  const size: BadgeSize = sizeProp ?? (fixed ? "md" : "sm")
  // A label over a picture stands on glass: iOS's (a colored label tints it), Android's bar-circle card, or the clear gray
  const material: BadgeMaterial = labelBadge ? mobileMaterial : "flat"
  const quiet = color === "secondary"
  const iosGlass = theme.isIOS && material !== "flat"
  const own = labelBadge ? labelBadgeColors(theme, color, material) : badgeColors(theme, variant, color)
  // A brand's badge (a date on a capsule): its fill and words round the badge (`--badge-background`, `--badge-color`)
  const colors = {
    ...own,
    background: fixed ? own.background : theme.color("--badge-background", own.background),
    text: fixed ? own.text : theme.color("--badge-color", own.text),
  }
  // and its face: `--badge-font-family` (a family, or `mono` for the brand's mono), `--badge-text-transform`,
  // `--badge-letter-spacing`, `--badge-font-weight`
  const family = theme.token("--badge-font-family")
  // `mono` goes through Text's own mono face (its weights and zero tracking); a family is set as it is
  const mono = !fixed && typeof family === "string" && family.trim() === "mono"
  const face = typeof family === "string" && family.trim() && !mono ? { fontFamily: family.trim().replace(/^["']|["']$/g, "") } : null
  const transform = theme.token("--badge-text-transform")
  const tracking = theme.token("--badge-letter-spacing") != null ? theme.length("--badge-letter-spacing") : undefined
  const weight = theme.token("--badge-font-weight")
  // The label's size, its tokens `md`'s own (`--badge-label-size`) and the other sizes' with the size after them
  const step = LABEL[size]
  const labelToken = (name: string) => (size === "md" ? name : `${name}-${size}`)
  const labelFont = theme.length(labelToken("--badge-label-font-size"), step.fontSize)
  // A counter's count at its size, the capsule round it in the `md` counter's proportion
  const counterFont = COUNTER_FONT[size]
  const counterScale = counterFont / COUNTER.fontSize
  const height = counter ? COUNTER.height * counterScale : labelBadge ? theme.length(labelToken("--badge-label-size"), step.height) : theme.length(`--badge-size-${size}`, 20)
  const fontSize = counter ? counterFont : labelBadge ? labelFont : theme.length(`--badge-font-size-${size}`, 12)
  const lineHeight = labelBadge ? (labelFont * step.lineHeight) / step.fontSize : Math.round(fontSize * 1.34)
  // A symbol at the label's size: a 13pt SF symbol draws as a 15 Plex icon, as a 17pt one as 20
  const iconSize = counter ? counterFont : labelBadge ? Math.round((labelFont * 20) / 17) : theme.length(`--badge-icon-font-size-${size}`, 12)
  const gutter = theme.length(`--badge-gutter-${size}`, 6)
  // A capsule stays one when a large text size grows the badge
  const radius = pill || fixed ? 9999 : theme.length(`--badge-radius-${size}`, 4)
  const paddingHorizontal = counter
    ? COUNTER.padding * counterScale
    : labelBadge
      ? theme.length(labelToken("--badge-label-gutter"), step.padding)
      : pill
        ? gutter * theme.length("--control-gutter-pill-scaling", 1.25)
        : gutter
  const target = theme.isAndroid ? 48 : 44
  // A pressable badge (not a counter) leads somewhere: a button, with the drill-in chevron after its label
  const press = onPress != null && !counter
  const chevron = press && disclosure !== false
  // The cross takes touches 44 (48 on Android) around it, the platform's least target
  const slop = Math.max(0, (target - iconSize) / 2)
  const { ref: chevronRef, rtl } = useRTL<ComponentRef<typeof View>>()
  const androidGlass = useAndroidGlass("bar")
  // Android's clear gray over a light blur on the web: a line under the label (a photo's rim) goes soft
  const androidClear = useAndroidClear(labelBadge && quiet && material === "clear")
  // A badge's label scales with the text size up to 130%: past that it would crowd what it labels
  // The label's weight: the one asked for, else the platform's medium on a counter and a label, the badge's on the rest
  const labelWeight: FontWeightName = weightProp ?? (fixed ? "medium" : badgeWeight(weight))
  // The case asked for, by the reader's language rules
  const cased = (text: string) => (textCase === "lowercase" ? text.toLocaleLowerCase() : textCase === "uppercase" ? text.toLocaleUpperCase() : text)
  // Words in lower case sit lower than words with capitals in the same box: they rise by half what the capitals pass the
  // x-height, in the face the label is drawn in (a counter and a label keep the kit's face, not the brand badge's)
  const labelFamily = !fixed && face ? face.fontFamily : mono ? theme.monoFont.fontFamily : theme.font(labelWeight).fontFamily
  const lettersOf = { fontSize, fontFamily: typeof labelFamily === "string" ? labelFamily : undefined }
  const lowerShift = textCase === "lowercase" && !counter ? (theme.capHeight(lettersOf) - theme.xHeight(lettersOf)) / 2 : 0
  const label: TextProps = {
    weight: labelWeight,
    mono,
    numberOfLines: 1,
    maxFontSizeMultiplier: 1.3,
    color: colors.text,
    style: [
      { fontSize, lineHeight, flexShrink: 1 },
      // A counter's digits at its center to the pixel, on the web too
      counter ? CAP_CENTER : null,
      // A family of the brand's own is set with its weight: Text gives a weight as a family of its own where the fonts
      // come one per weight, which this family replaces
      fixed || !face ? null : { ...face, fontWeight: ({ regular: "400", medium: "500", semibold: "600", bold: "700" } as const)[labelWeight] },
      !fixed && textCase === "none" && (transform === "uppercase" || transform === "lowercase" || transform === "capitalize") ? { textTransform: transform } : null,
      // Lower case: the x-height's middle on the centre, not the capitals'
      lowerShift ? { transform: [{ translateY: -lowerShift }] } : null,
      !fixed && tracking != null ? { letterSpacing: tracking } : null,
    ],
  }
  // A pressable badge is one button: no cross of its own inside it
  const cross =
    onRemove && !press ? (
      <Pressable accessibilityRole="button" accessibilityLabel={removeLabel} hitSlop={slop} onPress={onRemove} style={({ pressed }) => [styles.remove, pressed ? styles.pressed : null]}>
        <CloseBold size={iconSize} color={colors.text} />
      </Pressable>
    ) : removable ? (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.remove}>
        <CloseBold size={iconSize} color={colors.text} />
      </View>
    ) : null
  // The list's drill-in chevron at the label's size (20 by a 17 label), its ink 4 after the label: the glyph keeps a
  // third of its box clear at each side, which the margins take back
  const chevronSize = (fontSize * 20) / 17
  const chevronMark = chevron ? (
    <View ref={chevronRef} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginHorizontal: -chevronSize / 3 }}>
      <Disclosure size={chevronSize} color={colors.text} style={mirrored(rtl)} />
    </View>
  ) : null
  // A label over a picture: iOS's glass under it (a colored one tinted, the quiet one clear when asked), Android's
  // bar-circle glass under a quiet one
  const quietGlass = labelBadge && quiet && material === "glass"
  // The quiet label's rim, a hairline (0.5) laid over its edge, so the label keeps its 10 from the ends
  const layer = iosGlass ? (
    <Glass pointerEvents="none" radius={radius} clear={material === "clear" && quiet} tint={quiet ? (material === "glass" ? labelGlassTint(theme) : undefined) : own.background} style={StyleSheet.absoluteFill} />
  ) : theme.isAndroid && quietGlass ? (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, androidGlass, { borderRadius: radius }]} />
  ) : labelBadge && colors.border ? (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 0.5, borderColor: colors.border, borderCurve: "continuous" }]} />
  ) : null
  // The light round the outline: white on a label in glass (over a picture), the label's ink elsewhere; the brand's
  // look under the badge's own
  const glintLook: BadgeGlint = typeof glint === "object" && glint ? glint : {}
  const glintNumber = (name: string) => {
    const value = parseFloat(String(theme.token(name) ?? ""))
    return Number.isFinite(value) ? value : undefined
  }
  const motionToken = String(theme.token("--badge-glint-motion") ?? "").trim()
  const glintMotion = glintLook.motion ?? (motionToken === "orbit" || motionToken === "spectrum" ? motionToken : "sweep")
  // A brand's spectrum: its colors in one token, split at the commas between them (not those inside rgb())
  const colorsToken = String(theme.token("--badge-glint-colors") ?? "")
    .split(/,(?![^(]*\))/)
    .map((each) => each.trim())
    .filter(Boolean)
  const light = glint ? (
    <Glint
      radius={radius}
      motion={glintMotion}
      color={glintLook.color ?? theme.color("--badge-glint-color", labelBadge && material !== "flat" ? "#ffffff" : colors.text)}
      width={glintLook.width ?? glintNumber("--badge-glint-width")}
      length={glintLook.length ?? glintNumber("--badge-glint-length")}
      duration={glintLook.duration ?? glintNumber("--badge-glint-duration")}
      pause={glintLook.pause ?? glintNumber("--badge-glint-pause")}
      glow={glintLook.glow}
      colors={glintLook.colors ?? (colorsToken.length > 0 ? colorsToken : undefined)}
    />
  ) : null
  const boxStyle = [
    styles.badge,
    // A least height: a large text size grows the badge rather than cutting its label
    {
      minHeight: height,
      minWidth: counter ? height : undefined,
      justifyContent: counter ? ("center" as const) : undefined,
      paddingHorizontal,
      borderRadius: radius,
      backgroundColor: iosGlass || (theme.isAndroid && quietGlass) ? "transparent" : colors.background,
    },
    androidClear,
    // The outline's line, 1 (a label's hairline rim is a layer of its own)
    colors.border && !labelBadge ? { borderWidth: 1, borderColor: colors.border } : null,
    // Around its center, as it grows in, pulses and shrinks away
    motion ? { transform: [{ scale: motion.scale }] } : null,
    style,
  ]
  const content = (
    <TextColorProvider value={colors.text}>
      <IconDefaultsProvider size={iconSize} color={colors.text}>
        {motion ? (
          <RollingCount motion={motion} label={label} />
        ) : (
          /* Text runs take the badge's type; a symbol beside them stays a symbol (`<Badge><Star />New</Badge>`), in a
             View over a glass or a rim: on the web the absolute layer paints over a bare (unpositioned) svg, never over a View */
          flattenChildren(children).map((child, index) =>
            typeof child === "string" || typeof child === "number" ? (
              <Text key={index} {...label}>
                {typeof child === "string" ? cased(child) : child}
              </Text>
            ) : layer ? (
              <View key={index}>{child}</View>
            ) : (
              child
            ),
          )
        )}
      </IconDefaultsProvider>
    </TextColorProvider>
  )
  if (press) {
    // Touches 44 (48) tall round it; iOS dims it as it is pressed, Android lays its label color over it at 10%
    const reach = Math.max(0, (target - height) / 2)
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={{ top: reach, bottom: reach, left: 4, right: 4 }}
        onPress={onPress}
        style={({ pressed }) => [boxStyle, theme.isIOS && pressed ? styles.iosPressed : null]}
      >
        {({ pressed }) => (
          <>
            {/* A browser takes no hitSlop: the touch area is a clear layer reaching as far round the badge */}
            {Platform.OS === "web" ? <View aria-hidden style={[styles.reach, { top: -reach, bottom: -reach }]} /> : null}
            {layer}
            {light}
            {theme.isAndroid && pressed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: withAlpha(colors.text, 0.1) }]} /> : null}
            {content}
            {chevronMark}
          </>
        )}
      </Pressable>
    )
  }
  const Root = motion ? Animated.View : View
  return (
    <Root testID={testID} style={boxStyle}>
      {layer}
      {light}
      {content}
      {cross}
    </Root>
  )
}

/** The characters of a count, those `hidden` keeping their place unseen. */
function spell(count: string, hidden: (index: number) => boolean) {
  return [...count].map((digit, index) => (
    <NativeText key={index} style={hidden(index) ? styles.unseen : null}>
      {digit}
    </NativeText>
  ))
}

/**
 * A count, and a change of it: over the first half of the change the label's width moves from the old count's to the
 * new one's, and the digits that changed roll (in from below and out above as the count rises, the other way as it
 * falls) and fade, while those that stayed stand still. A count of another length rolls whole.
 */
function RollingCount({ motion, label }: { motion: CountMotion; label: TextProps }) {
  const { count, from, up, change } = motion
  // The counts' widths as laid out: the one drawn, and while it rolls in the old one's to start from
  const [widths, setWidths] = useState<Record<string, number>>({})
  const measure = (of: string) => (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width
    setWidths((known) => (known[of] === width ? known : { ...(from != null && known[from] != null ? { [from]: known[from] } : null), [of]: width }))
  }
  if (from == null) {
    return (
      <Text {...label} onLayout={measure(count)}>
        {count}
      </Text>
    )
  }
  const same = [...count].map((digit, index) => from.length === count.length && from[index] === digit)
  const half = change.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] })
  const fromWidth = widths[from]
  const toWidth = widths[count]
  const width = fromWidth != null && toWidth != null ? change.interpolate({ inputRange: [0, 0.5, 1], outputRange: [fromWidth, toWidth, toWidth] }) : fromWidth
  return (
    <Animated.View style={[styles.roll, { width }]}>
      {/* The new count, unseen, holds the label's height (and is what a screen reader reads) */}
      <Text {...label} style={[label.style, styles.holder]}>
        {count}
      </Text>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View
          style={[styles.layer, { opacity: half, transform: [{ translateY: half.interpolate({ inputRange: [0, 1], outputRange: [up ? ROLL : -ROLL, 0] }) }] }]}
        >
          <Text {...label} onLayout={measure(count)}>
            {spell(count, (index) => same[index])}
          </Text>
        </Animated.View>
        {same.some(Boolean) ? (
          <View style={styles.layer}>
            <Text {...label}>{spell(count, (index) => !same[index])}</Text>
          </View>
        ) : null}
        <Animated.View
          style={[
            styles.layer,
            {
              opacity: half.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              transform: [{ translateY: half.interpolate({ inputRange: [0, 1], outputRange: [0, up ? -ROLL : ROLL] }) }],
            },
          ]}
        >
          <Text {...label}>{spell(from, (index) => !!same[index])}</Text>
        </Animated.View>
      </View>
    </Animated.View>
  )
}

/** A count's layers reach this far past the label each side, so a wider count is never cut to the label's width. */
const SPREAD = 100

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, maxWidth: "100%", borderCurve: "continuous" },
  remove: { marginEnd: -1, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  iosPressed: { opacity: 0.7 },
  reach: { position: "absolute", left: -4, right: -4 },
  roll: { alignItems: "center", justifyContent: "center" },
  holder: { opacity: 0 },
  layer: { position: "absolute", top: 0, bottom: 0, start: -SPREAD, end: -SPREAD, alignItems: "center", justifyContent: "center" },
  unseen: { color: "transparent" },
})
