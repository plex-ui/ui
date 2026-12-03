import { isValidElement, type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { IconDefaultsProvider } from "../components/Icon/createIcon"
import type { Theme } from "../theme/types"

/**
 * How large a message's leading picture stands (an Alert's indicator, a Tip's icon), as TipKit's mini tip sets its
 * three kinds: `small`, the symbol on the first line, as a tip's; `symbol`, a larger symbol at the start, the text
 * and the actions in a column beside it; `image`, a picture (an app's icon, a photo) at the start, its top on the
 * title's line.
 */
export type LeadingSize = "small" | "symbol" | "image"

/** Whether a leading element is one of the kit's icons (it takes a size and a color) rather than a picture of its own. */
export function isIconElement(node: ReactNode) {
  return isValidElement(node) && typeof (node.type as { iconName?: unknown }).iconName === "string"
}

/**
 * A larger leading picture's size, its gap to the text and how far under the title line's top it stands. iOS: TipKit's
 * mini tip (its Figma kit), a symbol of 34 18 from the text, its top 6 under the title's capitals (10 under its 17/22
 * line), and an image of 64 12 from the text, its top on the line's. Android: Material's list item, a leading avatar of
 * 40 and an image of 56, 16 from the text, on the first line's top. `prefix` names the tokens (`--alert-indicator`,
 * `--tip-icon`): `-symbol-size`, `-symbol-gap`, `-symbol-offset`, `-image-size`, `-image-gap`, `-image-offset`.
 */
export function leadingMetrics(theme: Theme, size: Exclude<LeadingSize, "small">, prefix: string) {
  const android = theme.isAndroid
  return size === "symbol"
    ? {
        size: theme.length(`${prefix}-symbol-size`, android ? 40 : 34),
        gap: theme.length(`${prefix}-symbol-gap`, android ? 16 : 18),
        offset: theme.length(`${prefix}-symbol-offset`, android ? 0 : 10),
      }
    : {
        size: theme.length(`${prefix}-image-size`, android ? 56 : 64),
        gap: theme.length(`${prefix}-image-gap`, android ? 16 : 12),
        offset: theme.length(`${prefix}-image-offset`, 0),
      }
}

/**
 * A larger leading picture in a square of `size`, the text after it: one of the kit's icons drawn in `color` so its
 * circle fills the square (a Plex icon draws its circle 20 of its 24, the box overhanging by the rest); a picture of
 * its own (an app's icon, a round mark) keeps its colors and its size, in the square's middle, and one that sets
 * `absoluteFill` or a size of 100% fills the square, so it takes the size the theme sets.
 */
export function LeadingPicture({ children, size, color }: { children: ReactNode; size: number; color: string }) {
  if (!isIconElement(children)) return <View style={[styles.own, { width: size, height: size }]}>{children}</View>
  const box = (size * 24) / 20
  return (
    <IconDefaultsProvider size={box} color={color}>
      <View style={[styles.icon, { width: size, height: size }]}>
        <View style={{ margin: (size - box) / 2 }}>{children}</View>
      </View>
    </IconDefaultsProvider>
  )
}

const styles = StyleSheet.create({
  own: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
  icon: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
})
