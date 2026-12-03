import { useEffect, useState, useSyncExternalStore } from "react"
import { Keyboard, LayoutAnimation, Platform, type KeyboardEvent } from "react-native"

/** The keyboard's height now, on a phone: one already up when an overlay opens. */
const current = () => (Platform.OS !== "web" && Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0)

// The keyboard SystemKeyboard draws on the web: its inset, as the system reports a real one
let drawn = 0
let drawnFull = 0
let drawnUp = 0
let drawnBy: symbol | null = null
const drawnListeners = new Set<() => void>()
/**
 * `inset`: what the system would report (Android's leaves out the navigation bar); `full`: from the screen's bottom
 * edge; `up`: `full` once it is all the way up, as it moves. `by` is the keyboard that draws; another one's clearing it
 * later leaves its height as it is.
 */
export function setDrawnKeyboard(by: symbol, inset: number, full = inset, up = full) {
  drawnBy = by
  if (inset === drawn && full === drawnFull && up === drawnUp) return
  drawn = inset
  drawnFull = full
  drawnUp = up
  drawnListeners.forEach((listener) => listener())
}
export function clearDrawnKeyboard(by: symbol) {
  if (drawnBy !== by) return
  drawnBy = null
  setDrawnKeyboard(by, 0)
  drawnBy = null
}
// What the drawn keys take for a search field (no suggestions over them) from the screen's bottom edge, up or down: 0
// while none is drawn on the page. A sheet with a search stands where it will stand over them before they come
let drawnSearch = 0
let drawnSearchBy: symbol | null = null
export function setDrawnSearchKeys(by: symbol, height: number) {
  drawnSearchBy = by
  if (height === drawnSearch) return
  drawnSearch = height
  drawnListeners.forEach((listener) => listener())
}
export function clearDrawnSearchKeys(by: symbol) {
  if (drawnSearchBy !== by) return
  setDrawnSearchKeys(by, 0)
  drawnSearchBy = null
}
/** The height the keyboard drawn on the web takes for a search field, whether it is up or not; 0 with none drawn and off the web. */
export function useDrawnSearchKeys() {
  return useSyncExternalStore(subscribeDrawn, () => (Platform.OS === "web" ? drawnSearch : 0), () => 0)
}

function subscribeDrawn(listener: () => void) {
  drawnListeners.add(listener)
  return () => {
    drawnListeners.delete(listener)
  }
}

/**
 * The height of the software keyboard while `active`, for an overlay to stand above it. An overlay's Modal does not
 * make room for it: on Android its window draws edge to edge (`navigationBarTranslucent`), so `adjustResize` leaves
 * it at the screen's size, and an iOS Modal never resizes. On iOS the change moves with the keyboard, as
 * KeyboardAvoidingView does it. Android reports the height over the navigation bar; iOS from the screen's bottom edge.
 * On the web it is the keyboard SystemKeyboard draws.
 */
