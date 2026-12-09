import { Children, Fragment, cloneElement, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentRef, type ReactElement, type RefObject, type ReactNode } from "react"
import { ActivityIndicator, Animated, Easing, I18nManager, Platform, StyleSheet, View, processColor, useWindowDimensions, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import Svg, { ClipPath, Defs, G, Path } from "react-native-svg"
import X from "../../icons/plex/X"
import { flattenChildren, isRenderable, textOf } from "../../internal/children"
import { LeadingPicture, leadingMetrics, type LeadingSize } from "../../internal/leadingPicture"
import { FloatingPanel } from "../../internal/FloatingPanel"
import { Overlay } from "../../internal/Overlay"
import { CardClose, cardCloseMetrics } from "../../internal/CardClose"
import { Spotlight, type SpotlightHole } from "../../internal/Spotlight"
import { anchorProps, type FloatingAlign, type FloatingSide } from "../../internal/floating"
import { Glass, useOpaqueGlass, type GlassCorners } from "../../internal/Glass"
import { accentText, controlHighlight, dangerText, elevationShadow } from "../../theme/material"
import { ThemeProvider, useTheme, useThemeOverrides } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { BarItemContext, Button, GlassSurfaceContext, ListActionContext, type ButtonColor, type ButtonProps } from "../Button/Button"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { measure, useMenuAnchor, type Measurable, type MenuAnchor } from "../Menu/Menu"
import { criticalSpringEasing } from "../../internal/motion"
import { titleDescriptionGap } from "../../internal/titleGap"
import { typeStyle } from "../../theme/typography"
import { Text, TextColorProvider } from "../Text/Text"

/** Material's text button sets its label 12dp in: the row moves out by as much, so the labels line up with the text. */
const ANDROID_TEXT_BUTTON_INSET = 12

/** The edge of an inline tip that points at what it explains. */
export type TipArrowEdge = "top" | "bottom" | "left" | "right"

/** How a tip's actions show on a phone. */
export type TipMobileActions = "rows" | "buttons"
/** How large a tip's icon stands: a small symbol on the title's line, a larger symbol or an image beside the text. */
export type TipIconSize = LeadingSize

type TipContentProps = {
  /** The tip's title: what the feature is. */
  title: ReactNode
  /** One or two sentences on how to use it. */
  description?: ReactNode
  /**
   * A symbol that leads the message, as a TipKit tip's image, or a picture of your own (an app's icon, a round mark):
   * an icon takes the tip's color and size, a picture keeps its own. With a larger `iconSize` it stands in the middle of
   * that size's square, the text after it: a picture that sets `absoluteFill` or a size of 100% fills the square.
   */
  icon?: ReactNode
  /**
   * How large the icon stands, as TipKit's mini tip sets a picture: `small` on the title's line (a tip's symbol);
   * `symbol`, 34 at the start, 18 from the text, its top 10 under the title line's; `image` (an app's icon, a photo),
   * 64 at the start, 12 from the text, its top on the title line's. With a larger one the text and the actions stand
   * in a column beside it. On Android Material's leading avatar and image, 40 and 56, 16 from the text. Tokens:
   * `--tip-icon-symbol-size`, `-symbol-gap`, `-symbol-offset`, `--tip-icon-image-size`, `-image-gap`, `-image-offset`.
   * @default "small"
   */
  iconSize?: TipIconSize
  /** Buttons for the tip's actions, below the message. */
  actions?: ReactNode
  /**
   * `rows`: each action a row of text under a separator, in the tint (red for a danger action), as iOS tips show
   * them (text buttons in the accent on Android); `buttons`: each Button as given, in its own color and variant: on iOS capsules side by side under the
   * message, as TipKit's actions (a gray one takes the alert's fill on a popover's glass), across the tip on Android;
   * a Button's own `size` (a compact action) and `block={false}` (its own width, at the start) win over the capsules'.
   * @default "rows"
   */
  mobileActions?: TipMobileActions
}

export type TipProps = TipContentProps & {
  /** Shows the Close button; called when it is pressed. */
  onClose?: () => void
  /** The Close button's label. @default "Close tip" */
  closeLabel?: string
  /** Draws an arrow at this edge, pointing at what the tip explains (TipKit's annotation). */
  arrowEdge?: TipArrowEdge
  /**
   * Where the arrow's point stands along `arrowEdge`, from the edge's left or top end: at a control off the tip's
   * middle. On iOS it comes as near as 19 to the tip's side and the corner beside it gives way to its foot, as
   * TipKit's does; on Android Material's caret keeps 12 from the corners. @default the edge's middle
   */
  arrowOffset?: number
  /**
   * Keeps the corners beside the arrow wholly round: the arrow's point stands at least the corner's radius and half
   * the arrow from the tip's side (26 + 23.5 on iOS, 16 + 8 on Android), its foot clear of the corner, so an arrow at
   * a control near the side stands a little off the control's middle. By default TipKit's corner gives way to it.
   * @default false
   */
  keepCorners?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
}

/** The kit's arrow (47 by 13), pointing down: the same path as the web's clip-path. */
const ARROW_PATH =
  "M0 0C1.71 0 3.42 -.01 5.14 .01C6.78 .03 8.61 .06 10.21 .66C11.93 1.31 13.07 2.44 14.22 3.78C15.04 4.74 16.67 6.8 17.46 7.79C18.1 8.6 19.37 10.21 20.06 10.98C20.93 11.96 22.01 13 23.5 13C24.99 13 26.07 11.96 26.94 10.98C27.63 10.21 28.9 8.6 29.54 7.79C30.33 6.8 31.96 4.74 32.78 3.78C33.93 2.44 35.07 1.31 36.79 .66C38.39 .06 40.22 .03 41.86 .01C43.58 -.01 45.29 0 47 0Z"
/**
 * Android's popover tip: Telegram's HintView2. #282828 at 90% in both themes, no shadow, corners 8, the words 14 in
 * white 11 from the sides, 6 over and 7 under a line (15 and 8 round several lines), the arrow 6 high and 18 across
 * its foot (7 each side of a 2 tip, the foot running 2 on along the edge), its joins rounded as the outline's corners
 * (a CornerPathEffect), the arrow's middle at least 15 from the hint's side; Close a 16 cross in white at 49%, 15 from
 * the end.
 */
const HINT = {
  fill: "rgba(40, 40, 40, 0.9)",
  radius: 8,
  type: { fontSize: 14, lineHeight: 16.4 },
  single: { inline: 11, top: 6, bottom: 7, closeGap: 2 },
  multi: { inline: 15, top: 8, bottom: 8, closeGap: 6 },
  /** Close: a 16 cross, 15 from the end, 2 after the words (6 round several lines) */
  close: 16,
  closeEnd: 15,
  nearest: 15,
}
/** The hint's arrow, 18 by 6, pointing down: its foot eased into the edge and its 2 tip rounded. */
const HINT_ARROW = { width: 18, height: 6, path: "M0 0C1.9 0 3 .5 4.1 1.7L7.4 5.4C8.4 6.2 9.6 6.2 10.6 5.4L13.9 1.7C15 .5 16.1 0 18 0Z" }
/** Material 3's rich tooltip caret, 16 by 8, pointing down (an inline tip's on Android). */
const CARET_PATH = "M0 0L8 8L16 0Z"

/**
 * The numbers of each platform. iOS: Tip.module.css at 767px and below (TipKit: 26 corners, 14 top and the layout
 * margin across, a 24 symbol (a glyph of about 19, as Apple's own tips draw it) centered on the title's line, 12 from
 * the text, 17/22 semibold over 15/20 secondary, a bare 22 Close in the tertiary
 * label in a 44 target 1 from the top and 6 from the end, rows of 17 regular 46 tall under a separator, capsules of
 * 48 10 apart). Android: a card of the Plex Android look with Material 3's rich tooltip inside (16dp corners, 16dp
 * padding, a 24dp symbol, Title M over Body M, Close 24dp in a 48dp target, text buttons, 40dp capsules).
 */
function metricsOf(theme: Theme, overrides?: Readonly<Record<string, string>>) {
  const iconFrame = theme.length("--tip-icon-frame-width", 24)
  const icon = theme.length("--tip-icon-size", 24)
  // Android's frame is square unless a brand sets its height; the shared token follows iOS's 22pt title line.
  const iconHeight = theme.isAndroid && overrides?.["--tip-icon-frame-height"] == null ? 24 : theme.length("--tip-icon-frame-height", theme.isAndroid ? 24 : 22)
  if (theme.isAndroid) {
    // The words (or the icon) on the card's text line, 20 in, as a row's (the owner's one vertical); they stop 8 short
    // of Close's circle (cardCloseMetrics), which ends on the mirror line
    return { radius: 16, top: 16, inline: 20, bottomRows: 8, bottomNone: 16, bottomButtons: 16, gap: 12, gapButtons: 16, iconFrame, iconHeight, icon, iconGap: 16, messageEnd: cardCloseMetrics(theme, 16).clear - 20, arrow: { width: 16, height: 8, path: CARET_PATH } }
  }
  const inline = theme.length("--mobile-layout-margin", 16)
  return {
    radius: 26,
    top: 14,
    inline,
    bottomRows: 0,
    bottomNone: 14,
    bottomButtons: 16,
    gap: 11,
    gapButtons: 16,
    // The symbol as small as in Apple's own tips (owner 01.12: Mail's tip, a glyph of 19 at 24 from the card's side,
    // its text 55 in): 24 across, as tall as the title's line, so it stands on the title's middle
    iconFrame,
    iconHeight,
    icon,
    iconGap: 12,
    // The words stop 8 short of Close's circle, concentric with the 26 corner (cardCloseMetrics)
    messageEnd: cardCloseMetrics(theme, 26).clear - inline,
    arrow: { width: theme.length("--tip-arrow-width", 47), height: theme.length("--tip-arrow-height", 13), path: ARROW_PATH },
  }
}

type TipArrowMetrics = ReturnType<typeof metricsOf>["arrow"]

/**
 * How near a tip's side its arrow's point comes, and how the corner beside it gives way: TipKit's popover tip at a
 * control by the screen's side (iOS 27.2, measured on the simulator): the point as near as 19 to the side (four
 * tenths of the 47 arrow: its flat foot runs on past the side), the corner then square, 13 round with the point 44
 * in, the full 26 from 57 in. Material's caret keeps 12 from the corners, which stay round.
 */
function arrowNearest(theme: Theme, arrow: TipArrowMetrics, keep?: number) {
  // A tip that keeps its corners (`keep`, their radius) holds the arrow's foot clear of them
  if (keep != null) return keep + arrow.width / 2
  return theme.isAndroid ? 12 + arrow.width / 2 : arrow.width * 0.4
}

function cornerBeside(theme: Theme, radius: number, at: number, arrow: TipArrowMetrics, keep = false) {
  if (theme.isAndroid) return radius
  // Kept whole while the arrow's foot leaves it room; on an edge too short for both, only as round as the foot allows
  if (keep) return Math.max(0, Math.min(radius, at - arrow.width / 2))
  const nearest = arrowNearest(theme, arrow)
  const room = Math.min(1, Math.max(0, (at - nearest) / (radius * 1.46)))
  return radius * Math.pow(room, 1.4)
}

/** The corners of a tip whose arrow stands `at` along `edge` (of a side `length` long): the two beside it give way. */
function tipCorners(theme: Theme, edge: TipArrowEdge, at: number, length: number | null, radius: number, arrow: TipArrowMetrics, keep = false): Required<GlassCorners> {
  const near = cornerBeside(theme, radius, at, arrow, keep)
  const far = length == null ? radius : cornerBeside(theme, radius, length - at, arrow, keep)
  const corners = { topLeft: radius, topRight: radius, bottomRight: radius, bottomLeft: radius }
  if (edge === "bottom") Object.assign(corners, { bottomLeft: near, bottomRight: far })
  else if (edge === "top") Object.assign(corners, { topLeft: near, topRight: far })
  else if (edge === "left") Object.assign(corners, { topLeft: near, bottomLeft: far })
  else Object.assign(corners, { topRight: near, bottomRight: far })
  return corners
}

const cornerStyle = (corners: Required<GlassCorners>): ViewStyle => ({
  borderTopLeftRadius: corners.topLeft,
  borderTopRightRadius: corners.topRight,
  borderBottomRightRadius: corners.bottomRight,
  borderBottomLeftRadius: corners.bottomLeft,
})

/**
 * The tip's measures are physical (an arrow's offset from the tip's left, a left edge on the left); a phone in a
 * right-to-left layout that swaps left and right reads `left` as the start edge, so they turn back there, as
 * FloatingPanel turns its own place.
 */
const swapsSides = () => Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
const SWAPPED: Record<string, string> = {
  left: "right",
  right: "left",
  marginLeft: "marginRight",
  marginRight: "marginLeft",
  borderTopLeftRadius: "borderTopRightRadius",
  borderTopRightRadius: "borderTopLeftRadius",
  borderBottomLeftRadius: "borderBottomRightRadius",
  borderBottomRightRadius: "borderBottomLeftRadius",
}
function physical<T extends ViewStyle>(style: T): T {
  if (!swapsSides()) return style
  const turned: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(style)) turned[SWAPPED[key] ?? key] = value
  return turned as T
}
const physicalCorners = (corners: Required<GlassCorners>): Required<GlassCorners> =>
  swapsSides() ? { topLeft: corners.topRight, topRight: corners.topLeft, bottomRight: corners.bottomLeft, bottomLeft: corners.bottomRight } : corners

