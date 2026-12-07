import { useState, type ReactNode } from "react"
import { I18nManager, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import { useFocusRing } from "../../internal/focusRing"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { AvatarRingContext, AvatarSpacingContext } from "../Avatar/Avatar"
import { Text } from "../Text/Text"

/** A comment's state for its reader: something in it new, all of it read, or its thread resolved */
export type CommentPinTone = "new" | "read" | "resolved"

/** The pin's sharp corner, the one at its spot: corners of the picture, physical, as the spot is */
export type CommentPinCorner = "bottom-left" | "bottom-right" | "top-left" | "top-right"

/** What a pin opens into, hovered or focused (a pointer, a keyboard), or `expanded` */
export type CommentPinCard = {
  /** All the thread's people, over the rest */
  people?: ReactNode
  /** Who left it */
  author: string
  /** When, short ("2h") */
  time?: string
  /** The words, to three lines */
  text: string
  /** The replies, as you write them ("2 replies") */
  replies?: string
}

/** A pin's least size, as the web's `--comment-pin-size` (24 avatars in its padding); its press reaches a phone's touch size */
export const COMMENT_PIN = { size: 32 } as const

/** Where a pin turns so the box's edge does not cut it, as fractions of the box: past 90% across, above 6% down */
export const COMMENT_PIN_EDGE = { right: 0.9, top: 0.06 } as const

/** The sharp corner a spot takes: over the spot and to its right, turning under it or to its left near the box's edges */
export function commentPinCorner(x: number, y: number): CommentPinCorner {
  return `${y < COMMENT_PIN_EDGE.top ? "top" : "bottom"}-${x > COMMENT_PIN_EDGE.right ? "right" : "left"}`
}

export type CommentPinProps = {
  /** Its spot across the box it stands in (its parent), a fraction: 0 its left edge, 1 its right */
  x: number
  /** Its spot down the box, a fraction: 0 its top, 1 its bottom */
  y: number
  /** @default "read" */
  tone?: CommentPinTone
  /** The sharp corner; by default from the spot (`commentPinCorner`) */
  corner?: CommentPinCorner
  /** Its thread is open: the ring round it */
  selected?: boolean
  /** Another thread is open: it fades */
  dimmed?: boolean
  /** What it opens into, hovered or focused (not while it is selected: its thread is open beside it) */
  card?: CommentPinCard
  /** Opens its card without a pointer over it, as a phone shows it held */
  expanded?: boolean
  /** The box's own scale (a phone drawn smaller), which the pin undoes to keep its size */
  scale?: number
  /** Its name: who left it and what it says */
  accessibilityLabel: string
  /** A press opens its thread; with neither this nor `card` it is a mark only (the new comment's spot) */
  onPress?: () => void
  /** The thread's people, two and a count */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** The pin's measures and colors from Plex UI's `--comment-pin-*` tokens, as the web's */
function pinLook(theme: Theme, tone: CommentPinTone) {
  const fill = {
    new: [theme.color("--comment-pin-new-background", theme.color("--color-background-info-solid")), theme.color("--comment-pin-new-color", theme.color("--color-text-info-solid"))],
    read: [theme.color("--comment-pin-read-background", theme.colors.surface), theme.color("--comment-pin-read-color", theme.colors.text)],
    resolved: [theme.color("--comment-pin-resolved-background", theme.color("--color-background-secondary-solid")), theme.color("--comment-pin-resolved-color", theme.color("--color-text-secondary-solid"))],
  }[tone]
  const shadow = theme.token("--comment-pin-shadow") ?? theme.token("--shadow-300")
  return {
    background: fill[0],
    color: fill[1],
    // A mark, not a control: as small as on the web (a 24 avatar in its padding), its press reaching a phone's 44 or 48
    size: COMMENT_PIN.size,
    reach: theme.isAndroid ? 48 : 44,
    padding: theme.length("--comment-pin-padding", 4),
    people: theme.length("--comment-pin-people-spacing", -4),
    radius: theme.length("--comment-pin-radius", 16),
    shadow: typeof shadow === "string" ? shadow : undefined,
    dimmed: theme.length("--comment-pin-dimmed-opacity", 0.5),
    ring: { width: theme.length("--comment-pin-ring-width", 2), color: theme.color("--comment-pin-ring-color", theme.color("--color-ring-info")) },
    focus: theme.color("--color-ring", theme.colors.accent),
    card: {
      maxWidth: theme.length("--comment-pin-card-max-width", 320),
      padding: theme.length("--comment-pin-card-padding", 12),
      gap: theme.length("--comment-pin-card-gap", 4),
      lines: theme.length("--comment-pin-card-lines", 3),
      quiet: theme.length("--comment-pin-card-quiet-opacity", 0.7),
    },
  }
}

/**
 * The spot is physical (x from the box's left). The pin stands in a frame over its parent's whole box, its padding too,
 * so its spot is a fraction of the same box whichever corner is sharp, as a web pin's is, and the frame holds its place
 * among the box's other children. A phone in a right-to-left app whose layout swaps left and right reads `left` and a
 * left corner's radius as the start's, resolved by the direction where they stand, which a pin cannot know (a canvas
 * may set its own): there the frame is set left to right, where the left is the left, and the pin's own people and
 * words run right to left again inside it, its corners given that way round.
 */
const swapsSides = () => Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
const MIRRORED: Record<CommentPinCorner, CommentPinCorner> = { "bottom-left": "bottom-right", "bottom-right": "bottom-left", "top-left": "top-right", "top-right": "top-left" }

/** Corners of a radius with the sharp one square: the physical one, given the other way round in a right-to-left pin */
const cornersOf = (physicalCorner: CommentPinCorner, radius: number, rtl: boolean): ViewStyle => {
  const corner = rtl ? MIRRORED[physicalCorner] : physicalCorner
  return {
    borderTopLeftRadius: corner === "top-left" ? 0 : radius,
    borderTopRightRadius: corner === "top-right" ? 0 : radius,
    borderBottomLeftRadius: corner === "bottom-left" ? 0 : radius,
    borderBottomRightRadius: corner === "bottom-right" ? 0 : radius,
  }
}

/**
 * A comment left on a picture of a screen, as a design tool's: a drop with one sharp corner at the spot, holding the
 * thread's people, in the info fill while something in it is new to the reader, on the surface once read, muted once
 * resolved. A ring while its thread is open, faded while another's is. Hovered or focused (a pointer, a keyboard), or
 * `expanded`, it opens in place into its card. Its parent is the box its spot is a fraction of.
 */
export function CommentPin({
  x,
  y,
  tone = "read",
  corner: cornerProp,
  selected,
  dimmed,
  card,
  expanded,
  scale = 1,
  accessibilityLabel,
  onPress,
  children,
  style,
  testID,
}: CommentPinProps): ReactNode {
  const theme = useTheme()
  const focus = useFocusRing()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const look = pinLook(theme, tone)
  const corner = cornerProp ?? commentPinCorner(x, y)
  const [down, across] = corner.split("-") as ["top" | "bottom", "left" | "right"]
  const opened = !!card && !selected && (expanded || hovered || focused)
  // Closed, its size: open, it is never smaller, so a pointer on its people stays on it as the card shows (a short card
  // narrower than the people would leave the pointer outside, and close again)
  const [footprint, setFootprint] = useState<{ width: number; height: number } | null>(null)
  const measure = (event: LayoutChangeEvent) => {
    if (opened) return
    const { width, height } = event.nativeEvent.layout
    if (width !== footprint?.width || height !== footprint?.height) setFootprint({ width, height })
  }

  // The sharp corner on the spot: the pin's edges from the box's, no measuring (in a frame set left to right where a
  // phone swaps the sides)
  const swapped = swapsSides()
  const place: ViewStyle = {
    position: "absolute",
    ...(across === "left" ? { left: `${x * 100}%` } : { right: `${(1 - x) * 100}%` }),
    ...(down === "top" ? { top: `${y * 100}%` } : { bottom: `${(1 - y) * 100}%` }),
    ...(scale !== 1 ? { transform: [{ scale: 1 / scale }], transformOrigin: `${across} ${down}` } : null),
  }
  const surface: ViewStyle = {
    minWidth: look.size,
    minHeight: look.size,
    padding: look.padding,
    backgroundColor: look.background,
    boxShadow: look.shadow,
    flexDirection: "row",
    alignItems: "center",
    ...(opened ? { maxWidth: Math.max(look.card.maxWidth, footprint?.width ?? 0), minWidth: Math.max(look.size, footprint?.width ?? 0), minHeight: Math.max(look.size, footprint?.height ?? 0) } : null),
    ...cornersOf(corner, look.radius, swapped),
    ...(swapped ? { direction: "rtl" as const } : null),
  }
  const quiet = { color: look.color, opacity: look.card.quiet }
  // Open, the people stay, hidden beside the card: a press that began on them as the card opened under the pointer
  // still ends on the pin
  const people = <View style={opened ? styles.hidden : styles.people}>{children}</View>
  const content = opened ? (
    <View style={{ padding: look.card.padding, gap: look.card.gap, alignItems: "flex-start", flexShrink: 1 }}>
      {card.people}
      <Text size="xs" style={{ color: look.color }}>
        <Text size="xs" weight="semibold" style={{ color: look.color }}>
          {card.author}
        </Text>
        {card.time != null ? <Text size="xs" style={quiet}>{` ${card.time}`}</Text> : null}
      </Text>
      <Text size="xs" numberOfLines={look.card.lines} style={{ color: look.color }}>
        {card.text}
      </Text>
      {card.replies != null ? (
        <Text size="xs" style={quiet}>
          {card.replies}
        </Text>
      ) : null}
    </View>
  ) : null
  // The open thread's ring close round it, keeping to its corners, the sharp one too; a keyboard's focus outside it
  const ring = (width: number, color: string, gap: number) => (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { margin: -(width + gap), borderWidth: width, borderColor: color }, cornersOf(corner, look.radius + width + gap, swapped)]}
    />
  )
  // The people's rings are the pin's fill, which they stand in; they overlap by a step, as a design tool's pins
  const shown = (
    <AvatarRingContext.Provider value={look.background}>
      <AvatarSpacingContext.Provider value={look.people}>
        {people}
        {content}
        {selected ? ring(look.ring.width, look.ring.color, 0) : null}
        {focus.shown ? ring(2, look.focus, 2) : null}
      </AvatarSpacingContext.Provider>
    </AvatarRingContext.Provider>
  )

  // The caller's stacking, else over the others while open
  const stacking = StyleSheet.flatten(style)?.zIndex ?? (opened ? 1 : undefined)
  const framed = (pin: ReactNode) => (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, swapped ? { direction: "ltr" } : null, { zIndex: stacking }]}>
      {pin}
    </View>
  )
  if (!onPress && !card)
    return framed(
      <View role="img" accessibilityLabel={accessibilityLabel} testID={testID} style={[place, surface, dimmed ? { opacity: look.dimmed } : null, style]}>
        {shown}
      </View>,
    )
  return framed(
    <View style={[place, style]} pointerEvents="box-none" onLayout={measure}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: !!selected, expanded: card ? opened : undefined }}
        onPress={onPress}
        onPressIn={focus.pressIn}
        hitSlop={Math.max(0, (look.reach - look.size) / 2)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onFocus={(event) => {
          focus.onFocus(event as never)
          setFocused(true)
        }}
        onBlur={() => {
          focus.onBlur()
          setFocused(false)
        }}
        testID={testID}
        style={[surface, dimmed && !opened ? { opacity: look.dimmed } : null, Platform.OS === "web" ? ({ cursor: "pointer" } as ViewStyle) : null]}
      >
        {shown}
      </Pressable>
    </View>,
  )
}

const styles = StyleSheet.create({
  people: { flexDirection: "row", alignItems: "center" },
  hidden: { display: "none" },
})
