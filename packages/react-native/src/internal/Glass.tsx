import { useEffect, useState } from "react"
import { Animated, I18nManager, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native"
import { useTheme, useThemeOverrides } from "../theme/ThemeProvider"
import { blurModule, liquidGlassModule } from "./optional"
import { useReduceTransparency } from "./reduceTransparency"
import { REFRACTION_SETTLE, REFRACTION_TOKEN, refractionFilter, refractsBackdrop } from "./refraction"
import { useVisibleBackdrop } from "./visibleBackdrop"

export type GlassProps = ViewProps & {
  /** Corner radius of the glass. */
  radius?: number
  /** A corner's own radius in place of `radius` (a popover tip's corner giving way to its arrow), by its physical corner. */
  corners?: GlassCorners
  /** `"raised"` casts the deeper shadow of glass that stands over content (a menu, a toast). @default "regular" */
  elevation?: "regular" | "raised"
  /** Tints the glass, as the prominent bar button. */
  tint?: string
  /** Native glass reacts to touches (iOS 26 interactive glass). */
  interactive?: boolean
  /**
   * iOS 26's clear glass, for controls over a photo, a video or a color: native `.clear` glass on iOS 26, elsewhere
   * the kit's clear fill (`--mobile-glass-clear-background`, gray 153 at 17%) with a light blur, a 0.5 rim and a
   * faint shadow (`--mobile-glass-clear-*`), the same in light and dark: what is under it decides how it reads.
   */
  clear?: boolean
  /** A fill token for the glass instead of `--mobile-glass-background` (menus, alerts and toasts set their own). */
  fillToken?: string
  /**
   * A backdrop-filter token for the blur instead of the surface's own: the menu's, the toast's and the alert's fill
   * tokens bring theirs (`--menu-mobile-backdrop-filter` and so on), other glass `--mobile-glass-backdrop-filter`.
   */
  filterToken?: string
  /** Opacity of clear glass's separate web blur, including when a scroller clips it. Does not fade its fill or edge light. */
  filterOpacity?: number
  /**
   * A box-shadow token instead of the surface's own: `--menu-shadow`, `--toast-mobile-shadow` and
   * `--dialog-alert-shadow` with their fill tokens, otherwise the glass shadow of `elevation`.
   */
  shadowToken?: string
  /** A box-shadow in place of the token's (a lighter one over a dim). */
  shadow?: string
  /** A blur radius in px in place of the filter token's, where the glass is drawn by a blur (the web, iOS before 26). */
  blur?: number
  /**
   * The web's Liquid Glass bends what is under its rim, as iOS 26's does (Chromium only, which takes an SVG filter in
   * `backdrop-filter`; Safari and Firefox keep the frost): a lens of a convex bezel (GLASS_REFRACTION), on glass with
   * one radius whose size holds still. `--mobile-glass-web-refraction: none` turns it off.
   */
  refract?: boolean
  style?: StyleProp<ViewStyle>
}

/** The radii of a glass's corners, each in place of the glass's `radius`. */
export type GlassCorners = { topLeft?: number; topRight?: number; bottomRight?: number; bottomLeft?: number }

/** The clear glass of the menus and the popovers in a browser (WEB_GLASS below). */
const MENU_GLASS = {
  light: "rgba(254, 254, 254, 0.35)",
  dark: "rgba(0, 0, 0, 0)",
  filterLight: "blur(12px) contrast(0.53) brightness(1.3) saturate(193%)",
  filterDark: "blur(12px)",
  toneLight: "brightness(1.081) contrast(2.457) 10%",
  // iOS 27.2's dark menu glass bends: what is under it rises from black 32 to 116 at gray 128 and on to 129 at a light
  // gray, then comes back to 122 at white, a color keeping its own. Here it rises as native's to the middle and then
  // levels off at 119, never past it: white words read over a light photo at least as they do over white, 4.1:1 and
  // more over light grays and skin, beige, leaves and sky (native's 129 gives 3.5). Over the blur, a gray that follows
  // the light of what is under it up to 1/2.9 and stays there, at 33%; a gray that stays at full up to 1 - 1/3.4 and
  // falls to none at white, at 20.8%, which holds the rest level; then all of it dimmed and its color brought back
  toneDark: "grayscale(1) brightness(2.9) 33%; grayscale(1) invert(1) brightness(3.4) 20.8%; brightness(0.59) saturate(305%)",
}

/** One layer of a glass's tone over its blur: its backdrop filter and how much of it shows. */
type ToneLayer = { filter: string; alpha: number }

/**
 * A glass's tone, read from its token: layers over the blur separated by semicolons, each its filters and, after them,
 * how much of it shows (`grayscale(1) brightness(2.34) 33.4%`, all of it without one); `none` for none.
 */
function toneLayers(value: string | undefined): ToneLayer[] {
  if (value == null || value.trim() === "none") return []
  return value
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => {
      const match = /^(.*\))\s+([\d.]+)%$/.exec(part)
      return match ? { filter: match[1], alpha: Math.min(1, Number(match[2]) / 100) } : { filter: part, alpha: 1 }
    })
}

/**
 * A mask that shows all of a layer at `alpha`. Its color in `color()`, not `rgba()`: Animated reads an `rgba(` anywhere in
 * a string it interpolates as the whole value, a color, and the gradient would be lost
 */
const uniformMask = (alpha: number) => `linear-gradient(color(srgb 0 0 0 / ${alpha}), color(srgb 0 0 0 / ${alpha}))`

/** A mask that keeps all of its element: clipped to the element's rounded box, it cuts the element to its corners. */
const SOLID_MASK = "linear-gradient(#000, #000)"

/**
 * The corners of a layer that draws a backdrop filter in a panel's glass, kept by the layer itself: Chrome in an iframe
 * draws a backdrop filter over the whole box an ancestor's rounded overflow cuts (a menu's 34 corners showed a square
 * of blur under them), while a mask on the filtering element it keeps to (Tip.Popover's). The layer takes the glass's
 * corners and a mask clipped to its rounded box; one `out` wider than the glass on every side (the blur reaching past
 * the edge) clips its mask to its content box, `out` in, whose corners are its own less `out`: the glass's.
 */
function cornerMask(corners: Record<string, unknown>, out = 0): ViewStyle {
  const radii: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(corners)) radii[key] = typeof value === "number" ? value + out : value
  const clip = out > 0 ? { padding: out, maskClip: "content-box", WebkitMaskClip: "content-box", maskOrigin: "content-box", WebkitMaskOrigin: "content-box" } : null
  return { ...radii, ...clip, maskImage: SOLID_MASK, WebkitMaskImage: SOLID_MASK } as ViewStyle
}

/** The corner radii of a style, flattened: the ones set (a glass's own corners are keys left undefined when not given). */
function cornersOf(...styles: StyleProp<ViewStyle>[]) {
  const flat = (StyleSheet.flatten(styles) ?? {}) as Record<string, unknown>
  const corners: Record<string, unknown> = {}
  for (const key of RADIUS_KEYS) if (flat[key] != null) corners[key] = flat[key]
  return corners
}

/**
 * How much of a tone layer shows, as a mask: its alpha, times the glass's opacity as it fades. Not the layer's own
 * opacity: Safari keeps a grayscale's values past white when it blends a backdrop filter at an opacity under 1 (its
 * brightness and contrast alone it clamps), but clamps them under a mask, as Chrome does in both.
 */
function toneMask(alpha: number, opacity: unknown): ViewStyle | null {
  let image: unknown
  if (opacity == null) {
    if (alpha >= 1) return null
    image = uniformMask(alpha)
  } else if (typeof opacity === "number") {
    image = uniformMask(alpha * Math.max(0, Math.min(1, opacity)))
  } else if (typeof (opacity as { interpolate?: unknown }).interpolate === "function") {
    image = (opacity as Animated.Value).interpolate({ inputRange: [0, 1], outputRange: [uniformMask(0), uniformMask(alpha)], extrapolate: "clamp" })
  } else {
    image = uniformMask(alpha)
  }
  return { maskImage: image, WebkitMaskImage: image } as unknown as ViewStyle
}

