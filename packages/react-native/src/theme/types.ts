import type { ColorScheme, TokenValue } from "@plexui/styles/tokens"
import type { TextStyle } from "react-native"

export type { ColorScheme, TokenValue }

/** The interface a component draws: iOS 26 or Material 3. */
export type PlatformStyle = "ios" | "android"

/** The on color of Switch, Checkbox and RadioGroup: the Plex primary (the ink, or a brand's) or the platform's accent. */
export type SelectionColor = "primary" | "accent"

/** The shape of an Android Button with words that sets none of its own: Telegram's 8dp corners or a pill. */
export type ButtonShape = "square" | "round"

export type FontWeightName = "regular" | "medium" | "semibold" | "bold"

/**
 * Font families by weight. On Android a custom face needs a family per weight (a weight on a custom family is
 * synthesized), so a family per weight is what a theme takes; a single family name is used for every weight.
 */
export type FontFamilies = {
  sans?: string | Partial<Record<FontWeightName, string>>
  mono?: string
}

/** The radius scale of the kit, in px. */
export type RadiusName = "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "full"

/**
 * A brand theme: what a product changes of Plex UI, as it would on `:root` on the web.
 *
 * - `colors.accent` is `--color-accent`, the tint of the kit (links, focus, the iOS tint, Material's primary role);
 *   its lighter and darker steps follow. `colors.onAccent` is `--color-text-accent-solid`, the words on an accent fill
 *   (a Button or a Card in `color="accent"`). Other keys are token names without `--` (`"color-text"`).
 * - `tokens` overrides any token with a CSS value: `{ "--color-surface": "light-dark(#fff, #101418)" }`.
 * - `fonts` sets the faces; `radius` the radius scale.
 */
export type BrandTheme = {
  colors?: { accent?: string; onAccent?: string } & Record<string, string | undefined>
  tokens?: Record<string, string>
  fonts?: FontFamilies
  radius?: Partial<Record<RadiusName, number>>
}

/** Material 3 color roles, drawn from Plex UI tokens (decision 0017). */
export type MaterialColors = {
  primary: string
  onPrimary: string
  primaryContainer: string
  onPrimaryContainer: string
  secondary: string
  onSecondary: string
  secondaryContainer: string
  onSecondaryContainer: string
  tertiaryContainer: string
  onTertiaryContainer: string
  surface: string
  surfaceDim: string
  surfaceBright: string
  surfaceVariant: string
  surfaceContainerLowest: string
  surfaceContainerLow: string
  surfaceContainer: string
  surfaceContainerHigh: string
  surfaceContainerHighest: string
  onSurface: string
  onSurfaceVariant: string
  outline: string
  outlineVariant: string
  inverseSurface: string
  inverseOnSurface: string
  inversePrimary: string
  error: string
  onError: string
  errorContainer: string
  onErrorContainer: string
  scrim: string
}

/** Common semantic colors, resolved for the current scheme. */
export type ThemeColors = {
  text: string
  textSecondary: string
  textTertiary: string
  textDisabled: string
  textInverse: string
  textAccent: string
  textDanger: string
  /** The positive color as text: a "Verified" or "Saved" line (`--color-text-success`). */
  textSuccess: string
  accent: string
  /** The positive color as a fill or a glyph: a verified checkmark, a done state (`--color-background-success-solid`; iOS's systemGreen place). */
  success: string
  /** The color of text and glyphs on `success`. */
  onSuccess: string
  /** The destructive color as a fill (`--color-background-danger-solid`). */
  danger: string
  /**
   * A recording's red, a camera's timer and shutter while it records (`--color-background-record`): the platform's own,
   * not a brand's danger, the same in both schemes: iOS's system red (#FF3B30), Telegram's record red on Android (#F73131).
   */
  record: string
  /** The canvas of a plain screen. */
  background: string
  /** The canvas of a grouped screen (iOS grouped lists). */
  groupedBackground: string
  /** A cell or card on the grouped canvas. */
  groupedSurface: string
  surface: string
  surfaceSecondary: string
  surfaceElevated: string
  border: string
  borderSubtle: string
  borderStrong: string
  separator: string
  /** iOS label roles: translucent like the native ones. */
  labelSecondary: string
  labelTertiary: string
  labelQuaternary: string
}

