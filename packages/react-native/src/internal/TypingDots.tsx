import { Animated, StyleSheet, View } from "react-native"
import { useLoopClock } from "./transition"

/**
 * The messenger's typing dots, before who types in a conversation's bar: three in a box of 24 by 16, their centers 6,
 * 11.5 and 17 in and 9 down, each growing from 3 to 4.5 over 0.4 of the cycle, shrinking back over 0.4 and resting the
 * last 0.2, its opacity from 0.75 to full as it grows (full from 4), one cycle in 0.7s; the first dot 0.4 of a cycle
 * ahead, the second 0.2. With reduced motion they stand still at their least.
 */
export const TYPING_DOTS = { width: 24, height: 16, centers: [6, 11.5, 17], top: 9, min: 3, max: 4.5, period: 700, offsets: [0.4, 0.2, 0] } as const

/** A dot's diameter at a point of its cycle (0 to 1). */
function diameter(at: number): number {
  const { min, max } = TYPING_DOTS
  const v = at - Math.floor(at)
  if (v < 0.4) return min + ((max - min) * v) / 0.4
  if (v < 0.8) return max - ((max - min) * (v - 0.4)) / 0.4
  return min
}

// Every turn of the dots' curves (0.2 apart, their opacity's full at 4: a third of the way) falls on a thirtieth
const STEPS = Array.from({ length: 31 }, (_, index) => index / 30)

export function TypingDots({ color, still }: { color: string; still: boolean }) {
  const d = TYPING_DOTS
  const clock = useLoopClock(d.period, !still, true)
  return (
    <View style={[styles.box, { width: d.width, height: d.height }]}>
      {d.centers.map((center, index) => {
        const offset = d.offsets[index]!
        const sizes = STEPS.map((step) => diameter(step + offset))
        const inputRange = STEPS.map((step) => step * d.period)
        const scale = clock.interpolate({ inputRange, outputRange: sizes.map((size) => size / d.max) })
        const opacity = clock.interpolate({ inputRange, outputRange: sizes.map((size) => Math.min(1, 0.75 + 0.25 * (size - d.min))) })
        return (
          <Animated.View
            key={center}
            style={[
              styles.dot,
              { width: d.max, height: d.max, borderRadius: d.max / 2, left: center - d.max / 2, top: d.top - d.max / 2, backgroundColor: color },
              still ? { opacity: 0.75, transform: [{ scale: d.min / d.max }] } : { opacity, transform: [{ scale }] },
            ]}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { position: "relative" },
  dot: { position: "absolute" },
})