/**
 * In a browser the glass is a fill over a CSS backdrop filter. The plain glass takes the tone of iOS 27.2's own regular
 * glass, measured where nothing else lights it (the lower half of a 50pt `.glass` capsule, a bar's button and the tab
 * bar alike, ref-app glass-bands over white, the grouped gray, gray 128, black, blue and orange, @3x): in light it lifts
 * what is under it toward white (black reads 133 through it, gray 195, the grouped gray 247, white 253: a white veil of
 * about half), in dark it draws it toward a middle gray (black 32, the 28 of a sheet 59, gray 134, white 185), and in
 * both it makes a color more vivid, so over a color the glass takes that color (blue 0 136 255 reads 80 208 255). On the
 * web a contrast, a brightness and a saturation over the blur, under a white veil (light) or a gray one (dark). In
 * light the grays within 2 levels of native, a strong color a little paler (blue reads 119 205 255): the lift is the
 * veil's, not the filter's, so where Chrome's blur thins (a glass near a scroller's edge reads less of what is under
 * it) black stays near 133 instead of sinking toward the veil alone. In dark, which bends where a filter cannot, black
 * 41, the sheet's 28 57, gray 115 and white 188, dark grounds first and white held near native's, so a white label
 * reads over a light picture as it does on iOS. The blur (8px) leaves a third of a 16pt pattern, as iOS's glass does. Pressed, the fill a step more
 * opaque. A menu is iOS 27.2's regular glass as its menus draw it (ref-app menu-glass, a Menu over white, black, gray
 * 128, green, pink, blue and a black|white edge in both schemes, @3x), clear, so a picture's colors show through it
 * blurred and lit: in light black reads 136 through it, gray 203, white 254, and a color turns paler and more vivid
 * (green 51 199 89 reads 110 255 148); in dark white reads 122, gray 116, black 32, and a strong color keeps itself
 * (pink 255 46 84 reads 255 49 90, blue 0 122 255 reads 0 123 255), as dark glass draws light content down to a
 * middle gray and leaves the color (white over the light gray of 192 reads 129, a light warm 240 214 180 reads 144
 * 126 102: the light of what is under it bends, its color stays). The edge smears with a sigma of 12pt. On the web a
 * contrast, a brightness and a saturation over blur(12px): under white at 35% in light, within 4 levels of native in
 * Safari and Chrome alike. In dark the blur and then its tone, layers over it (MENU_GLASS.toneDark): a curve needs a
 * clamp, and Safari composes a filter's steps where Chrome clamps each, so each bend is a layer of its own whose gray
 * never passes white, shown through a mask (toneMask), which both clamp alike: black reads 31, the 28 sheet 53 (native
 * 56), gray 111 (116), and from there it levels off rather than rising to native's 129 at a light gray: 117 at 192,
 * white 119 (122), the light warm 140 115 82, so white words read over a light photo at 4.1:1 and more; a strong color
 * keeps itself (pink 254 55 91), within 2 levels of each other in Safari and Chrome. A popover
 * (and an action sheet from its source) is the same glass, as iOS 27.2 draws one. Each a
 * token a theme may set (the denser glass of 0.2.19, a label reading over any photo: `--mobile-glass-web-background`
 * rgba(250, 250, 252, 0.62), rgba(52, 52, 56, 0.74) in dark, and `--mobile-glass-web-backdrop-filter`
 * `blur(8px) saturate(180%)`); the shared web tokens stay as they are, and a brand that sets the shared token keeps it.
 */
const WEB_GLASS: Record<
  string,
  { fill: string; light: string; dark: string; filter: string; filterLight: string; filterDark: string; tone?: string; toneLight?: string; toneDark?: string }
> = {
  // The blur 14: iOS 27.2's tab bar glass over red bars 9 wide (ref-app tabs-glass-chart, 01.12) leaves a haze where
  // 8 left the bars' shapes, and over black, white, red and blue columns its edges spread over 20pt and more; 14
  // comes nearest to both (mean error 6.8 and 11.7 over the bars in light and dark, 8 gave 8.0 and 13.6)
  "--mobile-glass-background": {
    fill: "--mobile-glass-web-background",
    light: "rgba(255, 255, 255, 0.465)",
    dark: "rgba(190, 190, 190, 0.09)",
    filter: "--mobile-glass-web-backdrop-filter",
    filterLight: "blur(14px) contrast(0.806) brightness(1.091) saturate(190%)",
    filterDark: "blur(14px) contrast(0.75) brightness(0.84) saturate(230%)",
  },
  // Pressed, a step more opaque: grayer in light (black 158, white 243), lighter in dark (black 62)
  "--mobile-glass-background-active": {
    fill: "--mobile-glass-web-background-active",
    light: "rgba(238, 238, 242, 0.62)",
    dark: "rgba(190, 190, 190, 0.22)",
    filter: "--mobile-glass-web-backdrop-filter",
    filterLight: "blur(14px) contrast(0.806) brightness(1.091) saturate(190%)",
    filterDark: "blur(14px) contrast(0.75) brightness(0.84) saturate(230%)",
  },
  // The large segmented control's track, iOS 27.2's in a bar over a ground (ref-app seg-ground, 30.11, @3x): in light
  // black reads 130 through it, 28 144, gray 192, white 249, pink 255 132 167; in dark black 31, 28 58, gray 132, white
  // 182, pink 255 56 99. A linear map with the saturation last, so Safari and Chrome clamp alike (light 130 to 248 from
  // black to white, dark 33 to 211: dark grounds first, the 28 of a sheet 56). Its own tokens, apart from the bars'
  // glass, so a brand that tints the bars keeps the control's gray. In light the plain glass's tone: on an iPhone
  // (Calendar's new event sheet over the grouped gray 242 242 246, @3x, 01.12) the track lifts it to 243-248 inside,
  // as Maps' glass filters do, where the simulator's tone left it at the ground's 242 and the dip under it below that
  "--segmented-control-mobile-glass-background": {
    fill: "--segmented-control-mobile-web-background",
    light: "rgba(255, 255, 255, 0.465)",
    dark: "rgba(238, 238, 238, 0.06)",
    filter: "--segmented-control-mobile-web-backdrop-filter",
    filterLight: "blur(8px) contrast(0.806) brightness(1.091) saturate(190%)",
    filterDark: "blur(8px) contrast(0.823) brightness(0.879) saturate(140%)",
  },
  "--menu-mobile-background": {
    fill: "--menu-mobile-web-background",
    filter: "--menu-mobile-web-backdrop-filter",
    tone: "--menu-mobile-web-tone",
    ...MENU_GLASS,
  },
  "--popover-mobile-background": {
    fill: "--popover-mobile-web-background",
    filter: "--popover-mobile-web-backdrop-filter",
    tone: "--popover-mobile-web-tone",
    ...MENU_GLASS,
  },
  // iOS 27.2's clear glass (`.glassEffect(.clear)`, ref-app cc-<ground>, 30.11, @3x): what is under it lifted a little,
  // the same in both schemes: black reads 32 through it, gray 128 154, white 255 (the kit's gray at 17% drew white
  // down to 238), a color a little more vivid (blue 0 122 255 reads 21 150 255, orange 255 148 0 255 172 15): a white
  // veil of 12.5% with the color drawn out after it. On the web all in the light blur's filters, the veil a contrast
  // and a brightness (x 0.794 + 26 x 1.212: 0 reads 32, 255 stays 255), so the saturation comes after it as on iOS:
  // black 32, gray 155, white 255, blue 22 151 255, orange 255 174 17
  "--mobile-glass-clear-background": {
    fill: "--mobile-glass-clear-web-background",
    light: "rgba(255, 255, 255, 0)",
    dark: "rgba(255, 255, 255, 0)",
    filter: "--mobile-glass-clear-web-backdrop-filter",
    filterLight: "blur(4px) contrast(0.794) brightness(1.212) saturate(110%)",
    filterDark: "blur(4px) contrast(0.794) brightness(1.212) saturate(110%)",
  },
  // Pressed, a step lighter: white at 11% over it (black 56)
  "--mobile-glass-clear-background-active": {
    fill: "--mobile-glass-clear-web-background-active",
    light: "rgba(255, 255, 255, 0.11)",
    dark: "rgba(255, 255, 255, 0.11)",
    filter: "--mobile-glass-clear-web-backdrop-filter",
    filterLight: "blur(4px) contrast(0.794) brightness(1.212) saturate(110%)",
    filterDark: "blur(4px) contrast(0.794) brightness(1.212) saturate(110%)",
  },
}

