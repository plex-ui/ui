import { useEffect, useId, useState } from "react"
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from "react-native"
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg"
import { useTheme } from "../theme/ThemeProvider"
import { curves } from "./motion"

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedRect = Animated.createAnimatedComponent(Rect)

/** How a glint moves: a short slanted light across the outline now and then, or a line going round it. */
export type GlintMotion = "sweep" | "orbit"

/** How a glint looks and moves. */
export type GlintOptions = {
  /**
   * `sweep`: a short slanted light crosses the badge from its start to its end, lighting the outline where it passes,
   * and again after a pause. `orbit`: a line runs round the outline without a stop. @default "sweep"
   */
  motion?: GlintMotion
  /** The light's color. */
  color?: string
  /** The line's thickness at the light's middle, in points. @default 1 */
  width?: number
  /**
   * How much the light covers, from 0 to 1, full in its middle and fading toward both ends: a sweep's width as a share
   * of the badge's width (0.3), an orbit's share of the outline (0.5).
   */
  length?: number
  /** One pass in ms: a sweep across the badge (1000) or an orbit's turn round the outline (8000). */
  duration?: number
  /** The rest between two sweeps, in ms. @default 2000 */
  pause?: number
  /** A soft light just inside the edge, under the line. @default false */
  glow?: boolean
}

/** A sweep's defaults, and its slant: the light leans forward, its top ahead of its foot, by this many degrees. */
const SWEEP = { length: 0.3, duration: 1000, pause: 2000, slant: 25 }
/** An orbit's defaults. */
const ORBIT = { length: 0.5, duration: 8000 }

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

/** A rounded rectangle's outline, twice round, clockwise from the start of its top edge, and the length of one turn. */
function outline(x: number, y: number, width: number, height: number, radius: number) {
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
  return { d: `M ${x + r} ${y} ${turn} ${turn}`, length, r }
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
 * fills the box it is in, `radius` its corners. With reduced motion it stands still near the outline's start.
 */
export function Glint({
  radius,
  motion = "sweep",
  color = "#ffffff",
  width: line = 1,
  length,
  duration,
  pause = SWEEP.pause,
  glow = false,
}: GlintOptions & { radius: number; color?: string }) {
  const theme = useTheme()
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const [turn] = useState(() => new Animated.Value(0))
  // The clip and the light's fade are the box's own: two glints on a screen never share them
  const id = `glint${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const still = theme.reducedMotion
  const sweep = motion !== "orbit"
  const period = sweep ? Math.max(200, duration ?? SWEEP.duration) : Math.max(500, duration ?? ORBIT.duration)
  const rest = sweep ? Math.max(0, pause) : 0
  // Drawn only while the box has a size: hidden (a screen pushed over it, `display: none`) it is 0 by 0 and its light
  // goes, and the value that drove it stops with it; shown again, the light starts again
  const drawn = box != null && box.width > line && box.height > line
  useEffect(() => {
    turn.setValue(0)
    if (still || !drawn) return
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
  if (box && drawn && sweep) {
    const { width, height } = box
    const lean = height * Math.tan((SWEEP.slant * Math.PI) / 180)
    const band = lit * width
    // The light's start along the top edge: out past the start (its foot leaning back is out too) to out past the
    // end (its foot as well). Still, it stands a fifth of the way in
    const x = still
      ? 0.2 * width - band / 2 + lean / 2
      : turn.interpolate({ inputRange: [0, 1], outputRange: [-band, width + lean] })
    // The light within a ring of the outline: from `outer` in to `inner` in from the edge
    const light = (key: string, outer: number, inner: number, opacity: number) => (
      <G key={key}>
        <Defs>
          <ClipPath id={`${id}-${key}`}>
            <Path d={`${rounded(width, height, radius, outer)} ${rounded(width, height, radius, inner)}`} clipRule="evenodd" />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id}-${key})`}>
          <G transform={`skewX(${-SWEEP.slant})`}>
            <AnimatedRect x={x as unknown as number} y={-1} width={band} height={height + 2} fill={`url(#${id}-fade)`} opacity={opacity} />
          </G>
        </G>
      </G>
    )
    shape = (
      <Svg width={width} height={height}>
        <Defs>
          {/* Full in the light's middle, fading toward both sides, quicker near it: a bright glint, not a wash */}
          <LinearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={0} />
            <Stop offset="0.25" stopColor={color} stopOpacity={0.3} />
            <Stop offset="0.5" stopColor={color} stopOpacity={1} />
            <Stop offset="0.75" stopColor={color} stopOpacity={0.3} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {glow ? light("glow", line, 3 * line, SWEEP_GLOW) : null}
        {light("edge", 0, line, 1)}
      </Svg>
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
          : turn.interpolate({
              inputRange: wrap > 0 && wrap < 1 ? [0, wrap, wrap + 1e-6, 1] : [0, 1],
              outputRange: wrap > 0 && wrap < 1 ? [at(begin), at(path.length), at(0), at(begin)] : [at(0), at(path.length)],
            })
        return (
          <AnimatedPath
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
      <Svg width={box.width} height={box.height}>
        {/* The glow: a wider, faint line just inside the edge, in layers as the line is, so it too fades smoothly */}
        {glow ? layers(line + 0.75, GLOW.map((part) => ({ ...part, width: part.width * line }))) : null}
        {layers(line / 2, core)}
      </Svg>
    )
  }
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill} onLayout={measure}>
      {shape}
    </View>
  )
}
