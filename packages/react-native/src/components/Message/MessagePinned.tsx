import { useId, type ReactNode } from "react"
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg"
import { textOf } from "../../internal/children"
import { Glass } from "../../internal/Glass"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { Text, textColor, textStyle } from "../Text/Text"
import { baselineIn } from "./baseline"

export type MessagePinnedProps = {
  /** The pinned message's words, on one line cut at its end. */
  children: ReactNode
  /** The title over them. @default "Pinned Message" */
  title?: ReactNode
  /** How many messages are pinned: the stripe at the start draws one segment each. @default 1 */
  count?: number
  /** Which of them shows, 0 the first pinned (the stripe's top segment), drawn solid. @default the last, `count - 1` */
  index?: number
  /** A press on it: the app takes the conversation to the message (and shows the one pinned before it next). */
  onPress?: () => void
  /** The list button at the end, for several pinned messages: the app shows them all. */
  onList?: () => void
  /** The list button's name for assistive technologies. @default "All Pinned Messages" */
  listLabel?: string
  /** The close button at the end, for one pinned message, where there is no list button: the app unpins or hides it. */
  onClose?: () => void
  /** The close button's name for assistive technologies. @default "Unpin" */
  closeLabel?: string
  /** Test id; the end buttons are testID-list and testID-close. */
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The messenger's pinned message under a conversation's bar, from its code and measured at 3x on an iPhone of 430: a
 * glass capsule 50 tall (in a Toolbar.Row: 16 from the screen's sides and 10 under the bar), the stripe 2 wide at 18
 * in, the title (15 medium) and the words (15 regular) 30 in with their baselines 20 and 39 under the top, the list
 * button a box of 24 at 18 from the end and 13 under the top, the close button's cross 12 at 21 from the end and 19
 * under the top; the words end 8 before a button, 18 before the end without one. Android's is a surface card with
 * corners of 16, 16 from the screen's sides.
 */
export const MESSAGE_PINNED = { height: 50, stripe: 18, text: 30, titleBaseline: 20, lineBaseline: 39, end: 18, list: 24, listTop: 13, close: 12, closeEnd: 21, closeTop: 19, gap: 8, radius: 25, androidRadius: 16 } as const

/**
 * The messenger's stripe (its navigation stripe): a segment 2 wide for each pinned message, 2 apart, as tall as 36
 * shares among them but never under 8; the one shown solid and the others at half. The one shown keeps to the
 * middle while those before and after it fill the stripe, and the stripe fades out over its top and bottom 7.
 */
const STRIPE = { width: 2, inset: 7, min: 8, spacing: 2, others: 0.5 } as const

/** The segments' places in a stripe of `height`, as the messenger lays them out. */
export function pinnedStripe(height: number, count: number, index: number) {
  const available = height - STRIPE.inset * 2
  const segment = Math.max((available - STRIPE.spacing * count + STRIPE.spacing) / count, STRIPE.min)
  const all = count * segment + Math.max(0, count - 1) * STRIPE.spacing
  // Nearly fitting, the segments take 2 of the fade at each end
  const inset = all > available && all - 2 <= available ? STRIPE.inset - 2 : STRIPE.inset
  const before = index * (segment + STRIPE.spacing)
  const after = all - before - segment
  const scale = PixelRatio.get()
  let offset = Math.floor(((height - segment) / 2) * scale) / scale
  if (offset - before > inset) offset = before + inset
  if (offset + segment + after < height - inset) offset = height - inset - (segment + after)
  const segments: { y: number; height: number; current: boolean }[] = []
  for (let each = 0; each < count; each++) {
    const y = offset + (each - index) * (segment + STRIPE.spacing)
    if (y + segment <= 0 || y > height) continue
    segments.push({ y, height: segment, current: each === index })
  }
  return segments
}

/**
 * A pinned message over a conversation, as the messenger shows it under its bar: a capsule with a stripe at its
 * start (a segment for each pinned message, the one shown solid), a title over the message's words on one line, and
 * a button at the end, the list of them all for several and a cross for one. On iOS the capsule is glass and its
 * words, stripe and buttons the label's color; on Android a Material surface, the stripe and title in the primary.
 * Put it in a `Toolbar.Row` of the conversation's bar, where the bar's room takes it in.
 */
export function MessagePinned({
  children,
  title = "Pinned Message",
  count = 1,
  index,
  onPress,
  onList,
  listLabel = "All Pinned Messages",
  onClose,
  closeLabel = "Unpin",
  testID,
  style,
}: MessagePinnedProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = MESSAGE_PINNED
  const total = Math.max(1, Math.round(count))
  const shown = Math.max(0, Math.min(total - 1, Math.round(index ?? total - 1)))
  const ink = textColor(theme, "primary")
  const accent = android ? theme.material.primary : ink
  const control = android ? theme.material.onSurfaceVariant : ink
  const { fontSize = 15, lineHeight = 20 } = textStyle(theme, { variant: "subheadline" })
  const top = (baseline: number) => baseline - baselineIn(lineHeight, fontSize)
  const end = onList ? "list" : onClose ? "close" : null
  const room = end === "list" ? m.end + m.list + m.gap : end === "close" ? m.closeEnd + m.close + m.gap : m.end
  const label = [textOf(title), textOf(children)].filter(Boolean).join(", ")
  const content = (
    <>
      <Stripe count={total} index={shown} color={accent} />
      <View pointerEvents="none" style={[styles.words, { start: m.text, end: room }]}>
        <Text variant="subheadline" weight="medium" numberOfLines={1} color={android ? accent : ink} style={[styles.line, { top: top(m.titleBaseline) }]}>
          {title}
        </Text>
        <Text variant="subheadline" numberOfLines={1} color={ink} style={[styles.line, { top: top(m.lineBaseline) }]}>
          {children}
        </Text>
      </View>
    </>
  )
  const body = (
    <View style={styles.fill}>
      <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={label || undefined}
        accessible
        disabled={!onPress}
        onPress={onPress}
        testID={testID ? `${testID}-message` : undefined}
        style={styles.fill}
      >
        {content}
      </Pressable>
      {end === "list" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listLabel}
          onPress={onList}
          hitSlop={8}
          testID={testID ? `${testID}-list` : undefined}
          style={[styles.button, { end: m.end, top: m.listTop, width: m.list, height: m.list }]}
        >
          <ListGlyph color={control} />
        </Pressable>
      ) : end === "close" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          hitSlop={8}
          testID={testID ? `${testID}-close` : undefined}
          style={[styles.button, { end: m.closeEnd, top: m.closeTop, width: m.close, height: m.close }]}
        >
          <CloseGlyph color={control} />
        </Pressable>
      ) : null}
    </View>
  )
  if (android) {
    return (
      <View testID={testID} style={[styles.root, styles.android, { height: m.height, borderRadius: m.androidRadius, backgroundColor: theme.material.surfaceContainerHigh }, style]}>
        {body}
      </View>
    )
  }
  return (
    <Glass testID={testID} radius={m.radius} interactive={!!onPress} refract style={[styles.root, { height: m.height }, style]}>
      {body}
    </Glass>
  )
}
MessagePinned.displayName = "Message.Pinned"

