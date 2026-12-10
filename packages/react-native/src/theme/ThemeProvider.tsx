import { createTokenResolver, tokenLayers, type TokenResolver, type TokenContext } from "@plexui/styles/tokens"
import { PLATFORM_LENGTHS } from "./platformLengths"
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react"
import { AccessibilityInfo, PixelRatio, Platform, type TextStyle, useColorScheme, useWindowDimensions } from "react-native"
import { normalizeCssColor } from "./cssColor"
import { materialColors } from "./material"
import type { BrandTheme, ButtonShape, ColorScheme, FontFamilies, FontWeightName, PlatformStyle, SelectionColor, Theme, ThemeColors } from "./types"
import { DYNAMIC_TYPE_SCALES, textSizeAt, type DynamicTypeSize } from "./typography"

export type ThemeProviderProps = {
  /** `"system"` follows the device. A nested ThemeProvider takes its parent's. @default "system" */
  scheme?: ColorScheme | "system"
  /**
   * The interface the components draw: iOS 26 or Material 3. Defaults to the parent ThemeProvider's, else to the
   * device (`Platform.OS`); a browser (react-native-web) draws iOS unless told otherwise, so a web demo of an app can
   * switch between the two.
   */
  platform?: PlatformStyle
  /**
   * The on color of every Switch, Checkbox and RadioGroup (and a Select's choices) that sets none of its own.
   * `"primary"` is the Plex primary, the ink, as on the web. `"accent"` is each platform's own: on iOS a switch turns
   * the system green and a checkbox or a checkmark the accent, the iOS tint; on Android all of them take the accent.
   * Pass `Platform.select` for a different one per platform. A nested ThemeProvider takes its parent's.
   * @default "primary" on iOS, "accent" on Android (as the web's Android look)
   */
  selectionColor?: SelectionColor
  /**
   * The shape of every Android Button with words that sets none of its own (`shape` or `pill`): `square`, Telegram's
   * main button with 8dp corners, or `round`, a pill as Telegram's pill buttons, so an app chooses pills once. Icon
   * buttons, ghost buttons and a bar's buttons stay round, and iOS's buttons are capsules anyway. A nested
   * ThemeProvider takes its parent's. @default "square"
   */
  buttonShape?: ButtonShape
  /**
   * The product's brand: colors, faces and radii over the Plex UI defaults. A nested ThemeProvider keeps its
   * parent's brand and lays its own over it; `null` draws its subtree in Plex UI's own colors and radii, not the
   * parent's brand (a stand-in for a system prompt, which is in the system's colors, never the app's). Faces stay.
   */
  brand?: BrandTheme | null
  /**
   * Faces of the kit (a nested ThemeProvider takes its parent's). Without them the platform's own face is used; see
   * `interFonts` and `robotoFonts`. Faces per drawn platform, `{ ios, android }`, take the one of `platform`: the
   * Material 3 look in a browser on a Mac would otherwise draw in SF, the browser's system face, not Roboto.
   */
  fonts?: FontFamilies | PlatformFonts
  /**
   * The width the phone layer is laid out for, in place of the window's: a phone drawn in a frame inside a wider window
   * (a gallery, a review page) sets the frame's width, 402 for an iPhone 17 Pro.
   */
  viewportWidth?: number
  /**
   * The text size the kit's text is drawn at: an iOS Dynamic Type size by name (`"accessibility2"`), or a factor, as
   * Android's font scale (1.3). Text, headings, field and button labels grow by it as on a phone, their line heights
   * with them, and a part that holds words in a height of its own grows so nothing clips; a bar's words keep their size,
   * as iOS's and Telegram's bars keep theirs, and a large title grows. A browser never follows a system text size, so a
   * web demo sets it to show the larger sizes; on a phone React Native grows all text by the system's size on top, the
   * heights as before. A nested ThemeProvider takes its parent's. @default 1 (`"large"`, iOS's default)
   */
  textScale?: number | DynamicTypeSize
  children?: ReactNode
}

/**
 * The family names `@expo-google-fonts/inter` registers, for `fonts`: Inter is the face of Plex UI on every platform.
 *
 * ```tsx
 * const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })
 * <ThemeProvider fonts={interFonts}>
 * ```
 */
export const interFonts: FontFamilies = {
  sans: { regular: "Inter_400Regular", medium: "Inter_500Medium", semibold: "Inter_600SemiBold", bold: "Inter_700Bold" },
}

