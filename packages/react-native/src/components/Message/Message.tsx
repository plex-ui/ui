import { cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactElement, type ReactNode } from "react"
import {
  Animated,
  Easing,
  Image,
  Platform,
  Text as RNText,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type AccessibilityProps,
  type GestureResponderEvent,
  type ImageProps,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  type StyleProp,
  type TextLayoutEvent,
  type ViewStyle,
} from "react-native"
import Svg, { Circle, ClipPath, Defs, Image as SvgImage, Path } from "react-native-svg"
import ExclamationMarkCircleFilled from "../../icons/plex/ExclamationMarkCircleFilled"
import { flattenChildren, textOf } from "../../internal/children"
import { createMediaMarks, MarkBlur, markCorners, MediaMarksContext, useMediaMark } from "../../internal/mediaMarks"
import { useRTL } from "../../internal/direction"
import { titleDescriptionGap, titleStepToken } from "../../internal/titleGap"
import { NO_HOLD } from "../../internal/noSelect"
import { Pressable } from "../../internal/Pressable"
import { nativeDriver } from "../../internal/transition"
import { mix, withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Avatar, avatarColorIndex, GRADIENT_NAMES, type AvatarColor, type AvatarProps } from "../Avatar/Avatar"
import { ContextMenu } from "../ContextMenu/ContextMenu"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { IconButton, type IconButtonProps } from "../IconButton/IconButton"
import { Text, TextColorProvider, textColor } from "../Text/Text"
import { baselineIn } from "./baseline"
import { MessagePinned } from "./MessagePinned"
import { MESSENGER_GREEN, ownBubble } from "./ownBubble"
import { formatReactionCount, messageReactionItems, type MessageReactions } from "./reactions"
import { ANDROID_SERVICE_SHAPE, SERVICE_SHAPE, androidServiceShapePath, serviceShapePath, webLineWidths, type ServiceShapeLine } from "./serviceShape"

export type MessageDirection = "incoming" | "outgoing"

/** What became of an outgoing message, as the messenger marks it: sending (a clock), sent (one check) or read (two). */
export type MessageReceipt = "sending" | "sent" | "read"

/** A message's place in a run of messages from one sender, close in time. */
export type MessageGroup = "single" | "first" | "middle" | "last"

/** The message a message answers, quoted in its bubble over its words. */
export type MessageReply = {
  /** Who wrote it: the quote's title, in their color. */
  author: ReactNode
  /** Its words, on one line cut at its end ("Photo" for a picture). */
  text: ReactNode
  /**
   * The picture it answers (a photo's, a video's or a GIF's), at the quote's start as the messenger's thumbnail: a
   * square two of the author's lines tall with corners of 4, the picture cut to fill it, 4 under the quote's top and at
   * its words' start, the words 6 after it. An image source, or an element of your own that fills its box
   * (`StyleSheet.absoluteFill`). Leave it out for timed or hidden media: the messenger quotes those by name alone.
   */
  picture?: ImageSourcePropType | ReactElement
  /** The quote's color in an incoming bubble, as an `Avatar`'s `color`: by default the one its author's name keys to. */
  color?: AvatarColor
  /** A press on the quote: the app takes the conversation to the message it quotes. */
  onPress?: () => void
}

export type MessageProps = {
  /** `outgoing` stands at the trailing side in the sender's color; `incoming` at the leading side in gray. @default "incoming" */
  direction?: MessageDirection
  /**
   * Its place in a run from one sender: messages of a run stand close (2 apart on both platforms), runs further apart
   * (6.67 on iOS, 16 on Android); the corners on the sender's side between messages of a run are small (8 on iOS, 4
   * on Android), and on iOS the last of a run (or a single one) has the tail. @default "single"
   */
  group?: MessageGroup
  /** The text, or any content of the bubble (a `Text`, an `Image` with `media`). */
  children?: ReactNode
  /**
   * A line under the bubble: the app's words, such as "Delivered", "Seen" or "Read 09:41", as Apple's Messages and
   * Google Messages tell what became of a message. The messenger tells it with `receipt`'s checks alone: use one or
   * the other, not both.
   */
  status?: ReactNode
  /**
   * Not sent: iOS draws a red exclamation mark beside the bubble that calls `onRetry`; Android makes the bubble a
   * press that calls it. A failed message has no `receipt`; the status line turns red (`status`, "Not Delivered"
   * when unset, except on iOS with a `receipt`, where the mark alone tells it, as the messenger's).
   */
  failed?: boolean
  onRetry?: () => void
  /** The name of the retry for assistive technologies: iOS's mark's label, the hint of Android's bubble. @default "Try Again" */
  retryLabel?: string
  /**
   * The sender's name, on the first of a run in a group chat: on iOS inside the bubble over its words, as the messenger
   * sets it (semibold 14 in the sender's color, its baseline 19 under the bubble's top, the words' first 40.67; in an
   * outgoing bubble its ink, as the messenger's accent text there, though it names no one on the reader's own); over
   * the bubble on Android (Google Messages) and over a photo.
   */
  author?: ReactNode
  /**
   * The name's color on iOS in an incoming bubble, as an `Avatar`'s `color`: by default the one of the messenger's seven
   * its code keys to the person, the same as a gradient `Avatar`'s for that name, so a name and its picture match.
   */
  authorColor?: AvatarColor
  /**
   * The sender's role in the group ("owner", "admin"), with `author`: on iOS at the end of the name's line, 13 regular
   * in the time's color on the name's baseline, at least 10 after the name; on Android after the name over the bubble.
   */
  role?: ReactNode
  /**
   * The message it answers, quoted in the bubble over its words, as the messenger's: on iOS a box 40 tall with
   * corners of 4, a stripe of 3 at its start and its fill the quoted author's color at 10%, the author (semibold 14,
   * in their color) over the words (14), one line each, 9 in; 7 under the name's baseline, or 11 under the bubble's
   * top without a name, the words' first baseline 21.67 under it. In an outgoing bubble the bubble's own accent. On
   * Android a box with corners of 8 and a stripe of 4 in the primary. Over a picture alone (`media`) it stands at the
   * bubble's top as over words, in the bubble's fill, which then frames the picture under it (6 under the quote on
   * iOS, 4 on Android, in the bubble's rim, its top corners those between the bubbles of a run), and the bubble
   * keeps its tail. `picture` puts the answered picture at the quote's start.
   */
  reply?: MessageReply
  /** The quote's name for assistive technologies, before its author and words. @default "Reply to" */
  replyLabel?: string
  /** Changed after it was sent: the word `editedLabel` before the time, as the messenger marks it. Drawn with `time`. */
  edited?: boolean
  /** The edited mark's word. @default "edited" */
  editedLabel?: string
  /**
   * How many answer it in its thread: an arrow and the count before the time (shortened past 1,000: 1K, 3M), as the
   * messenger's comments count. Drawn with `time`.
   */
  replies?: number
  /** The count's words for assistive technologies. @default "1 reply", "3 replies" */
  repliesLabel?: (count: number) => string
  /**
   * The sender's picture in a group chat (an `Avatar`), beside the last bubble of a run (`group` "single" or "last"),
   * its foot on the bubble's (under a photo whose reactions stand outside it, on their last row's, where the messenger's
   * message ends); every bubble of the run keeps its room, so pass it to each. The messenger's: 34 at 7 from
   * the screen's edge with the bubbles 38 further in on iOS; 42 at 6, 48 further in on Android.
   */
  avatar?: ReactNode
  /**
   * The messenger's mark after the time in an outgoing bubble, its only word on what became of the message: a clock
   * while sending (its hands turning), one check when sent, two when read (11 by 9 each, the second 6 after the first,
   * their foot on the time's baseline). Drawn with `time`. With it, no `status`. Their color is the bubble's own
   * (`--message-outgoing-check-color`); the read ones take `--message-outgoing-check-read-color`, as a messenger's blue.
   */
  receipt?: MessageReceipt
  /** The receipt's words for assistive technologies, read after the time. @default "Sending", "Sent" or "Read" */
  receiptLabel?: string
  /**
   * A photo or a GIF: the content fills the bubble's shape, with no padding or fill. On iOS a photo given as React
   * Native's `Image` has the tail when it is the last of a run, as the messenger's: the picture drawn into it, within
   * the bubble's rim, cut where the tail meets the body; with reactions under it, none. Only a still picture drawn as
   * it is: a GIF, a blurred or tinted Image keeps its own drawing and no tail.
   */
  media?: boolean
  onPress?: (event: GestureResponderEvent) => void
  onLongPress?: (event: GestureResponderEvent) => void
  /**
   * The items of the bubble's context menu (`ContextMenu.Item`, `ContextMenu.Separator`): a touch and hold lifts the
   * bubble, tail and all.
   */
  menu?: ReactNode
  /**
   * A row of reactions over the lifted bubble, with its `menu` (`ContextMenu.AccessoryItem`s, More last): on iOS the
   * messenger's glass capsule with its tail of two drops toward the bubble's top corner, on the bubble's roomier side
   * and 8 over it (ContextMenu.Accessory `tail`), Telegram's glass pill on Android. A press of one closes the menu.
   */
  reactions?: ReactNode
  /** The reactions bar's name for assistive technologies. @default "Reactions" */
  reactionsLabel?: string
  /**
   * The reactions given to the message, drawn in the bubble under its content: `Message.Reactions` from the message's
   * reactions (one capsule per emoji, in the messenger's order, pictures or counts by its rule), or `Message.Reaction`s
   * of your own. Under a photo (`media`) they stand outside the bubble, on the page.
   */
  reacted?: ReactNode
  /**
   * The time inside the bubble at its end, as a messenger draws it: on the last line where there is room for it
   * (else on a line of its own), at the end of the reactions' row, over a photo in a dark capsule. Words ("09:41")
   * share the last line; other content stands under the bubble's.
   */
  time?: ReactNode
  menuOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
  style?: StyleProp<ViewStyle>
  /** Style of the bubble. */
  bubbleStyle?: StyleProp<ViewStyle>
  testID?: string
} & Pick<AccessibilityProps, "accessibilityLabel" | "accessibilityHint">

type Metrics = {
  gutter: number
  far: number
  maxWidth: number
  minWidth: number
  radius: number
  joinRadius: number
  padX: number
  padTop: number
  padBottom: number
  fontSize: number
  lineHeight: number
  gap: number
  groupGap: number
  statusTop: number
  statusInset: number
  tail: boolean
  mediaRim: number
  avatarSize: number
  avatarEdge: number
  avatarInset: number
  authorSize: number
  authorLineHeight: number
  authorTop: number
  authorGap: number
}


/**
 * On iOS a messenger's bubble, as its open-source iOS code lays it out and its conversations show at 430pt @3x: radius
 * 16, 8 between the bubbles of a run on the sender's side, circular corners; the body 10 from the screen's edge on the
 * sender's side (its 3 and the tail's column of 6, the drawn bubble 1 inside its frame) and at least 41 from the other
 * (the screen less 36, the edges and the column); text 17 on lines of 22.67, 10 in at the sides, its first baseline
 * 21.67 under the top and the foot 11.33 under the last, so one line is 33 tall; 2 between the bubbles of a run, 6.67
 * between runs (2.33 a side and the drawn bubble's 1). Telegram on Android (its MessageDrawable and ChatMessageCell):
 * radius 17 and 6 between the bubbles of a run on the sender's side, the tail on the last of a run (ANDROID_TAIL); the
 * body 11 from the screen's edge on the sender's side (the tail's column of 8 and the drawable's 3); text 16 on lines of
 * 19 (Roboto's own), 9 in at the sides, 7 under the top and 5.5 over the foot; 2 between bubbles of a run, 7 between
 * runs; at most 82% of the row.
 */
function metrics(theme: Theme): Metrics {
  const ios = !theme.isAndroid
  const fontSize = theme.length("--message-font-size", ios ? 17 : 16)
  const lineHeight = theme.length("--message-line-height", ios ? 68 / 3 : 19)
  const baseline = baselineIn(lineHeight, fontSize)
  const gutter = theme.length("--message-gutter", ios ? 10 : 11)
  const padX = theme.length("--message-padding-inline", ios ? 10 : 9)
  // The messenger's name in a group's bubble: semibold 14 (its 17pt text's 14/17), on a line of 17, its baseline 19
  // under the bubble's top, the words' first baseline 40.67 (measured at 3x)
  const authorSize = theme.length("--message-author-font-size", 14)
  const authorLineHeight = theme.length("--message-author-line-height", 17)
  const authorBaseline = theme.length("--message-author-baseline", 19)
  // The words' first baseline 40.67 under the bubble's top, the name's 19; under a brand's step (titleStepToken) the
  // name and the words stand as a title and its description, that much further than face to face
  const authorGap = theme.length("--message-author-text-baseline", 122 / 3) - authorBaseline - (authorLineHeight - baselineIn(authorLineHeight, authorSize)) - baseline
  return {
    gutter,
    far: ios ? theme.length("--message-gutter-far", 41) : gutter,
    maxWidth: ios ? 100 : theme.length("--message-max-width", 82),
    // The messenger's least bubble, 40 by 35 with the tail's column, drawn 1 inside: 32 wide, so a tail never reaches
    // the other corner
    minWidth: ios ? theme.length("--message-min-width", 32) : 0,
    radius: theme.length("--message-radius", ios ? 16 : 17),
    joinRadius: theme.length("--message-join-radius", ios ? 8 : 6),
    padX,
    // iOS places the text by its baselines, the messenger's, whatever the face's own line
    padTop: ios ? theme.length("--message-first-baseline", 65 / 3) - baseline : theme.length("--message-padding-block", 7),
    padBottom: ios ? theme.length("--message-last-baseline-foot", 34 / 3) - (lineHeight - baseline) : theme.length("--message-padding-block", 5.5),
    fontSize,
    lineHeight,
    gap: theme.length("--message-gap", 2),
    groupGap: theme.length("--message-group-gap", ios ? 20 / 3 : 7),
    statusTop: ios ? 6 : 4,
    statusInset: ios ? padX : 16,
    tail: true,
    // A photo in the bubble stands 1 in from its edge, its corners 1 less, the bubble's fill a rim round it (the
    // messenger's media 2 inside the bubble's frame, which is drawn 1 inside); Google Messages' photo is the bubble
    mediaRim: ios ? theme.length("--message-media-inset", 1) : 0,
    avatarSize: theme.length("--message-avatar-size", ios ? 34 : 42),
    avatarEdge: theme.length("--message-avatar-edge", ios ? 7 : 6),
    avatarInset: theme.length("--message-avatar-inset", ios ? 38 : 48),
    authorSize,
    authorLineHeight,
    // The name's line set by its baseline, the words' first by theirs: the name's box from its top, the words' after it
    authorTop: authorBaseline - baselineIn(authorLineHeight, authorSize),
    authorGap: theme.length(titleStepToken(theme), 0) > 0 ? titleDescriptionGap(theme, { fontSize: authorSize, lineHeight: authorLineHeight }, { fontSize, lineHeight }, authorGap) : authorGap,
  }
}

