import { Animated, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { barSurface, elevationShadow, withAlpha } from "../theme/material"
import { useTheme } from "../theme/ThemeProvider"
import type { Theme } from "../theme/types"
import { blurModule } from "./optional"
import { useReduceTransparency } from "./reduceTransparency"

/** The blur of a glass bar, from `--page-bar-glass-filter` (`blur(6px) saturate(180%)`). */
export function glassBarBlur(theme: Theme): number {
  const filter = theme.token("--page-bar-glass-filter")
  const match = typeof filter === "string" ? /blur\(\s*([\d.]+)px\s*\)/.exec(filter) : null
  return match ? Number(match[1]) : 6
}

/**
 * The ease of Android's bar fades: cubic-bezier(0.42, 0, 0.58, 1), solved for `x` by bisection.
 */
function easeBoth(x: number): number {
  const curve = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t
  let low = 0
  let high = 1
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (curve(mid, 0.42, 0.58) < x) low = mid
    else high = mid
  }
  return curve((low + high) / 2, 0, 1)
}

/**
 * The eight stops of an Android bar fade toward the bottom: `alpha` at the top of the last `length` px, eased out to
 * clear at the bottom. Each as `[alpha, px from the top of the fade]`.
 */
function fadeStops(alpha: number, length: number): [number, number][] {
  return Array.from({ length: 8 }, (_, i) => [easeBoth(1 - i / 7) * alpha, Math.round(((length * i) / 7) * 100) / 100])
}

/** Black at an alpha: a stop of a mask. */
const black = (alpha: number) => `rgba(0, 0, 0, ${Math.round(alpha * 1000) / 1000})`

/** A mask to the bottom from `fadeStops`: opaque above the last `length` px, eased out to clear (the web). */
function fadeMask(length: number): string {
  const stops = fadeStops(1, length).map(([alpha, from]) => `${black(alpha)} calc(100% - ${Math.round((length - from) * 100) / 100}px)`)
  return `linear-gradient(to bottom, ${stops.join(", ")})`
}

/** The channels of a `#rrggbb` or `rgb(a)()` color; undefined for any other form. */
function channels(color: string): [number, number, number] | undefined {
  if (color.startsWith("#") && (color.length === 7 || color.length === 9)) {
    return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)]
  }
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined
}

/**
 * The color that, at `alpha` over `base`, shows `target` (solved for the source color), each channel kept in range: the
 * fill of a glass that reads as a card over the screen. Falls back to `target` at `alpha`.
 */
function over(target: string, base: string, alpha: number): string {
  const top = channels(target)
  const under = channels(base)
  if (!top || !under) return withAlpha(target, alpha)
  const channel = (i: number) => Math.max(0, Math.min(255, Math.round((top[i] - under[i] * (1 - alpha)) / alpha)))
  return `rgba(${channel(0)}, ${channel(1)}, ${channel(2)}, ${alpha})`
}

/**
 * The glass of Android's bar controls, without a liquid-glass effect: `bar` is a top bar's circle or capsule, `tabs`
 * the capsule of the main tabs. A fill that reads as a card over `base` (the screen), a thin lit rim along the top and
 * a darker one along the bottom, and a soft shadow, with the content blurred under it on the web. An opaque card with
 * Reduce Transparency.
 */
