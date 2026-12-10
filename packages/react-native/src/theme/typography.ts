import type { FontWeightName, PlatformStyle } from "./types"

/**
 * The text styles of a phone. The names are Apple's (Human Interface Guidelines, Typography, Specifications:
 * the default Large Dynamic Type size); on Android each one takes the nearest role of the Material 3 type scale
 * (m3.material.io/styles/typography/type-scale-tokens), or the Plex Android look's own size where it sets that text
 * (`title3`, `footnote`). Sizes are pt on iOS and sp on Android.
 */
export type TextVariant =
  | "largeTitle"
  | "title1"
  | "title2"
  | "title3"
  | "headline"
  | "body"
  | "callout"
  | "subheadline"
  | "footnote"
  | "caption1"
  | "caption2"

export type TypeStyle = { fontSize: number; lineHeight: number; weight: FontWeightName }

/** iOS (HIG): Large Title 34/41, Title 1 28/34, Title 2 22/28, Title 3 20/25, Headline 17/22 semibold, Body 17/22,
 * Callout 16/21, Subheadline 15/20, Footnote 13/18, Caption 1 12/16, Caption 2 11/13. */
const IOS: Record<TextVariant, TypeStyle> = {
  largeTitle: { fontSize: 34, lineHeight: 41, weight: "regular" },
  title1: { fontSize: 28, lineHeight: 34, weight: "regular" },
  title2: { fontSize: 22, lineHeight: 28, weight: "regular" },
  title3: { fontSize: 20, lineHeight: 25, weight: "regular" },
  headline: { fontSize: 17, lineHeight: 22, weight: "semibold" },
  body: { fontSize: 17, lineHeight: 22, weight: "regular" },
  callout: { fontSize: 16, lineHeight: 21, weight: "regular" },
  subheadline: { fontSize: 15, lineHeight: 20, weight: "regular" },
  footnote: { fontSize: 13, lineHeight: 18, weight: "regular" },
  caption1: { fontSize: 12, lineHeight: 16, weight: "regular" },
  caption2: { fontSize: 11, lineHeight: 13, weight: "regular" },
}

/** Material 3 roles: Headline L 32/40, M 28/36, S 24/32; Title M 16/24 medium; Body L 16/24, M 14/20; Label M
 * 12/16 medium, S 11/16 medium. The Android look's own: the title of a dialog or a sheet, Medium 20, and the
 * secondary line of a row, 13. */
const ANDROID: Record<TextVariant, TypeStyle> = {
  largeTitle: { fontSize: 32, lineHeight: 40, weight: "regular" }, // headlineLarge
  title1: { fontSize: 28, lineHeight: 36, weight: "regular" }, // headlineMedium
  title2: { fontSize: 24, lineHeight: 32, weight: "regular" }, // headlineSmall
  title3: { fontSize: 20, lineHeight: 24, weight: "medium" }, // the Android dialog and sheet title
  headline: { fontSize: 16, lineHeight: 24, weight: "medium" }, // titleMedium
  body: { fontSize: 16, lineHeight: 24, weight: "regular" }, // bodyLarge
  callout: { fontSize: 16, lineHeight: 24, weight: "regular" }, // bodyLarge
  subheadline: { fontSize: 14, lineHeight: 20, weight: "regular" }, // bodyMedium
  footnote: { fontSize: 13, lineHeight: 16, weight: "regular" }, // the Android row's secondary line
  caption1: { fontSize: 12, lineHeight: 16, weight: "medium" }, // labelMedium
  caption2: { fontSize: 11, lineHeight: 16, weight: "medium" }, // labelSmall
}

export function typeStyle(platform: PlatformStyle, variant: TextVariant): TypeStyle {
  return (platform === "android" ? ANDROID : IOS)[variant]
}

/** Material 3 type roles, for components that follow the Material spec on Android. */
export const materialType = {
  titleLarge: { fontSize: 22, lineHeight: 28, weight: "regular" },
  titleMedium: { fontSize: 16, lineHeight: 24, weight: "medium" },
  titleSmall: { fontSize: 14, lineHeight: 20, weight: "medium" },
  bodyLarge: { fontSize: 16, lineHeight: 24, weight: "regular" },
  bodyMedium: { fontSize: 14, lineHeight: 20, weight: "regular" },
  bodySmall: { fontSize: 12, lineHeight: 16, weight: "regular" },
  labelLarge: { fontSize: 14, lineHeight: 20, weight: "medium" },
  labelMedium: { fontSize: 12, lineHeight: 16, weight: "medium" },
  labelSmall: { fontSize: 11, lineHeight: 16, weight: "medium" },
  headlineSmall: { fontSize: 24, lineHeight: 32, weight: "regular" },
  headlineMedium: { fontSize: 28, lineHeight: 36, weight: "regular" },
} as const satisfies Record<string, TypeStyle>