/**
 * The family names `@expo-google-fonts/roboto` registers, for `fonts`: the face of Material 3. An Android device has
 * Roboto as its system face already; the web needs it loaded, for the Android look in a browser.
 *
 * ```tsx
 * const [loaded] = useFonts({ Roboto_400Regular, Roboto_500Medium, Roboto_600SemiBold, Roboto_700Bold })
 * <ThemeProvider platform={platform} fonts={{ android: robotoFonts }}>
 * ```
 */
export const robotoFonts: FontFamilies = {
  sans: { regular: "Roboto_400Regular", medium: "Roboto_500Medium", semibold: "Roboto_600SemiBold", bold: "Roboto_700Bold" },
}

/** Faces for each drawn platform: iOS (the system face when left out) and Android. */
export type PlatformFonts = { ios?: FontFamilies; android?: FontFamilies }

const isPlatformFonts = (fonts: FontFamilies | PlatformFonts): fonts is PlatformFonts => "ios" in fonts || "android" in fonts

const ThemeContext = createContext<Theme | null>(null)

/** What a ThemeProvider was given, for a ThemeProvider nested in it to start from. */
type ThemeSettings = {
  scheme: ColorScheme | "system"
  platform: PlatformStyle
  selectionColor: SelectionColor | undefined
  buttonShape: ButtonShape | undefined
  overrides: Record<string, string> | undefined
  fonts: FontFamilies | undefined
  viewportWidth: number | undefined
  textScale: number | undefined
  /** The cards' color a part on a surface of its own gives (a grouped sheet's), for the scheme and platform it is for */
  groupedSurface?: { color: string; scheme: ColorScheme; platform: PlatformStyle }
}
const ThemeSettingsContext = createContext<ThemeSettings | null>(null)

// On the web (react-native-web) a family the app sets (Inter's variable font in the docs) takes the Plex UI tokens' SF
// strokes, Medium 510 and Semibold 590 (touch.css); a device's system font takes the named weights
const WEIGHTS: Record<FontWeightName, TextStyle["fontWeight"]> =
  Platform.OS === "web"
    ? { regular: "400", medium: "510" as TextStyle["fontWeight"], semibold: "590" as TextStyle["fontWeight"], bold: "700" }
    : { regular: "400", medium: "500", semibold: "600", bold: "700" }
// The web's system font (react-native-web's own stack, or a family that names the system's: -apple-system, system-ui):
// a browser has only its 500 and 600 there and draws 510 and 590 as a synthesized bold (Chromium, Safari on an iPhone:
// 590 heavier than 700), so Medium is 500 and Semibold 600
const SYSTEM_WEIGHTS: Record<FontWeightName, TextStyle["fontWeight"]> =
  Platform.OS === "web" ? { ...WEIGHTS, medium: "500", semibold: "600" } : WEIGHTS

/** Whether a font family starts with the system's face (`-apple-system, system-ui, sans-serif`), not an app's own. */
const isSystemFamily = (family: string) => /^\s*["']?(-apple-system|system-ui|BlinkMacSystemFont|ui-sans-serif|SF Pro|sans-serif)\b/i.test(family)

/** The platform a ThemeProvider draws by default. */
export function defaultPlatform(): PlatformStyle {
  return Platform.OS === "android" ? "android" : "ios"
}

// Reduce Motion is asked of the system once, for every provider, and its answer kept: a provider that mounts later (a
// nested one, a screen's) has it on its first frame, where a start is decided (a ring's, a fade's), rather than motion
// on until its own answer comes
let reduceMotion = false
let reduceMotionAsked = false
const reduceMotionListeners = new Set<() => void>()
const setReduceMotion = (value: boolean) => {
  if (value === reduceMotion) return
  reduceMotion = value
  reduceMotionListeners.forEach((listener) => listener())
}
function subscribeReduceMotion(listener: () => void) {
  reduceMotionListeners.add(listener)
  if (!reduceMotionAsked) {
    reduceMotionAsked = true
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(setReduceMotion)
      .catch(() => {})
    AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduceMotion)
  }
  return () => {
    reduceMotionListeners.delete(listener)
  }
}
const readReduceMotion = () => reduceMotion
const noReduceMotion = () => false

function useReducedMotion() {
  return useSyncExternalStore(subscribeReduceMotion, readReduceMotion, noReduceMotion)
}

/** The token a brand color names: `accent` and `onAccent` by their names, any other by the token's name. */
const brandToken = (name: string) =>
  name === "accent" ? "--color-accent" : name === "onAccent" ? "--color-text-accent-solid" : name.startsWith("--") ? name : `--${name}`

