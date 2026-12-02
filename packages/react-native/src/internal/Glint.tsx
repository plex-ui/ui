import { useEffect, useState } from "react"
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from "react-native"
import Svg, { Rect } from "react-native-svg"
import { useTheme } from "../theme/ThemeProvider"

const AnimatedRect = Animated.createAnimatedComponent(Rect)

/** One turn round the outline, in ms: slow enough to read as light passing over an edge, not as a spinner. */
const TURN = 3200

/**
 * The light's head and its tail behind it, as parts of the outline's length: the head brightest, each longer part
 * fainter, so the light fades along the edge it has passed; a wider faint line round the head is its glow.
 */
const PARTS: readonly { length: number; opacity: number; width: number }[] = [
  { length: 0.5, opacity: 0.08, width: 1 },
  { length: 0.34, opacity: 0.2, width: 1 },
  { length: 0.2, opacity: 0.5, width: 1 },
  { length: 0.09, opacity: 1, width: 1 },
  { length: 0.09, opacity: 0.25, width: 3 },
]

/** Where the light stands when motion is reduced: its head on the end of a capsule, a third of the way round. */
const STILL = 0.36

/**
 * A light running round an outline, as an app marks a verified photo's label: a white line that comes bright at its
 * head and fades along its tail, going round once in about three seconds, over the outline of the box it fills
 * (`radius` its corners, a capsule's half its height at most). With reduced motion it stands still.
 */
export function Glint({ radius, color = "#ffffff", line = 1 }: { radius: number; color?: string; line?: number }) {
  const theme = useTheme()
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const [turn] = useState(() => new Animated.Value(STILL))
  const still = theme.reducedMotion
  useEffect(() => {
    if (still) {
      turn.setValue(STILL)
      return
    }
    turn.setValue(0)
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: TURN, easing: Easing.linear, useNativeDriver: false }))
    loop.start()
    return () => loop.stop()
  }, [still, turn])
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setBox((last) => (last && last.width === width && last.height === height ? last : { width, height }))
  }
  let shape = null
  if (box && box.width > line && box.height > line) {
    // The line inside the box's edge, its corners as the box's
    const width = box.width - line
    const height = box.height - line
    const corner = Math.min(radius, width / 2, height / 2)
    const around = 2 * (width - 2 * corner) + 2 * (height - 2 * corner) + 2 * Math.PI * corner
    shape = (
      <Svg width={box.width} height={box.height}>
        {PARTS.map((part, index) => {
          const length = part.length * around
          // The part ends at the head, which goes round with `turn`: its start, `turn` of the way less its length
          const offset = turn.interpolate({ inputRange: [0, 1], outputRange: [length, length - around] })
          return (
            <AnimatedRect
              key={index}
              x={line / 2}
              y={line / 2}
              width={width}
              height={height}
              rx={corner}
              ry={corner}
              fill="none"
              stroke={color}
              strokeOpacity={part.opacity}
              strokeWidth={part.width * line}
              strokeLinecap="round"
              strokeDasharray={[length, around - length]}
              strokeDashoffset={offset as unknown as number}
            />
          )
        })}
      </Svg>
    )
  }
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill} onLayout={measure}>
      {shape}
    </View>
  )
}