type PathSegment = { command: "L" | "C"; points: [number, number][] }

/** An arrow's path (pointing down, from its foot at 0 0) as its segments, and its own size. */
const parsedArrows = new Map<string, { segments: PathSegment[]; width: number; height: number }>()
function parseArrow(path: string) {
  const cached = parsedArrows.get(path)
  if (cached) return cached
  const tokens = path.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)/g) ?? []
  const segments: PathSegment[] = []
  let command = ""
  let width = 0
  let height = 0
  for (let index = 0; index < tokens.length; ) {
    if (/[A-Za-z]/.test(tokens[index])) command = tokens[index++].toUpperCase()
    if (command === "Z") break
    const count = command === "C" ? 3 : 1
    const points: [number, number][] = []
    for (let n = 0; n < count; n++) {
      const point: [number, number] = [Number(tokens[index++]), Number(tokens[index++])]
      width = Math.max(width, point[0])
      height = Math.max(height, point[1])
      points.push(point)
    }
    if (command === "C" || command === "L") segments.push({ command, points })
  }
  const parsed = { segments, width, height }
  parsedArrows.set(path, parsed)
  return parsed
}

/**
 * The outline of a tip and its arrow as one shape, for the glass a browser draws them in (one backdrop filter for
 * both): the tip's rounded box at `x` `y` in a box that holds the arrow too, its arrow along `edge` with its point
 * `at`, its foot clamped to the edge's straight run. One contour, counterclockwise.
 */
function tipOutline(o: { width: number; height: number; x: number; y: number; edge: TipArrowEdge; at: number; corners: Required<GlassCorners>; arrow: TipArrowMetrics }) {
  const { width: w, height: h, x: ox, y: oy, edge, at, arrow } = o
  const limit = (r: number) => Math.max(0, Math.min(r, w / 2, h / 2))
  const tl = limit(o.corners.topLeft)
  const tr = limit(o.corners.topRight)
  const br = limit(o.corners.bottomRight)
  const bl = limit(o.corners.bottomLeft)
  const f = (n: number) => +n.toFixed(2)
  const length = edge === "top" || edge === "bottom" ? w : h
  // Along the edge in the contour's direction: the top right to left, the left down, the bottom left to right, the right up
  const forward = edge === "left" || edge === "bottom"
  const from = { top: tr, left: tl, bottom: bl, right: br }[edge]
  const to = length - { top: tl, left: bl, bottom: br, right: tr }[edge]
  const center = forward ? at : length - at
  const { segments, width: natural, height: tall } = parseArrow(arrow.path)
  const sx = arrow.width / (natural || 1)
  const sy = arrow.height / (tall || 1)
  const point = (px: number, py: number) => {
    const u = Math.max(from, Math.min(to, center - arrow.width / 2 + px * sx))
    const along = forward ? u : length - u
    const out = py * sy
    const [x, y] = edge === "bottom" ? [ox + along, oy + h + out] : edge === "top" ? [ox + along, oy - out] : edge === "left" ? [ox - out, oy + along] : [ox + w + out, oy + along]
    return `${f(x)} ${f(y)}`
  }
  const arrowPart = `L${point(0, 0)}` + segments.map((segment) => segment.command + segment.points.map(([px, py]) => point(px, py)).join(" ")).join("")
  const part = (side: TipArrowEdge) => (side === edge ? arrowPart : "")
  return (
    `M${f(ox + w - tr)} ${f(oy)}${part("top")}L${f(ox + tl)} ${f(oy)}A${f(tl)} ${f(tl)} 0 0 0 ${f(ox)} ${f(oy + tl)}` +
    `${part("left")}L${f(ox)} ${f(oy + h - bl)}A${f(bl)} ${f(bl)} 0 0 0 ${f(ox + bl)} ${f(oy + h)}` +
    `${part("bottom")}L${f(ox + w - br)} ${f(oy + h)}A${f(br)} ${f(br)} 0 0 0 ${f(ox + w)} ${f(oy + h - br)}` +
    `${part("right")}L${f(ox + w)} ${f(oy + tr)}A${f(tr)} ${f(tr)} 0 0 0 ${f(ox + w - tr)} ${f(oy)}Z`
  )
}

/**
 * TipKit's popover tip is iOS 27.2's regular Liquid Glass, not the alert's frost: measured on the simulator over
 * solid colors, light lifts black to 133, gray 128 to 196 and white to 251 and makes a color more vivid (200 150 110
 * reads 248 201 164, red 255 108 108); dark draws white to 134 and black to 32. In a browser a fill over a contrast,
 * a brightness and a saturation (light within 2 levels of native, dark within 20 at its lightest and 4 over black),
 * over a light blur (iOS's leaves about an eighth of an 8pt pattern), and a shadow as faint as native's (4% under
 * its edge, gone 20 below) round a hairline. Each a token a theme may set. The blur is measured over a photo (feathers, as
 * hair or a face, on the iOS 27.2 simulator): native's glass leaves a tenth of its fine detail (0.097 of its pixel
 * steps; 0.07 in dark), blur(12px) 0.099 (0.10 in dark), the 4px it had 0.16, which read too clear under the words.
 */
const POPOVER_WEB = {
  light: {
    fill: "rgba(241, 241, 241, 0.17)",
    filter: "blur(12px) contrast(0.4) brightness(1.45) saturate(196%)",
    shadow: "0 0 0.5px rgba(0, 0, 0, 0.25), 0 6px 16px rgba(0, 0, 0, 0.06)",
  },
  dark: {
    fill: "rgba(0, 0, 0, 0)",
    filter: "blur(12px) contrast(0.64) brightness(0.8) saturate(182%)",
    shadow: "0 0 0.5px rgba(0, 0, 0, 0.6), 0 6px 16px rgba(0, 0, 0, 0.2)",
  },
}

/** A box-shadow as CSS drop-shadow filters (no spread, no inset), for a shadow that follows a clipped shape. */
function dropShadows(boxShadow: string) {
  const parts: string[] = []
  let depth = 0
  let current = ""
  for (const char of boxShadow) {
    if (char === "(") depth++
    if (char === ")") depth--
    if (char === "," && depth === 0) {
      parts.push(current)
      current = ""
    } else current += char
  }
  parts.push(current)
  return parts
    .map((part) => part.trim())
    .filter((part) => part && !/\binset\b/.test(part))
    .map((part) => {
      // A color is a whole word of its own (rgb(), hsl(), a hex or a name), never the unit of a length (the px of 16px)
      const color = /(?:^|\s)(rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]{3,8}|[a-z]+)(?=\s|$)/i.exec(part)?.[1]
      const lengths = (color ? part.replace(color, "") : part).trim().split(/\s+/).filter(Boolean).slice(0, 3)
      return lengths.length >= 2 ? `drop-shadow(${[...lengths, color ?? "black"].join(" ")})` : ""
    })
    .filter(Boolean)
    .join(" ")
}

/** The room a shape's shadow has around it, inside the box its mask covers. */
const SHADOW_ROOM = 64

/**
 * iOS 27.2's light rim on a popover tip, its glass and its solid surface alike (in dark a solid tip blended into a
 * dark page with only its dark hairline round it). Read on the simulator at 3x over black, gray and white in both
 * schemes: along the top the outer third of a point is about 42 levels over the fill, then 28, 18 and 5 (52 over
 * black in dark, 32 over gray in light), along the bottom 29, 27, 17 and 4, at the sides nothing. It adds to what is
 * under it rather than covering it: one white at one alpha lifted black twice as much as white. Each third of a
 * point a band of the shape less itself moved down (the top) or up (the bottom) by as much more, so the bands follow
 * the outline: they thin round the corners to nothing at the sides and run along the arrow, with no line across
 * its foot. In a browser the bands mask a backdrop filter that adds as much to what shows through (a contrast and a
 * brightness are x + 0.204 together, Safari and Chrome alike: a blend mode would cut the glass beside it off from the
 * page); on a phone the solid surface is known, so the bands are white at the alpha that lifts it as much.
 */
