import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { AccessibilityInfo, Animated, Easing, Image, PanResponder, PixelRatio, Platform, StyleSheet, View, useWindowDimensions, type ImageSourcePropType, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import CheckCircle from "../../icons/plex/CheckCircle"
import InfoCircle from "../../icons/plex/InfoCircle"
import Warning from "../../icons/plex/Warning"
import XCircle from "../../icons/plex/XCircle"
import { Glass } from "../../internal/Glass"
import { useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { blurModule } from "../../internal/optional"
import { glassOpacity } from "../../internal/Overlay"
import { useReduceTransparency } from "../../internal/reduceTransparency"
import { useToastHost } from "../../internal/toastOutlet"
import { textOf } from "../../internal/children"
import { curves, stiffSpring } from "../../internal/motion"
import { titleDescriptionGap } from "../../internal/titleGap"
import { mix, withAlpha, withMultipliedHsb } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { MaterialClose } from "../Icon/material"
import { Text } from "../Text/Text"

export type ToastId = string | number
export type ToastType = "default" | "success" | "error" | "warning" | "info"

export type ToastOptions = {
  id?: ToastId
  description?: ReactNode
  /** One action, as sonner's `action`. */
  action?: { label: string; onClick: () => void }
  /**
   * Milliseconds on screen; `Infinity` stays until it is dismissed. On a device Android lengthens it to the person's
   * "Time to take action" (`getRecommendedTimeoutMillis`). @default 4000; on Android 2750, 5000 with an action
   */
  duration?: number
  /** A symbol of its own before the title (iOS); `null` or `false` shows none, as sonner's `icon: null`. */
  icon?: ReactNode
  /**
   * A picture at the start in the symbol's place (an app's new icon, a person), as Telegram's bulletins show one (a
   * teammate's). Android: a circle of 30 (`--toast-image-size`), 12 from the card's start, the words at 56, as
   * Telegram's app icon bulletin. iOS: 32 with corners of 4 (`--toast-image-radius`), 9 from the panel's start and the
   * words 9 past it, as Telegram's undo panel's picture; a top banner's in the symbol's 20. It reads as nothing: the
   * words say what it shows.
   */
  image?: ImageSourcePropType
  /** The picture's shape. @default "circle" on Android, "rounded" on iOS */
  imageShape?: "rounded" | "circle"
  /**
   * A close button, as the web's `closeButton`. Android: a close icon at the end of the toast card. iOS banners have
   * none: they close with a swipe up, and the option is ignored there.
   */
  closeButton?: boolean
  /** The close button's accessible name. @default "Close toast" */
  closeButtonAriaLabel?: string
  onDismiss?: () => void
}

export type ToastT = ToastOptions & { id: ToastId; title: ReactNode; type: ToastType; /** Counts the updates of a toast in place. */ version: number }

let toasts: ToastT[] = []
let counter = 0
/** When each toast was last shown or updated: Android shows the latest one, and the others leave. */
const stamps = new Map<ToastId, number>()
// A toast drawn again in another place (over an overlay that opened, back in the Toaster as it closed): the version that
// has come in, which does not come in again, and when its time ends, which goes on
const entered = new Map<ToastId, number>()
const deadlines = new Map<ToastId, number>()
// The version whose exit has begun: a toast drawn again in another place as it leaves (its action closed the sheet it
// stood over) finishes leaving there, its action not taken again
const exiting = new Map<ToastId, number>()
let stamp = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function show(type: ToastType, title: ReactNode, options: ToastOptions = {}): ToastId {
  const id = options.id ?? ++counter
  const previous = toasts.find((toast) => toast.id === id)
  // A toast of the same id is updated in place, as sonner does: what the update does not set it keeps
  const next: ToastT = { ...previous, ...options, id, title, type, version: (previous?.version ?? 0) + 1 }
  toasts = previous ? toasts.map((toast) => (toast.id === id ? next : toast)) : [...toasts, next]
  stamps.set(id, ++stamp)
  emit()
  return id
}

/** The Toasters mounted: sonner's toasts live in its Toaster, and go with the last one. */
let toasters = 0

function useToasterHost() {
  useEffect(() => {
    toasters++
    return () => {
      toasters--
      // A Toaster mounted again at once (StrictMode, a remount) keeps them; a screen that went keeps none of its toasts,
      // nor their callbacks, for the next one to show
      setTimeout(() => {
        if (toasters > 0 || toasts.length === 0) return
        toasts = []
        stamps.clear()
        entered.clear()
        deadlines.clear()
        exiting.clear()
        emit()
      }, 0)
    }
  }, [])
}

function dismiss(id?: ToastId) {
  const gone = toasts.filter((toast) => id === undefined || toast.id === id)
  toasts = id === undefined ? [] : toasts.filter((toast) => toast.id !== id)
  gone.forEach((toast) => {
    stamps.delete(toast.id)
    entered.delete(toast.id)
    deadlines.delete(toast.id)
    exiting.delete(toast.id)
  })
  gone.forEach((toast) => toast.onDismiss?.())
  emit()
}

/**
 * Shows a toast, as sonner on the web (`toast("Saved", { description, action })`, `toast.success`, `toast.error`,
 * `toast.dismiss`). Render one `<Toaster />` near the root of the app.
 */
export const toast = Object.assign((title: ReactNode, options?: ToastOptions) => show("default", title, options), {
  success: (title: ReactNode, options?: ToastOptions) => show("success", title, options),
  error: (title: ReactNode, options?: ToastOptions) => show("error", title, options),
  warning: (title: ReactNode, options?: ToastOptions) => show("warning", title, options),
  info: (title: ReactNode, options?: ToastOptions) => show("info", title, options),
  dismiss,
})

export type ToasterProps = {
  /**
   * iOS: where the toasts stand. iOS has no toast of its own (UIKit and SwiftUI offer none; the pills from the top are
   * the system's), so the kit takes a messenger's: `"bottom"`, Telegram iOS's panel over `bottomOffset` and the
   * keyboard, one at a time; `"top"`, iOS 26 glass banners from the top under `topOffset`, stacked. Android's toast
   * card stands at the bottom either way. @default "bottom"
   */
  placement?: "bottom" | "top"
  /** How many banners stand at once on iOS with `placement="top"`; at the bottom a new toast replaces the one shown. @default 3 */
  visibleToasts?: number
  /**
   * The height of a bar at the bottom of the screen the toasts stand over (a TabBar, a bottom Toolbar, a composer, from
   * the bottom edge, its safe area included): Android's toast card 8dp above it, iOS's panel 12, as Android and
   * Telegram lift theirs over the bottom tabs. A keyboard that stands higher lifts them over itself.
   * @default 0 (over the safe area)
   */
  bottomOffset?: number
  /**
   * iOS with `placement="top"`: the height of a bar at the top of the screen the banners stand 16 under (a Toolbar,
   * from the top edge, its safe area included), so a banner leaves the bar's back button and title readable.
   * @default 0 (16 under the safe area)
   */
  topOffset?: number
  testID?: string
}

/**
 * Where toasts appear. iOS, `placement="bottom"` (the default, the owner's): Telegram iOS's panel
 * (UndoOverlayControllerNode), a dark blur (`UIBlurEffect(.dark)`; at night over the tab bar's near-black) with corners
 * of 25, 12 from the sides and above the bottom (`bottomOffset`, or the keyboard), at least 50 tall and at most 416
 * wide (the largest phone's), its words 14 in white (a semibold title over a description, 1 apart), a symbol in the 50
 * before them, an action Regular 17 in a light accent 16 from the end; it fades in from 96% (0.3s) on Telegram's spring
 * (0.5s) and out in 0.25s, one at a time, a new one replacing it; a swipe down takes it away and a touch holds its time;
 * it stays 3s, 5s with an action, as Telegram's.
 * `placement="top"`: iOS 26 glass banners from the top, 16 under the safe area, as wide as their message between
 * 14pt gutters and centered (Toast.module.css: radius 24, 21.5 without a description, 12/14 padding, the title 15/17
 * medium, semibold over a description, the description 15/18, an action in the solid 34pt capsule with a regular
 * label; `--toast-mobile-*`), swiped up to go;
 * Android: a toast card at the bottom (a dark card, 16dp corners, 16 from the sides, 48dp for one line, a 24dp
 * icon, Regular 15 in white, the action in a light accent), above `bottomOffset` (or the keyboard): one at a time, a
 * new one replacing it; it springs up from under its place, a sideways swipe takes it away, and a touch holds its time. While an overlay
 * is open (a sheet, a dialog, a menu) the toasts stand over the one opened last, where their actions take a press,
 * each where it was and with the time it had left.
 */
export function Toaster(props: ToasterProps) {
  useToasterHost()
  const covered = useToastHost(ToasterBody, props)
  return covered ? null : <ToasterBody {...props} />
}

/**
 * The keyboard's height from the screen's bottom edge, for the bottom toasts to stand over it as Telegram's do: the
 * keyboard SystemKeyboard draws on the web; iOS's own (an iOS window never makes room for it); Android's over an
 * overlay, whose window draws edge to edge and is not resized (Android reports it over the navigation bar). In the
 * app's own window Android resizes the window for it (`adjustResize`), and the toasts' place with it.
 */
function useToastKeyboard(inOverlay: boolean, navigationBar: number) {
  const drawn = useKeyboardInset()
  const system = useKeyboardHeight(Platform.OS === "ios" || (Platform.OS === "android" && inOverlay))
  if (Platform.OS === "web") return drawn
  if (Platform.OS === "android") return system > 0 ? system + navigationBar : 0
  return system
}

/** The toasts, in the Toaster or over the overlay opened last (`inOverlay`, from its outlet). */
function ToasterBody({ placement = "bottom", visibleToasts = 3, bottomOffset = 0, topOffset = 0, inOverlay = false, testID }: ToasterProps & { inOverlay?: boolean }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const all = useSyncExternalStore(subscribe, () => toasts, () => toasts)
  const keyboard = useToastKeyboard(inOverlay, insets.bottom)
  // Over the safe area, a bar at the bottom or the keyboard, whichever stands highest
  const bottom = Math.max(insets.bottom, bottomOffset, keyboard)
  if (theme.isAndroid) return <BottomToaster all={all} theme={theme} bottom={bottom} testID={testID} />
  if (placement === "bottom") return <BottomToaster all={all} theme={theme} bottom={bottom} panel sides={{ left: insets.left, right: insets.right }} testID={testID} />
  // iOS keeps every banner mounted, so one past `visibleToasts` keeps its timer, and hides the oldest
  const shown = all.slice().reverse()
  return (
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      testID={testID}
      style={[
        styles.host,
        // The web's mobile offsets: 16 under the safe area (or under a bar, `topOffset`), 14 beside it (Toaster.tsx)
        { top: Math.max(insets.top, topOffset) + 16, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 },
      ]}
    >
      {shown.map((item, index) => (
        <ToastView key={item.id} item={item} theme={theme} hidden={index >= visibleToasts} />
      ))}
    </View>
  )
}

/**
 * The toasts at the bottom, one at a time: the latest one stands over the bottom (or the bar or the keyboard there);
 * one shown before it leaves as it comes (showing one hides the visible one). Android's toast cards stand 8 over it
 * and 16 from the sides, rising from the host's bottom edge, which clips them; iOS's panels (`panel`) 12 over it and
 * 12 from the sides and the safe area beside them (`sides`), as Telegram's.
 */
function BottomToaster({ all, theme, bottom, panel = false, sides, testID }: { all: ToastT[]; theme: Theme; bottom: number; panel?: boolean; sides?: { left: number; right: number }; testID?: string }) {
  let latest: ToastT | undefined
  for (const item of all) if (!latest || (stamps.get(item.id) ?? 0) >= (stamps.get(latest.id) ?? 0)) latest = item
  const left = PANEL.margin + (sides?.left ?? 0)
  const right = PANEL.margin + (sides?.right ?? 0)
  return (
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      testID={testID}
      style={[styles.host, panel ? [styles.panelHost, { paddingLeft: left, paddingRight: right }] : styles.androidHost, { bottom }]}
    >
      {all.map((item) => (
        // The same wrapper either way, so a toast that is replaced keeps its state as it leaves
        <View key={item.id} pointerEvents="box-none" style={item === latest ? null : panel ? [styles.replacedPanel, { left, right }] : styles.replaced}>
          <ToastView item={item} theme={theme} hidden={false} replaced={item !== latest} panel={panel} />
        </View>
      ))}
    </View>
  )
}

/** The web Toaster's symbols, in the outline colors of their types (Toast.module.css `--toast-icon-color`). */
/** An iOS toast's title over a description (Semibold 15 on a 17 line) and the description (15 on an 18 line). */
const IOS_TITLE = { fontSize: 15, lineHeight: 17 }
const IOS_DESCRIPTION = { fontSize: 15, lineHeight: 18 }

const ICONS = {
  success: { Icon: CheckCircle, color: "--color-text-success-outline" },
  error: { Icon: XCircle, color: "--color-text-danger-outline" },
  warning: { Icon: Warning, color: "--color-text-warning-outline" },
  info: { Icon: InfoCircle, color: "--color-text-info-outline" },
} as const

/** The toast card: slate at 92%, near-black at 96% in dark mode. */
const cardFill = (scheme: "light" | "dark") => (scheme === "dark" ? "rgba(24, 24, 24, 0.96)" : "rgba(39, 47, 56, 0.92)")
/**
 * iOS's toast panel, Telegram iOS's (UndoOverlayControllerNode): 12 from the sides and above the bottom, corners of 25,
 * at least 50 tall, at most 416 wide; its words 14 on a 17 line, 10 over and under them; a symbol of 24 in the 50 before
 * them (16 in without one); its action Regular 17, 16 from the end, its words 20 past the message's; light, the dark
 * blur (`UIBlurEffect(.dark)`: on the web the 20px blur, 1.8 saturation and white 0.11 at 73% Apple gives it), opaque
 * with Reduce Transparency; at night the tab bar's near-black under it, which the blur leaves as it is.
 */
const PANEL = {
  margin: 12,
  radius: 25,
  minHeight: 50,
  maxWidth: 416,
  lead: 50,
  icon: 24,
  inset: 16,
  text: { fontSize: 14, lineHeight: 17 },
  action: { fontSize: 17, lineHeight: 22 },
  tint: "rgba(28, 28, 28, 0.73)",
  filter: "blur(20px) saturate(180%)",
  opaque: "#2C2C2E",
  night: "#1C1C1D",
} as const
/** The panel's action: the accent with its hue at 93.3% and its saturation at 61%, as Telegram's undo. */
/** A toast's picture (`image`) at its size and shape in the place it stands. */
function ToastImage({ item, theme, place }: { item: ToastT; theme: Theme; place: "card" | "panel" | "banner" }) {
  const size = place === "banner" ? 20 : theme.length("--toast-image-size", place === "card" ? 30 : 32)
  const shape = item.imageShape ?? (theme.isAndroid ? "circle" : "rounded")
  const radius = shape === "circle" ? size / 2 : Math.min(size / 2, theme.length("--toast-image-radius", 4))
  return (
    <Image
      source={item.image!}
      accessible={false}
      accessibilityIgnoresInvertColors
      resizeMode="cover"
      testID="toast-image"
      style={[{ width: size, height: size, borderRadius: radius }, place === "card" ? styles.cardImage : null]}
    />
  )
}

const panelAction = (theme: Theme) => withMultipliedHsb(theme.colors.accent, 0.933, 0.61, 1)
/**
 * Telegram's spring timing (`kCAMediaTimingFunctionSpring`: a CASpringAnimation of mass 3, stiffness 1000 and damping
 * 500, overdamped, its settling time fitted to the animation's), as an easing: it leaves at once and eases into place,
 * most of the way in its first third.
 */
const TELEGRAM_SPRING = (() => {
  const omega = Math.sqrt(1000 / 3)
  const zeta = 500 / (2 * Math.sqrt(1000 * 3))
  const root = omega * Math.sqrt(zeta * zeta - 1)
  const slow = -zeta * omega + root
  const fast = -zeta * omega - root
  const at = (t: number) => 1 - (fast * Math.exp(slow * t) - slow * Math.exp(fast * t)) / (fast - slow)
  // Settled within a thousandth
  const settle = Math.log((1000 * fast) / (fast - slow)) / -slow
  const end = at(settle)
  return (x: number) => (x >= 1 ? 1 : at(x * settle) / end)
})()

/** The toast card's action (#85CAFF / #6CB7FF): the accent half white, 40% in dark mode. */
const cardAction = (theme: Theme) => mix("#FFFFFF", theme.material.primary, theme.scheme === "dark" ? 0.4 : 0.5)
/**
 * Android's toast card rises from under its place (its height and the 8 above and under it) on a spring of damping
 * ratio 0.8 and stiffness 400, and drops back over 175ms on an ease-in quad, with no fade.
 */
const CARD_SPRING = stiffSpring(400, 0.8)
const CARD_EXIT = { duration: 175, easing: curves.easeInQuad }
/** The toast card's place: the card, 8 above and under it, 16 at each side (the host's padding). */
const CARD_INSET = { block: 8, inline: 16 }
/**
 * A swiped toast card goes on past a third of its place's width; a flick of 2000 px/s (about 0.76dp per ms, the unit
 * of PanResponder's velocity) throws it on a spring of stiffness 100 and no bounce toward twice its width.
 */
const CARD_FLING = { velocity: 0.76, spring: stiffSpring(100) }

function ToastView({ item, theme, hidden, replaced = false, panel: atBottom = false }: { item: ToastT; theme: Theme; hidden: boolean; replaced?: boolean; panel?: boolean }) {
  // iOS: the banner's slide and fade, the panel's scale; Android: the toast card's spring up. A toast drawn again where
  // it has come in stands there at once
  const wasLeaving = exiting.get(item.id) === item.version
  const [progress] = useState(() => new Animated.Value(entered.get(item.id) === item.version && !wasLeaving ? 1 : 0))
  // iOS's panel fades on a clock of its own, quicker than its scale
  const [fade] = useState(() => new Animated.Value(entered.get(item.id) === item.version && !wasLeaving ? 1 : 0))
  // iOS: the banner's drag up, the panel's down; Android: the swipe sideways
  const [drag] = useState(() => new Animated.Value(0))
  const android = theme.isAndroid
  const panel = !android && atBottom
  const reduceTransparency = useReduceTransparency()
  // A tablet (600dp at its narrowest) or a screen in landscape
  const viewport = useWindowDimensions()
  const wide = viewport.width >= viewport.height || viewport.width >= 600
  // The toast card's size: it rises by its height, and is swiped across its width
  const [card, setCard] = useState({ width: 360, height: 56 })
  // Android: a touch holds the toast card's time, which starts again in full as it ends
  const hold = useRef<{ pause: () => void; resume: () => void } | null>(null)
  // The version that is leaving: an update in place brings the toast back
  const [leavingVersion, setLeavingVersion] = useState<number | null>(wasLeaving ? item.version : null)
  const leaving = leavingVersion === item.version
  const version = useRef(item.version)
  // The version whose exit has begun, at once: its action runs once, however fast it is pressed again
  const left = useRef<number | null>(wasLeaving ? item.version : null)
  const leave = () => {
    if (left.current === version.current) return
    left.current = version.current
    exiting.set(item.id, version.current)
    setLeavingVersion(version.current)
    // An update stops the exit (the entrance takes the value over), and the toast stays
    const done = ({ finished }: { finished: boolean }) => {
      if (finished) dismiss(item.id)
    }
    if (android && !theme.reducedMotion) Animated.timing(progress, { toValue: 0, ...CARD_EXIT, useNativeDriver: false }).start(done)
    else if (panel) {
      // Telegram's panel fades out in 0.25s as it shrinks back toward 96%
      const time = { toValue: 0, duration: theme.reducedMotion ? 0 : 250, easing: curves.easeOut, useNativeDriver: false }
      Animated.parallel([Animated.timing(progress, time), Animated.timing(fade, time)]).start(done)
    } else Animated.timing(progress, { toValue: 0, duration: theme.reducedMotion ? 0 : 200, easing: Easing.in(Easing.cubic), useNativeDriver: false }).start(done)
  }
  // The width a toast card is swiped across: its place, the card and the 16 at each side, so at its end it is off the
  // screen
  const span = card.width + 2 * CARD_INSET.inline
  // Swiped away, a toast card goes on to the side and is gone (200ms, accelerating)
  const swipeAway = (direction: number) => {
    if (left.current === version.current) return
    left.current = version.current
    exiting.set(item.id, version.current)
    setLeavingVersion(version.current)
    Animated.timing(drag, { toValue: direction * span, duration: theme.reducedMotion ? 0 : 200, easing: curves.accelerate, useNativeDriver: false }).start(({ finished }) => {
      if (finished) dismiss(item.id)
    })
  }
  // Flung, it springs on toward twice its width from the finger's speed, and is gone once it has crossed its width
  const fling = (velocity: number) => {
    if (theme.reducedMotion) return swipeAway(Math.sign(velocity))
    if (left.current === version.current) return
    left.current = version.current
    exiting.set(item.id, version.current)
    setLeavingVersion(version.current)
    const width = span
    let gone = false
    const away = () => {
      if (gone) return
      gone = true
      dismiss(item.id)
    }
    const crossed = drag.addListener(({ value }) => {
      if (Math.abs(value) > width) {
        drag.removeListener(crossed)
        drag.stopAnimation()
        away()
      }
    })
    // PanResponder's velocity is per ms, a spring's per second. An update stops it (the toast stays)
    Animated.spring(drag, { toValue: Math.sign(velocity) * 2 * width, velocity: velocity * 1000, ...CARD_FLING.spring, useNativeDriver: false }).start(({ finished }) => {
      drag.removeListener(crossed)
      if (finished) away()
    })
  }
  // Back in its place over 200ms, on the default accelerate-decelerate curve
  const back = () => Animated.timing(drag, { toValue: 0, duration: theme.reducedMotion ? 0 : 200, easing: curves.accelerateDecelerate, useNativeDriver: false }).start()
  // The gesture is made once: it reads the platform and the exit of the current render
  const live = useRef({ android, panel, leave, swipeAway, fling, back, width: span })
  useLayoutEffect(() => {
    live.current = { android, panel, leave, swipeAway, fling, back, width: span }
  })
  useEffect(() => {
    version.current = item.version
    // Drawn again in another place as it was leaving: it is gone, its dismissal told
    if (exiting.get(item.id) === item.version) {
      dismiss(item.id)
      return
    }
    // Drawn again in another place: it has come in and been told, and its time goes on
    const resumed = entered.get(item.id) === item.version
    entered.set(item.id, item.version)
    // An update brings back a toast that was being swiped away
    drag.setValue(0)
    // The toaster is a polite live region, which Android and the web read; VoiceOver is told
    const text = [textOf(item.title), textOf(item.description)].filter(Boolean).join(". ")
    if (text && Platform.OS === "ios" && !resumed) AccessibilityInfo.announceForAccessibility(text)
    // An update in place starts its time again; `Infinity` stays until it is dismissed, as sonner. Android keeps a
    // a toast 2750ms (its long duration), 5000 with an action (a prolonged one)
    // iOS's panel 3000, 5000 with an action, as Telegram's
    const duration = item.duration ?? (android || panel ? (item.action ? 5000 : android ? 2750 : 3000) : 4000)
    const timed = Number.isFinite(duration)
    let active = true
    let held = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = (ms: number) => {
      clearTimeout(timer)
      if (!active || held) return
      deadlines.set(item.id, Date.now() + ms)
      timer = setTimeout(() => live.current.leave(), ms)
    }
    const arm = () => {
      if (!timed) return
      // Android lengthens a timeout to the person's "Time to take action" (getRecommendedTimeoutMillis)
      if (Platform.OS === "android" && AccessibilityInfo.getRecommendedTimeoutMillis) {
        AccessibilityInfo.getRecommendedTimeoutMillis(duration).then(start, () => start(duration))
      } else {
        start(duration)
      }
    }
    if (resumed) {
      progress.setValue(1)
      fade.setValue(1)
      const deadline = deadlines.get(item.id)
      if (timed) start(deadline != null ? Math.max(0, deadline - Date.now()) : duration)
    } else if (android && !theme.reducedMotion) {
      // The toast card's time starts once it has risen: the spring rests within 0.75 of a pixel and under 46.875
      // pixels a second (in the progress, over the card's way up)
      const pixels = PixelRatio.get() * (card.height + 2 * CARD_INSET.block)
      Animated.spring(progress, { toValue: 1, ...CARD_SPRING, restDisplacementThreshold: 0.75 / pixels, restSpeedThreshold: 46.875 / pixels, useNativeDriver: false }).start(
        ({ finished }) => {
          if (finished) arm()
        },
      )
    } else if (panel) {
      // Telegram's panel: its scale from 96% on its spring over 0.5s, its fade over 0.3s
      const still = theme.reducedMotion
      Animated.parallel([
        Animated.timing(progress, { toValue: 1, duration: still ? 0 : 500, easing: TELEGRAM_SPRING, useNativeDriver: false }),
        Animated.timing(fade, { toValue: 1, duration: still ? 0 : 300, easing: curves.easeInOut, useNativeDriver: false }),
      ]).start()
      arm()
    } else {
      Animated.timing(progress, { toValue: 1, duration: theme.reducedMotion ? 0 : 300, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
      arm()
    }
    // Android's toast card keeps still while it is touched, then takes its full time again
    hold.current = {
      pause: () => {
        held = true
        clearTimeout(timer)
      },
      resume: () => {
        held = false
        arm()
      },
    }
    return () => {
      active = false
      hold.current = null
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.version])
  // A toast card that another replaces leaves as the new one comes
  useEffect(() => {
    if (replaced) live.current.leave()
  }, [replaced])
  const [responder] = useState(() =>
    PanResponder.create({
      // The banner moves up, the panel down; the toast card sideways, as on Android
      onMoveShouldSetPanResponder: (_, gesture) => (live.current.android ? Math.abs(gesture.dx) >= 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) : Math.abs(gesture.dy) > 4),
      // The banner follows the finger up and the panel down, each resisting the other way; the toast card follows it
      // either way
      onPanResponderMove: (_, gesture) => drag.setValue(live.current.android ? gesture.dx : live.current.panel ? Math.max(0, gesture.dy) : Math.min(0, gesture.dy)),
      onPanResponderRelease: (_, gesture) => {
        if (live.current.android) {
          // A flick throws it; past a third of its width it goes on that way; else it comes back
          if (Math.abs(gesture.vx) > CARD_FLING.velocity) live.current.fling(gesture.vx)
          else if (Math.abs(gesture.dx) > live.current.width / 3) live.current.swipeAway(Math.sign(gesture.dx) || 1)
          else live.current.back()
          return
        }
        if (live.current.panel ? gesture.dy > 24 || gesture.vy > 0.8 : gesture.dy < -24 || Math.abs(gesture.vy) > 0.8) live.current.leave()
        else Animated.spring(drag, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start()
      },
      onPanResponderTerminate: () => {
        if (live.current.android) live.current.back()
      },
    }),
  )
  const act = () => {
    if (left.current === version.current) return
    item.action?.onClick()
    leave()
  }
  // A leaving toast takes no more touches
  const touches = leaving ? ("none" as const) : ("auto" as const)
  const display = hidden ? ("none" as const) : undefined
  if (android) {
    const described = item.description != null
    const symbol = item.type !== "default" ? ICONS[item.type] : null
    // A typed toast card shows its symbol in white, as Android's icons on the dark card
    const icon = item.image != null ? null : item.icon !== undefined ? item.icon : symbol ? <symbol.Icon size={24} color="#FFFFFF" /> : null
    const action = cardAction(theme)
    // The card itself never presses down: on Android only a card that is one big button does, and the toast's action is
    // its own button
    const release = () => hold.current?.resume()
    return (
      <Animated.View
        {...responder.panHandlers}
        accessibilityRole="alert"
        pointerEvents={touches}
        // A touch holds its time
        onTouchStart={() => hold.current?.pause()}
        onTouchEnd={release}
        onTouchCancel={release}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout
          setCard((current) => (current.width === width && current.height === height ? current : { width, height }))
        }}
        style={[
          styles.card,
          {
            backgroundColor: cardFill(theme.scheme),
            paddingEnd: item.action || item.closeButton ? 0 : 16,
            // It fades as it is swiped across only on a wide screen (a tablet, or landscape); a phone's keeps opaque
            opacity: wide ? drag.interpolate({ inputRange: [-span, 0, span], outputRange: [0, 1, 0], extrapolate: "clamp" }) : 1,
            // From under the host's clipped edge: its height and the 8 above and under it
            transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [card.height + 2 * CARD_INSET.block, 0] }) }, { translateX: drag }],
            display,
          },
        ]}
      >
        {item.image != null ? <ToastImage item={item} theme={theme} place="card" /> : icon ? <View style={styles.cardIcon}>{icon}</View> : null}
        {/* Beside an icon two lines stand 8 from the card's top and foot, as Telegram's TwoLineLayout beside its picture;
            with none they keep the one-line card's 14, as nothing else gives the card its room */}
        <View style={[styles.cardText, described && (icon || item.image != null) ? styles.cardTwoLines : null]}>
          {/* One line: Regular 15; over a subtitle the title is Medium 14, the subtitle 13 */}
          <Text color="#FFFFFF" style={described ? [{ fontSize: 14, lineHeight: 18 }, theme.font("medium")] : { fontSize: 15, lineHeight: 20 }}>
            {item.title}
          </Text>
          {described ? (
            <Text color="#FFFFFF" style={{ fontSize: 13, lineHeight: 16, marginTop: titleDescriptionGap(theme, { fontSize: 14, lineHeight: 18 }, { fontSize: 13, lineHeight: 16 }, 0) }}>
              {item.description}
            </Text>
          ) : null}
        </View>
        {item.action ? (
          <Pressable
            accessibilityRole="button"
            disabled={leaving}
            onPress={act}
            // The toast card's undo button: 12/8 inside 8 of margin, its press the action color at 10% in 6dp corners
            style={({ pressed }) => [styles.cardAction, pressed ? { backgroundColor: withAlpha(action, 0.1) } : null]}
          >
            <Text color={action} style={{ fontSize: 14, lineHeight: 18, ...theme.font("medium") }}>
              {item.action.label}
            </Text>
          </Pressable>
        ) : null}
        {item.closeButton ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.closeButtonAriaLabel ?? "Close toast"}
            disabled={leaving}
            onPress={leave}
            style={({ pressed }) => [styles.cardClose, pressed ? { backgroundColor: "rgba(255, 255, 255, 0.12)" } : null]}
          >
            <MaterialClose size={24} color="rgba(255, 255, 255, 0.7)" />
          </Pressable>
        ) : null}
      </Animated.View>
    )
  }
  if (panel) {
    const described = item.description != null
    const symbol = item.type !== "default" ? ICONS[item.type] : null
    // A typed panel shows its symbol in white, as Telegram's on its dark panel
    const icon = item.icon !== undefined ? item.icon : symbol ? <symbol.Icon size={PANEL.icon} color="#FFFFFF" /> : null
    const pictured = item.image != null
    const iconShown = pictured || (icon != null && icon !== false)
    const release = () => hold.current?.resume()
    const night = theme.scheme === "dark"
    // The dark blur by day: expo-blur's on an iPhone, a backdrop filter on the web; opaque without either
    const blur = !night && !reduceTransparency && Platform.OS === "ios" ? blurModule() : null
    const webBlur = !night && !reduceTransparency && Platform.OS === "web"
    const fill = night ? PANEL.night : blur ? "transparent" : webBlur ? PANEL.tint : PANEL.opaque
    return (
      <Animated.View
        {...responder.panHandlers}
        accessibilityRole="alert"
        pointerEvents={touches}
        // A touch holds its time
        onTouchStart={() => hold.current?.pause()}
        onTouchEnd={release}
        onTouchCancel={release}
        style={[
          styles.panel,
          {
            backgroundColor: fill,
            opacity: fade,
            transform: [{ translateY: drag }, { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
            display,
          },
          webBlur ? ({ backdropFilter: PANEL.filter, WebkitBackdropFilter: PANEL.filter } as ViewStyle) : null,
        ]}
      >
        {blur ? <blur.BlurView tint="dark" intensity={100} style={StyleSheet.absoluteFill} /> : null}
        {pictured ? (
          // Telegram's picture: 9 before it and 9 after it, the words past them
          <View style={styles.panelImage}>
            <ToastImage item={item} theme={theme} place="panel" />
          </View>
        ) : iconShown ? (
          <View style={styles.panelIcon}>{icon}</View>
        ) : null}
        {/* The message ends 12 from the panel's end, 20 short of an action's words */}
        <View style={[styles.panelText, iconShown ? null : styles.panelTextAlone]}>
          <Text weight={described ? "semibold" : "regular"} color="#FFFFFF" style={PANEL.text}>
            {item.title}
          </Text>
          {described ? (
            <Text weight="regular" color="#FFFFFF" style={[PANEL.text, styles.panelDescription]}>
              {item.description}
            </Text>
          ) : null}
        </View>
        {item.action ? (
          <Pressable accessibilityRole="button" disabled={leaving} onPress={act} style={styles.panelAction}>
            {/* Held, its words dim to 40%; one line of at most 200, giving way to the message's least room */}
            {({ pressed }) => (
              <Text weight="regular" color={panelAction(theme)} numberOfLines={1} style={[PANEL.action, pressed ? styles.panelActionHeld : null]}>
                {item.action!.label}
              </Text>
            )}
          </Pressable>
        ) : null}
      </Animated.View>
    )
  }
  const described = item.description != null
  const symbol = item.type !== "default" ? ICONS[item.type] : null
  // sonner's `icon: null` takes the type's symbol away, as `false` does
  const icon = item.icon !== undefined ? item.icon : symbol ? <symbol.Icon size={20} color={theme.color(symbol.color)} /> : null
  // The web toast sets its title at --font-weight-medium, semibold over a description (500 and 600): on the web the
  // named weights are the phone's 510 and 590, a device's system font takes 500 and 600 for them
  const titleWeight = Platform.OS === "web" ? fontWeight(theme.token(described ? "--font-weight-semibold" : "--font-weight-medium")) : undefined
  return (
    <Animated.View
      {...responder.panHandlers}
      accessibilityRole="alert"
      pointerEvents={touches}
      // An offset, not a transform: a transform would stop the glass's blur on the web
      style={[styles.iosWrap, { top: Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }), drag), display, opacity: glassOpacity(progress, !leaving) }]}
    >
      {/* Without a description it is a capsule, half the 43 of a line; with one it keeps the banner's 24 */}
      <Glass radius={described ? 24 : 21.5} elevation="raised" fillToken="--toast-mobile-background" style={styles.iosToast}>
        {/* sonner's 16pt icon box, 3 into the padding and 4 before the gap, holds the 20pt symbol over its edges: the
            message starts 42 from the toast's edge, and a line of text alone keeps the toast 43 high */}
        {/* The symbol and the message are one piece of the row, so a long message wraps its own lines beside the
            symbol, as the web's; only a button wraps, under them */}
        <View style={styles.iosMessage}>
          {item.image != null ? (
            <View style={styles.iosIcon}>
              <ToastImage item={item} theme={theme} place="banner" />
            </View>
          ) : icon != null && icon !== false ? (
            <View style={styles.iosIcon}>{icon}</View>
          ) : null}
          {/* Beside a button the message keeps 8em, and a button that would leave it less wraps under it */}
          <View style={[styles.iosText, item.action ? { minWidth: 8 * 15 } : null]}>
          <Text weight={described ? "semibold" : "medium"} style={{ fontSize: IOS_TITLE.fontSize, lineHeight: IOS_TITLE.lineHeight, fontWeight: titleWeight }}>
            {item.title}
          </Text>
          {described ? (
            // The web toast's description is the opaque secondary gray, not the phone's 50% label
            // As far under the title's words as under its own first line's at least: the title's 17 line leaves less
            // room under its words than the description's 18
            <Text color={theme.colors.textSecondary} style={{ ...IOS_DESCRIPTION, marginTop: titleDescriptionGap(theme, IOS_TITLE, IOS_DESCRIPTION, 0) }}>
              {item.description}
            </Text>
          ) : null}
          </View>
        </View>
        {item.action ? (
          <Pressable
            accessibilityRole="button"
            disabled={leaving}
            onPress={act}
            // A 34pt capsule in a 44pt target
            hitSlop={5}
            style={({ pressed }) => [styles.iosAction, { backgroundColor: theme.color("--color-background-primary-solid"), opacity: pressed ? 0.7 : 1 }]}
          >
            <Text weight="regular" color={theme.color("--color-text-primary-solid")} style={{ fontSize: 15, lineHeight: 20 }}>
              {item.action.label}
            </Text>
          </Pressable>
        ) : null}
      </Glass>
    </Animated.View>
  )
}

