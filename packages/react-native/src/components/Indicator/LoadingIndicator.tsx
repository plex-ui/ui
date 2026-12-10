import { useEffect, useState } from "react"
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Circle } from "react-native-svg"
import { nativeDriver } from "../../internal/transition"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { textColor, type TextColor } from "../Text/Text"

export type LoadingIndicatorProps = {
  /**
   * Size of the indicator, in pixels, or the platform's own: `small` 20 on both (UIActivityIndicatorView's medium,
   * Telegram's small spinner), `large` 35 on iOS (UIActivityIndicatorView's large) and 40 on Android (Telegram's
   * RadialProgressView). @default "small" (iOS), "large" (Android)
   */
  size?: LoadingIndicatorSize
  /**
   * The spokes' width on iOS (by default the iOS 27 kit's proportion of the size: 2/14 up to 16, 4/30 to 27, 5/35
   * from 28), the arc's stroke on Android (by default Telegram's 3 at `small` and `large`, as its `setSize` changes
   * the box only; at a size in pixels 3 at 40, in proportion, at least 1.5).
   */
  strokeWidth?: number
  /** The color, a text color or any color string; the web takes the text color (`currentcolor`). @default "primary" (iOS), the accent (Android) */
  color?: TextColor | (string & {})
  /** The time of one turn in ms, as the web's `--indicator-rotate-duration`; Android's motion keeps its proportion (its 2s turn at 800). @default 800 */
  duration?: number
  /**
   * The name read out (as "Loading"): with one the spinner is a busy progress bar on every platform (`progressbar`, busy,
   * the name); without one it is decorative, as on the web, for a spinner whose control already says it is busy.
   */
  "aria-label"?: string
  accessibilityLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/** A size in pixels or the platform's own small and large spinner. */
export type LoadingIndicatorSize = number | "small" | "large"

/** The named sizes: iOS's UIActivityIndicatorView medium and large, Telegram's small spinner and RadialProgressView. */
const NAMED = { ios: { small: 20, large: 35 }, android: { small: 20, large: 40 } }

/** The opacities of the eight spokes, from the top clockwise: the leading spoke, then the faintest, brightening. */
const SPOKES = [1, 0.15, 0.27, 0.39, 0.51, 0.63, 0.75, 0.87]

/** The kit's spoke for a size: Small (14) up to 16, Regular (30) to 27, Large (35) from 28, as width and height. */
function spoke(size: number) {
  if (size <= 16) return { width: (2 / 14) * size, height: (4 / 14) * size }
  if (size >= 28) return { width: (5 / 35) * size, height: (13 / 35) * size }
  return { width: (4 / 30) * size, height: (10 / 30) * size }
}

/** CSS `steps(8, end)`: the spinner turns a spoke at a time. */
const eightSteps = (t: number) => Math.min(1, Math.floor(t * 8) / 8)

const defaultColor = (theme: Theme, color: LoadingIndicatorProps["color"]) =>
  color ? textColor(theme, color) : theme.isAndroid ? theme.material.primary : textColor(theme, "primary")

/**
 * A spinner for a loading state, as @plexui/ui's LoadingIndicator. iOS: the iOS 27 spinner (UIActivityIndicatorView)
 * of eight rounded spokes, as the touch stylesheet draws it: 20pt, the spokes brightening to the leading one, a turn in
 * 800ms in eight steps. Android: Telegram's RadialProgressView, 40 with a 3 round-capped arc in the accent, turning in 2s
 * while the arc grows from 4° to 270° and back in 500ms phases. With reduced motion it stands still.
 */
export function LoadingIndicator({ size: sizeProp, strokeWidth, color, duration = 800, "aria-label": ariaLabel, accessibilityLabel, testID, style }: LoadingIndicatorProps) {
  const theme = useTheme()
  const named = sizeProp == null || typeof sizeProp === "string"
  const size = typeof sizeProp === "number" ? sizeProp : NAMED[theme.isAndroid ? "android" : "ios"][sizeProp ?? (theme.isAndroid ? "large" : "small")]
  const ink = defaultColor(theme, color)
  const name = accessibilityLabel ?? ariaLabel
  return (
    <View
      accessible={name != null}
      accessibilityRole={name != null ? "progressbar" : undefined}
      accessibilityLabel={name}
      accessibilityState={name != null ? { busy: true } : undefined}
      // The web reads busy from aria-busy only, as Button's
      aria-busy={name != null || undefined}
      importantForAccessibility={name != null ? undefined : "no-hide-descendants"}
      accessibilityElementsHidden={name == null}
      testID={testID}
      style={[{ width: size, height: size }, style]}
    >
      {theme.isAndroid ? (
        <Arc size={size} stroke={strokeWidth ?? (named ? 3 : Math.max(1.5, (size * 3) / 40))} color={ink} cycle={(RADIAL.cycle * duration) / 800} still={theme.reducedMotion} />
      ) : (
        <Spokes size={size} strokeWidth={strokeWidth} color={ink} duration={duration} still={theme.reducedMotion} />
      )}
    </View>
  )
}

function Spokes({ size, strokeWidth, color, duration, still }: { size: number; strokeWidth?: number; color: string; duration: number; still: boolean }) {
  const [turn] = useState(() => new Animated.Value(0))
  useEffect(() => {
    turn.setValue(0)
    if (still || duration <= 0) return
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration, easing: eightSteps, useNativeDriver: nativeDriver, isInteraction: false }))
    loop.start()
    return () => loop.stop()
  }, [turn, duration, still])
  const { width: kitWidth, height } = spoke(size)
  const width = strokeWidth ?? kitWidth
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
      {SPOKES.map((opacity, index) => (
        <View key={index} style={[StyleSheet.absoluteFill, { opacity, transform: [{ rotate: `${index * 45}deg` }] }]}>
          <View style={{ position: "absolute", top: 0, left: (size - width) / 2, width, height, borderRadius: width / 2, backgroundColor: color }} />
        </View>
      ))}
    </Animated.View>
  )
}