const TIP_RIM = {
  depths: [1 / 3, 2 / 3, 1, 4 / 3],
  top: [42, 28, 18, 5],
  bottom: [29, 27, 17, 4],
  filter: "contrast(0.71) brightness(1.408)",
  /** What the filter adds, in levels: 0.5 × (1.408 − 1) × 255. */
  lift: 52,
}

/**
 * The rim's bands over a tip's outline, each with its alpha: the outermost third under all four, so each alpha is
 * what lifts its band from the band inside it to `levels` (of `lift`, the most one band can add).
 */
function rimBands(outline: (y: number) => string, y: number, lift: number) {
  const bands: { d: string; opacity: number }[] = []
  const shape = outline(y)
  for (const [side, levels] of [[1, TIP_RIM.top], [-1, TIP_RIM.bottom]] as const) {
    const total = levels.map((level) => Math.min(0.999, level / lift))
    TIP_RIM.depths.forEach((depth, index) => {
      const inner = total[index + 1] ?? 0
      bands.push({ d: shape + outline(y + side * depth), opacity: +(1 - (1 - total[index]) / (1 - inner)).toFixed(3) })
    })
  }
  return bands
}

/**
 * The rim over a solid tip on a phone: white bands over the surface, at the alpha that lifts its own color by
 * TIP_RIM's levels, placed in physical sides as the solid tip is. None over a white surface (light, as
 * iOS draws it with Reduce Transparency), nor when --tip-popover-rim-backdrop-filter is none.
 */