function brandOverrides(brand: BrandTheme | undefined): Record<string, string> | undefined {
  if (!brand) return undefined
  const out: Record<string, string> = {}
  // Colors in a syntax the resolver does not read (hsl(), oklch(), a name) are written as hex or rgba first
  for (const [name, value] of Object.entries(brand.colors ?? {})) {
    if (value === undefined) continue
    out[brandToken(name)] = normalizeCssColor(value)
  }
  for (const [name, value] of Object.entries(brand.radius ?? {})) {
    if (value !== undefined) out[`--radius-${name}`] = `${value}px`
  }
  for (const [name, value] of Object.entries(brand.tokens ?? {})) out[name] = normalizeCssColor(value)
  return Object.keys(out).length ? out : undefined
}

const isDev = () => typeof __DEV__ !== "undefined" && __DEV__

/** In development, a brand color that resolves to no color is named, rather than drawn as transparent. */
function warnUnresolvedColors(brand: BrandTheme | undefined, resolver: TokenResolver) {
  if (!brand?.colors || !isDev()) return
  for (const [name, value] of Object.entries(brand.colors)) {
    if (value === undefined) continue
    const token = brandToken(name)
    const resolved = [resolver.get(token, "light"), resolver.get(token, "dark")]
    if (resolved.some((color) => typeof color !== "string" || !(color.startsWith("#") || color.startsWith("rgba")))) {
      console.warn(`@plexui/react-native: the brand color ${name} (${JSON.stringify(value)}) does not resolve to a color; it draws as transparent.`)
    }
  }
}

/**
 * A face's ascent, descent, cap height and x-height, in em: the line box sets it by the first two, its capitals start
 * under the top, its lower-case letters stand the x-height tall.
 */
type FaceMetrics = readonly [ascent: number, descent: number, capHeight: number, xHeight: number]
/**
 * SF Pro's, iOS's face, as UIKit sets it (17pt: ascender 16.18, descender 4.1, cap height 11.98); a browser on a Mac
 * draws the system face by the Mac's own tables, a taller ascent and a shorter descent (as the browser measures it).
 */
const SF_METRICS: FaceMetrics = Platform.OS === "web" ? [1980 / 2048, 432 / 2048, 1443 / 2048, 1078 / 2048] : [1950 / 2048, 494 / 2048, 1443 / 2048, 1078 / 2048]
/** Roboto's (Android's face), from its tables. */
const ROBOTO_METRICS: FaceMetrics = [1900 / 2048, 500 / 2048, 1456 / 2048, 1082 / 2048]
/** Inter's (Plex UI's face), from its tables. */
const INTER_METRICS: FaceMetrics = [2728 / 2816, 680 / 2816, 2048 / 2816, 1536 / 2816]
/** react-native-web's System face: the stack a Text without a family draws in. */
const WEB_SYSTEM_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

type WebMeasure = { fontBoundingBoxAscent?: number; fontBoundingBoxDescent?: number; actualBoundingBoxAscent?: number }
type WebCanvas = { font: string; measureText: (text: string) => WebMeasure }
type WebElement = { style: { fontFamily: string }; remove?: () => void }
type WebPage = {
  document?: {
    createElement: (tag: string) => WebElement & { getContext?: (kind: string) => WebCanvas | null }
    body?: { appendChild: (node: WebElement) => void } | null
    fonts?: { addEventListener?: (type: string, listener: () => void) => void; status?: string; check?: (font: string) => boolean }
  }
  getComputedStyle?: (element: WebElement) => { fontFamily: string }
}
const webPage = () => (Platform.OS === "web" ? (globalThis as unknown as WebPage) : null)
let measuringCanvas: WebCanvas | null | undefined
/** The insets measured, by stack and size: forgotten whenever the page's faces change (one loads, a fallback goes). */
const measuredInsets = new Map<string, number>()
let watchingFaces = false

