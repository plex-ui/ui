import { StyleSheet, View } from "react-native"
import { buttonColors } from "../components/Button/Button"
import X from "../icons/plex/X"
import { useTheme } from "../theme/ThemeProvider"
import type { Theme } from "../theme/types"
import { Pressable } from "./Pressable"

/**
 * The close of a card that can be dismissed (Tip, Alert): the platform's close in a gray circle at the card's top end.
 * iOS: iOS 26's TipKit close, a 30 circle in the system's secondary fill (120, 120, 128 at 16%, 32% at night) under a
 * semibold cross of 16 in the secondary label, in a 44 target, its centre at the centre of the card's corner arc (26 in
 * from the top and the end of a 26 corner), so the circle is concentric with the corner. Android: Pixel's Settings
 * cards' close, a 28 tonal gray circle under a 20 cross, 16 under the card's top and 20 from its end, in a 48 target.
 * `clear`: how far from the card's end its words stop, 8 short of the circle.
 */
export function cardCloseMetrics(theme: Theme, radius: number) {
  if (theme.isAndroid) {
    const circle = 28
    const target = 48
    return { target, circle, icon: 20, top: 16 - (target - circle) / 2, end: 20 - (target - circle) / 2, clear: 20 + circle + 8 }
  }
  const circle = 30
  const target = 44
  const offset = Math.max(0, radius - target / 2)
  // The cross: a Plex X of 21 draws its strokes 11.7 across, as SF's xmark at 16 semibold
  return { target, circle, icon: 21, top: offset, end: offset, clear: offset + target / 2 + circle / 2 + 8 }
}

/** A dismissible card's close (`cardCloseMetrics`), standing at its top end. */
export function CardClose({ onPress, label, radius, testID }: { onPress?: () => void; label: string; radius: number; testID?: string }) {
  const theme = useTheme()
  const m = cardCloseMetrics(theme, radius)
  const android = theme.isAndroid
  const tonal = buttonColors(theme, "secondary", "soft", false, false)
  const fill = android ? tonal.background : theme.scheme === "dark" ? "rgba(120, 120, 128, 0.32)" : "rgba(120, 120, 128, 0.16)"
  const ink = android ? tonal.text : theme.colors.labelSecondary
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={[styles.target, { width: m.target, height: m.target, top: m.top, end: m.end }]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.circle,
            { width: m.circle, height: m.circle, borderRadius: m.circle / 2, backgroundColor: android && pressed ? tonal.pressed : fill },
            // iOS's buttons dim as they are held
            !android && pressed ? styles.held : null,
          ]}
        >
          <X size={m.icon} color={android && pressed && tonal.pressedText ? tonal.pressedText : ink} />
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  target: { position: "absolute", alignItems: "center", justifyContent: "center" },
  circle: { alignItems: "center", justifyContent: "center" },
  held: { opacity: 0.6 },
})