function SolidTipRim({ size, edge, at, corners, arrow, fill }: { size: { width: number; height: number }; edge: TipArrowEdge; at: number; corners: Required<GlassCorners>; arrow: TipArrowMetrics; fill: string }) {
  const theme = useTheme()
  const clip = `tip-popover-rim-${useId().replace(/[^\w-]/g, "")}`
  const token = theme.token("--tip-popover-rim-backdrop-filter")
  const argb = processColor(fill)
  const level = typeof argb === "number" ? (((argb >> 16) & 255) + ((argb >> 8) & 255) + (argb & 255)) / 3 : 255
  if (255 - level < 8 || (typeof token === "string" && token.trim() === "none")) return null
  const { width, height } = size
  const x = edge === "left" ? arrow.height : 0
  const y = edge === "top" ? arrow.height : 0
  const boxWidth = width + (edge === "left" || edge === "right" ? arrow.height : 0)
  const boxHeight = height + (edge === "top" || edge === "bottom" ? arrow.height : 0)
  // The corners are the surface's physical ones already (its style is turned back where the layout swaps sides),
  // and an SVG's coordinates are never swapped: only the layer's place is turned
  const outline = (top: number) => tipOutline({ width, height, x, y: top, edge, at, corners, arrow })
  return (
    <View pointerEvents="none" aria-hidden testID="tip-popover-rim" style={[styles.layer, physical({ left: -x, top: -y }), { width: boxWidth, height: boxHeight }]}>
      <Svg width={boxWidth} height={boxHeight} viewBox={`0 0 ${boxWidth} ${boxHeight}`}>
        <Defs>
          <ClipPath id={clip}>
            <Path d={outline(y)} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${clip})`}>
          {rimBands(outline, y, 255 - level).map((band, index) => (
            <Path key={index} d={band.d} fillRule="evenodd" fill="#ffffff" fillOpacity={band.opacity} />
          ))}
        </G>
      </Svg>
    </View>
  )
}

/**
 * The popover tip's glass in a browser: the tip and its arrow one shape of one glass (a fill over one backdrop
 * filter, masked to their outline), so the arrow reads as the tip does over anything; its shadow follows the same
 * outline and stays outside it, so nothing darkens the arrow. A mask, not a clip-path: Chrome in an iframe draws a
 * backdrop filter over the whole box a clip-path cuts (square corners, a band beside the arrow), a mask it keeps to.
 */
function PopoverGlass({ size, edge, at, corners, arrow, solid = false, faint = false, surface }: { size: { width: number; height: number }; edge: TipArrowEdge; at: number; corners: Required<GlassCorners>; arrow: TipArrowMetrics; solid?: boolean; faint?: boolean ; surface?: string }) {
  const theme = useTheme()
  const scheme = theme.scheme === "dark" ? POPOVER_WEB.dark : POPOVER_WEB.light
  // A solid tip is the same shape and shadow on the opaque elevated surface, with nothing blurred under it
  const fill = solid ? (surface ?? theme.color("--tip-popover-background", theme.colors.surfaceElevated)) : theme.color("--tip-popover-mobile-web-background", scheme.fill)
  const filterToken = theme.token("--tip-popover-mobile-web-backdrop-filter")
  const filter = solid ? undefined : typeof filterToken === "string" ? filterToken : scheme.filter
  const shadowToken = theme.token("--tip-popover-mobile-web-shadow")
  const shadow = dropShadows(faint ? SPOTLIGHT_SHADOW : typeof shadowToken === "string" ? shadowToken : scheme.shadow)
  const { width, height } = size
  const x = edge === "left" ? arrow.height : 0
  const y = edge === "top" ? arrow.height : 0
  const boxWidth = width + (edge === "left" || edge === "right" ? arrow.height : 0)
  const boxHeight = height + (edge === "top" || edge === "bottom" ? arrow.height : 0)
  const outline = tipOutline({ width, height, x, y, edge, at, corners, arrow })
  const room = SHADOW_ROOM
  const shaded = tipOutline({ width, height, x: x + room, y: y + room, edge, at, corners, arrow })
  const maskWidth = boxWidth + room * 2
  const maskHeight = boxHeight + room * 2
  // The shadow's box with the shape cut out of it: the shadow shows round the shape and never under it. Both masks
  // stretch a viewBox over their box, so at a fractional scale (a zoomed page, a DPR of 2.625) the hole and the shape
  // the shadow is cast from rasterize alike: a clip-path cut against a mask drifted a part of a pixel, a hard black
  // line on one side of the rim and none on the other
  const mask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${maskWidth}" height="${maskHeight}" viewBox="0 0 ${maskWidth} ${maskHeight}" preserveAspectRatio="none"><path fill-rule="evenodd" d="M0 0H${maskWidth}V${maskHeight}H0Z${shaded}"/></svg>`)}")`
  // The glass's own shape: the outline over the glass's box, stretched to it
  const shape = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${boxWidth}" height="${boxHeight}" viewBox="0 0 ${boxWidth} ${boxHeight}" preserveAspectRatio="none"><path d="${outline}"/></svg>`)}")`
  const rimToken = theme.token("--tip-popover-rim-backdrop-filter")
  const rimFilter = typeof rimToken === "string" ? rimToken : TIP_RIM.filter
  const bands = rimBands((top) => tipOutline({ width, height, x, y: top, edge, at, corners, arrow }), y, TIP_RIM.lift)
  const rim =
    rimFilter.trim() === "none"
      ? null
      : `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${boxWidth}" height="${boxHeight}" viewBox="0 0 ${boxWidth} ${boxHeight}" preserveAspectRatio="none"><clipPath id="c"><path d="${outline}"/></clipPath><g clip-path="url(#c)">${bands.map((band) => `<path fill-rule="evenodd" fill-opacity="${band.opacity}" d="${band.d}"/>`).join("")}</g></svg>`)}")`
  return (
    <>
      <View
        pointerEvents="none"
        aria-hidden
        testID="tip-popover-glass"
        style={[
          styles.layer,
          { left: -x, top: -y, width: boxWidth, height: boxHeight, backgroundColor: fill },
          {
            backdropFilter: filter,
            WebkitBackdropFilter: filter,
            maskImage: shape,
            WebkitMaskImage: shape,
            maskSize: "100% 100%",
            WebkitMaskSize: "100% 100%",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          } as ViewStyle,
        ]}
      />
      {/* Over the glass, so the glass does not blur its own shadow in: the shape is cut out of it */}
      {shadow ? (
        <View
          pointerEvents="none"
          aria-hidden
          style={[
            styles.layer,
            { left: -x - room, top: -y - room, width: maskWidth, height: maskHeight },
            { filter: shadow, maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" } as ViewStyle,
          ]}
        >
          {/* The shape the shadow is cast from: the glass's own mask, so its edge and the hole's are one raster */}
          <View
            style={[
              styles.layer,
              { left: room, top: room, width: boxWidth, height: boxHeight, backgroundColor: "#000" },
              { maskImage: shape, WebkitMaskImage: shape, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" } as ViewStyle,
            ]}
          />
        </View>
      ) : null}
      {/* The rim: bands of the outline over a filter that adds to the glass or the surface under them */}
      {rim ? (
        <View
          pointerEvents="none"
          aria-hidden
          testID="tip-popover-rim"
          style={[
            styles.layer,
            { left: -x, top: -y, width: boxWidth, height: boxHeight },
            { backdropFilter: rimFilter, WebkitBackdropFilter: rimFilter, maskImage: rim, WebkitMaskImage: rim, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" } as ViewStyle,
          ]}
        />
      ) : null}
    </>
  )
}

type TipBodyProps = TipContentProps & {
  onClose?: () => void
  closeLabel: string
  /** The card's fill; transparent over the popover's glass. */
  background?: string
  /** The tip stands on glass (a popover on iOS): a gray action takes the alert's fill. */
  glass?: boolean
  role?: "note"
  testID?: string
  style?: StyleProp<ViewStyle>
  onLayout?: (event: LayoutChangeEvent) => void
  children?: ReactNode
}

function TipBody({ title, description, icon, iconSize = "small", actions, mobileActions = "rows", onClose, closeLabel, background, glass = false, role, testID, style, onLayout, children }: TipBodyProps) {
  const theme = useTheme()
  const overrides = useThemeOverrides()
  const android = theme.isAndroid
  const m = metricsOf(theme, overrides)
  const items = flattenChildren(actions).filter(isRenderable)
  const hasActions = items.length > 0
  const buttons = mobileActions === "buttons"
  const hasIcon = isRenderable(icon)
  const closable = onClose != null
  const descriptionColor = theme.color("--tip-description-color", theme.colors.textSecondary)
  const paddingBottom = !hasActions ? m.bottomNone : buttons ? m.bottomButtons : m.bottomRows
  // iOS's tip with button actions is TipKit's mini tip (its kit's Hint View): 22 over the title, 4 between the title
  // and the message, 22 from the words to the action and 16 under it
  const miniTip = !android && hasActions && buttons
  // The description under the title by the pair's gap (--title-description-gap), 4 in a mini tip
  const descriptionGap = titleDescriptionGap(theme, typeStyle(theme.platform, "headline"), typeStyle(theme.platform, "subheadline"), miniTip ? 4 : undefined)
  // A larger picture, a symbol or an image, puts the text and the actions in a column beside it
  const lead = hasIcon && iconSize !== "small" ? leadingMetrics(theme, iconSize, "--tip-icon") : null
  const textStart = lead ? 0 : hasIcon ? m.iconFrame + m.iconGap : 0
  const message = (
    <View style={[styles.message, closable ? { paddingEnd: m.messageEnd } : null]}>
      <Text variant="headline">{title}</Text>
      {isRenderable(description) ? (
        <TextColorProvider value={descriptionColor}>
          <Text variant="subheadline" color={descriptionColor} style={{ marginTop: descriptionGap }}>
            {description}
          </Text>
        </TextColorProvider>
      ) : null}
    </View>
  )
  const actionsRow = (style?: StyleProp<ViewStyle>) =>
    hasActions ? (
      <View
        style={[
          styles.actions,
          buttons ? (android ? styles.buttons : styles.tipKitButtons) : android ? [styles.androidActions, { marginStart: textStart - ANDROID_TEXT_BUTTON_INSET }] : { paddingStart: textStart },
          style,
        ]}
      >
        {/* A tip opened from a toolbar's slot or a list header's action keeps its actions out of the bar's and the
            header's look, on the tip's glass or card */}
        <BarItemContext.Provider value={null}>
          <ListActionContext.Provider value={null}>
            <GlassSurfaceContext.Provider value={glass}>
              {items.map((item, index) => (buttons ? <ActionButton key={index} item={item} /> : <ActionRow key={index} item={item} />))}
            </GlassSurfaceContext.Provider>
          </ListActionContext.Provider>
        </BarItemContext.Provider>
      </View>
    ) : null
  const rowGap = miniTip ? 22 : hasActions && buttons ? m.gapButtons : m.gap
  return (
    <View
      role={role}
      aria-label={role ? textOf(title) || undefined : undefined}
      testID={testID}
      onLayout={onLayout}
      style={[
        styles.tip,
        {
          borderRadius: m.radius,
          paddingTop: miniTip ? 22 : m.top,
          paddingHorizontal: m.inline,
          paddingBottom,
          columnGap: m.iconGap,
          rowGap,
          backgroundColor: background ?? theme.colors.groupedSurface,
        },
        style,
      ]}
    >
      {children}
      {lead ? (
        <View style={[styles.lead, { columnGap: lead.gap }]}>
          <View style={{ marginTop: lead.offset }}>
            <LeadingPicture size={lead.size} color={descriptionColor}>
              {icon}
            </LeadingPicture>
          </View>
          <View style={styles.column}>
            {message}
            {actionsRow({ marginTop: rowGap })}
          </View>
        </View>
      ) : (
        <>
          {hasIcon ? (
            <View style={[styles.icon, { width: m.iconFrame, height: m.iconHeight }]}>
              <IconDefaultsProvider size={m.icon} color={descriptionColor}>
                {icon}
              </IconDefaultsProvider>
            </View>
          ) : null}
          {message}
          {actionsRow()}
        </>
      )}
      {closable ? (
        <CardClose
          onPress={onClose}
          label={closeLabel ?? "Close tip"}
          radius={m.radius}
          // Android's close on the title's line, or in the middle of a card of words alone
          line={isRenderable(title) || hasActions ? { top: m.top, height: (typeStyle(theme.platform, isRenderable(title) ? "headline" : "subheadline").lineHeight as number) ?? 24 } : "middle"}
        />
      ) : null}
    </View>
  )
}

/**
 * Android's popover tip, Telegram's HintView2: its words 14 in white (the title Medium over them, on the next line),
 * the icon white before them (a larger picture in its own sized frame), the actions the app's Buttons as ghost buttons in
 * the dark scheme's light accent (their loading, inert and disabled kept), Close at the end. The words keep their own
 * width (no zero basis), so a hint as wide as its words measures them.
 */
function HintBody({ title, description, icon, iconSize = "small", actions, onClose, closeLabel }: TipBodyProps) {
  const theme = useTheme()
  const items = flattenChildren(actions).filter(isRenderable)
  const pad = isRenderable(description) || items.length > 0 ? HINT.multi : HINT.single
  const lead = isRenderable(icon) && iconSize !== "small" ? leadingMetrics(theme, iconSize, "--tip-icon") : null
  return (
    <View style={[styles.hint, { paddingStart: pad.inline, paddingEnd: onClose ? HINT.closeEnd : pad.inline, paddingTop: pad.top, paddingBottom: pad.bottom }]}>
      {lead ? (
        <View style={{ marginEnd: lead.gap }}>
          <LeadingPicture size={lead.size} color="#FFFFFF">
            {icon}
          </LeadingPicture>
        </View>
      ) : isRenderable(icon) ? (
        <View style={styles.hintIcon}>
          <IconDefaultsProvider size={20} color="#FFFFFF">
            {icon}
          </IconDefaultsProvider>
        </View>
      ) : null}
      <View style={styles.hintColumn}>
        <TextColorProvider value="#FFFFFF">
          {isRenderable(title) ? (
            <Text color="#FFFFFF" style={[HINT.type, isRenderable(description) ? theme.font("medium") : null]}>
              {title}
            </Text>
          ) : null}
          {isRenderable(description) ? (
            <Text color="#FFFFFF" style={HINT.type}>
              {description}
            </Text>
          ) : null}
        </TextColorProvider>
        {items.length > 0 ? (
          // The app's Buttons as given (their loading, inert and disabled), ghost on the dark hint: the dark scheme's
          // accent reads on it, a danger action in its red. A hint opened from a toolbar's slot or a list header's
          // action keeps its actions out of the bar's and the header's look, as the tip's own do
          <ThemeProvider scheme="dark">
            <BarItemContext.Provider value={null}>
              <ListActionContext.Provider value={null}>
                <GlassSurfaceContext.Provider value={false}>
                  <View style={styles.hintActions}>
                    {items.map((item, index) => {
                      if (!isValidElement(item) || item.type !== Button) return <View key={index}>{item}</View>
                      const props = (item as ReactElement<ButtonProps & { color?: ButtonColor }>).props
                      return cloneElement(item as ReactElement<ButtonProps & { color?: ButtonColor }>, {
                        key: index,
                        variant: "ghost",
                        color: props.color === "danger" ? "danger" : "accent",
                        size: props.size ?? "sm",
                        block: false,
                      })
                    })}
                  </View>
                </GlassSurfaceContext.Provider>
              </ListActionContext.Provider>
            </BarItemContext.Provider>
          </ThemeProvider>
        ) : null}
      </View>
      {onClose ? (
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={14} style={[styles.hintClose, { marginStart: pad.closeGap }]}>
          <X size={HINT.close} color="rgba(255, 255, 255, 0.49)" />
        </Pressable>
      ) : null}
    </View>
  )
}

/**
 * An action as a capsule, its Button's own color and variant. On iOS TipKit's actions (TipView on iOS 26 and 27.2,
 * measured on the simulator): capsules side by side, 8 apart, 48 tall with a 17/22 label, two lines at most; TipKit's
 * own look is an accent one (`color="accent"`) beside iOS's Gray (`variant="outline"`, or `color="secondary"
 * variant="soft"` with the words in the text color). On a popover's glass a gray one takes the alert's fill. On Android
 * a 40dp capsule across the tip. A Button that sets its own `size` keeps it (a compact action), and one with
 * `block={false}` its own width.
 */
function ActionButton({ item }: { item: ReactNode }) {
  const theme = useTheme()
  if (!isValidElement(item) || item.type !== Button) return <>{item}</>
  const button = item as ReactElement<ButtonProps>
  // A Button's own size wins (a compact action, TipKit's 48 capsule's height not held), and `block={false}` keeps
  // it its own width at the start
  const { size, block = true } = button.props
  const share = !block ? styles.ownWidth : size != null ? styles.tipKitActionSized : styles.tipKitAction
  if (theme.isAndroid) return cloneElement(button, { size: size ?? "lg", pill: true, block, style: [block ? null : styles.ownWidth, button.props.style] })
  return cloneElement(button, { size: size ?? "xl", pill: true, block, labelLines: button.props.labelLines ?? 2, style: [share, button.props.style] })
}

/**
 * An action as a row of text in the tint under a separator, 46 tall, as iOS tips list them; on Android a
 * text button in the accent, as Material 3's rich tooltip sets its actions. Other elements stand as given.
 */
function ActionRow({ item }: { item: ReactNode }) {
  const theme = useTheme()
  if (!isValidElement(item) || item.type !== Button) return <>{item}</>
  const { color = "primary", children, onPress, disabled, loading = false, accessibilityLabel, testID } = (item as ReactElement<ButtonProps & { color?: ButtonColor }>).props
  // The Button's loading and inert kept: a loading action takes no press, its words held in place under a spinner
  const inert = (item as ReactElement<ButtonProps>).props.inert ?? loading
  const press = inert ? undefined : (onPress as ((event: GestureResponderEvent) => void) | undefined)
  const busy = (ink: string, words: ReactNode) =>
    loading ? (
      <View>
        <View style={styles.rowHidden}>{words}</View>
        <View style={styles.rowSpinner}>
          <ActivityIndicator size="small" color={ink} />
        </View>
      </View>
    ) : (
      words
    )
  if (theme.isAndroid) {
    // Material's text button: 40dp, 12dp in, the label in the accent (red for a danger action), a press layer behind
    const label = disabled ? theme.colors.labelTertiary : color === "danger" ? dangerText(theme) : accentText(theme)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !!disabled || inert, busy: loading }}
        aria-busy={loading}
        // Inert (loading) as the Button is: disabled to a screen reader and out of the tab order, drawn as it is
        disabled={!!disabled || inert}
        onPress={press}
        testID={testID}
        style={({ pressed }) => [styles.androidRow, pressed && !inert ? { backgroundColor: controlHighlight(theme.scheme) } : null]}
      >
        {busy(
          label,
          <Text variant="subheadline" weight="medium" color={label}>
            {children as ReactNode}
          </Text>,
        )}
      </Pressable>
    )
  }
  // iOS writes a tip's text actions in the tint (Screen Time's Review Restriction, Get Started in Transfer or Reset
  // iPhone; owner 29.11), a danger one in red; a success, warning, caution or discovery one keeps its color
  const tinted = color === "accent" || color === "primary" || color === "secondary" || color === "info"
  const ink = tinted ? theme.color("--color-text-accent", theme.colors.accent) : theme.color(`--color-text-${color}-ghost`, theme.colors.text)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled || inert, busy: loading }}
      aria-busy={loading}
      disabled={!!disabled || inert}
      onPress={press}
      testID={testID}
      style={({ pressed }) => [styles.row, { borderTopColor: theme.color("--color-border", theme.colors.border) }, pressed && !inert ? { backgroundColor: theme.color("--alpha-05") } : null]}
    >
      {busy(
        disabled ? theme.colors.labelTertiary : ink,
        <Text variant="body" color={disabled ? theme.colors.labelTertiary : ink}>
          {children as ReactNode}
        </Text>,
      )}
    </Pressable>
  )
}

