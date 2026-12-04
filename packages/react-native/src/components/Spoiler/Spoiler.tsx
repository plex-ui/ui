import { useEffect, useMemo, useState, type ComponentRef, type ReactNode } from "react"
import { Animated, Easing, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Path } from "react-native-svg"
import { useRTL } from "../../internal/direction"
import { useMarkHoles, type MarkHole } from "../../internal/mediaMarks"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import type { TextVariant } from "../../theme/typography"
import { textColor, textStyle } from "../Text/Text"

/** A hidden line's width: points, or a share of the spoiler's width (`"60%"`). */
export type SpoilerLine = number | `${number}%`

export type SpoilerProps = {
  /** The hidden lines, each by its width: points, or a share of the spoiler's width. @default ["100%"] */
  lines?: SpoilerLine[]
  /** The text the lines stand for: its line height sets each line's room and its size the ink's band. @default "body" */
  variant?: TextVariant
  /** The ink's color: Text's `primary` or `secondary`, as the text it hides is drawn. @default "primary" */
  tone?: "primary" | "secondary"
  /**
   * Dust over a whole box instead of lines: hidden media, as the messenger covers a hidden or timed picture, light dots
   * over the dark picture under them. The spoiler fills the box its `style` gives it (`StyleSheet.absoluteFill` over
   * the picture); `lines` and `variant` are not read.
   */
  cover?: boolean
  /** The dots' color. @default white with `cover`, else the text's color for `tone` */
  color?: string
  /** Called on a press: the app shows the text. Without it the ink takes no press. */
  onPress?: () => void
  /** What a screen reader says for it. @default "Hidden text", "Hidden media" with `cover` */
  "aria-label"?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The ink, as a message's invisible ink draws hidden words: dust of round dots 1 to 1.5pt across, about one in every
 * eight square points of the words' band, each drifting a little and coming and going on its own. The dots stand in
 * LAYERS groups spread through the band, each group fading in and out over CYCLE and drifting up to DRIFT points
 * and back over three cycles, the groups a share of the cycle apart: at any moment about half the dots show, and no
 * two near dots keep time. With reduced motion every dot stands, at `still`.
 */
const INK = { density: 0.13, sizes: [1, 1.5], LAYERS: 8, CYCLE: 2200, DRIFT: 1.4, WANDER: 3, band: 0.78, still: 0.7, cover: { density: 0.06, sizes: [1, 2] } }

/** The same dots for the same lines on every render: a small seeded random. */
function seeded(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

/**
 * Whether a dot of radius `r` at `x`, `y` could drift under a mark: within its capsule (a circle where it is square),
 * grown by the dot's radius and its drift.
 */
function underMark(x: number, y: number, r: number, holes: MarkHole[]) {
  const reach = r + INK.DRIFT
  return holes.some((hole) => {
    const round = Math.min(hole.round ?? Infinity, hole.width / 2, hole.height / 2)
    const nearX = Math.max(hole.x + round, Math.min(x, hole.x + hole.width - round))
    const nearY = Math.max(hole.y + round, Math.min(y, hole.y + hole.height - round))
    return Math.hypot(x - nearX, y - nearY) < round + reach
  })
}

/**
 * Each group's dots as one shape (small circles), a band the words' size high in the middle of each line; over a box
 * (`cover`), one line as tall as the box, the dots fewer and a little larger, as over a picture, none where a mark of
 * the message's stands over it (its time's capsule, a MediaBadge, a MediaButton): there they drift under the mark.
 */
function dust(shape: string) {
  const [measures, height, size, mode, marks] = shape.split("|")
  const cover = mode === "cover"
  const holes: MarkHole[] = marks
    ? marks.split(";").map((hole) => {
        const [x, y, width, tall, round] = hole.split(",").map(Number)
        return { x, y, width, height: tall, round: Number.isNaN(round) ? undefined : round }
      })
    : []
  const widths = measures ? measures.split(",").map(Number) : []
  const lineHeight = Number(height)
  const fontSize = Number(size)
  const paths = Array.from({ length: INK.LAYERS }, () => [] as string[])
  const band = cover ? lineHeight : Math.min(lineHeight, fontSize * INK.band + 4)
  const density = cover ? INK.cover.density : INK.density
  const sizes = cover ? INK.cover.sizes : INK.sizes
  widths.forEach((lineWidth, index) => {
    if (!(lineWidth > 0)) return
    const random = seeded(index * 7919 + Math.round(lineWidth) * 31 + 17)
    const top = index * lineHeight + (lineHeight - band) / 2
    const count = Math.round(lineWidth * band * density)
    for (let dot = 0; dot < count; dot++) {
      const r = (sizes[0] + random() * (sizes[1] - sizes[0])) / 2
      const x = r + random() * Math.max(0, lineWidth - 2 * r)
      const y = top + r + random() * Math.max(0, band - 2 * r)
      const layer = Math.floor(random() * INK.LAYERS)
      // The same dots with marks over them as without, those under a mark left out
      if (holes.length > 0 && underMark(x, y, r, holes)) continue
      paths[layer].push(`M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`)
    }
  })
  return paths.map((parts) => parts.join(""))
}

/**
 * Hidden text as invisible ink: in place of each line a band of dust that drifts and twinkles, so a reader sees that
 * words are there without reading them, as a message's hidden words show until they are revealed. Give each line's
 * width (the words' measure, or a share of the width); the variant sets their line height. With `cover` the dust
 * covers a whole box instead, hidden media as the messenger's: light dots over the dark picture, fewer and a little
 * larger. With reduced motion the dust stands still. On iOS and Android alike, as no platform has such a control.
 */
export function Spoiler({ lines = ["100%"], variant = "body", tone = "primary", cover = false, color, onPress, "aria-label": labelProp, testID, style }: SpoilerProps) {
  const theme = useTheme()
  const { fontSize = 17, lineHeight = 22 } = textStyle(theme, { variant })
  // The text's own color for its tone, as Text draws it: the secondary label is the phone's on iOS
  // Over a picture the dots are light: white unless told
  const ink = color ?? (cover ? "#ffffff" : textColor(theme, tone))
  const label = labelProp ?? (cover ? "Hidden media" : "Hidden text")
  const [width, setWidth] = useState(0)
  // Over a box, its height as laid out
  const [boxHeight, setBoxHeight] = useState(0)
  // Right to left the lines start at the right, as the words they hide
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const still = theme.reducedMotion
  // Two clocks for every group, on a phone: the twinkle's cycle and the wander's, each running 0 to 1 over and over
  const [twinkle] = useState(() => new Animated.Value(0))
  const [wander] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still || WEB) return
    const run = (clock: Animated.Value, duration: number) =>
      Animated.loop(Animated.timing(clock, { toValue: 1, duration, easing: Easing.linear, isInteraction: false, useNativeDriver: true }))
    const loops = [run(twinkle, INK.CYCLE), run(wander, INK.CYCLE * INK.WANDER)]
    loops.forEach((loop) => loop.start())
    return () => loops.forEach((loop) => loop.stop())
  }, [still, twinkle, wander])
  // The lines in points: a share of the width once it is known
  const widths = cover ? [width] : lines.map((line) => (typeof line === "number" ? line : (parseFloat(line) / 100) * width))
  const fixed = !cover && lines.every((line) => typeof line === "number")
  const round = (n: number) => Math.round(n * 10) / 10
  // Over a message's picture its marks stand over the dust: right to left the dots are drawn mirrored, so are the marks
  const holes = useMarkHoles(ref, cover, width, boxHeight)
  const marks = holes
    .map((hole) => [rtl ? width - hole.x - hole.width : hole.x, hole.y, hole.width, hole.height, ...(hole.round != null ? [hole.round] : [])].map(round).join(","))
    .join(";")
  // The lines, their line height and size, as one key: the same dust for the same lines on every render; over a box, the
  // box as one line its height tall, and the marks over it
  const shape = cover ? `${round(width)}|${round(boxHeight)}|0|cover|${marks}` : `${widths.map(round).join(",")}|${lineHeight}|${fontSize}`
  const groups = useMemo(() => dust(shape), [shape])
  const height = cover ? boxHeight : lines.length * lineHeight
  const drawn = Math.max(1, ...widths)
  const box = fixed ? drawn : width
  return (
    <View ref={ref} style={[cover ? null : { alignSelf: fixed ? "flex-start" : "stretch" }, style]}>
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessible
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={label}
      accessibilityHint={onPress ? "Shows the text" : undefined}
      testID={testID}
      onLayout={(event: LayoutChangeEvent) => {
        const next = event.nativeEvent.layout.width
        setWidth((last) => (Math.abs(last - next) < 0.5 ? last : next))
        // The height too, though only a cover reads it: one that turns into a cover at the same size gets no new layout
        const tall = event.nativeEvent.layout.height
        setBoxHeight((last) => (Math.abs(last - tall) < 0.5 ? last : tall))
      }}
      style={cover ? styles.cover : { height, width: fixed ? drawn : undefined }}
    >
      {/* The dust is a drawing: the spoiler's name says what it hides */}
      {box > 0 && height > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill} {...UNSEEN}>
          {groups.map((d, index) => (
            <Group key={index} index={index} still={still} twinkle={twinkle} wander={wander}>
              <Svg width={box} height={height} style={[styles.dust, rtl ? styles.mirrored : null]} pointerEvents="none">
                <Path d={d} fill={ink} />
              </Svg>
            </Group>
          ))}
        </View>
      ) : null}
    </Pressable>
    </View>
  )
}

