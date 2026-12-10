import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from "react"
import { Animated, Easing, Modal, Platform, StyleSheet, View, type BlurEvent, type EasingFunction, type ViewStyle } from "react-native"
import { FixedTextSize, useTheme } from "../theme/ThemeProvider"
import type { Theme } from "../theme/types"
import { isTypingElement, lastInputKeyboard } from "./a11y"
import { liquidGlassModule } from "./optional"
import { NO_SHEET_INSET, SheetFloatInsetContext, SheetInsetContext, SheetSideContext } from "../components/BottomSheet/context"
import { criticalSpringEasing } from "./motion"
import { StackSlotContext } from "./stackSlot"
import { useStillCopy } from "./stillCopy"
import { ToastOutlet } from "./toastOutlet"

/** How an overlay moves: a dialog, a sheet (a panel that crosses the screen) or a menu. */
export type OverlayMotion = "dialog" | "sheet" | "menu"

export type OverlayTiming = {
  enter: number
  exit: number
  enterEasing: EasingFunction
  exitEasing: EasingFunction
  /** A wait before the entrance in ms. @default 0 */
  enterDelay?: number
}

/**
 * The times and curves of an overlay, as the CSS motion tokens give them (variables-semantic.css, Dialog.module.css,
 * Menu.module.css): `--motion-enter` / `--motion-exit` (`-large` for a sheet) on `--cubic-enter` and
 * `--cubic-exit-snappy` (`--cubic-exit` for a sheet); an iOS sheet rides UIKit's spring instead (500ms both ways).
 * With reduced motion the exit is at once (the motion tokens
 * resolve to 0) and the entrance is a fade on iOS's time and curve (`--motion-reduced-enter-dialog`, `-menu`), which
 * the components draw without a slide or a scale.
 */
export function overlayTiming(theme: Theme, motion: OverlayMotion = "dialog"): OverlayTiming {
  const large = motion === "sheet"
  const exit = theme.duration(large ? "--motion-exit-large" : "--motion-exit", large ? 200 : 150)
  const exitEasing = large ? curve(theme, "--cubic-exit", [0.8, 0, 0.4, 1]) : curve(theme, "--cubic-exit-snappy", [0.65, 0, 0.4, 1])
  if (theme.reducedMotion) {
    const menu = motion === "menu"
    return {
      enter: theme.duration(menu ? "--motion-reduced-enter-menu" : "--motion-reduced-enter-dialog", menu ? 500 : 350),
      exit,
      enterEasing: menu ? curve(theme, "--cubic-reduced-enter-menu", [0.4, 1, 0.7, 1]) : curve(theme, "--cubic-reduced-enter-dialog", [0.3, 1, 0.7, 1]),
      exitEasing,
    }
  }
  if (theme.isAndroid && motion === "dialog") {
    // An Android alert runs the platform's dialog animation: a scale over 220ms and a fade over 150, both ways. The
    // progress runs at an even pace for the 220, and the dialog draws each curve from it (`androidDialogMotion`)
    return { enter: ANDROID_DIALOG.scale, exit: ANDROID_DIALOG.scale, enterEasing: Easing.linear, exitEasing: Easing.linear }
  }
  if (theme.isAndroid) {
    // Android: a sheet opens in 400ms on an ease-out quint after a 20ms wait and leaves in 250 on an ease-out; a popup
    // unrolls on its own clock (Menu) and leaves in 150, fading as it lifts (with ObjectAnimator's accelerate-decelerate
    // curve)
    return large
      ? { enter: 400, exit: 250, enterEasing: bezier(0.23, 1, 0.32, 1), exitEasing: bezier(0, 0, 0.58, 1), enterDelay: 20 }
      : { enter: 200, exit: 150, enterEasing: bezier(0, 0, 0.2, 1), exitEasing: ACCELERATE_DECELERATE }
  }
  if (large) {
    // iOS's sheet, measured frame by frame (a UIKit sheet's presentation layers on the iOS 26.2 and 27.2 simulators,
    // medium, large and a custom detent; iOS 27.2's screen recorded at 60fps under a frame clock, presented and
    // dismissed, large and medium): a critically damped spring of ω 18.2 rad/s both ways, within a point of its place
    // at 500ms; so the sheet slides in from the screen's edge rather than appearing
    return { enter: IOS_SHEET.duration, exit: IOS_SHEET.duration, enterEasing: IOS_SHEET.easing, exitEasing: IOS_SHEET.easing }
  }
  return {
    enter: theme.duration("--motion-enter", 250),
    exit,
    enterEasing: curve(theme, "--cubic-enter", [0.19, 1, 0.22, 1]),
    exitEasing,
  }
}

