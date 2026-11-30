import { type ComponentRef, type ReactNode } from "react"
import {
  StyleSheet,
  View,
  type AccessibilityProps,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import Svg, { Path } from "react-native-svg"
import ExclamationMarkCircleFilled from "../../icons/plex/ExclamationMarkCircleFilled"
import { flattenChildren } from "../../internal/children"
import { useRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { ContextMenu } from "../ContextMenu/ContextMenu"
import { Text, TextColorProvider, textColor } from "../Text/Text"

export type MessageDirection = "incoming" | "outgoing"

/** A message's place in a run of messages from one sender, close in time. */
export type MessageGroup = "single" | "first" | "middle" | "last"

export type MessageProps = {
  /** `outgoing` stands at the trailing side in the sender's color; `incoming` at the leading side in gray. @default "incoming" */
  direction?: MessageDirection
  /**
   * Its place in a run from one sender: messages of a run stand close (4 on iOS, 2 on Android), runs further apart
   * (10, 16). On iOS the last of a run (or a single one) has the tail; on Android the corners on the sender's side
   * between messages of a run are small. @default "single"
   */
  group?: MessageGroup
  /** The text, or any content of the bubble (a `Text`, an `Image` with `media`). */
  children?: ReactNode
  /** A line under the bubble: the app's words, such as "Delivered", "Seen" or "Read 09:41". */
  status?: ReactNode
  /**
   * Not sent: iOS draws a red exclamation mark beside the bubble that calls `onRetry`; Android makes the bubble a
   * press that calls it. The status line turns red (`status`, "Not Delivered" when unset).
   */
  failed?: boolean
  onRetry?: () => void
  /** The name of the retry for assistive technologies: iOS's mark's label, the hint of Android's bubble. @default "Try Again" */
  retryLabel?: string
  /** The sender's name over the bubble, the first of a run in a group chat. */
  author?: ReactNode
  /** A photo or a GIF: the content fills the bubble's shape, with no padding, fill or tail. */
  media?: boolean
  onPress?: (event: GestureResponderEvent) => void
  onLongPress?: (event: GestureResponderEvent) => void
  /**
   * The items of the bubble's context menu (`ContextMenu.Item`, `ContextMenu.Separator`): a touch and hold lifts the
   * bubble, tail and all, as Messages does.
   */
  menu?: ReactNode
  /**
   * A row of reactions over the lifted bubble, with its `menu` (`ContextMenu.AccessoryItem`s, More last): Tapback's
   * capsule on iOS, a popup card on Android. A press of one closes the menu.
   */
  reactions?: ReactNode
  /** The reactions bar's name for assistive technologies. @default "Reactions" */
  reactionsLabel?: string
  menuOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
  style?: StyleProp<ViewStyle>
  /** Style of the bubble. */
  bubbleStyle?: StyleProp<ViewStyle>
  testID?: string
} & Pick<AccessibilityProps, "accessibilityLabel" | "accessibilityHint">

type Metrics = {
  gutter: number
  maxWidth: number
  radius: number
  joinRadius: number
  padX: number
  padY: number
  fontSize: number
  lineHeight: number
  gap: number
  groupGap: number
  statusTop: number
  statusInset: number
  tail: boolean
}

/**
 * iOS 27.2's Messages measured at 3x: a capsule with continuous corners, radius 20 (40.33 tall in one line: SF's
 * natural line of 20.29 and 10 a side), 15 in at the sides, at most 280 on a 402 screen (75.7% of the row between its
 * 16 insets); 4 between the bubbles of a run, 10 between runs; the status 6 under the body, ending 21 in from its
 * side. Google Messages (Material 3) on Android: radius 20 and 4 between the bubbles of a run on the sender's side,
 * 16/24 text 16 and 8 in, 2 between bubbles of a run, 16 between runs, 8 from the sides, at most 82% of the row.
 */
function metrics(theme: Theme): Metrics {
  const ios = !theme.isAndroid
  return {
    gutter: theme.length("--message-gutter", ios ? 16 : 8),
    maxWidth: theme.length("--message-max-width", ios ? 75.7 : 82),
    radius: theme.length("--message-radius", 20),
    joinRadius: theme.length("--message-join-radius", 4),
    padX: theme.length("--message-padding-inline", ios ? 15 : 16),
    padY: theme.length("--message-padding-block", ios ? 10 : 8),
    fontSize: theme.length("--message-font-size", ios ? 17 : 16),
    lineHeight: theme.length("--message-line-height", ios ? 20.33 : 24),
    gap: theme.length("--message-gap", ios ? 4 : 2),
    groupGap: theme.length("--message-group-gap", ios ? 10 : 16),
    statusTop: ios ? 6 : 4,
    statusInset: ios ? 21 : 16,
    tail: ios,
  }
}

/**
 * The bubble's colors: outgoing in the accent with its on color on iOS (a brand sets `--message-outgoing-background`
 * and `--message-outgoing-color`), Material's primary container under the body text on Android; incoming the
 * Messages gray (233,233,235 / 38,38,41 measured) on iOS, the surface container on Android (Google Messages:
 * 241,240,247 / 47,48,54).
 */
export function messageColors(theme: Theme, direction: MessageDirection): { background: string; color: string } {
  const dark = theme.scheme === "dark"
  if (direction === "outgoing") {
    return {
      background: theme.color("--message-outgoing-background", theme.isAndroid ? theme.material.primaryContainer : theme.colors.accent),
      color: theme.color("--message-outgoing-color", theme.isAndroid ? theme.material.onSurface : theme.color("--color-text-accent-solid", "#ffffff")),
    }
  }
  return {
    background: theme.color(
      "--message-incoming-background",
      theme.isAndroid
        ? dark
          ? theme.material.surfaceContainerHigh
          : theme.material.surfaceContainer
        : dark
          ? "rgb(38, 38, 41)"
          : "rgb(233, 233, 235)",
    ),
    color: theme.color("--message-incoming-color", theme.isAndroid ? theme.material.onSurface : theme.colors.text),
  }
}

/**
 * The iOS tail, traced from Messages at 3x and fitted with cubic Béziers (0.11 at most off the trace): a hook under
 * the body's bottom corner on the sender's side, 6.78 below the body, its tip 8 in from the side. x runs from the
 * leading side, y from the body's bottom; the path closes inside the body.
 */
const TAIL = [
  [7.92, -4.16],
  [10.04, -2.18, 10.33, -0.95, 10.33, 0.1],
  [10.33, 4.25, 6.04, 6.29, 9.3, 6.78],
  [13.06, 6.22, 19.54, 0.62, 21.33, 0.17],
] as const
const TAIL_WIDTH = 22
const TAIL_TOP = 6
const TAIL_BOTTOM = 7

function tailPath(mirror: boolean): string {
  const x = (value: number) => (mirror ? TAIL_WIDTH - value : value)
  const [start, ...curves] = TAIL
  const pair = (px: number, py: number) => `${+x(px).toFixed(2)} ${py}`
  return [
    `M ${pair(start[0], start[1])}`,
    ...curves.map((c) => `C ${pair(c[0], c[1])} ${pair(c[2], c[3])} ${pair(c[4], c[5])}`),
    `L ${pair(21.8, 0)} L ${pair(21.8, -TAIL_TOP)} L ${pair(12, -TAIL_TOP)} Z`,
  ].join(" ")
}

const TAIL_LEFT = tailPath(false)
const TAIL_RIGHT = tailPath(true)

/**
 * Whether there are words among the content, fragments opened (`<>Hello</>`): a phone draws no words outside a text,
 * so content with any is set in a text, inline text and all.
 */
const hasWords = (content: ReactNode) => flattenChildren(content).some((part) => typeof part === "string" || typeof part === "number")

type BubbleProps = {
  direction: MessageDirection
  group: MessageGroup
  media: boolean
  children?: ReactNode
  onPress?: (event: GestureResponderEvent) => void
  onLongPress?: (event: GestureResponderEvent) => void
  style?: StyleProp<ViewStyle>
  testID?: string
} & Pick<AccessibilityProps, "accessibilityLabel" | "accessibilityHint" | "accessibilityRole">

/** The bubble alone: what a touch and hold lifts for the context menu, drawn again from its props. */
function Bubble({ direction, group, media, children, onPress, onLongPress, style, testID, ...a11y }: BubbleProps) {
  const theme = useTheme()
  const m = metrics(theme)
  const colors = messageColors(theme, direction)
  const outgoing = direction === "outgoing"
  const tail = m.tail && !media && (group === "single" || group === "last")
  // Android rounds the corners between the bubbles of a run less, on the sender's side
  const joinTop = theme.isAndroid && (group === "middle" || group === "last")
  const joinBottom = theme.isAndroid && (group === "first" || group === "middle")
  const corner = (join: boolean) => (join ? m.joinRadius : m.radius)
  const corners: ViewStyle = outgoing
    ? { borderTopEndRadius: corner(joinTop), borderBottomEndRadius: corner(joinBottom), borderTopStartRadius: m.radius, borderBottomStartRadius: m.radius }
    : { borderTopStartRadius: corner(joinTop), borderBottomStartRadius: corner(joinBottom), borderTopEndRadius: m.radius, borderBottomEndRadius: m.radius }
  // Words, with any inline text among them (`Hello {name ?? null}`, a bold word), are set in the bubble's text, as a
  // phone draws no words outside a text; content of its own (a photo) stands as it is. A Text inside takes the
  // bubble's color unless it sets its own
  const words = hasWords(children)
  // The tail stands at the sender's side: the start of the line when incoming, which is the right in a right-to-left
  // layout (a phone's, or the web's CSS direction), so the hook is drawn the other way round there
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const left = outgoing === rtl
  const body = (
    <View
      ref={ref}
      style={[
        styles.bubble,
        corners,
        media ? styles.media : { backgroundColor: colors.background, paddingHorizontal: m.padX, paddingVertical: m.padY },
        style,
      ]}
    >
      <TextColorProvider value={colors.color}>
        {words ? <Text style={{ fontSize: m.fontSize, lineHeight: m.lineHeight, color: colors.color }}>{children}</Text> : children}
      </TextColorProvider>
      {tail ? (
        <Svg
          pointerEvents="none"
          width={TAIL_WIDTH}
          height={TAIL_TOP + TAIL_BOTTOM}
          viewBox={`0 ${-TAIL_TOP} ${TAIL_WIDTH} ${TAIL_TOP + TAIL_BOTTOM}`}
          style={[styles.tail, outgoing ? { end: 0 } : { start: 0 }]}
        >
          <Path d={left ? TAIL_LEFT : TAIL_RIGHT} fill={colors.background} />
        </Svg>
      ) : null}
    </View>
  )
  if (!onPress && !onLongPress) {
    // A bubble with a name of its own (a photo's) is one element for a screen reader, an image when it is a photo
    const named = a11y.accessibilityLabel != null
    return (
      <View
        testID={testID}
        {...a11y}
        accessible={named || undefined}
        accessibilityRole={a11y.accessibilityRole ?? (named && media ? "image" : undefined)}
        style={styles.bubbleBox}
      >
        {body}
      </View>
    )
  }
  return (
    <Pressable testID={testID} {...a11y} onPress={onPress} onLongPress={onLongPress} style={styles.bubbleBox}>
      {body}
    </Pressable>
  )
}

/**
 * A chat message as iOS 27's Messages and Google Messages draw it: a bubble at the trailing side in the sender's
 * color (outgoing) or at the leading side in gray (incoming). On iOS the bubble is a capsule of radius 20 and the last
 * of a run has the tail; on Android Material's rounded bubble with small corners between the messages of a run. A
 * status under it ("Delivered", "Seen"), a failed send with a retry, the author's name over it, a photo, and the
 * bubble's context menu. A run's spacing comes with `group`; `Message.Time` and `Message.System` stand between them.
 */
function MessageRoot({
  direction = "incoming",
  group = "single",
  children,
  status,
  failed = false,
  onRetry,
  retryLabel = "Try Again",
  author,
  media = false,
  onPress,
  onLongPress,
  menu,
  reactions,
  reactionsLabel = "Reactions",
  menuOpen,
  onMenuOpenChange,
  style,
  bubbleStyle,
  testID,
  accessibilityLabel,
  accessibilityHint,
}: MessageProps) {
  const theme = useTheme()
  const m = metrics(theme)
  const outgoing = direction === "outgoing"
  const end = group === "single" || group === "last"
  const danger = theme.colors.textDanger
  // Android retries with a press on the bubble, Google Messages' "Tap to try again"
  const retries = failed && theme.isAndroid && onRetry != null && !onPress
  const press = retries ? () => onRetry() : onPress
  const bubble = (
    <Bubble
      direction={direction}
      group={group}
      media={media}
      onPress={press}
      onLongPress={onLongPress}
      style={[{ maxWidth: "100%" }, bubbleStyle]}
      testID={testID ? `${testID}-bubble` : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint ?? (retries ? retryLabel : undefined)}
      accessibilityRole={retries ? "button" : undefined}
    >
      {children}
    </Bubble>
  )
  const lifted =
    menu != null ? (
      <ContextMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
        <ContextMenu.Trigger shape="element" radius={m.radius}>
          {bubble}
        </ContextMenu.Trigger>
        {reactions != null ? (
          <ContextMenu.Accessory accessibilityLabel={reactionsLabel} testID={testID ? `${testID}-reactions` : undefined}>
            {reactions}
          </ContextMenu.Accessory>
        ) : null}
        <ContextMenu.Content>{menu}</ContextMenu.Content>
      </ContextMenu>
    ) : (
      bubble
    )
  // iOS 27's red exclamation mark beside a message not sent, a button that retries
  const mark =
    failed && !theme.isAndroid ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={retryLabel}
        onPress={onRetry}
        disabled={!onRetry}
        hitSlop={10}
        style={styles.mark}
        testID={testID ? `${testID}-retry` : undefined}
      >
        <ExclamationMarkCircleFilled size={MARK} color={danger} />
      </Pressable>
    ) : null
  const statusContent = status ?? (failed ? "Not Delivered" : null)
  // The status and the author's name: words in the caption's text, a Text of the app's own in its color
  const caption = (content: ReactNode, color: string) => (
    <TextColorProvider value={color}>
      {hasWords(content) ? (
        <Text variant={theme.isAndroid ? "caption1" : "caption2"} weight={theme.isAndroid ? "regular" : "semibold"} style={{ color }}>
          {content}
        </Text>
      ) : (
        content
      )}
    </TextColorProvider>
  )
  const statusColor = failed ? danger : theme.isAndroid ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  // The status stands under the bubble's body, in from its side; a mark beside the bubble moves it in with the body
  const inset = m.statusInset + (mark ? MARK + MARK_GAP : 0)
  return (
    <View
      testID={testID}
      style={[
        styles.row,
        { paddingHorizontal: m.gutter, marginBottom: end ? m.groupGap : m.gap, alignItems: outgoing ? "flex-end" : "flex-start" },
        style,
      ]}
    >
      {author != null ? (
        <View style={{ paddingHorizontal: m.padX, marginBottom: theme.isAndroid ? 4 : 2 }}>
          {caption(author, theme.isAndroid ? theme.material.onSurfaceVariant : textColor(theme, "secondary"))}
        </View>
      ) : null}
      <View style={[styles.line, { maxWidth: `${m.maxWidth}%` }, outgoing ? styles.lineOutgoing : null]}>
        <View style={styles.bubbleSlot}>{lifted}</View>
        {mark}
      </View>
      {statusContent != null && statusContent !== false ? (
        <View style={[styles.status, { marginTop: m.statusTop }, outgoing ? { paddingEnd: inset } : { paddingStart: inset }]}>
          {theme.isAndroid && failed ? <ExclamationMarkCircleFilled size={16} color={danger} style={styles.statusMark} /> : null}
          {caption(statusContent, statusColor)}
        </View>
      ) : null}
    </View>
  )
}
MessageRoot.displayName = "Message"

/** The exclamation mark of a failed message on iOS, and its gap from the bubble. */
const MARK = 22
const MARK_GAP = 8

export type MessageTimeProps = {
  /** The day, semibold on iOS: "Today", "Mon", "Mar 3". */
  day?: ReactNode
  /** The time after it, regular: "09:41". */
  time?: ReactNode
  /** Any content instead of `day` and `time`. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * The time between messages, centered: on iOS 27 the day semibold and the time regular in 11 of the secondary label
 * ("Today 09:41"); on Android Google Messages' 12 in the variant gray.
 */
function MessageTime({ day, time, children, style, testID }: MessageTimeProps) {
  const theme = useTheme()
  const color = theme.isAndroid ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  const variant = theme.isAndroid ? "caption1" : "caption2"
  return (
    <View testID={testID} accessibilityRole="header" style={[styles.center, theme.isAndroid ? styles.centerAndroid : styles.centerIOS, style]}>
      <Text variant={variant} weight="regular" align="center" style={{ color }}>
        {children ?? (
          <>
            {day != null ? <Text variant={variant} weight={theme.isAndroid ? "medium" : "semibold"} style={{ color }}>{day}</Text> : null}
            {day != null && time != null ? " " : null}
            {time}
          </>
        )}
      </Text>
    </View>
  )
}
MessageTime.displayName = "Message.Time"

export type MessageSystemProps = {
  /** The line: "You're connected", "Message deleted", a notice about the conversation. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** A quiet line between messages, centered in the secondary gray: what happened in the conversation, not a message. */
function MessageSystem({ children, style, testID }: MessageSystemProps) {
  const theme = useTheme()
  const color = theme.isAndroid ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  // Words, with any inline text among them, are set in the line's text; a Text of its own takes its color
  const words = hasWords(children)
  return (
    <View testID={testID} style={[styles.center, theme.isAndroid ? styles.centerAndroid : styles.centerIOS, styles.system, style]}>
      <TextColorProvider value={color}>
        {words ? (
          <Text variant={theme.isAndroid ? "caption1" : "caption2"} weight="regular" align="center" style={{ color }}>
            {children}
          </Text>
        ) : (
          children
        )}
      </TextColorProvider>
    </View>
  )
}
MessageSystem.displayName = "Message.System"

export const Message = Object.assign(MessageRoot, { Time: MessageTime, System: MessageSystem })

const styles = StyleSheet.create({
  row: { alignSelf: "stretch" },
  line: { flexDirection: "row", alignItems: "center" },
  lineOutgoing: { justifyContent: "flex-end" },
  bubbleSlot: { flexShrink: 1, minWidth: 0 },
  bubbleBox: { flexShrink: 1 },
  bubble: { borderCurve: "continuous", alignSelf: "flex-start" },
  media: { overflow: "hidden" },
  tail: { position: "absolute", bottom: -TAIL_BOTTOM },
  mark: { marginStart: MARK_GAP },
  status: { flexDirection: "row", alignItems: "center" },
  statusMark: { marginEnd: 4 },
  center: { alignSelf: "stretch", alignItems: "center" },
  centerIOS: { marginTop: 4, marginBottom: 7, paddingHorizontal: 22 },
  centerAndroid: { marginTop: 8, marginBottom: 8, paddingHorizontal: 16 },
  system: {},
})