/** A stack's faces as written, a comma inside a quoted name kept in it (`"Brand,Display", serif`): each with its spaces. */
function facesOf(stack: string) {
  return stack.match(/(?:"[^"]*"|'[^']*'|[^,"'])+/g) ?? [stack]
}

/**
 * A family as a browser takes it outside react-native-web's Text (an SVG's text, which inherits the page's serif):
 * none is react-native-web's System stack, and a `System` entry turns into it; the rest stays as written.
 */
export function webFontFamily(family: string | undefined): string {
  if (!family?.trim()) return WEB_SYSTEM_STACK
  const faces = facesOf(family)
  return faces.some((face) => face.trim() === "System") ? faces.map((face) => (face.trim() === "System" ? WEB_SYSTEM_STACK : face)).join(",") : family
}

/**
 * The stack a family draws in, in a browser: `System` as react-native-web expands it (its System stack, for none as
 * well), and its CSS variables as the page resolves them now (the docs' `var(--font-sans)`, a page's own override).
 * None out of a page.
 */
function pageStack(family: string | undefined) {
  const page = webPage()
  const document = page?.document
  if (!document?.body || !page?.getComputedStyle) return null
  const stack = webFontFamily(family)
  if (!stack.includes("var(")) return stack
  const probe = document.createElement("span")
  probe.style.fontFamily = stack
  document.body.appendChild(probe)
  const resolved = page.getComputedStyle(probe).fontFamily
  probe.remove?.()
  return resolved
}


/** In a browser, where the capitals of a line in a stack start, as the browser draws it: the face it takes, measured. */
function measuredInset(stack: string, fontSize: number, lineHeight: number) {
  const page = webPage()
  const document = page?.document
  if (!document) return null
  const key = `${stack}|${fontSize}|${lineHeight}`
  watchFaces(document)
  const known = measuredInsets.get(key)
  if (known !== undefined) return known
  if (measuringCanvas === undefined) measuringCanvas = document.createElement("canvas").getContext?.("2d") ?? null
  const canvas = measuringCanvas
  if (!canvas) return null
  canvas.font = "1px serif"
  canvas.font = `${fontSize}px ${stack}`
  if (canvas.font.startsWith("1px")) return null
  const { fontBoundingBoxAscent: over, fontBoundingBoxDescent: under, actualBoundingBoxAscent: cap } = canvas.measureText("H")
  if (over == null || under == null || cap == null) return null
  const inset = (lineHeight - over - under) / 2 + over - cap
  // A face still loading draws in its fallback for now: measured, not kept, so a call once it is in measures it
  if (document.fonts?.status !== "loading" && document.fonts?.check?.(canvas.font) !== false) measuredInsets.set(key, inset)
  return inset
}

const measuredHeights = new Map<string, { cap: number; x: number }>()
/** Once a face loads, what was measured in its fallback is measured again: the insets and the letters' heights alike. */
function watchFaces(document: { fonts?: { addEventListener?: (type: string, listener: () => void) => void } }) {
  if (watchingFaces) return
  watchingFaces = true
  document.fonts?.addEventListener?.("loadingdone", () => {
    measuredInsets.clear()
    measuredHeights.clear()
  })
}
/** In a browser, the cap height and the x-height of a stack at a size, as the browser draws it: the face it takes, measured. */
function measuredLetters(stack: string, fontSize: number) {
  const page = webPage()
  const document = page?.document
  if (!document) return null
  const key = `${stack}|${fontSize}`
  watchFaces(document)
  const known = measuredHeights.get(key)
  if (known) return known
  if (measuringCanvas === undefined) measuringCanvas = document.createElement("canvas").getContext?.("2d") ?? null
  const canvas = measuringCanvas
  if (!canvas) return null
  canvas.font = "1px serif"
  canvas.font = `${fontSize}px ${stack}`
  if (canvas.font.startsWith("1px")) return null
  const cap = canvas.measureText("H").actualBoundingBoxAscent
  const x = canvas.measureText("x").actualBoundingBoxAscent
  if (cap == null || x == null) return null
  const letters = { cap, x }
  // A face still loading draws in its fallback for now: measured, not kept
  if (document.fonts?.status !== "loading" && document.fonts?.check?.(canvas.font) !== false) measuredHeights.set(key, letters)
  return letters
}

/** The first face of a family or a stack, its CSS variables resolved by the tokens. */
function firstFace(family: string | undefined, resolve: (css: string) => unknown) {
  let value = family?.trim() ?? ""
  if (value.includes("var(")) {
    const resolved = resolve(value)
    if (typeof resolved === "string" && resolved.trim() && !resolved.includes("var(")) value = resolved
  }
  return (facesOf(value)[0] ?? "").trim().replace(/^["']|["']$/g, "")
}

/**
 * A brand's metrics for a face: `--font-metrics-<family>`, its ascent, descent and cap height in em, and its x-height
 * if it gives one (three quarters of the cap height if not).
 */
function brandMetrics(name: string, token: (name: string) => unknown): FaceMetrics | null {
  if (!name) return null
  const own = token(`--font-metrics-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`)
  const values = Array.isArray(own) ? own.map(Number) : String(own ?? "").trim().split(/[\s,]+/).map(Number)
  if ((values.length !== 3 && values.length !== 4) || !values.every((value) => Number.isFinite(value) && value >= 0)) return null
  return [values[0], values[1], values[2], values[3] ?? values[2] * 0.75]
}

/** The metrics of a face the kit knows, or of the system face where it runs (SF on iOS, Roboto on Android). */
function knownMetrics(name: string): FaceMetrics {
  if (/^inter\b|^inter_/i.test(name)) return INTER_METRICS
  if (/^roboto\b|^roboto_/i.test(name)) return ROBOTO_METRICS
  return Platform.OS === "android" ? ROBOTO_METRICS : SF_METRICS
}

/**
 * Where a line's capitals start under the top of its line box. A brand's metrics for its face come first; in a browser
 * the face it draws in is measured (the page's variables, its fallbacks, the host's system face); elsewhere the face's
 * tables: iOS sets a line shorter than its face at its foot, React Native centering only a taller one.
 */
function capInsetOf(family: string | undefined, fontSize: number, lineHeight: number, token: (name: string) => unknown, resolve: (css: string) => unknown) {
  const stack = pageStack(family)
  const name = firstFace(stack ?? family, resolve)
  const own = brandMetrics(name, token)
  if (!own && stack) {
    const measured = measuredInset(stack, fontSize, lineHeight)
    if (measured != null) return measured
  }
  const [ascent, descent, capHeight] = own ?? knownMetrics(name)
  if (Platform.OS === "ios" && lineHeight < (ascent + descent) * fontSize) return lineHeight - (descent + capHeight) * fontSize
  // A browser lays a line out by the face's ascent and descent in whole pixels
  const whole = Platform.OS === "web" ? Math.round : (value: number) => value
  const over = whole(ascent * fontSize)
  return (lineHeight - over - whole(descent * fontSize)) / 2 + over - capHeight * fontSize
}

/** A face's cap height and x-height at a size, in points: a brand's metrics, a browser's measure, or the face's tables. */
function lettersOf(family: string | undefined, fontSize: number, token: (name: string) => unknown, resolve: (css: string) => unknown) {
  const stack = pageStack(family)
  const name = firstFace(stack ?? family, resolve)
  const own = brandMetrics(name, token)
  if (!own && stack) {
    const measured = measuredLetters(stack, fontSize)
    if (measured) return measured
  }
  const [, , capHeight, xHeight] = own ?? knownMetrics(name)
  return { cap: capHeight * fontSize, x: xHeight * fontSize }
}

function fontFor(fonts: FontFamilies | undefined, weight: FontWeightName) {
  const sans = fonts?.sans
  if (typeof sans === "string") return { fontFamily: sans, fontWeight: (isSystemFamily(sans) ? SYSTEM_WEIGHTS : WEIGHTS)[weight] }
  const family = sans?.[weight] ?? (weight === "semibold" ? sans?.bold : undefined) ?? sans?.regular
  // A family per weight carries its weight: a weight on top would be synthesized on Android
  if (family && sans?.[weight]) return { fontFamily: family }
  return family ? { fontFamily: family, fontWeight: (isSystemFamily(family) ? SYSTEM_WEIGHTS : WEIGHTS)[weight] } : { fontWeight: SYSTEM_WEIGHTS[weight] }
}

/**
 * The face drawn is Android's own: the system face (Roboto on a device) or Roboto's families. A stack is drawn in its
 * first face (Roboto after Inter is only a fallback), so the first is the one read.
 */
function isRoboto(fonts: FontFamilies | undefined) {
  const sans = fonts?.sans
  const family = typeof sans === "string" ? sans : sans?.regular
  if (family == null) return true
  const first = family.split(",")[0].trim().replace(/^["']|["']$/g, "")
  return first === "" || isSystemFamily(first) || /^system$/i.test(first) || /roboto/i.test(first)
}

/** The kit's own tracking (Inter's), as its tokens write it: a resolver that writes another sets its own. */
let kitTracking: unknown
const kitTrackingValue = () => (kitTracking ??= createTokenResolver(tokenLayers, { width: 393, highDensity: true, reducedMotion: false }).get("--font-sans-tracking", "light"))

/** Builds a theme for a scheme and a platform (ThemeProvider does it for its children). */
export function createTheme(options: {
  resolver: TokenResolver
  scheme: ColorScheme
  platform: PlatformStyle
  fonts?: FontFamilies
  reducedMotion?: boolean
  selectionColor?: SelectionColor
  buttonShape?: ButtonShape
  /** The text size as a factor (ThemeProvider's `textScale`). @default 1 */
  textScale?: number
  /**
   * The app sets `--font-sans-tracking` itself: Android's Roboto takes it too. @default whether the resolver's tracking
   * is other than the kit's own
   */
  ownTracking?: boolean
}): Theme {
  const { resolver, scheme, platform, fonts, reducedMotion = false, selectionColor = "primary", buttonShape = "square", textScale = 1 } = options
  const ownTracking = options.ownTracking ?? resolver.get("--font-sans-tracking", scheme) !== kitTrackingValue()
  // Android's Roboto tracks itself (the token's rule: normal for a face that does), as Telegram sets no spacing on it;
  // Inter's tracking, the kit's, stays for a face of a brand's own or a tracking the brand sets
  const untracked = platform === "android" && !ownTracking && isRoboto(fonts)
  const token = (name: string) => resolver.get(name, scheme)
  const color = (name: string, fallback = "transparent") => {
    const value = token(name)
    return typeof value === "string" && (value.startsWith("#") || value.startsWith("rgba")) ? value : fallback
  }
  // A length the CSS does not set takes the kit's own for the platform (PLATFORM_LENGTHS), then the caller's fallback
  const platformLengths = PLATFORM_LENGTHS[platform]
  const length = (name: string, fallback = 0) => {
    const value = token(name)
    return typeof value === "number" ? value : (platformLengths[name] ?? fallback)
  }
  const trackingCache = new Map<number, number>()
  const textSize = (size: number) => textSizeAt(platform, size, textScale)
  const theme: Theme = {
    scheme,
    platform,
    isIOS: platform === "ios",
    isAndroid: platform === "android",
    selectionColor,
    buttonShape,
    reducedMotion,
    textScale,
    textSize,
    lineGrowth: (lineHeight) => (textScale === 1 ? 0 : Math.max(0, textSize(lineHeight) - lineHeight)),
    token,
    color,
    length,
    duration: (name, fallback = 0) => {
      const value = token(name)
      return typeof value === "number" ? value : fallback
    },
    value: (css) => resolver.value(css, scheme),
    tracking(fontSize) {
      if (untracked) return 0
      let value = trackingCache.get(fontSize)
      if (value === undefined) {
        const resolved = resolver.at("--font-sans-tracking", scheme, fontSize)
        value = typeof resolved === "number" ? resolved : 0
        trackingCache.set(fontSize, value)
      }
      return value
    },
    capInset({ fontSize, lineHeight, fontFamily }) {
      const family = fontFamily ?? fontFor(fonts, "regular").fontFamily
      return capInsetOf(typeof family === "string" ? family : undefined, fontSize, lineHeight, token, (css) => resolver.value(css, scheme))
    },
    capHeight({ fontSize, fontFamily }) {
      const family = fontFamily ?? fontFor(fonts, "regular").fontFamily
      return lettersOf(typeof family === "string" ? family : undefined, fontSize, token, (css) => resolver.value(css, scheme)).cap
    },
    xHeight({ fontSize, fontFamily }) {
      const family = fontFamily ?? fontFor(fonts, "regular").fontFamily
      return lettersOf(typeof family === "string" ? family : undefined, fontSize, token, (css) => resolver.value(css, scheme)).x
    },
    font: (weight) => fontFor(fonts, weight),
    monoFont: fonts?.mono ? { fontFamily: fonts.mono } : { fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) },
    colors: {} as ThemeColors,
    material: materialColors((css) => {
      const value = resolver.value(css, scheme)
      return typeof value === "string" ? value : "transparent"
    }, scheme),
  }
  theme.colors = {
    text: color("--color-text"),
    textSecondary: color("--color-text-secondary"),
    textTertiary: color("--color-text-tertiary"),
    textDisabled: color("--color-text-disabled", color("--color-text-tertiary")),
    textInverse: color("--color-text-inverse"),
    textAccent: color("--color-text-accent"),
    textDanger: color("--color-text-danger"),
    textSuccess: color("--color-text-success"),
    accent: color("--color-accent"),
    success: color("--color-background-success-solid"),
    onSuccess: color("--color-text-success-solid"),
    danger: color("--color-background-danger-solid"),
    // A recording's red is the platform's, not a brand's danger, and keeps its value at night: iOS's system red (its
    // Camera's), Telegram's record red on Android (RecordControl, 0xFFF73131)
    record: color("--color-background-record", platform === "android" ? "#F73131" : "#FF3B30"),
    // iOS's screens are black at night (systemBackground); Android's stay on the PlexUI canvas, as android.css
    background: platform === "android" ? color("--gray-0", color("--color-surface")) : color("--mobile-surface-plain-primary", color("--color-surface")),
    groupedBackground:
      platform === "android"
        ? color(scheme === "dark" ? "--gray-0" : "--gray-75", color("--color-surface-secondary"))
        : color("--mobile-surface-grouped-primary", color("--color-surface-secondary")),
    groupedSurface: color("--mobile-surface-grouped-secondary", color("--color-surface")),
    surface: color("--color-surface"),
    surfaceSecondary: color("--color-surface-secondary"),
    surfaceElevated: color("--color-surface-elevated"),
    border: color("--color-border"),
    borderSubtle: color("--color-border-subtle"),
    borderStrong: color("--color-border-strong"),
    separator: color("--color-border"),
    labelSecondary: color("--mobile-label-secondary", color("--color-text-secondary")),
    labelTertiary: color("--mobile-label-tertiary", color("--color-text-tertiary")),
    labelQuaternary: color("--mobile-label-quaternary", color("--color-text-tertiary")),
  }
  return theme
}

/**
 * Gives its children the Plex UI theme: tokens resolved from @plexui/styles for the scheme, the brand and a phone,
 * and the platform the components draw. Nest one to theme a part of a screen (a dark sheet on a light page).
 */
export function ThemeProvider({ scheme, platform, selectionColor, buttonShape, brand, fonts: fontsProp, viewportWidth, textScale, children }: ThemeProviderProps) {
  // A nested provider starts from its parent: a dark sheet on a light page keeps the page's platform, brand and faces
  const parent = useContext(ThemeSettingsContext)
  const system = useColorScheme()
  const wantedScheme = scheme ?? parent?.scheme ?? "system"
  const resolvedScheme: ColorScheme = wantedScheme === "system" ? (system === "dark" ? "dark" : "light") : wantedScheme
  const window = useWindowDimensions()
  const width = viewportWidth ?? parent?.viewportWidth ?? window.width
  const reducedMotion = useReducedMotion()
  // The phone layers of the CSS apply up to 767px: a tablet keeps the touch sizes. Only the bands of the CSS matter.
  const band = width >= 414 ? 414 : 393
  const highDensity = PixelRatio.get() >= 1.5
  const own = brandOverrides(brand ?? undefined)
  // `brand={null}` starts again from Plex UI's tokens rather than from the parent's brand
  const inherited = brand === null ? undefined : parent?.overrides
  const overrides = inherited || own ? { ...inherited, ...own } : undefined
  const overridesKey = JSON.stringify(overrides ?? null)
  const resolver = useMemo(() => {
    const context: TokenContext = { width: band, highDensity, reducedMotion }
    return createTokenResolver(tokenLayers, context, JSON.parse(overridesKey) ?? undefined)
  }, [band, highDensity, reducedMotion, overridesKey])
  const brandKey = JSON.stringify(brand?.colors ?? null)
  useEffect(() => {
    warnUnresolvedColors(JSON.parse(brandKey) === null ? undefined : { colors: JSON.parse(brandKey) }, resolver)
  }, [brandKey, resolver])
  const resolvedPlatform = platform ?? parent?.platform ?? defaultPlatform()
  const fonts = fontsProp && isPlatformFonts(fontsProp) ? (fontsProp[resolvedPlatform] ?? null) : fontsProp
  // `null`: faces per platform that leave this platform out draw the system face, not the parent's
  const faces = brand?.fonts ?? (fonts === null ? undefined : (fonts ?? parent?.fonts))
  const facesKey = JSON.stringify(faces ?? null)
  // The color a provider was given (or its parent's); unset, iOS takes the ink and Android its accent
  const chosenSelection = selectionColor ?? parent?.selectionColor
  const selection: SelectionColor = chosenSelection ?? (resolvedPlatform === "android" ? "accent" : "primary")
  const shape = buttonShape ?? parent?.buttonShape
  const givenScale = typeof textScale === "string" ? DYNAMIC_TYPE_SCALES[textScale] : textScale
  const scale = givenScale != null && Number.isFinite(givenScale) && givenScale > 0 ? givenScale : parent?.textScale
  // A tracking a brand sets is its own even when it is the kit's expression (an app that keeps Inter's on Roboto)
  const ownTracking = overrides?.["--font-sans-tracking"] != null ? true : undefined
  // The cards' color a grouped sheet around gives keeps to a nested provider of the same scheme and platform, unless
  // its own brand sets the cards' color: a part's own brand inside a sheet keeps the sheet's cards. `brand={null}` starts
  // again from Plex UI's tokens, the cards' color with them
  const given = parent?.groupedSurface
  const keptSurface =
    given != null && brand !== null && given.scheme === resolvedScheme && given.platform === resolvedPlatform && own?.["--mobile-surface-grouped-secondary"] == null ? given : undefined
  const theme = useMemo(() => {
    const made = createTheme({
      resolver,
      scheme: resolvedScheme,
      platform: resolvedPlatform,
      fonts: JSON.parse(facesKey) ?? undefined,
      reducedMotion,
      selectionColor: selection,
      buttonShape: shape,
      ownTracking,
      textScale: scale,
    })
    return keptSurface ? { ...made, colors: { ...made.colors, groupedSurface: keptSurface.color } } : made
  }, [resolver, resolvedScheme, resolvedPlatform, facesKey, reducedMotion, selection, shape, ownTracking, keptSurface, scale])
  const settings = useMemo<ThemeSettings>(
    () => ({
      scheme: wantedScheme,
      platform: resolvedPlatform,
      selectionColor: chosenSelection,
      buttonShape: shape,
      overrides: JSON.parse(overridesKey) ?? undefined,
      fonts: JSON.parse(facesKey) ?? undefined,
      viewportWidth: viewportWidth ?? parent?.viewportWidth,
      textScale: scale,
      groupedSurface: keptSurface,
    }),
    [wantedScheme, resolvedPlatform, chosenSelection, shape, overridesKey, facesKey, viewportWidth, parent?.viewportWidth, scale, keptSurface],
  )
  return (
    <ThemeSettingsContext.Provider value={settings}>
      <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
    </ThemeSettingsContext.Provider>
  )
}

const FixedTextContext = createContext(false)

/**
 * Words inside keep their size at any text size, the theme's and the system's (a bar's: iOS's bars keep their titles and
 * items, Telegram's keep theirs); `fixed={false}` lets a part inside grow again (a large title). Internal.
 */
export function FixedTextSize({ fixed = true, children }: { fixed?: boolean; children?: ReactNode }) {
  return <FixedTextContext.Provider value={fixed}>{children}</FixedTextContext.Provider>
}

/** Whether the words here keep their size (inside `FixedTextSize`). Internal. */
export function useFixedTextSize(): boolean {
  return useContext(FixedTextContext)
}

/**
 * How much taller a line of a height is drawn here: the theme's `lineGrowth`, none where words keep their size (a bar).
 * Internal.
 */
export function useLineGrowth(): (lineHeight: number) => number {
  const theme = useTheme()
  return useContext(FixedTextContext) ? noGrowth : theme.lineGrowth
}
const noGrowth = () => 0

let fallbackTheme: Theme | undefined

/** The light theme of the device's platform, for a component outside any ThemeProvider. */
function defaultTheme(): Theme {
  fallbackTheme ??= createTheme({
    resolver: createTokenResolver(tokenLayers, { width: 393, highDensity: true, reducedMotion: false }),
    scheme: "light",
    platform: defaultPlatform(),
  })
  return fallbackTheme
}

/** The theme of the nearest ThemeProvider (the light default of the device's platform without one). */
/** The tokens the brands of the providers around set (internal: a default that must yield to a brand's own). */
export function useThemeOverrides(): Readonly<Record<string, string>> | undefined {
  return useContext(ThemeSettingsContext)?.overrides
}

export function useTheme(): Theme {
  return useContext(ThemeContext) ?? defaultTheme()
}

/**
 * The theme around with its lengths `zoom` times as large, for a copy of a part drawn larger at its own size (a lens's):
 * iOS shows a view scaled up by a transform from a coarser raster than its own (internal).
 */
export function ZoomedTheme({ zoom, children }: { zoom: number; children: ReactNode }) {
  const theme = useTheme()
  const zoomed = useMemo<Theme>(() => (zoom === 1 ? theme : { ...theme, length: (name, fallback) => theme.length(name, fallback) * zoom }), [theme, zoom])
  return <ThemeContext.Provider value={zoomed}>{children}</ThemeContext.Provider>
}

/**
 * A part of the screen on a surface of its own, whose grouped cards take `groupedSurface` (a grouped sheet: iOS's
 * elevated grouped background under its cards, as a sheet presents a grouped List). Internal.
 */
export function GroupedSurfaceProvider({ surface, children }: { surface: string; children: ReactNode }) {
  const theme = useTheme()
  const value = useMemo(() => ({ ...theme, colors: { ...theme.colors, groupedSurface: surface } }), [theme, surface])
  // A ThemeProvider nested inside (a part's own brand) keeps the cards' color for the same scheme and platform
  const parent = useContext(ThemeSettingsContext)
  const settings = useMemo<ThemeSettings | null>(
    () => (parent ? { ...parent, groupedSurface: { color: surface, scheme: theme.scheme, platform: theme.platform } } : null),
    [parent, surface, theme.scheme, theme.platform],
  )
  const inner = <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  return settings ? <ThemeSettingsContext.Provider value={settings}>{inner}</ThemeSettingsContext.Provider> : inner
}
