import { cloneElement, createContext, isValidElement, useContext, useState, type ReactElement, type ReactNode } from "react"
import { Image, Platform, StyleSheet, View, type GestureResponderEvent, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import Svg, { Path } from "react-native-svg"
import PinFilled from "../../icons/plex/PinFilled"
import SoundOffSpeaker from "../../icons/plex/SoundOffSpeaker"
import { flattenChildren, textOf } from "../../internal/children"
import { CAP_CENTER } from "../../internal/capCenter"
import { isRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { useRipple } from "../../internal/ripple"
import { TYPING_DOTS, TypingDots } from "../../internal/TypingDots"
import { holdProps } from "../../internal/row"
import { controlHighlight, divider, withAlpha } from "../../theme/material"
import { Separator } from "../Separator/Separator"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Avatar } from "../Avatar/Avatar"
import { RowHighlight } from "../List/List"
import { MessageClock } from "../Message/Message"
import { Text } from "../Text/Text"
import { titleDescriptionGap } from "../../internal/titleGap"

/** The state of the last message when it is the reader's own: a clock while it sends, one check, two, a red mark. */
export type ConversationStatus = "sending" | "sent" | "read" | "failed"

/**
 * The measures of a conversation's row. iOS as the messenger's open-source chat list draws it at the default text
 * size: a row of 76 (two lines of the preview always kept, so every row is as tall); the picture 60, 16 from the
 * start and 8 from the top; the words from 86 to 16 before the end; the title 16 semibold on a baseline 23.33 down,
 * the time 14 on 23; the preview 15 on baselines 42.33 and 61.33 (an author's line on 42.33, one line of the preview on 58.33): the
 * messenger's 41 and 60 moved down 1.33, so the space between the name and the preview is the space between the
 * preview's lines, not 1.33 less;
 * the counter 20 high from 39 down, 5 after the preview, its digits 12 semibold of one width, 5 in from its ends;
 * the pin 20 in the counter's place; the checks in a box of 24 before the time, 10 after the title; the hairline
 * under a row from 86 to 16 before the end, across the row under the last one; a pinned row on the list's own
 * background (`--conversation-pinned-background` gives the pinned a ground of their own, and a hairline across the
 * row under the last of them). The online dot 14 with a ring of 2 in the row's ground, 2 in from the picture's bottom
 * end, its 10 green #4CC91F. Someone typing: the messenger's three dots (24 by 16, 3 before the words' start) in the
 * message's gray at 0.85, then "typing" 15, 1 lower than the message's first line, in its place. A photo in the last
 * message: its thumbnail 18 across, corners of 2, 1 in and 1 down on the message's first line, the words 23 in on that
 * line only. Android is Telegram's chat list (DialogCell): 70 high, a 52 picture 11 in, the words 76 in, 16 before the
 * end; the name 16 Medium, the message 15 in the gray, 4 under it, the time 12 in the gray; the counter 20.67 high,
 * its digits 13 Medium; a divider under a row from 72 to the end (none under the last).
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
    // The first line one line's pitch under the name's baseline: as much room above it as between its lines
    message: { size: 15, lineHeight: 19, baseline: 127 / 3 },
    authorMessageBaseline: 175 / 3,
    titleGap: 10,
    status: 24,
    statusTop: 17 / 3,
    counter: { height: 20, padding: 5, size: 12, top: 39, gap: 5 },
    pin: { box: 20, icon: 18 },
    muted: { icon: 16, gap: 3 },
    separatorEnd: 16,
    online: { size: 14, ring: 2, inset: 2 },
    typing: { start: -3, top: 1, alpha: 0.85 },
    media: { size: 18, radius: 2, inset: 1, cut: 23 },
  },
  android: {
    height: 70,
    avatar: 52,
    start: 11,
    gap: 13,
    end: 16,
    paddingY: 8,
    title: { size: 16, lineHeight: 22 },
    // 15/19, as iOS's: a thumbnail rides its baseline where a caption-less one is placed from the line's top
    message: { size: 15, lineHeight: 19 },
    lineGap: 4,
    time: { size: 12, lineHeight: 16 },
    counter: { height: 20.67, padding: 6, size: 13, gap: 8 },
    separatorStart: 72,
    pin: { box: 16, icon: 16 },
    muted: { icon: 16, gap: 4 },
    status: 20,
    // The messenger's dot, thumbnail and typing line, on the 52 picture's edge and the one line
    online: { size: 12, ring: 2, inset: 0 },
    typing: { start: -3, top: 0, alpha: 0.85 },
    media: { size: 18, radius: 2, inset: 1, cut: 23 },
    // Telegram's three-line chat list (SharedConfig.useThreeLinesLayout; DialogCell): a row of 76, the picture 56 at 11
    // from the start and the top, the words from 78; the name's line from 10, the time's from 13; the preview's first line
    // from 32 in two lines (spaced 1 more), or an author's line (14 Medium, Telegram's #424449) from 32 over one line from
    // 51; the counter's 23 box from 42.33. Its tops are the lines' tops in Roboto, set here on the lines' baselines.
    three: { height: 76, avatar: 56, top: 11, gap: 11, nameTop: 10, messageTop: 32, authorMessageTop: 51, author: { size: 14, lineHeight: 19 }, counterTop: 42.33, counterBox: 23 },
  },
} as const

/** Where a row of a ConversationList stands: the last one, and whether a pinned one is the last of the pinned. */
type Place = { last: boolean; pinnedEnd: boolean; lastSeparator: boolean; lines: 2 | 3 }
const PlaceContext = createContext<Place>({ last: false, pinnedEnd: false, lastSeparator: true, lines: 2 })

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
  /**
   * iOS: the hairline across the row under the last row, as the messenger ends its list. `false` ends the list without
   * it, as the system's own lists end. @default true
   */
  lastSeparator?: boolean
  /**
   * Android: Telegram's chat list view. `2`, its two lines: a row of 70, the picture 52, one line of the preview (an
   * author's name before it). `3`, its three lines (Telegram's three-line layout): a row of 76, the picture 56, the
   * preview in two lines, or an author's line of its own over one line, as iOS's. iOS keeps its own rows either way.
   * @default 2
   */
  lines?: 2 | 3
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * The conversations of a messenger, one row each. It knows which row is last and which ends the pinned ones, for the
 * hairlines under them (iOS); the rows stand on the screen's own color, edge to edge.
 */
function ConversationListRoot({ children, lastSeparator = true, lines = 2, style, testID }: ConversationListProps) {
  const rows = flattenChildren(children).filter(isValidElement) as ReactElement[]
  return (
    <View testID={testID} accessibilityRole={Platform.OS === "web" ? undefined : "list"} role="list" style={style}>
      {rows.map((row, index) => (
        <PlaceContext.Provider key={row.key ?? index} value={{ last: index === rows.length - 1, pinnedEnd: pinnedOf(row) && !pinnedOf(rows[index + 1]), lastSeparator, lines }}>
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
  /** Pinned to the top: the pin at the row's end when nothing is unread. */
  pinned?: boolean
  /** The person is online: a green dot at the picture's bottom end (`--conversation-online-color`). */
  online?: boolean
  /**
   * Someone is typing, in the message's place: the messenger's three dots and "typing" (`true`), or the words given
   * ("Anna is typing").
   */
  typing?: boolean | string
  /** A photo or a video the last message holds: its thumbnail before the message's first line ("Photo", a caption). */
  media?: ImageSourcePropType
  /** The last message is the reader's own: its state before the time. */
  status?: ConversationStatus
  onPress?: () => void
  /** A touch and hold, half a second (a menu of the conversation's actions; a ContextMenu.Trigger sets it). */
  onLongPress?: () => void
  /** The name a screen reader gives the long press. */
  longPressLabel?: string
  /** Unset: the title, online, the state, the author and the message (or who types), the time, the unread count, muted and pinned, in that order. */
  accessibilityLabel?: string
  testID?: string
  /** A test id on the unread counter. */
  unreadTestID?: string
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
  // The preview, the time and the clock in the secondary label on both platforms, as Android's other secondary words (a
  // row's description, a price) and Telegram's light gray, not Material's darker on-surface-variant
  const secondary = theme.colors.labelSecondary
  return {
    title: theme.color("--conversation-title-color", android ? theme.material.onSurface : theme.colors.text),
    message: theme.color("--conversation-message-color", secondary),
    author: theme.color("--conversation-author-color", android ? theme.material.onSurface : theme.colors.text),
    time: theme.color("--conversation-time-color", secondary),
    check: theme.color("--conversation-check-color", theme.colors.accent),
    read: theme.color("--conversation-check-read-color", theme.color("--conversation-check-color", theme.colors.accent)),
    clock: theme.color("--conversation-clock-color", secondary),
    failed: theme.color("--conversation-failed-background", theme.colors.danger),
    failedText: theme.color("--color-text-danger-solid", "#FFFFFF"),
    counter: theme.color("--conversation-counter-background", theme.color("--color-background-accent-solid")),
    counterText: theme.color("--conversation-counter-color", theme.color("--color-text-accent-solid", "#FFFFFF")),
    counterMuted: theme.color("--conversation-counter-muted-background", gray(250, 500)),
    mutedIcon: theme.color("--conversation-muted-icon-color", gray(300, 600)),
    pin: theme.color("--conversation-pin-color", gray(250, 550)),
    pinnedBackground: theme.color("--conversation-pinned-background", "transparent"),
    press: theme.color("--conversation-press-background", gray(150, 50)),
    pinnedPress: theme.color("--conversation-pinned-press-background", theme.color("--conversation-press-background", gray(150, 50))),
    separator: theme.color("--conversation-separator-color", android ? divider(theme) : theme.colors.separator),
    online: theme.color("--conversation-online-color", "#4CC91F"),
  }
}

/** Where a line of `size` on `lineHeight` puts its baseline under the line's top (the kit's Inter metrics). */
// A letter that writes right to left (Hebrew, Arabic and theirs) or left to right
const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/
const STRONG_LETTER = /[A-Za-z\u00C0-\u02B8\u0370-\u058F\u0590-\u08FF\u0900-\u1FFF\u2C00-\uFDFF\uFE70-\uFEFC]/

/** Whether words run right to left on their own, as text takes its direction from its first strong letter. */
const writesRTL = (words: string) => {
  const letter = STRONG_LETTER.exec(words)
  return letter != null && RTL_LETTER.test(letter[0])
}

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
  online = false,
  typing,
  media,
  status,
  onPress,
  onLongPress,
  longPressLabel,
  accessibilityLabel,
  testID,
  unreadTestID,
}: ConversationListItemProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const { last, pinnedEnd, lastSeparator, lines } = useContext(PlaceContext)
  const three = android && lines === 3
  // Android's picture from the start (Telegram's 11), the words and the divider following it: a page lines it up on its gutter
  const androidStart = theme.length("--conversation-start-android", CONVERSATION_LIST.android.start)
  const colors = rowColors(theme)
  const [held, setHeld] = useState(false)
  const nativeRipple = android && Platform.OS === "android"
  const ripple = useRipple(controlHighlight(theme.scheme), android, theme.reducedMotion)
  const drawnRipple = android && !nativeRipple
  const count = unreadCount != null && unreadCount > 0 ? unreadCount : 0
  const name = textOf(title)
  const size = three
    ? CONVERSATION_LIST.android.three.avatar
    : android
      ? theme.length("--conversation-avatar-size-android", CONVERSATION_LIST.android.avatar)
      : theme.length("--conversation-avatar-size", CONVERSATION_LIST.ios.avatar)
  const drawn = isValidElement(avatar) ? (
    avatar.type === Avatar ? (
      cloneElement(avatar as ReactElement<{ size?: number }>, { size })
    ) : (
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}>{avatar}</View>
    )
  ) : (
    <Avatar name={name} imageUrl={imageUrl} source={source} variant="gradient" size={size} />
  )
  // The dot's ring takes the row's ground, and the pressed row's gray while it is held (iOS)
  const dot = android ? CONVERSATION_LIST.android.online : CONVERSATION_LIST.ios.online
  const ground = pinned && colors.pinnedBackground !== "transparent" ? colors.pinnedBackground : theme.colors.background
  const picture = online ? (
    <View style={{ width: size, height: size }}>
      {drawn}
      <View
        pointerEvents="none"
        style={[
          styles.counter,
          { position: "absolute", end: dot.inset, bottom: dot.inset, width: dot.size, height: dot.size, borderRadius: dot.size / 2 },
          { backgroundColor: !android && held ? (pinned ? colors.pinnedPress : colors.press) : ground },
        ]}
      >
        <View style={{ width: dot.size - dot.ring * 2, height: dot.size - dot.ring * 2, borderRadius: dot.size / 2 - dot.ring, backgroundColor: colors.online }} />
      </View>
    </View>
  ) : (
    drawn
  )
  const typingWords = typing === true ? "typing" : typeof typing === "string" && typing !== "" ? typing : null
  const label =
    accessibilityLabel ??
    [
      name,
      online ? "Online" : null,
      status ? STATUS_WORDS[status] : null,
      typingWords ?? (author && textOf(message) ? `${author}: ${textOf(message)}` : textOf(message) || null),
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
    <AndroidContent {...{ theme, colors, picture, title, message, author, time, count, muted, pinned, status, media, unreadTestID, three }} start={androidStart} typing={typingWords} />
  ) : (
    <IOSContent {...{ theme, colors, picture, title, message, author, time, count, muted, pinned, status, media, unreadTestID }} typing={typingWords} />
  )
  // Android: Telegram's divider under a row from 72 to the end (in either layout), none under the last; with the picture
  // where a page sets it
  const androidSeparator = last ? null : (
    <View pointerEvents="none" style={[styles.separator, { start: CONVERSATION_LIST.android.separatorStart + androidStart - CONVERSATION_LIST.android.start, end: 0 }]}>
      <Separator style={{ backgroundColor: colors.separator }} />
    </View>
  )
  const separator = android ? androidSeparator : last && !lastSeparator ? null : (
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
    ? [styles.row, { minHeight: three ? CONVERSATION_LIST.android.three.height : theme.length("--conversation-row-height-android", CONVERSATION_LIST.android.height) }]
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
type ContentProps = Pick<ConversationListItemProps, "title" | "message" | "author" | "time" | "status" | "media" | "unreadTestID"> & {
  /** The words of someone typing, in the message's place */
  typing: string | null
  theme: Theme
  colors: Colors
  picture: ReactNode
  count: number
  muted: boolean
  pinned: boolean
  /** Android: Telegram's three-line layout */
  three?: boolean
  /** Android: the picture's start */
  start?: number
}

/** Where a line of `size` on `lineHeight` puts its baseline under its top, in Roboto (Telegram's face), as React Native centers it */
const robotoBaseline = (lineHeight: number, size: number) => (lineHeight - size * (2400 / 2048)) / 2 + size * (1900 / 2048)

/**
 * iOS: the lines placed on the messenger's baselines. The first line is the title's box; the time, the checks and
 * the muted mark stand on it at their own heights, so a larger text size grows the row rather than overlapping it.
 */
function IOSContent({ theme, colors, picture, title, message, author, time, status, count, muted, pinned, typing, media, unreadTestID }: ContentProps) {
  const m = CONVERSATION_LIST.ios
  const titleTop = m.title.baseline - baselineIn(m.title.lineHeight, m.title.size)
  const timeTop = m.time.baseline - baselineIn(m.time.lineHeight, m.time.size)
  const firstLine = titleTop + m.title.lineHeight
  // The messenger's first line of the message, lowered as far as keeps it as far under the name's words as under its own
  // (the name's 16 leaves less room under its words than the message's 15): a third of a point
  const titleType = { fontSize: m.title.size, lineHeight: m.title.lineHeight }
  const messageType = { fontSize: m.message.size, lineHeight: m.message.lineHeight }
  const placed = m.message.baseline - baselineIn(m.message.lineHeight, m.message.size)
  const messageTop = firstLine + titleDescriptionGap(theme, titleType, messageType, placed - firstLine)
  // The second line of the preview, or the message under the author's line
  const authorDrop = m.authorMessageBaseline - m.message.baseline - m.message.lineHeight
  const messageBox = m.message.lineHeight * 2
  const bottom = m.height - messageTop - messageBox
  const counterTop = m.counter.top - messageTop
  const start = theme.length("--conversation-content-start", m.content)
  const end = (
    <Badges theme={theme} colors={colors} count={count} muted={muted} pinned={pinned} testID={unreadTestID} />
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
            {typing != null ? (
              <Typing theme={theme} words={typing} color={colors.message} type={messageType} />
            ) : author ? (
              <>
                <Text numberOfLines={1} style={[messageType, { color: colors.author }]}>
                  {author}
                </Text>
                <View style={{ marginTop: authorDrop }}>
                  <Preview message={message} lines={1} type={[messageType, { color: colors.message }]} media={media} theme={theme} />
                </View>
              </>
            ) : (
              <Preview message={message} lines={2} type={[messageType, { color: colors.message }]} media={media} theme={theme} />
            )}
          </View>
          {hasEnd ? <View style={{ marginStart: m.counter.gap, marginTop: counterTop }}>{end}</View> : null}
        </View>
      </View>
    </>
  )
}

/** Android: Telegram's DialogCell; an unread conversation tells itself by its counter alone, as Telegram's. */
function AndroidContent({ theme, colors, picture, title, message, author, time, status, count, muted, pinned, typing, media, unreadTestID, three = false, start: pictureStart }: ContentProps) {
  const m = CONVERSATION_LIST.android
  const element = message != null && message !== false && typeof message !== "string" && typeof message !== "number"
  const strong = colors.message
  const weight = "regular" as const
  const secondLine = typing != null || media != null || (message != null && message !== false)
  const start = pictureStart ?? m.start
  if (three) return <AndroidThreeLines {...{ theme, colors, picture, title, message, author, time, status, count, muted, pinned, typing, media, unreadTestID, start }} />
  return (
    <View style={[styles.androidRow, { paddingStart: start, paddingEnd: m.end, paddingVertical: m.paddingY }]}>
      {picture}
      <View style={[styles.column, { marginStart: m.gap }]}>
        <View style={[styles.line, styles.centered]}>
          <View style={[styles.titleGroup, { marginEnd: m.gap / 2 }]}>
            <Text numberOfLines={1} weight="medium" style={[styles.shrink, { fontSize: m.title.size, lineHeight: m.title.lineHeight, color: colors.title }]}>
              {title}
            </Text>
            {muted ? <SoundOffSpeaker size={m.muted.icon} color={colors.mutedIcon} style={{ marginStart: m.muted.gap }} /> : null}
          </View>
          {status ? <StatusMark status={status} colors={colors} size={m.status} /> : null}
          {time ? (
            <Text numberOfLines={1} weight="regular" style={[styles.keep, { fontSize: m.time.size, lineHeight: m.time.lineHeight, color: colors.time }]}>
              {time}
            </Text>
          ) : null}
        </View>
        {/* The message's line touching the title's, further only by a step a brand sets (titleDescriptionGap); a line of
            badges alone is no message under the title */}
        <View style={[styles.line, styles.centered, { marginTop: secondLine ? titleDescriptionGap(theme, { fontSize: m.title.size, lineHeight: m.title.lineHeight }, { fontSize: m.message.size, lineHeight: m.message.lineHeight }, m.lineGap) : 0 }]}>
          <View style={styles.grow}>
            {typing != null ? (
              <Typing theme={theme} words={typing} color={colors.message} type={{ fontSize: m.message.size, lineHeight: m.message.lineHeight }} />
            ) : author && (element || media) ? (
              // An element (a photo's mark) or a thumbnail after the author's name, on the one line
              <View style={styles.authorLine}>
                {/* A long name gives way, so the thumbnail and the words' start keep their room */}
                <Text numberOfLines={1} weight={weight} style={[styles.shrink, { marginEnd: m.message.size * 0.25, fontSize: m.message.size, lineHeight: m.message.lineHeight, color: strong }]}>
                  {`${author}:`}
                </Text>
                <View style={[styles.shrink, { minWidth: media != null ? m.media.cut + m.message.size * 2 : 0 }]}>
                  <Preview message={message} lines={1} type={{ fontSize: m.message.size, lineHeight: m.message.lineHeight, color: strong }} weight={weight} media={media} theme={theme} />
                </View>
              </View>
            ) : (
              <Preview
                message={author && message != null && message !== false ? `${author}: ${message}` : message}
                lines={1}
                type={{ fontSize: m.message.size, lineHeight: m.message.lineHeight, color: strong }}
                weight={weight}
                media={media}
                theme={theme}
              />
            )}
          </View>
          {count > 0 || pinned ? (
            <View style={{ marginStart: m.counter.gap }}>
              <Badges theme={theme} colors={colors} count={count} muted={muted} pinned={pinned} testID={unreadTestID} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  )
}

/**
 * Android: Telegram's three-line chat list. The lines stand where its DialogCell draws them, from the row's top, so a
 * larger text size grows the row rather than overlapping it: the name and the time on one line, the preview in two
 * lines under it (an author's name a line of its own over one), the counter or the pin in Telegram's 23 box from 42.33.
 */
function AndroidThreeLines({ theme, colors, picture, title, message, author, time, status, count, muted, pinned, typing, media, unreadTestID, start }: ContentProps & { start: number }) {
  const m = CONVERSATION_LIST.android
  const t = m.three
  const titleType = { fontSize: m.title.size, lineHeight: m.title.lineHeight }
  const messageType = { fontSize: m.message.size, lineHeight: m.message.lineHeight }
  const authorType = { fontSize: t.author.size, lineHeight: t.author.lineHeight }
  // Each line's box from Telegram's text top: its baseline kept, its box set round it
  const titleTop = t.nameTop + m.title.size * (1900 / 2048) - robotoBaseline(m.title.lineHeight, m.title.size)
  const firstLine = titleTop + m.title.lineHeight
  const lineTop = (top: number, type: { fontSize: number; lineHeight: number }) => top + type.fontSize * (1900 / 2048) - robotoBaseline(type.lineHeight, type.fontSize)
  const messageTop = lineTop(t.messageTop, author && typing == null ? authorType : messageType)
  const afterAuthor = lineTop(t.authorMessageTop, messageType) - lineTop(t.messageTop, authorType) - t.author.lineHeight
  const messageBox = m.message.lineHeight * 2
  const bottom = t.height - lineTop(t.messageTop, messageType) - messageBox
  const hasEnd = count > 0 || pinned
  return (
    <>
      <View style={{ marginTop: t.top, marginStart: start, marginEnd: t.gap }}>{picture}</View>
      <View style={[styles.column, { marginEnd: m.end, paddingBottom: Math.max(0, bottom) }]}>
        <View style={[styles.line, styles.centered, { marginTop: titleTop }]}>
          <View style={[styles.titleGroup, { marginEnd: m.gap / 2 }]}>
            <Text numberOfLines={1} weight="medium" style={[styles.shrink, titleType, { color: colors.title }]}>
              {title}
            </Text>
            {muted ? <SoundOffSpeaker size={m.muted.icon} color={colors.mutedIcon} style={{ marginStart: m.muted.gap }} /> : null}
          </View>
          {status ? <StatusMark status={status} colors={colors} size={m.status} /> : null}
          {time ? (
            <Text numberOfLines={1} weight="regular" style={[styles.keep, { fontSize: m.time.size, lineHeight: m.time.lineHeight, color: colors.time }]}>
              {time}
            </Text>
          ) : null}
        </View>
        {/* Telegram's step under the name, further by a step a brand sets (titleDescriptionGap), the row growing with it */}
        <View style={[styles.line, { marginTop: titleDescriptionGap(theme, titleType, author && typing == null ? authorType : messageType, messageTop - firstLine) }]}>
          <View style={[styles.grow, { minHeight: messageBox - (messageTop - lineTop(t.messageTop, messageType)) }]}>
            {typing != null ? (
              <Typing theme={theme} words={typing} color={colors.message} type={messageType} />
            ) : author ? (
              <>
                <Text numberOfLines={1} weight="medium" style={[authorType, { color: colors.author }]}>
                  {author}
                </Text>
                <View style={{ marginTop: afterAuthor }}>
                  <Preview message={message} lines={1} type={[messageType, { color: colors.message }]} weight="regular" media={media} theme={theme} />
                </View>
              </>
            ) : (
              <Preview message={message} lines={2} type={[messageType, { color: colors.message }]} weight="regular" media={media} theme={theme} />
            )}
          </View>
          {hasEnd ? (
            <View style={{ marginStart: m.counter.gap, marginTop: t.counterTop - messageTop, height: t.counterBox, justifyContent: "center" }}>
              <Badges theme={theme} colors={colors} count={count} muted={muted} pinned={pinned} testID={unreadTestID} />
            </View>
          ) : null}
        </View>
      </View>
    </>
  )
}

/**
 * The message: a text in its lines, or the caller's element as it is. A thumbnail of the message's photo stands at the
 * start of its first line, and the words of that line only make way for it, as the messenger cuts the line's start.
 */
function Preview({
  message,
  lines,
  type,
  weight,
  media,
  theme,
}: {
  message: ReactNode
  lines: number
  type: StyleProp<TextStyle>
  weight?: "regular" | "bold"
  media?: ImageSourcePropType
  theme: Theme
}) {
  const empty = message == null || message === false
  if (empty && media == null) return null
  const m = theme.isAndroid ? CONVERSATION_LIST.android.media : CONVERSATION_LIST.ios.media
  const flat = StyleSheet.flatten(type) ?? {}
  const lineHeight = (flat.lineHeight as number | undefined) ?? m.size
  const fontSize = (flat.fontSize as number | undefined) ?? lineHeight / 1.27
  // The thumbnail 1 in and 1 down on the first line, centered on it
  const lineTop = m.inset + Math.floor((lineHeight - m.size) / 2)
  const thumb = (top: number, side: "start" | "end" = "start") =>
    media != null ? (
      <Image source={media} accessibilityIgnoresInvertColors style={{ position: "absolute", [side]: m.inset, top, width: m.size, height: m.size, borderRadius: m.radius }} />
    ) : null
  if (empty && media != null) {
    // A photo without a caption: the thumbnail alone on the first line, placed from the line's top, with no text whose
    // baseline it could ride
    return (
      <View style={{ height: lineHeight }}>
        <View style={{ width: m.cut, height: lineHeight }}>{thumb(lineTop)}</View>
      </View>
    )
  }
  if (empty || typeof message === "string" || typeof message === "number") {
    // The thumbnail rides in the room the first line leaves at its start, so it stands wherever the words' own direction
    // puts that start (a Hebrew caption in a left to right app starts at the right), 1 in from that edge; the room is
    // 1 high on the baseline, the thumbnail placed from the line's top
    const side = !empty && writesRTL(String(message)) !== isRTL() ? "end" : "start"
    return (
      <Text numberOfLines={lines} weight={weight} style={type}>
        {media != null ? <View style={{ width: m.cut, height: 1 }}>{thumb(lineTop - (baselineIn(lineHeight, fontSize) - 1), side)}</View> : null}
        {empty ? "" : message}
      </Text>
    )
  }
  return media != null ? (
    <View style={styles.authorLine}>
      <View style={{ width: m.cut, height: lineHeight }}>{thumb(lineTop)}</View>
      <View style={styles.shrink}>{message}</View>
    </View>
  ) : (
    <>{message}</>
  )
}

/** Someone typing, in the message's place: the messenger's three dots before the words, both in the message's gray. */
function Typing({ theme, words, color, type }: { theme: Theme; words: string; color: string; type: { fontSize: number; lineHeight: number } }) {
  const m = theme.isAndroid ? CONVERSATION_LIST.android.typing : CONVERSATION_LIST.ios.typing
  return (
    <View style={[styles.authorLine, { marginTop: m.top }]}>
      <View style={{ width: TYPING_DOTS.width, height: type.lineHeight, marginStart: m.start }}>
        <View style={{ position: "absolute", top: (type.lineHeight - TYPING_DOTS.height) / 2 }}>
          <TypingDots color={withAlpha(color, m.alpha)} still={theme.reducedMotion} />
        </View>
      </View>
      <Text numberOfLines={1} style={[styles.shrink, type, { color }]}>
        {words}
      </Text>
    </View>
  )
}

/** The unread counter (the accent, gray when muted), or the pin when nothing is unread. */
function Badges({ theme, colors, count, muted, pinned, testID }: { theme: Theme; colors: Colors; count: number; muted: boolean; pinned: boolean; testID?: string }) {
  const m = theme.isAndroid ? CONVERSATION_LIST.android : CONVERSATION_LIST.ios
  if (count > 0) {
    return (
      <View
        testID={testID}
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
          // The digits at the capsule's center to the pixel, on the web too
          style={[{ fontSize: m.counter.size, lineHeight: m.counter.height, color: colors.counterText, textAlign: "center" }, CAP_CENTER]}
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
          <Text weight="medium" color={colors.failedText} style={{ fontSize: 12 * scale, lineHeight: 14 * scale, textAlign: "center" }}>
            !
          </Text>
        </View>
      </View>
    )
  }
  const stroke = { stroke: status === "read" ? colors.read : colors.check, strokeWidth: 4 / 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" }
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
