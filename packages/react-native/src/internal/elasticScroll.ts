import { useEffect, useRef, type RefObject } from "react"
import { Platform } from "react-native"
import { swallowLateClick, takesFingerDrag, takesMouseDrag, watchPress, webWindow, type WebEvent, type WebPointer, type WebTarget, type WebWindow } from "./mouseDrag"
import { hasScrollInside, scrollInside } from "./scrollInside"
import { wheelMomentum } from "./wheelMomentum"

/**
 * A browser's scroll that moves as UIScrollView does, for the scrolls the kit draws (react-native-web leaves them the
 * browser's): a mouse drags the content, and let go it glides on, slowing as UIScrollView's normal deceleration (0.998
 * of its speed a millisecond); past an end the content stretches on a rubber band, (1 - 1 / (x * 0.55 / d + 1)) * d of a
 * pull x across a view d long, and comes back on a spring with no overshoot in about half a second, whether a drag pulls
 * it there, a glide runs into the end or a trackpad or a wheel presses on it. The click a drag ends with presses
 * nothing, and the scroll keeps its pressure at an end to itself (`overscroll-behavior: contain`), so the page does not
 * scroll on and the browser does not go back. A finger and a pen scroll it as the browser does, unless it has stops or
 * pages (which the browser's own scroll comes to none of): then they drag it as the mouse does, to its stops.
 */
/**
 * `alwaysBounce`: content that fits along the scroll still stretches when a drag or a wheel pulls it, as
 * UIScrollView's `alwaysBounceHorizontal` and `alwaysBounceVertical`; without it content that fits does not move.
 */
export function useElasticScroll(
  scroller: RefObject<unknown>,
  { horizontal = false, enabled = true, alwaysBounce = false, stops }: { horizontal?: boolean; enabled?: boolean; alwaysBounce?: boolean; stops?: ElasticStops } = {},
) {
  // Read as each motion starts: a new array of offsets each render does not start the scroll over. Stops given or
  // taken away say again whose a finger's drag is
  const kept = useRef<ElasticStops>({})
  const restyle = useRef<(() => void) | null>(null)
  useEffect(() => {
    kept.current = stops ?? {}
    restyle.current?.()
  })
  useEffect(() => {
    if (Platform.OS !== "web" || !enabled) return
    const host = scroller.current as WebScroller | null
    const node = host?.getScrollableNode?.() ?? null
    const content = host?.getInnerViewNode?.() ?? null
    const view = webWindow() as ElasticWindow | undefined
    if (!node || !content || !view) return
    const motion = elastic(node, content, view, horizontal, alwaysBounce, () => kept.current)
    restyle.current = motion.restyle
    return () => {
      restyle.current = null
      motion.end()
    }
  }, [scroller, horizontal, enabled, alwaysBounce])
}

/**
 * Where a scroll comes to rest, as ScrollView's props say it: `paging` (pagingEnabled) on pages the view's length,
 * `interval` (snapToInterval) on every `interval` points, its item at the view's `alignment` (snapToAlignment), or on
 * `offsets` (snapToOffsets, which go before an interval as an interval goes before paging). `momentum` false
 * (disableIntervalMomentum) rests a flick on the next stop from where it is let go, however fast. `deceleration` is the
 * share of a glide's speed kept each millisecond (decelerationRate: 0.998 normal, 0.99 fast).
 */
export type ElasticStops = {
  paging?: boolean
  interval?: number
  offsets?: readonly number[]
  alignment?: "start" | "center" | "end"
  momentum?: boolean
  deceleration?: number
}

/** ScrollView's decelerationRate as the share of the speed kept each millisecond, as UIScrollView's. */
export function decelerationOf(rate: "normal" | "fast" | number | undefined) {
  if (rate === "fast") return FAST_DECELERATION
  if (typeof rate === "number" && rate > 0.5 && rate < 1) return rate
  return DECELERATION
}

