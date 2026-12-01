import { Platform } from "react-native"

/**
 * A count's line cut on the web to the top of its capitals and its baseline (CSS `text-box`), so that a capsule which
 * centers it centers its digits to the pixel. A browser rounds the font's ascent and descent to whole pixels and gives
 * an odd pixel of leading to the bottom, which stood a counter's digits 0.23 to 0.37 high; a phone lays its line out
 * unrounded. The digits' overshoot past the cut still shows; a browser without `text-box` keeps the whole line.
 */
export const CAP_CENTER = Platform.OS === "web" ? ({ textBox: "trim-both cap alphabetic", overflow: "visible" } as object) : null