/**
 * iOS's sheet presentation: UIKit's critically damped spring, ω 18.2 rad/s, over 500ms both ways. The same spring takes
 * a sheet a drag let go back to its place or away, at the finger's speed (BottomSheet).
 */
export const IOS_SHEET = { omega: 18.2, duration: 500, easing: criticalSpringEasing(18.2, 500) }

/** One easing per curve: a new function each render would restart a running animation. */
const curves = new Map<string, EasingFunction>()

/** Android's AccelerateDecelerateInterpolator, (1 − cos πt) / 2: the default curve of an Android animator. */
export const ACCELERATE_DECELERATE: EasingFunction = Easing.inOut(Easing.sin)

/** Android's dialog animation (Animation.Dialog), which an Android alert keeps: the scale's and the fade's times. */
export const ANDROID_DIALOG = { scale: 220, fade: 150 } as const

/**
 * The scale and opacity of an Android dialog from the overlay's even progress: the scale 0.9 to 1 on a decelerate
 * quint over 220ms, the fade on a decelerate cubic over the first 150, the same curves when it leaves.
 */
export function androidDialogMotion(progress: Animated.Value, opening: boolean) {
  const fadeEnd = ANDROID_DIALOG.fade / ANDROID_DIALOG.scale
  return {
    // Leaving, the time runs back from 1: a decelerating curve in time reads as an accelerating one in the progress
    opacity: opening
      ? progress.interpolate({ inputRange: [0, fadeEnd], outputRange: [0, 1], easing: DECELERATE_CUBIC, extrapolate: "clamp" })
      : progress.interpolate({ inputRange: [1 - fadeEnd, 1], outputRange: [0, 1], easing: Easing.cubic, extrapolate: "clamp" }),
    scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1], easing: opening ? DECELERATE_QUINT : QUINT, extrapolate: "clamp" }),
  }
}

const DECELERATE_CUBIC = Easing.out(Easing.cubic)
const QUINT = Easing.poly(5)
const DECELERATE_QUINT = Easing.out(QUINT)

/** A `cubic-bezier()` token as an easing. */
function curve(theme: Theme, name: string, fallback: [number, number, number, number]): EasingFunction {
  const value = theme.token(name)
  const match = typeof value === "string" ? /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(value) : null
  const [x1, y1, x2, y2] = match ? match.slice(1).map(Number) : fallback
  return bezier(x1, y1, x2, y2)
}

/** A cubic Bézier easing, one per curve. */
function bezier(x1: number, y1: number, x2: number, y2: number): EasingFunction {
  const key = `${x1},${y1},${x2},${y2}`
  let easing = curves.get(key)
  if (!easing) {
    easing = Easing.bezier(x1, y1, x2, y2)
    curves.set(key, easing)
  }
  return easing
}

const RestoreContext = createContext(false)

export type OverlayRestoreProps = {
  /** Overlays mounted open inside it stand in place; off, they come in as usual. @default true */
  active?: boolean
  children?: ReactNode
}

/**
 * Overlays restored as they stood: inside it a Dialog, a BottomSheet, an ActionSheet or a Menu mounted already open
 * stands in its place at once, with no entrance, as Android restores a DialogFragment after its Activity is made again
 * (a change of language, a turn of the screen) and iOS a presented view controller it restores. Wrap the screens drawn
 * again, for the first frame after such a change; an overlay opened later comes in as usual, and outside it one mounted
 * open comes in as one opened later does.
 */
export function OverlayRestore({ active = true, children }: OverlayRestoreProps) {
  return <RestoreContext.Provider value={active}>{children}</RestoreContext.Provider>
}

/**
 * An overlay mounted open in an `OverlayRestore`, in its first opening: it stands in place, with no entrance. Its
 * parts with clocks of their own (a menu's morph, Android's unroll) start them at their end. Closed, it opens anew.
 */
