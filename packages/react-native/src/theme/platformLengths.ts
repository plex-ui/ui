import type { PlatformStyle } from "./types"

/**
 * Lengths the kit sets per platform, which the CSS tokens cannot (they draw one look per name): `theme.length` returns
 * them with no fallback, and a brand's own token still wins. A screen of an app's own reads them to match the kit, as a
 * card's leading mark at an Alert's symbol size.
 *
 * The larger leading pictures of an Alert (`--alert-indicator-*`) and a Tip (`--tip-icon-*`), as TipKit's mini tip
 * sets them on iOS (a symbol of 34 18 from the text, its top 10 under the title line's; an image of 64 12 from it) and
 * Material's list item on Android (a leading avatar of 40 and an image of 56, 16 from the text).
 */
const LEADING = {
  ios: { "symbol-size": 34, "symbol-gap": 18, "symbol-offset": 10, "image-size": 64, "image-gap": 12, "image-offset": 0 },
  android: { "symbol-size": 40, "symbol-gap": 16, "symbol-offset": 0, "image-size": 56, "image-gap": 16, "image-offset": 0 },
} as const

function leading(platform: PlatformStyle) {
  const table: Record<string, number> = {}
  for (const prefix of ["--alert-indicator", "--tip-icon"]) {
    for (const [key, value] of Object.entries(LEADING[platform])) table[`${prefix}-${key}`] = value
  }
  return table
}

/**
 * A sheet's hero: its symbol (iOS 26's 56pt hero symbol, Material's 24dp hero icon), its large symbol (iOS's 56 on
 * both, over a title set large as iOS's on Android: a teammate's) and a mark over its media, a little larger than a
 * message's leading image (64, 56).
 */
const HERO = {
  ios: { "--bottom-sheet-hero-icon-size": 56, "--bottom-sheet-hero-icon-size-large": 56, "--bottom-sheet-hero-media-icon-size": 72 },
  android: { "--bottom-sheet-hero-icon-size": 24, "--bottom-sheet-hero-icon-size-large": 56, "--bottom-sheet-hero-media-icon-size": 64 },
} as const

/**
 * A profile's actions (ActionTiles): on iOS the contact card's, tiles 100 apart in the middle, the label 6 under the
 * 50pt glass button, the badge 4 over its top and 8 past its edge; on Android Telegram's tiles sharing the row's width
 * (a pitch of 0), the label inside (ActionTiles' `--action-tiles-tile-*`), the badge 2 over and 4 past.
 */
const ACTION_TILES = {
  ios: { "--action-tiles-pitch": 100, "--action-tiles-label-gap": 6, "--action-tiles-badge-rise": 4, "--action-tiles-badge-overhang": 8 },
  android: { "--action-tiles-pitch": 0, "--action-tiles-label-gap": 8, "--action-tiles-badge-rise": 2, "--action-tiles-badge-overhang": 4 },
} as const

/** A bar's title's action (Toolbar.Title `action`): 10 after the words on iOS (the bar's item gap), 6 on Android. */
const TOOLBAR = {
  ios: { "--toolbar-title-action-gap": 10 },
  android: { "--toolbar-title-action-gap": 6 },
} as const

/**
 * A page's first block under its bar on Android: Telegram's first card 4 under its bar's 56 row, 9 under its circles; a
 * first heading 21 and an intro header 13 under the bar, as far under its circles as iOS's under its buttons.
 */
const PAGE = { ios: {}, android: { "--page-content-padding-top-android": 4, "--page-heading-top-android": 21, "--page-intro-top-android": 13 } }

/** An Android sheet's content side, Telegram's 12 (`useSheetSide`): an app's own sheet content reads it as the kit's sheet does. */
const SHEET = { ios: {}, android: { "--bottom-sheet-android-padding-inline": 12 } }

/**
 * A picture choice's picture (PictureChoice): iOS's app icon of Telegram's, 63 with its corners in proportion; Android's
 * tile of 58 round a circle of 42.
 */
const PICTURE_CHOICE = { ios: { "--picture-choice-size": 63, "--picture-choice-picture-size": 63 }, android: { "--picture-choice-size": 58, "--picture-choice-picture-size": 42 } }

/**
 * A section's room (SectionHeading): 32 under the section before it, 12 over its content, by the names the heading reads
 * on each platform (`-android` on Android), so a layout that keeps a section's room without a heading reads the same.
 */
const SECTION = {
  ios: { "--section-heading-space-before": 32, "--section-heading-space-after": 12 },
  android: { "--section-heading-space-before-android": 32, "--section-heading-space-after-android": 12 },
} as const

export const PLATFORM_LENGTHS: Record<PlatformStyle, Readonly<Record<string, number>>> = {
  ios: { ...leading("ios"), ...HERO.ios, ...ACTION_TILES.ios, ...TOOLBAR.ios, ...PAGE.ios, ...SHEET.ios, ...SECTION.ios, ...PICTURE_CHOICE.ios },
  android: { ...leading("android"), ...HERO.android, ...ACTION_TILES.android, ...TOOLBAR.android, ...PAGE.android, ...SHEET.android, ...SECTION.android, ...PICTURE_CHOICE.android },
}
