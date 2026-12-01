import { cloneElement, createContext, isValidElement, useContext, useState, type ReactElement, type ReactNode } from "react"
import { Platform, StyleSheet, View, type GestureResponderEvent, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import Svg, { Path } from "react-native-svg"
import PinFilled from "../../icons/plex/PinFilled"
import SoundOffSpeaker from "../../icons/plex/SoundOffSpeaker"
import { flattenChildren, textOf } from "../../internal/children"
import { Pressable } from "../../internal/Pressable"
import { useRipple } from "../../internal/ripple"
import { holdProps } from "../../internal/row"
import { controlHighlight } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Avatar } from "../Avatar/Avatar"
import { RowHighlight } from "../List/List"
import { MessageClock } from "../Message/Message"
import { Text } from "../Text/Text"

/** The state of the last message when it is the reader's own: a clock while it sends, one check, two, a red mark. */
export type ConversationStatus = "sending" | "sent" | "read" | "failed"

/**
 * The measures of a conversation's row. iOS as the messenger's open-source chat list draws it at the default text
 * size: a row of 76 (two lines of the preview always kept, so every row is as tall); the picture 60, 16 from the
 * start and 8 from the top; the words from 86 to 16 before the end; the title 16 semibold on a baseline 23.33 down,
 * the time 14 on 23; the preview 15 on baselines 41 and 60 (an author's line on 41, one line of the preview on 57);
 * the counter 20 high from 39 down, 5 after the preview, its digits 12 semibold of one width, 5 in from its ends;
 * the pin 20 in the counter's place; the checks in a box of 24 before the time, 10 after the title; the hairline
 * under a row from 86 to 16 before the end, across the row under the last one; a pinned row on the list's own
 * background (`--conversation-pinned-background` gives the pinned a ground of their own, and a hairline across the
 * row under the last of them). Android is
 * Material 3's two-line list item (Compose's ListItem): 72 high, a 40 picture 16 in, the words 16 after it, 16 before
 * the end; the title Body Large 16/24, the preview Body Medium 14/20, the time Label Small 11/16, Material's large
 * badge (16 high, digits Label Small) for the count; no hairlines.
 */
export const CONVERSATION_LIST = {
  ios: {
    height: 76,
    avatar: 60,
    avatarTop: 8,
    start: 16,
    content: 86,
    end: 16,
    title: { size: 16, lineHeight: 21, baseline: 70 / 3 },
    time: { size: 14, lineHeight: 18, baseline: 23 },
    message: { size: 15, lineHeight: 19, baseline: 41 },
    authorMessageBaseline: 57,
    titleGap: 10,
    status: 24,
    statusTop: 17 / 3,
    counter: { height: 20, padding: 5, size: 12, top: 39, gap: 5 },
    pin: { box: 20, icon: 18 },
    muted: { icon: 16, gap: 3 },
    separatorEnd: 16,
  },
  android: {
    height: 72,
    avatar: 40,
    start: 16,
    gap: 16,
    end: 16,
    paddingY: 8,
    title: { size: 16, lineHeight: 24 },
    message: { size: 14, lineHeight: 20 },
    time: { size: 11, lineHeight: 16 },
    counter: { height: 16, padding: 4, size: 11, gap: 8 },
    pin: { box: 16, icon: 16 },
    muted: { icon: 16, gap: 4 },
    status: 20,
  },
} as const

/** Where a row of a ConversationList stands: the last one, and whether a pinned one is the last of the pinned. */
type Place = { last: boolean; pinnedEnd: boolean }
const PlaceContext = createContext<Place>({ last: false, pinnedEnd: false })

/** The `pinned` of a row, through the elements a row may be wrapped in (a ContextMenu and its Trigger). */
function pinnedOf(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(pinnedOf)
  if (!isValidElement<{ pinned?: boolean; children?: ReactNode }>(node)) return false
  if (node.props.pinned != null) return node.props.pinned
  return pinnedOf(node.props.children)
}