/**
 * The arrow of a tip at its edge, in the tip's fill (over the opaque surface its glass stands on, `under`, where
 * nothing blurs): the kit's 47 by 13 on iOS, Material's 16 by 8 caret on Android.
 */
function TipArrow({ edge, color, under, offset, length }: { edge: TipArrowEdge; color: string; under?: string | null; offset?: number; length?: number }) {
  const theme = useTheme()
  const { arrow } = metricsOf(theme)
  const rotate = edge === "bottom" ? "0deg" : edge === "top" ? "180deg" : edge === "left" ? "90deg" : "-90deg"
  // A sideways arrow turns about its own center: it is moved by half its length less half its height
  const shift = (arrow.width - arrow.height) / 2
  const along = offset != null ? offset - arrow.width / 2 : length != null ? (length - arrow.width) / 2 : undefined
  const position: ViewStyle =
    edge === "bottom"
      ? { top: "100%", left: along ?? "50%", marginLeft: along == null ? -arrow.width / 2 : 0 }
      : edge === "top"
        ? { bottom: "100%", left: along ?? "50%", marginLeft: along == null ? -arrow.width / 2 : 0 }
        : edge === "left"
          ? { top: along != null ? along + shift : "50%", marginTop: along == null ? -arrow.height / 2 : 0, right: "100%", marginRight: -shift }
          : { top: along != null ? along + shift : "50%", marginTop: along == null ? -arrow.height / 2 : 0, left: "100%", marginLeft: -shift }
  return (
    <View pointerEvents="none" style={[styles.arrow, physical(position), { width: arrow.width, height: arrow.height, transform: [{ rotate }] }]}>
      <Svg width={arrow.width} height={arrow.height} viewBox={`0 0 ${arrow.width} ${arrow.height}`}>
        {under ? <Path d={arrow.path} fill={under} /> : null}
        <Path d={arrow.path} fill={color} />
      </Svg>
    </View>
  )
}

/**
 * An inline tip's card and its arrow as one shape on iOS, as TipKit draws them: the card is see-through, so an arrow
 * of its own beside it would part from it, and its rim would run across the arrow's foot (owner 29.11: «появилась
 * полоска между карточкой и клювом/стрелкой тултипа»). One fill, and the hairline rim round the whole outline inside
 * it, the label color at 5% fading inward over 1pt as the card's own (two strokes, each half of it, 1/3 and 2/3 deep).
 */
function TipShape({ size, edge, at, corners, arrow, fill, rim }: { size: { width: number; height: number }; edge: TipArrowEdge; at: number; corners: Required<GlassCorners>; arrow: TipArrowMetrics; fill: string; rim: string }) {
  const clip = `tip-rim-${useId().replace(/[^\w-]/g, "")}`
  const { width, height } = size
  const x = edge === "left" ? arrow.height : 0
  const y = edge === "top" ? arrow.height : 0
  const boxWidth = width + (edge === "left" || edge === "right" ? arrow.height : 0)
  const boxHeight = height + (edge === "top" || edge === "bottom" ? arrow.height : 0)
  const outline = tipOutline({ width, height, x, y, edge, at, corners, arrow })
  return (
    <View pointerEvents="none" aria-hidden testID="tip-shape" style={[styles.layer, physical({ left: -x, top: -y }), { width: boxWidth, height: boxHeight }]}>
      <Svg width={boxWidth} height={boxHeight} viewBox={`0 0 ${boxWidth} ${boxHeight}`}>
        <Defs>
          <ClipPath id={clip}>
            <Path d={outline} />
          </ClipPath>
        </Defs>
        <Path d={outline} fill={fill} />
        <G clipPath={`url(#${clip})`}>
          <Path d={outline} fill="none" stroke={rim} strokeOpacity={0.5} strokeWidth={4 / 3} />
          <Path d={outline} fill="none" stroke={rim} strokeOpacity={0.5} strokeWidth={2 / 3} />
        </G>
      </Svg>
    </View>
  )
}

/**
 * An inline tip's card. iOS: TipKit's own card (TipView, iOS 27.2): the label color at 5% (10% at night) over the
 * screen, 242 on white and 28 on black, so it reads on a plain and a grouped background alike, with its hairline rim
 * (the label color at 5% fading inward over 1pt); Android the card of the screen's cells.
 */
function inlineCard(theme: Theme, overrides: Readonly<Record<string, string>> | undefined) {
  // Android's card is a grouped list's card, unless a brand sets the tip's own fill (one that reads on a plain page as
  // on a grouped one)
  const fill = theme.isAndroid
    ? overrides?.["--tip-mobile-background"] != null
      ? theme.color("--tip-mobile-background", theme.colors.groupedSurface)
      : theme.colors.groupedSurface
    : theme.color("--tip-mobile-background", theme.scheme === "dark" ? "rgba(255, 255, 255, 0.1)" : "rgba(13, 13, 13, 0.05)")
  const rimColor = theme.color("--tip-mobile-rim-color", theme.scheme === "dark" ? "rgba(255, 255, 255, 0.05)" : "rgba(13, 13, 13, 0.05)")
  const rim: ViewStyle | null = theme.isAndroid ? null : { boxShadow: `inset 0 0 1px 0.5px ${rimColor}` }
  return { fill, rimColor, rim }
}

/** In a Tip.Group the group draws an arrowless tip's card, so a tip that takes another's place keeps one card. */
const TipGroupContext = createContext(false)

/** Over a group's spotlight: the fill a tip that draws its own card (one with an arrow) stands on, the elevated surface. */
const TipLiftContext = createContext<string | null>(null)

/**
 * A tour's own dim, the same on both platforms: black at 40% by day, 70% at night (`--tip-spotlight-scrim`), where less
 * runs the page into the tip and its rings (the owner's). What a tour's tips draw under them (Tip.Popover's and
 * Tip.Group's `spotlight`), for a dim of an app's own (one that leaves a tab bar lit).
 */
export function useTipSpotlightScrim() {
  const theme = useTheme()
  return theme.color("--tip-spotlight-scrim", theme.scheme === "dark" ? "rgba(0, 0, 0, 0.7)" : "rgba(0, 0, 0, 0.4)")
}

/**
 * A tip inside the page, as @plexui/ui's Tip on a phone (TipKit's inline tip): a title, a description, an optional
 * symbol, actions and Close, on the card of a grouped list; `arrowEdge` adds TipKit's annotation arrow. On Android the
 * same card in the Plex Android look, laid out as Material 3's rich tooltip.
 */
export function Tip({ onClose, closeLabel = "Close tip", arrowEdge, arrowOffset, keepCorners = false, testID, style, ...content }: TipProps) {
  const theme = useTheme()
  const m = metricsOf(theme)
  const { arrow } = m
  const { fill: ownFill, rimColor, rim: cardRim } = inlineCard(theme, useThemeOverrides())
  const fill = useContext(TipLiftContext) ?? ownFill
  const groupCard = useContext(TipGroupContext) && arrowEdge == null
  // The tip's size, for an arrow set off the middle: it keeps clear of the far corner too. Both sides are measured
  // from the first layout (React Native Web observes a view only from its mount), the edge's length read from the
  // current edge, so an arrow turned to another edge or given an offset later clamps against the size it has now.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const vertical = arrowEdge === "left" || arrowEdge === "right"
  const length = size == null ? null : vertical ? size.height : size.width
  const room: ViewStyle | null = arrowEdge
    ? physical({ [arrowEdge === "top" ? "marginTop" : arrowEdge === "bottom" ? "marginBottom" : arrowEdge === "left" ? "marginLeft" : "marginRight"]: arrow.height })
    : null
  const nearest = arrowNearest(theme, arrow, keepCorners ? m.radius : undefined)
  // An edge too short to hold the point that far from both ends takes it in its middle
  const at =
    arrowEdge && arrowOffset != null
      ? length != null
        ? length > nearest * 2
          ? Math.max(nearest, Math.min(arrowOffset, length - nearest))
          : length / 2
        : Math.max(nearest, arrowOffset)
      : undefined
  const corners = arrowEdge && at != null ? cornerStyle(physicalCorners(tipCorners(theme, arrowEdge, at, length, m.radius, arrow, keepCorners))) : null
  // iOS draws a tip with an arrow as one shape once it is measured (till then its card and arrow, without the rim);
  // one without an arrow keeps its card's rim
  const shape =
    !theme.isAndroid && arrowEdge && size != null && length != null ? (
      <TipShape size={size} edge={arrowEdge} at={at ?? length / 2} corners={tipCorners(theme, arrowEdge, at ?? length / 2, length, m.radius, arrow, keepCorners)} arrow={arrow} fill={fill} rim={rimColor} />
    ) : null
  const rim = arrowEdge || groupCard ? null : cardRim
  return (
    <TipBody
      {...content}
      onClose={onClose}
      closeLabel={closeLabel}
      role="note"
      testID={testID}
      background={shape || groupCard ? "transparent" : fill}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout
        setSize((prev) => (prev != null && prev.width === width && prev.height === height ? prev : { width, height }))
      }}
      style={[room, corners, rim, style]}
    >
      {shape ?? (arrowEdge ? <TipArrow edge={arrowEdge} color={fill} offset={at} /> : null)}
    </TipBody>
  )
}

export type TipPopoverProps = TipContentProps & {
  /** Shows the tip (controlled). */
  open?: boolean
  /** Shows the tip at first (uncontrolled). @default false */
  defaultOpen?: boolean
  /** Called when the tip opens or closes: Close, a tap outside, Android's back or the web's Escape closes it. */
  onOpenChange?: (open: boolean) => void
  /** The control the tip explains: an element that hands its native view to `ref` (a Button, Pressable, View). */
  children: ReactElement
  /** The side of the control the tip shows on. Turned when it does not fit. @default "bottom" */
  side?: FloatingSide
  /** The alignment against the control. @default "center" */
  align?: FloatingAlign
  /** The distance from the control to the arrow's point. @default 4 */
  sideOffset?: number
  /** Shows the Close button. @default true */
  closeButton?: boolean
  /** The Close button's label. @default "Close tip" */
  closeLabel?: string
  /**
   * The tip's surface on iOS: `glass`, TipKit's Liquid Glass, or `solid`, the opaque elevated surface iOS draws the
   * tip on with Reduce Transparency (`--tip-popover-background`, the same shape, arrow and shadow), for a tip over a
   * photo or anything busy, where a browser's glass cannot turn its words light or dark to the picture as iOS's does.
   * Android's tip is always Material's solid surface. @default "glass"
   */
  material?: "glass" | "solid"
  /** Keeps the corners beside the arrow wholly round, the arrow clear of them, as `Tip`'s. @default false */
  keepCorners?: boolean
  /**
   * A tour's tip: a tour's own dim over the screen (black at 40% by day, 70% at night) with a hole round each control it
   * explains, which stays lit on a ring of the tip's surface; the holes follow their controls as the tip does, the dim
   * fades with the tip, the tip stands on the elevated surface (`--tip-spotlight-background`), and its shadow is faint
   * over it. A tap on the dim closes the tip (`onOpenChange(false)`). `true` lights
   * the tip's own control.
   */
  spotlight?: boolean | TipSpotlight
  testID?: string
  style?: StyleProp<ViewStyle>
}