export function useAndroidGlass(kind: "bar" | "tabs", base?: string): ViewStyle {
  const theme = useTheme()
  const reduce = useReduceTransparency()
  const dark = theme.scheme === "dark"
  const card = barSurface(theme.material, theme.scheme)
  // A top bar's control: 80% over the screen, a 0.55dp rim, the shadow 8dp soft and 2.33dp down (none at night).
  // The main tabs: 76%, a 0.4dp rim, the shadow 2.67dp soft and 0.85dp down.
  const spec =
    kind === "bar"
      ? {
          alpha: 0.8,
          rim: 0.55,
          top: dark ? "rgba(255, 255, 255, 0.125)" : "#FFFFFF",
          bottom: dark ? "rgba(255, 255, 255, 0.078)" : "#FFFFFF",
          shadow: dark ? null : elevationShadow.glass,
        }
      : {
          alpha: 0.76,
          rim: 0.4,
          top: dark ? "rgba(255, 255, 255, 0.024)" : "rgba(0, 0, 0, 0.067)",
          bottom: dark ? "rgba(255, 255, 255, 0.067)" : "rgba(0, 0, 0, 0.125)",
          shadow: `0 0.85px 2.67px ${dark ? "rgba(255, 255, 255, 0.016)" : "rgba(0, 0, 0, 0.125)"}`,
        }
  const rim = `inset 0 ${spec.rim}px 0 ${spec.top}, inset 0 -${spec.rim}px 0 ${spec.bottom}`
  const boxShadow = spec.shadow ? `${rim}, ${spec.shadow}` : rim
  if (reduce) return { backgroundColor: card, boxShadow }
  const fill = over(card, base ?? theme.colors.background, spec.alpha)
  if (Platform.OS !== "web") return { backgroundColor: fill, boxShadow }
  const token = theme.token("--mobile-glass-backdrop-filter")
  const filter = typeof token === "string" ? token : "blur(12px)"
  return { backgroundColor: fill, boxShadow, backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle
}

/**
 * The background of a bar over scrolled content: a fill (a veil of the canvas, or an opaque one) with the content
 * blurred under it where the platform can (a backdrop filter on the web, expo-blur on iOS), and a hairline toward
 * the content.
 */
export function BarBackdrop({
  fill,
  blur = 0,
  saturate = true,
  line,
  edge,
  opacity,
  style,
}: {
  fill: string
  blur?: number
  /** The web: the blur lifts the colors under it (180%), as a bar's material does; off for a scroll edge's plain blur */
  saturate?: boolean
  line?: string
  edge: "top" | "bottom"
  /**
   * How much of it shows, as it fades: set on the blurring element itself, as a browser blurs nothing outside an
   * ancestor whose opacity is under 1
   */
  opacity?: EdgeOpacity
  /** On its Animated view: a sheet's top corners go square as they meet the window's top */
  style?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>
}) {
  const theme = useTheme()
  const hairline: ViewStyle | null = line
    ? edge === "bottom"
      ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: line }
      : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }
    : null
  if (Platform.OS === "web") {
    const filter = blur ? `blur(${blur}px)${saturate ? " saturate(180%)" : ""}` : undefined
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: fill },
          hairline,
          filter ? ({ backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle) : null,
          style,
          opacity == null ? null : { opacity },
        ]}
      />
    )
  }
  const module = blur && theme.isIOS ? blurModule() : null
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, hairline, style, opacity == null ? null : { opacity }]}>
      {module ? <module.BlurView intensity={40} tint={theme.scheme === "dark" ? "dark" : "light"} style={StyleSheet.absoluteFill} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
    </Animated.View>
  )
}

/**
 * The shadow under an Android opaque bar, over the content: 3dp of black, 12.5% at the bar's edge, 11.4% at 0.57dp,
 * 7% at 0.95dp, 4.7% at 1.33dp and 1.6% from 1.71dp on, as Android's classic bars cast it (measured on a device).
 */
export function BarShadow() {
  const stops = [
    [0.125, 0.19],
    [0.114, 0.57],
    [0.07, 0.95],
    [0.047, 1.33],
    [0.016, 1.71],
    [0.016, 3],
  ]
    .map(([alpha, at]) => `rgba(0, 0, 0, ${alpha}) ${at}px`)
    .join(", ")
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: "100%", start: 0, end: 0, height: 3, backgroundImage: `linear-gradient(to bottom, ${stops})` } as ViewStyle}
    />
  )
}

/** The alpha of the screen's color in Android's fade under its tabs, 0xE8 of 285. */
export const ANDROID_FADE_ALPHA = 232 / 285
/** Its steps over the fade, as fractions of that alpha: 0, 0x60, 0xB0 and 0xE8 of 285. */
export const ANDROID_FADE_STOPS = [0, 96 / 232, 176 / 232, 1] as const

/**
 * The soft scroll edge of a bottom bar (Toolbar.module.css): the canvas color from `tail` above the bar's items down
 * to the screen's edge, fading in over its first `tail`, over a light blur. It covers the content fully from the
 * items' top down, so none shows through a soft or glass item, as the edge of native iOS 26 starts 27pt above them.
 * `top` is where the items start in the bar. `stops` sets the fade in: the fill's alpha at even steps over `tail`
 * (a straight fade from 0 to 1 when left out); `blur` 0 draws no blur.
 */
