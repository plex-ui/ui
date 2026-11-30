import { useEffect, useRef, useState } from "react"
import { Platform } from "react-native"

type Box = { left: number; top: number; right: number; bottom: number }
type Insets = Box

/** The part of a DOM element the hook reads and sets (the package builds without the DOM's types) */
type DomNode = {
  parentElement: DomNode | null
  getBoundingClientRect: () => Box & { width: number; height: number }
  addEventListener: (type: string, listener: () => void, options?: { passive?: boolean }) => void
  removeEventListener: (type: string, listener: () => void) => void
  style: Record<string, string>
}
type DomWindow = {
  innerWidth: number
  innerHeight: number
  getComputedStyle: (node: DomNode) => { overflowX: string; overflowY: string }
  addEventListener: (type: string, listener: () => void, options?: { passive?: boolean }) => void
  removeEventListener: (type: string, listener: () => void) => void
  requestAnimationFrame: (callback: () => void) => number
  cancelAnimationFrame: (handle: number) => void
  ResizeObserver?: new (callback: () => void) => { observe: (node: DomNode) => void; disconnect: () => void }
  IntersectionObserver?: new (callback: () => void, options: { threshold: number[] }) => { observe: (node: DomNode) => void; disconnect: () => void }
  document: { documentElement: DomNode; body: DomNode }
}

const SCROLLS = new Set(["auto", "scroll", "overlay"])

/**
 * The ancestors that clip a node (an `overflow` other than visible), the document's own left out, and whether one of
 * them scrolls: only then is the glass cut while it moves. A screen's root that hides its overflow is no scroller: a
 * tab bar in it, its screen pushed aside and back, kept the cut it was measured with mid-push.
 */
function scrollers(node: DomNode, view: DomWindow): { clips: DomNode[]; scrolls: boolean } {
  const clips: DomNode[] = []
  let scrolls = false
  const { documentElement, body } = view.document
  for (let at = node.parentElement; at != null && at !== documentElement && at !== body; at = at.parentElement) {
    const style = view.getComputedStyle(at)
    if (style.overflowX === "visible" && style.overflowY === "visible") continue
    clips.push(at)
    if (SCROLLS.has(style.overflowX) || SCROLLS.has(style.overflowY)) scrolls = true
  }
  return { clips, scrolls }
}

/** Every hundredth of the glass seen, so a move by a transform (a screen pushed aside and back) measures again. */
const SEEN_STEPS = Array.from({ length: 101 }, (_, index) => index / 100)

/** How far in from each side the part of the node inside every clip and the viewport stands; null when all of it shows or none */
function clippedInsets(node: DomNode, clips: DomNode[], view: DomWindow): Insets | null {
  const box = node.getBoundingClientRect()
  if (box.width <= 0 || box.height <= 0) return null
  const seen: Box = { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
  const within = (clip: Box) => {
    seen.left = Math.max(seen.left, clip.left)
    seen.top = Math.max(seen.top, clip.top)
    seen.right = Math.min(seen.right, clip.right)
    seen.bottom = Math.min(seen.bottom, clip.bottom)
  }
  for (const clip of clips) within(clip.getBoundingClientRect())
  within({ left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight })
  if (seen.right <= seen.left || seen.bottom <= seen.top) return null
  const insets = { left: seen.left - box.left, top: seen.top - box.top, right: box.right - seen.right, bottom: box.bottom - seen.bottom }
  // Half a point is the edge's own rounding, not a clip
  return insets.left < 0.5 && insets.top < 0.5 && insets.right < 0.5 && insets.bottom < 0.5 ? null : insets
}

/**
 * The blur layer over the part of the glass that shows, its corners the glass's where the glass's own edge shows and
 * square where the clip cuts it (the scroller hides what lies past the cut).
 */
function placeLayer(target: DomNode, at: Insets, radius: number) {
  target.style.left = `${at.left}px`
  target.style.top = `${at.top}px`
  target.style.right = `${at.right}px`
  target.style.bottom = `${at.bottom}px`
  const corner = (cut: boolean) => (cut ? "0px" : `${radius}px`)
  const left = at.left >= 0.5
  const right = at.right >= 0.5
  const top = at.top >= 0.5
  const bottom = at.bottom >= 0.5
  target.style.borderTopLeftRadius = corner(left || top)
  target.style.borderTopRightRadius = corner(right || top)
  target.style.borderBottomRightRadius = corner(right || bottom)
  target.style.borderBottomLeftRadius = corner(left || bottom)
}

/**
 * Glass that a scroller cuts off blurs only the part of it that shows. Chrome on a Mac's Retina screen reads what lies
 * past a scroller's clip as clear while it scrolls, so a glass capsule with less than its blur's reach on the screen
 * took a gray (217 where its neighbours read 245) and flickered between the two as a row of them scrolled; a blur that
 * ends at the clip mirrors what shows at its edge instead. `clipped` moves the glass's blur to a layer of its own,
 * `setLayer` takes that layer's node, whose insets follow the scroll frame by frame, and a move by a transform above it
 * (the screen it is on pushed aside and back). Glass in no scroller (a bar, a tab bar, under clips that do not scroll)
 * is left as it is.
 */
export function useVisibleBackdrop(enabled: boolean, radius: number) {
  const node = useRef<DomNode | null>(null)
  const layer = useRef<DomNode | null>(null)
  const insets = useRef<Insets | null>(null)
  const shape = useRef(radius)
  shape.current = radius
  const [clipped, setClipped] = useState(false)
  const web = Platform.OS === "web" && enabled
  useEffect(() => {
    const own = node.current
    const view = (globalThis as unknown as { window?: DomWindow }).window
    if (!web || own == null || view == null || typeof own.getBoundingClientRect !== "function") return
    const { clips, scrolls } = scrollers(own, view)
    if (!scrolls) return
    let frame = 0
    const place = () => {
      frame = 0
      const next = clippedInsets(own, clips, view)
      insets.current = next
      setClipped(next != null)
      if (next != null && layer.current != null) placeLayer(layer.current, next, shape.current)
    }
    const schedule = () => {
      if (frame === 0) frame = view.requestAnimationFrame(place)
    }
    place()
    for (const clip of clips) clip.addEventListener("scroll", schedule, { passive: true })
    view.addEventListener("resize", schedule)
    // The page's own scroll moves the glass against the viewport's edge, which clips it too
    view.addEventListener("scroll", schedule, { passive: true })
    // The glass's own size and each clip's: a scroller that grows or shrinks shows more or less of the glass
    const resize = view.ResizeObserver ? new view.ResizeObserver(schedule) : null
    resize?.observe(own)
    for (const clip of clips) resize?.observe(clip)
    // A transform above it moves it with no scroll or resize: how much of it shows changes, which the browser reports
    const seen = view.IntersectionObserver ? new view.IntersectionObserver(schedule, { threshold: SEEN_STEPS }) : null
    seen?.observe(own)
    return () => {
      if (frame !== 0) view.cancelAnimationFrame(frame)
      for (const clip of clips) clip.removeEventListener("scroll", schedule)
      view.removeEventListener("resize", schedule)
      view.removeEventListener("scroll", schedule)
      resize?.disconnect()
      seen?.disconnect()
    }
  }, [web])
  // The layer mounts once `clipped` turns on: it takes the insets measured then
  const setLayer = (target: DomNode | null) => {
    layer.current = target
    if (target != null && insets.current != null) placeLayer(target, insets.current, shape.current)
  }
  return { node, setLayer, clipped: web && clipped }
}