export function useKeyboardHeight(active: boolean) {
  const [height, setHeight] = useState(() => (active ? current() : 0))
  const [wasActive, setWasActive] = useState(active)
  const web = useSyncExternalStore(subscribeDrawn, () => drawn, () => 0)
  if (wasActive !== active) {
    setWasActive(active)
    setHeight(active ? current() : 0)
  }
  useEffect(() => {
    if (!active || Platform.OS === "web") return
    const ios = Platform.OS === "ios"
    const apply = (next: number, event: KeyboardEvent) => {
      if (ios && event.duration > 0) {
        LayoutAnimation.configureNext({
          duration: event.duration,
          update: { duration: event.duration, type: LayoutAnimation.Types[event.easing] ?? LayoutAnimation.Types.keyboard },
        })
      }
      setHeight(next)
    }
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (event) => apply(event.endCoordinates.height, event))
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", (event) => apply(0, event))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [active])
  if (Platform.OS === "web") return active ? web : 0
  return active ? height : 0
}

/**
 * The drawn keyboard's height from the screen's bottom edge (SystemKeyboard, on the web), for a screen to end over it as
 * a phone lays a screen out around its own keyboard: a bottom bar and the last field stand over the keys. 0 on iOS and
 * Android, where the system does it (Android resizes the window, KeyboardAvoidingView lifts on iOS).
 */
export function useKeyboardInset() {
  return useSyncExternalStore(subscribeDrawn, () => (Platform.OS === "web" ? drawnFull : 0), () => 0)
}

/**
 * How far the drawn keyboard has risen, 0 (down) to 1 (up), for what moves with it (a composer's sides): the share of
 * its height that stands over the screen's edge. 0 on iOS and Android, where the keyboard's own events tell it.
 */
export function useKeyboardRise() {
  return useSyncExternalStore(subscribeDrawn, () => (Platform.OS === "web" && drawnUp > 0 ? Math.min(1, drawnFull / drawnUp) : 0), () => 0)
}

/**
 * A phone browser's own software keyboard (Safari's, Chrome's), as its visual viewport shows it while a field has the
 * focus: `height`, what the keys and the browser's bars over them take from the window (Safari on iOS: its address
 * pill and its form bar, "^ v ✓", over the keys); `lift`, how far the visible window's foot stands over the page's foot
 * (0 once the browser has panned the page up to the field). Both 0 with no keyboard, a pinch zoom, and off the web.
 */
export type BrowserKeyboard = { height: number; lift: number }
const NO_BROWSER_KEYBOARD: BrowserKeyboard = { height: 0, lift: 0 }
// An address bar that collapses or comes back changes the window by less
const BROWSER_KEYBOARD_MIN = 120
type ViewportDom = {
  visualViewport?: {
    height: number
    offsetTop: number
    scale: number
    addEventListener(type: string, listener: () => void): void
    removeEventListener(type: string, listener: () => void): void
  }
  document?: {
    activeElement: { tagName: string; isContentEditable?: boolean; getAttribute(name: string): string | null } | null
    documentElement: { clientHeight: number }
    addEventListener(type: string, listener: () => void): void
    removeEventListener(type: string, listener: () => void): void
  }
}
const viewportDom = globalThis as unknown as ViewportDom
// The fields a browser brings its keyboard up for
const NO_KEYS = new Set(["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"])
function measureBrowserKeyboard(): BrowserKeyboard {
  const view = viewportDom.visualViewport
  const document = viewportDom.document
  if (!view || !document || Math.abs(view.scale - 1) > 0.01) return NO_BROWSER_KEYBOARD
  const active = document.activeElement
  const tag = active?.tagName
  const typing = tag === "TEXTAREA" || (tag === "INPUT" && !NO_KEYS.has((active!.getAttribute("type") ?? "text").toLowerCase())) || active?.isContentEditable === true
  const layout = document.documentElement.clientHeight
  const height = Math.round(layout - view.height)
  if (!typing || height < BROWSER_KEYBOARD_MIN) return NO_BROWSER_KEYBOARD
  return { height, lift: Math.max(0, Math.round(layout - view.offsetTop - view.height)) }
}
let browserKeyboard = NO_BROWSER_KEYBOARD
const browserListeners = new Set<() => void>()
const updateBrowserKeyboard = () => {
  const next = measureBrowserKeyboard()
  if (next.height === browserKeyboard.height && next.lift === browserKeyboard.lift) return
  browserKeyboard = next
  browserListeners.forEach((listener) => listener())
}
// A field that takes the focus brings the keys up before the viewport has changed, and one that loses it takes them
// down after: the viewport's own events tell the rest, a frame after a focus moves
const afterFocus = () => setTimeout(updateBrowserKeyboard, 0)
function subscribeBrowserKeyboard(listener: () => void) {
  const view = viewportDom.visualViewport
  const document = viewportDom.document
  if (Platform.OS !== "web" || !view || !document) return () => {}
  browserListeners.add(listener)
  if (browserListeners.size === 1) {
    view.addEventListener("resize", updateBrowserKeyboard)
    view.addEventListener("scroll", updateBrowserKeyboard)
    document.addEventListener("focusin", afterFocus)
    document.addEventListener("focusout", afterFocus)
    browserKeyboard = measureBrowserKeyboard()
  }
  return () => {
    browserListeners.delete(listener)
    if (browserListeners.size > 0) return
    view.removeEventListener("resize", updateBrowserKeyboard)
    view.removeEventListener("scroll", updateBrowserKeyboard)
    document.removeEventListener("focusin", afterFocus)
    document.removeEventListener("focusout", afterFocus)
  }
}
/** A phone browser's own keyboard (BrowserKeyboard); none off the web. */
export function useBrowserKeyboard(): BrowserKeyboard {
  return useSyncExternalStore(subscribeBrowserKeyboard, () => (Platform.OS === "web" ? browserKeyboard : NO_BROWSER_KEYBOARD), () => NO_BROWSER_KEYBOARD)
}

// The software keyboard's last height on a phone (iOS from the screen's bottom edge, Android over its navigation bar),
// for a panel that takes its place to take its height too
let lastKeyboard = 0
if (Platform.OS !== "web") {
  Keyboard.addListener("keyboardDidShow", (event) => {
    if (event.endCoordinates.height > 0) lastKeyboard = event.endCoordinates.height
  })
}
/** The keyboard's last height on a phone, 0 before it has come up (and on the web). */
export const lastKeyboardHeight = () => lastKeyboard

// A panel in the keyboard's place (EmojiKeyboard): a composer over it keeps its sides and gap over a keyboard
let panel = 0
let panelShown = 0
let panelInPlace = false
let panelBy: symbol | null = null
const panelListeners = new Set<() => void>()
/**
 * `height`: the panel's; `shown`: how much of it has risen over the screen's edge; `inPlace`: it stands in the keys'
 * place (not over them, as one searching with its own field), so the keys swap with it at once.
 */
export function setKeyboardPanel(by: symbol, height: number, { shown = height, inPlace = true }: { shown?: number; inPlace?: boolean } = {}) {
  panelBy = by
  if (height === panel && shown === panelShown && inPlace === panelInPlace) return
  panel = height
  panelShown = shown
  panelInPlace = inPlace
  panelListeners.forEach((listener) => listener())
}
export function clearKeyboardPanel(by: symbol) {
  if (panelBy !== by) return
  setKeyboardPanel(by, 0, { inPlace: false })
  panelBy = null
}
/** None, one in the keys' place, or one over them; now, as an effect reads it after the panel has set it. */
export const keyboardPanelState = (): "none" | "in place" | "over" => (panel === 0 ? "none" : panelInPlace ? "in place" : "over")
function subscribePanel(listener: () => void) {
  panelListeners.add(listener)
  return () => {
    panelListeners.delete(listener)
  }
}
/** The height of a panel standing in the keyboard's place, 0 with none. */
export function useKeyboardPanel() {
  return useSyncExternalStore(subscribePanel, () => panel, () => 0)
}
/** How much of that panel has risen over the screen's edge, as it comes up (its height once up). */
export function useKeyboardPanelShown() {
  return useSyncExternalStore(subscribePanel, () => panelShown, () => 0)
}
/** Whether a panel stands in the keys' place, for them to swap with it at once. */
export function useKeyboardPanelInPlace() {
  return useSyncExternalStore(subscribePanel, () => panel > 0 && panelInPlace, () => false)
}