/** A control a spotlight lights: its view, the hole's shape and the room round it. */
export type TipSpotlightTarget = {
  /** A ref to the control's view (a Button, Pressable or View hands it over). Left out, the tip's own control. */
  target?: RefObject<unknown>
  /** The hole: `circle` round the control's middle, `capsule` its ends round, `rect` its corners `radius`. @default "rect" */
  shape?: "circle" | "capsule" | "rect"
  /** A `rect` hole's corners: the control's own, grown by `room` so the hole is concentric with it. @default 12 */
  radius?: number
  /** The room the hole leaves round the control. @default 6 */
  room?: number
  /** With `reach`, what a tap in the hole runs. Left out for the tip's own control, its `onPress`. */
  onPress?: () => void
}

/** A tip's spotlight: the controls it lights and what a tap in their holes does. */
export type TipSpotlight = {
  /** The controls lit, a hole each (the holes should not overlap). @default the tip's own control, a `rect` hole */
  targets?: TipSpotlightTarget[]
  /** A tap in a hole reaches its control (its `onPress`); otherwise it closes the tip as a tap on the dim. @default false */
  reach?: boolean
  /** The dim's color, in place of the tour's (`--tip-spotlight-scrim`: black at 40% by day, 70% at night). */
  dim?: string
  /**
   * The hole's room round each control, filled so the control stands on a ring of it in both schemes: a color, or
   * false for the page under it. @default the tip's own surface (`--tip-spotlight-ring`)
   */
  ring?: string | false
}

/** The popover tip's shadow over a spotlight's dim: faint, the dim sets it apart. */
const SPOTLIGHT_SHADOW = "0 4px 12px rgba(0, 0, 0, 0.12)"

/**
 * The holes of a tip's spotlight: each target measured on the screen as the tip opens and again whenever its own
 * control is placed again (it moved, the window turned), so the holes follow their controls as the tip does. A measure
 * that comes back after a newer one, or after the tip closed, is dropped.
 */
function useSpotlightHoles(open: boolean, anchor: MenuAnchor | null, spot: TipSpotlight | null, ownPress?: () => void): SpotlightHole[] {
  // Only where each target stands is kept; its shape and what a tap in it does are read from the props of each render,
  // so a handler or `reach` that changes while the tip is open takes effect at once
  const [boxes, setBoxes] = useState<{ index: number; box: MenuAnchor }[]>([])
  // The latest targets, read when measuring: an app's inline object is new on each render
  const latest = useRef(spot)
  useLayoutEffect(() => {
    latest.current = spot
  })
  const generation = useRef(0)
  const lit = spot != null
  const count = spot?.targets?.length ?? 0
  useEffect(() => {
    const own = ++generation.current
    const current = latest.current
    if (!open || !current || !anchor) return
    const targets = current.targets?.length ? current.targets : [{}]
    const found: ({ index: number; box: MenuAnchor } | null)[] = targets.map(() => null)
    let waiting = targets.length
    targets.forEach((target, index) => {
      const done = (box: MenuAnchor) => {
        if (own !== generation.current) return
        found[index] = { index, box }
        waiting -= 1
        if (waiting === 0) setBoxes(found.filter((each): each is { index: number; box: MenuAnchor } => each != null && (each.box.width > 0 || each.box.height > 0)))
      }
      if (target.target == null) done(anchor)
      else measure(target.target.current as Measurable | null, done)
    })
  }, [open, anchor, lit, count])
  if (!spot) return []
  const targets = spot.targets?.length ? spot.targets : [{} as TipSpotlightTarget]
  return boxes.flatMap(({ index, box }) => {
    const target = targets[index]
    if (!target) return []
    const onPress = spot.reach ? (target.onPress ?? (target.target == null ? ownPress : undefined)) : undefined
    return [{ box, shape: target.shape ?? "rect", radius: target.radius ?? 12, room: target.room ?? 6, onPress }]
  })
}

/**
 * A tip anchored to a control, as @plexui/ui's Tip.Popover on a phone (TipKit's popover tip): the tip's content on the
 * iOS 27 alert's glass with the kit's popover shadow, 300 wide, its arrow pointing at the control; on Android, with a
 * title and words or an action, the inline tip's card lifted at the control with Material's caret (the rich tooltip),
 * and words alone Telegram's dark hint. It does not take the focus.
 */
function TipPopover({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
  side = "bottom",
  align = "center",
  sideOffset = 4,
  closeButton = true,
  closeLabel = "Close tip",
  material = "glass",
  keepCorners = false,
  spotlight,
  testID,
  style,
  ...content
}: TipPopoverProps) {
  const theme = useTheme()
  const window = useWindowDimensions()
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }
  const { anchor, place, setTrigger } = useMenuAnchor(open)
  const android = theme.isAndroid
  const spot = spotlight === true ? {} : spotlight || null
  // A tap in the hole round the tip's own control is that control's press, unless it takes none now (disabled, loading)
  const control = (children as ReactElement<{ onPress?: () => void; disabled?: boolean; loading?: boolean }> | null)?.props
  const holes = useSpotlightHoles(open, anchor, spot, control && !control.disabled && !control.loading ? control.onPress : undefined)
  // A tour's own dim (useTipSpotlightScrim)
  const scrim = useTipSpotlightScrim()
  const spotDim = spot?.dim ?? scrim
  // Over a spotlight's dim the tip stands a level up, on the elevated surface, as iOS lifts a popover's colors: at night
  // the grouped card runs into the dimmed page (the owner's). Android's card; iOS's solid tip is on it already
  const lift = spot ? (base: string) => theme.color("--tip-spotlight-background", base) : (base: string) => base
  // Android's dark hint (Telegram's HintView2) is for a line of words: a tip that says what a feature is and how to use
  // it (a title and words) or offers an action is the inline tip's card at the control, Material's rich tooltip
  const card = android && ((isRenderable(content.title) && isRenderable(content.description)) || isRenderable(content.actions))
  const hint = android && !card
  const arrow = hint ? HINT_ARROW : metricsOf(theme).arrow
  const padding = 16
  const width = Math.min(theme.length("--tip-popover-width", 300), window.width - padding * 2)
  const overrides = useThemeOverrides()
  const fill = hint ? HINT.fill : card ? lift(spot ? theme.colors.surfaceElevated : inlineCard(theme, overrides).fill) : theme.color("--dialog-alert-background", theme.color("--tip-popover-background"))
  const under = useOpaqueGlass()
  const solid = !android && material === "solid"
  const solidFill = lift(theme.color("--tip-popover-background", theme.colors.surfaceElevated))
  // In a browser the tip and its arrow are one glass (or one solid shape); elsewhere the glass and the arrow in its
  // fill (iOS 26's own glass on the tip), and where nothing blurs both on the glass's opaque surface
  const webGlass = !android && Platform.OS === "web" && (solid || under == null)
  const body = hint ? (
    <HintBody {...content} onClose={closeButton ? () => setOpen(false) : undefined} closeLabel={closeLabel} />
  ) : (
    <TipBody {...content} onClose={closeButton ? () => setOpen(false) : undefined} closeLabel={closeLabel} background="transparent" glass={!android && !solid} />
  )
  const solidShadow = theme.token("--tip-popover-shadow")
  // The holes' room in the tip's own surface, opaque: iOS's popover tip's, Android's card's (or hint's) (the owner's)
  const ring = spot?.ring === false ? undefined : (spot?.ring ?? theme.color("--tip-spotlight-ring", android ? fill : solidFill))
  return (
    <>
      {/* The control keeps its place in the layout; the tip stands at it and follows it */}
      {isValidElement(children)
        ? cloneElement(children as ReactElement<{ ref?: unknown; onLayout?: (event: never) => void }>, anchorProps((children as ReactElement<{ ref?: unknown; onLayout?: (event: never) => void }>).props, setTrigger as never, open ? () => place() : undefined) as never)
        : children}
      <FloatingPanel
        open={open}
        onDismiss={() => setOpen(false)}
        anchor={anchor}
        side={side}
        align={align}
        // Radix adds the arrow's height to the offset: the distance is to the arrow's point
        sideOffset={sideOffset + arrow.height}
        collisionPadding={padding}
        arrow={{ width: arrow.width, padding: (hint ? HINT.nearest : arrowNearest(theme, arrow, keepCorners ? metricsOf(theme).radius : undefined)) - arrow.width / 2 }}
        glass={!android && !solid}
        autoFocus={false}
        role="dialog"
        aria-label={textOf(content.title) || undefined}
        testID={testID}
        backdrop={spot ? (progress) => <Spotlight holes={holes} color={spotDim} ring={ring} fade={progress} testID={testID ? `${testID}-spotlight` : undefined} /> : undefined}
        // Android's hint is as wide as its words, up to the tip's width
        style={[hint ? { maxWidth: width } : { width }, style]}
      >
        {(placement) => {
          const edge = opposite[placement.side]
          const { radius } = metricsOf(theme)
          const length = placement.size ? (edge === "top" || edge === "bottom" ? placement.size.width : placement.size.height) : null
          const corners = placement.size && length != null ? tipCorners(theme, edge, placement.arrow, length, radius, arrow, keepCorners) : undefined
          if (card) {
            // The inline tip's card and its caret one shape in the card's fill, lifted as a card over content is
            // (Material's level 2: a shadow that follows the caret in a browser, the card's rounded box elsewhere, so its
            // corners keep their radius); the plain rounded card until it is laid out
            // Over a spotlight's dim, faint: level 1
            const level = spot ? elevationShadow.level1 : elevationShadow.level2
            const lift = Platform.OS === "web" ? ({ filter: dropShadows(level) } as ViewStyle) : { boxShadow: level }
            const round = { topLeft: radius, topRight: radius, bottomLeft: radius, bottomRight: radius }
            return (
              <View testID={testID ? `${testID}-card` : undefined} style={[{ borderRadius: radius }, placement.size ? null : { backgroundColor: fill }, lift]}>
                {placement.size ? <TipShape size={placement.size} edge={edge} at={placement.arrow} corners={round} arrow={arrow} fill={fill} rim="transparent" /> : null}
                {body}
              </View>
            )
          }
          if (android) {
            // The hint and its arrow one shape in one see-through fill, no shadow; the plain rounded fill until it is
            // laid out
            return (
              <View style={placement.size ? null : { backgroundColor: fill, borderRadius: HINT.radius }}>
                {placement.size ? (
                  <TipShape size={placement.size} edge={edge} at={placement.arrow} corners={{ topLeft: HINT.radius, topRight: HINT.radius, bottomLeft: HINT.radius, bottomRight: HINT.radius }} arrow={arrow} fill={fill} rim="transparent" />
                ) : null}
                {body}
              </View>
            )
          }
          if (webGlass) {
            return (
              <View style={corners ? cornerStyle(corners) : { borderRadius: radius }}>
                {placement.size && corners ? <PopoverGlass size={placement.size} edge={edge} at={placement.arrow} corners={corners} arrow={arrow} solid={solid} faint={spot != null} surface={solidFill} /> : null}
                {body}
              </View>
            )
          }
          if (solid) {
            // The corners are physical: a phone in a right-to-left layout that swaps sides turns them back
            return (
              <>
                <View testID="tip-popover-solid" style={[corners ? physical(cornerStyle(corners)) : { borderRadius: radius }, { backgroundColor: solidFill, boxShadow: spot ? SPOTLIGHT_SHADOW : typeof solidShadow === "string" ? solidShadow : undefined }]}>
                  {body}
                </View>
                <TipArrow edge={edge} color={solidFill} offset={placement.size ? placement.arrow : undefined} />
                {placement.size && corners ? <SolidTipRim size={placement.size} edge={edge} at={placement.arrow} corners={corners} arrow={arrow} fill={solidFill} /> : null}
              </>
            )
          }
          return (
            <>
              <Glass radius={radius} corners={corners} fillToken="--dialog-alert-background" filterToken="--dialog-alert-backdrop-filter" shadowToken="--tip-popover-shadow" shadow={spot ? SPOTLIGHT_SHADOW : undefined}>
                {body}
              </Glass>
              <TipArrow edge={edge} color={fill} under={under} offset={placement.size ? placement.arrow : undefined} />
            </>
          )
        }}
      </FloatingPanel>
    </>
  )
}