/** UIScrollView's normal deceleration rate: the share of the speed a glide keeps each millisecond. */
const DECELERATION = 0.998
/** UIScrollView's fast deceleration rate. */
const FAST_DECELERATION = 0.99
/** A share of a stop's interval within which a scroll is at the stop, its rounding aside. */
const AT_STOP = 0.01
/** How far a mouse moves along the scroll before it drags the content, as a finger's slop. */
const SLOP = 6
/** A rubber band's pull back: a critically damped spring, at rest in about half a second (rad/ms). */
const SPRING = 0.013
/** A glide slower than this (points a millisecond) is at rest. */
const STILL = 0.02
/** How long a wheel or a trackpad goes quiet before a stretched end comes back. */
const WHEEL_QUIET = 120
/**
 * The fastest a trackpad's fingers or a wheel pull an end out, points a millisecond: a hand on the glass cannot
 * stretch it 180 points in a tenth of a second, though a mouse's own acceleration sends deltas of 100 a frame.
 */
const MAX_PULL = 3
/**
 * The share of a wheel's or a trackpad's pull past an end that pulls on the rubber band: half. A trackpad's deltas run
 * ahead of the fingers (the system's acceleration), so the whole of them stretched an end as far as a finger pulled
 * across a phone's screen (150 of a view 402 long); half stretches it as a finger's flick at an end does on a phone,
 * 60 to 100 of a view 430 long (Maps' filters, measured), and a long pull to about 115.
 */
const WHEEL_PULL = 0.5
/** A paging scroll let go faster than this (points a millisecond) turns to the next page. */
const FLICK = 0.3
/** How long a paging scroll's smooth move to its page takes, before it snaps again. */
const RESNAP = 600

/** The stretch shown for a pull `x` past an end, in a view `d` long (UIScrollView's rubber band). */
export const rubberBand = (x: number, d: number) => Math.sign(x) * (1 - 1 / ((Math.abs(x) * 0.55) / d + 1)) * d

/** The pull that shows a stretch `band`: the rubber band undone, so a drag can take a stretched end up again. */
const pullOf = (band: number, d: number) => {
  const share = Math.min(Math.abs(band) / d, 0.99)
  return (Math.sign(band) * (d / 0.55) * (1 / (1 - share) - 1)) || 0
}