export function useRestored(open: boolean) {
  const restore = useContext(RestoreContext)
  const [restored, setRestored] = useState(() => restore && open)
  if (restored && !open) setRestored(false)
  return restored
}

/**
 * Keeps an overlay mounted while it animates out: `progress` runs 0 to 1 as it opens and back as it closes, and
 * `mounted` turns false once it has closed. The timing is a dialog's (`overlayTiming`) unless given. With `fromPaint`
 * an opening from nothing starts its clock on the browser's first frame drawn of it, as UIKit presents a view once it is
 * laid out: React Native Web's timing reads the clock as it starts, and a heavy sheet laid out and painted after that
 * (a long list) stood most of the way up in its first frame drawn, then crept the rest. `restored`: its first opening
 * stands at 1 at once (an overlay mounted open in an `OverlayRestore`).
 */
export function usePresence(open: boolean, timing: Partial<OverlayTiming> = {}, fromPaint = false, restored = false) {
  const theme = useTheme()
  const base = overlayTiming(theme)
  const { enter = base.enter, exit = base.exit, enterEasing = base.enterEasing, exitEasing = base.exitEasing, enterDelay = base.enterDelay ?? 0 } = timing
  const [exiting, setExiting] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    setExiting(!open)
  }
  // From nothing even when it mounts open: an overlay mounted open comes in as one opened later does, as UIKit animates
  // a presentation whenever it comes (iOS already waited a frame before showing one); one restored stands in place
  const [progress] = useState(() => new Animated.Value(open && restored ? 1 : 0))
  const first = useRef(true)
  useEffect(() => {
    // Its first opening stands at once when it is restored (iOS shows it a frame after it mounts)
    const firstOpening = open && first.current
    if (open) first.current = false
    if (firstOpening && restored) {
      progress.setValue(1)
      return
    }
    const animation = Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: open ? enter : exit,
      easing: open ? enterEasing : exitEasing,
      delay: open ? enterDelay : 0,
      useNativeDriver: false,
    })
    const start = () =>
      animation.start(({ finished }) => {
        if (finished && !open) setExiting(false)
      })
    // From nothing, the clock starts a frame after the first one drawn of the overlay (its layout and paint done): the
    // first frame it shows stands where it starts. One that opens again on its way out goes on from where it stands
    let frame: number | null = null
    let from = 1
    progress.stopAnimation((value) => (from = value))
    if (open && fromPaint && Platform.OS === "web" && from === 0 && typeof requestAnimationFrame === "function") {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = null
          start()
        })
      })
    } else start()
    return () => {
      if (frame != null) cancelAnimationFrame(frame)
      animation.stop()
    }
  }, [open, progress, enter, exit, enterEasing, exitEasing, enterDelay, fromPaint, restored])
  return { mounted: open || exiting, progress }
}

export type OverlayProps = {
  open: boolean
  /** Called on a tap outside, Android's back and the web's Escape, when `dismissible`. */
  onDismiss: () => void
  /** The dim over the screen; transparent for a menu. */
  scrim?: string
  /** A tap outside, back or Escape dismisses it. An iOS alert asks for an action instead. @default true */
  dismissible?: boolean
  /**
   * Android's back, the web's Escape and a screen reader's escape go one step back instead (a sheet's page closes),
   * whether or not it is dismissible; a tap outside still dismisses it.
   */
  onBack?: () => void
  /** Its times and curves from the motion tokens (`overlayTiming`). @default "dialog" */
  motion?: OverlayMotion
  /** The time of the entrance in ms, in place of the token's. */
  enter?: number
  /** The time of the exit in ms, in place of the token's. */
  exit?: number
  /** The exit's curve, in place of the platform's: an iOS sheet a drag let go leaves on its spring at the finger's speed. */
  exitEasing?: EasingFunction
  /** Called once it has left: its exit has ended and it is gone. */
  onExited?: () => void
  /** The scrim's opacity from the progress, when it does not follow the progress itself (an Android dialog's fade). */
  scrimOpacity?: (progress: Animated.Value, open: boolean) => Animated.AnimatedInterpolation<number> | Animated.AnimatedMultiplication
  /**
   * Its owner's word that this opening restores one that stood open (`useRestored` of the owner's own `open`), for an
   * owner that holds the overlay closed while it measures (a panel at its source): mounted open in an `OverlayRestore`,
   * it stands in place once it opens. By default the overlay's own `open` at its mount says it.
   */
  restored?: boolean
  testID?: string
  /**
   * The overlay, given its opening progress (0 to 1), whether it is opening, and `focus`: props for the element that
   * carries its role (a dialog's `alertdialog`, a sheet's `dialog`), which takes the first focus on the web. Lay it
   * out with `pointerEvents="box-none"` wrappers.
   */
  children: (progress: Animated.Value, open: boolean, focus: OverlayFocus) => ReactNode
}