export function SoftBottomEdge({
  fill,
  top,
  tail,
  blur,
  stops,
}: {
  fill: string
  top: number
  tail: number
  blur: number
  stops?: readonly number[]
}) {
  const place: ViewStyle = { position: "absolute", top: top - tail, left: 0, right: 0, bottom: 0 }
  const at = (index: number) => (stops && stops.length > 1 ? Math.round(((tail * index) / (stops.length - 1)) * 100) / 100 : 0)
  if (Platform.OS === "web") {
    const mask = stops
      ? `linear-gradient(to bottom, ${stops.map((alpha, index) => `${black(alpha)} ${at(index)}px`).join(", ")})`
      : `linear-gradient(to bottom, transparent, #000 ${tail}px)`
    const filter = blur ? `blur(${blur}px)` : undefined
    return (
      <View
        pointerEvents="none"
        style={[place, { backgroundColor: fill }, { maskImage: mask, WebkitMaskImage: mask } as ViewStyle, filter ? ({ backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle) : null]}
      />
    )
  }
  const gradient = stops
    ? `linear-gradient(to bottom, ${stops.map((alpha, index) => `${withAlpha(fill, alpha)} ${at(index)}px`).join(", ")})`
    : `linear-gradient(to bottom, ${withAlpha(fill, 0)}, ${fill})`
  return (
    <View pointerEvents="none" style={place}>
      <View style={{ height: tail, backgroundImage: gradient } as ViewStyle} />
      <View style={{ flex: 1, backgroundColor: fill }} />
    </View>
  )
}

/**
 * The messenger's edge under its conversation's bar: the canvas (`fill`, already at its alpha) from the screen's top to
 * `below` under the bar, solid down to 80 above that end and fading out over those 80 on the curve of `stops` (the
 * fill's alpha at even steps from the solid part down), over no blur.
 */
export function SoftTopFade({ fill, below, tail, stops }: { fill: string; below: number; tail: number; stops: readonly number[] }) {
  const place: ViewStyle = { position: "absolute", top: 0, left: 0, right: 0, bottom: -below }
  const at = (index: number) => Math.round(((tail * index) / (stops.length - 1)) * 100) / 100
  if (Platform.OS === "web") {
    const mask = `linear-gradient(to top, ${stops.map((alpha, index) => `${black(alpha)} ${at(index)}px`).join(", ")})`
    return <View pointerEvents="none" style={[place, { backgroundColor: fill }, { maskImage: mask, WebkitMaskImage: mask } as ViewStyle]} />
  }
  const gradient = `linear-gradient(to top, ${stops.map((alpha, index) => `${withAlpha(fill, alpha)} ${at(index)}px`).join(", ")})`
  return (
    <View pointerEvents="none" style={place}>
      <View style={{ flex: 1, backgroundColor: fill }} />
      <View style={{ height: tail, backgroundImage: gradient } as ViewStyle} />
    </View>
  )
}

/**
 * The soft edge under Android's top bar: the content blurred under the whole bar and 6dp past its foot (Telegram's
 * ActionBar.setExtraHeight on its simple screens), its blur eased out over the last 32dp, under the screen's color at
 * 160/255 eased out over the last 56dp (BaseFragmentSimpleGlass.createActionBarFadeDrawable). Where there is no blur (native, or `blur`
 * 0), the color alone at 210/255, eased out over the last 48dp, as Android's fallback. Each fade eases with
 * cubic-bezier(0.42, 0, 0.58, 1) in eight steps.
 */
/** A soft edge's strength, 0 to 1: set on each of its layers, as an ancestor's opacity would cut the blur off what it blurs */
type EdgeOpacity = Animated.Value | Animated.AnimatedInterpolation<number> | undefined

export function SoftTopEdge({ fill, blur, opacity }: { fill: string; blur: number; opacity?: EdgeOpacity }) {
  if (Platform.OS === "web") {
    const filter = blur > 0 ? `blur(${blur}px)` : null
    const mask = fadeMask(filter ? 56 : 48)
    const blurMask = fadeMask(32)
    return (
      <View pointerEvents="none" style={styles.softTop}>
        {filter ? (
          <Animated.View
            style={[StyleSheet.absoluteFill, { maskImage: blurMask, WebkitMaskImage: blurMask, backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle, { opacity }]}
          />
        ) : null}
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(fill, filter ? 160 / 255 : 210 / 255), maskImage: mask, WebkitMaskImage: mask } as ViewStyle, { opacity }]}
        />
      </View>
    )
  }
  const stops = fadeStops(210 / 255, 48).map(([alpha, from]) => `${withAlpha(fill, alpha)} ${from}px`)
  return (
    <Animated.View pointerEvents="none" style={[styles.softTop, { opacity }]}>
      <View style={{ flex: 1, backgroundColor: withAlpha(fill, 210 / 255) }} />
      <View style={{ height: 48, backgroundImage: `linear-gradient(to bottom, ${stops.join(", ")})` } as ViewStyle} />
    </Animated.View>
  )
}