function elastic(node: ScrollElement, content: StyledElement, view: ElasticWindow, horizontal: boolean, alwaysBounce: boolean, stops: () => ElasticStops) {
  const along = horizontal ? "scrollLeft" : "scrollTop"
  const now = () => view.performance?.now() ?? Date.now()
  /**
   * The ends of the scroll: right to left a browser counts the scroll from 0 at the start down to minus its length. Its
   * length is the content's at rest: a stretch moves the content, which a browser counts into the scroll's length
   */
  let length = 0
  const range = () => {
    if (band === 0) length = Math.max(0, horizontal ? node.scrollWidth - node.clientWidth : node.scrollHeight - node.clientHeight)
    const rtl = horizontal && view.getComputedStyle?.(node).direction === "rtl"
    return rtl ? { low: -length, high: 0 } : { low: 0, high: length }
  }
  const size = () => Math.max(1, horizontal ? node.clientWidth : node.clientHeight)
  // The stretch past an end, shown by moving the content: past the far end it moves on, past the near one back. The
  // content's own transform (an inverted list's) stays under it, and is its alone again once the stretch is gone. Both are
  // read as each stretch starts, so a transform the caller changed since is the one kept and given back; one it sets
  // while the content is stretched is read again, and is the one left once the stretch is gone
  let band = 0
  let held: { inline: string; own: string; set: string } | null = null
  const show = (next: number) => {
    band = Math.abs(next) < 0.1 ? 0 : next
    if (held && content.style.getPropertyValue("transform") !== held.set) held = null
    if (band === 0) {
      if (held) content.style.setProperty("transform", held.inline)
      held = null
      return
    }
    if (!held) held = { inline: content.style.getPropertyValue("transform"), own: view.getComputedStyle?.(content).transform ?? "none", set: "" }
    const { own } = held
    const shift = horizontal ? `translateX(${-band}px)` : `translateY(${-band}px)`
    content.style.setProperty("transform", own && own !== "none" ? `${shift} ${own}` : shift)
    // As the browser writes it back, to tell the caller's own from it
    held.set = content.style.getPropertyValue("transform")
  }
  // A paging scroll's snapping waits while the mouse moves it, and the page it rests on is the drag's
  let unsnapped = false
  const unsnap = () => {
    unsnapped = true
    node.style.setProperty("scroll-snap-type", "none")
  }
  const resnap = () => {
    if (!unsnapped) return
    unsnapped = false
    node.style.removeProperty("scroll-snap-type")
  }
  /** Where the scroll would be with no ends: the scroll in its range, and the rest of it a pull on the rubber band. */
  const place = (at: number) => {
    const { low, high } = range()
    const kept = Math.max(low, Math.min(high, at))
    node[along] = kept
    show(rubberBand(at - kept, size()))
  }
  const virtual = () => node[along] + pullOf(band, size())

  // One motion at a time: a glide, a spring back, a rebound, or none. A newer one ends the one before
  let frame = 0
  let generation = 0
  const halt = () => {
    generation += 1
    if (frame) view.cancelAnimationFrame(frame)
    frame = 0
  }
  const run = (step: (elapsed: number) => boolean) => {
    halt()
    const mine = generation
    const start = now()
    const tick = () => {
      if (mine !== generation) return
      const going = step(now() - start)
      // The step may have started another motion (a glide that reaches an end rebounds)
      if (mine !== generation) return
      frame = going ? view.requestAnimationFrame(tick) : 0
    }
    frame = view.requestAnimationFrame(tick)
  }
  /** A stretched end comes back on the spring, with no overshoot. */
  const springBack = (from: number) => {
    if (from === 0) return
    run((t) => {
      show(from * (1 + SPRING * t) * Math.exp(-SPRING * t))
      return band !== 0
    })
  }
  /** A glide that reaches an end at a speed: the end stretches on with it, on the rubber band, and comes back. */
  const rebound = (speed: number) => {
    run((t) => {
      show(rubberBand(speed * t * Math.exp(-SPRING * t), size()))
      return t < 50 || band !== 0
    })
  }
  /** Let go at a speed (points a millisecond along the scroll): the content glides on, slowing, and rebounds at an end. */
  const glide = (speed: number) => {
    if (band !== 0) return springBack(band)
    if (Math.abs(speed) < STILL) return
    const from = node[along]
    const rate = stops().deceleration ?? DECELERATION
    const log = Math.log(rate)
    run((t) => {
      const at = from + (speed * (Math.pow(rate, t) - 1)) / log
      const left = speed * Math.pow(rate, t)
      const { low, high } = range()
      if (at < low || at > high) {
        node[along] = at < low ? low : high
        rebound(left)
        return false
      }
      node[along] = at
      return Math.abs(left) >= STILL
    })
  }

  /** A move to `to` (the browser's count), smooth unless the reader asks for less motion. */
  const moveTo = (to: number) => {
    const { low, high } = range()
    const reduced = view.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
    // `scroll`, not `scrollTo`: react-native-web sets its own scrollTo({ x, y }) on the node
    node.scroll?.({ [horizontal ? "left" : "top"]: Math.max(low, Math.min(high, to)), behavior: reduced ? "instant" : "smooth" })
  }
  let resnapping = 0
  const resnapLater = () => {
    if (resnapping) view.clearTimeout(resnapping)
    resnapping = view.setTimeout(() => {
      resnapping = 0
      resnap()
    }, RESNAP)
  }
  /** A paging scroll let go: on the nearest page, or one on past a flick, as a finger leaves it; then it snaps again. */
  const settlePage = (speed: number, start: number) => {
    if (band !== 0) springBack(band)
    const d = size()
    const at = node[along] / d
    const aimed = Math.abs(speed) > FLICK ? (speed > 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1) : Math.round(at)
    const page = Math.max(start - 1, Math.min(start + 1, aimed))
    moveTo(page * d)
    resnapLater()
  }

  /** Whether the scroll rests on stops of its own: an interval or offsets (react-native-web leaves them out). */
  const stopping = () => {
    const given = stops()
    return (given.interval ?? 0) > 0 || (given.offsets?.length ?? 0) > 0
  }
  /** Whether it pages: pagingEnabled (react-native-web's mandatory snap), or the snap a drag holds off. */
  const paging = () => !stopping() && (stops().paging === true || unsnapped || (view.getComputedStyle?.(node).scrollSnapType ?? "none") !== "none")
  /**
   * The stop a scroll comes to from `at`, going `way` (both from the start: a browser counts right to left down from
   * 0): the next stop that way, or the nearest when still, as UIScrollView's target offset is picked for snapToInterval
   * and snapToOffsets. An interval's stops put an item at the view's start, middle or end; the ends are stops too.
   */
  const stopFrom = (at: number, way: number) => {
    const given = stops()
    const { low, high } = range()
    const end = high - low
    const interval = given.offsets?.length ? 0 : (given.interval ?? 0)
    let to: number
    if (interval > 0) {
      const d = size()
      const shift = given.alignment === "center" ? (d - interval) / 2 : given.alignment === "end" ? d - interval : 0
      const index = (at + shift) / interval
      to = (way > 0 ? Math.ceil(index - AT_STOP) : way < 0 ? Math.floor(index + AT_STOP) : Math.round(index)) * interval - shift
    } else {
      let before = 0
      let after = end
      for (const offset of given.offsets ?? []) {
        if (offset <= at && offset > before) before = offset
        if (offset >= at && offset < after) after = offset
      }
      to = way > 0 ? after : way < 0 ? before : at - before <= after - at ? before : after
    }
    return Math.max(0, Math.min(end, to))
  }
  /**
   * Whether a finger and a pen drag the content as the mouse does: on a scroll with stops or pages, which the browser's
   * own scroll comes to none of (it would glide past them, as react-native-web's snap lets a fling pass pages). The
   * browser keeps the pan across the scroll and the pinch (`touch-action`), and where it does not keep to that, a
   * finger dragging the content keeps it from scrolling the content too. A second finger lets the drag go to the
   * browser's pinch.
   */
  const takesFinger = () => stops().paging === true || stopping()
  const touchMove = (event: WebCancelable) => {
    if (drag?.finger && drag.moved && event.cancelable) event.preventDefault()
  }
  let fingerStyled = false
  const restyle = () => {
    const takes = takesFinger()
    if (takes === fingerStyled) return
    fingerStyled = takes
    if (takes) {
      node.style.setProperty("touch-action", horizontal ? "pan-y pinch-zoom" : "pan-x pinch-zoom")
      node.addEventListener("touchmove", touchMove, { passive: false })
    } else {
      node.style.removeProperty("touch-action")
      node.removeEventListener("touchmove", touchMove)
    }
  }
  /** Comes to the stop from `aim` going `way` (the browser's count): a stretched end first comes back. */
  const settleStop = (aim: number, way: number) => {
    if (band !== 0) return springBack(band)
    const flip = range().low < 0 ? -1 : 1
    moveTo(flip * stopFrom(flip * aim, flip * way))
  }

  // The mouse drags the content; a finger and a pen scroll it as the browser does, or on stops drag it as the mouse
  let drag: { id: number; finger: boolean; at: number; across: number; from: number; start: number; paging: boolean; moved: boolean; trail: { at: number; t: number }[] } | null = null
  const pointer = (event: WebPointer) => (horizontal ? event.clientX : event.clientY)
  const stop = () => {
    view.removeEventListener("pointermove", move, true)
    view.removeEventListener("pointerup", up, true)
    view.removeEventListener("pointercancel", cancel, true)
  }
  const down = (event: WebPointer) => {
    // A scroll with nowhere to go leaves the press to a scroll around it, unless it is to bounce always
    const { low, high } = range()
    if (high - low < 1 && !alwaysBounce) return
    // A press in a scroll that can move is the scroll's once it moves, any way
    watchPress(event, view, horizontal ? "x" : "y", node)
    const finger = event.pointerType !== "mouse"
    // A second finger is a pinch: the drag lets go, held still, and the browser has the fingers
    if (finger && drag?.finger) return release(drag.id, event.timeStamp, true)
    // A finger on a scroll inside along the same way is that scroll's; on a field it drags as anywhere
    if (finger ? !takesFinger() || drag != null || hasScrollInside(event.target, node, horizontal) || !takesFingerDrag(event, horizontal ? "x" : "y") : !takesMouseDrag(event, horizontal ? "x" : "y")) return
    drag = {
      id: event.pointerId,
      finger,
      at: pointer(event),
      across: horizontal ? event.clientY : event.clientX,
      from: virtual(),
      start: Math.round(node[along] / size()),
      paging: paging(),
      moved: false,
      trail: [{ at: pointer(event), t: event.timeStamp }],
    }
    view.addEventListener("pointermove", move, true)
    view.addEventListener("pointerup", up, true)
    view.addEventListener("pointercancel", cancel, true)
  }
  const move = (event: WebPointer) => {
    if (!drag || event.pointerId !== drag.id) return
    const along = pointer(event) - drag.at
    if (!drag.moved) {
      const across = Math.abs((horizontal ? event.clientY : event.clientX) - drag.across)
      // Across the scroll first, the drag is not this scroll's
      if (across >= SLOP && across > Math.abs(along)) {
        drag = null
        stop()
        return
      }
      if (Math.abs(along) < SLOP) return
      drag.moved = true
      halt()
      // The drag takes over from a wheel's swipe to a stop
      if (swipeQuiet) view.clearTimeout(swipeQuiet)
      swipeQuiet = 0
      swipe = null
      // The drag takes over from a trackpad's stretch: its spring back does not run under the pointer
      if (quiet) view.clearTimeout(quiet)
      quiet = 0
      pressed = 0
      if (resnapping) view.clearTimeout(resnapping)
      resnapping = 0
      if (drag.paging) unsnap()
      // The content takes the pointer where it is, not a slop's length behind
      drag.at = pointer(event)
      drag.from = virtual()
    }
    view.getSelection?.()?.removeAllRanges()
    place(drag.from - (pointer(event) - drag.at))
    drag.trail.push({ at: pointer(event), t: event.timeStamp })
    while (drag.trail.length > 2 && event.timeStamp - drag.trail[0].t > 100) drag.trail.shift()
  }
  // Let go; or taken by the browser (a pinch), as let go held still
  const up = (event: WebPointer) => release(event.pointerId, event.timeStamp, false, event)
  const cancel = (event: WebPointer) => release(event.pointerId, event.timeStamp, true)
  const release = (id: number, time: number, cancelled: boolean, lift?: WebPointer) => {
    if (!drag || id !== drag.id) return
    const was = drag
    drag = null
    stop()
    if (!was.moved) return
    // The click it ends with presses nothing: the mouse's the press watch (watchPress) swallows, a finger's and a
    // pen's come later, where it let go (one taken by the browser, a pinch, ends with none)
    if (was.finger && lift) swallowLateClick(view, lift)
    const first = was.trail[0]
    const last = was.trail[was.trail.length - 1]
    // Held still before the release, it does not glide
    const held = cancelled || time - last.t > 100
    const speed = held || last.t <= first.t ? 0 : -(last.at - first.at) / (last.t - first.t)
    if (was.paging) settlePage(speed, was.start)
    else if (band !== 0) springBack(band)
    else if (stopping()) {
      // As UIScrollView's: the stop past where the glide would end at the scroll's rate, or (no momentum) the next from
      // where it is let go
      const given = stops()
      const glides = given.momentum === false ? 0 : speed / -Math.log(given.deceleration ?? DECELERATION)
      settleStop(node[along] + glides, Math.abs(speed) > STILL ? Math.sign(speed) : 0)
    } else glide(speed)
  }

  // A trackpad's fingers or a wheel pressing on an end stretch it, and it comes back once they go quiet. The inertia a
  // trackpad goes on with once the fingers lift (told by its deltas, wheelMomentum) never presses: a stretch the fingers
  // pulled goes back as it starts, a glide that runs into the end strikes it as a thrown scroll does (the end gives with
  // the glide's speed and comes back), and the rest of that inertia is eaten, as UIScrollView's deceleration ends there
  let pressed = 0
  let quiet = 0
  const momentum = wheelMomentum()
  let lastWheel = -Infinity
  let eaten = false
  const wheel = (event: WebWheel) => {
    // A pinch or Ctrl and the wheel zoom the page: the browser's. A scroll inside took it first: its own
    if (event.ctrlKey || event.defaultPrevented) return
    const raw = horizontal ? event.deltaX : event.deltaY
    const other = horizontal ? event.deltaY : event.deltaX
    if (raw === 0 || Math.abs(other) > Math.abs(raw)) return
    const delta = raw * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size() : 1)
    // A scroll the same way inside this one takes the wheel while it can move, and holds it at its end; a swipe this
    // one is making keeps it
    const inside = swipe ? null : scrollInside(event.target, node, delta, horizontal)
    if (inside === "scrolls") return
    if (inside === "held") return event.preventDefault()
    const gliding = momentum(delta, event.timeStamp)
    const pace = Math.max(8, Math.min(50, event.timeStamp - lastWheel))
    lastWheel = event.timeStamp
    if (!gliding) eaten = false
    const { low, high } = range()
    // Content that fits does not move, as UIScrollView's: the wheel is the browser's, for a scroll around it (unless it
    // is to bounce always)
    if (high - low < 1 && !alwaysBounce && band === 0) return
    // A scroll with stops or pages takes a swipe itself, to its stop, and eats the inertia after it; a fresh press past
    // an end stretches it as any scroll's
    if (stopping() || paging()) {
      const pushing = band !== 0 || (node[along] >= high - 0.5 && delta > 0) || (node[along] <= low + 0.5 && delta < 0)
      if (swipe || gliding || !pushing) return toStop(event, delta, gliding)
    }
    if (gliding && eaten) {
      event.preventDefault()
      return
    }
    const at = node[along]
    const outward = (at >= high - 0.5 && delta > 0) || (at <= low + 0.5 && delta < 0)
    // Within the ends the wheel scrolls as the browser's, and a glide under it stops
    if (band === 0 && !outward) {
      halt()
      return
    }
    event.preventDefault()
    if (gliding) {
      eaten = true
      if (quiet) view.clearTimeout(quiet)
      quiet = 0
      pressed = 0
      if (band !== 0) springBack(band)
      else rebound(delta / pace)
      return
    }
    halt()
    // The press goes on from the stretch shown: one a pause let spring back goes on from where the spring has it, with
    // no jump back to the end
    pressed = band === 0 ? 0 : pullOf(band, size())
    // Out, no faster than a hand pulls; back in, as the wheel goes; both at the wheel's share of a pull
    const out = Math.sign(delta) === Math.sign(band || delta)
    pressed += (out ? Math.sign(delta) * Math.min(Math.abs(delta), MAX_PULL * pace) : delta) * WHEEL_PULL
    // Pressed back in past the end: the stretch is gone and the scroll goes on as the browser's
    if (pressed !== 0 && Math.sign(pressed) !== Math.sign(band || delta)) pressed = 0
    show(rubberBand(pressed, size()))
    if (quiet) view.clearTimeout(quiet)
    quiet = view.setTimeout(() => {
      quiet = 0
      pressed = 0
      springBack(band)
    }, WHEEL_QUIET)
  }
  /**
   * A wheel's or a trackpad's swipe on a scroll with stops: the fingers move it (a paging scroll's one page at most
   * from where it started, as a finger's), and once they lift (the inertia told, or a pause) it comes to its stop: a
   * paging scroll on the next page past a third of one or a flick, else back; stops on the nearest from where the
   * fingers left it, or the next past a flick. The inertia is eaten, as the scroll's own glide to the stop takes over.
   */
  let swipe: { from: number; start: number; paged: boolean; speed: number; last: number; events: number; pixels: boolean } | null = null
  let swipeQuiet = 0
  const toStop = (event: WebWheel, delta: number, told: boolean) => {
    event.preventDefault()
    if (told) {
      if (swipe) endSwipe()
      return
    }
    if (!swipe) {
      halt()
      if (resnapping) view.clearTimeout(resnapping)
      resnapping = 0
      const paged = paging()
      if (paged) unsnap()
      swipe = { from: node[along], start: Math.round(node[along] / size()), paged, speed: 0, last: event.timeStamp, events: 0, pixels: true }
    }
    const live = swipe
    // A swipe's first event has no pace yet: a wheel's notch alone is read as one over the longest frame
    const pace = live.events === 0 ? 50 : Math.max(8, Math.min(50, event.timeStamp - live.last))
    live.speed = live.events === 0 ? delta / pace : (live.speed + delta / pace) / 2
    live.last = event.timeStamp
    live.events += 1
    if (event.deltaMode !== 0) live.pixels = false
    const { low, high } = range()
    const d = size()
    let next = node[along] + delta
    if (live.paged) next = Math.max((live.start - 1) * d, Math.min((live.start + 1) * d, next))
    node[along] = Math.max(low, Math.min(high, next))
    if (swipeQuiet) view.clearTimeout(swipeQuiet)
    swipeQuiet = view.setTimeout(endSwipe, WHEEL_QUIET)
  }
  const endSwipe = () => {
    if (swipeQuiet) view.clearTimeout(swipeQuiet)
    swipeQuiet = 0
    const was = swipe
    swipe = null
    if (!was) return
    // The fingers are taken as lifted: the inertia after them is eaten, though a busy page hands it on after a pause.
    // In pixels: a wheel's notches in lines each make a swipe of their own; a one-event swipe waits less for its inertia
    if (was.pixels) momentum.settle(was.events < 2)
    const at = node[along]
    if (was.paged) {
      const d = size()
      const way = Math.sign(at - was.from)
      const far = Math.abs(at - was.start * d) > d / 3
      const fast = Math.abs(was.speed) > FLICK && Math.sign(was.speed) === way
      moveTo((was.start + (far || fast ? way : 0)) * d)
      resnapLater()
      return
    }
    settleStop(at, Math.abs(was.speed) > FLICK ? Math.sign(was.speed) : 0)
  }

  // A picture or a link dragged by the mouse drags the content; the browser does not take it away
  const keep = (event: WebEvent) => event.preventDefault()

  node.style.setProperty(horizontal ? "overscroll-behavior-x" : "overscroll-behavior-y", "contain")
  node.addEventListener("pointerdown", down)
  node.addEventListener("dragstart", keep)
  node.addEventListener("wheel", wheel, { passive: false })
  restyle()
  const end = () => {
    stop()
    halt()
    if (quiet) view.clearTimeout(quiet)
    if (swipeQuiet) view.clearTimeout(swipeQuiet)
    if (resnapping) view.clearTimeout(resnapping)
    resnap()
    if (fingerStyled) node.style.removeProperty("touch-action")
    node.removeEventListener("touchmove", touchMove)
    node.removeEventListener("pointerdown", down)
    node.removeEventListener("dragstart", keep)
    node.removeEventListener("wheel", wheel)
    show(0)
  }
  return { end, restyle }
}

