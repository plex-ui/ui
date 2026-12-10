import { createContext, useContext, useMemo, type Context, type ReactNode } from "react"
import { Platform, StyleSheet, Text as RNText, type StyleProp, type TextProps as RNTextProps, type TextStyle } from "react-native"
import { withAlpha } from "../../theme/material"
import { useFixedTextSize, useTheme } from "../../theme/ThemeProvider"
import type { FontWeightName, Theme } from "../../theme/types"
import { textSizeAt, typeStyle, type HeadingSize, type TextSize, type TextVariant } from "../../theme/typography"

export type TextColor =
  | "primary"
  | "secondary"
  | "tertiary"
  | "disabled"
  | "inverse"
  | "accent"
  | "danger"
  | "success"
  | "warning"
  | "caution"
  | "info"
  | "discovery"

export type TextProps = RNTextProps & {
  /**
   * A text style of the platform (iOS names; on Android Material 3 roles, the Android look's own sizes for `title3`
   * and `footnote`). @default "body"
   */
  variant?: TextVariant
  /** A size of the Plex UI scale instead of a platform style (`--font-text-*`). */
  size?: TextSize
  weight?: FontWeightName
  /** A semantic color, or any color string. @default "primary" */
  color?: TextColor | (string & {})
  align?: TextStyle["textAlign"]
  /** The monospace face of the kit. */
  mono?: boolean
  /** Figures of one width, for counters and prices. */
  tabularNums?: boolean
  children?: ReactNode
}

/**
 * The color of a text: on iOS the label roles of the phone layer (decision 0019): secondary and tertiary are the
 * ink at 50% and 25% (`--mobile-label-secondary` / `-tertiary`), not the opaque grays of the desktop. Android takes
 * its own grays: secondary the gray text (#808384, the ink at 50% too), tertiary the hint (#A8A8A8, about 35%).
 */
export function textColor(theme: Theme, color: TextColor | (string & {}) = "primary"): string {
  switch (color) {
    case "primary":
      return theme.isAndroid ? theme.material.onSurface : theme.colors.text
    case "secondary":
      return theme.colors.labelSecondary
    case "tertiary":
      return theme.isAndroid ? withAlpha(theme.material.onSurface, 0.35) : theme.colors.labelTertiary
    case "disabled":
      return theme.colors.textDisabled
    case "inverse":
      return theme.colors.textInverse
    case "accent":
      return theme.colors.textAccent
    case "danger":
    case "success":
    case "warning":
    case "caution":
    case "info":
    case "discovery":
      return theme.color(`--color-text-${color}`)
    default:
      return color
  }
}

// A Text set in another's words: with no variant or size of its own it keeps their face, size, line, tracking and
// color, as a span in a paragraph, and changes only what it sets (a name semibold in a service line). The words' own
// are handed down, not left to the platform's inheritance, so a Text in a view among them keeps them too
type TextFont = Pick<TextStyle, "fontSize" | "lineHeight" | "letterSpacing" | "fontFamily" | "fontWeight" | "fontStyle" | "color">
const InTextContext = createContext<TextFont | null>(null)

// A Text in another's words keeps their limits of growth at the theme's text size, as React Native's nested text keeps
// them at the system's: whether they grow and how far (`allowFontScaling`, `maxFontSizeMultiplier`). The platform is left
// its own inheritance (a native text between them with limits of its own); a control resets them (TextColorProvider)
type TextScaling = Pick<RNTextProps, "allowFontScaling" | "maxFontSizeMultiplier">
const TextScalingContext = createContext<TextScaling | null>(null)

// Whether a Text stands right in another's words: React Native's own mark, which a View between them clears, as it ends
// the platform's inheritance (Codex on 0.196.2). The web's port has none, so there the words' limits reach a view in them.
// Only that one is read: a namespace import reads every lazy export of React Native under Metro's import transform, and
// one of them throws on iOS without its native module (Codex on 0.196.3)
declare const require: (name: string) => unknown
const IN_WORDS: Context<boolean> =
  (require("react-native") as { unstable_TextAncestorContext?: Context<boolean> }).unstable_TextAncestorContext ?? createContext<boolean>(true)

// A text inside a control (a button's label) takes the control's color unless it sets its own
const TextColorContext = createContext<string | undefined>(undefined)

/**
 * The color a control gives the text in it. A control is no span of the words around it: its text takes its own
 * style and this color, a button in a paragraph included.
 */
