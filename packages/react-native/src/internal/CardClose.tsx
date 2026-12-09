import { StyleSheet, View } from "react-native"
import { buttonColors } from "../components/Button/Button"
import X from "../icons/plex/X"
import { TelegramClose } from "../components/Icon/material"
import { withAlpha } from "../theme/material"
import { useTheme } from "../theme/ThemeProvider"
import type { Theme } from "../theme/types"
import { Pressable } from "./Pressable"

/**
 * The close of a card that can be dismissed (Tip, Alert): the platform's close in a gray circle at the card's top end.
 * iOS: iOS 26's TipKit close, a 30 circle in the system's secondary fill (120, 120, 128 at 16%, 32% at night) under a
 * semibold cross of 16 in the secondary label, in a 44 target, its centre at the centre of the card's corner arc (26 in
 * from the top and the end of a 26 corner), so the circle is concentric with the corner. Android: Telegram's chat list
 * hint's close (DialogsHintCell: `msg_close`, a 14 cross in its 24 box, in the gray of secondary words, no fill at rest,
 * a circle of the press's ripple in a 36 target; the owner's), the cross ending on the card's end line 20 short of its
 * end as a row's switch does, and standing on the line it closes (`CardClose`'s `line`). `clear`: how far from the
 * card's end its words stop, 8 short of the cross (`circle` is the cross's drawn width there).
 */
export function cardCloseMetrics(theme: Theme, radius: number) {
  if (theme.isAndroid) {
    const circle = 14
    const target = 36
    return { target, circle, icon: 24, top: 16 - (target - circle) / 2, end: 20 - (target - circle) / 2, clear: 20 + circle + 8 }
  }
  const circle = 30
  const target = 44
  const offset = Math.max(0, radius - target / 2)
  // The cross: a Plex X of 21 draws its strokes 11.7 across, as SF's xmark at 16 semibold
  return { target, circle, icon: 21, top: offset, end: offset, clear: offset + target / 2 + circle / 2 + 8 }
}

/**
 * A dismissible card's close (`cardCloseMetrics`), standing at its top end. On Android it stands on what it closes, as
 * a row's switch on its row (the owner's: one vertical): `line` its middle on a line of the card (the title's, its top
 * and height in the card), `"middle"` in the middle of a card of words alone; 16 under the top without one.
 */
export function CardClose({ onPress, label, radius, line, testID }: { onPress?: () => void; label: string; radius: number; line?: { top: number; height: number } | "middle"; testID?: string }) {
  const theme = useTheme()
  const m = cardCloseMetrics(theme, radius)
  const android = theme.isAndroid
  const middle = android && line === "middle"
  const top = android && line != null && line !== "middle" ? line.top + line.height / 2 - m.target / 2 : m.top
  const tonal = buttonColors(theme, "secondary", "soft", false, false)
  const fill = android ? tonal.background : theme.scheme === "dark" ? "rgba(120, 120, 128, 0.32)" : "rgba(120, 120, 128, 0.16)"
  const ink = android ? tonal.text : theme.colors.labelSecondary
  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={[styles.target, middle ? styles.inMiddle : { position: "absolute", top, end: m.end }, { width: m.target, height: m.target }]}
    >
      {({ pressed }) =>
        android ? (
          // No fill at rest: the press's ripple, a circle as large as the target
          <View style={[styles.circle, { width: m.target, height: m.target, borderRadius: m.target / 2, backgroundColor: pressed ? withAlpha(theme.colors.text, 0.1) : "transparent" }]}>
            <TelegramClose size={m.icon} color={theme.colors.labelSecondary} />
          </View>
        ) : (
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
        )
      }
    </Pressable>
  )
  return middle ? (
    <View pointerEvents="box-none" style={[styles.middle, { end: m.end }]}>
      {button}
    </View>
  ) : (
    button
  )
}

const styles = StyleSheet.create({
  target: { alignItems: "center", justifyContent: "center" },
  inMiddle: { position: "relative" },
  middle: { position: "absolute", top: 0, bottom: 0, justifyContent: "center" },
  circle: { alignItems: "center", justifyContent: "center" },
  held: { opacity: 0.6 },
})
