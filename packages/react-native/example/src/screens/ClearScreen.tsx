import { Button, Glass, IconButton, Text } from "@plexui/react-native"
import { CloseBold } from "@plexui/react-native/icons"
import { Platform, StyleSheet, View, type ViewStyle } from "react-native"

declare const location: { hash: string } | undefined

/**
 * A stage for reading the clear glass's light against iOS 27.2's (the reference app's `cc-<ground>` screen, the same
 * parts at the same places): an empty capsule (the light alone), an empty 44 circle, a close circle, a 44 pill, a 52 wide
 * capsule, the clear button at its sizes and a rounded square, over one ground: `ground=` in the link (black, g<level>,
 * white, blue, orange, gradient). On the web the stage covers the gallery.
 */
export function ClearScreen() {
  const web = Platform.OS === "web"
  return (
    <View testID="clear-stage" style={[styles.stage, { backgroundColor: GROUND.color }, web ? ({ backgroundImage: GROUND.image } as unknown as ViewStyle) : null]}>
      <View style={styles.column}>
        <Glass clear radius={30} style={{ width: 240, height: 60, borderRadius: 30 }} testID="clear-empty" />
        <View style={styles.row}>
          <Glass clear radius={22} style={{ width: 44, height: 44, borderRadius: 22 }} />
          <IconButton icon={<CloseBold />} mobileMaterial="clear" accessibilityLabel="Close" />
          <Button mobileMaterial="clear" variant="soft" color="secondary">
            Follow
          </Button>
        </View>
        <Glass clear radius={26} style={{ width: 300, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" }}>
          <Text variant="headline" color="#ffffff">
            Continue
          </Text>
        </Glass>
        <View style={[styles.row, { gap: 16 }]}>
          <Button mobileMaterial="clear" variant="soft" color="secondary" size="sm">
            Small
          </Button>
          <Button mobileMaterial="clear" variant="soft" color="secondary">
            Regular
          </Button>
          <Button mobileMaterial="clear" variant="soft" color="secondary" size="lg">
            Large
          </Button>
        </View>
        <Glass clear radius={28} style={{ width: 120, height: 120, borderRadius: 28 }} />
      </View>
    </View>
  )
}

/** The link's ground, read as the page loads (the gallery writes its own state over the link once it renders). */
const GROUND = (() => {
  const name = (typeof location !== "undefined" ? new URLSearchParams(location.hash.replace(/^#/, "")).get("ground") : null) ?? "g128"
  const level = /^g(\d+)$/.exec(name)
  if (level) return { color: `rgb(${level[1]}, ${level[1]}, ${level[1]})`, image: undefined }
  const colors: Record<string, string> = { black: "#000000", white: "#ffffff", blue: "rgb(0, 122, 255)", orange: "rgb(255, 148, 0)", green: "rgb(51, 153, 77)" }
  if (name === "stripes") return { color: "#ffffff", image: "repeating-linear-gradient(90deg, #000000 0 6px, #ffffff 6px 12px)" }
  if (name === "gradient") return { color: "#1a1a4d", image: "linear-gradient(to bottom, rgb(26, 26, 77), rgb(230, 102, 77))" }
  return { color: colors[name] ?? "#808080", image: undefined }
})()

const styles = StyleSheet.create({
  stage: { flex: 1, minHeight: 874 },
  column: { position: "absolute", left: 24, top: 140, gap: 24, alignItems: "flex-start" },
  row: { flexDirection: "row", alignItems: "center", gap: 24 },
})