/**
 * Android's system bar protection over media, as AndroidX's GradientProtection draws it: a color at the screen's edge
 * eased out on cubic-bezier(0.42, 0, 0.58, 1) to clear `scale` times the length it protects. Over a photo the color is
 * black at 50%, where the status bar's white icons read at 3:1 (WCAG's least for a graphic) over a white one, on a
 * 24dp status bar and on a 48dp one.
 */
export const MEDIA_PROTECTION = { color: "rgba(0, 0, 0, 0.5)", scale: 1.2, steps: 12 } as const

/** Android's protection of a bar over media: from the bar's outer edge (the screen's), past the bar by a fifth of its length. */
export function MediaProtection({ length, edge }: { length: number; edge: "top" | "bottom" }) {
  const theme = useTheme()
  const color = theme.color("--toolbar-media-protection", MEDIA_PROTECTION.color)
  const last = MEDIA_PROTECTION.steps - 1
  const stops = Array.from({ length: MEDIA_PROTECTION.steps }, (_, i) => `${withAlpha(color, easeBoth(1 - i / last))} ${Math.round((i / last) * 1000) / 10}%`)
  return (
    <View
      pointerEvents="none"
      style={
        {
          position: "absolute",
          left: 0,
          right: 0,
          [edge]: 0,
          height: Math.round(length * MEDIA_PROTECTION.scale * 100) / 100,
          backgroundImage: `linear-gradient(${edge === "top" ? "to bottom" : "to top"}, ${stops.join(", ")})`,
        } as ViewStyle
      }
    />
  )
}

/**
 * iOS 27.2's soft scroll edge under a bottom bar (styles' --page-bar-soft-bottom-*, measured on a scrolled list,
 * owner 13.11): from 34pt above the bar's items down to the screen's edge, a veil of the canvas color (8% 9 into the
 * layer, 15% from 25 to 37, 23% at 45, 31% at 57, 46% from 77 down) over a 10pt blur that takes hold from 12 to 40
 * into it. Over the canvas alone it draws nothing to see, so it stays drawn. Native draws the veil without the blur.
 */
const BOTTOM_REACH = 34
const BOTTOM_VEIL: readonly [number, number][] = [
  [0, 0],
  [0.08, 9],
  [0.15, 25],
  [0.15, 37],
  [0.23, 45],
  [0.31, 57],
  [0.46, 77],
]