/**
 * The clear glass's light in a browser, as iOS 27.2 draws `.glassEffect(.clear)` (ref-app cc-<ground>, an empty 240 x 60
 * capsule over black, gray 128, white, blue, orange and a gradient, @3x): along its top and its bottom a bright rim a
 * point deep and under it a soft glow fading over about 6pt (over black 19 levels a point in, 7 at 3; over gray 30 and
 * 12), both following the corners round and thinning to nothing as the edge turns upright; down its sides, outside it,
 * a dark line two pixels wide (over white 217 and 179, over gray 128 90 and 52, nothing over black); no shadow under
 * it, so over white the glass all but vanishes. The rim lifts what is under it, x 1.45 + 45 on its first pixel, a
 * little less on the next two (x 1.28 + 28, x 1.16 + 16), all held to white only at the end (over black 131, 102 and
 * 79 on 55; over gray 255, 255 and 226; over a gradient's mauve 245 200 252, 203 164 212 and 170 136 179). The light
 * is drawn from what shows through: a layer for the glow, one for the rim's three pixels and one for its first, each
 * its filters over what is under it seen through a mask of its shape (the glow's an inset shadow 0 6px 6px -6px
 * blurred, the rim's bands of a third of a point), so that a lift held to white in one layer is still white after the
 * next, as iOS holds it at the end; white stays white. The side lines take the same levels off whatever is under them
 * (38 on the outer pixel, 76 on the inner: white 217 and 179, gray 128 90 and 52, blue's green 122 85 and 48, black
 * stays black), a layer a point wider than the glass seen through two crescents outside it; a glass with no light (a
 * fading one, or one a theme draws without it) takes them as a shadow, `--mobile-glass-clear-web-shadow`, and a theme
 * that sets that shadow draws it in their place. A blend mode would be simpler and is not used: an element under a blend
 * makes the View around it a group of its own (every View is a stacking context in RN-web), where a blur sees nothing.
 * `--mobile-glass-clear-web-light: none` draws no light.
 */
const WEB_CLEAR = {
  shadow: {
    token: "--mobile-glass-clear-web-shadow",
    value: "-1px 0 0 -0.33px rgb(0 0 0 / 22%), 1px 0 0 -0.33px rgb(0 0 0 / 22%), -0.67px 0 0 -0.33px rgb(0 0 0 / 30%), 0.67px 0 0 -0.33px rgb(0 0 0 / 30%)",
  },
  light: "--mobile-glass-clear-web-light",
  // At the mask's full: x 1.25 + 43 (over black 51 levels added, over gray 154 81; a point in the mask is 0.37 of it),
  // the color kept as iOS keeps it (over blue's red 16 added a point in, over orange's blue 14)
  glow: "contrast(0.787) brightness(1.583) saturate(105%)",
  // x 1.28 + 28 (a contrast and a brightness: x 0.853 + 19, x 1.505), full over two pixels, 0.556 of it on the third
  rim: "contrast(0.853) brightness(1.505)",
  // Over the rim, its first pixel on to x 1.45 + 45 of what is under it: x 1.13 + 13 of the rim
  line: "contrast(0.918) brightness(1.231)",
  // Down the sides, outside: 76 levels taken off (a brightness then a contrast, x 0.627 then 1.594 about the middle),
  // half of it on the outer pixel
  side: "brightness(0.627) contrast(1.594)",
}

/** A rounded rectangle's outline as an SVG path, its corners `rx` across and `ry` down. */
const roundedPath = (x: number, y: number, w: number, h: number, rx: number, ry: number) => {
  const f = (n: number) => +n.toFixed(2)
  return (
    `M${f(x + rx)} ${f(y)}H${f(x + w - rx)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w)} ${f(y + ry)}V${f(y + h - ry)}` +
    `A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w - rx)} ${f(y + h)}H${f(x + rx)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x)} ${f(y + h - ry)}` +
    `V${f(y + ry)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + rx)} ${f(y)}Z`
  )
}

/**
 * The glow's share of its lift a third of a point at a time from the edge in, over 7pt: iOS 27.2's glow over gray 128
 * (30 levels added a point in, 17 at 2, 10 at 3, 6 at 4 on a lift of 81 at full) the same on a 44 circle as on a
 * capsule's flat top, so a share of how far below the edge, straight down, not of a blur, which over a round top
 * gathers light from either side as well.
 */
const CLEAR_GLOW = [
  0.478, 0.434, 0.391, 0.362, 0.3, 0.25, 0.21, 0.177, 0.149, 0.125, 0.105, 0.088, 0.074, 0.062, 0.052, 0.043, 0.036, 0.03, 0.025, 0.02, 0.016,
]

/**
 * The clear glass's light as a mask over its box, in bands along the top and the bottom, each the glass less itself
 * moved down (up) by the band's depth, so a band follows the corners round and thins to nothing as the edge turns
 * upright; the parts that fall outside the glass are cut by its corners. `rim`: two thirds of a point full and a point
 * at 0.556; `line`: a third of a point; `glow`: a band every third of a point to 7pt, the shares of `CLEAR_GLOW`.
 */