/**
 * Telegram's RadialProgressView: the arc's start turns 360° in 2000ms; over 500ms it grows from 4° to 270° (accelerating),
 * then its start jumps on 270° and it shrinks back from its end to 4° over 500ms (decelerating). Four rounds of the two
 * phases (4000ms) bring the start round five whole turns, so the loop has no seam.
 */
export const RADIAL = { turn: 2000, phase: 500, min: 4, max: 270, cycle: 4000 }

/** Telegram's spinner at a share of its loop: where its arc starts (clockwise from 3 o'clock) and how long it is, in degrees. */
export function radialAt(share: number) {
  const t = share * RADIAL.cycle
  const round = Math.floor(t / (2 * RADIAL.phase))
  const within = t - round * 2 * RADIAL.phase
  // The steady turn, and 270° for every rise before this point
  const turned = (t * 360) / RADIAL.turn + round * RADIAL.max
  if (within < RADIAL.phase) {
    const progress = within / RADIAL.phase
    return { tail: turned, arc: RADIAL.min + (RADIAL.max - RADIAL.min) * progress * progress }
  }
  const progress = (within - RADIAL.phase) / RADIAL.phase
  const start = turned + RADIAL.max
  // RadialProgressView's sweep runs back from the start (negative), then forward its last 4°
  const sweep = RADIAL.min - RADIAL.max * (1 - progress) * (1 - progress)
  return sweep < 0 ? { tail: start + sweep, arc: -sweep } : { tail: start, arc: sweep }
}

/** The still frame: the end of the first rise, a 270° arc. */
const STILL = RADIAL.phase / RADIAL.cycle

/**
 * The arc is redrawn from a clock on each frame: an animated SVG prop does not reach the element on the web. The
 * stroke runs on a circle that fills the box (18.5 of 40 with a 3 stroke).
 */
function Arc({ size, stroke, color, cycle, still }: { size: number; stroke: number; color: string; cycle: number; still: boolean }) {
  const [time, setShare] = useState(STILL)
  const share = still || cycle <= 0 ? STILL : time
  useEffect(() => {
    if (still || cycle <= 0) return
    const time = new Animated.Value(0)
    const id = time.addListener(({ value }) => setShare(value))
    const loop = Animated.loop(Animated.timing(time, { toValue: 1, duration: cycle, easing: Easing.linear, useNativeDriver: false, isInteraction: false }))
    loop.start()
    return () => {
      loop.stop()
      time.removeListener(id)
    }
  }, [cycle, still])
  const { tail, arc } = radialAt(share)
  const radius = Math.max(0, (size - stroke) / 2)
  const length = 2 * Math.PI * radius
  return (
    // The circle's stroke starts at 3 o'clock and runs clockwise, as Android's arcs
    <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${tail}deg` }] }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          // One dash as long as the arc, the rest of the circle a gap
          strokeDasharray={[length, length]}
          strokeDashoffset={length * (1 - arc / 360)}
        />
      </Svg>
    </View>
  )
}