/** A group's drift, from its index: its own way and reach, and where in its wander it starts. */
function way(index: number) {
  const random = seeded(index * 104729 + 7)
  const angle = random() * 2 * Math.PI
  const reach = INK.DRIFT * (0.5 + random() * 0.5)
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, phase: random() }
}

/** A loop's wave as an interpolation: 0 where the group's phase starts it, full half a loop on, back at 0. */
function wave(phase: number, scale = 1) {
  const inputRange = Array.from({ length: 17 }, (_, step) => step / 16)
  return { inputRange, outputRange: inputRange.map((t) => scale * (0.5 - 0.5 * Math.cos(2 * Math.PI * (t + phase)))) }
}

const UNSEEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
  ...(Platform.OS === "web" ? { "aria-hidden": true } : null),
} as const

const WAYS = Array.from({ length: INK.LAYERS }, (_, index) => way(index))

/**
 * In a browser the groups move by CSS: each its keyframes, a share of the cycle in (a negative delay), so the page
 * draws them with no script a frame, as a compositor animation.
 */
const WEB = Platform.OS === "web"
  ? WAYS.map((drift, index) =>
      StyleSheet.create({
        twinkle: {
          animationKeyframes: [{ "0%": { opacity: 0 }, "50%": { opacity: 1 }, "100%": { opacity: 0 } }],
          animationDuration: `${INK.CYCLE}ms`,
          animationDelay: `${-Math.round((index / INK.LAYERS) * INK.CYCLE)}ms`,
          animationTimingFunction: "ease-in-out",
          animationIterationCount: "infinite",
        } as unknown as ViewStyle,
        wander: {
          animationKeyframes: [
            {
              "0%": { transform: "translate(0px, 0px)" },
              "50%": { transform: `translate(${drift.x.toFixed(2)}px, ${drift.y.toFixed(2)}px)` },
              "100%": { transform: "translate(0px, 0px)" },
            },
          ],
          animationDuration: `${INK.CYCLE * INK.WANDER}ms`,
          animationDelay: `${-Math.round(drift.phase * INK.CYCLE * INK.WANDER)}ms`,
          animationTimingFunction: "ease-in-out",
          animationIterationCount: "infinite",
        } as unknown as ViewStyle,
      }),
    )
  : null

/**
 * One group of dots, fading in and out and drifting, a share of the cycle after the group before it. On a phone two
 * clocks the spoiler shares drive every group through the native driver; in a browser, CSS.
 */
function Group({ index, still, twinkle, wander, children }: { index: number; still: boolean; twinkle: Animated.Value; wander: Animated.Value; children: ReactNode }) {
  const drift = WAYS[index]
  if (still) return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: INK.still }]}>{children}</View>
  if (WEB) {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, WEB[index].wander]}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, WEB[index].twinkle]}>
          {children}
        </View>
      </View>
    )
  }
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: twinkle.interpolate(wave(index / INK.LAYERS)),
          transform: [
            { translateX: wander.interpolate(wave(drift.phase, drift.x)) },
            { translateY: wander.interpolate(wave(drift.phase, drift.y)) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  dust: { position: "absolute", top: 0, left: 0 },
  cover: { flexGrow: 1, alignSelf: "stretch" },
  mirrored: { transform: [{ scaleX: -1 }] },
})
