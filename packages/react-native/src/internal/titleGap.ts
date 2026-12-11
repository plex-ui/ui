import type { Theme } from "../theme/types"

/** A line of text: its size and its line height. */
export type TextLine = { fontSize: number; lineHeight: number }

/**
 * A face's content area (its ascent and descent, what a text range's box covers) to its size: Inter's, the Plex UI
 * face, 0.96875 + 0.2421875 of the size. SF Pro's (1.19) and Roboto's (1.17) are shorter, so a gap that holds for Inter
 * holds for them.
 */
const CONTENT = 1.2109375

/** The room a line box leaves over and under its face's content area. */
const halfLeading = (line: TextLine) => (line.lineHeight - CONTENT * line.fontSize) / 2

/** Up to an iPhone's pixel, the third of a point the kit's lines stand on. */
const ceilThird = (value: number) => Math.ceil(value * 3 - 1e-6) / 3

/** The token of the platform: the gap between a title's line box and its description's. */
export const titleGapToken = (theme: Theme) => (theme.isAndroid ? "--title-description-gap-android" : "--title-description-gap")

/**
 * The token of the platform: how much further than face to face (the description's own lines' spacing) a title's
 * words stand from the description's first line, 0 on each. A brand that sets it keeps every pair's painted gap
 * strictly larger than the gaps between the description's lines.
 */
export const titleStepToken = (theme: Theme) => (theme.isAndroid ? "--title-description-step-android" : "--title-description-step")

/**
 * The gap between a title's line box and its description's first: the platform's token (`--title-description-gap` on
 * iOS, `--title-description-gap-android` on Android, 2 on each) or a pair's own spacing, and never less than keeps the
 * title's words as far from the description's first line as that line's words are from the next one's (face to face,
 * as the content areas of a text range measure them), and further by the platform's step (`--title-description-step`,
 * `--title-description-step-android`, 0 on each) when a brand sets one. A larger title over a smaller description has
 * less room under its words than the description has between its lines, so a pair whose line boxes touch reads as one
 * block; any brand size the tokens set is held to it the same way. `step` is a pair's own step in the platform's
 * place (a sheet hero's, `--bottom-sheet-hero-title-description-step`).
 */
export function titleDescriptionGap(theme: Theme, title: TextLine, description: TextLine, own?: number, step?: number) {
  const gap = own ?? theme.length(titleGapToken(theme), 2)
  return Math.max(gap, ceilThird(halfLeading(description) - halfLeading(title) + (step ?? theme.length(titleStepToken(theme), 0))))
}

/**
 * The token of the platform: a list row's own gap between its label's line box and its description's, held to
 * `titleDescriptionGap`'s least: `--list-row-description-gap` on iOS, 0 (Settings' label and description touch),
 * `--list-row-description-gap-android` on Android, 4 (Material's list item).
 */
export const rowGapToken = (theme: Theme) => (theme.isAndroid ? "--list-row-description-gap-android" : "--list-row-description-gap")

/**
 * A list row's label and description: their gap as the platform keeps it (`rowGapToken`, 0 on iOS, 4 on Android) and
 * no closer than `titleDescriptionGap` lets, and `settled`, that gap with neither the row's token nor the step a brand
 * sets, the room the row takes from its padding: a larger gap a brand sets makes the row taller and leaves the padding
 * as it is.
 */
export function rowDescriptionGap(theme: Theme, label: TextLine, description: TextLine) {
  const own = theme.isAndroid ? 4 : 0
  return {
    gap: titleDescriptionGap(theme, label, description, theme.length(rowGapToken(theme), own)),
    settled: Math.max(own, ceilThird(halfLeading(description) - halfLeading(label))),
  }
}
