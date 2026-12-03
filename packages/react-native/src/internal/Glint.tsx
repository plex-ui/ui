import { useEffect, useId, useState, type ComponentType } from "react"
import { Animated, Easing, Platform, StyleSheet, View, processColor, type LayoutChangeEvent, type ViewStyle } from "react-native"
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg"
import { useTheme } from "../theme/ThemeProvider"
import { curves } from "./motion"

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedRect = Animated.createAnimatedComponent(Rect)

/**
 * A browser moves the light with CSS animations of the drawing's own elements, drawn as plain SVG (react-native-svg's
 * web shapes pass a style through react-native-web's): no frame of it goes through React or a script, and nothing of
 * it is drawn where the badge is hidden. A phone's Animated moves it. (SMIL's own animation was tried: a few hundred
 * dashes of a spectrum took a browser down to 10 frames a second.)
 */
const WEB = Platform.OS === "web"
// Keep the moving SVG's paint damage in its own layer. Otherwise its repeated small repaints can leave a stale
// strip in an unrelated backdrop-filter surface, such as a menu above a verified photo label.
const WEB_PAINT_LAYER = WEB ? ({ contain: "paint", transform: [{ translateZ: 0 }] } as unknown as ViewStyle) : null
type Part = ComponentType<Record<string, unknown>>
const PARTS = (
  WEB
    ? { Svg: "svg", G: "g", Defs: "defs", ClipPath: "clipPath", LinearGradient: "linearGradient", Stop: "stop", Path: "path", Rect: "rect", LitPath: "path", LitRect: "rect" }
    : { Svg, G, Defs, ClipPath, LinearGradient, Stop, Path, Rect, LitPath: AnimatedPath, LitRect: AnimatedRect }
) as unknown as Record<"Svg" | "G" | "Defs" | "ClipPath" | "LinearGradient" | "Stop" | "Path" | "Rect" | "LitPath" | "LitRect", Part>
/** UIKit's ease in and out (curves.easeInOut) as CSS's. */
const EASE_IN_OUT = "cubic-bezier(0.42, 0, 0.58, 1)"
const px = (value: number) => `${Number(value.toFixed(3))}px`

/** A color's channels, the alpha 0–1, in any form React Native reads (a name, hex, rgb(a), hsl(a)); undefined otherwise. */
function channelsOf(color: string): [number, number, number, number] | undefined {
  const value = processColor(color)
  if (typeof value !== "number") return undefined
  const argb = value >>> 0
  return [(argb >>> 16) & 255, (argb >>> 8) & 255, argb & 255, (argb >>> 24) / 255]
}

/**
 * The color `amount` of the way from `from` to `to`, as a gradient blends them: every channel straight between the
 * two, weighted by their alphas (so a clear end fades the other out rather than graying it). The nearer of the two
 * when either cannot be read.
 */