export type ConversationListProps = {
  /** The rows: ConversationList.Item, each alone or in an element that wraps it (a ContextMenu.Trigger). */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * The conversations of a messenger, one row each. It knows which row is last and which ends the pinned ones, for the
 * hairlines under them (iOS); the rows stand on the screen's own color, edge to edge.
 */
function ConversationListRoot({ children, style, testID }: ConversationListProps) {
  const rows = flattenChildren(children).filter(isValidElement) as ReactElement[]
  return (
    <View testID={testID} accessibilityRole={Platform.OS === "web" ? undefined : "list"} role="list" style={style}>
      {rows.map((row, index) => (
        <PlaceContext.Provider key={row.key ?? index} value={{ last: index === rows.length - 1, pinnedEnd: pinnedOf(row) && !pinnedOf(rows[index + 1]) }}>
          {row}
        </PlaceContext.Provider>
      ))}
    </View>
  )
}
ConversationListRoot.displayName = "ConversationList"

export type ConversationListItemProps = {
  /** The conversation's name: a person, a group, a channel. */
  title: ReactNode
  /** The picture: an Avatar (drawn at the row's size) or any element, cut round. Unset: a gradient Avatar of the title. */
  avatar?: ReactNode
  /** A picture for the Avatar the row draws itself. */
  imageUrl?: string
  /** A picture as an Image source, for the Avatar the row draws itself; it wins over `imageUrl`. */
  source?: ImageSourcePropType
  /** The last message, text or an element (a draft, a photo's mark). iOS keeps two lines for it in every row. */
  message?: ReactNode
  /** Who wrote the last message, in a group: a line of its own over one line of the message on iOS, before it on Android. */
  author?: string
  /** When the last message came, as the app writes it ("9:41", "Mon", "12.05.26"). */
  time?: string
  /** The unread messages: a counter at the row's end, the accent's, gray when the conversation is muted. */
  unreadCount?: number
  /** The conversation is muted: a crossed speaker after the title, and a gray counter. */
  muted?: boolean
  /** Pinned to the top: the pin at the row's end when nothing is unread; on iOS a gray row. */
  pinned?: boolean
  /** The last message is the reader's own: its state before the time. */
  status?: ConversationStatus
  onPress?: () => void
  /** A touch and hold, half a second (a menu of the conversation's actions; a ContextMenu.Trigger sets it). */
  onLongPress?: () => void
  /** The name a screen reader gives the long press. */
  longPressLabel?: string
  /** Unset: the title, the state, the author and the message, the time, the unread count, muted and pinned, in that order. */
  accessibilityLabel?: string
  testID?: string
}

const STATUS_WORDS: Record<ConversationStatus, string> = { sending: "Sending", sent: "Sent", read: "Read", failed: "Not sent" }

/** A count as the messenger shortens it: 999, 1K, 1.5K, 12K, 1M. */
export function formatConversationCount(count: number): string {
  if (count < 1000) return String(Math.max(0, Math.floor(count)))
  const [value, unit] = count < 1_000_000 ? [count / 1000, "K"] : [count / 1_000_000, "M"]
  const shown = value < 10 ? Math.floor(value * 10) / 10 : Math.floor(value)
  return `${shown}${unit}`
}

/** The colors of a row, each a token of its own with the kit's color for it (the gray steps of @plexui/styles). */
function rowColors(theme: Theme) {
  const android = theme.isAndroid
  // A pair of the kit's grays, light and dark (`light-dark()` of @plexui/styles' steps)
  const gray = (light: number, dark: number) => {
    const value = theme.value(`light-dark(var(--gray-${light}), var(--gray-${dark}))`)
    return typeof value === "string" ? value : theme.colors.labelTertiary
  }
  const secondary = android ? theme.material.onSurfaceVariant : theme.colors.labelSecondary
  return {
    title: theme.color("--conversation-title-color", android ? theme.material.onSurface : theme.colors.text),
    message: theme.color("--conversation-message-color", secondary),
    author: theme.color("--conversation-author-color", android ? theme.material.onSurface : theme.colors.text),
    time: theme.color("--conversation-time-color", secondary),
    check: theme.color("--conversation-check-color", theme.colors.accent),
    clock: theme.color("--conversation-clock-color", secondary),
    failed: theme.color("--conversation-failed-background", theme.colors.danger),
    counter: theme.color("--conversation-counter-background", theme.color("--color-background-accent-solid")),
    counterText: theme.color("--conversation-counter-color", theme.color("--color-text-accent-solid", "#FFFFFF")),
    counterMuted: theme.color("--conversation-counter-muted-background", gray(250, 500)),
    mutedIcon: theme.color("--conversation-muted-icon-color", gray(300, 600)),
    pin: theme.color("--conversation-pin-color", gray(250, 550)),
    pinnedBackground: theme.color("--conversation-pinned-background", "transparent"),
    press: theme.color("--conversation-press-background", gray(150, 50)),
    pinnedPress: theme.color("--conversation-pinned-press-background", theme.color("--conversation-press-background", gray(150, 50))),
    separator: theme.color("--conversation-separator-color", theme.colors.separator),
  }
}

/** Where a line of `size` on `lineHeight` puts its baseline under the line's top (the kit's Inter metrics). */
const baselineIn = (lineHeight: number, size: number) => (lineHeight - size * 1.21) / 2 + size * 0.968

function ConversationListItem({
  title,
  avatar,
  imageUrl,
  source,
  message,
  author,
  time,
  unreadCount,
  muted = false,
  pinned = false,
  status,
  onPress,
  onLongPress,
  longPressLabel,
  accessibilityLabel,
  testID,
}: ConversationListItemProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const { last, pinnedEnd } = useContext(PlaceContext)
  const colors = rowColors(theme)
  const [held, setHeld] = useState(false)
  const nativeRipple = android && Platform.OS === "android"
  const ripple = useRipple(controlHighlight(theme.scheme), android, theme.reducedMotion)
  const drawnRipple = android && !nativeRipple
  const count = unreadCount != null && unreadCount > 0 ? unreadCount : 0
  const name = textOf(title)
  const size = android ? theme.length("--conversation-avatar-size-android", CONVERSATION_LIST.android.avatar) : theme.length("--conversation-avatar-size", CONVERSATION_LIST.ios.avatar)
  const picture = isValidElement(avatar) ? (
    avatar.type === Avatar ? (
      cloneElement(avatar as ReactElement<{ size?: number }>, { size })
    ) : (
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}>{avatar}</View>
    )
  ) : (
    <Avatar name={name} imageUrl={imageUrl} source={source} variant="gradient" size={size} />
  )
  const label =
    accessibilityLabel ??
    [
      name,
      status ? STATUS_WORDS[status] : null,
      author && textOf(message) ? `${author}: ${textOf(message)}` : textOf(message) || null,
      time,
      count > 0 ? `${count} unread` : null,
      muted ? "Muted" : null,
      pinned ? "Pinned" : null,
    ]
      .filter(Boolean)
      .join(", ")
  const press = (event: GestureResponderEvent, next: boolean) => {
    setHeld(next)
    if (!drawnRipple) return
    if (next) ripple.start(event)
    else ripple.end()
  }
  const content = android ? (
    <AndroidContent theme={theme} colors={colors} picture={picture} title={title} message={message} author={author} time={time} count={count} muted={muted} pinned={pinned} status={status} />
  ) : (
    <IOSContent theme={theme} colors={colors} picture={picture} title={title} message={message} author={author} time={time} count={count} muted={muted} pinned={pinned} status={status} />
  )
  const separator = android ? null : (
      <View
        pointerEvents="none"
        style={[
          styles.separator,
          last || (pinnedEnd && colors.pinnedBackground !== "transparent")
            ? { start: 0, end: 0 }
            : { start: theme.length("--conversation-content-start", CONVERSATION_LIST.ios.content), end: CONVERSATION_LIST.ios.separatorEnd },
          { backgroundColor: colors.separator },
        ]}
      />
    )
  const ios = CONVERSATION_LIST.ios
  const rowStyle: StyleProp<ViewStyle> = android
    ? [styles.row, { minHeight: theme.length("--conversation-row-height-android", CONVERSATION_LIST.android.height) }]
    : [styles.row, { minHeight: theme.length("--conversation-row-height", ios.height), backgroundColor: pinned ? colors.pinnedBackground : undefined }]
  const pressable = onPress != null || onLongPress != null
  if (!pressable) {
    return (
      <View testID={testID} accessible accessibilityLabel={label} style={rowStyle}>
        {content}
        {separator}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      {...holdProps({ run: onLongPress, label: longPressLabel }, null)}
      onPressIn={(event: GestureResponderEvent) => press(event, true)}
      onPressOut={(event: GestureResponderEvent) => press(event, false)}
      android_ripple={nativeRipple ? { color: controlHighlight(theme.scheme), foreground: true } : undefined}
      style={rowStyle}
    >
      {ripple.layer}
      {android ? null : <RowHighlight on={held} last={false} color={pinned ? colors.pinnedPress : colors.press} />}
      {content}
      {separator}
    </Pressable>
  )
}
ConversationListItem.displayName = "ConversationList.Item"

type Colors = ReturnType<typeof rowColors>
type ContentProps = Pick<ConversationListItemProps, "title" | "message" | "author" | "time" | "status"> & {
  theme: Theme
  colors: Colors
  picture: ReactNode
  count: number
  muted: boolean
  pinned: boolean
}

/**
 * iOS: the lines placed on the messenger's baselines. The first line is the title's box; the time, the checks and
 * the muted mark stand on it at their own heights, so a larger text size grows the row rather than overlapping it.
 */
function IOSContent({ theme, colors, picture, title, message, author, time, status, count, muted, pinned }: ContentProps) {
  const m = CONVERSATION_LIST.ios
  const titleTop = m.title.baseline - baselineIn(m.title.lineHeight, m.title.size)
  const timeTop = m.time.baseline - baselineIn(m.time.lineHeight, m.time.size)
  const firstLine = titleTop + m.title.lineHeight
  const messageTop = m.message.baseline - baselineIn(m.message.lineHeight, m.message.size)
  // The second line of the preview, or the message under the author's line
  const authorDrop = m.authorMessageBaseline - m.message.baseline - m.message.lineHeight
  const messageBox = m.message.lineHeight * 2
  const bottom = m.height - messageTop - messageBox
  const counterTop = m.counter.top - messageTop
  const titleType = { fontSize: m.title.size, lineHeight: m.title.lineHeight }
  const messageType = { fontSize: m.message.size, lineHeight: m.message.lineHeight }
  const start = theme.length("--conversation-content-start", m.content)
  const end = (
    <Badges theme={theme} colors={colors} count={count} muted={muted} pinned={pinned} />
  )
  const hasEnd = count > 0 || pinned
  return (
    <>
      <View style={{ marginTop: m.avatarTop, alignSelf: "flex-start", marginStart: m.start, marginEnd: start - m.start - theme.length("--conversation-avatar-size", m.avatar) }}>
        {picture}
      </View>
      <View style={[styles.column, { marginEnd: m.end, paddingBottom: bottom }]}>
        <View style={styles.line}>
          <View style={[styles.titleGroup, { marginTop: titleTop, marginEnd: m.titleGap }]}>
            <Text numberOfLines={1} weight="semibold" style={[styles.shrink, titleType, { color: colors.title }]}>
              {title}
            </Text>
            {muted ? <SoundOffSpeaker size={m.muted.icon} color={colors.mutedIcon} style={{ marginStart: m.muted.gap }} /> : null}
          </View>
          {status ? (
            <View style={[styles.statusRoom, { width: m.status }]}>
              <StatusMark status={status} colors={colors} size={m.status} style={{ position: "absolute", top: m.statusTop, start: 0 }} />
            </View>
          ) : null}
          {time ? (
            <Text numberOfLines={1} style={[styles.keep, { marginTop: timeTop, fontSize: m.time.size, lineHeight: m.time.lineHeight, color: colors.time }]}>
              {time}
            </Text>
          ) : null}
        </View>
        <View style={[styles.line, { marginTop: messageTop - firstLine }]}>
          <View style={[styles.grow, { minHeight: messageBox }]}>
            {author ? (
              <>
                <Text numberOfLines={1} style={[messageType, { color: colors.author }]}>
                  {author}
                </Text>
                <Preview message={message} lines={1} type={[messageType, { color: colors.message, marginTop: authorDrop }]} />
              </>
            ) : (
              <Preview message={message} lines={2} type={[messageType, { color: colors.message }]} />
            )}
          </View>
          {hasEnd ? <View style={{ marginStart: m.counter.gap, marginTop: counterTop }}>{end}</View> : null}
        </View>
      </View>
    </>
  )
}

/** Android: Material 3's two-line item; an unread conversation's title, message and time in bold, as Google Messages. */
function AndroidContent({ theme, colors, picture, title, message, author, time, status, count, muted, pinned }: ContentProps) {
  const m = CONVERSATION_LIST.android
  const unread = count > 0
  const strong = unread ? colors.title : colors.message
  const weight = unread ? ("bold" as const) : ("regular" as const)
  return (
    <View style={[styles.androidRow, { paddingStart: m.start, paddingEnd: m.end, paddingVertical: m.paddingY }]}>
      {picture}
      <View style={[styles.column, { marginStart: m.gap }]}>
        <View style={[styles.line, styles.centered]}>
          <View style={[styles.titleGroup, { marginEnd: m.gap / 2 }]}>
            <Text numberOfLines={1} weight={weight} style={[styles.shrink, { fontSize: m.title.size, lineHeight: m.title.lineHeight, color: colors.title }]}>
              {title}
            </Text>
            {muted ? <SoundOffSpeaker size={m.muted.icon} color={colors.mutedIcon} style={{ marginStart: m.muted.gap }} /> : null}
          </View>
          {status ? <StatusMark status={status} colors={colors} size={m.status} /> : null}
          {time ? (
            <Text numberOfLines={1} weight={unread ? "bold" : "medium"} style={[styles.keep, { fontSize: m.time.size, lineHeight: m.time.lineHeight, color: unread ? colors.title : colors.time }]}>
              {time}
            </Text>
          ) : null}
        </View>
        <View style={[styles.line, styles.centered]}>
          <View style={styles.grow}>
            {author && message != null && message !== false && typeof message !== "string" && typeof message !== "number" ? (
              // An element (a photo's mark) after the author's name, on the one line
              <View style={styles.authorLine}>
                <Text numberOfLines={1} weight={weight} style={[styles.keep, { marginEnd: m.message.size * 0.25, fontSize: m.message.size, lineHeight: m.message.lineHeight, color: strong }]}>
                  {`${author}:`}
                </Text>
                <View style={styles.shrink}>{message}</View>
              </View>
            ) : (
              <Preview
                message={author && message != null && message !== false ? `${author}: ${message}` : message}
                lines={1}
                type={{ fontSize: m.message.size, lineHeight: m.message.lineHeight, color: strong }}
                weight={weight}
              />
            )}
          </View>
          {count > 0 || pinned ? (
            <View style={{ marginStart: m.counter.gap }}>
              <Badges theme={theme} colors={colors} count={count} muted={muted} pinned={pinned} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  )
}

/** The message: a text in its lines, or the caller's element as it is. */
function Preview({ message, lines, type, weight }: { message: ReactNode; lines: number; type: StyleProp<TextStyle>; weight?: "regular" | "bold" }) {
  if (message == null || message === false) return null
  if (typeof message === "string" || typeof message === "number") {
    return (
      <Text numberOfLines={lines} weight={weight} style={type}>
        {message}
      </Text>
    )
  }
  return <>{message}</>
}

/** The unread counter (the accent, gray when muted), or the pin when nothing is unread. */
function Badges({ theme, colors, count, muted, pinned }: { theme: Theme; colors: Colors; count: number; muted: boolean; pinned: boolean }) {
  const m = theme.isAndroid ? CONVERSATION_LIST.android : CONVERSATION_LIST.ios
  if (count > 0) {
    return (
      <View
        style={[
          styles.counter,
          { minWidth: m.counter.height, height: m.counter.height, borderRadius: m.counter.height / 2, paddingHorizontal: m.counter.padding },
          { backgroundColor: muted ? colors.counterMuted : colors.counter },
        ]}
      >
        <Text
          numberOfLines={1}
          tabularNums
          weight={theme.isAndroid ? "medium" : "semibold"}
          style={{ fontSize: m.counter.size, lineHeight: m.counter.height, color: colors.counterText, textAlign: "center" }}
        >
          {formatConversationCount(count)}
        </Text>
      </View>
    )
  }
  if (!pinned) return null
  return (
    <View style={[styles.counter, { width: m.pin.box, height: m.pin.box }]}>
      <PinFilled size={m.pin.icon} color={colors.pin} />
    </View>
  )
}

/**
 * The checks as the messenger's chat list strokes them in their box of 24: 1⅓ wide with round ends; one check from
 * (9, 13) down 3.5 and up 7.2 by 8.04; the read one's second from (5, 13), the first then its long arm alone. The
 * clock while sending (the message's own), and a red circle of 14 with a white "!" when it failed.
 */
function StatusMark({ status, colors, size, style }: { status: ConversationStatus; colors: Colors; size: number; style?: StyleProp<ViewStyle> }) {
  const box = { width: size, height: size }
  if (status === "sending") {
    const clock = 11
    return (
      <View style={[box, style]}>
        <MessageClock color={colors.clock} style={{ position: "absolute", top: (size - clock) / 2, start: size - clock - 3.5, marginTop: 0 }} />
      </View>
    )
  }
  const scale = size / 24
  if (status === "failed") {
    return (
      <View style={[box, styles.counter, style]}>
        <View style={[styles.counter, { width: 14 * scale, height: 14 * scale, borderRadius: 7 * scale, backgroundColor: colors.failed }]}>
          <Text weight="medium" style={{ fontSize: 12 * scale, lineHeight: 14 * scale, color: "#FFFFFF", textAlign: "center" }}>
            !
          </Text>
        </View>
      </View>
    )
  }
  const stroke = { stroke: colors.check, strokeWidth: 4 / 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style} pointerEvents="none">
      {status === "read" ? (
        <>
          <Path d="M19.7025,8.46 L12.5,16.5" {...stroke} />
          <Path d="M15.7025,8.46 L8.5,16.5 L5,13" {...stroke} />
        </>
      ) : (
        <Path d="M19.7025,8.46 L12.5,16.5 L9,13" {...stroke} />
      )}
    </Svg>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  androidRow: { flex: 1, flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  column: { flex: 1, minWidth: 0 },
  line: { flexDirection: "row", alignItems: "flex-start" },
  centered: { alignItems: "center" },
  titleGroup: { flexDirection: "row", alignItems: "center", flexGrow: 1, flexShrink: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  // The time is never cut: the title gives way to it
  keep: { flexShrink: 0 },
  authorLine: { flexDirection: "row", alignItems: "center", minWidth: 0 },
  grow: { flex: 1, minWidth: 0 },
  statusRoom: { alignSelf: "stretch" },
  counter: { alignItems: "center", justifyContent: "center" },
  separator: { position: "absolute", bottom: 0, height: StyleSheet.hairlineWidth },
})

/**
 * A messenger's list of conversations: `ConversationList.Item` is a row with the picture, the name, the time, the last
 * message in two kept lines (iOS) and its marks (unread, muted, pinned, the reader's own message read or sent).
 */
export const ConversationList = Object.assign(ConversationListRoot, { Item: ConversationListItem })