export function SoftBottomVeil({ fill, top, opacity }: { fill: string; top: number; opacity?: EdgeOpacity }) {
  const place: ViewStyle = { position: "absolute", top: top - BOTTOM_REACH, left: 0, right: 0, bottom: 0 }
  if (Platform.OS === "web") {
    const veil = `linear-gradient(to bottom, ${BOTTOM_VEIL.map(([alpha, at]) => `${black(alpha)} ${at}px`).join(", ")})`
    const blurMask = "linear-gradient(to bottom, transparent 12px, #000 40px)"
    return (
      <View pointerEvents="none" style={place}>
        <Animated.View style={[StyleSheet.absoluteFill, { backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", maskImage: blurMask, WebkitMaskImage: blurMask } as ViewStyle, { opacity }]} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: fill, maskImage: veil, WebkitMaskImage: veil } as ViewStyle, { opacity }]} />
      </View>
    )
  }
  const last = BOTTOM_VEIL[BOTTOM_VEIL.length - 1]
  const gradient = `linear-gradient(to bottom, ${BOTTOM_VEIL.map(([alpha, at]) => `${withAlpha(fill, alpha)} ${at}px`).join(", ")})`
  return (
    <Animated.View pointerEvents="none" style={[place, { opacity }]}>
      <View style={{ height: last[1], backgroundImage: gradient } as ViewStyle} />
      <View style={{ flex: 1, backgroundColor: withAlpha(fill, last[0]) }} />
    </Animated.View>
  )
}

/**
 * iOS 27.2's soft scroll edge under a bottom bar (a SwiftUI `.safeAreaBar` at the bottom with its `.soft` edge,
 * measured 28.11 at 3x over black, white and a black and white step, under a bar of one small button, a shorter one
 * and two large buttons): it does not follow the bar's height. It stands 118pt above the screen's edge (84 over the
 * home indicator's inset) and runs to it: a veil of the screen's color easing in to 46% in light and 56% in dark 4
 * above the edge, over the content blurred the more the lower it lies (σ 0.5 from 106 above the edge, 1 at 86, 1.5
 * at 70, 2.6 at 54, 5.5 at 38, 8.5 from 22 down; light reads a little wider and dark a little narrower, the average
 * here). Native draws the veil alone.
 */
export const BAR_EDGE_REACH = 118
/** How far up from the screen's edge the bar's veil holds its peak: it eases in from BAR_EDGE_REACH down to it. */
export const BAR_EDGE_WHOLE = 4
/** The veil's strength by `[fraction of the peak, px up from the screen's edge]` */
const BAR_EDGE_VEIL: readonly [number, number][] = [
  [1, 0],
  [1, 4],
  [0.985, 10],
  [0.959, 16],
  [0.926, 22],
  [0.888, 28],
  [0.847, 34],
  [0.789, 40],
  [0.724, 46],
  [0.651, 52],
  [0.572, 58],
  [0.488, 64],
  [0.405, 70],
  [0.318, 76],
  [0.245, 82],
  [0.177, 88],
  [0.115, 94],
  [0.07, 100],
  [0.036, 106],
  [0.01, 112],
  [0, 118],
]
const BAR_EDGE_PEAK = { light: 0.463, dark: 0.561 }
/** The blur, in layers over one another so their radii add up: each `[σ, px up from the screen's edge where it starts, px where it is whole]` */
const BAR_EDGE_BLUR: readonly [number, number, number][] = [
  [1, 110, 86],
  [1.12, 78, 70],
  [2.1, 62, 54],
  [4.9, 46, 38],
  [6.5, 30, 22],
]

/**
 * The bar's soft edge, reaching `reach` above the screen's edge (118 by default, iOS's over a bar on the home
 * indicator): a higher reach raises the measured edge whole, the veil and the blur full below it, as buttons that float
 * higher (over a tab bar) stand on it as a bar's do on iOS's; a lower one draws it shorter in proportion.
 */
export function SoftBarBottomEdge({ fill, reach = BAR_EDGE_REACH, opacity }: { fill: string; reach?: number; opacity?: EdgeOpacity }) {
  const theme = useTheme()
  const peak = BAR_EDGE_PEAK[theme.scheme === "dark" ? "dark" : "light"]
  const height = Math.max(1, reach)
  const at = (px: number) => +(height >= BAR_EDGE_REACH ? px + height - BAR_EDGE_REACH : (px * height) / BAR_EDGE_REACH).toFixed(2)
  const place: ViewStyle = { position: "absolute", left: 0, right: 0, bottom: 0, height }
  if (Platform.OS === "web") {
    const veil = `linear-gradient(to top, ${BAR_EDGE_VEIL.map(([share, from]) => `${black(+(share * peak).toFixed(4))} ${at(from)}px`).join(", ")})`
    return (
      <View pointerEvents="none" style={place}>
        {BAR_EDGE_BLUR.map(([sigma, from, whole]) => {
          const mask = `linear-gradient(to top, #000 ${at(whole)}px, transparent ${at(from)}px)`
          return (
            <Animated.View
              key={sigma}
              style={[StyleSheet.absoluteFill, { backdropFilter: `blur(${sigma}px)`, WebkitBackdropFilter: `blur(${sigma}px)`, maskImage: mask, WebkitMaskImage: mask } as ViewStyle, { opacity }]}
            />
          )
        })}
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: fill, maskImage: veil, WebkitMaskImage: veil } as ViewStyle, { opacity }]} />
      </View>
    )
  }
  const gradient = `linear-gradient(to top, ${BAR_EDGE_VEIL.map(([share, from]) => `${withAlpha(fill, +(share * peak).toFixed(4))} ${at(from)}px`).join(", ")})`
  return <Animated.View pointerEvents="none" style={[place, { backgroundImage: gradient } as ViewStyle, { opacity }]} />
}

