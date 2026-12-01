import { Platform } from "react-native"

/** The kit's face, Inter: its ascent and descent of its size (1984 and 494 of its 2048), about 1.21 from one to the other. */
const ASCENT = 1984 / 2048
const DESCENT = 494 / 2048

/** A phone's: half the leading and the face's ascent, unrounded. */
const phoneBaseline = (lineHeight: number, size: number) => (lineHeight - size * (ASCENT + DESCENT)) / 2 + size * ASCENT

/**
 * How far a line's baseline stands under its top: half its leading and the face's ascent. A phone lays the line out
 * unrounded; a browser rounds the face's ascent and descent to whole pixels and the half leading down to one (Chromium
 * and WebKit alike), so there 17 on a line of 22.67 has its baseline 17 under the top rather than 17.5, 14 on 17 at 14
 * rather than 13.58, 11 on 13 at 10 rather than 10.49, and 16 on 24 at 18 (its ascent of 15.5 rounds up). Text set by
 * its baselines takes this, so it stands where it should on both.
 */
export const baselineIn =
  Platform.OS === "web"
    ? (lineHeight: number, size: number) => {
        const ascent = Math.round(size * ASCENT)
        return Math.floor((lineHeight - ascent - Math.round(size * DESCENT)) / 2) + ascent
      }
    : phoneBaseline

/** How much lower a browser draws a line's baseline than a phone (higher where it is negative); none on a phone. */
export const baselineShift = (lineHeight: number, size: number) => baselineIn(lineHeight, size) - phoneBaseline(lineHeight, size)