/**
 * Web props for the element of an overlay that carries its role. The Modal's focus trap focuses the first focusable
 * element as it opens: a dialog's field raised a phone's keyboard, and its first button showed a focus ring. The
 * overlay's own element takes that first focus instead, without a ring, as a web Dialog's content takes it when
 * nothing in it should (Radix's focus scope). Once focus moves on it leaves the tab order again, so Tab and
 * Shift+Tab wrap between the controls, as the trap expects. Elsewhere it is empty.
 */
export type OverlayFocus = { tabIndex?: -1; onBlur?: (event: BlurEvent) => void; style?: ViewStyle }

/**
 * The layer of every overlay (dialog, sheet, menu): a transparent RN `Modal` over the app with an optional scrim that
 * fades with the overlay. One host for all of them, so focus, the back button and the screen reader behave alike. A
 * still copy of a part (a stack's bar drawn on the screen it leaves) opens none: its overlays are the live part's, and
 * a Modal would stand outside the copy, in reach and read.
 */
export function Overlay(props: OverlayProps) {
  return useStillCopy() ? null : (
    <OpenedOnce open={props.open}>
      <OverlayLayer {...props} />
    </OpenedOnce>
  )
}
Overlay.displayName = "Overlay"

/**
 * An overlay's parts left unmounted until it first opens: a screen holding dialogs and sheets never shown renders none
 * of them. Once opened they stay, for the way out and the next opening. One opened after it was mounted comes in as
 * one opened later does, though an `OverlayRestore` around it is active: only one mounted open stands in place.
 */
export function OpenedOnce({ open, children }: { open: boolean; children: ReactNode }) {
  const [mountedOpen] = useState(open)
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)
  if (!opened) return null
  return mountedOpen ? children : <RestoreContext.Provider value={false}>{children}</RestoreContext.Provider>
}