export function TextColorProvider({ value, children }: { value: string | undefined; children?: ReactNode }) {
  return (
    <TextColorContext.Provider value={value}>
      <InTextContext.Provider value={null}>
        <TextScalingContext.Provider value={null}>{children}</TextScalingContext.Provider>
      </InTextContext.Provider>
    </TextColorContext.Provider>
  )
}

export function textStyle(
  theme: Theme,
  { variant = "body", size, weight, mono }: Pick<TextProps, "variant" | "size" | "weight" | "mono">,
): TextStyle {
  let fontSize: number
  let lineHeight: number
  let base: FontWeightName
  if (size) {
    fontSize = theme.length(`--font-text-${size}-size`, 16)
    lineHeight = theme.length(`--font-text-${size}-line-height`, fontSize * 1.4)
    base = "regular"
  } else {
    const style = typeStyle(theme.platform, variant)
    fontSize = style.fontSize
    lineHeight = style.lineHeight
    base = style.weight
  }
  return {
    ...WEB_SMOOTHING,
    fontSize,
    lineHeight,
    ...(mono ? { ...theme.monoFont, fontWeight: weight ? weightNumber(weight) : undefined } : theme.font(weight ?? base)),
    letterSpacing: mono ? 0 : theme.tracking(fontSize),
  }
}

/**
 * The tracking of a size a style sets over the variant's (a badge's 12, a row's 15): the kit's tracking is taken at
 * the size the text is drawn at, unless the style sets its own.
 */
function trackingFor(theme: Theme, style: StyleProp<TextStyle>, mono: boolean | undefined): TextStyle | null {
  if (mono || !style) return null
  const flat = StyleSheet.flatten(style)
  return typeof flat?.fontSize === "number" && flat.letterSpacing === undefined ? { letterSpacing: theme.tracking(flat.fontSize) } : null
}

/**
 * A text's size, line and tracking at the theme's text size (ThemeProvider `textScale`), as React Native grows a
 * phone's text: none for a text that keeps its size (`allowFontScaling={false}`), and no further than
 * `maxFontSizeMultiplier`. Null at the default size (internal).
 */
export function scaledText(
  theme: Theme,
  style: StyleProp<TextStyle>,
  { allowFontScaling, maxFontSizeMultiplier }: Pick<RNTextProps, "allowFontScaling" | "maxFontSizeMultiplier"> = {},
): TextStyle | null {
  if (theme.textScale === 1 || allowFontScaling === false) return null
  const flat = StyleSheet.flatten(style) as TextStyle | undefined
  if (!flat) return null
  const capped = maxFontSizeMultiplier != null && maxFontSizeMultiplier >= 1 && theme.textScale > maxFontSizeMultiplier
  const grow = (size: number) => (capped ? textSizeAt(theme.platform, size, maxFontSizeMultiplier) : theme.textSize(size))
  const { fontSize, lineHeight, letterSpacing } = flat
  return {
    ...(typeof fontSize === "number" ? { fontSize: grow(fontSize) } : null),
    ...(typeof lineHeight === "number" ? { lineHeight: grow(lineHeight) } : null),
    ...(typeof letterSpacing === "number" ? { letterSpacing: grow(letterSpacing) } : null),
  }
}

// On the web, Chromium and Firefox on a Mac draw text with subpixel smoothing, 11–20% heavier than an iPhone draws the
// same words; grayscale smoothing draws them within 1–2% of it
const WEB_SMOOTHING = (Platform.OS === "web" ? { WebkitFontSmoothing: "antialiased", MozOsxFontSmoothing: "grayscale" } : {}) as TextStyle

const TABULAR: TextStyle = { fontVariant: ["tabular-nums"] }

// A mono face's weights: a browser draws a weight its face lacks (510, 590) as a synthesized bold, so the named ones
const weightNumber = (weight: FontWeightName) =>
  ({ regular: "400", medium: "500", semibold: "600", bold: "700" } as Record<FontWeightName, string>)[weight] as TextStyle["fontWeight"]

/**
 * Text in the faces, sizes and colors of Plex UI. `variant` takes the platform's text styles (Body 17 on iOS, Body
 * Large 16 on Android); `size` the Plex UI scale. The tracking is the kit's Inter tracking at the size.
 */