/** A `--font-weight-*` token as a font weight. */
function fontWeight(value: unknown) {
  return typeof value === "number" || typeof value === "string" ? (String(value) as "500") : undefined
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: 0, right: 0, gap: 8, zIndex: 1000 },
  // As wide as its message, up to the gutters, in the middle of the screen
  iosWrap: { alignSelf: "center", maxWidth: "100%" },
  // 12/14 of padding inside sonner's 1px border, transparent on a phone
  iosToast: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, paddingVertical: 13, paddingHorizontal: 15 },
  iosIcon: { width: 16, height: 16, marginStart: -3, marginEnd: 4, justifyContent: "center", alignItems: "flex-start" },
  iosMessage: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1, minWidth: 0 },
  iosText: { flexShrink: 1, minWidth: 0 },
  iosAction: { minHeight: 34, paddingVertical: 7, paddingHorizontal: 14, borderRadius: 9999, alignItems: "center", justifyContent: "center" },
  // Android's toast card: a 16dp-cornered card at least 48 tall, the text 16 in (56 past a 24dp icon at 16)
  card: { minHeight: 48, borderRadius: 16, flexDirection: "row", alignItems: "center", paddingStart: 16, maxWidth: 600, alignSelf: "center", width: "100%", overflow: "hidden" },
  cardIcon: { width: 24, height: 24, marginEnd: 16, alignItems: "center", justifyContent: "center" },
  // Telegram's app icon bulletin: 12 from the card's start (the card's 16 less 4), 8 over and under it, the words at 56
  cardImage: { marginStart: -4, marginEnd: 14, marginVertical: 8 },
  cardText: { flex: 1, minWidth: 0, paddingVertical: 14 },
  cardTwoLines: { paddingVertical: 8 },
  cardAction: { marginHorizontal: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  // The toast cards' place: the whole screen above the bottom (or the bar there), clipped at its bottom edge
  androidHost: { top: 0, justifyContent: "flex-end", paddingHorizontal: 16, paddingBottom: 8, overflow: "hidden" },
  // A toast card that another replaces, in its place as it leaves
  replaced: { position: "absolute", left: 16, right: 16, bottom: 8 },
  // iOS's panels' place: the whole screen above the bottom (or the bar or the keyboard there), 12 over it
  panelHost: { top: 0, justifyContent: "flex-end", paddingBottom: PANEL.margin },
  // A panel that another replaces, in its place as it leaves (its sides from the host's)
  replacedPanel: { position: "absolute", bottom: PANEL.margin },
  panel: {
    minHeight: PANEL.minHeight,
    borderRadius: PANEL.radius,
    borderCurve: "continuous",
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    maxWidth: PANEL.maxWidth,
    alignSelf: "center",
  },
  panelIcon: { width: PANEL.lead, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  panelImage: { paddingHorizontal: 9, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  // At least 8 of its 14s wide beside an action, as the banner keeps its message (Codex on 0.189.0)
  panelText: { flex: 1, minWidth: 8 * 14, paddingVertical: 10, marginEnd: 12 },
  panelTextAlone: { paddingStart: PANEL.inset, minWidth: 8 * 14 + PANEL.inset },
  panelDescription: { marginTop: 1 },
  // 8 of its own before its words and 16 after them, the panel's height
  panelAction: { alignSelf: "stretch", justifyContent: "center", paddingStart: 8, paddingEnd: PANEL.inset, flexShrink: 1, maxWidth: 200 + 8 + PANEL.inset },
  panelActionHeld: { opacity: 0.4 },
  cardClose: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
})