/**
 * iOS 27.2's hard scroll edge under a bottom bar (`.hard`, measured with the soft one): from the bar's top to the
 * screen's edge, the content blurred (σ 12) under the screen's color at 53% in light and 60% in dark, a hairline of
 * the bar's line on top. Native draws the color and the line over expo-blur.
 */
export function HardBottomEdge({ fill, line }: { fill: string; line: string }) {
  const theme = useTheme()
  const veil = withAlpha(fill, theme.scheme === "dark" ? 0.6 : 0.533)
  return <BarBackdrop fill={veil} blur={12} saturate={false} line={line} edge="top" />
}

/**
 * iOS 27.2's soft scroll edge at the top of a screen with no bar (a SwiftUI scroll view's `.soft` top edge, measured
 * at 3x over a black and white step and plain colors, 28.11): from the screen's edge down to `edge` (the status bar's
 * bottom, or a row's) and 34pt past it. It does not blur the content away: the content stays, lightly softened (σ 3
 * at the screen's edge, 2 by `edge`, 1 18 below it), under a haze of it blurred wide (σ 30) that is 64% of what shows
 * in light and 49% in dark at the screen's edge, 92% of that 14 above `edge`, 58% 2 below it, 18% 18 below and none 34
 * below; over both a veil of the screen's color, 49% in light and 59% in dark at the edge, easing out from 28 above
 * `edge` to nothing 34 below it. Native draws the veil alone.
 */
export const TOP_EDGE_TAIL = 34
/** The veil's strength by `[fraction of the peak, px up from the edge's end]` */
const TOP_VEIL: readonly [number, number][] = [
  [0, 0],
  [0.04, 3],
  [0.077, 6],
  [0.14, 10],
  [0.217, 14],
  [0.305, 18],
  [0.395, 22],
  [0.49, 26],
  [0.58, 30],
  [0.69, 36],
  [0.81, 44],
  [0.89, 52],
  [0.95, 62],
  [0.985, 82],
  [1, 96],
]
/** The veil at the screen's edge, light and dark */
const TOP_VEIL_PEAK = { light: 0.486, dark: 0.588 }
/** The haze's share of what shows, by `[fraction of the peak, px up from the edge's end]` */
const TOP_HAZE: readonly [number, number][] = [
  [0, 0],
  [0.09, 8],
  [0.18, 16],
  [0.39, 24],
  [0.51, 28],
  [0.58, 32],
  [0.73, 36],
  [0.83, 40],
  [0.92, 48],
  [1, 76],
]
/** The haze's share at the screen's edge, light and dark */
const TOP_HAZE_PEAK = { light: 0.64, dark: 0.49 }
/** The haze's blur */
const TOP_HAZE_BLUR = 30
/**
 * The light blur of the content under the haze, in layers over one another so their radii add up (σ 1.2, 2 and 3 in
 * all): each `[σ, px up from the edge's end where it starts, px where it is whole]`
 */
const TOP_SOFTEN: readonly [number, number, number][] = [
  [1.2, 0, 8],
  [1.6, 24, 32],
  [2.24, 36, 48],
]
/** How far above the edge the content is blurred in full (14): a height it is blurred in full down to sets the edge this far under it */
export const TOP_EDGE_WHOLE = TOP_SOFTEN[TOP_SOFTEN.length - 1][2] - TOP_EDGE_TAIL
/** Room under the edge's end where the haze reads the content it blurs (its masks are clear there), as native blurs what lies past it */
const TOP_HAZE_ROOM = 60