/** The Plex UI text and heading scale of @plexui/styles (`--font-text-*`, `--font-heading-*`). */
export type TextSize = "3xs" | "2xs" | "xs" | "sm" | "md" | "lg"
export type HeadingSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl"

/**
 * iOS's Dynamic Type sizes, by SwiftUI's names (Settings › Accessibility › Display & Text Size › Larger Text): `large`
 * is the default, `accessibility1`–`5` the larger accessibility sizes.
 */
export type DynamicTypeSize =
  | "xSmall"
  | "small"
  | "medium"
  | "large"
  | "xLarge"
  | "xxLarge"
  | "xxxLarge"
  | "accessibility1"
  | "accessibility2"
  | "accessibility3"
  | "accessibility4"
  | "accessibility5"

/**
 * The factor React Native draws text at for each Dynamic Type size on an iPhone (its `fontScale`, from
 * RCTAccessibilityManager): every text grows in proportion to it.
 */
export const DYNAMIC_TYPE_SCALES: Readonly<Record<DynamicTypeSize, number>> = {
  xSmall: 0.823,
  small: 0.882,
  medium: 0.941,
  large: 1,
  xLarge: 1.118,
  xxLarge: 1.235,
  xxxLarge: 1.353,
  accessibility1: 1.786,
  accessibility2: 2.143,
  accessibility3: 2.643,
  accessibility4: 3.143,
  accessibility5: 3.571,
}

// Android's non-linear font scaling (FontScaleConverterFactory) as Android 15 and later draw it (Android 14 had the curves
// from 1.15 on, plain scaling under them): at a scale of 1.05 and over, a size in sp turns to
// dp by a curve, so large text grows less than small text; between two scales the curves are mixed, and past 2 the
// scale is plain again. React Native turns its sizes with it (PixelUtil.toPixelFromSP).
const ANDROID_SP = [8, 10, 12, 14, 18, 20, 24, 30, 100]
const ANDROID_CURVES: readonly (readonly [number, readonly number[]])[] = [
  [1.05, [8.4, 10.5, 12.6, 14.8, 18.6, 20.6, 24.4, 30, 100]],
  [1.1, [8.8, 11, 13.2, 15.6, 19.2, 21.2, 24.8, 30, 100]],
  [1.15, [9.2, 11.5, 13.8, 16.4, 19.8, 21.8, 25.2, 30, 100]],
  [1.2, [9.6, 12, 14.4, 17.2, 20.4, 22.4, 25.6, 30, 100]],
  [1.3, [10.4, 13, 15.6, 18.8, 21.6, 23.6, 26.4, 30, 100]],
  [1.5, [12, 15, 18, 22, 24, 26, 28, 30, 100]],
  [1.8, [14.4, 18, 21.6, 24.4, 27.6, 30.8, 32.8, 34.8, 100]],
  [2, [16, 20, 24, 26, 30, 34, 36, 38, 100]],
]

function androidCurve(scale: number): readonly number[] | null {
  // Android keys its curves by the scale's hundredths
  const key = Math.trunc(scale * 100)
  const exact = ANDROID_CURVES.find(([at]) => Math.trunc(at * 100) === key)
  if (exact) return exact[1]
  const upper = ANDROID_CURVES.findIndex(([at]) => at > scale)
  if (upper <= 0) return null
  const [fromScale, from] = ANDROID_CURVES[upper - 1]
  const [toScale, to] = ANDROID_CURVES[upper]
  const t = (scale - fromScale) / (toScale - fromScale)
  return from.map((dp, i) => dp + (to[i] - dp) * t)
}

/** A size in sp as Android 15 and later draw it at a font scale, in dp: by the curve at 1.05 and over, in proportion otherwise. */
export function androidTextSize(size: number, scale: number): number {
  const curve = scale >= 1.04 ? androidCurve(scale) : null
  if (!curve) return size * scale
  const magnitude = Math.abs(size)
  const sign = Math.sign(size)
  if (magnitude >= ANDROID_SP[ANDROID_SP.length - 1]) return size * (curve[curve.length - 1] / ANDROID_SP[ANDROID_SP.length - 1])
  const upper = ANDROID_SP.findIndex((sp) => sp >= magnitude)
  if (ANDROID_SP[upper] === magnitude) return sign * curve[upper]
  const fromSp = upper === 0 ? 0 : ANDROID_SP[upper - 1]
  const fromDp = upper === 0 ? 0 : curve[upper - 1]
  return sign * (fromDp + ((curve[upper] - fromDp) * (magnitude - fromSp)) / (ANDROID_SP[upper] - fromSp))
}

/** A text length at a text scale as a platform grows it: iOS in proportion, Android by its curve. */
export function textSizeAt(platform: PlatformStyle, size: number, scale: number): number {
  if (scale === 1 || size === 0) return size
  return platform === "android" ? androidTextSize(size, scale) : size * scale
}
