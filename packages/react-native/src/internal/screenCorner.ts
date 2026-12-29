/**
 * The corner radius of an iPhone's screen by its size in points, portrait. No public API tells it, so it is read from
 * the device profiles of Xcode 27 (`DeviceCornerRadius`). A size two models share takes the rounder one: a corner
 * rounder than the screen asks for only stands further from the bezel, a tighter one runs under it.
 */
const SCREEN_CORNERS: Record<string, number> = {
  "375x667": 0, // SE (2nd and 3rd generation)
  "375x812": 44, // 12 mini, 13 mini (X, XS, 11 Pro: 39)
  "390x844": 47.33, // 12, 13, 14, 16e, 17e
  "393x852": 55, // 14 Pro, 15, 15 Pro, 16
  "402x874": 62, // 16 Pro, 17, 17 Pro, 18 Pro
  "414x896": 41.5, // XR, 11 (XS Max, 11 Pro Max: 39)
  "420x912": 62, // Air
  "428x926": 53.33, // 12 Pro Max, 13 Pro Max, 14 Plus
  "430x932": 55, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  "440x956": 62, // 16 Pro Max, 17 Pro Max, 18 Pro Max
}

/** The screen's corner radius for a window of this size, or undefined where it is no iPhone's whole screen. */
export function screenCorner(width: number, height: number): number | undefined {
  return SCREEN_CORNERS[`${Math.round(Math.min(width, height))}x${Math.round(Math.max(width, height))}`]
}

/**
 * iOS: a floating sheet's bottom corners, 8 in from the screen's edges, by the screen's own corner: 10 tighter, and 19 on
 * a square screen. Measured on iOS 27.2: 52 on 62 (iPhone 17 Pro), 45 on 55 (16), 37 on 47 (16e), 19 on 0 (SE). 44 where
 * the window is no iPhone's whole screen.
 */
export const floatCorner = (screen: number | undefined) => (screen == null ? 44 : Math.max(19, screen - 10))
