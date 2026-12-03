/**
 * What a mouse drag of the kit's scrolls (Pager, ElasticScrollView) shares in a browser: the browser's parts it reads
 * (the package builds without the DOM's types), which presses a drag leaves alone, and the click it ends with.
 */

export type WebPointer = {
  pointerType: string
  button: number
  pointerId: number
  clientX: number
  clientY: number
  timeStamp: number
  target?: unknown
}
export type WebEvent = { stopPropagation: () => void; preventDefault: () => void }
type Listen = (type: string, listener: (event: never) => void, options?: boolean | { capture?: boolean; once?: boolean; passive?: boolean }) => void
export type WebTarget = { addEventListener: Listen; removeEventListener: Listen }
export type WebWindow = WebTarget & {
  getSelection?: () => { removeAllRanges: () => void } | null
  setTimeout: (callback: () => void, ms: number) => number
  clearTimeout: (id: number) => void
}

export const webWindow = () => (globalThis as unknown as { window?: WebWindow }).window

/**
 * A press the mouse drag leaves to its control: a field (its text is selected by a drag), a slider or anything else
 * that takes a drag of its own (`role="slider"`, `role="scrollbar"`, or `data-own-drag` on an element of the app's).
 */
const OWN_DRAG = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"], [role="scrollbar"], [data-own-drag]'
/** A press a finger's or a pen's drag leaves to its control: a field's text is not selected by a drag of a finger. */
const OWN_FINGER_DRAG = 'input[type="range"], [role="slider"], [role="scrollbar"], [data-own-drag]'

/** A drag a scroll nearer the pointer took, by its axis: the scroll around it along the same axis leaves it. */
const claimed = new WeakMap<object, Set<"x" | "y">>()

/**
 * Whether a mouse press may start this scroll's drag along `axis`: the primary button, not on a control that drags
 * itself, and not taken by a scroll inside this one along the same axis. A scroll that may takes it.
 */
export function takesMouseDrag(event: WebPointer, axis: "x" | "y") {
  if (event.pointerType !== "mouse" || event.button !== 0) return false
  return takesDrag(event, axis)
}

/** Whether a finger's or a pen's press may start this scroll's drag along `axis`: as `takesDrag`, a field's too. */
export function takesFingerDrag(event: WebPointer, axis: "x" | "y") {
  return takesDrag(event, axis, OWN_FINGER_DRAG)
}

/**
 * Whether a press may start this scroll's drag along `axis`: not on a control that drags itself (`own`), and not taken
 * by a scroll inside this one along the same axis. A scroll that may takes it.
 */
function takesDrag(event: WebPointer, axis: "x" | "y", own = OWN_DRAG) {
  const target = event.target as { closest?: (selector: string) => unknown } | undefined
  if (target?.closest?.(own)) return false
  const axes = claimed.get(event as object)
  if (axes?.has(axis)) return false
  if (axes) axes.add(axis)
  else claimed.set(event as object, new Set([axis]))
  return true
}

/** How far from where a finger's drag let go its late click may land and still be the drag's. */
const LATE_CLICK_SLOP = 24
/** How far a mouse press inside a scroll moves, any way, before it is a drag and no press. */
const PRESS_SLOP = 6
/**
 * How long a mouse press in a scroll is held back from what it presses, as UIScrollView delays its content's touches
 * (`delaysContentTouches`, about 150ms): react-native-web waits 50 more before a press shows.
 */
const PRESS_DELAY = 100

type Axis = "x" | "y"
/** The presses the scrolls under the pointer watch, by their pointerdown: the nearest watches, each says its axis. */
const watches = new WeakMap<object, Set<Axis>>()
/** Ends the watch of the press before: a new press ends it, should its release have been lost (let go off the window). */
let endWatch: (() => void) | null = null

/** A mouse press as it came: what it needs to be handed to the responders as the mouse pressed it. */
type MouseDown = WebEvent & {
  target?: unknown
  composedPath?: () => unknown[]
  clientX: number
  clientY: number
  screenX: number
  screenY: number
  button: number
  buttons: number
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  detail: number
  view?: unknown
}
/** A press and the path it came by. */
type Press = { down: MouseDown; path: unknown[] }
type Point = { clientX: number; clientY: number }
type WebDocument = { dispatchEvent: (event: object) => boolean; documentElement?: WebTarget }
const web = () =>
  globalThis as unknown as { document?: WebDocument; Event?: new (type: string) => object; MouseEvent?: new (type: string, init: object) => object }