/**
 * The bubble's colors: outgoing on iOS by day the messenger's light green under black words (`ownBubble` of its
 * green, or of the color `--message-outgoing-tint` names: an app's accent gives its own tint), at night
 * in the accent with its on color, Material's primary container under the body text on Android (a brand sets
 * `--message-outgoing-background` and `--message-outgoing-color`); incoming on iOS a grouped list's cell, white on
 * the gray of `messageCanvasColor` in the light theme (as messengers keep others' bubbles white over a tinted
 * wallpaper), 38,38,41 in the dark (Messages, measured); the surface container on Android (Google Messages:
 * 241,240,247 / 47,48,54).
 */
export function messageColors(theme: Theme, direction: MessageDirection): { background: string; color: string } {
  const dark = theme.scheme === "dark"
  if (direction === "outgoing") {
    const { background, color } = outgoingColors(theme)
    return { background, color }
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
          : theme.colors.groupedSurface,
    ),
    color: theme.color("--message-incoming-color", theme.isAndroid ? theme.material.onSurface : theme.colors.text),
  }
}

/**
 * An outgoing bubble's colors: its fill and words, its time (`secondary`), its checks and the accent of what is drawn
 * in it (its reactions). On iOS by day the messenger's own green bubble (made from `--message-outgoing-tint`, its
 * green by default); on Android Material's primary container with
 * the primary; a bubble in the accent (iOS at night) or one a brand sets (`--message-outgoing-background`) takes its
 * words' color for all of them, the time and the checks at 65%, as the messenger's bubbles in an accent do. Each has its token:
 * `--message-outgoing-secondary-color`, `--message-outgoing-check-color`, `--message-outgoing-accent-color`; the read
 * checks take `--message-outgoing-check-read-color` (a messenger's blue), the others' color by default.
 */
type OutgoingColors = { background: string; color: string; secondary: string; check: string; read: string; accent: string; accentText: string; wash: number }
function outgoingColors(theme: Theme): OutgoingColors {
  const own = theme.color("--message-outgoing-background", "")
  const accentSet = theme.color("--message-outgoing-accent-color", "")
  const tokens = (base: Omit<OutgoingColors, "read">): OutgoingColors => {
    const check = theme.color("--message-outgoing-check-color", base.check)
    return {
      background: base.background,
      color: base.color,
      secondary: theme.color("--message-outgoing-secondary-color", base.secondary),
      check,
      read: theme.color("--message-outgoing-check-read-color", check),
      accent: accentSet || base.accent,
      accentText: accentSet || base.accentText,
      wash: base.wash,
    }
  }
  if (!own && theme.isAndroid) {
    const variant = theme.material.onSurfaceVariant
    const color = theme.color("--message-outgoing-color", theme.material.onSurface)
    const primary = theme.material.primary
    return tokens({ background: theme.material.primaryContainer, color, secondary: variant, check: variant, accent: primary, accentText: primary, wash: 0.1 })
  }
  if (!own && theme.scheme !== "dark") {
    // The messenger's green by default: the kit's blue made a tint that hardly stood out on the canvas's gray
    const made = ownBubble(theme.color("--message-outgoing-tint", MESSENGER_GREEN))
    return tokens({ ...made, color: theme.color("--message-outgoing-color", made.color) })
  }
  const color = theme.color("--message-outgoing-color", theme.isAndroid ? theme.material.onSurface : theme.color("--color-text-accent-solid", "#ffffff"))
  const secondary = withAlpha(color, 0.65)
  // The checks in the time's color on both, as the messenger draws them with the time (the owner's)
  return tokens({ background: own || theme.colors.accent, color, secondary, check: secondary, accent: color, accentText: color, wash: 0.1 })
}

/**
 * The conversation's canvas, under its bubbles: on iOS a grouped list's gray (black at night), so others' white
 * bubbles stand on it as its cells do; on Android the screen's surface, as Google Messages'. --message-canvas.
 */
export function messageCanvasColor(theme: Theme): string {
  return theme.color("--message-canvas", theme.isAndroid ? theme.colors.background : theme.colors.groupedBackground)
}

/**
 * The iOS tail as the messenger's open-source code draws it at the body's bottom corner on the sender's side (x out
 * from the body's side, y up from its foot): the corner squared from 17 to 8 over the foot (a rect from 16.5 in),
 * and a lens from 9 in and 8.5 up, bowing down to the foot and out to 18 (two quadratic curves), less an ellipse of
 * 11.5 by 10.5 that touches the side at 8.5 up: what is left is a hook whose foot is the bubble's, its tip 4.75 out,
 * and a dip in the foot where it leaves the corner.
 */
const TAIL = { width: 16.5, top: 17, tip: 4.75 } as const
/**
 * The tail's box, whole points in from the body's side and out from it: on the web a drawing's box is set on whole
 * pixels, so a box at 16.5 in stood half a point off the body's side and the tail stepped out of it.
 */
const TAIL_BOX = { inside: Math.ceil(TAIL.width), outside: Math.ceil(TAIL.tip) } as const
const TAIL_RIGHT = "M -16.5 -17 H 0 V -8.5 A 11.5 10.5 0 0 0 4.75 0 L 4.5 0 Q -9 0 -9 -8.5 V -8 H -16.5 Z"
const TAIL_LEFT = "M 16.5 -17 H 0 V -8.5 A 11.5 10.5 0 0 1 -4.75 0 L -4.5 0 Q 9 0 9 -8.5 V -8 H 16.5 Z"

/**
 * Telegram's tail on Android, as its MessageDrawable draws it (x out from the body's side, y up from its foot): the
 * body's side runs straight down to 11 over the foot, then a quarter of an ellipse of 6.5 by 10 bows out to 5.71 at 1.07
 * up, and a line to the tip on the foot, 5.4 out; the body's corner there is square. Drawn in a box 6 out, whole points.
 */
const ANDROID_TAIL = { width: 6, height: 11 } as const
const ANDROID_TAIL_RIGHT = "M 0 -11 A 6.5 10 0 0 0 5.71 -1.07 L 5.4 0 L 0 0 Z"
const ANDROID_TAIL_LEFT = "M 0 -11 A 6.5 10 0 0 1 -5.71 -1.07 L -5.4 0 L 0 0 Z"

/**
 * Android: a bubble's outline in the window, for the dimming its menu cuts around it: the body of `box` with its
 * corners (the sender's side drawn at the right, mirrored when it is at the left; each at most half the box, as a view
 * draws them) and Telegram's tail under the sender's side.
 */
function androidBubbleOutline(box: { x: number; y: number; width: number; height: number }, corners: { top: number; bottom: number; topFar: number; bottomFar: number }, tail: boolean, left: boolean): string {
  const { x: X, y: Y, width: w, height: h } = box
  const x = (value: number) => X + (left ? w - value : value)
  const y = (value: number) => Y + value
  const sweep = (value: 0 | 1) => (left ? 1 - value : value)
  const fit = (radius: number) => Math.min(radius, w / 2, h / 2)
  const [top, bottom, topFar, bottomFar] = [fit(corners.top), fit(corners.bottom), fit(corners.topFar), fit(corners.bottomFar)]
  const arc = (radius: number, toX: number, toY: number) => `A ${radius} ${radius} 0 0 ${sweep(1)} ${x(toX)} ${y(toY)}`
  return [
    `M ${x(topFar)} ${y(0)}`,
    `H ${x(w - top)}`,
    arc(top, w, top),
    ...(tail
      ? [`V ${y(h - ANDROID_TAIL.height)}`, `A 6.5 10 0 0 ${sweep(0)} ${x(w + 5.71)} ${y(h - 1.07)}`, `L ${x(w + 5.4)} ${y(h)}`]
      : [`V ${y(h - bottom)}`, arc(bottom, w - bottom, h)]),
    `H ${x(bottomFar)}`,
    arc(bottomFar, 0, h - bottomFar),
    `V ${y(topFar)}`,
    arc(topFar, topFar, 0),
    "Z",
  ].join(" ")
}

/** The tail's inner curve, from its foot by the tip back up into the body: TAIL_RIGHT's quadratic, at `t`. */
function tailCurve(t: number): { x: number; y: number } {
  const u = 1 - t
  return { x: u * u * 4.5 + 2 * t * u * -9 + t * t * -9, y: t * t * -8.5 }
}

/** Where the tail's inner curve meets the body's corner of radius `r`: past it the curve runs inside the body. */
function tailMeet(r: number): number {
  let outside = 0
  let inside = 1
  for (let step = 0; step < 32; step++) {
    const t = (outside + inside) / 2
    const point = tailCurve(t)
    if (Math.hypot(point.x + r, point.y + r) > r) outside = t
    else inside = t
  }
  return inside
}

/**
 * A tailed bubble's outline as one shape, the messenger's: the body of `width` by `height` with its corners (the
 * sender's side drawn at the right, mirrored when it is at the left), its side running straight down into the tail's
 * outer curve to the tip, the inner curve back to where it meets the body's corner (a notch), then the corner on.
 */
function tailedOutline(width: number, height: number, corners: { top: number; topFar: number; bottomFar: number; bottom: number }, left: boolean): string {
  const x = (value: number) => (left ? width - value : value)
  const arc = (rx: number, ry: number, sweep: 0 | 1, toX: number, toY: number) => `A ${rx} ${ry} 0 0 ${left ? 1 - sweep : sweep} ${x(toX)} ${toY}`
  const t = tailMeet(corners.bottom)
  const meet = tailCurve(t)
  const { top, topFar, bottomFar, bottom } = corners
  return [
    `M ${x(0)} ${topFar}`,
    arc(topFar, topFar, 1, topFar, 0),
    `H ${x(width - top)}`,
    arc(top, top, 1, width, top),
    `V ${height - TAIL.top / 2}`,
    arc(11.5, 10.5, 0, width + TAIL.tip, height),
    `L ${x(width + 4.5)} ${height}`,
    // The quadratic up to the meeting point: its control drawn toward the full curve's by t
    `Q ${x(width + 4.5 - 13.5 * t)} ${height} ${x(width + meet.x)} ${height + meet.y}`,
    arc(bottom, bottom, 1, width - bottom, height),
    `H ${x(bottomFar)}`,
    arc(bottomFar, bottomFar, 1, 0, height - bottomFar),
    "Z",
  ].join(" ")
}

/**
 * A photo given as React Native's Image: its source, its fit and its size when its style sets one. Only a still one
 * drawn as it is: an SVG image draws neither an Image's blur or tint nor a GIF's frames, so those keep the Image.
 */