/** What the elastic scroll reads of a browser besides the drag's (the package builds without the DOM's types). */
type WebWheel = { deltaX: number; deltaY: number; deltaMode: number; ctrlKey?: boolean; timeStamp: number; defaultPrevented?: boolean; target?: unknown; preventDefault: () => void }
type WebCancelable = { cancelable: boolean; preventDefault: () => void }
type Style = { setProperty: (name: string, value: string) => void; getPropertyValue: (name: string) => string; removeProperty: (name: string) => void }
type StyledElement = { style: Style }
type ScrollElement = WebTarget &
  StyledElement & {
    scrollLeft: number
    scrollTop: number
    scrollWidth: number
    scrollHeight: number
    clientWidth: number
    clientHeight: number
    scroll?: (options: { left?: number; top?: number; behavior?: string }) => void
  }
type ElasticWindow = WebWindow & {
  matchMedia?: (query: string) => { matches: boolean }
  getComputedStyle?: (element: object) => { direction: string; transform: string; scrollSnapType: string }
  performance?: { now: () => number }
  requestAnimationFrame: (callback: () => void) => number
  cancelAnimationFrame: (id: number) => void
}
type WebScroller = { getScrollableNode?: () => ScrollElement | null; getInnerViewNode?: () => StyledElement | null }