function OverlayLayer({ open, onDismiss, scrim = "transparent", dismissible = true, onBack, motion, enter, exit, exitEasing, onExited, scrimOpacity, restored: restoredProp, testID, children }: OverlayProps) {
  const theme = useTheme()
  // Mounted open in an OverlayRestore: restored as it stood, with no entrance (closed before it showed, iOS showing it a
  // frame later, it opens anew)
  const ownRestored = useRestored(open)
  const restored = restoredProp ?? ownRestored
  // On iOS an overlay that opens while another one leaves waits for it: a Modal presented while another is dismissed
  // is presented from it, and UIKit takes it away with it (a menu item that opens a dialog showed no dialog). It looks
  // a frame later, once an overlay closed in the same change has marked itself leaving.
  const ios = Platform.OS === "ios"
  const clear = useSyncExternalStore(subscribeLeaving, noneLeaving, noneLeaving)
  const [looked, setLooked] = useState(false)
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!open || !ios) return
    const frame = requestAnimationFrame(() => setLooked(true))
    return () => cancelAnimationFrame(frame)
  }, [open, ios])
  if (!open && (held || looked)) {
    setHeld(false)
    setLooked(false)
  }
  if (open && !held && (!ios || (looked && clear))) setHeld(true)
  const show = open && (held || !ios)
  // The overlay's own element takes the first focus each time it opens on the web, until focus leaves it
  const [entry, setEntry] = useState(true)
  const [shown, setShown] = useState(show)
  if (shown !== show) {
    setShown(show)
    if (show) setEntry(true)
  }
  const focus: OverlayFocus =
    Platform.OS === "web" && entry && show
      ? {
          tabIndex: -1,
          // Focus that moves to another element takes it out of the tab order; a window that loses focus (another
          // app, the page around a preview) does not, so the element keeps its focus
          onBlur: (event) => {
            const next = (event.nativeEvent as { relatedTarget?: unknown }).relatedTarget
            if (event.target === event.currentTarget && next != null) setEntry(false)
          },
          style: styles.entry,
        }
      : NO_FOCUS
  const root = useRef<ComponentRef<typeof View>>(null)
  useKeptTyping(Platform.OS === "web" && motion === "menu" && show, root)
  const timing = overlayTiming(theme, motion)
  // A sheet's and a dialog's opening is timed from its first frame drawn; a menu's own clock starts as it is placed
  const { mounted, progress } = usePresence(show, { ...timing, enter: enter ?? timing.enter, exit: exit ?? timing.exit, exitEasing: exitEasing ?? timing.exitEasing }, motion !== "menu", restored)
  const wasMounted = useRef(mounted)
  useEffect(() => {
    if (wasMounted.current && !mounted) onExited?.()
    wasMounted.current = mounted
  }, [mounted, onExited])
  // An iOS overlay leaves when UIKit has dismissed its Modal, not when it fades out: the Modal stays, hidden, until
  // its `onDismiss` (UIKit's completion), so the next one is not presented during the dismissal
  const [presented, setPresented] = useState(false)
  if (ios && mounted && !presented) setPresented(true)
  const dismissing = ios && presented && !mounted
  const leaving = (mounted && !show) || dismissing
  useLayoutEffect(() => {
    if (!leaving || !ios) return
    return markLeaving()
  }, [leaving, ios])
  // A dismissal that never reports back (a Modal never presented) holds the next overlay only briefly
  useEffect(() => {
    if (!dismissing) return
    const timer = setTimeout(() => setPresented(false), DISMISS_TIMEOUT)
    return () => clearTimeout(timer)
  }, [dismissing])
  if (!mounted && !dismissing) return null
  return (
    // Android's back and the web's Escape close it as a tap outside does: an overlay that is not dismissible waits for an
    // action (Android's `setCancelable(false)`)
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onBack ?? (dismissible ? onDismiss : ignore)}
      onDismiss={ios ? () => setPresented(false) : undefined}
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={ORIENTATIONS}
    >
      {mounted ? (
        // A closing overlay takes no more touches: an action cannot run twice while it fades
        <View
          ref={root}
          style={StyleSheet.absoluteFill}
          pointerEvents={show ? "box-none" : "none"}
          onAccessibilityEscape={show ? (onBack ?? (dismissible ? onDismiss : undefined)) : undefined}
          // A web click in the overlay goes no further: React carries it from the Modal's portal up to the trigger's
          // own tree, where a List row whose Select opens from the whole row took a click on the scrim and opened its
          // menu again. Only the click: the responders listen on the document, and a press there is the click
          {...(Platform.OS === "web" ? { onClick: stopClick } : null)}
          testID={testID}
        >
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: scrim, opacity: scrimOpacity ? scrimOpacity(progress, show) : progress }]} />
          {/* A plain touch target, not a Pressable: on the web a Pressable takes focus (even at tabIndex -1, the Modal's
              focus trap focuses its first descendant), and Escape closes the overlay there; a screen reader skips it */}
          <View
            importantForAccessibility="no"
            aria-hidden
            style={StyleSheet.absoluteFill}
            onStartShouldSetResponder={dismissible && show ? yes : undefined}
            onResponderRelease={dismissible && show ? onDismiss : undefined}
            // A tap on the web is followed by the browser's own mouse events and click at its point, which land on what
            // is under the overlay once it closes (a sheet's row that opens the same menu again): the scrim's touch
            // ends without them
            {...(Platform.OS === "web" ? { onTouchEnd: endTouch as never } : null)}
            testID={testID ? `${testID}-scrim` : undefined}
          />
          {/* An overlay covers the screen: what it holds stands on the screen's bottom, not a floating sheet's, its
              lists are no sections of a ListStack under it, and a plain list in it keeps to its panel, not to the
              sides of a sheet it was opened from (Codex on 0.193.0) */}
          <StackSlotContext.Provider value={null}>
            <SheetFloatInsetContext.Provider value={0}>
              <SheetSideContext.Provider value={0}>
                {/* A menu or a sheet opened from a bar is no bar: its words take the text size again (Codex on 0.196.0) */}
                <FixedTextSize fixed={false}>
                  <SheetInsetContext.Provider value={NO_SHEET_INSET}>{children(progress, show, focus)}</SheetInsetContext.Provider>
                </FixedTextSize>
              </SheetSideContext.Provider>
            </SheetFloatInsetContext.Provider>
          </StackSlotContext.Provider>
          {/* The toasts shown while it is open stand over it, where their actions take a press */}
          <ToastOutlet active={show} />
        </View>
      ) : null}
    </Modal>
  )
}