function blend(from: string, to: string, amount: number): string {
  const a = channelsOf(from)
  const b = channelsOf(to)
  if (!a || !b) return amount < 0.5 ? from : to
  const alpha = a[3] + (b[3] - a[3]) * amount
  const channel = (i: number) => (alpha === 0 ? 0 : Math.round((a[i] * a[3] + (b[i] * b[3] - a[i] * a[3]) * amount) / alpha))
  const rgb = `${channel(0)}, ${channel(1)}, ${channel(2)}`
  return alpha >= 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${Math.round(alpha * 1000) / 1000})`
}

/**
 * How a glint moves: a short slanted light across the outline now and then, a line going round it, or the whole
 * outline lit in colors that flow round it.
 */
export type GlintMotion = "sweep" | "orbit" | "spectrum"

/** How a glint looks and moves. */
export type GlintOptions = {
  /**
   * `sweep`: a short slanted light crosses the badge from its start to its end, lighting the outline where it passes,
   * and again after a pause. `orbit`: a line runs round the outline without a stop. `spectrum`: the whole outline is
   * lit, in `colors` blending one into the next, and they flow round it clockwise without a stop. @default "sweep"
   */
  motion?: GlintMotion
  /** The light's color (a sweep's and an orbit's). */
  color?: string
  /**
   * A spectrum's colors, clockwise round the outline, each blending into the next and the last into the first.
   * @default SPECTRUM_COLORS: peach, light blue, violet and green, as Spotify rings its Wrapped chip
   */
  colors?: readonly string[]
  /** The line's thickness at the light's middle, in points: 1, a spectrum's 1.5. */
  width?: number
  /**
   * How much the light covers, from 0 to 1, full in its middle and fading toward both ends: a sweep's width as a share
   * of the badge's width (0.3), an orbit's share of the outline (0.5).
   */
  length?: number
  /** One pass in ms: a sweep across the badge (1000), an orbit's turn round the outline (8000), a spectrum's (7500). */
  duration?: number
  /** The rest between two sweeps, in ms. @default 1000 */
  pause?: number
  /** A soft light just inside the edge, under the line: off, on for a spectrum. */
  glow?: boolean
}

/** A sweep's defaults, and its slant: the light leans forward, its top ahead of its foot, by this many degrees. */
// A second's rest between sweeps: over two seconds' rest the light went unseen
const SWEEP = { length: 0.3, duration: 1000, pause: 1000, slant: 25 }
/** An orbit's defaults. */
const ORBIT = { length: 0.5, duration: 8000 }
/**
 * A spectrum's colors and its turn, as measured on Spotify's Wrapped chip (a screen recording at 3x): peach, light
 * blue, violet and olive green round a 1pt line, once round in about 7.5 seconds, clockwise.
 */
export const SPECTRUM_COLORS = ["#ECB86E", "#8FBDEB", "#7869D2", "#5E7A3E", "#8FBDEB", "#7869D2", "#5E7A3E"] as const
// Its line 1.5 and its glow on: Spotify's 1pt ring on a 32pt chip is on a dark fill; on a label's own color (a green
// verified label) a 1pt line in these colors drowns. Its dashes every 2pt along the line (each a color a little
// further on), every 4 along the faint glow
const SPECTRUM = { duration: 7500, width: 1.5, step: 2, glowStep: 4, fewest: 24, most: 120, glow: 0.3 }

/**
 * The line as layers, each a share of the lit length, all centred on the light's middle: the shortest the widest, so
 * where every layer overlaps (the middle) the line is full and as thick as asked, and toward each end fewer layers
 * cover it, fainter and thinner. Each end fades over FADE of the lit length, evenly: the layer `i` from the outside
 * is 1 / (LAYERS - i) opaque, so `j` layers over each other are j / LAYERS, and the innermost is the line itself.
 */
const LAYERS = 8
const FADE = 0.18
/** The glow's layers inside the edge: each faint, together about a quarter at the light's middle. */
const GLOW = [0.9, 0.82, 0.74, 0.66, 0.58].map((share) => ({ share, opacity: 0.06, width: 2 }))
/** A sweep's glow: a band inside the line, twice its width, this opaque at the light's middle. */
const SWEEP_GLOW = 0.3

/**
 * A rounded rectangle's outline, `turns` times round (twice by default), clockwise from the start of its top edge, and
 * the length of one turn.
 */
function outline(x: number, y: number, width: number, height: number, radius: number, turns = 2) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  const right = x + width
  const bottom = y + height
  const arc = (toX: number, toY: number) => (r > 0 ? `A ${r} ${r} 0 0 1 ${toX} ${toY}` : `L ${toX} ${toY}`)
  const turn = [
    `H ${right - r}`,
    arc(right, y + r),
    `V ${bottom - r}`,
    arc(right - r, bottom),
    `H ${x + r}`,
    arc(x, bottom - r),
    `V ${y + r}`,
    arc(x + r, y),
  ].join(" ")
  const length = 2 * (width - 2 * r) + 2 * (height - 2 * r) + 2 * Math.PI * r
  // Twice round: a light that passes the start never crosses the path's own end, so it never breaks there
  return { d: `M ${x + r} ${y} ${Array.from({ length: turns }, () => turn).join(" ")}`, length, r }
}

/** A rounded rectangle `inset` in from a box's edges, once round and closed. */
function rounded(width: number, height: number, radius: number, inset: number) {
  const w = width - 2 * inset
  const h = height - 2 * inset
  if (w <= 0 || h <= 0) return ""
  const r = Math.max(0, Math.min(radius - inset, w / 2, h / 2))
  const left = inset
  const top = inset
  const right = inset + w
  const bottom = inset + h
  const arc = (toX: number, toY: number) => (r > 0 ? `A ${r} ${r} 0 0 1 ${toX} ${toY}` : "")
  return `M ${left + r} ${top} H ${right - r} ${arc(right, top + r)} V ${bottom - r} ${arc(right - r, bottom)} H ${left + r} ${arc(left, bottom - r)} V ${top + r} ${arc(left + r, top)} Z`
}

/**
 * A light on an outline, as an app marks a verified photo's label. `sweep`, the default: a short light leaning
 * forward crosses the box from its start to its end, easing in and out, and lights the outline where it passes (a
 * band the line's width at the edge, fading toward both sides of the light), then rests and comes again. `orbit`: a
 * line, full in its middle and fading and thinning toward both ends, goes round at an even pace along the edge (slow
 * round the ends of a capsule, quick along its sides). With `glow` a soft light just inside the edge under it. It
 * fills the box it is in, `radius` its corners. `spectrum`: the whole outline lit in colors that blend into each other
 * and flow round it clockwise. With reduced motion it stands still (a sweep and an orbit near the outline's start).
 */
export function Glint({
  radius,
  motion = "sweep",
  color = "#ffffff",
  width,
  length,
  duration,
  pause = SWEEP.pause,
  glow,
  colors = SPECTRUM_COLORS,
}: GlintOptions & { radius: number; color?: string }) {
  const theme = useTheme()
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const [turn] = useState(() => new Animated.Value(0))
  // The clip and the light's fade are the box's own: two glints on a screen never share them
  const id = `glint${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const still = theme.reducedMotion
  const spectrum = motion === "spectrum"
  const sweep = motion !== "orbit" && !spectrum
  const line = width ?? (spectrum ? SPECTRUM.width : 1)
  const glowing = glow ?? spectrum
  const period = sweep ? Math.max(200, duration ?? SWEEP.duration) : Math.max(500, duration ?? (spectrum ? SPECTRUM.duration : ORBIT.duration))
  const rest = sweep ? Math.max(0, pause) : 0
  // Drawn only while the box has a size: hidden (a screen pushed over it, `display: none`) it is 0 by 0 and its light
  // goes, and the value that drove it stops with it; shown again, the light starts again
  const drawn = box != null && box.width > line && box.height > line
  useEffect(() => {
    turn.setValue(0)
    if (still || !drawn || WEB) return
    const pass = Animated.timing(turn, { toValue: 1, duration: period, easing: sweep ? curves.easeInOut : Easing.linear, useNativeDriver: false })
    const loop = Animated.loop(rest > 0 ? Animated.sequence([pass, Animated.delay(rest)]) : pass)
    loop.start()
    return () => loop.stop()
  }, [still, period, rest, sweep, turn, drawn])
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setBox((last) => (last && last.width === width && last.height === height ? last : { width, height }))
  }
  const lit = Math.max(0.05, Math.min(1, length ?? (sweep ? SWEEP.length : ORBIT.length)))
  let shape = null
  // The drawing fills the box as it stands: a browser gives the box's size in whole pixels, so a badge 29.34 wide
  // measures 29, and a drawing 29 wide would stop short of its right edge. The drawing keeps the size it was
  // measured at and stretches to the box (a third of a point at most)
  const fit = box ? { width: "100%", height: "100%", viewBox: `0 0 ${box.width} ${box.height}`, preserveAspectRatio: "none", ...(WEB ? { style: { display: "block" } } : null) } : {}
  // The browser's keyframes for this glint, and each moving part's animation of them
  const frames: string[] = []
  const animate = (name: string, keyframes: string, total: number, delay = 0) => {
    frames.push(`@keyframes ${id}-${name} { ${keyframes} }`)
    return { style: { animation: `${id}-${name} ${Math.round(total)}ms linear ${Math.round(delay)}ms infinite` } }
  }
  const moves = WEB && !still
  if (box && drawn && spectrum) {
    // The outline in short dashes, each a color between two of `colors`, end to end; all move on together, one turn
    // round in `duration`. The path goes three times round, so a dash starting anywhere in the first turn travels a
    // whole turn and never reaches the path's end, and the loop starts again where it left off
    const palette = colors.length > 0 ? colors : SPECTRUM_COLORS
    const ring = (inset: number, thickness: number, step: number, key: string) => {
      const path = outline(inset, inset, box.width - 2 * inset, box.height - 2 * inset, radius - inset, 3)
      const count = Math.max(SPECTRUM.fewest, Math.min(SPECTRUM.most, Math.round(path.length / step)))
      const dash = path.length / count
      // The browser: every dash on one keyframes, a turn round, each started as far into it as the dash is along
      const turnRound = moves ? `from { stroke-dashoffset: 0px } to { stroke-dashoffset: ${px(-path.length)} }` : ""
      if (moves) frames.push(`@keyframes ${id}-${key} { ${turnRound} }`)
      return Array.from({ length: count }, (_, index) => {
        // Its color: as far between two of the colors as the dash is between their places round the outline
        const at = (index / count) * palette.length
        const from = palette[Math.floor(at) % palette.length]
        const to = palette[(Math.floor(at) + 1) % palette.length]
        const start = index * dash
        const offset = still || WEB ? -start : turn.interpolate({ inputRange: [0, 1], outputRange: [-start, -start - path.length] })
        return (
          <PARTS.LitPath
            {...(moves ? { style: { animation: `${id}-${key} ${period}ms linear ${-Math.round((start / path.length) * period)}ms infinite` } } : null)}
            key={`${key}-${index}`}
            d={path.d}
            fill="none"
            stroke={blend(from, to, at - Math.floor(at))}
            strokeWidth={thickness}
            // A hair longer than its share, so two dashes meet without a seam
            strokeDasharray={[dash + 0.5, 4 * path.length]}
            strokeDashoffset={offset as unknown as number}
          />
        )
      })
    }
    shape = (
      <PARTS.Svg {...fit}>
        {/* The glow: a wider ring just inside the line, in the same colors, faint as a whole (its dashes overlap a hair
            to meet without a seam; faint each, the overlaps would show) */}
        {glowing ? <PARTS.G opacity={SPECTRUM.glow}>{ring(line + 0.75, 2 * line, SPECTRUM.glowStep, "glow")}</PARTS.G> : null}
        {ring(line / 2, line, SPECTRUM.step, "line")}
        {moves ? <style>{frames.join("\n")}</style> : null}
      </PARTS.Svg>
    )
  } else if (box && drawn && sweep) {
    const { width, height } = box
    const lean = height * Math.tan((SWEEP.slant * Math.PI) / 180)
    const band = lit * width
    // The light's start along the top edge: out past the start (its foot leaning back is out too) to out past the
    // end (its foot as well). Still, it stands a fifth of the way in
    const x = still
      ? 0.2 * width - band / 2 + lean / 2
      : WEB
        ? -band
        : turn.interpolate({ inputRange: [0, 1], outputRange: [-band, width + lean] })
    // The browser's pass and its pause, as Animated's loop of the two: the light moved along, not its x
    const across = width + lean + band
    const shift = moves
      ? animate(
          "sweep",
          rest > 0
            ? `0% { transform: translateX(0px); animation-timing-function: ${EASE_IN_OUT} } ${Number(((100 * period) / (period + rest)).toFixed(4))}% { transform: translateX(${px(across)}) } 100% { transform: translateX(${px(across)}) }`
            : `0% { transform: translateX(0px); animation-timing-function: ${EASE_IN_OUT} } 100% { transform: translateX(${px(across)}) }`,
          period + rest,
        )
      : null
    // The light within a ring of the outline: from `outer` in to `inner` in from the edge
    const light = (key: string, outer: number, inner: number, opacity: number) => (
      <PARTS.G key={key}>
        <PARTS.Defs>
          <PARTS.ClipPath id={`${id}-${key}`}>
            <PARTS.Path d={`${rounded(width, height, radius, outer)} ${rounded(width, height, radius, inner)}`} clipRule="evenodd" />
          </PARTS.ClipPath>
        </PARTS.Defs>
        <PARTS.G clipPath={`url(#${id}-${key})`}>
          <PARTS.G transform={`skewX(${-SWEEP.slant})`}>
            <PARTS.LitRect {...shift} x={x as unknown as number} y={-1} width={band} height={height + 2} fill={`url(#${id}-fade)`} opacity={opacity} />
          </PARTS.G>
        </PARTS.G>
      </PARTS.G>
    )
    shape = (
      <PARTS.Svg {...fit}>
        <PARTS.Defs>
          {/* Full in the light's middle, fading toward both sides, quicker near it: a bright glint, not a wash */}
          <PARTS.LinearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
            <PARTS.Stop offset="0" stopColor={color} stopOpacity={0} />
            <PARTS.Stop offset="0.25" stopColor={color} stopOpacity={0.3} />
            <PARTS.Stop offset="0.5" stopColor={color} stopOpacity={1} />
            <PARTS.Stop offset="0.75" stopColor={color} stopOpacity={0.3} />
            <PARTS.Stop offset="1" stopColor={color} stopOpacity={0} />
          </PARTS.LinearGradient>
        </PARTS.Defs>
        {glowing ? light("glow", line, 3 * line, SWEEP_GLOW) : null}
        {light("edge", 0, line, 1)}
        {moves ? <style>{frames.join("\n")}</style> : null}
      </PARTS.Svg>
    )
  } else if (box && drawn) {
    // A path a little inside the edge (`inset`) and the light's layers on it: each a share of the lit length, at an
    // opacity and a width
    const layers = (inset: number, parts: { share: number; opacity: number; width: number }[]) => {
      const path = outline(inset, inset, box.width - 2 * inset, box.height - 2 * inset, radius - inset)
      const longest = Math.max(...parts.map((part) => part.share)) * lit * path.length
      // Where the light's middle starts: on the outline's left end, as the light shows when it stands still
      const start = path.length - (Math.PI * path.r) / 2 - longest / 2
      const begin = ((start % path.length) + path.length) % path.length
      // The middle runs a whole turn from there; past the second turn's end it is the same point one turn back
      const wrap = 1 - begin / path.length
      return parts.map((part, index) => {
        const dash = part.share * lit * path.length
        // Its middle `middle` along the path: the dash from middle - dash / 2, as an offset (negative: further along)
        const at = (middle: number) => dash / 2 - longest / 2 - middle
        const offset = still
          ? at(begin)
          : WEB
            ? at(begin)
            : turn.interpolate({
                inputRange: wrap > 0 && wrap < 1 ? [0, wrap, wrap + 1e-6, 1] : [0, 1],
                outputRange: wrap > 0 && wrap < 1 ? [at(begin), at(path.length), at(0), at(begin)] : [at(0), at(path.length)],
              })
        // The browser: the middle a whole turn from the outline's start, started as far into it as `begin` is
        const run = moves
          ? animate(`${Math.round(inset * 100)}-${index}`, `from { stroke-dashoffset: ${px(at(0))} } to { stroke-dashoffset: ${px(at(path.length))} }`, period, -(begin / path.length) * period)
          : null
        return (
          <PARTS.LitPath
            {...run}
            key={`${inset}-${index}`}
            d={path.d}
            fill="none"
            stroke={color}
            strokeOpacity={part.opacity}
            strokeWidth={part.width}
            strokeLinecap="round"
            strokeDasharray={[dash, 3 * path.length]}
            strokeDashoffset={offset as unknown as number}
          />
        )
      })
    }
    const core = Array.from({ length: LAYERS }, (_, index) => ({
      share: 1 - (2 * FADE * index) / (LAYERS - 1),
      opacity: 1 / (LAYERS - index),
      width: line * (0.5 + (0.5 * (index + 1)) / LAYERS),
    }))
    shape = (
      <PARTS.Svg {...fit}>
        {/* The glow: a wider, faint line just inside the edge, in layers as the line is, so it too fades smoothly */}
        {glowing ? layers(line + 0.75, GLOW.map((part) => ({ ...part, width: part.width * line }))) : null}
        {layers(line / 2, core)}
        {moves ? <style>{frames.join("\n")}</style> : null}
      </PARTS.Svg>
    )
  }
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, WEB_PAINT_LAYER]} onLayout={measure}>
      {shape}
    </View>
  )
}