/**
 * Lets go of the press under the pointer as react-native-web lets go of one when the page scrolls under it: a scroll
 * of the document ends the press of whatever holds it (a card around the scroll, a button in it), its highlight too.
 * It stops following the pointer with it, till a press starts again.
 */
function letGoOfPress() {
  const { document, Event } = web()
  if (document && Event) document.dispatchEvent(new Event("scroll"))
}

/**
 * Hands a press to react-native-web's responders, which listen on the document: dispatched there, it skips React's
 * own handlers (they had it as it came) and reaches the responders as a press at `at` on the element it came on, by
 * the path it came by. Without a path no responder takes it: the responders follow the pointer again, and one round
 * the scroll that takes a drag as it moves (a sheet's pull down) takes it.
 */
function pressAt(press: Press, path: unknown[], at: Point) {
  const { document, MouseEvent: Mouse } = web()
  if (!document || !Mouse) return
  const { down } = press
  const { button, buttons, altKey, ctrlKey, metaKey, shiftKey, detail, view } = down
  const event = new Mouse("mousedown", {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: at.clientX,
    clientY: at.clientY,
    screenX: down.screenX + at.clientX - down.clientX,
    screenY: down.screenY + at.clientY - down.clientY,
    button,
    buttons,
    altKey,
    ctrlKey,
    metaKey,
    shiftKey,
    detail,
    view,
  })
  Object.defineProperty(event, "target", { value: down.target })
  Object.defineProperty(event, "composedPath", { value: () => path })
  document.dispatchEvent(event)
}

/**
 * A mouse press inside a scroll that can move, as UIScrollView treats its content's touches. React's handlers have it
 * as it comes (a field's clear button keeps the focus); the responders (a card around the scroll, a button in it)
 * have it a moment later, so a drag started at once presses and lights nothing, and one held still shows. Moved past
 * the slop along a scroll's axis it is the scroll's: a press shown lets go. Moved across, the content lets go of it
 * and the responders round the scroll may take the drag, so a sheet around the scroll that takes a drag down takes it;
 * nothing in the scroll presses or long-presses. Either way the click it ends with presses nothing. A touch the
 * browser takes to scroll (it cancels the pointer) lets go the same way, and so does a window that loses the pointer.
 * A control that drags itself keeps its press, and so does one that took the drag along it (a segmented control's
 * lens). `axis` is the axis the calling scroll moves along, `node` its element.
 */
