import { oklchFrom, oklchLightness } from "../../theme/material"

/**
 * The reader's own bubble by day on iOS, made from a color (the messenger's green by default, or an app's accent
 * through `--message-outgoing-tint`) as a messenger's own bubble is made from its green (measured at 3x: its accent 29,170,97 gives the bubble 217,253,211 and the time 46,76,41): in Oklch the bubble
 * at a lightness of 0.9575 with 42.76% of the accent's chroma, the time at 0.3829 with 43.23%, both turned 12.8° from
 * the accent's hue; the words black; the checks and the reader's reactions in the accent (the others' at 12% over the
 * bubble); a quote's name and stripe the accent at a lightness of 0.58 at most, so they read on the tint.
 */
export const MESSAGE_OWN_BUBBLE = { lightness: 0.9575, chroma: 0.4276, timeLightness: 0.3829, timeChroma: 0.4323, hue: -12.82, quoteLightness: 0.58, wash: 0.12 } as const

/** The messenger's green (29,170,97), from which it makes its own bubble: the reader's own bubble's tint by default. */
export const MESSENGER_GREEN = "#1daa61"

/** The reader's own bubble's colors by day on iOS, from an accent. */
export function ownBubble(accent: string) {
  const o = MESSAGE_OWN_BUBBLE
  const lightness = oklchLightness(accent)
  return {
    background: oklchFrom(accent, { lightness: o.lightness, chroma: o.chroma, hue: o.hue }),
    color: "#000000",
    secondary: oklchFrom(accent, { lightness: o.timeLightness, chroma: o.timeChroma, hue: o.hue }),
    check: accent,
    accent,
    accentText: lightness != null && lightness > o.quoteLightness ? oklchFrom(accent, { lightness: o.quoteLightness, chroma: 1 }) : accent,
    wash: o.wash,
  }
}