const clearLightMask = (width: number, height: number, radius: number, kind: "glow" | "rim" | "line" | "side") => {
  const f = (n: number) => +n.toFixed(3)
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  if (kind === "side") {
    // Over a box a point wider on either side, the glass a point in: the glass a third of a point smaller, moved out a
    // point (half) and two thirds (full), outside the glass alone, as a shadow -1px 0 0 -0.33px draws a crescent that
    // thins out before the top and the bottom
    const inner = Math.max(0, r - 0.33)
    const crescents = [
      [1, 0.5],
      [2 / 3, 1],
    ]
      .map(([dx, share]) => [-dx, dx].map((x) => `<path fill-opacity="${share}" d="${roundedPath(1.33 + x, 0.33, width - 0.66, height - 0.66, inner, inner)}"/>`).join(""))
      .join("")
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${f(width + 2)}" height="${f(height)}">` +
      `<clipPath id="o"><path clip-rule="evenodd" d="M-20 -20H${f(width + 22)}V${f(height + 20)}H-20Z${roundedPath(1, 0, width, height, r, r)}"/></clipPath>` +
      `<g clip-path="url(#o)" fill="#fff">${crescents}</g></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  }
  // Each band's depth and its own share, laid over the deeper ones: the glow's from its shares, deepest first
  const bands: [number, number][] =
    kind === "rim"
      ? [
          [1, 0.556],
          [2 / 3, 1],
        ]
      : kind === "line"
        ? [[1 / 3, 1]]
        : CLEAR_GLOW.map((share, index) => [(index + 1) / 3, 1 - (1 - share) / (1 - (CLEAR_GLOW[index + 1] ?? 0))] as [number, number]).reverse()
  // Everything but the glass, moved: within the glass, the band (its corners cut the rest). The moved glass reaches a
  // point past either side (its corners as wide again), as an edge on the mask's own edge lights its first pixel
  const band = `<path id="b" fill="#fff" fill-rule="evenodd" d="M-20 -20H${f(width + 20)}V${f(height + 20)}H-20Z${roundedPath(-1, 0, width + 2, height, r + 1, r)}"/>`
  const body =
    `<defs>${band}</defs>` +
    bands
      .map(([depth, share]) => [depth, -depth].map((dy) => `<use href="#b" y="${f(dy)}" fill-opacity="${f(share)}"/>`).join(""))
      .join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${f(width)}" height="${f(height)}">${body}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/**
 * The web's plain glass drawn as iOS 26's Liquid Glass reads, measured on Maps' capsules (both schemes): a thin dark
 * line down its sides (a shadow offset sideways, which on a capsule's round end fades out toward its top and bottom by
 * itself) over a fainter even ring, so along its top and bottom the line is about a third of the sides' (a glass circle
 * in Maps, Health and Settings, light, @3x: the edge 33% darker than the screen at the sides, 18% at the diagonals,
 * 10–12% at the top and bottom). The side line is a crescent, offset 0.75 and drawn 0.25 in, 0.5 at the sides and
 * gone before the top and bottom, at 28% over 10% all round, as the Back button of Notes on iOS 27 integrates around
 * its edge (within 7 of it in every 45° sector); in dark the crescent alone at 30%, no ring (iOS 27.2's dark capsule
 * over white: 217 and 174 beside it, nothing over its top). Inside, its light as iOS 27.2's 50pt `.glass` capsule draws
 * it (ref-app glass-bands, @3x, down its middle): a rim two pixels deep along its top and its foot that adds some 30
 * levels to what shows (over black 164 on 133, over the grouped gray white), which white over the glass can only hold
 * to, so it is white at 65% (over the grouped gray 253, over black 218 where the old full white read 255); a third
 * pixel at 10%; next to no sheen under it (5% gone in 2.5pt: over black 3 levels at 2pt, where 75% read 207) and a
 * little more over its foot; a dip of 1.6% from 3 to 20pt, deepest at 7-13pt, as iOS's 4 levels under its fill there
 * (over white 249 on 253, over the grouped gray 243 on 247); in light a line round it 25 below the ground over its top
 * and a little darker under its foot, its shadow there; a shadow hardly there (1.5%, iOS's capsule casts one of 2-3
 * levels in both schemes). In dark the rim 4% and 12% (over black 42 levels, iOS's 36 to 42), the sheen 5% over 4pt and
 * the dip 2%. The lens is off: a browser's blur inside a blur sees only the
 * glass's own fill, not what is under it, so the ring would come out whiter than the middle. Each part a token a theme
 * may set (`--mobile-glass-web-lens-filter` turns a lens on).
 */
const WEB_LIQUID = {
  sheen: {
    token: "--mobile-glass-web-sheen",
    light:
      "linear-gradient(to bottom, rgb(255 255 255 / 5%), rgb(255 255 255 / 0) 2.5px), linear-gradient(to top, rgb(255 255 255 / 8%), rgb(255 255 255 / 0) 3px), linear-gradient(to bottom, rgb(0 0 0 / 0) 3px, rgb(0 0 0 / 1.6%) 7px, rgb(0 0 0 / 1.6%) 13px, rgb(0 0 0 / 0) 20px)",
    dark: "linear-gradient(to bottom, rgb(255 255 255 / 5%), rgb(255 255 255 / 0) 4px), linear-gradient(to top, rgb(255 255 255 / 5%), rgb(255 255 255 / 0) 4px), linear-gradient(to bottom, rgb(0 0 0 / 0) 4px, rgb(0 0 0 / 2%) 9px, rgb(0 0 0 / 2%) 15px, rgb(0 0 0 / 0) 22px)",
  },
  // A tinted glass (a chosen filter, a prominent button) is its color with a faint light of its own, as iOS 27.2 draws
  // `.glassEffect(.regular.tint(_:))` and `.glassProminent` (read on the simulator, a black, a blue and a light gray
  // capsule over white, the grouped gray and black): a soft lift of 4% over its top and bottom 5pt
  tintSheen: {
    token: "--mobile-glass-web-tint-sheen",
    light: "linear-gradient(to bottom, rgb(255 255 255 / 4%), rgb(255 255 255 / 0) 5px), linear-gradient(to top, rgb(255 255 255 / 4%), rgb(255 255 255 / 0) 5px)",
    dark: "linear-gradient(to bottom, rgb(255 255 255 / 4%), rgb(255 255 255 / 0) 6px), linear-gradient(to top, rgb(255 255 255 / 4%), rgb(255 255 255 / 0) 6px)",
  },
  shadow: {
    token: "--mobile-glass-web-shadow",
    light:
      "-0.75px 0 0 -0.25px rgb(0 0 0 / 28%), 0.75px 0 0 -0.25px rgb(0 0 0 / 28%), 0 0 0 0.5px rgb(0 0 0 / 10%), 0 6px 16px rgb(0 0 0 / 1.5%), inset 0 0.67px 0 rgb(255 255 255 / 65%), inset 0 1px 0 rgb(255 255 255 / 10%), inset 0 -0.67px 0 rgb(255 255 255 / 65%), inset 0 -1px 0 rgb(255 255 255 / 10%)",
    dark: "-0.75px 0 0 -0.25px rgb(0 0 0 / 30%), 0.75px 0 0 -0.25px rgb(0 0 0 / 30%), 0 6px 16px rgb(0 0 0 / 1.5%), inset 0 0.67px 0 rgb(255 255 255 / 4%), inset 0 1px 0 rgb(255 255 255 / 12%), inset 0 -0.67px 0 rgb(255 255 255 / 4%), inset 0 -1px 0 rgb(255 255 255 / 12%)",
  },
  shadowRaised: {
    token: "--mobile-glass-web-shadow-raised",
    light:
      "-0.75px 0 0 -0.25px rgb(0 0 0 / 28%), 0.75px 0 0 -0.25px rgb(0 0 0 / 28%), 0 0 0 0.5px rgb(0 0 0 / 10%), 0 8px 40px rgb(0 0 0 / 12%), inset 0 0.67px 0 rgb(255 255 255 / 65%), inset 0 1px 0 rgb(255 255 255 / 10%), inset 0 -0.67px 0 rgb(255 255 255 / 65%), inset 0 -1px 0 rgb(255 255 255 / 10%)",
    dark: "-0.75px 0 0 -0.25px rgb(0 0 0 / 30%), 0.75px 0 0 -0.25px rgb(0 0 0 / 30%), 0 8px 40px rgb(0 0 0 / 30%), inset 0 0.67px 0 rgb(255 255 255 / 4%), inset 0 1px 0 rgb(255 255 255 / 12%), inset 0 -0.67px 0 rgb(255 255 255 / 4%), inset 0 -1px 0 rgb(255 255 255 / 12%)",
  },
  // and a thin rim: a light line along its top and bottom edges, white at 25% at the edge, 12% a point in and gone at
  // 1.3pt (two lines of 12%), thinning to nothing at its sides as the edge turns upright, inside a hairline a little
  // darker than the color; a white line would outline a dark tint. Its shadow is the plain glass's
  tintShadow: {
    token: "--mobile-glass-web-tint-shadow",
    light: "0 0 0 0.5px rgb(0 0 0 / 8%), 0 6px 16px rgb(0 0 0 / 1.5%), inset 0 0 0 0.5px rgb(0 0 0 / 12%), inset 0 0.67px 0 rgb(255 255 255 / 12%), inset 0 1.33px 0 rgb(255 255 255 / 12%), inset 0 -0.67px 0 rgb(255 255 255 / 12%), inset 0 -1.33px 0 rgb(255 255 255 / 12%)",
    dark: "0 0 0 0.5px rgb(0 0 0 / 26%), 0 6px 16px rgb(0 0 0 / 20%), inset 0 0 0 0.5px rgb(0 0 0 / 12%), inset 0 0.67px 0 rgb(255 255 255 / 12%), inset 0 1.33px 0 rgb(255 255 255 / 12%), inset 0 -0.67px 0 rgb(255 255 255 / 12%), inset 0 -1.33px 0 rgb(255 255 255 / 12%)",
  },
  tintShadowRaised: {
    token: "--mobile-glass-web-tint-shadow-raised",
    light: "0 0 0 0.5px rgb(0 0 0 / 8%), 0 8px 40px rgb(0 0 0 / 12%), inset 0 0 0 0.5px rgb(0 0 0 / 12%), inset 0 0.67px 0 rgb(255 255 255 / 12%), inset 0 1.33px 0 rgb(255 255 255 / 12%), inset 0 -0.67px 0 rgb(255 255 255 / 12%), inset 0 -1.33px 0 rgb(255 255 255 / 12%)",
    dark: "0 0 0 0.5px rgb(0 0 0 / 26%), 0 8px 40px rgb(0 0 0 / 30%), inset 0 0 0 0.5px rgb(0 0 0 / 12%), inset 0 0.67px 0 rgb(255 255 255 / 12%), inset 0 1.33px 0 rgb(255 255 255 / 12%), inset 0 -0.67px 0 rgb(255 255 255 / 12%), inset 0 -1.33px 0 rgb(255 255 255 / 12%)",
  },
  lens: { token: "--mobile-glass-web-lens-filter", value: "none" },
}

/**
 * The lens: the glass's edge only, fading in over 14 from its sides and 9 from its top and bottom (a small glass keeps
 * a half and a third of its radius), along the glass's own shape. A ring whose hole is the glass's outline drawn
 * smaller, blurred so its inner edge fades; bands across the box would leave a square in a round glass. The outline is
 * the corner radius as the browser draws it, so no larger than half the glass's shorter side (a capsule's 999 is its
 * height's half). A round glass (a bar button, a progress ring) keeps a thin rim of it: a ring as deep as a bar's
 * reads on a small circle as a halo around a darker middle.
 */
const lensMask = (width: number, height: number, radius: number) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  const round = r > 0 && Math.abs(width - height) <= 1 && r >= Math.min(width, height) / 2 - 0.5
  const inline = round ? r / 6 : Math.min(14, r > 0 ? r / 2 : 14)
  const block = round ? r / 8 : Math.min(9, r > 0 ? r / 3 : 9)
  const x = inline / 2
  const y = block / 2
  const w = Math.max(0, width - 2 * x)
  const h = Math.max(0, height - 2 * y)
  const rx = Math.max(0, Math.min(r - x, w / 2))
  const ry = Math.max(0, Math.min(r - y, h / 2))
  const f = (n: number) => +n.toFixed(2)
  const hole =
    `M${f(x + rx)} ${f(y)}H${f(x + w - rx)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w)} ${f(y + ry)}V${f(y + h - ry)}` +
    `A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w - rx)} ${f(y + h)}H${f(x + rx)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x)} ${f(y + h - ry)}` +
    `V${f(y + ry)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + rx)} ${f(y)}Z`
  // The outer edge stands 20 past the box, so the blur fades only the hole's edge; the glass's radius clips the rest
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f(width)}" height="${f(height)}">` +
    `<filter id="e" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="${f(inline / 4)} ${f(block / 4)}"/></filter>` +
    `<path filter="url(#e)" fill-rule="evenodd" d="M-20 -20H${f(width + 20)}V${f(height + 20)}H-20Z${hole}"/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/** The clear glass where its tokens are not set: the kit's gray 153 at 17% over a light blur. */
const CLEAR_FILL = "rgba(153, 153, 153, 0.17)"
const CLEAR_FILTER = "blur(4px) brightness(1.08)"
/** Clear glass with no blur (Reduce Transparency, no blur module): a dark gray, as the clear glass over a dark photo. */
const CLEAR_OPAQUE = "#3a3a3c"
/** The clear glass over a bright color with no blur: a light gray under its dark label. */
const CLEAR_LIGHT_OPAQUE = "#e5e5ea"

/**
 * Android's clear material, drawn by a control itself (Android has no glass): on the web the light blur of the clear
 * glass under its gray (`--mobile-glass-clear-backdrop-filter`), so a line under it (a photo's rim, its edge) goes
 * soft behind the label; with Reduce Transparency the clear glass's dark opaque fill (`bright`, the clear glass over a
 * bright color, a light one under its dark label). Native Android draws the gray
 * alone (no backdrop blur there); iOS takes Glass. Null elsewhere.
 */
export function useAndroidClear(active: boolean, bright = false): ViewStyle | null {
  const theme = useTheme()
  const reduce = useReduceTransparency()
  if (!active || !theme.isAndroid) return null
  if (reduce) {
    return {
      backgroundColor: bright
        ? theme.color("--mobile-glass-clear-light-opaque-background", CLEAR_LIGHT_OPAQUE)
        : theme.color("--mobile-glass-clear-opaque-background", CLEAR_OPAQUE),
    }
  }
  if (Platform.OS !== "web") return null
  const token = theme.token("--mobile-glass-clear-backdrop-filter")
  const filter = typeof token === "string" ? token : CLEAR_FILTER
  return { backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle
}

/** The filter and the shadow of the glass surfaces of the phone layer, by their fill (mobile-materials.css, touch.css). */
const SURFACES: Record<string, { filter: string; shadow: string }> = {
  "--menu-mobile-background": { filter: "--menu-mobile-backdrop-filter", shadow: "--menu-shadow" },
  "--popover-mobile-background": { filter: "--popover-mobile-backdrop-filter", shadow: "--menu-shadow" },
  "--toast-mobile-background": { filter: "--toast-mobile-backdrop-filter", shadow: "--toast-mobile-shadow" },
  "--dialog-alert-background": { filter: "--dialog-alert-backdrop-filter", shadow: "--dialog-alert-shadow" },
}

/**
 * expo-blur's intensity for a CSS blur radius: 5 per px, so the 12px of the bar glass keeps the 60 it was tuned at,
 * the menus' and toasts' 18px take 90 and the alert's 10px 50.
 */
const intensityOf = (radius: number) => Math.max(0, Math.min(100, Math.round(radius * 5)))

/**
 * The glass of iOS 26: native Liquid Glass on iOS 26 and later (expo-glass-effect), a blur under the fill of the
 * Plex UI phone layer elsewhere (`--mobile-glass-*` tokens and each surface's own filter and shadow). Where nothing
 * blurs (no expo-blur, Android) and with Reduce Transparency, the fill stands on an opaque elevated surface: a tint
 * over live content cannot be read (dark glass is white at 12%), and HIG materials turn opaque then. Material 3 has
 * no glass: on Android the components draw their tonal containers instead and do not use this.
 */
/**
 * The opaque surface a glass stands on where nothing blurs (Reduce Transparency; no blur module off the web and
 * off iOS 26's own glass), as `Glass` draws it: null where the glass blurs. A part drawn beside a glass (a tip's
 * arrow) takes it under the glass's fill.
 */
export function useOpaqueGlass(clear = false): string | null {
  const theme = useTheme()
  const reduceTransparency = useReduceTransparency()
  if (liquidGlassModule()) return null
  const web = Platform.OS === "web"
  const module = web || Platform.OS !== "ios" ? null : blurModule()
  if (!reduceTransparency && (web || module != null)) return null
  return clear
    ? theme.color("--mobile-glass-clear-opaque-background", CLEAR_OPAQUE)
    : theme.color("--mobile-surface-elevated-plain-primary", theme.colors.surfaceElevated)
}

export function Glass({
  radius = 0,
  corners,
  elevation = "regular",
  tint,
  interactive,
  clear = false,
  fillToken,
  filterToken,
  filterOpacity,
  shadowToken,
  shadow: ownShadowValue,
  blur,
  refract = false,
  style,
  children,
  ...rest
}: GlassProps) {
  const theme = useTheme()
  // The web lens's mask follows the glass's shape, so it needs the glass's size
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  // The refracting lens is drawn for a size that has held still a moment (a growing glass would draw one each frame)
  const lensReady = refract && Platform.OS === "web" && refractsBackdrop()
  const [lensSize, setLensSize] = useState<{ width: number; height: number } | null>(null)
  useEffect(() => {
    if (!lensReady || size == null) return
    const settle = setTimeout(() => setLensSize(size), REFRACTION_SETTLE)
    return () => clearTimeout(settle)
  }, [lensReady, size])
  const reduceTransparency = useReduceTransparency()
  const overrides = useThemeOverrides()
  const native = liquidGlassModule()
  // On the web, glass a scroller cuts off blurs only the part that shows (visibleBackdrop)
  const { node: backdropNode, clipped: backdropClipped, setLayer: setBackdropLayer, roundClip } = useVisibleBackdrop(Platform.OS === "web" && native == null && !reduceTransparency, radius)
  // The corners are physical. iOS 26's GlassView reads them so; a View on a phone in a right-to-left layout that swaps
  // left and right reads `left` as the start edge, so they turn there
  const swapped = native == null && Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  const shape: ViewStyle = {
    borderRadius: radius,
    borderTopLeftRadius: swapped ? corners?.topRight : corners?.topLeft,
    borderTopRightRadius: swapped ? corners?.topLeft : corners?.topRight,
    borderBottomRightRadius: swapped ? corners?.bottomLeft : corners?.bottomRight,
    borderBottomLeftRadius: swapped ? corners?.bottomRight : corners?.bottomLeft,
    borderCurve: "continuous",
  }
  const surface = fillToken ? SURFACES[fillToken] : undefined
  const shadow = ownShadowValue ?? theme.token(shadowToken ?? surface?.shadow ?? (clear ? "--mobile-glass-clear-shadow" : elevation === "raised" ? "--mobile-glass-shadow-raised" : "--mobile-glass-shadow"))
  const boxShadow = typeof shadow === "string" ? shadow : undefined
  // iOS 26's own glass turns frostier by itself with Reduce Transparency
  if (native) {
    // A glass whose corners move (a menu's drop) is drawn by an Animated GlassView
    const glass = hasAnimatedRadius(style) ? animatedGlassModule(native) : native
    return (
      <glass.GlassView
        {...rest}
        glassEffectStyle={clear ? "clear" : "regular"}
        colorScheme={theme.scheme}
        tintColor={tint}
        isInteractive={interactive}
        style={[shape, style]}
      >
        {children}
      </glass.GlassView>
    )
  }
  const web = Platform.OS === "web"
  const fillName = fillToken ?? (clear ? "--mobile-glass-clear-background" : "--mobile-glass-background")
  const filterName = filterToken ?? surface?.filter ?? (clear ? "--mobile-glass-clear-backdrop-filter" : "--mobile-glass-backdrop-filter")
  const webGlass = web && !theme.isAndroid ? WEB_GLASS[fillName] : undefined
  const webFill = webGlass != null && tint == null && overrides?.[fillName] == null
  // Glass with a fill of its own and the plain glass's filter (the large segmented control) takes the plain glass's
  // tone on the web, so a brand's --mobile-glass-web-backdrop-filter reaches it too
  const plainFilter = web && !theme.isAndroid && webGlass == null && filterToken == null && filterName === "--mobile-glass-backdrop-filter" && overrides?.[filterName] == null
  const webFiltered = (webGlass != null && filterToken == null && overrides?.[filterName] == null) || plainFilter
  const webFilter = webGlass ?? WEB_GLASS["--mobile-glass-background"]
  const fill = tint ?? (webFill ? theme.color(webGlass.fill, theme.scheme === "dark" ? webGlass.dark : webGlass.light) : theme.color(fillName, clear ? CLEAR_FILL : undefined))
  const filterValue = webFiltered
    ? (theme.token(webFilter.filter) ?? (theme.scheme === "dark" ? webFilter.filterDark : webFilter.filterLight))
    : theme.token(filterName)
  const filter = blur != null ? `blur(${blur}px)` : typeof filterValue === "string" ? filterValue : clear ? CLEAR_FILTER : "blur(12px)"
  // The tone over the blur (a menu's at night): its own token, else the kit's, unless a theme set the filter (its glass then
  // is its filter alone)
  const toneToken = webFiltered && webGlass?.tone != null ? theme.token(webGlass.tone) : undefined
  const tone =
    !webFiltered || webGlass?.tone == null
      ? []
      : toneLayers(typeof toneToken === "string" ? toneToken : theme.token(webGlass.filter) != null ? "none" : theme.scheme === "dark" ? webGlass.toneDark : webGlass.toneLight)
  const module = web || Platform.OS !== "ios" ? null : blurModule()
  const opaque = reduceTransparency || (!web && module == null)
  if (web && !opaque) {
    // The plain glass (bars, bar buttons, the tab bar, the large segmented control) reads as Liquid Glass with its rim
    // and lens; a menu is clear glass of its own tone (WEB_GLASS), toasts and alerts keep their frosted panels
    const liquid =
      !theme.isAndroid && (fillName === "--mobile-glass-background" || fillName === "--mobile-glass-background-active" || fillName === "--segmented-control-mobile-glass-background" || plainFilter)
    const scheme = theme.scheme === "dark" ? "dark" : "light"
    const own = (part: { token: string; light: string; dark: string }) => {
      const value = theme.token(part.token)
      return typeof value === "string" ? value : part[scheme]
    }
    const ownShadow = shadowToken == null && surface == null && overrides?.["--mobile-glass-shadow"] == null && overrides?.["--mobile-glass-shadow-raised"] == null
    // Clear glass (iOS's, not Android's gray) takes iOS 27.2's light: its rim and glow added, its sides' dark lines
    const clearLight = clear && webGlass != null
    const clearToken = (part: { token: string; value: string }) => {
      const value = theme.token(part.token)
      return typeof value === "string" ? value : part.value
    }
    const clearShadow = clearLight && shadowToken == null && overrides?.["--mobile-glass-clear-shadow"] == null ? clearToken(WEB_CLEAR.shadow) : boxShadow
    const lightToken = theme.token(WEB_CLEAR.light)
    // Under a clip with round corners (a sheet's top, a card) Chromium draws a backdrop filter with a mask as a flat gray
    // square, the glass's fill and corners lost: there clear glass draws no light, its sides a shadow, and blurs on itself
    const light = clearLight && !roundClip && !(typeof lightToken === "string" && lightToken.trim() === "none")
    // The side lines from what is under them, unless a theme sets the clear glass's shadow
    const ownSides = light && clearShadow === WEB_CLEAR.shadow.value && typeof theme.token(WEB_CLEAR.shadow.token) !== "string"
    // A see-through tint (a popover's own surface) is the plain glass, with its own shadow
    const tinted = tint != null && tint !== "transparent"
    const liquidShadow =
      liquid && ownShadow
        ? own(tinted ? (elevation === "raised" ? WEB_LIQUID.tintShadowRaised : WEB_LIQUID.tintShadow) : elevation === "raised" ? WEB_LIQUID.shadowRaised : WEB_LIQUID.shadow)
        : boxShadow
    // A see-through tint takes no bands
    const sheen = !liquid || tint === "transparent" ? undefined : own(tinted ? WEB_LIQUID.tintSheen : WEB_LIQUID.sheen)
    const lensToken = theme.token(WEB_LIQUID.lens.token)
    const lensFilter = typeof lensToken === "string" ? lensToken : WEB_LIQUID.lens.value
    const mask = size != null && size.width > 0 && size.height > 0 ? lensMask(size.width, size.height, radius) : undefined
    // A panel (a menu, a popover, a toast, an alert, a tip) blurs to its edge; a control's glass keeps one layer
    if (surface != null && !liquid) {
      return (
        <EdgeGlass {...rest} node={backdropNode} clipped={backdropClipped} setLayer={setBackdropLayer} shape={shape} filter={filter} tone={tone} fill={fill} shadow={liquidShadow} style={style}>
          {children}
        </EdgeGlass>
      )
    }
    // Clear glass draws its blur and its fill in a layer of its own, so its light, a layer beside it, adds itself to what
    // the glass shows: inside the blurred element the light would add itself to the glass's fill alone (the blur's
    // element is a group of its own), lighting black more than a gray, where iOS lights a gray more. A glass that fades
    // keeps the blur on itself (an element under an opacity leaves a blur inside it nothing to blur)
    const flatStyle = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>
    const layered = clearLight && !roundClip && !backdropClipped && !("opacity" in flatStyle)
    // Under a clip with round corners clear glass blurs in a plain layer of its own, unmasked and as wide as the glass, so
    // the blur keeps its own opacity (a prominent glass's backdrop opacity) while its fill and children do not fade
    const flatLayer = clearLight && roundClip && !backdropClipped && !("opacity" in flatStyle)
    const blurred = !backdropClipped && !layered && !flatLayer
    // Fade the filtering element itself: opacity on its parent would stop it reading the backdrop.
    const filterFade = filterOpacity == null ? null : { opacity: Math.max(0, Math.min(1, filterOpacity)) }
    // A caller's own filter (none among them) is the blur layer's, as EdgeGlass takes it
    const layerFilter = (flatStyle.backdropFilter as string | undefined) ?? (flatStyle.WebkitBackdropFilter as string | undefined) ?? filter
    const clearEdge = Math.ceil(3 * Number(/blur\(\s*([\d.]+)px\s*\)/.exec(layerFilter)?.[1] ?? 4))
    // The side lines, over the blur rather than under it (a shadow of the glass itself would be blurred into its sides)
    // A caller's own shadow (set, not a key left undefined) takes the sides' place
    const callerShadow = flatStyle.boxShadow as string | undefined
    const sides = ownSides && (layered || backdropClipped) && callerShadow == null
    const layeredShadow = layered && !sides ? (callerShadow ?? clearShadow) : undefined
    // A glass that clips its children (a button's) clips them in a layer of their own, which takes their layout, so the
    // side lines outside it show: the glass itself clips nothing
    const overflow = flatStyle.overflow as ViewStyle["overflow"]
    const clipsChildren = sides && overflow != null && overflow !== "visible"
    const outerStyle = clipsChildren ? Object.fromEntries(Object.entries(flatStyle).filter(([key]) => key !== "overflow" && !CONTENT_KEYS.has(key))) : null
    const contentStyle = clipsChildren ? { ...Object.fromEntries(Object.entries(flatStyle).filter(([key]) => CONTENT_KEYS.has(key) || RADIUS_KEYS.includes(key))), overflow } : null
    // The light follows the corners the glass shows, a caller's own as well
    const lightRadius = typeof flatStyle.borderRadius === "number" ? flatStyle.borderRadius : radius
    // The lens bends the blurred backdrop at the rim (after the blur, so what it brings in from past the edge is as
    // soft as the rest), once the glass's size has held still; while it changes, the frost alone. Clear glass bends as
    // the plain glass does (iOS 27.2's .clear): in its own blur layer, wider than it, at the glass's rim inside it
    const bends =
      refract && (liquid || clearLight) && (blurred || ((layered || flatLayer) && layerFilter.trim() !== "none")) && corners == null && lensReady && theme.token(REFRACTION_TOKEN) !== "none"
    const settled = lensSize != null && lensSize.width === size?.width && lensSize.height === size?.height
    const lens = bends && settled ? refractionFilter(lensSize.width, lensSize.height, lightRadius, {}, layered ? clearEdge : 0) : null
    const glassFilter = lens != null && blurred ? `${filter} ${lens}` : filter
    // The lens in clear glass's own blur layer: the wide masked one, or under a round clip the plain one as wide as it
    const clearFilter = lens != null && (layered || flatLayer) ? `${layerFilter} ${lens}` : layerFilter
    // An Animated.View, so a panel can move its own glass (a transform above the blur would stop it)
    return (
      <Animated.View
        {...rest}
        ref={backdropNode as never}
        onLayout={
          refract && lensReady
            ? (event: LayoutChangeEvent) => {
                rest.onLayout?.(event)
                const { width, height } = event.nativeEvent.layout
                if (size?.width !== width || size?.height !== height) setSize({ width, height })
              }
            : rest.onLayout
        }
        style={[
          shape,
          { backgroundColor: blurred ? fill : "transparent", boxShadow: clear ? (sides ? "none" : clearShadow) : liquidShadow },
          (blurred ? { backdropFilter: glassFilter, WebkitBackdropFilter: glassFilter, backgroundImage: sheen, ...WEBKIT_LAYER } : null) as unknown as ViewStyle,
          clipsChildren ? (outerStyle as ViewStyle) : style,
          (layered ? { backgroundColor: "transparent", boxShadow: "none", backdropFilter: "none", WebkitBackdropFilter: "none" } : null) as unknown as ViewStyle,
          (flatLayer ? { backgroundColor: "transparent", backdropFilter: "none", WebkitBackdropFilter: "none" } : null) as unknown as ViewStyle,
        ]}
      >
        {layered ? (
          // The blur a layer three blur radii wider than the glass, cut back to its shape: Chrome blurs thinly near a
          // blurring element's edge, and the light over it read what was under the glass there, not the glass (an
          // empty capsule over black lit at its top, all but unlit at its bottom); Safari does not (EdgeGlass)
          <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, shape, radiiOf(style), edgeStyles.clip]}>
            <View
              style={[
                { position: "absolute", top: -clearEdge, left: -clearEdge, right: -clearEdge, bottom: -clearEdge },
                { backdropFilter: clearFilter, WebkitBackdropFilter: clearFilter, ...WEBKIT_LAYER } as ViewStyle,
                cornerMask(cornersOf(shape, radiiOf(style)), clearEdge),
                filterFade,
              ]}
            />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: (flatStyle.backgroundColor as string | undefined) ?? fill }]} />
          </View>
        ) : null}
        {flatLayer ? (
          <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, shape, radiiOf(style)]}>
            <View style={[StyleSheet.absoluteFill, shape, radiiOf(style), { backdropFilter: clearFilter, WebkitBackdropFilter: clearFilter, ...WEBKIT_LAYER } as ViewStyle, filterFade]} />
            <View style={[StyleSheet.absoluteFill, shape, radiiOf(style), { backgroundColor: (flatStyle.backgroundColor as string | undefined) ?? fill }]} />
          </View>
        ) : null}
        {backdropClipped ? (
          <>
            {/* Cut off by a scroller: the blur over the part that shows, the fill over the whole glass */}
            <View ref={setBackdropLayer as never} pointerEvents="none" aria-hidden style={[{ position: "absolute", backdropFilter: filter, WebkitBackdropFilter: filter, ...WEBKIT_LAYER } as ViewStyle, filterFade]} />
            <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, shape, { backgroundColor: fill, backgroundImage: sheen } as ViewStyle]} />
          </>
        ) : null}
        {light && (layered || backdropClipped)
          ? (sides ? (["glow", "rim", "line", "side"] as const) : (["glow", "rim", "line"] as const)).map((kind) => {
              const mask = size != null && size.width > 0 && size.height > 0 ? clearLightMask(size.width, size.height, lightRadius, kind) : undefined
              return (
                <Animated.View
                  key={kind}
                  pointerEvents="none"
                  aria-hidden
                  onLayout={
                    kind === "glow"
                      ? (event) => {
                          const { width, height } = event.nativeEvent.layout
                          if (size?.width !== width || size?.height !== height) setSize({ width, height })
                        }
                      : undefined
                  }
                  style={[
                    StyleSheet.absoluteFill,
                    // The sides' layer a point wider than the glass either side, its mask drawing them outside it
                    kind === "side" ? { left: -1, right: -1 } : [shape, radiiOf(style)],
                    // Until the glass has a size, no light: unmasked it would light the whole glass
                    mask == null
                      ? { opacity: 0 }
                      : ({
                          backdropFilter: WEB_CLEAR[kind],
                          WebkitBackdropFilter: WEB_CLEAR[kind],
                          maskImage: mask,
                          WebkitMaskImage: mask,
                          maskSize: "100% 100%",
                          WebkitMaskSize: "100% 100%",
                        } as ViewStyle),
                  ]}
                />
              )
            })
          : null}
        {layeredShadow && layeredShadow !== "none" ? (
          <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, shape, radiiOf(style), { boxShadow: layeredShadow } as ViewStyle]} />
        ) : null}
        {liquid && lensFilter !== "none" && !backdropClipped && !roundClip ? (
          <View
            pointerEvents="none"
            aria-hidden
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout
              if (size?.width !== width || size?.height !== height) setSize({ width, height })
            }}
            style={[
              StyleSheet.absoluteFill,
              shape,
              // Until the glass has a size, no lens: a lens unmasked would blur the whole glass
              mask == null
                ? null
                : ({ backdropFilter: lensFilter, WebkitBackdropFilter: lensFilter, maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as ViewStyle),
            ]}
          />
        ) : null}
        {clipsChildren ? <View style={[edgeStyles.content, shape, contentStyle as ViewStyle]}>{children}</View> : children}
      </Animated.View>
    )
  }
  const radiusPx = Number(/blur\(\s*([\d.]+)px\s*\)/.exec(filter)?.[1] ?? 12)
  // A caller's corners (a menu's drop, which moves) cut the blur and the fill as they round the glass
  const flatStyle = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>
  const ownRadii: Record<string, unknown> = {}
  for (const key of RADIUS_KEYS) if (key in flatStyle) ownRadii[key] = flatStyle[key]
  return (
    // An Animated.View as the web's glass is, so a panel's animated style reaches the opaque glass as well
    <Animated.View {...rest} style={[shape, { boxShadow }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, shape, ownRadii as ViewStyle, { overflow: "hidden" }]} pointerEvents="none">
        {opaque ? (
          // Clear glass carries a light label over a photo or a color: opaque, it stands on a dark gray so the label reads
          <View style={[StyleSheet.absoluteFill, { backgroundColor: clear ? theme.color("--mobile-glass-clear-opaque-background", CLEAR_OPAQUE) : theme.color("--mobile-surface-elevated-plain-primary", theme.colors.surfaceElevated) }]} />
        ) : module ? (
          <module.BlurView
            intensity={intensityOf(radiusPx)}
            tint={clear ? "systemUltraThinMaterial" : theme.scheme === "dark" ? "systemChromeMaterialDark" : "systemChromeMaterialLight"}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      </Animated.View>
      {children}
    </Animated.View>
  )
}

/** The corner radii a style sets, as they are (numbers or Animated values). */
function radiiOf(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>
  const radii: Record<string, unknown> = {}
  for (const key of RADIUS_KEYS) if (key in flat) radii[key] = flat[key]
  return radii as ViewStyle
}

/** A style whose corner radius is an Animated value. */
function hasAnimatedRadius(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>
  return RADIUS_KEYS.some((key) => typeof (flat[key] as { __getValue?: unknown } | null)?.__getValue === "function")
}

const animatedGlassModules = new WeakMap<object, unknown>()
/** iOS 26's glass module with its GlassView as an Animated component, made once. */
function animatedGlassModule<T extends { GlassView: object }>(module: T): T {
  let animated = animatedGlassModules.get(module) as T | undefined
  if (animated == null) {
    animated = { ...module, GlassView: Animated.createAnimatedComponent(module.GlassView as never) }
    animatedGlassModules.set(module, animated)
  }
  return animated
}

/** The style keys that lay out a glass's children, which a fading glass hands to its children's own layer (EdgeGlass). */
const CONTENT_KEYS = new Set([
  "flexDirection",
  "flexWrap",
  "justifyContent",
  "alignItems",
  "alignContent",
  "gap",
  "rowGap",
  "columnGap",
  "padding",
  "paddingTop",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingStart",
  "paddingEnd",
  "paddingHorizontal",
  "paddingVertical",
  "paddingBlock",
  "paddingBlockStart",
  "paddingBlockEnd",
  "paddingInline",
  "paddingInlineStart",
  "paddingInlineEnd",
])

/** The style keys the glass's layers take from a caller in place of the glass's own (EdgeGlass). */
/**
 * A blur's own compositing layer on the web: Safari draws a backdrop filter inside a scroller that it scrolls on its
 * own thread (a pager of photos swiped by a finger or a trackpad) as a flat fill while the scroll runs, the blur back
 * only at rest; a layer of its own keeps it. The glass's own transform, if it has one, comes after and stands.
 */
const WEBKIT_LAYER = { transform: [{ translateZ: 0 }] }

const LAYER_KEYS = new Set(["backgroundColor", "boxShadow", "backdropFilter", "WebkitBackdropFilter"])
const RADIUS_KEYS = [
  "borderRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
  "borderTopStartRadius",
  "borderTopEndRadius",
  "borderBottomStartRadius",
  "borderBottomEndRadius",
]

type EdgeGlassProps = ViewProps & {
  node: unknown
  /** Cut off by a scroller: the blur over the part that shows only (visibleBackdrop) */
  clipped: boolean
  setLayer: (node: never) => void
  shape: ViewStyle
  filter: string
  /** The tone's layers over the blur (MENU_GLASS.toneDark), under the fill */
  tone: ToneLayer[]
  fill: string
  shadow: string | undefined
  style?: StyleProp<ViewStyle>
}

/**
 * A browser's panel glass (a menu, a popover, a toast, an alert): its blur a layer three blur radii wider than the
 * glass on every side, cut back to the glass's shape. Chrome blurs a backdrop thinly within about two radii of the
 * filtered element's edge (what is under it leaks there: a row's words read through a menu's right and bottom edges),
 * Safari does not; the wider layer takes what lies past the edge into the blur, as iOS's glass does. The fill lies over
 * the blur (and the blur's tone, its layers each shown through a mask) and the shadow over the fill. A glass's opacity (a menu fading in) goes to each layer and to the children,
 * not to the glass: an ancestor at an opacity under 1 is a backdrop root, which would leave the blur nothing to read.
 * A glass a scroller cuts off blurs the part that shows (visibleBackdrop) in the same tree, so its children keep their
 * state as it scrolls in and out.
 */
function EdgeGlass({ node, clipped, setLayer, shape: ownShape, filter: ownFilter, tone: ownTone, fill: ownFill, shadow: ownShadow, style, children, ...rest }: EdgeGlassProps) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>
  // A caller's own fill, shadow, filter and corners (a popover's style) are the layers' as they were the glass's
  const fill = (flat.backgroundColor as string | undefined) ?? ownFill
  const shadow = "boxShadow" in flat ? (flat.boxShadow as string | undefined) : ownShadow
  const ownFilterSet = flat.backdropFilter != null || flat.WebkitBackdropFilter != null
  const filter = (flat.backdropFilter as string | undefined) ?? (flat.WebkitBackdropFilter as string | undefined) ?? ownFilter
  // A caller's own filter is its glass, with no tone over it
  const tone = ownFilterSet ? [] : ownTone
  const radii: Record<string, unknown> = {}
  for (const key of RADIUS_KEYS) if (key in flat) radii[key] = flat[key]
  const shape = [ownShape, radii as ViewStyle]
  const edge = Math.ceil(3 * Number(/blur\(\s*([\d.]+)px\s*\)/.exec(filter)?.[1] ?? 12))
  // Decided by the key, not its value, so a glass that fades keeps one tree (an alert's children keep their state)
  const fades = "opacity" in flat
  const fade = fades ? ({ opacity: flat.opacity } as ViewStyle) : null
  const box: Record<string, unknown> = {}
  const content: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(flat)) {
    if (key === "opacity" || LAYER_KEYS.has(key)) continue
    if (fades && children != null && CONTENT_KEYS.has(key)) content[key] = value
    else box[key] = value
  }
  const out = -edge
  const blur = filter === "none" ? null : ({ backdropFilter: filter, WebkitBackdropFilter: filter, ...WEBKIT_LAYER } as ViewStyle)
  // Each layer keeps the glass's corners itself (cornerMask), with no clip around them: Chrome draws no backdrop filter
  // under an ancestor's overflow cut by elliptical corners (a menu's drop growing into its panel, "31% / 30%": no blur
  // until it settled on its round 34), and in an iframe it drew one over the whole box a rounded overflow cut. A blur
  // reaches past the edge while the corners are numbers; corners of a share of the glass (the drop's) would not come
  // back to the glass's inside the wider layer, so it keeps to the glass then
  const corners = cornersOf(...shape)
  const reach = Object.values(corners).every((value) => typeof value === "number")
  return (
    <Animated.View {...rest} ref={node as never} style={[ownShape, box as ViewStyle]}>
      <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, ...shape, clipped ? edgeStyles.clip : null]}>
        {clipped ? (
          <Animated.View ref={setLayer as never} style={[{ position: "absolute" }, blur, fade]} />
        ) : reach ? (
          <Animated.View style={[{ position: "absolute", top: out, left: out, right: out, bottom: out }, blur, blur ? cornerMask(corners, edge) : null, fade]} />
        ) : (
          <Animated.View style={[StyleSheet.absoluteFill, blur, blur ? cornerMask(corners) : null, fade]} />
        )}
        {tone.map((layer, index) => (
          <Animated.View
            key={index}
            style={[
              StyleSheet.absoluteFill,
              { backdropFilter: layer.filter, WebkitBackdropFilter: layer.filter, ...WEBKIT_LAYER } as ViewStyle,
              cornerMask(corners),
              toneMask(layer.alpha, fades ? flat.opacity : undefined),
            ]}
          />
        ))}
        <Animated.View style={[StyleSheet.absoluteFill, corners as ViewStyle, { backgroundColor: fill }, fade]} />
      </Animated.View>
      {shadow && shadow !== "none" ? <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, ...shape, { boxShadow: shadow } as ViewStyle, fade]} /> : null}
      {fades && children != null ? <Animated.View style={[edgeStyles.content, content as ViewStyle, fade]}>{children}</Animated.View> : children}
    </Animated.View>
  )
}

const edgeStyles = StyleSheet.create({
  clip: { overflow: "hidden" },
  // The children's layer fills the glass, as the children stood in it
  content: { flexGrow: 1, flexShrink: 1, alignSelf: "stretch", minWidth: 0, minHeight: 0 },
})
