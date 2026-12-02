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

/** How far a mouse press inside a scroll moves, any way, before it is the scroll's and no press. */
const PRESS_SLOP = 6

/** The presses a scroll watches already: the scroll nearest the pointer watches one, the scrolls around it leave it. */
const watched = new WeakSet<object>()
/** Ends the watch of the press before: a new press ends it, should its release have been lost (let go off the window). */
let endWatch: (() => void) | null = null

/**
 * Lets go of the press under the pointer as react-native-web lets go of one when the page scrolls under it: a scroll
 * of the document ends the press of whatever holds it (a card around the scroll, a button in it), its highlight too.
 */
function letGoOfPress() {
  const web = globalThis as unknown as { document?: { dispatchEvent: (event: object) => boolean }; Event?: new (type: string) => object }
  if (web.document && web.Event) web.document.dispatchEvent(new web.Event("scroll"))
}

/**
 * A press inside a scroll that can move is the scroll's once it moves, as UIScrollView takes its content's touches when
 * it starts to scroll: a mouse press that moves past the slop any way lets go (a card's highlight around a pager goes),
 * and the click it ends with presses nothing, the card's or a button's under the pointer; a touch the browser takes to
 * scroll (it cancels the pointer) lets go the same way. A control that drags itself keeps its press.
 */
export function watchPress(event: WebPointer, view: WebWindow) {
  if (watched.has(event as object)) return
  watched.add(event as object)
  endWatch?.()
  endWatch = null
  // The axes a control under the pointer took the drag along (a segmented control's lens, along it): a press that moves
  // that way is the control's, one that moves the other way is the scroll's
  const owned = new Set(claimed.get(event as object) ?? [])
  const mouse = event.pointerType === "mouse"
  if (mouse && event.button !== 0) return
  const target = event.target as { closest?: (selector: string) => unknown } | undefined
  if (target?.closest?.(OWN_DRAG)) return
  let gone = false
  // A drag a control took: its press stays the control's, and the click it ends with presses nothing either
  let dragged = false
  const away = () => {
    if (gone) return
    gone = true
    letGoOfPress()
  }
  const stop = () => {
    view.removeEventListener("pointermove", move, true)
    view.removeEventListener("pointerup", up, true)
    view.removeEventListener("pointercancel", cancel, true)
    if (endWatch === stop) endWatch = null
  }
  const move = (next: WebPointer) => {
    if (!mouse || gone || dragged || next.pointerId !== event.pointerId) return
    const dx = next.clientX - event.clientX
    const dy = next.clientY - event.clientY
    if (Math.hypot(dx, dy) < PRESS_SLOP) return
    if (owned.has(Math.abs(dx) >= Math.abs(dy) ? "x" : "y")) dragged = true
    else away()
  }
  const up = (next: WebPointer) => {
    if (next.pointerId !== event.pointerId) return
    stop()
    if ((gone || dragged) && mouse) swallowNextClick(view)
  }
  const cancel = (next: WebPointer) => {
    if (next.pointerId !== event.pointerId) return
    stop()
    away()
  }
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