/** The stripe, its segments filled through the fade at its ends (a gradient over the stripe's height, as its mask). */
function Stripe({ count, index, color }: { count: number; index: number; color: string }) {
  const height = MESSAGE_PINNED.height
  const id = `pinned${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const fade = STRIPE.inset / height
  const gradient = (name: string, opacity: number) => (
    <LinearGradient id={name} x1="0" y1="0" x2="0" y2={String(height)} gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={color} stopOpacity={0} />
      <Stop offset={String(fade)} stopColor={color} stopOpacity={opacity} />
      <Stop offset={String(1 - fade)} stopColor={color} stopOpacity={opacity} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </LinearGradient>
  )
  return (
    <Svg width={STRIPE.width} height={height} pointerEvents="none" style={[styles.stripe, { start: MESSAGE_PINNED.stripe }]}>
      <Defs>
        {gradient(`${id}shown`, 1)}
        {gradient(`${id}other`, STRIPE.others)}
      </Defs>
      {pinnedStripe(height, count, index).map((segment) => (
        <Rect
          key={segment.y}
          x={0}
          y={segment.y}
          width={STRIPE.width}
          height={segment.height}
          rx={STRIPE.width / 2}
          fill={`url(#${id}${segment.current ? "shown" : "other"})`}
        />
      ))}
    </Svg>
  )
}

/**
 * The list's glyph in a box of 24, as the messenger's (measured at 3x): three lines 1.33 thick, 4 apart, the last the
 * longest, and a push pin standing beside them.
 */
function ListGlyph({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 10H9.5M3 14H9M3 18H13.5M16.5 14V18M12.33 4H20.67V5L18.5 7.17V9.17C18.5 10.2 21.33 10.9 21.33 13V14H11.67V13C11.67 10.9 14.5 10.2 14.5 9.17V7.17L12.33 5Z"
        stroke={color}
        strokeWidth={4 / 3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

/** The close glyph: a cross of 12, its strokes 1.33 with round ends, 1 in from the box's corners, as the messenger's. */
function CloseGlyph({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 12 12" fill="none">
      <Path d="M1 1L11 11M11 1L1 11" stroke={color} strokeWidth={4 / 3} strokeLinecap="round" />
    </Svg>
  )
}

const styles = StyleSheet.create({
  root: { alignSelf: "stretch", overflow: "hidden" },
  // Material's margin from the screen's sides, past the bar's own gutter of 4 (a plain bar's)
  android: { marginHorizontal: 12 },
  fill: { flex: 1 },
  stripe: { position: "absolute", top: 0 },
  words: { position: "absolute", top: 0, bottom: 0 },
  line: { position: "absolute", start: 0, end: 0 },
  button: { position: "absolute", alignItems: "center", justifyContent: "center" },
})
