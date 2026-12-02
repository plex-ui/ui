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

/** A drag a scroll nearer the pointer took, by its axis: the scroll around it along the same axis leaves it. */
const claimed = new WeakMap<object, Set<"x" | "y">>()

/**
 * Whether a mouse press may start this scroll's drag along `axis`: the primary button, not on a control that drags
 * itself, and not taken by a scroll inside this one along the same axis. A scroll that may takes it.
 */
export function takesMouseDrag(event: WebPointer, axis: "x" | "y") {
  if (event.pointerType !== "mouse" || event.button !== 0) return false
  const target = event.target as { closest?: (selector: string) => unknown } | undefined
  if (target?.closest?.(OWN_DRAG)) return false
  const axes = claimed.get(event as object)
  if (axes?.has(axis)) return false
  if (axes) axes.add(axis)
  else claimed.set(event as object, new Set([axis]))
  return true
}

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

/** A mouse press held back from react-native-web: what it needs to be handed on as the mouse pressed it. */
type MouseDown = WebEvent & {
  target?: unknown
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
type Dispatcher = { dispatchEvent: (event: object) => boolean }
const web = () =>
  globalThis as unknown as { document?: Dispatcher; Event?: new (type: string) => object; MouseEvent?: new (type: string, init: object) => object }

/**
 * Lets go of the press under the pointer as react-native-web lets go of one when the page scrolls under it: a scroll
 * of the document ends the press of whatever holds it (a card around the scroll, a button in it), its highlight too.
 */
function letGoOfPress() {
  const { document, Event } = web()
  if (document && Event) document.dispatchEvent(new Event("scroll"))
}

/** Hands a press held back to what is under it, as the mouse pressed it there. */
function pressAgain(down: MouseDown) {
  const Mouse = web().MouseEvent
  const target = down.target as Partial<Dispatcher> | undefined
  if (!Mouse || !target?.dispatchEvent) return
  const { clientX, clientY, screenX, screenY, button, buttons, altKey, ctrlKey, metaKey, shiftKey, detail, view } = down
  target.dispatchEvent(
    new Mouse("mousedown", { bubbles: true, cancelable: true, composed: true, clientX, clientY, screenX, screenY, button, buttons, altKey, ctrlKey, metaKey, shiftKey, detail, view }),
  )
}

/**
 * A mouse press inside a scroll that can move, as UIScrollView treats its content's touches. It is held back from what
 * it presses (a card around the scroll, a button in it) for a moment, so a drag started at once presses and lights
 * nothing; held still, it is handed on and shows. Moved past the slop along a scroll's axis it is the scroll's: a press
 * already shown lets go. Moved across, it is handed on to the responders, so a sheet around the scroll that takes a
 * drag down still takes it. Either way the click it ends with presses nothing. A touch the browser takes to scroll (it
 * cancels the pointer) lets go the same way. A control that drags itself keeps its press, and so does one that took
 * the drag along it (a segmented control's lens). `axis` is the axis the calling scroll moves along, `node` its element.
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
  // What the press became: a scroll's drag, a drag across the scrolls, or a control's drag
  let gone = false
  let across = false
  let dragged = false
  let held: MouseDown | null = null
  let timer = 0
  const wait = () => {
    if (timer) view.clearTimeout(timer)
    timer = 0
  }
  const handOn = () => {
    wait()
    const down = held
    held = null
    if (down) pressAgain(down)
  }
  const hold = (down: MouseDown) => {
    node.removeEventListener("mousedown", hold)
    if (gone || across || dragged || owned.size > 0) return
    down.stopPropagation()
    held = down
    timer = view.setTimeout(handOn, PRESS_DELAY)
  }
  const stop = () => {
    node.removeEventListener("mousedown", hold)
    view.removeEventListener("pointermove", move, true)
    view.removeEventListener("pointerup", up, true)
    view.removeEventListener("pointercancel", cancel, true)
    wait()
    held = null
    if (endWatch === stop) endWatch = null
  }
  const move = (next: WebPointer) => {
    if (!mouse || gone || across || dragged || next.pointerId !== event.pointerId) return
    const dx = next.clientX - event.clientX
    const dy = next.clientY - event.clientY
    if (Math.hypot(dx, dy) < PRESS_SLOP) return
    const way: Axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y"
    if (owned.has(way)) dragged = true
    else if (along.has(way)) {
      gone = true
      // Held back, it never presses; shown, it lets go
      if (held) {
        wait()
        held = null
      } else letGoOfPress()
    } else {
      across = true
      // The responders have it now, before the press shows: a sheet's pull down takes it on this very move
      handOn()
    }
  }
  const up = (next: WebPointer) => {
    if (next.pointerId !== event.pointerId) return
    // A press let go before it showed is a tap: what is under it presses
    if (held) handOn()
    stop()
    if ((gone || across || dragged) && mouse) swallowNextClick(view)
  }
  const cancel = (next: WebPointer) => {
    if (next.pointerId !== event.pointerId) return
    stop()
    if (!gone) letGoOfPress()
  }
  if (mouse) node.addEventListener("mousedown", hold)
  view.addEventListener("pointermove", move, true)
  view.addEventListener("pointerup", up, true)
  view.addEventListener("pointercancel", cancel, true)
  endWatch = stop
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