export function SoftTopVeil({ fill, edge, opacity }: { fill: string; edge: number; opacity?: EdgeOpacity }) {
  const theme = useTheme()
  const scheme = theme.scheme === "dark" ? "dark" : "light"
  const reach = Math.max(0, edge) + TOP_EDGE_TAIL
  const veil = TOP_VEIL.map(([share, at]) => [+(share * TOP_VEIL_PEAK[scheme]).toFixed(4), at] as const)
  if (Platform.OS === "web") {
    const room = TOP_HAZE_ROOM
    const mask = (stops: readonly (readonly [number, number])[]) => `linear-gradient(to top, ${stops.map(([alpha, at]) => `${black(alpha)} ${at + room}px`).join(", ")})`
    const layer = (filter: string, maskImage: string, key: string) => (
      <Animated.View key={key} style={[StyleSheet.absoluteFill, { backdropFilter: filter, WebkitBackdropFilter: filter, maskImage, WebkitMaskImage: maskImage } as ViewStyle, { opacity }]} />
    )
    return (
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: reach + room }}>
        {TOP_SOFTEN.map(([sigma, from, whole]) => layer(`blur(${sigma}px)`, mask([[0, from], [1, whole]]), `soften-${sigma}`))}
        {layer(`blur(${TOP_HAZE_BLUR}px)`, mask(TOP_HAZE.map(([share, at]) => [share * TOP_HAZE_PEAK[scheme], at] as const)), "haze")}
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: fill, maskImage: mask(veil), WebkitMaskImage: mask(veil) } as ViewStyle, { opacity }]} />
      </View>
    )
  }
  // Native draws the veil alone
  const last = veil[veil.length - 1]
  const gradient = `linear-gradient(to top, ${veil.map(([alpha, at]) => `${withAlpha(fill, alpha)} ${at}px`).join(", ")})`
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: 0, left: 0, right: 0, height: reach, overflow: "hidden", justifyContent: "flex-end" }, { opacity }]}
    >
      <View style={{ flex: 1, backgroundColor: withAlpha(fill, last[0]) }} />
      <View style={{ height: last[1], backgroundImage: gradient } as ViewStyle} />
    </Animated.View>
  )
}

/**
 * The fade under a tab bar's capsule, as apps that mute the content under their tab bar draw it (measured on one at
 * 3x): nothing above the capsule, so the rows over it stay clear; from the capsule's top the screen's color comes in
 * over 60pt (6% 5 in, 25% 21 in, 37% 32 in, 56% 42 in, 69% 51 in, 85% from 60 in) and holds to the screen's edge,
 * with no blur: the text under it stays sharp, only faint. A shorter glass (a minimized bar's row of 48) takes the
 * same curve over its own height, so the veil is whole by its foot.
 */
const TAB_FADE: readonly [number, number][] = [
  [0, 0],
  [0.06, 5],
  [0.25, 21],
  [0.37, 32],
  [0.56, 42],
  [0.69, 51],
  [0.85, 60],
]

/** How far the tab bar's fade comes in at most: whole 60 under the glass's top. */
export const TAB_FADE_REACH = TAB_FADE[TAB_FADE.length - 1][1]

export function TabBarFade({
  fill,
  top,
  reach = TAB_FADE_REACH,
}: {
  fill: string
  top: number | Animated.AnimatedInterpolation<number>
  /** How far under `top` the veil is whole: the curve's stops scale to it. */
  reach?: number | Animated.AnimatedInterpolation<number>
}) {
  const last = TAB_FADE[TAB_FADE.length - 1]
  const gradient = `linear-gradient(to bottom, ${TAB_FADE.map(([alpha, at]) => `${withAlpha(fill, alpha)} ${(at / last[1]) * 100}%`).join(", ")})`
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", top, left: 0, right: 0, bottom: 0 }}>
      <Animated.View style={[{ height: reach }, { backgroundImage: gradient } as ViewStyle]} />
      <View style={{ flex: 1, backgroundColor: withAlpha(fill, last[0]) }} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  // The bar's box and Telegram's 6dp past its foot
  softTop: { position: "absolute", top: 0, left: 0, right: 0, bottom: -6 },
})