function photoOf(children: ReactNode): { source: ImageSourcePropType; fit: string; width?: number; height?: number } | null {
  const parts = flattenChildren(children)
  const only = parts.length === 1 ? parts[0] : null
  if (!isValidElement<ImageProps>(only) || only.type !== Image || only.props.source == null) return null
  const { source, blurRadius } = only.props
  const style = (StyleSheet.flatten(only.props.style) ?? {}) as { width?: unknown; height?: unknown; tintColor?: unknown }
  if (Array.isArray(source)) return null
  const uri = typeof source === "object" ? (source as { uri?: string }).uri : undefined
  if ((blurRadius ?? 0) > 0 || style.tintColor != null || (uri != null && /^data:image\/gif|\.gif(?:[?#]|$)/i.test(uri))) {
    return null
  }
  const fit = only.props.resizeMode === "contain" ? "xMidYMid meet" : only.props.resizeMode === "stretch" ? "none" : "xMidYMid slice"
  return {
    source,
    fit,
    width: typeof style.width === "number" ? style.width : undefined,
    height: typeof style.height === "number" ? style.height : undefined,
  }
}

/**
 * Whether there are words among the content, fragments opened (`<>Hello</>`): a phone draws no words outside a text,
 * so content with any is set in a text, inline text and all.
 */
const hasWords = (content: ReactNode) => flattenChildren(content).some((part) => typeof part === "string" || typeof part === "number")

/** The letters of the right-to-left scripts (Hebrew, Arabic and their kin) and of the left-to-right ones. */
const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/
const LTR_LETTER = /[A-Za-z\u00C0-\u024F\u0370-\u052F\u0531-\u0587\u0900-\u1FFF\u3040-\u9FFF\uAC00-\uD7AF]/

/**
 * Whether words run right to left, as a phone and a browser set a paragraph: by its first strong letter (the words'
 * own, whatever the layout's direction); undefined when no letter decides it.
 */
function wordsRunRightToLeft(content: ReactNode): boolean | undefined {
  for (const part of flattenChildren(content)) {
    if (typeof part !== "string" && typeof part !== "number") continue
    for (const char of String(part)) {
      if (RTL_LETTER.test(char)) return true
      if (LTR_LETTER.test(char)) return false
    }
  }
  return undefined
}

type BubbleProps = {
  direction: MessageDirection
  group: MessageGroup
  media: boolean
  children?: ReactNode
  reacted?: ReactNode
  time?: ReactNode
  /** The name inside the bubble over its content (iOS), in its color. */
  author?: ReactNode
  authorColor?: string
  role?: ReactNode
  reply?: MessageReply
  replyLabel: string
  edited: boolean
  editedLabel: string
  replies?: number
  repliesLabel: (count: number) => string
  /** The quote's test id: the message's own with -reply. */
  replyTestID?: string
  receipt?: MessageReceipt
  receiptLabel?: string
  onPress?: (event: GestureResponderEvent) => void
  onLongPress?: (event: GestureResponderEvent) => void
  /** Android: given the bubble's outline in the window for its box, for the dimming of its menu. */
  outlineRef?: { current: BubbleOutline | null }
  style?: StyleProp<ViewStyle>
  testID?: string
} & Pick<AccessibilityProps, "accessibilityLabel" | "accessibilityHint" | "accessibilityRole" | "accessibilityActions"> & { onAccessibilityAction?: (event: AccessibilityActionEvent) => void }

type BubbleOutline = (box: { x: number; y: number; width: number; height: number }) => string

/** The bubble alone: what a touch and hold lifts for the context menu, drawn again from its props. */
function Bubble({
  direction,
  group,
  media,
  children,
  reacted,
  time,
  author,
  authorColor,
  role,
  reply,
  replyLabel,
  edited,
  editedLabel,
  replies,
  repliesLabel,
  replyTestID,
  receipt,
  receiptLabel,
  onPress,
  onLongPress,
  outlineRef,
  style,
  testID,
  ...given
}: BubbleProps) {
  const theme = useTheme()
  const m = metrics(theme)
  const colors = messageColors(theme, direction)
  const outgoing = direction === "outgoing"
  // A quote over a picture alone stands at the bubble's top in its fill, the picture under it: the bubble has its fill
  // round them and its tail, as the messenger's media bubble under a reply
  const quotedMedia = media && reply != null
  const tail = m.tail && (!media || quotedMedia) && (group === "single" || group === "last")
  // A photo, the last of a run, has the tail as well, the messenger's, unless reactions stand under it: drawn by the
  // bubble itself, the picture into the tail, as a view is cut by a rectangle with round corners alone
  const hasReacted = reacted != null && reacted !== false
  // Telegram's photo on Android is a media bubble of its own, without the tail
  const photo = m.tail && !theme.isAndroid && media && !quotedMedia && !hasReacted && (group === "single" || group === "last") ? photoOf(children) : null
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null)
  const clipId = `photo${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  // The corners between the bubbles of a run are smaller on the sender's side (the tail's corner keeps its radius)
  const joinTop = group === "middle" || group === "last"
  const joinBottom = group === "first" || group === "middle"
  const corner = (join: boolean) => (join ? m.joinRadius : m.radius)
  // Telegram's tail on Android leaves the body's corner over it square
  const tailCorner = tail && theme.isAndroid ? 0 : corner(joinBottom)
  const corners: ViewStyle = outgoing
    ? { borderTopEndRadius: corner(joinTop), borderBottomEndRadius: tailCorner, borderTopStartRadius: m.radius, borderBottomStartRadius: m.radius }
    : { borderTopStartRadius: corner(joinTop), borderBottomStartRadius: tailCorner, borderTopEndRadius: m.radius, borderBottomEndRadius: m.radius }
  // A photo inside the bubble's rim: its corners the bubble's less the rim, so they stay concentric
  const rim = media ? m.mediaRim : 0
  const mediaFrame: ViewStyle | null = rim > 0 ? { padding: rim, backgroundColor: colors.background } : null
  const clip = (inner: ReactNode) =>
    rim > 0 ? (
      <View style={[styles.media, Object.fromEntries(Object.entries(corners).map(([key, value]) => [key, Math.max(0, (value as number) - rim)]))]}>{inner}</View>
    ) : (
      inner
    )
  // Words, with any inline text among them (`Hello {name ?? null}`, a bold word), are set in the bubble's text, as a
  // phone draws no words outside a text; content of its own (a photo) stands as it is. A Text inside takes the
  // bubble's color unless it sets its own
  const words = hasWords(children)
  // The time: words share the last line, at the end of the reactions' row, over a photo; other content puts it under
  // its own. A bubble with a name of its own reads it after its name, and the drawn time is not read again
  const timed = time != null && time !== false
  const timeWords = typeof time === "string" || typeof time === "number" ? String(time) : null
  const timeAt = !timed ? null : media ? "photo" : hasReacted ? "row" : words && timeWords != null ? "line" : "below"
  // The checks after the time of an outgoing message, read after it
  const checks = timed && outgoing && receipt != null ? receipt : null
  const checksWords = checks != null ? (receiptLabel ?? RECEIPT_WORDS[checks]) : null
  const hasAuthor = author != null && author !== false
  const authorWords = hasAuthor && (typeof author === "string" || typeof author === "number") ? String(author) : null
  const hasRole = hasAuthor && role != null && role !== false
  const roleWords = hasRole ? textOf(role) || null : null
  // The quote, over the words or over a picture alone
  const quoted = reply ?? null
  const replyWords = quoted ? `${replyLabel} ${[textOf(quoted.author), textOf(quoted.text)].filter(Boolean).join(": ")}` : null
  // The thread's count and the edited mark stand before the time, drawn with it
  const answered = timed && replies != null && replies > 0 ? Math.round(replies) : 0
  const repliesWords = answered > 0 ? repliesLabel(answered) : null
  const editedWords = timed && edited ? editedLabel : null
  // A quote that takes the app to its message is an action of the bubble's for VoiceOver and TalkBack, which read a
  // pressable or named bubble as one element, the quote inside it with it
  const goesToQuote = quoted?.onPress
  // So are the controls over its picture (Message.MediaButton), which a named or pressable bubble reads with it
  const [mediaActions, setMediaActions] = useState<MediaAction[]>([])
  // The marks over its picture, which blur what is under them and a Spoiler over the picture keeps its dust from
  const [marks] = useState(createMediaMarks)
  const registerMediaAction = useCallback((action: MediaAction) => {
    setMediaActions((list) => [...list, action])
    return () => setMediaActions((list) => list.filter((one) => one !== action))
  }, [])
  const ownActions = [
    ...(goesToQuote ? [{ name: "quote", label: replyWords! }] : []),
    ...mediaActions.map((action, index) => ({ name: `media-${index}`, label: action.label })),
  ]
  const quoteActions =
    ownActions.length > 0
      ? {
          accessibilityActions: [...(given.accessibilityActions ?? []), ...ownActions],
          onAccessibilityAction: (event: AccessibilityActionEvent) => {
            const name = event.nativeEvent.actionName
            if (name === "quote" && goesToQuote) goesToQuote()
            else if (name.startsWith("media-") && mediaActions[Number(name.slice(6))] != null) mediaActions[Number(name.slice(6))].run(event)
            else given.onAccessibilityAction?.(event)
          },
        }
      : null
  // A bubble with a name of its own reads the name inside it first, the time and the checks after it
  const a11y = {
    ...given,
    ...quoteActions,
    ...(given.accessibilityLabel != null
      ? {
          accessibilityLabel: [authorWords, roleWords, replyWords, given.accessibilityLabel, repliesWords, editedWords, timeWords, checksWords]
            .filter((part) => part != null)
            .join(", "),
        }
      : null),
  }
  const named = a11y.accessibilityLabel != null
  const timeInk = timeColor(theme, direction)
  const timeType = messageTimeType(theme)
  const timeText = (color: string) => (
    <Text weight="regular" numberOfLines={1} style={{ fontSize: timeType.size, lineHeight: timeType.lineHeight, color }}>
      {editedWords != null ? `${editedWords} ` : null}
      {time}
    </Text>
  )
  // The time and its checks: the drawn time is not read again where the words or the bubble's name read it; the
  // checks and the thread's count are read on their own, or in the bubble's name
  // Over a picture its capsule is a mark: it blurs what is under it, and the picture's Spoiler keeps clear of it
  const timeBlock = (color: string, checksColor: string, hideTime: boolean, style: StyleProp<ViewStyle>, capsule = false) => {
    const Box = capsule ? MarkCapsule : View
    return checks == null && answered === 0 ? (
      <Box pointerEvents="none" {...(hideTime ? UNSEEN : null)} style={style}>
        {timeText(color)}
      </Box>
    ) : (
      <Box pointerEvents="none" style={[style, styles.timeRow]}>
        {answered > 0 ? <RepliesMark count={answered} color={color} label={named ? undefined : (repliesWords ?? undefined)} /> : null}
        <View {...(hideTime ? UNSEEN : null)}>{timeText(color)}</View>
        {checks != null ? <Receipt receipt={checks} color={checksColor} label={named ? undefined : (checksWords ?? undefined)} /> : null}
      </Box>
    )
  }
  // The checks are the outgoing bubble's own (its green by day on iOS, opaque in its ink in the accent), the time's
  // ink on Android
  const ownColors = direction === "outgoing" ? outgoingColors(theme) : null
  const checksInk = ownColors ? (checks === "read" ? ownColors.read : ownColors.check) : theme.isAndroid ? timeInk : colors.color
  // The tail stands at the sender's side: the start of the line when incoming, which is the right in a right-to-left
  // layout (a phone's, or the web's CSS direction), so the hook is drawn the other way round there. It reaches up into
  // the body's corner, so it is drawn first, under the words
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const left = outgoing === rtl
  // Android keeps the bubble lit in its place under its menu: the dimming is cut around its own outline, tail and all
  const ownCorners = { top: corner(joinTop), bottom: tailCorner, topFar: m.radius, bottomFar: m.radius }
  useLayoutEffect(() => {
    if (outlineRef) outlineRef.current = theme.isAndroid ? (box) => androidBubbleOutline(box, ownCorners, tail, left) : null
  })
  const tailShape = !tail ? null : theme.isAndroid ? (
    <Svg
      {...UNSEEN}
      pointerEvents="none"
      width={ANDROID_TAIL.width}
      height={ANDROID_TAIL.height}
      viewBox={`${left ? -ANDROID_TAIL.width : 0} ${-ANDROID_TAIL.height} ${ANDROID_TAIL.width} ${ANDROID_TAIL.height}`}
      style={[styles.tail, outgoing ? { end: -ANDROID_TAIL.width } : { start: -ANDROID_TAIL.width }]}
    >
      <Path d={left ? ANDROID_TAIL_LEFT : ANDROID_TAIL_RIGHT} fill={colors.background} />
    </Svg>
  ) : (
    <Svg
      {...UNSEEN}
      pointerEvents="none"
      width={TAIL_BOX.inside + TAIL_BOX.outside}
      height={TAIL.top}
      viewBox={`${left ? -TAIL_BOX.outside : -TAIL_BOX.inside} ${-TAIL.top} ${TAIL_BOX.inside + TAIL_BOX.outside} ${TAIL.top}`}
      style={[styles.tail, outgoing ? { end: -TAIL_BOX.outside } : { start: -TAIL_BOX.outside }]}
    >
      <Path d={left ? TAIL_LEFT : TAIL_RIGHT} fill={colors.background} />
    </Svg>
  )
  // The time's room at the end of the last line: an unseen copy in the time's size, its spaces kept together, after a
  // space it may wrap at, so it goes onto a line of its own where the last one has no room; on iOS a space and a narrow
  // one between the words and the time (4.64 in Inter at 11), as the messenger keeps, two spaces on Android. A screen
  // reader reads it with the words. On the web its line is the time's own, so the small copy does not make the last
  // line taller. It is a run of its own (a first-strong isolate), so it stays at the paragraph's end after words of the
  // other direction ("Hello שלום" in a left-to-right layout), where the time is drawn, rather than joining their run
  // The thread's count and the edited mark keep their room too, before the time: the arrow and its gap two figure
  // spaces and a narrow one, a figure each of the count, a no-break and a narrow space before the time
  const repliesRoom =
    answered > 0 ? `\u2007\u2007\u202f${"\u2007".repeat(formatReplies(answered).length)}${/[KM]$/.test(formatReplies(answered)) ? "\u202f" : ""}\u00a0\u202f` : ""
  const editedRoom = editedWords != null ? `${editedWords.replace(/ /g, "\u00a0")}\u00a0` : ""
  const room =
    timeAt === "line" && timeWords != null ? (
      // At the text size the time is drawn at (ThemeProvider `textScale`), as the visible time's Text grows it
      <RNText style={{ fontSize: theme.textSize(timeType.size), letterSpacing: theme.textSize(theme.tracking(timeType.size)), color: "transparent", ...(Platform.OS === "web" ? { lineHeight: theme.textSize(timeType.lineHeight) } : null) }}>
        {` \u2068${theme.isAndroid ? "\u00a0" : "\u202f"}${repliesRoom}${editedRoom}${timeWords.replace(/ /g, "\u00a0")}${checks != null ? RECEIPT_ROOM : ""}\u2069`}
      </RNText>
    ) : null
  // The name over the words, as the messenger sets it: one line in its color, the words' first baseline under it (a
  // quote 7 under its baseline); a role at the line's end, on its baseline in the time's color
  const nameFoot = m.authorLineHeight - baselineIn(m.authorLineHeight, m.authorSize)
  const authorLine = hasAuthor ? (
    <View style={[hasRole ? styles.authorRow : null, { marginBottom: quoted ? MESSAGE_REPLY.underName - nameFoot : m.authorGap }]}>
      <TextColorProvider value={authorColor ?? colors.color}>
        {hasWords(author) ? (
          <Text
            weight="semibold"
            numberOfLines={1}
            style={[{ fontSize: m.authorSize, lineHeight: m.authorLineHeight, color: authorColor ?? colors.color }, hasRole ? styles.authorName : null]}
          >
            {author}
          </Text>
        ) : (
          author
        )}
      </TextColorProvider>
      {hasRole ? (
        <View {...(named ? UNSEEN : null)} style={styles.role}>
          <TextColorProvider value={timeInk}>
            <Text
              weight="regular"
              numberOfLines={1}
              style={{
                fontSize: MESSAGE_ROLE.size,
                lineHeight: m.authorLineHeight,
                color: timeInk,
                marginTop: baselineIn(m.authorLineHeight, m.authorSize) - baselineIn(m.authorLineHeight, MESSAGE_ROLE.size),
              }}
            >
              {role}
            </Text>
          </TextColorProvider>
        </View>
      ) : null}
    </View>
  ) : null
  const quote = quoted ? (
    <ReplyQuote
      reply={quoted}
      ink={outgoing ? outgoingColors(theme).accentText : theme.isAndroid ? theme.material.primary : authorInk(theme, quoted.author, quoted.color)}
      words={colors.color}
      label={replyWords!}
      hidden={named}
      // A hold on the quote is the bubble's: its menu
      onLongPress={onLongPress}
      // The words' first baseline 21.67 under it (iOS), Material's 4 on Android; over a picture alone it takes the
      // picture's width, in from the bubble's sides as over words, the picture 6 under it (4 on Android)
      style={
        quotedMedia
          ? {
              marginHorizontal: m.padX - rim,
              marginBottom: theme.isAndroid ? MESSAGE_REPLY.android.gap : MESSAGE_REPLY.overMedia,
              ...(Platform.OS === "web" ? null : styles.replyInRow),
            }
          : {
              marginBottom: words ? (theme.isAndroid ? MESSAGE_REPLY.android.gap : m.padTop) : MESSAGE_REPLY.android.gap,
              // Telegram's block 8 in from the bubble's sides, the words 9
              ...(theme.isAndroid ? { marginHorizontal: MESSAGE_REPLY.android.side - m.padX } : null),
            }
      }
      testID={replyTestID}
    />
  ) : null
  const padTop = hasAuthor ? m.authorTop : quoted && !theme.isAndroid ? MESSAGE_REPLY.alone : m.padTop
  // A picture under a quote: in the bubble's rim, its foot's corners the bubble's less the rim, its top's those
  // between the bubbles of a run, where it meets the quote's part of the bubble
  const underQuote = (inner: ReactNode) => (
    <View
      style={[
        styles.media,
        Object.fromEntries(
          Object.entries(corners).map(([key, value]) => [key, Math.max(0, (key.includes("Top") ? m.joinRadius : (value as number)) - rim)]),
        ),
      ]}
    >
      {inner}
    </View>
  )
  // The bubble's own fill round a quote and a picture: the quote as over words, the picture in the rim under it
  const quotedFrame: ViewStyle = { backgroundColor: colors.background, paddingTop: hasAuthor ? m.authorTop : padTop, paddingHorizontal: rim, paddingBottom: rim }
  const content = (
    <TextColorProvider value={colors.color}>
      {authorLine}
      {quotedMedia ? <View style={styles.replyOverMedia}>{quote}</View> : quote}
      {words ? (
        <Text style={{ fontSize: m.fontSize, lineHeight: m.lineHeight, color: colors.color }}>
          {children}
          {room}
        </Text>
      ) : quotedMedia ? (
        <MediaActionsContext.Provider value={registerMediaAction}>
          <MediaMarksContext.Provider value={marks}>{underQuote(children)}</MediaMarksContext.Provider>
        </MediaActionsContext.Provider>
      ) : (
        <MediaActionsContext.Provider value={registerMediaAction}>
          <MediaMarksContext.Provider value={marks}>{children}</MediaMarksContext.Provider>
        </MediaActionsContext.Provider>
      )}
      {timeAt === "below" ? timeBlock(timeInk, checksInk, named, styles.timeBelow) : null}
    </TextColorProvider>
  )
  // The time drawn over the bubble's foot at its end, on the room the last line keeps for it
  // The room is kept at the words' own end: Hebrew words in a left-to-right layout end at the left of their last line,
  // so the time stands at the start there
  const wordsEndAtStart = timeAt === "line" && (wordsRunRightToLeft(children) ?? rtl) !== rtl
  const lineTime =
    timeAt === "line"
      ? timeBlock(timeInk, checksInk, true, [styles.timeOver, { bottom: timeBottom(m, timeType) }, wordsEndAtStart ? { start: m.padX } : { end: m.padX }])
      : null
  // Over a photo, white in a dark capsule at its corner
  const photoTime =
    timeAt === "photo" ? (
      <MediaMarksContext.Provider value={marks}>
        {timeBlock(MESSAGE_TIME.pill.color, MESSAGE_TIME.pill.color, named, [styles.timeOver, styles.timePill, pillGrown(theme), { bottom: MESSAGE_TIME.pill.inset + rim, end: MESSAGE_TIME.pill.inset + rim }], true)}
      </MediaMarksContext.Provider>
    ) : null
  if (hasReacted) {
    // The reactions in the bubble are buttons of their own: the content is the bubble's element for presses and screen
    // readers (its menu, its name), the capsules stand beside it, not inside it, where VoiceOver would read them as one.
    // The content keeps the bubble's padding over and at its sides; the capsules stand 9.67 under the last baseline (3
    // under the text's frame), 1 out from the text and 5.67 over the bubble's foot. Under a photo they stand outside
    // the bubble, 6 under it at the sender's side, on the page: on iOS in the incoming bubble's colors over the page's,
    // as the messenger's take them on a plain page, where its white plate for a wallpaper would not show; Android keeps
    // its bubble's (a tint of the accent over the bubble's tone, which shows on the page)
    const padX = media ? 0 : m.padX
    const lineFoot = m.lineHeight - baselineIn(m.lineHeight, m.fontSize)
    const contentStyle = quotedMedia
      ? { paddingTop: quotedFrame.paddingTop, paddingHorizontal: rim, paddingBottom: rim }
      : { paddingHorizontal: padX, paddingTop: media ? 0 : padTop, paddingBottom: media ? 0 : REACTED.baseline - lineFoot }
    const element =
      onPress || onLongPress ? (
        <Pressable {...a11y} onPress={onPress} onLongPress={onLongPress} style={contentStyle}>
          {content}
        </Pressable>
      ) : (
        <View {...a11y} accessible={named || undefined} accessibilityRole={a11y.accessibilityRole ?? (named && media ? "image" : undefined)} style={contentStyle}>
          {content}
        </View>
      )
    const row = (
      <ReactionToneContext.Provider value={reactionTone(theme, media && !theme.isAndroid ? "page" : direction)}>
        <View
          accessibilityRole="list"
          style={[
            styles.reacted,
            media
              ? { marginTop: REACTED.under, alignSelf: outgoing ? "flex-end" : "flex-start" }
              : { marginHorizontal: padX - REACTED.out, marginBottom: REACTED.bottom },
          ]}
        >
          {reacted}
          {/* At the end of the row, its foot near the capsules' (on a row of its own where the last one has no room) */}
          {timeAt === "row" ? timeBlock(timeInk, checksInk, named, [styles.timeEnd, { marginEnd: REACTED.out, marginBottom: MESSAGE_TIME.rowBottom }]) : null}
        </View>
      </ReactionToneContext.Provider>
    )
    const inner = (
      <>
        <View
          ref={ref}
          style={[
            styles.bubble,
            corners,
            quotedMedia
              ? [{ backgroundColor: colors.background }, outgoing ? styles.mediaEnd : null]
              : media
                ? [styles.media, mediaFrame, outgoing ? styles.mediaEnd : null]
                : { backgroundColor: colors.background, minWidth: m.minWidth },
            style,
          ]}
        >
          {tailShape}
          {media && !quotedMedia ? clip(element) : element}
          {media ? null : row}
          {photoTime}
        </View>
        {media ? row : null}
      </>
    )
    // A press or a hold anywhere on the message, beside its capsules too (the row's room, the time, the padding), is
    // the message's, as in the messenger: the whole of it takes them, as no element of its own and no tab stop
    // (react-native-web's Pressable is one unless its tabIndex says otherwise), so the content stays the one a screen
    // reader and the keyboard reach and the capsules buttons of their own (the innermost press target gets a press)
    return onPress || onLongPress ? (
      <Pressable testID={testID} accessible={false} focusable={false} tabIndex={-1} importantForAccessibility="no" onPress={onPress} onLongPress={onLongPress} style={styles.bubbleBox}>
        {inner}
      </Pressable>
    ) : (
      <View testID={testID} style={styles.bubbleBox}>
        {inner}
      </View>
    )
  }
  // A tailed photo: its picture is drawn into the bubble's one shape, the tail's notch and all, over the bubble's fill
  // and under a rim of it inside the outline, as the messenger's (its picture reaching into the tail); the Image itself
  // stays, unseen, for the bubble's size, its loading and its name
  // Its box as laid out (a constrained Image is smaller than its style says); the style's size until the first layout
  const photoBox =
    measured ?? (photo != null && photo.width != null && photo.height != null ? { width: photo.width + 2 * rim, height: photo.height + 2 * rim } : null)
  const photoShape =
    photo != null && photoBox != null
      ? (() => {
          const { width, height } = photoBox
          const outline = tailedOutline(width, height, { top: corner(joinTop), topFar: m.radius, bottomFar: m.radius, bottom: m.radius }, left)
          const out = TAIL.tip
          return (
            <Svg
              pointerEvents="none"
              {...UNSEEN}
              width={width + out}
              height={height}
              viewBox={`${left ? -out : 0} 0 ${width + out} ${height}`}
              style={[styles.photoShape, outgoing ? { end: -out } : { start: -out }]}
            >
              <Defs>
                <ClipPath id={clipId}>
                  <Path d={outline} />
                </ClipPath>
              </Defs>
              <Path d={outline} fill={colors.background} />
              <SvgImage
                href={photo.source}
                x={left ? rim - out : rim}
                y={rim}
                width={width - 2 * rim + out}
                height={height - 2 * rim}
                preserveAspectRatio={photo.fit}
                clipPath={`url(#${clipId})`}
              />
              <Path d={outline} fill="none" stroke={colors.background} strokeWidth={2 * rim} clipPath={`url(#${clipId})`} />
            </Svg>
          )
        })()
      : null
  const measure =
    photo != null
      ? (event: LayoutChangeEvent) => {
          const { width, height } = event.nativeEvent.layout
          if (measured?.width !== width || measured?.height !== height) setMeasured({ width, height })
        }
      : undefined
  const body = (
    <View
      ref={ref}
      onLayout={measure}
      style={[
        styles.bubble,
        corners,
        photoShape != null
          ? { padding: rim }
          : quotedMedia
            ? quotedFrame
            : media
              ? [styles.media, mediaFrame]
              : { backgroundColor: colors.background, minWidth: m.minWidth, paddingHorizontal: m.padX, paddingTop: padTop, paddingBottom: m.padBottom },
        style,
      ]}
    >
      {tailShape}
      {photoShape != null ? <View style={styles.unseenPhoto}>{clip(content)}</View> : media && !quotedMedia ? clip(content) : content}
      {photoShape}
      {lineTime}
      {photoTime}
    </View>
  )
  if (!onPress && !onLongPress) {
    // A bubble with a name of its own (a photo's) is one element for a screen reader, an image when it is a photo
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
 * A chat message as a messenger draws it on iOS and Google Messages on Android: a bubble at the trailing side in the
 * sender's color (outgoing) or at the leading side in gray (incoming). On iOS the messenger's bubble of radius 16, 8
 * between the messages of a run, and its tail on the last of a run; on Android Material's rounded bubble with small
 * corners between the messages of a run. A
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
  authorColor,
  role,
  reply,
  replyLabel = "Reply to",
  edited = false,
  editedLabel = "edited",
  replies,
  repliesLabel = repliesWords,
  avatar,
  receipt,
  receiptLabel,
  media = false,
  onPress,
  onLongPress,
  menu,
  reactions,
  reactionsLabel = "Reactions",
  reacted,
  time,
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
  const start = group === "single" || group === "first"
  const end = group === "single" || group === "last"
  const danger = theme.colors.textDanger
  // Android retries with a press on the bubble, Google Messages' "Tap to try again"
  const retries = failed && theme.isAndroid && onRetry != null && !onPress
  const press = retries ? () => onRetry() : onPress
  // On iOS the name stands in the bubble over its words, as the messenger's group; over the bubble on Android and over
  // a photo
  const hasAuthor = author != null && author !== false
  const authorInside = hasAuthor && !theme.isAndroid && !media
  // The sender's picture: every incoming bubble of a run keeps its room, the last one shows it
  const pictured = avatar != null && avatar !== false && !outgoing
  // The bubble's outline, which it gives on Android for the dimming of its menu
  const outlineRef = useRef<BubbleOutline | null>(null)
  const bubble = (
    <Bubble
      direction={direction}
      group={group}
      media={media}
      reacted={reacted}
      time={time}
      author={authorInside ? author : undefined}
      // The reader's own bubble names in its ink (white in the accent), as the messenger's accent text in it: the
      // seven colors are the others' names, on the incoming gray
      authorColor={authorInside && !outgoing ? authorInk(theme, author, authorColor) : undefined}
      role={authorInside ? role : undefined}
      reply={reply}
      replyLabel={replyLabel}
      edited={edited}
      editedLabel={editedLabel}
      replies={replies}
      repliesLabel={repliesLabel}
      replyTestID={testID ? `${testID}-reply` : undefined}
      // A message not sent has no checks, as the messenger's: its mark beside the bubble tells it
      receipt={failed ? undefined : receipt}
      receiptLabel={receiptLabel}
      onPress={press}
      onLongPress={onLongPress}
      outlineRef={outlineRef}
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
        <ContextMenu.Trigger shape="element" radius={m.radius} outline={theme.isAndroid ? (box) => outlineRef.current?.(box) : undefined}>
          {bubble}
        </ContextMenu.Trigger>
        {reactions != null ? (
          <ContextMenu.Accessory accessibilityLabel={reactionsLabel} tail={!theme.isAndroid} testID={testID ? `${testID}-reactions` : undefined}>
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
  // Messages' words under a failed message; the messenger's (iOS with a receipt) has its mark alone
  const statusContent = status ?? (failed && (theme.isAndroid || receipt == null) ? "Not Delivered" : null)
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
  const captionInk = theme.isAndroid ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  const statusColor = failed ? danger : captionInk
  // The status stands under the bubble's body, in from its side; a mark beside the bubble moves it in with the body
  const inset = m.statusInset + (mark ? MARK + MARK_GAP : 0)
  return (
    <View
      testID={testID}
      style={[
        styles.row,
        // The sender's side keeps the gutter, the other the room a bubble never takes
        {
          paddingStart: outgoing ? m.far : m.gutter + (pictured ? m.avatarInset : 0),
          paddingEnd: outgoing ? m.gutter : m.far,
          // iOS halves the room over and under each bubble, as the messenger's items keep it, so a date or a service
          // line between two runs stands as far from both: Android keeps it under
          ...(theme.isAndroid
            ? { marginBottom: end ? m.groupGap : m.gap }
            : { marginTop: (start ? m.groupGap : m.gap) / 2, marginBottom: (end ? m.groupGap : m.gap) / 2 }),
          alignItems: outgoing ? "flex-end" : "flex-start",
        },
        style,
      ]}
    >
      {hasAuthor && !authorInside ? (
        <View style={[{ paddingHorizontal: m.padX, marginBottom: theme.isAndroid ? 4 : 2 }, role != null && role !== false ? styles.captionRow : null]}>
          {caption(author, captionInk)}
          {role != null && role !== false ? (
            <TextColorProvider value={captionInk}>
              <Text variant={theme.isAndroid ? "caption1" : "caption2"} weight="regular" style={{ color: captionInk, marginStart: MESSAGE_ROLE.captionGap }}>
                {role}
              </Text>
            </TextColorProvider>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.line, { maxWidth: `${m.maxWidth}%` }, outgoing ? styles.lineOutgoing : null]}>
        {pictured && end ? (
          // At the screen's edge, its foot on the line's: the bubble's, or under a photo the reactions' outside it, as the
          // messenger's message ends under them
          <View style={[styles.avatar, { start: m.avatarEdge - m.gutter - m.avatarInset }]}>
            {isValidElement(avatar) && avatar.type === Avatar && (avatar.props as AvatarProps).size == null
              ? cloneElement(avatar as ReactElement<AvatarProps>, { size: m.avatarSize })
              : avatar}
          </View>
        ) : null}
        <View style={[styles.bubbleSlot, HOLD]}>{lifted}</View>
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

/**
 * A touch and hold on a bubble on the web opens its menu, never a text selection or the browser's own callout (Safari's
 * Copy and Look Up, an image's Save), as in the messenger, where a message's words are copied from its menu.
 */
const HOLD = NO_HOLD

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
 * The time between messages, centered: on iOS the messenger's date pill (22 tall and round, 13 medium 6 in, in a row of
 * 34: "Today", "November 28"); on Android Telegram's pill's shape (MESSAGE_PILL_ANDROID), 22.67 tall with corners of 11,
 * 14 medium, in iOS's colors (its light pill under the secondary label by day, as iOS's at night).
 */
function MessageTime({ day, time, children, style, testID }: MessageTimeProps) {
  const theme = useTheme()
  if (!theme.isAndroid) {
    const pill = pillColors(theme, false)
    return (
      <View testID={testID} accessibilityRole="header" style={[styles.pillRow, style]}>
        <View style={[styles.pill, { minHeight: MESSAGE_PILL.height, paddingHorizontal: MESSAGE_PILL.dateInset, backgroundColor: pill.background }]}>
          <TextColorProvider value={pill.color}>
            <Text weight="medium" numberOfLines={1} align="center" style={{ fontSize: MESSAGE_PILL.size, lineHeight: MESSAGE_PILL.height, color: pill.color }}>
              {children ?? (
                <>
                  {day}
                  {day != null && time != null ? " " : null}
                  {time}
                </>
              )}
            </Text>
          </TextColorProvider>
        </View>
      </View>
    )
  }
  const p = MESSAGE_PILL_ANDROID
  const { background, color } = pillColors(theme, false)
  return (
    <View testID={testID} accessibilityRole="header" style={[styles.pillRow, { marginTop: p.top, marginBottom: p.bottom }, style]}>
      <View style={[styles.pill, { borderRadius: p.radius, paddingVertical: p.padding, paddingHorizontal: p.inset, backgroundColor: background }]}>
        <TextColorProvider value={color}>
          <Text weight="medium" align="center" style={{ fontSize: p.size, lineHeight: p.lineHeight, color }}>
            {children ?? (
              <>
                {day}
                {day != null && time != null ? " " : null}
                {time}
              </>
            )}
          </Text>
        </TextColorProvider>
      </View>
    </View>
  )
}
MessageTime.displayName = "Message.Time"

export type MessageSystemProps = {
  /** The line: "You're connected", "Message deleted", a notice about the conversation. */
  children?: ReactNode
  /**
   * A photo under the line, the group's new one: content that fills a square of 212 (an Image of width and height
   * "100%"), its corners round, on iOS in the messenger's frame.
   */
  photo?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A quiet line between messages, centered: what happened in the conversation, not a message. On iOS the messenger's
 * service pill (13 regular 7 in, 22 tall a line); on Android Telegram's service message's shape and size (14 on its
 * line, 3 over and under the words and 8 at their sides, corners of 11), its lines wrapping in one pill, in iOS's colors
 * and weight (regular words in the secondary label on its light pill by day, as iOS's at night). A name in it
 * is a `Text` with `weight="semibold"`, as the messenger sets who did it: a Text set in words takes their size and
 * color. `photo` stands under it, the group's new photo, as the messenger shows one.
 */
function MessageSystem({ children, photo, style, testID }: MessageSystemProps) {
  const theme = useTheme()
  // Words, with any inline text among them, are set in the line's text; a Text of its own takes its color
  const words = hasWords(children)
  if (!theme.isAndroid) return <ServiceLine words={words} photo={photo} style={style} testID={testID}>{children}</ServiceLine>
  return <AndroidServiceLine words={words} photo={photo} style={style} testID={testID}>{children}</AndroidServiceLine>
}
MessageSystem.displayName = "Message.System"

/**
 * Android's service line: Telegram's, in the date's pill and words; lines that wrap stand in one stepped pill
 * (ANDROID_SERVICE_SHAPE), from the lines' widths as they are laid out, a pill round them all until those are known.
 */
function AndroidServiceLine({ words, photo, children, style, testID }: { words: boolean; photo?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const theme = useTheme()
  const p = MESSAGE_PILL_ANDROID
  const { background, color } = pillColors(theme, true)
  const { box, width, lines, pitch, onLayout, onTextLayout } = useServiceLines(words, p.lineHeight)
  const shaped = words && lines.length > 1 && width > 0
  const height = (lines[lines.length - 1]?.top ?? 0) + pitch + 2 * ANDROID_SERVICE_SHAPE.pad
  return (
    <View testID={testID} style={[styles.pillRow, { marginTop: p.top, marginBottom: p.bottom }, style]}>
      <TextColorProvider value={color}>
        {words ? (
          <View
            ref={box}
            onLayout={onLayout}
            style={[styles.pill, { borderRadius: p.radius, paddingVertical: p.padding, paddingHorizontal: p.inset }, shaped ? null : { backgroundColor: background }]}
          >
            {shaped ? (
              <Svg {...UNSEEN} pointerEvents="none" width={width} height={height} style={styles.serviceShape}>
                <Path d={androidServiceShapePath(lines, pitch, width / 2)} fill={background} />
              </Svg>
            ) : null}
            <Text weight="regular" align="center" onTextLayout={onTextLayout} style={{ fontSize: p.size, lineHeight: p.lineHeight, color }}>
              {children}
            </Text>
          </View>
        ) : (
          children
        )}
      </TextColorProvider>
      {photo != null ? (
        <View testID={testID ? `${testID}-photo` : undefined} style={[styles.servicePhoto, styles.servicePhotoAndroid]}>
          {photo}
        </View>
      ) : null}
    </View>
  )
}

export type MessageUnreadProps = {
  /** The words in the band. @default "Unread Messages" */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * Where the unread messages start, as the messenger marks them: a band across the whole conversation, edge to edge,
 * its words in the middle. On iOS 25 tall with 13 regular words, white by day under the pills' gray words (141,142,147)
 * and 27,27,27 at night under white ones; on Android the messenger's compact strip, 27 tall with 14 medium words, the
 * surface container high under the variant ink. It stands over the first message not yet read, a day's pill under it
 * where the day changes. --message-unread-background, --message-unread-color; over a wallpaper, as the messenger's
 * other themes draw it, --message-unread-border rules it above and below with a pixel line (white at 90% under the
 * words 134,134,141 and black at 20% for the lines, by day).
 */
function MessageUnread({ children = "Unread Messages", style, testID }: MessageUnreadProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = android ? MESSAGE_UNREAD.android : MESSAGE_UNREAD.ios
  const dark = theme.scheme === "dark"
  const background = theme.color("--message-unread-background", android ? theme.material.surfaceContainerHigh : dark ? "rgb(27, 27, 27)" : "#ffffff")
  const color = theme.color("--message-unread-color", android ? theme.material.onSurfaceVariant : dark ? "#ffffff" : "rgb(141, 142, 147)")
  // Over a wallpaper the messenger's other themes rule the band above and below with a pixel line (black at 20% by
  // day), within its 25; its day theme on its plain page has none
  const border = theme.color("--message-unread-border", "transparent")
  const ruled = border !== "transparent" ? StyleSheet.hairlineWidth : 0
  return (
    <View
      testID={testID}
      accessibilityRole="header"
      style={[
        styles.unread,
        { minHeight: m.height, marginTop: m.top, marginBottom: m.bottom, paddingHorizontal: m.inset, backgroundColor: background },
        ruled ? { borderTopWidth: ruled, borderBottomWidth: ruled, borderColor: border } : null,
        style,
      ]}
    >
      <TextColorProvider value={color}>
        <Text weight={android ? "medium" : "regular"} numberOfLines={1} align="center" style={{ fontSize: m.size, lineHeight: m.height - 2 * ruled, color }}>
          {children}
        </Text>
      </TextColorProvider>
    </View>
  )
}
MessageUnread.displayName = "Message.Unread"

/**
 * A service line's lines with words as laid out (their widths and tops under the first) and the words' line height,
 * with the width of the box they stand in (`box`, `onLayout`; `onTextLayout` for its Text): larger text makes the
 * lines taller and farther apart, and the shape grows with them; a blank line leaves a gap. The web lays the words out
 * without telling their lines: the box and its lines are read from the page after each layout.
 */
function useServiceLines(words: boolean, line: number) {
  const box = useRef<ComponentRef<typeof View>>(null)
  const [width, setWidth] = useState(0)
  const [laid, setLaid] = useState<{ lines: ServiceShapeLine[]; pitch: number }>({ lines: [], pitch: line })
  const keepLines = useCallback((lines: ServiceShapeLine[], pitch: number) => {
    const near = (a: number, b: number) => Math.abs(a - b) < 0.5
    setLaid((was) =>
      was.lines.length === lines.length && near(was.pitch, pitch) && was.lines.every((each, index) => near(each.width, lines[index].width) && near(each.top, lines[index].top))
        ? was
        : { lines, pitch },
    )
  }, [])
  const web = Platform.OS === "web"
  const readPage = useCallback(() => {
    const read = webLineWidths(box.current)
    if (!read) return
    setWidth(read.width)
    keepLines(read.lines, read.pitch ?? line)
  }, [keepLines, line])
  useLayoutEffect(() => {
    if (web && words) readPage()
  })
  const onLayout = (event: LayoutChangeEvent) => {
    if (web) {
      if (words) readPage()
    } else setWidth(event.nativeEvent.layout.width)
  }
  const onTextLayout = (event: TextLayoutEvent) => {
    const shown = event.nativeEvent.lines
    const origin = shown[0]?.y ?? 0
    keepLines(
      shown.filter((each) => each.width > 0).map((each) => ({ width: each.width, top: each.y - origin })),
      shown[0]?.height ?? line,
    )
  }
  return { box, width, lines: laid.lines, pitch: laid.pitch, onLayout, onTextLayout: web ? undefined : onTextLayout }
}

/**
 * iOS's service line: one line a capsule 22 tall, its words 7 in; several lines each a capsule of its own, as the
 * messenger draws them (SERVICE_SHAPE), from the lines' widths as they are laid out (`onTextLayout`; on the web their
 * boxes), a capsule round them all until those are known.
 */
function ServiceLine({ words, photo, children, style, testID }: { words: boolean; photo?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const theme = useTheme()
  const pill = pillColors(theme, true)
  // The messenger's lines 22 tall each, their text 15.67 apart: the pill 3.17 over the first and under the last
  const line = theme.length("--message-service-line-height", MESSAGE_PILL.serviceLine)
  const { box, width, lines, pitch, onLayout, onTextLayout } = useServiceLines(words, line)
  const shaped = words && lines.length > 1 && width > 0
  // The page rounds a line height it reports (15.6667): a capsule grows only with a line grown
  const capsule = MESSAGE_PILL.height + (pitch - line > 0.5 ? pitch - line : 0)
  // The pill reaches past its words by half of what a capsule has over a line
  const past = (MESSAGE_PILL.height - line) / 2
  // The messenger's photo frame stands 8 under the words (the photo 10) and its row ends at the frame, where a line's
  // ends 2 under its words: the room under it is the line's and the 1.17 its pill reaches past that
  const photoRow = photo != null ? { marginBottom: MESSAGE_PILL.serviceBottom + past - MESSAGE_SERVICE_PHOTO.wordsEnd } : null
  // The frame in an incoming bubble's color (the messenger's white by day), its stroke a blue gray at 50% by day and
  // the frame's own at night
  const frame = messageColors(theme, "incoming").background
  return (
    <View testID={testID} style={[styles.pillRow, styles.serviceRow, photoRow, style]}>
      <View
        ref={box}
        onLayout={onLayout}
        style={[
          styles.pill,
          { minHeight: MESSAGE_PILL.height, paddingHorizontal: SERVICE_SHAPE.inset, paddingVertical: (MESSAGE_PILL.height - line) / 2 },
          shaped ? null : { backgroundColor: pill.background },
        ]}
      >
        {shaped ? (
          <Svg {...UNSEEN} pointerEvents="none" width={width} height={capsule + (lines[lines.length - 1]?.top ?? 0)} style={styles.serviceShape}>
            <Path d={serviceShapePath(lines, width, capsule)} fill={pill.background} />
          </Svg>
        ) : null}
        <TextColorProvider value={pill.color}>
          {words ? (
            <Text weight="regular" align="center" onTextLayout={onTextLayout} style={{ fontSize: MESSAGE_PILL.size, lineHeight: line, color: pill.color }}>
              {children}
            </Text>
          ) : (
            children
          )}
        </TextColorProvider>
      </View>
      {photo != null ? (
        <View
          style={[
            styles.servicePhotoFrame,
            { marginTop: MESSAGE_SERVICE_PHOTO.frameGap - past, backgroundColor: frame },
          ]}
        >
          <View testID={testID ? `${testID}-photo` : undefined} style={styles.servicePhoto}>
            {photo}
          </View>
          {/* The stroke over the frame's edge, apart from the photo: a screen of 1x draws a half point as a whole one */}
          <View pointerEvents="none" style={[styles.servicePhotoStroke, { borderColor: theme.scheme === "dark" ? frame : MESSAGE_SERVICE_PHOTO_STROKE }]} />
        </View>
      ) : null}
    </View>
  )
}

/**
 * The photo under a service line on iOS, as the messenger's open-source code sets it (ChatMessageActionBubbleContentNode):
 * 212 square with corners of 15.5, in a frame 2 out of it with corners of 16 and a stroke of 0.5, the frame 8 under the
 * line's words; on Android 8dp under the line with Material's large corners (16dp).
 */
const MESSAGE_SERVICE_PHOTO_STROKE = "rgba(134, 169, 201, 0.5)"

export const MESSAGE_SERVICE_PHOTO = { size: 212, radius: 15.5, frame: 2, frameRadius: 16, stroke: 0.5, frameGap: 8, wordsEnd: 2, androidGap: 8, androidRadius: 16 } as const

/**
 * A reaction's capsule in a bubble, as the messenger's open-source iOS code lays it out (and its conversations show
 * at 430pt @3x): 30 tall, the emoji 20 at 11 in; the pictures of who gave it 24 each, 4 after it, every 14 (overlapping
 * by 10), the one before over the next, which is cut 1.5 around it so the capsule shows between them, their initials
 * in the middle of their own circle, a cut one's too; the capsule 42 wide and 28 for the first
 * picture, 12 for each next and 2 less for one alone (68, 82, 94: 9 from the end, 7 with three); a count instead, 11
 * medium in the ink, 5 after the emoji and 9 from the end (8 after its last digit counted at its widest, rounded up).
 * The capsules stand 1 out from the bubble's text, 10 under its last line's baseline and 5.67 over the bubble's foot,
 * 6 apart both ways.
 */
export const MESSAGE_REACTION = { height: 30, start: 11, emoji: 20, gap: 4, avatar: 24, overlap: 10, cut: 1.5, avatarEnd: 9, countGap: 5, count: 11, countEnd: 9 } as const
const REACTED = { baseline: 29 / 3, out: 1, bottom: 17 / 3, gap: 6, under: 6 }

/**
 * The time inside the bubble, as the messenger's code places it and its conversations show: 11 regular, ending where
 * the text ends; on the last line, its baseline 4 under the line's; at the end of the reactions' last row, its
 * baseline 3 over their foot (a row of its own where that one has no room); over a photo, white in a capsule of black
 * at 30%, 18 tall with the time 7 in, 6 from the photo's end and foot.
 */
export const MESSAGE_TIME = { size: 11, lineHeight: 13, drop: 4, rowBottom: 0.5, pill: { height: 18, inset: 6, padding: 7, fill: "rgba(0, 0, 0, 0.3)", color: "#ffffff" } } as const

/** Android's time: 12 on a line of 14, Telegram's `chat_timePaint` (its checks on the time's baseline as ever). */
export const MESSAGE_TIME_ANDROID = { size: 12, lineHeight: 14 } as const

/** The time's type on the theme's platform: iOS's 11 on 13, Android's 12 on 14. */
export function messageTimeType(theme: Theme): { size: number; lineHeight: number } {
  return theme.isAndroid ? MESSAGE_TIME_ANDROID : MESSAGE_TIME
}

/**
 * The messenger's checks after the time of an outgoing message, as its open-source iOS code draws them: 11 by 9 (its
 * 11 of 17), a stroke of 0.99 with round ends and joins from 1 in; the sent one 1 after the time, the read one's second
 * stroke 6 further (the long arm alone, its short one under the first's); the time keeps 13 for them, so they reach 5
 * into the bubble's padding; their foot on the time's baseline (the box's top 8.47 over it).
 */
export const MESSAGE_RECEIPT = { width: 11, height: 9, room: 13, sent: 1, read: 7, top: 8.47, stroke: 0.99 } as const
const CHECK_FULL =
  "M0,4 L2.95157047,6.95157047 C2.97734507,6.97734507 3.01913396,6.97734507 3.04490857,6.95157047 C3.04548448,6.95099456 3.04604969,6.95040803 3.04660389,6.9498112 L9.5,0"
const CHECK_PARTIAL = "M0.5,7 L7,0"
/** The checks' room in the last line's unseen copy: a figure space and two no-break ones, 13.13 in Inter at 11. */
const RECEIPT_ROOM = "\u2007\u00a0\u00a0"
const RECEIPT_WORDS: Record<MessageReceipt, string> = { sending: "Sending", sent: "Sent", read: "Read" }

/**
 * The messenger's clock while a message is sending, as its code draws it in the checks' room: a circle of 11 (a stroke
 * of 1), the hour hand 2.5 up from its middle, turning once in 6 s, the minute hand 4.5 across, once a second; 3 after
 * the time and 1 over the checks' box. Still with reduced motion.
 */
export const MESSAGE_CLOCK = { size: 11, stroke: 1, start: 3, rise: 1, hourFrom: 3, hour: 6000, minute: 1000 } as const

/**
 * The messenger's quote of the message a message answers, measured on its conversations at 3x and from its code. iOS:
 * a box 40 tall with corners of 4, a stripe of 3 at its start, its fill the quote's color at 10%; the author semibold
 * 14 in that color over the words 14, on lines of 17, their baselines 15.67 and 32.67 under its top, 9 in and 8 from
 * its end; 7 under the name's baseline, or 11 under the bubble's top without a name; the words' first baseline 21.67
 * under it. Android: Telegram's (its ReplyMessageLine and ChatMessageCell), corners of 5 (a third of the bubble's 17), a
 * bar of 3, the name 14 medium over the words 14 on Roboto's lines of 16.67, 4 over and under them, 9 in and 8 from its
 * end; 8 in from the bubble's sides and 4 over the words.
 */
export const MESSAGE_REPLY = {
  height: 40,
  radius: 4,
  stripe: 3,
  inset: 9,
  end: 8,
  size: 14,
  lineHeight: 17,
  titleBaseline: 47 / 3,
  wash: 0.1,
  underName: 7,
  alone: 11,
  /** The quote over a picture alone: under it, the picture (6 on iOS, the words' 4 on Android). */
  overMedia: 6,
  /** The picture it answers: corners of 4, 4 under the quote's top, the words 6 after it; two author lines square. */
  picture: { radius: 4, top: 4, gap: 6 },
  android: { radius: 5, stripe: 3, padding: 4, inset: 9, end: 8, lineHeight: 50 / 3, gap: 4, side: 8 },
} as const

/** The quote over a message's words: a button to the quoted message where the app takes a press. */
function ReplyQuote({
  reply,
  ink,
  words,
  label,
  hidden,
  onLongPress,
  style,
  testID,
}: {
  reply: MessageReply
  ink: string
  words: string
  label: string
  hidden: boolean
  onLongPress?: (event: GestureResponderEvent) => void
  style: ViewStyle
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const r = MESSAGE_REPLY
  const a = r.android
  const lineHeight = android ? a.lineHeight : r.lineHeight
  const box: ViewStyle = android
    ? { borderRadius: a.radius, paddingVertical: a.padding, paddingStart: a.inset, paddingEnd: a.end, minHeight: reply.picture != null ? 2 * a.lineHeight + 2 * a.padding : undefined }
    : {
        // 40 tall at the default text size, growing with a larger one
        minHeight: r.height,
        borderRadius: r.radius,
        paddingTop: r.titleBaseline - baselineIn(r.lineHeight, r.size),
        paddingBottom: r.height - 2 * r.lineHeight - (r.titleBaseline - baselineIn(r.lineHeight, r.size)),
        paddingStart: r.inset,
        paddingEnd: r.end,
      }
  // The picture it answers at the words' start, two of the author's lines square, the words after it
  const inset = android ? a.inset : r.inset
  const side = 2 * lineHeight
  const picture =
    reply.picture == null ? null : (
      <View
        {...UNSEEN}
        pointerEvents="none"
        testID={testID ? `${testID}-picture` : undefined}
        style={[styles.replyPicture, { width: side, height: side, borderRadius: r.picture.radius, top: android ? a.padding : r.picture.top, start: inset }]}
      >
        {isValidElement(reply.picture) ? reply.picture : <Image source={reply.picture} resizeMode="cover" style={StyleSheet.absoluteFill} />}
      </View>
    )
  const shift = picture ? { marginStart: side + r.picture.gap } : null
  const inside = (
    <>
      <View style={[styles.replyStripe, { width: android ? a.stripe : r.stripe, backgroundColor: ink }]} />
      {picture}
      <Text weight={android ? "medium" : "semibold"} numberOfLines={1} style={[{ fontSize: r.size, lineHeight, color: ink }, shift]}>
        {reply.author}
      </Text>
      <TextColorProvider value={words}>
        <Text weight="regular" numberOfLines={1} style={[{ fontSize: r.size, lineHeight, color: words }, shift]}>
          {reply.text}
        </Text>
      </TextColorProvider>
    </>
  )
  const look = [styles.reply, box, { backgroundColor: withAlpha(ink, r.wash) }, style]
  if (reply.onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={reply.onPress} onLongPress={onLongPress} testID={testID} style={look}>
        {inside}
      </Pressable>
    )
  }
  return (
    <View {...(hidden ? UNSEEN : { accessible: true, accessibilityLabel: label })} testID={testID} style={look}>
      {inside}
    </View>
  )
}

/** A corner of a message's picture. */
export type MessageMediaCorner = "top-start" | "top-end" | "bottom-start" | "bottom-end"

export type MessageMediaBadgeProps = {
  /** Its words (a timed photo's seconds, a video's length), or content of its own in white. */
  children?: ReactNode
  /** The corner of the picture it stands at. @default "top-start" */
  corner?: MessageMediaCorner
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** The time's capsule over a picture, grown by its line's growth at a larger text size (none at the default). */
function pillGrown(theme: Theme): ViewStyle | null {
  const growth = theme.lineGrowth(messageTimeType(theme).lineHeight)
  if (growth === 0) return null
  const height = MESSAGE_TIME.pill.height + growth
  return { height, borderRadius: height / 2 }
}

/**
 * A mark at a corner of a message's picture, in the capsule a photo's time stands in (`MESSAGE_TIME.pill`): white 11pt
 * on black at 30%, 18 tall, its words 7 in, 6 from the picture's corner, as the messenger marks its media (a timed
 * photo's seconds, a video's length). Put it in the picture's own box, over it: it takes no press, and the bubble's
 * name says what it marks.
 */
function MessageMediaBadge({ children, corner = "top-start", style, testID }: MessageMediaBadgeProps) {
  const p = MESSAGE_TIME.pill
  const theme = useTheme()
  const t = messageTimeType(theme)
  const [edge, side] = corner.split("-") as ["top" | "bottom", "start" | "end"]
  return (
    <MarkCapsule pointerEvents="none" testID={testID} style={[styles.timeOver, styles.timePill, pillGrown(theme), { [edge]: p.inset, [side]: p.inset }, style]}>
      <IconDefaultsProvider size={t.lineHeight - 1} color={p.color}>
      <TextColorProvider value={p.color}>
        {hasWords(children) ? (
          <Text weight="regular" numberOfLines={1} style={{ fontSize: t.size, lineHeight: t.lineHeight, color: p.color }}>
            {children}
          </Text>
        ) : (
          children
        )}
      </TextColorProvider>
      </IconDefaultsProvider>
    </MarkCapsule>
  )
}

/**
 * The capsule a mark over a picture stands in (`MESSAGE_TIME.pill`): its fill over a blur of what is under it
 * (`--message-media-blur`), and a mark a Spoiler over the picture keeps its dust from.
 */
function MarkCapsule({ style, children, ...rest }: ComponentProps<typeof View>) {
  // The fill over the blur, not under it, where the blur would take it in: the capsule's own (black at 30%), or the one
  // its style gives, in the corners its style gives
  const flat = StyleSheet.flatten(style)
  const fill = (flat?.backgroundColor as string | undefined) ?? MESSAGE_TIME.pill.fill
  const { corners, round } = markCorners(flat)
  const { ref: markRef, onLayout } = useMediaMark(round)
  return (
    <View {...rest} ref={markRef} onLayout={onLayout} style={[style, styles.markClear]}>
      <MarkBlur radius={MESSAGE_TIME.pill.height / 2} corners={corners} fill={fill} />
      {children}
    </View>
  )
}

export type MessageMediaButtonProps = Omit<IconButtonProps, "variant" | "color" | "mobileMaterial">

/** A control over a message's picture, as its bubble offers it to VoiceOver and TalkBack. */
type MediaAction = { label: string; run: (event: AccessibilityActionEvent) => void }
const MediaActionsContext = createContext<((action: MediaAction) => () => void) | null>(null)

/**
 * The round control over a message's picture (open, play, a timed photo's flame), on the fill of the picture's time
 * capsule, as the messenger's control over media shares the time's fill: an IconButton `2xl` (its largest icon too),
 * its icon white unless it sets its own color.
 */
function MessageMediaButton({ icon, size = "2xl", iconSize = "2xl", style, ...props }: MessageMediaButtonProps) {
  const white = isValidElement<{ color?: string }>(icon) && icon.props.color == null ? cloneElement(icon, { color: MESSAGE_TIME.pill.color }) : icon
  // A named or pressable bubble is one element to VoiceOver and TalkBack, the button inside it with it: the button's
  // press is an action of the bubble's, under the button's name
  const register = useContext(MediaActionsContext)
  const press = useRef(props.onPress)
  useLayoutEffect(() => {
    press.current = props.onPress
  })
  const label = props.accessibilityLabel
  // Not while the button takes no press: disabled, or inert (loading, unless it says otherwise), as Button reads it
  const blocked = props.disabled || (props.inert ?? props.loading)
  const offered = register != null && label != null && !blocked && props.onPress != null
  useEffect(() => {
    if (!offered || register == null || label == null) return
    // The press gets the action's event, which stops and prevents as a touch's does
    return register({ label, run: (event) => press.current?.(event as unknown as GestureResponderEvent) })
  }, [offered, register, label])
  // Round unless its style gives it corners of its own: the blur's others half its height, as the button's
  const { corners, round } = markCorners(StyleSheet.flatten(style))
  const { ref: markRef, onLayout } = useMediaMark(round)
  const [half, setHalf] = useState(0)
  // In a box of its own: a button stands at its row's start, so the box is what a centered picture centers. Its fill
  // stands over a blur of what is under it, a mark the picture's Spoiler keeps clear of
  return (
    <View>
      <View
        ref={markRef}
        onLayout={(event) => {
          onLayout(event)
          const next = event.nativeEvent.layout.height / 2
          setHalf((last) => (Math.abs(last - next) < 0.25 ? last : next))
        }}
        style={styles.markButton}
      >
        <MarkBlur radius={half > 0 ? half : 9999} corners={corners} />
        <IconButton
          {...props}
          icon={white}
          size={size}
          iconSize={iconSize}
          variant="ghost"
          mobileMaterial="flat"
          style={[{ backgroundColor: MESSAGE_TIME.pill.fill }, style]}
        />
      </View>
    </View>
  )
}

/** The role at the end of the name's line: 13 regular, at least 10 after the name and 1 in from the words' end; 6 after it outside the bubble. */
export const MESSAGE_ROLE = { size: 13, gap: 10, end: 1, captionGap: 6 } as const

/**
 * The messenger's count of a message's answers before its time: a curved arrow 10.5 by 8.67 standing on the time's
 * baseline, the count 4.6 after it and the time 5 after the count, all in the time's color.
 */
export const MESSAGE_REPLIES = { width: 10.5, height: 26 / 3, gap: 4.6, end: 5 } as const
const REPLY_ARROW = "M0 4.2L4.33 0.25L4.67 0.4V2.33C8.4 2.33 10.4 3.6 10.4 8.6H9.75C9.4 6.9 8.2 6 4.67 6V8.3L4.4 8.5Z"

/** A count of answers as the messenger shortens it, cut, not rounded: 999, 1K past 1,000, 3M past a million. */
export function formatReplies(count: number): string {
  const n = Math.max(0, Math.round(count))
  if (n > 1_000_000) return `${Math.floor(n / 1_000_000)}M`
  if (n > 1000) return `${Math.floor(n / 1000)}K`
  return String(n)
}

const repliesWords = (count: number) => (count === 1 ? "1 reply" : `${count} replies`)

/** The thread's arrow and count before the time; a name of its own for assistive technologies, or none. */
function RepliesMark({ count, color, label }: { count: number; color: string; label?: string }) {
  const t = messageTimeType(useTheme())
  const r = MESSAGE_REPLIES
  return (
    <View
      {...(label != null ? { accessible: true, accessibilityRole: "text" as const, accessibilityLabel: label } : UNSEEN)}
      pointerEvents="none"
      style={[styles.timeRow, { marginEnd: r.end }]}
    >
      <View style={{ width: r.width, height: t.lineHeight }}>
        <Svg {...UNSEEN} width={r.width} height={r.height} viewBox={`0 0 ${r.width} ${r.height}`} style={[styles.repliesArrow, { top: baselineIn(t.lineHeight, t.size) - r.height }]}>
          <Path d={REPLY_ARROW} fill={color} />
        </Svg>
      </View>
      <Text weight="regular" numberOfLines={1} style={{ fontSize: t.size, lineHeight: t.lineHeight, color, marginStart: r.gap }}>
        {formatReplies(count)}
      </Text>
    </View>
  )
}

/** The checks: a clock while sending, one when sent, two when read. A name of its own for assistive technologies, or none. */
function Receipt({ receipt, color, label }: { receipt: MessageReceipt; color: string; label?: string }) {
  const r = MESSAGE_RECEIPT
  // On the time's line, the checks on its baseline
  const t = messageTimeType(useTheme())
  const top = checkTop(t)
  const check = (path: string, start: number) => (
    <Svg {...UNSEEN} width={r.width} height={r.height} viewBox={`-1 -1 ${r.width} ${r.height}`} style={[styles.check, { start, top }]}>
      <Path d={path} stroke={color} strokeWidth={r.stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
  return (
    <View
      {...(label != null ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label } : UNSEEN)}
      pointerEvents="none"
      style={[styles.receipt, { height: t.lineHeight }]}
    >
      {receipt === "sending" ? <MessageClock color={color} /> : check(CHECK_FULL, r.sent)}
      {receipt === "read" ? check(CHECK_PARTIAL, r.read) : null}
    </View>
  )
}

/** The checks' top on the time's line: their foot on its baseline */
function checkTop(time: { size: number; lineHeight: number }) {
  return baselineIn(time.lineHeight, time.size) - MESSAGE_RECEIPT.top
}

/** A box the browser can turn on its own (an element's `animate`, the Web Animations API). */
type Turnable = { animate?: (keyframes: object[], options: object) => { cancel: () => void } }

/** The clock, also drawn by a conversation's row while its last message sends (`style` places it there). */
export function MessageClock({ color, style }: { color: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme()
  const still = theme.reducedMotion
  // On the time's line, as the checks
  const clockTop = checkTop(messageTimeType(theme))
  const c = MESSAGE_CLOCK
  const [hour] = useState(() => new Animated.Value(0))
  const [minute] = useState(() => new Animated.Value(0))
  const hourBox = useRef<ComponentRef<typeof View>>(null)
  const minuteBox = useRef<ComponentRef<typeof View>>(null)
  useEffect(() => {
    hour.setValue(0)
    minute.setValue(0)
    if (still) return
    const turns: [Animated.Value, ComponentRef<typeof View> | null, number][] = [
      [hour, hourBox.current, c.hour],
      [minute, minuteBox.current, c.minute],
    ]
    if (Platform.OS === "web") {
      // The browser turns them itself, off the page's thread, as the native driver does on a phone
      const running = turns.map(([, box, duration]) =>
        (box as unknown as Turnable | null)?.animate?.([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration, iterations: Infinity, easing: "linear" }),
      )
      return () => running.forEach((turn) => turn?.cancel())
    }
    const loops = turns.map(([value, , duration]) =>
      Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: nativeDriver, isInteraction: false })),
    )
    loops.forEach((loop) => loop.start())
    return () => loops.forEach((loop) => loop.stop())
  }, [hour, minute, still, c.hour, c.minute])
  const half = c.size / 2
  const box = { position: "absolute", top: 0, left: 0, width: c.size, height: c.size } as const
  const hand = (value: Animated.Value, turned: typeof hourBox, shape: ViewStyle) => (
    <Animated.View style={[box, Platform.OS === "web" ? null : { transform: [{ rotate: value.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
      <View ref={turned} style={box}>
        <View style={[{ position: "absolute", backgroundColor: color }, shape]} />
      </View>
    </Animated.View>
  )
  return (
    <View style={[styles.check, { top: clockTop, start: c.start, width: c.size, height: c.size, marginTop: -c.rise }, style]}>
      <Svg {...UNSEEN} width={c.size} height={c.size} style={box}>
        <Circle cx={half} cy={half} r={half - c.stroke / 2} stroke={color} strokeWidth={c.stroke} fill="none" />
      </Svg>
      {hand(hour, hourBox, { left: half - c.stroke / 2, top: c.hourFrom, width: c.stroke, height: half - c.hourFrom })}
      {hand(minute, minuteBox, { left: half - c.stroke / 2, top: half - c.stroke / 2, width: half - c.stroke, height: c.stroke })}
    </View>
  )
}

/**
 * The messenger's seven colors of a sender's name in a group, in the order of Avatar's gradients: its day theme's,
 * and its night's (their saturation at 0.7 and brightness at 1.2, as its code makes them).
 */
const AUTHOR_COLORS = {
  light: ["#cc5049", "#d67722", "#955cdb", "#40a920", "#309eba", "#368ad1", "#c7508b"],
  dark: ["#f58d87", "#ffb069", "#c697ff", "#73cb58", "#6bc8df", "#79bffb", "#ef8bbc"],
} as const

/**
 * A sender's name color: the one of the seven the name keys to, as a gradient Avatar of that name (or the given
 * color's); a name of other content takes the given color, blue by default. Each a token: --message-author-red, ...
 */
function authorInk(theme: Theme, author: ReactNode, color?: AvatarColor): string {
  const index =
    typeof author === "string" || typeof author === "number"
      ? avatarColorIndex(String(author), color)
      : color != null && color !== "secondary"
        ? avatarColorIndex("", color)
        : GRADIENT_NAMES.indexOf("blue")
  const dark = theme.scheme === "dark"
  return theme.color(`--message-author-${GRADIENT_NAMES[index]}`, (dark ? AUTHOR_COLORS.dark : AUTHOR_COLORS.light)[index]!)
}

/**
 * The unread messages' band, as the messenger's open-source code lays it out. iOS: 25 tall, 6 under what stands over it
 * (9.33 under a bubble, which keeps 3.33 under itself) and 5 over what follows (11 over a day's pill), 13 regular, the
 * words 16 from the sides at least. Android: the messenger's compact strip, 27 tall 7 down in a row of 40, 14 medium,
 * the words 32 from the sides.
 */
export const MESSAGE_UNREAD = {
  ios: { height: 25, top: 6, bottom: 5, size: 13, inset: 16 },
  android: { height: 27, top: 7, bottom: 6, size: 14, inset: 32 },
} as const

/**
 * The messenger's pills between messages: the date 22 tall and round, 13 medium 6 in, in a row of 34 (6 over and
 * under it, 9.33 from a bubble with the bubble's 3.33); a service line 13 regular 7 in, a line 22 tall and the next
 * 15.67 under it, 0.67 under what stands over it and 2 over what follows (2.67 between two, 6.67 under a date, 5.33
 * over a bubble), names in it semibold, its words at most the screen less 83 wide (the pill 34.5 from the sides; a
 * date's 16), as the messenger's open-source iOS code lays them out and its conversations show at 430pt @3x.
 * Without a wallpaper its day theme's are white at 80% with the words in 141,142,147, its night's black at 20% (the
 * date) and 31,31,31 (a service line) under white words; --message-pill-background, --message-pill-color,
 * --message-service-background.
 */
export const MESSAGE_PILL = { height: 22, size: 13, dateInset: 6, serviceInset: 7, margin: 6, serviceTop: 2 / 3, serviceBottom: 2, serviceLine: 47 / 3, edge: 16, serviceEdge: 34.5 } as const

/**
 * Telegram's date and service pill on Android, as its ChatActionCell draws them: the words 14 Medium on Roboto's line of
 * 16.67, 3 over and under them and 8 at their sides, corners of 11; 4 under what stands over it and 8 over what follows.
 */
export const MESSAGE_PILL_ANDROID = { size: 14, lineHeight: 50 / 3, padding: 3, inset: 8, radius: 11, top: 4, bottom: 8 } as const
function pillColors(theme: Theme, service: boolean): { background: string; color: string } {
  const dark = theme.scheme === "dark"
  const date = theme.color("--message-pill-background", dark ? "rgba(0, 0, 0, 0.2)" : "rgba(255, 255, 255, 0.8)")
  return {
    background: service ? theme.color("--message-service-background", dark ? "rgb(31, 31, 31)" : date) : date,
    color: theme.color("--message-pill-color", dark ? "#ffffff" : "rgb(141, 142, 147)"),
  }
}

/**
 * The time's color: the secondary label in an incoming bubble on both platforms (Telegram's light in-bubble time, as
 * Android's other secondary words), the outgoing bubble's own (its green by day, its ink at 65% in the accent: the
 * messenger's outgoing secondary text).
 */
function timeColor(theme: Theme, direction: MessageDirection): string {
  if (direction === "outgoing") return outgoingColors(theme).secondary
  return textColor(theme, "secondary")
}

/**
 * How far over the bubble's foot the time on the last line stands: its baseline 4 under the line's (a line's baseline
 * is half its leading and the face's descent over its foot: the faces' box 1.21 of their size, the descent 0.24).
 */
function timeBottom(m: Metrics, time: { size: number; lineHeight: number }): number {
  const foot = (lineHeight: number, size: number) => lineHeight - baselineIn(lineHeight, size)
  return m.padBottom + foot(m.lineHeight, m.fontSize) - MESSAGE_TIME.drop - foot(time.lineHeight, time.size)
}

/**
 * A drawn copy a screen reader already reads elsewhere (with the words, in the bubble's name), and a pure shape (the
 * tail, the service capsule, the thread's arrow, the checks and the clock), the words carrying their meaning.
 */
const UNSEEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
  ...(Platform.OS === "web" ? { "aria-hidden": true } : null),
} as object

/**
 * Its colors from the bubble's, as the messenger's themes give them: in an incoming bubble the accent, and the accent at
 * 10% for others' reactions (Android: the primary); in an outgoing one the bubble's own accent (`outgoingColors`): by
 * day on iOS its green, and its green at 12%, in a bubble of the accent or a brand's its ink, white, and white at 10%.
 * The reader's capsule knocks its count out to the bubble's color. Each tint is flattened over the bubble's color, so
 * the cut between two pictures shows the capsule, not what is under it. On the page, under a photo, by day on iOS as
 * the messenger draws reactions under a bubble on its wallpaper: the reader's capsule white at 80% under black, the
 * others' its service plate, black at 20% (as its pills over a wallpaper) under white, both over the canvas; at night
 * as its code draws them on a plain page, others' a plate of an incoming bubble's color with the count in the accent,
 * the reader's the accent, its count cut out to the page.
 */
type ReactionTone = { mine: string; mineInk: string; other: string; otherInk: string }
const ReactionToneContext = createContext<ReactionTone | null>(null)
function reactionTone(theme: Theme, direction: MessageDirection | "page"): ReactionTone {
  const accent = theme.isAndroid ? theme.material.primary : theme.colors.accent
  // An app's own capsules, where the accent's are drawn (all but iOS's outgoing bubble, which keeps the bubble's): the
  // reader's (`--message-reaction-selected-background`, its count `--message-reaction-selected-color`) and others'
  // (`--message-reaction-background`, `--message-reaction-color`), as a brand with a dark accent sets a light fill
  // for the emoji to read on
  const own = (tone: ReactionTone): ReactionTone => ({
    mine: theme.color("--message-reaction-selected-background", tone.mine),
    mineInk: theme.color("--message-reaction-selected-color", tone.mineInk),
    other: theme.color("--message-reaction-background", tone.other),
    otherInk: theme.color("--message-reaction-color", tone.otherInk),
  })
  if (direction === "page") {
    const canvas = messageCanvasColor(theme)
    if (theme.scheme !== "dark") {
      // Inks of their own, not a bubble's: the plates are white and black whatever an app's bubbles are
      return own({ mine: tint("#ffffff", canvas, 0.8), mineInk: "#000000", other: tint("#000000", canvas, 0.2), otherInk: "#ffffff" })
    }
    return own({ mine: accent, mineInk: canvas, other: messageColors(theme, "incoming").background, otherInk: accent })
  }
  // An outgoing bubble's reactions are its own, never the app's: a brand's capsule in its own bubble's color would
  // vanish into it
  if (direction === "outgoing") {
    const out = outgoingColors(theme)
    return { mine: out.accent, mineInk: out.background, other: tint(out.accent, out.background, out.wash), otherInk: out.accent }
  }
  const colors = messageColors(theme, direction)
  return own({ mine: accent, mineInk: colors.background, other: tint(accent, colors.background, 0.1), otherInk: accent })
}

/** `color` at `amount` over the opaque `base` as one opaque color; translucent where either cannot be read. */
function tint(color: string, base: string, amount: number): string {
  const flat = mix(color, base, amount)
  return flat === color ? withAlpha(color, amount) : flat
}

export type MessageReactionProps = {
  /** The emoji given. */
  emoji: string
  /** Who gave it: Avatars (24 each, overlapping), as a small conversation shows them. */
  avatars?: ReactNode
  /** How many gave it, shown when there are no `avatars`, shortened as the messenger's: 1.2K, 3.4M. */
  count?: number
  /** One of them is the reader's: the capsule is filled. */
  selected?: boolean
  /** A press: take back or give the reaction. */
  onPress?: () => void
  /** Its name for assistive technologies. @default the emoji, and the count */
  accessibilityLabel?: string
  testID?: string
}

/** A reaction given to a message, in its bubble (Message's `reacted`). */
function MessageReaction({ emoji, avatars, count, selected = false, onPress, accessibilityLabel, testID }: MessageReactionProps) {
  const theme = useTheme()
  const tone = useContext(ReactionToneContext) ?? reactionTone(theme, "incoming")
  const r = MESSAGE_REACTION
  // A fragment of Avatars is several pictures, each in its own slot
  const pictures = flattenChildren(avatars).filter(isValidElement) as ReactElement[]
  const fill = selected ? tone.mine : tone.other
  // Overlapping pictures are parted by the next one's cut around each: a ring of the capsule's color, outside the
  // picture, over the next. The capsule grows 12 for each picture after the first, which overlap by 10 (the
  // messenger's sum), so its end comes 2 nearer each one past the second
  const ring = pictures.length > 1 ? r.cut : 0
  const slot = r.avatar + ring * 2
  const avatarsEnd = r.avatarEnd - 2 * Math.max(0, pictures.length - 2)
  const ink = selected ? tone.mineInk : tone.otherInk
  const label = accessibilityLabel ?? (count != null && pictures.length === 0 ? `${emoji} ${count}` : emoji)
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessible
      accessibilityLabel={label}
      accessibilityState={onPress ? { selected } : undefined}
      // A button's chosen state on the web is aria-pressed (accessibilityState's selected does not reach the DOM)
      {...(Platform.OS === "web" && onPress ? ({ "aria-pressed": selected } as object) : null)}
      onPress={onPress}
      disabled={!onPress}
      testID={testID}
      style={[styles.reaction, { height: r.height, borderRadius: r.height / 2, paddingStart: r.start, paddingEnd: pictures.length > 0 ? avatarsEnd - ring : r.countEnd, backgroundColor: fill }]}
    >
      {/* The emoji in a box of 20, as the messenger's picture of it: the glyph's advance is wider, centered over it */}
      <View style={[styles.reactionEmoji, { width: r.emoji }]}>
        <Text allowFontScaling={false} style={{ fontSize: r.emoji, lineHeight: r.height - 6 }}>
          {emoji}
        </Text>
      </View>
      {pictures.length > 0 ? (
        <View style={[styles.reactionAvatars, { marginStart: r.gap }]}>
          {pictures.map((picture, index) => (
            <View
              key={picture.key ?? index}
              style={[
                styles.reactionAvatar,
                {
                  width: slot,
                  height: slot,
                  borderRadius: slot / 2,
                  borderWidth: ring,
                  borderColor: fill,
                  // Under the picture too: the ring's inner edge and the picture's meet on one circle, and the seam
                  // between their smoothing would show the picture behind
                  backgroundColor: ring ? fill : undefined,
                  marginStart: index > 0 ? -r.overlap - ring * 2 : -ring,
                  zIndex: pictures.length - index,
                },
              ]}
            >
              {/* Its letters in the middle of its own circle, a cut one's as well */}
              {picture.type === Avatar ? cloneElement(picture as ReactElement<AvatarProps>, { size: r.avatar }) : picture}
            </View>
          ))}
        </View>
      ) : count != null ? (
        <Text weight="medium" style={{ marginStart: r.countGap, fontSize: r.count, lineHeight: MESSAGE_TIME.lineHeight, color: ink, fontVariant: ["tabular-nums"] }}>
          {formatReactionCount(count)}
        </Text>
      ) : null}
    </Pressable>
  )
}
MessageReaction.displayName = "Message.Reaction"

export type MessageReactionsProps = {
  /** The message's reactions (`toggleMessageReaction` keeps them as the reader picks). */
  reactions: MessageReactions
  /** A picture of who gave one, by the name or id kept in `reactions`. @default a gradient Avatar of that name */
  avatar?: (peer: string) => ReactNode
  /** A press on a capsule: the reader takes theirs back or gives that one (`toggleMessageReaction`). */
  onPress?: (emoji: string) => void
  /** A one-to-one conversation: the other person, whose picture stands in the capsules they gave (with `me`'s). */
  partner?: string
  /** The reader, in a one-to-one conversation. */
  me?: string
  /** A channel's post: counts alone. */
  channel?: boolean
  /** Each capsule's is `${testID}-${emoji}`. */
  testID?: string
}

/**
 * A message's reactions drawn as the messenger draws them (Message's `reacted`): one capsule for each emoji, in its
 * order (by how many gave it besides the reader), each with the pictures of who gave it while the reactions are three
 * at most in all, else every capsule with its count; the reader's filled, their picture first.
 */
function MessageReactionsList({ reactions, avatar = defaultReactionAvatar, onPress, partner, me, channel, testID }: MessageReactionsProps) {
  return (
    <>
      {messageReactionItems(reactions, { partner, me, channel }).map((item) => (
        <MessageReaction
          key={item.emoji}
          emoji={item.emoji}
          selected={item.selected}
          count={item.peers ? undefined : item.count}
          avatars={item.peers?.map((peer) => {
            const picture = avatar(peer)
            return isValidElement(picture) ? cloneElement(picture, { key: peer }) : picture
          })}
          onPress={onPress ? () => onPress(item.emoji) : undefined}
          testID={testID ? `${testID}-${item.emoji}` : undefined}
        />
      ))}
    </>
  )
}
MessageReactionsList.displayName = "Message.Reactions"

function defaultReactionAvatar(peer: string): ReactNode {
  return <Avatar name={peer} variant="gradient" />
}

export const Message = Object.assign(MessageRoot, {
  Time: MessageTime,
  System: MessageSystem,
  Unread: MessageUnread,
  Pinned: MessagePinned,
  Reaction: MessageReaction,
  Reactions: MessageReactionsList,
  MediaBadge: MessageMediaBadge,
  MediaButton: MessageMediaButton,
})

const styles = StyleSheet.create({
  row: { alignSelf: "stretch" },
  line: { flexDirection: "row", alignItems: "center" },
  lineOutgoing: { justifyContent: "flex-end" },
  bubbleSlot: { flexShrink: 1, minWidth: 0 },
  bubbleBox: { flexShrink: 1 },
  bubble: { alignSelf: "flex-start" },
  media: { overflow: "hidden" },
  mediaEnd: { alignSelf: "flex-end" },
  tail: { position: "absolute", bottom: 0 },
  photoShape: { position: "absolute", top: 0 },
  unseenPhoto: { opacity: 0 },
  mark: { marginStart: MARK_GAP },
  reacted: { flexDirection: "row", flexWrap: "wrap", gap: REACTED.gap },
  reaction: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start" },
  reactionEmoji: { alignItems: "center" },
  reactionAvatars: { flexDirection: "row", alignItems: "center" },
  reactionAvatar: { overflow: "hidden", alignItems: "center", justifyContent: "center" },
  timeBelow: { alignSelf: "flex-end", marginTop: 2 },
  timeOver: { position: "absolute" },
  timeRow: { flexDirection: "row", alignItems: "center" },
  authorRow: { flexDirection: "row", alignItems: "flex-start" },
  authorName: { flexGrow: 1, flexShrink: 1 },
  role: { flexShrink: 0, marginStart: MESSAGE_ROLE.gap, marginEnd: MESSAGE_ROLE.end },
  captionRow: { flexDirection: "row", alignItems: "baseline" },
  reply: { overflow: "hidden", alignSelf: "stretch" },
  replyStripe: { position: "absolute", top: 0, bottom: 0, start: 0 },
  replyPicture: { position: "absolute", overflow: "hidden" },
  // Over a picture alone the quote takes the picture's width, not its words': it fills the bubble and adds none
  // As wide as the picture under it and no wider: a browser takes a percent minimum of a box of no width of its own
  // (it adds nothing to the bubble's width); Yoga resolves it against the row, so on a phone a row whose one child
  // grows from nothing does it
  replyOverMedia: Platform.OS === "web" ? { width: 0, minWidth: "100%" } : { flexDirection: "row" },
  replyInRow: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  repliesArrow: { position: "absolute", start: 0 },
  receipt: { width: MESSAGE_RECEIPT.room, height: MESSAGE_TIME.lineHeight },
  check: { position: "absolute", top: checkTop(MESSAGE_TIME) },
  avatar: { position: "absolute", bottom: 0 },
  markButton: { alignSelf: "flex-start" },
  markClear: { backgroundColor: "transparent" },
  timePill: { height: MESSAGE_TIME.pill.height, borderRadius: MESSAGE_TIME.pill.height / 2, paddingHorizontal: MESSAGE_TIME.pill.padding, justifyContent: "center", backgroundColor: MESSAGE_TIME.pill.fill },
  pillRow: { alignSelf: "stretch", alignItems: "center", marginVertical: MESSAGE_PILL.margin, paddingHorizontal: MESSAGE_PILL.edge },
  serviceRow: { marginTop: MESSAGE_PILL.serviceTop, marginBottom: MESSAGE_PILL.serviceBottom, paddingHorizontal: MESSAGE_PILL.serviceEdge },
  serviceShape: { position: "absolute", top: 0, left: 0 },
  pill: { borderRadius: MESSAGE_PILL.height / 2, justifyContent: "center", maxWidth: "100%" },
  servicePhotoFrame: {
    width: MESSAGE_SERVICE_PHOTO.size + MESSAGE_SERVICE_PHOTO.frame * 2,
    height: MESSAGE_SERVICE_PHOTO.size + MESSAGE_SERVICE_PHOTO.frame * 2,
    borderRadius: MESSAGE_SERVICE_PHOTO.frameRadius,
    padding: MESSAGE_SERVICE_PHOTO.frame,
  },
  servicePhotoStroke: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderRadius: MESSAGE_SERVICE_PHOTO.frameRadius, borderWidth: MESSAGE_SERVICE_PHOTO.stroke },
  servicePhoto: { width: MESSAGE_SERVICE_PHOTO.size, height: MESSAGE_SERVICE_PHOTO.size, maxWidth: "100%", borderRadius: MESSAGE_SERVICE_PHOTO.radius, overflow: "hidden" },
  servicePhotoAndroid: { marginTop: MESSAGE_SERVICE_PHOTO.androidGap, borderRadius: MESSAGE_SERVICE_PHOTO.androidRadius },
  timeEnd: { marginStart: "auto", alignSelf: "flex-end" },
  status: { flexDirection: "row", alignItems: "center" },
  statusMark: { marginEnd: 4 },
  center: { alignSelf: "stretch", alignItems: "center" },
  unread: { alignSelf: "stretch", justifyContent: "center" },
})
