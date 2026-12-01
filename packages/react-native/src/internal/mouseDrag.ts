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

/** The click a drag ends with presses nothing under it (a card, a chip, a row). */
export function swallowNextClick(view: WebWindow) {
  const swallow = (click: WebEvent) => {
    click.stopPropagation()
    click.preventDefault()
  }
  view.addEventListener("click", swallow, { capture: true, once: true })
  view.setTimeout(() => view.removeEventListener("click", swallow, true), 0)
}
