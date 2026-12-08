import { Animated, I18nManager, Platform, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from "react-native"
import Svg, { Path } from "react-native-svg"

const yes = () => true

/** A box on the screen, from its top left, as `measureInWindow` gives it. */
export type SpotlightBox = { x: number; y: number; width: number; height: number }

/**
 * A hole in a spotlight's dim: the box of the control it lights, its shape round it (`circle` round the box's middle,
 * `capsule` its ends round, `rect` its corners `radius`), the room it leaves round the control (a rect's corners grow
 * by it, concentric with the control's), and what a tap in it does (`onPress`; none: the dim's tap).
 */
export type SpotlightHole = { box: SpotlightBox; shape: "circle" | "capsule" | "rect"; radius: number; room: number; onPress?: () => void }

/** The hole's box on the screen and its corners. */
export function holeBounds({ box, shape, radius, room }: SpotlightHole) {
  if (shape === "circle") {
    const r = Math.max(box.width, box.height) / 2 + room
    return { left: box.x + box.width / 2 - r, top: box.y + box.height / 2 - r, width: 2 * r, height: 2 * r, radius: r }
  }
  const width = box.width + 2 * room
  const height = box.height + 2 * room
  const round = shape === "capsule" ? Math.min(width, height) / 2 : Math.min(radius + room, width / 2, height / 2)
  return { left: box.x - room, top: box.y - room, width, height, radius: Math.max(0, round) }
}

function holePath(hole: SpotlightHole) {
  return roundPath(holeBounds(hole))
}

function roundPath({ left: x, top: y, width: w, height: h, radius: r }: ReturnType<typeof holeBounds>) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
}

/**
 * A dim over the whole screen with holes round the controls it lights (a tour's tip: what it explains stays lit), the
 * holes cut out of it (even-odd, so they should not overlap), fading with `fade`. `ring`: the hole's room round its
 * control filled with that color (the tip's own surface), so the control stands on a ring of it whatever the page is. A hole with `onPress` takes a tap
 * there (a tap that reaches its control), as a touch target out of the focus order and of what a screen reader reads
 * (its control is the one to reach); elsewhere a tap falls to the overlay under it, which closes it.
 */
export function Spotlight({ holes, color, ring, fade, testID }: { holes: SpotlightHole[]; color: string; ring?: string; fade: Animated.Value | Animated.AnimatedInterpolation<number>; testID?: string }) {
  const { width, height } = useWindowDimensions()
  // The measures are from the screen's left; a phone in a right-to-left layout reads `left` as the start edge
  const swapped = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]} testID={testID}>
        <Svg width={width} height={height}>
          <Path d={`M0 0H${width}V${height}H0Z${holes.map(holePath).join("")}`} fill={color} fillRule="evenodd" />
          {ring
            ? holes.map((hole, index) =>
                hole.room > 0 ? <Path key={index} testID={testID ? `${testID}-ring-${index}` : undefined} d={`${holePath(hole)}${holePath({ ...hole, room: 0 })}`} fill={ring} fillRule="evenodd" /> : null,
              )
            : null}
        </Svg>
      </Animated.View>
      {holes.map((hole, index) => {
        if (!hole.onPress) return null
        const { left, top, width: w, height: h, radius } = holeBounds(hole)
        return (
          <View
            key={index}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            aria-hidden
            onStartShouldSetResponder={yes}
            // A press let go outside the hole is a press taken back, as a Pressable's (Codex on 0.181.0)
            onResponderRelease={(event: GestureResponderEvent) => {
              const { pageX, pageY } = event.nativeEvent
              if (pageX >= left && pageX <= left + w && pageY >= top && pageY <= top + h) hole.onPress?.()
            }}
            testID={testID ? `${testID}-hole-${index}` : undefined}
            style={[styles.hole, swapped ? { right: left } : { left }, { top, width: w, height: h, borderRadius: radius }]}
          />
        )
      })}
    </>
  )
}

const styles = StyleSheet.create({
  hole: { position: "absolute" },
})