const ignore = () => {}
const stopClick = (event: { stopPropagation?: () => void }) => event.stopPropagation?.()
const endTouch = (event: { cancelable?: boolean; preventDefault?: () => void; nativeEvent?: { cancelable?: boolean } }) => {
  if (event.cancelable !== false && event.nativeEvent?.cancelable !== false) event.preventDefault?.()
}
const yes = () => true
const NO_FOCUS: OverlayFocus = {}

const styles = StyleSheet.create({
  // Focused by the trap, not by a person: no ring, as the web demos' focused heading (`outline-none`)
  // (`outline-style: auto`, the browser's focus ring, ignores a zero width: the style goes too)
  entry: { outlineWidth: 0, outlineStyle: "none" as "solid" },
})

/** How long an iOS overlay waits for its Modal's `onDismiss` before it lets the next one present. */
const DISMISS_TIMEOUT = 1000

/** The overlays leaving on iOS, which an opening overlay waits for. */
let leavingCount = 0
const leavingListeners = new Set<() => void>()
const noneLeaving = () => leavingCount === 0
OverlayLayer.displayName = "OverlayLayer"

function subscribeLeaving(listener: () => void) {
  leavingListeners.add(listener)
  return () => {
    leavingListeners.delete(listener)
  }
}
function markLeaving() {
  leavingCount += 1
  leavingListeners.forEach((listener) => listener())
  return () => {
    leavingCount -= 1
    leavingListeners.forEach((listener) => listener())
  }
}

const ORIENTATIONS = ["portrait", "portrait-upside-down", "landscape", "landscape-left", "landscape-right"] as const

/**
 * Chromium stops a backdrop blur at an ancestor with any transform, even `scale(1)`: over glass on the web an overlay
 * moves by its offsets (`top`) and fades, it does not scale.
 */
export const canTransformGlass = Platform.OS !== "web"

/**
 * The opacity of an overlay of glass. Glass that fades in can stay unpainted: Chromium can leave a backdrop blur off
 * for good when its glass was first painted transparent (headless Chromium fades it in unblurred), and iOS 26's
 * Liquid Glass (expo-glass-effect, as Expo Go ships it) draws no glass when it fades in inside a view React Native
 * recycled from an earlier overlay (the second dialog of a screen showed its text over no panel). So where glass is
 * real, it appears at once over a dim that fades, and fades only as it leaves; a blur under a fill (iOS before 26)
 * fades in.
 */
export function glassOpacity(progress: Animated.Value, open: boolean) {
  return open && (Platform.OS === "web" || liquidGlassModule() != null) ? 1 : progress
}

/** The scrim of Material's modal surfaces: `scrim` at 32%. */
export const MATERIAL_SCRIM = "rgba(0, 0, 0, 0.32)"
/** Android's dims: black at 50% behind an alert, at 20% behind a sheet. */
export const ANDROID_DIM = { dialog: "rgba(0, 0, 0, 0.5)", sheet: "rgba(0, 0, 0, 0.2)", prompt: "rgba(0, 0, 0, 0.6)" }
/** The dim behind an iOS alert or sheet: `--dialog-mobile-scrim`, 20% black in light and 50% in dark, as native iOS 26. */
export const iosDim = (theme: Theme) => theme.color("--dialog-mobile-scrim", theme.scheme === "dark" ? "rgba(0, 0, 0, 0.5)" : "rgba(0, 0, 0, 0.2)")