export type TipGroupProps = {
  /**
   * The tip shown now, keyed by what it teaches (`<Tip key="welcome" … />`), or nothing. A tip with another key takes
   * the place of the one before; without a key a tip is known by its title.
   */
  children?: ReactNode
  /**
   * The room between the tip and what follows it, which comes and goes with the tip, as a stack's spacing beside a
   * TipView: nothing is left where a tip was. @default 0
   */
  spacing?: number
  /**
   * A tour's tips in the page: a tour's own dim over the whole screen (`--tip-spotlight-scrim`, as a tour's
   * Tip.Popover draws it) while the group shows a tip, the tip lit over it on the elevated surface
   * (`--tip-spotlight-background`) where it stands. It comes with a tip and goes with it, and a tip that takes another's
   * place keeps it. A tap on the dim, Android's back and the web's Escape run `onPress`, or the tip's own `onClose`.
   */
  spotlight?: boolean | TipGroupSpotlight
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** A Tip.Group's spotlight: its dim and what a tap on it does. */
export type TipGroupSpotlight = {
  /** The dim's color, in place of the tour's (`--tip-spotlight-scrim`: black at 40% by day, 70% at night). */
  dim?: string
  /** What a tap on the dim runs (a tour skipping the rest). @default the tip's own `onClose` */
  onPress?: () => void
}

/** The padding an app's style gives a group, which the group's tip keeps over a spotlight too, the logical too (Codex on 0.194.0). */
function paddingOf(style: StyleProp<ViewStyle>): ViewStyle {
  const flat = (StyleSheet.flatten(style) as ViewStyle | undefined) ?? {}
  const keys = [
    "padding",
    "paddingHorizontal",
    "paddingVertical",
    "paddingTop",
    "paddingBottom",
    "paddingLeft",
    "paddingRight",
    "paddingStart",
    "paddingEnd",
    "paddingInline",
    "paddingInlineStart",
    "paddingInlineEnd",
    "paddingBlock",
    "paddingBlockStart",
    "paddingBlockEnd",
  ] as const
  const kept: ViewStyle = {}
  for (const key of keys) if (flat[key] != null) (kept as Record<string, unknown>)[key] = flat[key]
  return kept
}

/**
 * TipKit's TipView over a TipGroup (iOS 27.2, measured on the simulator at 60fps): one critically damped spring of 4π
 * rad/s (SwiftUI's default spring, a response of 0.5s) runs it all, in place within about 0.55s. A tip that comes
 * fades in where it stands while what is under it moves down to make room; one that goes fades where it stands while
 * what is under it moves up over it; one that takes another's place keeps one card, whose height goes to the new
 * tip's, the old words fading out and the new in on the same spring.
 */
const IOS_GROUP = { duration: 700, ease: criticalSpringEasing(4 * Math.PI, 700) }
/**
 * Android: Compose's motion for content that changes (AnimatedContent's defaults: the old content out over 90ms, the
 * new in over the 220ms after, from 92% of its size, both FastOutSlowIn; the size on a spring of stiffness 400 with no
 * bounce, clipped to it) and for content that comes and goes (AnimatedVisibility in a column: a fade and the space on
 * that spring, the content clipped to the space and pulled in from above).
 */
const ANDROID_GROUP = { duration: 450, ease: criticalSpringEasing(20, 450), out: 90, in: 220, scale: 0.92, curve: Easing.bezier(0.4, 0, 0.2, 1) }

type GroupTip = { key: string; element: ReactElement<TipProps> }

/** A move of the group's place: a tip comes, goes or takes another's place. */
type GroupMove = {
  id: number
  from: string | null
  to: string | null
  /** A tip takes another's place (else one comes or goes alone). */
  swap: boolean
  /** The place's height as the move begins, when no move was under way: the old tip's. */
  start: number
  /** The new tip's height once it has been laid out; 0 when none comes. */
  end: number | null
}

/** A tip that goes: what it last said and how tall it stood. */
type LeavingTip = GroupTip & { height: number }

/** The group's tip: its first element (fragments opened, the element as given), known by its key, or by its title. */
function groupTip(children: ReactNode): GroupTip | null {
  const found: ReactElement<TipProps>[] = []
  const visit = (node: ReactNode) =>
    Children.forEach(node, (child) => {
      if (found.length > 0 || !isValidElement(child)) return
      if (child.type === Fragment) visit((child as ReactElement<{ children?: ReactNode }>).props.children)
      else found.push(child as ReactElement<TipProps>)
    })
  visit(children)
  const element = found[0]
  if (element == null) return null
  return { key: element.key != null ? `key:${element.key}` : `title:${textOf(element.props.title)}`, element }
}

/**
 * The place of one inline tip at a time, as TipView over TipKit's TipGroup: pass the tip to show now, or nothing, and
 * the place moves itself, a tip coming, going or taking another's place with the platform's motion (iOS: TipKit's
 * spring; Android: Compose's AnimatedContent and AnimatedVisibility). With reduced motion the change is at once.
 */
function TipGroup({ children, spacing = 0, spotlight, style, testID }: TipGroupProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const reduced = theme.reducedMotion
  const m = metricsOf(theme)
  const card = inlineCard(theme, useThemeOverrides())
  const current = groupTip(children)
  const key = current?.key ?? null
  // A tour's spotlight: while the group shows a tip, the tip stands over the dim in an overlay, where the group stands
  // on the screen (measured as it lifts, and again as the group is placed anew), the group keeping its room in the page
  const spot = spotlight === true ? {} : spotlight || null
  const scrim = useTipSpotlightScrim()
  const window = useWindowDimensions()
  const lit = spot != null && current != null
  const host = useRef<ComponentRef<typeof Animated.View>>(null)
  const [box, setBox] = useState<MenuAnchor | null>(null)
  if (!lit && box != null) setBox(null)
  const asked = useRef(0)
  const locate = () => {
    const own = ++asked.current
    measure(host.current as Measurable | null, (next) => {
      if (own !== asked.current) return
      setBox((now) => (now != null && now.x === next.x && now.y === next.y && now.width === next.width && now.height === next.height ? now : next))
    })
  }
  useLayoutEffect(() => {
    if (lit) locate()
    else asked.current += 1
  }, [lit, window.width, window.height])
  // The group placed anew while it is lit (its parent narrower, what is above it taller) is measured again. The listener
  // stands from the first render: React Native Web observes a view's layout only from its mount (Codex on 0.194.0)
  const litNow = useRef(lit)
  useLayoutEffect(() => {
    litNow.current = lit
  })
  const placed = () => {
    if (litNow.current) locate()
  }
  const lifted = lit && box != null
  // The place's height over a move, how much of the tip that comes shows and how much of the one that goes
  const [place] = useState(() => new Animated.Value(0))
  const [incoming] = useState(() => new Animated.Value(1))
  const [outgoing] = useState(() => new Animated.Value(0))
  const [seen, setSeen] = useState<GroupTip | null>(current)
  const [leaving, setLeaving] = useState<LeavingTip | null>(null)
  const [move, setMove] = useState<GroupMove | null>(null)
  const [heights, setHeights] = useState<Record<string, number>>({})
  if (key !== (seen?.key ?? null)) {
    // A tip came, went or took another's place: the old one stays to go from where it stood, as it last was
    setSeen(current)
    if (reduced) {
      setLeaving(null)
      setMove(null)
    } else {
      // A tip still going when another comes (none on show between) keeps going, from as much of it as shows
      const still = seen == null && move != null && leaving != null && leaving.key !== key ? leaving : null
      setLeaving(seen != null ? { ...seen, height: heights[seen.key] ?? 0 } : still)
      setMove({
        id: (move?.id ?? 0) + 1,
        from: seen?.key ?? still?.key ?? null,
        to: key,
        swap: seen != null && current != null,
        start: seen != null ? (heights[seen.key] ?? 0) : 0,
        end: current == null ? 0 : (heights[current.key] ?? null),
      })
    }
  } else if (current != null && seen != null && current.element !== seen.element) {
    // The same tip drawn anew: a tip that goes says what it last said
    setSeen(current)
  }

  // The move under way (its tips, for one that cuts it short), the tip on show, and how far the move's parts have got
  const under = useRef<{ from: string | null; to: string | null } | null>(null)
  const shown = useRef(key)
  const done = useRef({ id: 0, fades: false, place: false })
  // On the web a tip that goes is inert, out of the keyboard's way too; the focus it held goes on to the tip that comes
  const hadFocus = useRef(false)
  const currentNode = useRef<unknown>(null)
  const [bindLeaving] = useState(() => (node: unknown) => {
    if (Platform.OS !== "web" || node == null) return
    const element = node as { inert?: boolean; contains?: (other: unknown) => boolean }
    const active = (globalThis as { document?: { activeElement?: unknown } }).document?.activeElement
    if (active != null && element.contains?.(active)) hadFocus.current = true
    element.inert = true
  })
  const [bindCurrent] = useState(() => (node: unknown) => {
    currentNode.current = node
    if (Platform.OS === "web" && node != null) (node as { inert?: boolean }).inert = false
  })
  useLayoutEffect(() => {
    shown.current = key
  })

  // As a move begins, before it is drawn: the place at the old tip's height, or where a move cut short had got to;
  // the tip that goes from as much of it as showed, the one that comes from nothing (or from as much as showed). The
  // move cut short has been stopped where it stood as its effects were cleaned up.
  const moveId = move?.id ?? null
  useLayoutEffect(() => {
    if (move == null) return
    const before = under.current
    let placeAt = move.start
    let incomingAt = 1
    let outgoingAt = 0
    place.stopAnimation((value) => {
      if (before) placeAt = value
    })
    incoming.stopAnimation((value) => {
      incomingAt = value
    })
    outgoing.stopAnimation((value) => {
      outgoingAt = value
    })
    place.setValue(placeAt)
    outgoing.setValue(before == null ? 1 : before.to === move.from ? incomingAt : before.from === move.from ? outgoingAt : 0)
    incoming.setValue(before != null && before.from === move.to ? outgoingAt : 0)
    under.current = { from: move.from, to: move.to }
    done.current = { id: move.id, fades: false, place: false }
    if (hadFocus.current) {
      hadFocus.current = false
      const next = currentNode.current as { querySelector?: (selector: string) => { focus?: () => void } | null } | null
      next?.querySelector?.('button, [role="button"], a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])')?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a move begins once, as its id first shows
  }, [moveId])

  // The move runs once the new tip's height is known: its fades once, the place again toward a height the new tip
  // takes on over the move. It ends when both have got where they were going (or stopped for anything but a newer move
  // or target: Animated also stops a value whose last view leaves).
  const ready = move != null && move.end != null ? move.id : null
  const end = move?.end ?? null
  const settle = (id: number, part: "fades" | "place") => {
    if (done.current.id !== id) return
    done.current = { ...done.current, [part]: true }
    if (!done.current.fades || !done.current.place) return
    under.current = null
    setMove((now) => (now?.id === id ? null : now))
    setLeaving(null)
    // Only the tip on show keeps its height: one that comes back is measured again
    setHeights((now) => {
      const at = shown.current
      return at != null && now[at] != null ? { [at]: now[at] } : {}
    })
  }
  const timing = (value: Animated.Value, toValue: number, duration: number, easing: (x: number) => number, delay = 0) =>
    Animated.timing(value, { toValue, duration, easing, delay, useNativeDriver: false })
  const spring = android ? ANDROID_GROUP : IOS_GROUP
  useLayoutEffect(() => {
    if (ready == null || move == null) return
    const swapAndroid = android && move.swap
    const fades = Animated.parallel([
      swapAndroid ? timing(outgoing, 0, ANDROID_GROUP.out, ANDROID_GROUP.curve) : timing(outgoing, 0, spring.duration, spring.ease),
      swapAndroid ? timing(incoming, 1, ANDROID_GROUP.in, ANDROID_GROUP.curve, ANDROID_GROUP.out) : timing(incoming, 1, spring.duration, spring.ease),
    ])
    let replaced = false
    fades.start(({ finished }) => {
      if (finished || !replaced) settle(ready, "fades")
    })
    return () => {
      replaced = true
      fades.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a move's fades run once, as its height first shows
  }, [ready])
  useLayoutEffect(() => {
    if (ready == null || end == null) return
    const animation = timing(place, end, spring.duration, spring.ease)
    let replaced = false
    animation.start(({ finished }) => {
      if (finished || !replaced) settle(ready, "place")
    })
    return () => {
      replaced = true
      animation.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the place runs to each height the new tip takes on
  }, [ready, end])

  const measureTip = (at: string) => (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout
    setHeights((now) => (now[at] === height ? now : { ...now, [at]: height }))
    // The new tip's height: the move starts toward it, or turns toward a height it takes on
    setMove((now) => (now != null && now.to === at && now.end !== height ? { ...now, end: height } : now))
  }

  const swap = move?.swap ?? false
  const comes = move != null && current != null && move.to === current.key
  const goes = move != null && leaving != null && leaving.key !== key ? leaving : null
  const plain = (tip: GroupTip | null) => tip != null && tip.element.props.arrowEdge == null
  // Android pulls a tip that comes in from above and one that goes out at the top, as the space it has
  const pull = (height: number) => (android && !swap ? [{ translateY: Animated.subtract(place, height) }] : undefined)
  const placeStyle: Animated.WithAnimatedValue<ViewStyle> | null = move == null ? null : { height: place, overflow: android ? "hidden" : "visible" }
  const currentStyle = !comes
    ? null
    : { opacity: incoming, transform: android && swap ? [{ scale: incoming.interpolate({ inputRange: [0, 1], outputRange: [ANDROID_GROUP.scale, 1] }) }] : pull(move.end ?? 0) }

  // The group's card under an arrowless tip: one card across a change between two, its height the place's; a card
  // that comes or goes alone fades (and on Android moves) with its tip
  const shared = comes && swap && plain(current) && plain(goes)
  const leavingCard: Animated.WithAnimatedValue<ViewStyle> | null =
    goes != null && plain(goes) && !shared ? { height: Math.max(0, goes.height - spacing), opacity: outgoing, transform: pull(goes.height) } : null
  const currentCard: Animated.WithAnimatedValue<ViewStyle> | null = !plain(current)
    ? null
    : move == null || shared
      ? { bottom: spacing }
      : comes
        ? { height: Math.max(0, (move.end ?? 0) - spacing), opacity: incoming, transform: pull(move.end ?? 0) }
        : null
  // Over the dim the card stands a level up, on the elevated surface, as a tour's popover tip does
  const lift = lifted ? theme.color("--tip-spotlight-background", theme.colors.surfaceElevated) : null
  const cardLook = [styles.groupCard, { borderRadius: m.radius, backgroundColor: lift ?? card.fill }, card.rim]
  const room = spacing > 0 ? { paddingBottom: spacing } : null

  const body = (
    <>
      {leavingCard ? <Animated.View pointerEvents="none" style={[cardLook, leavingCard]} /> : null}
      {currentCard ? <Animated.View pointerEvents="none" style={[cardLook, currentCard]} /> : null}
      <TipGroupContext.Provider value>
        <TipLiftContext.Provider value={lift}>
          {goes ? (
            <Animated.View
              key={goes.key}
              ref={bindLeaving}
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              aria-hidden
              style={[styles.groupLeaving, room, { opacity: outgoing, transform: pull(goes.height) }]}
            >
              {goes.element}
            </Animated.View>
          ) : null}
          {current ? (
            <Animated.View key={current.key} ref={bindCurrent} onLayout={measureTip(current.key)} style={[room, currentStyle]}>
              {current.element}
            </Animated.View>
          ) : null}
        </TipLiftContext.Provider>
      </TipGroupContext.Provider>
    </>
  )
  const dismiss = spot?.onPress ?? current?.element.props.onClose
  return (
    <>
      <Animated.View ref={host} onLayout={placed} testID={testID} style={[styles.group, placeStyle, style]}>
        {/* Lifted, the page keeps the tip's room: its height, or the place's over a move */}
        {lifted ? (move == null ? <View style={{ height: key != null ? (heights[key] ?? 0) : 0 }} /> : null) : body}
      </Animated.View>
      {spot ? (
        <Overlay open={lifted} onDismiss={() => dismiss?.()} dismissible={dismiss != null} scrim={spot.dim ?? scrim} motion="menu" testID={testID ? `${testID}-spotlight` : undefined}>
          {(_progress, open, focus) =>
            open && box != null ? (
              <View
                {...focus}
                role="dialog"
                aria-label={current ? textOf(current.element.props.title) || undefined : undefined}
                pointerEvents="box-none"
                // Measured from the screen's left: a phone that swaps sides in a right-to-left layout reads it from the right
                style={[styles.groupLifted, physical({ left: box.x, top: box.y, width: box.width }), focus.style]}
              >
                <Animated.View style={[styles.group, placeStyle, paddingOf(style)]}>{body}</Animated.View>
              </View>
            ) : null
          }
        </Overlay>
      ) : null}
    </>
  )
}

/** The tip's edge that faces the control: the arrow points back at it. */
const opposite: Record<FloatingSide, TipArrowEdge> = { bottom: "top", top: "bottom", left: "right", right: "left" }

const styles = StyleSheet.create({
  tip: { position: "relative", flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", alignSelf: "stretch", borderCurve: "continuous" },
  icon: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
  message: { flex: 1, minWidth: 0 },
  // A larger picture's row: the picture and the column of the text and the actions beside it
  lead: { flexBasis: "100%", flexGrow: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start" },
  column: { flex: 1, minWidth: 0 },
  actions: { flexBasis: "100%", flexGrow: 1, flexDirection: "column" },
  buttons: { gap: 10 },
  tipKitButtons: { flexDirection: "row", gap: 8 },
  tipKitAction: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 48 },
  // Its own height beside a taller action: a Button across its share stretches across the row's height otherwise
  tipKitActionSized: { flex: 1, flexBasis: 0, minWidth: 0, alignSelf: "center" },
  ownWidth: { alignSelf: "flex-start" },
  androidActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { minHeight: 46, paddingVertical: 12, borderTopWidth: 1, justifyContent: "center" },
  androidRow: { alignSelf: "flex-start", minHeight: 40, paddingHorizontal: 12, borderRadius: 20, justifyContent: "center" },
  rowHidden: { opacity: 0 },
  rowSpinner: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  arrow: { position: "absolute" },
  layer: { position: "absolute" },
  hint: { flexDirection: "row", alignItems: "flex-start" },
  hintIcon: { width: 20, height: 20, marginEnd: 8, marginTop: -1.8, alignItems: "center", justifyContent: "center" },
  // The words' own width as their basis, shrinking to the hint's: `flex: 1` would measure them as nothing
  hintColumn: { flexShrink: 1, minWidth: 0 },
  hintActions: { flexDirection: "row", flexWrap: "wrap", marginTop: 6, gap: 4 },
  hintClose: { width: HINT.close, height: HINT.type.lineHeight, alignItems: "center", justifyContent: "center" },
  group: { alignSelf: "stretch" },
  groupCard: { position: "absolute", top: 0, left: 0, right: 0, borderCurve: "continuous" },
  groupLeaving: { position: "absolute", top: 0, left: 0, right: 0 },
  groupLifted: { position: "absolute" },
})

Tip.Popover = TipPopover
Tip.Group = TipGroup