export function watchPress(event: WebPointer, view: WebWindow, axis: Axis, node: WebTarget) {
  const known = watches.get(event as object)
  // A scroll around the nearest one adds its own axis: a drag along it is a scroll's too
  if (known) {
    known.add(axis)
    return
  }
  const along = new Set<Axis>([axis])
  watches.set(event as object, along)
  endWatch?.()
  endWatch = null
  // The axes a control under the pointer took the drag along: a press that moves that way is the control's
  const owned = new Set(claimed.get(event as object) ?? [])
  const mouse = event.pointerType === "mouse"
  if (mouse && event.button !== 0) return
  const target = event.target as { closest?: (selector: string) => unknown } | undefined
  if (target?.closest?.(OWN_DRAG)) return
  const root = web().document?.documentElement
  const inside = (other: unknown) => (node as unknown as { contains?: (other: unknown) => boolean }).contains?.(other) ?? false
  // What the press became: a scroll's drag, a drag across the scrolls, or a control's drag
  let gone = false
  let across = false
  let dragged = false
  // The press held back from the responders, and the one they have, with where they saw the pointer last
  let held: Press | null = null
  let shown: Press | null = null
  let seen: Point = { clientX: event.clientX, clientY: event.clientY }
  let timer = 0
  const wait = () => {
    if (timer) view.clearTimeout(timer)
    timer = 0
  }
  const show = () => {
    wait()
    const press = held
    held = null
    // What it pressed has gone from the page meanwhile (a row taken away): the press goes with it
    const pressed = press?.down.target as { isConnected?: boolean } | undefined
    if (!press || pressed?.isConnected === false || !inside(pressed)) return
    pressAt(press, press.path, press.down)
    shown = press
    seen = { clientX: press.down.clientX, clientY: press.down.clientY }
  }
  const drop = () => {
    wait()
    held = null
  }
  // Last on its way to the document, past React's handlers: the responders' press waits
  const hold = (down: MouseDown) => {
    root?.removeEventListener("mousedown", hold)
    if (!inside(down.target)) return
    const press = { down, path: down.composedPath?.() ?? [] }
    // A control that took the drag along it has the press at once
    if (owned.size > 0) {
      shown = press
      seen = { clientX: down.clientX, clientY: down.clientY }
      return
    }
    down.stopPropagation()
    held = press
    timer = view.setTimeout(show, PRESS_DELAY)
  }
  // A new press of the same pointer ends this watch: one whose release was lost (let go in another app) swallows no
  // later click. A touch elsewhere while the mouse drags leaves it
  const fresh = (next: WebPointer) => {
    if (next !== event && next.pointerId === event.pointerId) stop()
  }
  const stop = () => {
    view.removeEventListener("pointerdown", fresh, true)
    root?.removeEventListener("mousedown", hold)
    view.removeEventListener("pointermove", move, true)
    view.removeEventListener("pointerup", up, true)
    view.removeEventListener("pointercancel", cancel, true)
    view.removeEventListener("blur", lost)
    drop()
    if (endWatch === stop) endWatch = null
  }
  const move = (next: WebPointer) => {
    if (!mouse || gone || across || dragged || next.pointerId !== event.pointerId) return
    const dx = next.clientX - event.clientX
    const dy = next.clientY - event.clientY
    if (Math.hypot(dx, dy) < PRESS_SLOP) {
      // The responders see this move after it
      if (shown) seen = { clientX: next.clientX, clientY: next.clientY }
      return
    }
    const way: Axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y"
    if (owned.has(way)) dragged = true
    else if (along.has(way)) {
      gone = true
      // Held back, it never presses; shown, it lets go
      if (held) drop()
      else letGoOfPress()
    } else {
      across = true
      // The responders round the scroll see the press start (a pan counts its drag from there), the content lets go
      // of it before it shows, and the responders follow the pointer again: a sheet's pull takes this very move
      if (held) show()
      if (!shown) return
      letGoOfPress()
      pressAt(shown, [], seen)
    }
  }
  const up = (next: WebPointer) => {
    if (next.pointerId !== event.pointerId) return
    // A press let go before it showed is a tap: what is under it presses
    if (held) show()
    stop()
    if ((gone || across || dragged) && mouse) swallowNextClick(view)
  }
  const cancel = (next: WebPointer) => {
    if (next.pointerId !== event.pointerId) return
    stop()
    if (!gone) letGoOfPress()
  }
  // The window loses the pointer (another app takes it): react-native-web lets go of a press it has, and one held back
  // never shows
  const lost = () => {
    drop()
    gone = true
  }
  if (mouse) root?.addEventListener("mousedown", hold)
  view.addEventListener("pointerdown", fresh, true)
  view.addEventListener("pointermove", move, true)
  view.addEventListener("pointerup", up, true)
  view.addEventListener("pointercancel", cancel, true)
  view.addEventListener("blur", lost)
  endWatch = stop
}

/**
 * The click a finger's or a pen's drag ends with presses nothing under it: it may come a moment after the release (a
 * touch's), so it is waited for until the next press, or a second. Only the gesture's own is taken: a pointer's click
 * where the drag let go; a key's or an assistive technology's activation (no pointer's count, `detail` 0) and a click
 * elsewhere go on.
 */
export function swallowLateClick(view: WebWindow, at: { clientX: number; clientY: number }) {
  let timer = 0
  const done = () => {
    view.clearTimeout(timer)
    view.removeEventListener("click", swallow, true)
    view.removeEventListener("pointerdown", done, true)
  }
  const swallow = (click: WebEvent & { detail?: number; clientX?: number; clientY?: number }) => {
    if (!click.detail || Math.hypot((click.clientX ?? Infinity) - at.clientX, (click.clientY ?? Infinity) - at.clientY) > LATE_CLICK_SLOP) return
    click.stopPropagation()
    click.preventDefault()
    done()
  }
  view.addEventListener("click", swallow, { capture: true })
  view.addEventListener("pointerdown", done, { capture: true })
  timer = view.setTimeout(done, 1000)
}

/** The click a drag ends with presses nothing under it (a card, a chip, a row). */
export function swallowNextClick(view: WebWindow) {
  const swallow = (click: WebEvent) => {
    click.stopPropagation()
    click.preventDefault()
  }
  view.addEventListener("click", swallow, { capture: true, once: true })
  view.setTimeout(() => view.removeEventListener("click", swallow, true), 0)
}
