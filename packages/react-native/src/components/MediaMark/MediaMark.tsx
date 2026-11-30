import type { ComponentRef, ReactNode } from "react"
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { useRTL } from "../../internal/direction"
import { useTheme } from "../../theme/ThemeProvider"

export type MediaMarkPlacement = "top" | "bottom" | "topStart" | "topEnd" | "bottomStart" | "bottomEnd"

export type MediaMarkProps = {
  /** Where the mark stands over the media: a corner, or the middle of the top or bottom edge. */
  placement: MediaMarkPlacement
  /**
   * The media's corner radius. The mark's middle stands this far from the edges it is at, on the center of the
   * corner's arc, so a round mark is concentric with the corner at any radius. @default the platform's photo grid:
   * 12 on iOS (Photos' heart), 17 on Android (Google Photos' play button)
   */
  radius?: number
  /** The darkening under the mark that keeps white marks legible on a light photo; `false` for none. @default true */
  scrim?: boolean
  /** The mark: a symbol, a label, a PageControl in `tone="onColor"`. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** The darkening's measure, read on the simulator and the emulator over a white photo and a white video. */
export const MEDIA_MARK = {
  // iOS 27.2 Photos: a radial darkening from the corner under the heart and a video's length, 38% black at the corner,
  // gone 65 along the edge and 41 up it, with the mark's middle 13 and 12 in; the glyphs themselves have no shadow
  ios: { radius: 12, alpha: 0.38, along: 53, across: 29 },
  // Google Photos: a linear darkening from the top edge across the whole width under a video's length and its play
  // button, 26% black at the edge, gone linearly 56dp in (the button's middle 17 in, so 39 past it)
  android: { radius: 17, alpha: 0.26, depth: 39 },
} as const

// Photos' falloff, read up the darkening from its edge (alpha over the peak, at a fraction of the depth)
const IOS_STOPS: [number, number][] = [
  [1, 0],
  [0.86, 0.23],
  [0.58, 0.42],
  [0.28, 0.61],
  [0.084, 0.81],
  [0, 1],
]

const black = (alpha: number) => `rgba(0, 0, 0, ${Math.round(alpha * 1000) / 1000})`
const stops = (peak: number) => IOS_STOPS.map(([share, at]) => `${black(peak * share)} ${Math.round(at * 100)}%`).join(", ")

/**
 * A mark over a photo or a video: a symbol, a label, a page control in white at a corner or an edge of the media, over
 * the platform's darkening so it reads on any picture. iOS darkens the mark's corner as Photos does under a favorite's
 * heart and a video's length (measured on iOS 27.2: 38% black at the corner, fading over 65 by 41 round a mark 12 in),
 * an edge across its width with the same falloff; Android darkens the mark's edge across the width, as Google Photos
 * does under a video's length (26% black, fading over 56dp). The mark's middle stands `radius` from the edges, on the
 * center of the media corner's arc. Lay it over the media, in the box that clips it to its corners.
 */
export function MediaMark({ placement, radius: radiusProp, scrim = true, children, style, testID }: MediaMarkProps): ReactNode {
  const theme = useTheme()
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const android = theme.isAndroid
  const radius = radiusProp ?? (android ? MEDIA_MARK.android.radius : MEDIA_MARK.ios.radius)
  const top = placement.startsWith("top")
  const corner = placement !== "top" && placement !== "bottom"
  const atStart = placement.endsWith("Start")
  // The side of a start or end corner: on the web the physical one, as React Native Web resolves start and end to left
  // and right whatever the CSS direction; on a phone the logical one, which follows the layout's direction whether or
  // not the app swaps left and right
  const side = Platform.OS === "web" ? (atStart !== rtl ? "left" : "right") : atStart ? "start" : "end"
  // The corner's physical side, for the gradient's center: a gradient does not mirror
  const left = atStart !== rtl
  const darkening = !scrim
    ? null
    : android
      ? {
          // The edge, across the width: a corner's mark darkens its edge as Google Photos' does
          height: radius + MEDIA_MARK.android.depth,
          backgroundImage: `linear-gradient(${top ? "to bottom" : "to top"}, ${black(MEDIA_MARK.android.alpha)}, ${black(0)})`,
        }
      : corner
        ? {
            width: radius + MEDIA_MARK.ios.along,
            height: radius + MEDIA_MARK.ios.across,
            [side]: 0,
            backgroundImage: `radial-gradient(ellipse farthest-side at ${left ? "0%" : "100%"} ${top ? "0%" : "100%"}, ${stops(MEDIA_MARK.ios.alpha)})`,
          }
        : {
            height: radius + MEDIA_MARK.ios.across,
            backgroundImage: `linear-gradient(${top ? "to bottom" : "to top"}, ${stops(MEDIA_MARK.ios.alpha)})`,
          }
  return (
    <View ref={ref} pointerEvents="box-none" testID={testID} style={[StyleSheet.absoluteFill, style]}>
      {darkening ? (
        <View
          pointerEvents="none"
          style={[styles.darkening, top ? styles.top : styles.bottom, !corner || android ? styles.across : null, darkening as ViewStyle]}
        />
      ) : null}
      {/* A box twice the radius at the corner or the edge: the mark centered in it stands on the arc's center */}
      <View
        pointerEvents="box-none"
        style={[
          styles.place,
          { height: radius * 2 },
          top ? styles.top : styles.bottom,
          corner ? { width: radius * 2, [side]: 0 } : styles.across,
        ]}
      >
        <View pointerEvents="box-none" style={styles.mark}>
          {children}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  darkening: { position: "absolute" },
  place: { position: "absolute", alignItems: "center", justifyContent: "center", overflow: "visible" },
  top: { top: 0 },
  bottom: { bottom: 0 },
  across: { left: 0, right: 0 },
  // The mark keeps its own size, larger than the box too, centered on it
  mark: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
})
