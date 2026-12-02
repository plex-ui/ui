import { useEffect, useState } from "react"
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from "react-native"
import Svg, { Path } from "react-native-svg"
import { useTheme } from "../theme/ThemeProvider"

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** How a glint looks and moves. */
export type GlintOptions = {
  /** The light's color. */
  color?: string
  /** The line's thickness at the light's middle, in points. @default 1 */
  width?: number
  /** How much of the outline the light covers, from 0 to 1: full in its middle, fading and thinning at both ends. @default 0.5 */
  length?: number
  /** One turn round the outline, in ms. @default 8000 */
  duration?: number
  /** A soft light just inside the edge, under the line. @default false */
  glow?: boolean
}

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

/**
 * A light running round an outline, as an app marks a verified photo's label: a line, full in its middle and fading
 * and thinning toward both ends, that goes round at an even pace along the edge (slow round the ends of a capsule,
 * quick along its sides), and with `glow` a soft light just inside the edge under it. It fills the box it is in, `radius` its
 * corners. With reduced motion it stands still over the start of the outline's left end.
 */
export function Glint({ radius, color = "#ffffff", width: line = 1, length = 0.5, duration = 8000, glow = false }: GlintOptions & { radius: number; color?: string }) {
  const theme = useTheme()
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const [turn] = useState(() => new Animated.Value(0))
  const still = theme.reducedMotion
  const period = Math.max(500, duration)
  useEffect(() => {
    turn.setValue(0)
    if (still) return
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: period, easing: Easing.linear, useNativeDriver: false }))
    loop.start()
    return () => loop.stop()
  }, [still, period, turn])
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setBox((last) => (last && last.width === width && last.height === height ? last : { width, height }))
  }
  const lit = Math.max(0.05, Math.min(1, length))
  let shape = null
  if (box && box.width > line && box.height > line) {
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
