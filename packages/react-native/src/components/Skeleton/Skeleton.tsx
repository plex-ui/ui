import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react"
import { Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native"
import { barSurface, withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"

export type SkeletonProps = {
  width?: DimensionValue
  height?: DimensionValue
  /** A circle (an avatar's place). */
  circle?: boolean
  /**
   * `false` stands still: a redacted placeholder, as iOS draws hidden text (`.redacted(reason: .placeholder)`), for
   * content that is kept back rather than loading, which a pulse or a shimmer would read as. @default true
   */
  animated?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The place of content still loading: a block of `--skeleton-background` with `--skeleton-radius` that pulses
 * between full and half opacity every 1.5s, and stands still with reduced motion, as @plexui/ui's Skeleton. Android
 * draws a shimmer: 4dp corners, the list selector's 6% (5% at night), and one light band that
 * moves down the screen across every block at once. Hidden from screen readers; say what loads on the container
 * (`accessibilityState={{ busy: true }}`).
 */
function SkeletonRoot(props: SkeletonProps) {
  const theme = useTheme()
  return theme.isAndroid ? <AndroidSkeleton {...props} /> : <IOSSkeleton {...props} />
}

export type SkeletonTextProps = {
  /** The words it stands for: they set its width, line by line, and are not shown. */
  children: ReactNode
  testID?: string
}

/**
 * A redacted run of words in a line of text, as iOS draws hidden text: inside a Text, a still band of the skeleton's
 * color behind each line the words take, as wide as they are, the words themselves unseen. It does not pulse: a run of
 * hidden words is kept back, not loading. Give it stand-in words of the length (`$0,000.00`), never the hidden ones: a
 * phone reads a paragraph as one string, nested runs and all, so the paragraph takes an `accessibilityLabel` that says
 * what is hidden; a browser leaves the run unread.
 */
function SkeletonText({ children, testID }: SkeletonTextProps) {
  const theme = useTheme()
  const fill = theme.isAndroid ? withAlpha(theme.material.onSurface, theme.scheme === "dark" ? 0.05 : 0.06) : theme.color("--skeleton-background")
  // A nested Text paints its background behind each line its words take; the words, clear, are not seen
  return (
    <Text testID={testID} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.words, { backgroundColor: fill, color: "transparent" }]}>
      {children}
    </Text>
  )
}

/** The place of content still loading, or kept back (`animated={false}`); `Skeleton.Text` takes the width of words in a line. */
export const Skeleton = Object.assign(SkeletonRoot, { Text: SkeletonText })

function IOSSkeleton({ width = "100%", height = 16, circle = false, animated = true, testID, style }: SkeletonProps) {
  const theme = useTheme()
  const [pulse] = useState(() => new Animated.Value(1))
  useEffect(() => {
    if (theme.reducedMotion || !animated) {
      pulse.setValue(1)
      return
    }
    const half = (toValue: number) => Animated.timing(pulse, { toValue, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== "web" })
    const loop = Animated.loop(Animated.sequence([half(0.5), half(1)]))
    loop.start()
    return () => loop.stop()
  }, [pulse, theme.reducedMotion, animated])
  const size = typeof height === "number" ? height : 16
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      style={[
        {
          width: circle && width === "100%" ? height : width,
          height,
          borderRadius: circle ? size / 2 : theme.length("--skeleton-radius", 8),
          backgroundColor: theme.color("--skeleton-background"),
          opacity: pulse,
        },
        style,
      ]}
    />
  )
}

/**
 * Android's shimmer over a list: one gradient down the whole view, not one per block. The band is
 * 600dp tall, full strength in its middle fifth, and moves down at the view's height per 400ms, from 1200 above the
 * top to twice the height, then starts again (about 1.4s on a phone).
 */
const BAND = 600

/**
 * The one clock of every Android Skeleton: 0 to 1 over one pass of the band. Each block places the band by its own top
 * in the window, so the blocks on a screen light as parts of one gradient, as Android's do, though each is its own
 * view. It runs while a block shows it.
 */
const shimmer: { sweep?: Animated.Value; loop?: Animated.CompositeAnimation; duration: number; users: number } = { duration: 0, users: 0 }

function useShimmer(active: boolean, duration: number): Animated.Value {
  const [sweep] = useState(() => (shimmer.sweep ??= new Animated.Value(0)))
  useEffect(() => {
    if (!active) return
    shimmer.users += 1
    if (!shimmer.loop || shimmer.duration !== duration) {
      shimmer.loop?.stop()
      sweep.setValue(0)
      shimmer.duration = duration
      shimmer.loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration, easing: Easing.linear, isInteraction: false, useNativeDriver: Platform.OS !== "web" }))
      shimmer.loop.start()
    }
    return () => {
      shimmer.users -= 1
      if (shimmer.users > 0) return
      shimmer.loop?.stop()
      shimmer.loop = undefined
    }
  }, [active, duration, sweep])
  return sweep
}

function AndroidSkeleton({ width = "100%", height = 16, circle = false, animated = true, testID, style }: SkeletonProps) {
  const theme = useTheme()
  const m = theme.material
  const screen = useWindowDimensions().height
  const ref = useRef<ComponentRef<typeof View>>(null)
  // The block's top in the window, where the shared band is placed from
  const [top, setTop] = useState<number | null>(null)
  const moving = animated && !theme.reducedMotion && top != null && screen > 0
  const sweep = useShimmer(moving, Math.round((400 * (2 * screen + 2 * BAND)) / Math.max(1, screen)))
  const size = typeof height === "number" ? height : 16
  // The block is the list selector (6% ink, 5% white at night); the band's middle the popup's color (white, a lighter
  // gray at night), its edges clear
  const light = barSurface(m, theme.scheme)
  return (
    <View
      ref={ref}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      onLayout={() => ref.current?.measureInWindow((_x, y) => setTop((old) => (old === y ? old : y)))}
      style={[
        {
          width: circle && width === "100%" ? height : width,
          height,
          borderRadius: circle ? size / 2 : 4,
          backgroundColor: withAlpha(m.onSurface, theme.scheme === "dark" ? 0.05 : 0.06),
          overflow: "hidden",
        },
        style,
      ]}
    >
      {moving ? (
        <Animated.View
          style={[
            styles.band,
            {
              backgroundImage: `linear-gradient(180deg, ${withAlpha(light, 0)} 0%, ${light} 40%, ${light} 60%, ${withAlpha(light, 0)} 100%)`,
              transform: [{ translateY: sweep.interpolate({ inputRange: [0, 1], outputRange: [-2 * BAND - top, 2 * screen - top] }) }],
            },
          ]}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  band: { position: "absolute", top: 0, start: 0, end: 0, height: BAND },
  // Rounded where the platform rounds a run of text (the web), each line's band its own
  words: Platform.select({ web: { borderRadius: 4, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" } as object, default: {} }),
})