type FocusTarget = { focus(options?: { preventScroll?: boolean }): void; isConnected?: boolean; nodeType?: number }
type FocusPage = { activeElement?: unknown }
type FocusWindow = { document?: FocusPage; KeyboardEvent?: new (type: string, init: object) => unknown; addEventListener(type: string, listener: (event: FocusSeen) => void, capture: boolean): void; removeEventListener(type: string, listener: (event: FocusSeen) => void, capture: boolean): void }
type FocusSeen = { target: unknown; stopImmediatePropagation(): void }
type KeySeen = FocusSeen & { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; isComposing?: boolean; keyCode?: number; preventDefault(): void }
type MenuElement = FocusTarget & { dispatchEvent?(event: unknown): boolean }
type FocusScope = { querySelector(selector: string): MenuElement | null; querySelectorAll(selector: string): ArrayLike<MenuElement> }
/** The keys that take a menu over from the field it left the focus in: the focus goes into the menu. */
const MENU_KEYS = new Set(["Tab", "Enter", "ArrowDown", "ArrowUp", "Home", "End"])

/**
 * A menu a pointer opens leaves a text field its focus, as an iOS menu leaves the first responder: the keyboard stays
 * up under it and the field keeps its caret. React Native Web's Modal traps the focus in an overlay (its first
 * element, and back from anywhere outside it); while the menu is open the field keeps the focus, and the trap is not
 * told of it. The menu's items still take a click; a text field inside the menu (a search) takes the focus as usual,
 * and a menu opened from the keyboard takes it as before. Keys that move through a menu (Tab, the arrows, Home, End)
 * or press in it (Enter) take it over from the field: the focus goes into the menu shown (a submenu over its parent),
 * the arrows and Home and End on to its first or last item, and Enter does not send the field's draft under it. An
 * input method's keys (Enter picking a word) stay the field's.
 */
function useKeptTyping(open: boolean, root: { current: unknown }) {
  useLayoutEffect(() => {
    const page = globalThis as unknown as FocusWindow
    const field = page.document?.activeElement
    if (!open || !isTypingElement(field) || lastInputKeyboard()) return
    const kept = field as unknown as FocusTarget
    const watch = (event: FocusSeen) => {
      const target = event.target as FocusTarget | null
      if (target === kept) {
        event.stopImmediatePropagation()
        return
      }
      // Only an element's focus: the window's own (the page coming back to the front) is not one
      if (target?.nodeType !== 1 || kept.isConnected === false) return
      // A field of the menu's own takes the focus, and the menu keeps it from there; so does a part that takes the
      // keys' place (an accessory's sheet of emoji): the field lets the focus go and its keys go down
      if (isTypingElement(target) || (target as { closest?: (selector: string) => unknown }).closest?.("[data-plex-keys-place]")) return release()
      event.stopImmediatePropagation()
      kept.focus({ preventScroll: true })
    }
    // A press in the menu (an item, the dimming) does not take the focus from the field either
    const press = (event: FocusSeen & { preventDefault(): void }) => {
      if (!isTypingElement(event.target)) event.preventDefault()
    }
    const keys = (event: KeySeen) => {
      if (!MENU_KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || page.document?.activeElement !== field) return
      // An input method's keys (Enter picks a word, the arrows go through the words) are the field's
      if (event.isComposing || event.keyCode === 229) return
      // The menu shown: a submenu over its parent, which stays behind it
      const scope = root.current as Partial<FocusScope> | null
      const menus = Array.from(scope?.querySelectorAll?.('[role="menu"]') ?? [])
      const menu = scope?.querySelector?.("[data-menu-active]") ?? menus[menus.length - 1]
      if (!menu) return
      release()
      event.preventDefault()
      event.stopImmediatePropagation()
      menu.focus({ preventScroll: true })
      // The arrows and Home and End go on to the menu's own keys, which know its items (ArrowUp from the menu to its last)
      const moving = event.key === "ArrowUp" ? "End" : event.key === "Enter" || event.key === "Tab" ? null : event.key
      if (moving && page.KeyboardEvent) menu.dispatchEvent?.(new page.KeyboardEvent("keydown", { key: moving, bubbles: true, cancelable: true }))
    }
    const release = () => {
      page.removeEventListener("focus", watch, true)
      page.removeEventListener("mousedown", press as (event: FocusSeen) => void, true)
      page.removeEventListener("keydown", keys as (event: FocusSeen) => void, true)
    }
    page.addEventListener("focus", watch, true)
    page.addEventListener("mousedown", press as (event: FocusSeen) => void, true)
    page.addEventListener("keydown", keys as (event: FocusSeen) => void, true)
    return release
  }, [open, root])
}