export function Text({ variant, size, weight, color, align, mono, tabularNums, style, children, ...rest }: TextProps) {
  const theme = useTheme()
  // Words in a bar keep their size, unless they say they grow (a large title); words in others' keep their limits
  const fixed = useFixedTextSize()
  const inWords = useContext(IN_WORDS)
  const handed = useContext(TextScalingContext)
  const outer = inWords ? handed : null
  const ownScaling = rest.allowFontScaling ?? (fixed ? false : undefined)
  const allowFontScaling = rest.allowFontScaling ?? outer?.allowFontScaling ?? (fixed ? false : undefined)
  const maxFontSizeMultiplier = rest.maxFontSizeMultiplier ?? outer?.maxFontSizeMultiplier
  const inherited = useContext(TextColorContext)
  const words = useContext(InTextContext)
  const span = words != null && variant == null && size == null && !mono
  const drawn: StyleProp<TextStyle>[] = [
    span ? [WEB_SMOOTHING, words, weight ? theme.font(weight) : null] : textStyle(theme, { variant, size, weight, mono }),
    span && !color ? null : { color: color ? textColor(theme, color) : (inherited ?? textColor(theme, "primary")) },
    align ? { textAlign: align } : null,
    tabularNums ? TABULAR : null,
    style,
    trackingFor(theme, style, mono),
  ]
  // The words are handed down at their own size, so a span in them grows them once, at its own
  const scaled = scaledText(theme, drawn, { allowFontScaling, maxFontSizeMultiplier })
  const flat = StyleSheet.flatten(drawn) as TextStyle
  const { fontSize, lineHeight, letterSpacing, fontFamily, fontWeight, fontStyle } = flat
  const ink = flat.color
  const font = useMemo<TextFont>(
    () => ({ fontSize, lineHeight, letterSpacing, fontFamily, fontWeight, fontStyle, color: ink }),
    [fontSize, lineHeight, letterSpacing, fontFamily, fontWeight, fontStyle, ink],
  )
  const scaling = useMemo<TextScaling>(() => ({ allowFontScaling, maxFontSizeMultiplier }), [allowFontScaling, maxFontSizeMultiplier])
  return (
    <RNText {...rest} allowFontScaling={ownScaling} style={scaled ? [drawn, scaled] : drawn}>
      <InTextContext.Provider value={font}>
        <TextScalingContext.Provider value={scaling}>{children}</TextScalingContext.Provider>
      </InTextContext.Provider>
    </RNText>
  )
}

export type HeadingProps = Omit<TextProps, "variant" | "size"> & {
  /** A heading size of the Plex UI scale (`--font-heading-*`). @default "md" */
  size?: HeadingSize
}

/** A heading of the Plex UI scale, semibold, announced as a header. */
export function Heading({ size = "md", weight = "semibold", color, align, mono, tabularNums, style, children, ...rest }: HeadingProps) {
  const theme = useTheme()
  const fixed = useFixedTextSize()
  const inWords = useContext(IN_WORDS)
  const handed = useContext(TextScalingContext)
  const outer = inWords ? handed : null
  const ownScaling = rest.allowFontScaling ?? (fixed ? false : undefined)
  const allowFontScaling = rest.allowFontScaling ?? outer?.allowFontScaling ?? (fixed ? false : undefined)
  const maxFontSizeMultiplier = rest.maxFontSizeMultiplier ?? outer?.maxFontSizeMultiplier
  const fontSize = theme.length(`--font-heading-${size}-size`, 20)
  const lineHeight = theme.length(`--font-heading-${size}-line-height`, fontSize * 1.3)
  const drawn: StyleProp<TextStyle>[] = [
    { ...WEB_SMOOTHING, fontSize, lineHeight },
    mono ? { ...theme.monoFont, fontWeight: weightNumber(weight), letterSpacing: 0 } : { letterSpacing: theme.tracking(fontSize), ...theme.font(weight) },
    tabularNums ? { fontVariant: ["tabular-nums"] } : null,
    { color: textColor(theme, color ?? "primary") },
    align ? { textAlign: align } : null,
    style,
    trackingFor(theme, style, mono),
  ]
  const scaled = scaledText(theme, drawn, { allowFontScaling, maxFontSizeMultiplier })
  const scaling = useMemo<TextScaling>(() => ({ allowFontScaling, maxFontSizeMultiplier }), [allowFontScaling, maxFontSizeMultiplier])
  return (
    <RNText accessibilityRole="header" {...rest} allowFontScaling={ownScaling} style={scaled ? [drawn, scaled] : drawn}>
      <TextScalingContext.Provider value={scaling}>{children}</TextScalingContext.Provider>
    </RNText>
  )
}
