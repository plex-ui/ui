import { useEffect, useState } from "react"
import { Platform, View } from "react-native"
import type { Theme } from "../theme/types"
import { focusVisible, lastInputKeyboard } from "./a11y"

const web = Platform.OS === "web"

/**
 * The platform's keyboard focus ring, which the kit draws itself on the web (React Native Web leaves a focused control
 * unmarked; a phone's system draws its own under Full Keyboard Access or a hardware keyboard): iOS's focus ring, 3pt
 * in the app's tint round the control's edge (UIKit's focus ring style, a border thickness of 3); Material 3's focus
 * indicator, 3dp in the secondary role, 2dp outside the control.
 */
export function focusRingStyle(theme: Theme) {
  return theme.isAndroid ? { width: 3, offset: 2, color: theme.material.secondary } : { width: 3, offset: 0, color: theme.colors.accent }
}

type FocusEvent = { target?: unknown; nativeEvent?: { target?: unknown } }

/**
 * Whether a control shows its focus ring on the web, and the handlers that follow its focus: a focus from the keyboard
 * (`:focus-visible`, after a key) shows it, a blur or a press from a pointer takes it away (a tap never marks a
 * control), and Space or Enter, which press it from the keyboard, keep it. A phone shows nothing of its own.
 */
export function useFocusRing() {
  const [shown, setShown] = useState(false)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    // Listening to the page's input from the first control, so that the first Tab counts
    if (web) lastInputKeyboard()
  }, [])
  // A key on a control a pointer focused brings its ring, as the browser's own `:focus-visible` does once the keyboard
  // is used (Tab and the modifiers, which move on or wait for a key, do not)
  useEffect(() => {
    const page = (globalThis as { document?: KeyListening }).document
    if (!web || !focused || shown || !page) return
    const onKey = (event: { key?: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }) => {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.key != null && QUIET_KEYS.has(event.key))) return
      setShown(true)
    }
    page.addEventListener("keydown", onKey, true)
    return () => page.removeEventListener("keydown", onKey, true)
  }, [focused, shown])
  return {
    shown: web && shown,
    onFocus: (event: FocusEvent) => {
      if (!web) return
      setFocused(true)
      setShown(lastInputKeyboard() && focusVisible(event.target ?? event.nativeEvent?.target))
    },
    onBlur: () => {
      setFocused(false)
      setShown(false)
    },
    pressIn: () => {
      if (web && !lastInputKeyboard()) setShown(false)
    },
  }
}

type KeyListening = {
  addEventListener: (type: string, listener: (event: { key?: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }) => void, capture: boolean) => void
  removeEventListener: (type: string, listener: (event: { key?: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }) => void, capture: boolean) => void
}

/** Keys that leave a pointer's focus unmarked: Tab moves on, the modifiers wait for a key. */
const QUIET_KEYS = new Set(["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"])

/**
 * The ring round a box `top`, `bottom`, `left` and `right` in from its parent's edges, its corners `radius` (the
 * box's), drawn outside the box by the ring's offset and width.
 */
export function FocusRing({ theme, radius, top = 0, bottom = 0, left = 0, right = 0 }: { theme: Theme; radius: number; top?: number; bottom?: number; left?: number; right?: number }) {
  const ring = focusRingStyle(theme)
  const out = ring.offset + ring.width
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: top - out, bottom: bottom - out, left: left - out, right: right - out, borderWidth: ring.width, borderColor: ring.color, borderRadius: radius + out }}
    />
  )
}