export type Theme = {
  scheme: ColorScheme
  platform: PlatformStyle
  isIOS: boolean
  isAndroid: boolean
  /** The on color of selection controls (`ThemeProvider`'s `selectionColor`). */
  selectionColor: SelectionColor
  /** The shape of an Android Button with words that sets none (`ThemeProvider`'s `buttonShape`). */
  buttonShape: ButtonShape
  reducedMotion: boolean
  /**
   * The text size the ThemeProvider was given (`textScale`), as a factor: 1 at the default size, an iOS Dynamic Type
   * size's factor or Android's font scale otherwise.
   */
  textScale: number
  /**
   * A text length (a font size, a line height, a tracking) at the theme's text size, as the platform drawn grows it:
   * iOS in proportion (Dynamic Type as React Native draws it), Android by its non-linear curve (Android 15's and later's), so large text grows less. The
   * kit's text takes it; an app's own text does the same to follow it (`fontSize: theme.textSize(17)`). On a phone
   * React Native grows all text by the system's size on top.
   */
  textSize(size: number): number
  /**
   * How much taller a line of a height is drawn at the theme's text size (`textSize(lineHeight) - lineHeight`): a part
   * that holds its words in a height of its own grows by it, so they never clip (`height + theme.lineGrowth(22)`). 0
   * at the default size and the smaller ones: a part keeps its height.
   */
  lineGrowth(lineHeight: number): number
  /** A token resolved for the scheme: a color string, a length in px, a time in ms, a number or text. */
  token(name: string): TokenValue | undefined
  /** A color token (`"--color-text"` or `"color-text"`); transparent when it is not a color. */
  color(name: string, fallback?: string): string
  /** A length token in px. */
  length(name: string, fallback?: number): number
  /** A time token in ms (0 with reduced motion for the motion tokens, as the CSS does). */
  duration(name: string, fallback?: number): number
  /** Resolves any CSS value against the tokens: `theme.value("alpha(var(--gray-1000), 8%)")`. */
  value(css: string): TokenValue | undefined
  /** The tracking of the sans face at a font size, the Plex kit's Inter tracking. */
  tracking(fontSize: number): number
  /**
   * How far under the top of its line box a line's capitals start: the half of the line's leading over the face, and
   * the face's room over its capitals. Take it off a gap that is to run to the words' visible top, as a design measures
   * to a heading's capitals (17/22 in SF Pro: about 5). The face is the theme's sans face, or `fontFamily`; a brand's
   * own face says its metrics with `--font-metrics-<family>` (its family in lower case, a hyphen for anything but a
   * letter or a figure): its ascent, descent and cap height in em, and its x-height as a fourth if it likes, as
   * `"0.93 0.24 0.7 0.52"`. Otherwise, in a browser, the
   * face the page draws the family in is measured (its CSS variables as the page sets them, its fallbacks, the host's
   * system face); on a phone the face's tables count (SF Pro, Roboto, Inter), and on iOS a line shorter than its face
   * stands at its foot.
   */
  capInset(line: { fontSize: number; lineHeight: number; fontFamily?: string }): number
  /**
   * The height of a face's capitals at a size, in points (SF Pro 13: about 9.2), by the same metrics as `capInset`: a
   * brand's `--font-metrics-<family>`, the face a browser draws in, measured, or the face's tables.
   */
  capHeight(text: { fontSize: number; fontFamily?: string }): number
  /**
   * The height of a face's lower-case letters without ascenders (its x-height) at a size, in points (SF Pro 13: about
   * 6.8), by the same metrics: a brand gives it as a fourth number in `--font-metrics-<family>` (in em; without it,
   * three quarters of the cap height). Set words in lower case optically centred with it: their x-height's middle, not
   * their capitals', on the centre, (capHeight - xHeight) / 2 higher.
   */
  xHeight(text: { fontSize: number; fontFamily?: string }): number
  /** The family and weight of the sans face for a weight. */
  font(weight: FontWeightName): Pick<TextStyle, "fontFamily" | "fontWeight">
  monoFont: Pick<TextStyle, "fontFamily">
  colors: ThemeColors
  material: MaterialColors
}
