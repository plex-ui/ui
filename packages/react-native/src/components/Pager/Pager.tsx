import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react"
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import { useRTL } from "../../internal/direction"
import { takesMouseDrag, watchPress, webWindow, type WebEvent, type WebPointer, type WebTarget } from "../../internal/mouseDrag"
import { wheelMomentum } from "../../internal/wheelMomentum"
import { useTheme } from "../../theme/ThemeProvider"

export type PagerProps = {
  /** The page shown, by its index in the children's order (controlled). */
  page: number
  /** Called with the page a swipe comes to rest on. */
  onPageChange?: (page: number) => void
  /**
   * Called on every frame of a swipe or a move with the position, a fractional index in the children's order (1.5
   * halfway from the second page to the third): pass it to SegmentedControl's `position` for its thumb to follow.
   */
  onPageScroll?: (position: number) => void
  /** Whether a swipe turns the pages; off, only `page` does. @default true */
  scrollEnabled?: boolean
  /**
   * Room between two pages, in points, seen only while they move: at rest a page fills the pager edge to edge, as
   * the pictures of a photo viewer keep apart under the finger. @default 0
   */
  gap?: number
  /** The pages, one child each, each as wide as the pager. */
  children: ReactNode
  testID?: string
  style?: StyleProp<ViewStyle>
}

/** How long the web waits after its last scroll event before it takes the swipe as at rest. */
const WEB_REST = 120

/** How far a mouse moves across before it drags the pages, as a finger's slop. */
const DRAG_SLOP = 6

/** A mouse let go faster than this (points a millisecond, its last tenth of a second) turns to the next page. */
const FLICK = 0.3

/** A wheel event, as the pager reads it across. */
type WebWheel = {
  deltaX: number
  deltaY: number
  deltaMode: number
  ctrlKey?: boolean
  timeStamp: number
  defaultPrevented: boolean
  target: unknown
  preventDefault: () => void
}

/** An element on the way from a wheel's target up to the pages. */
type WebBox = { scrollWidth: number; clientWidth: number; scrollLeft: number; parentElement: WebBox | null }
const styleOf = (box: WebBox) =>
  (globalThis as unknown as { getComputedStyle?: (element: WebBox) => { overflowX: string; direction: string } }).getComputedStyle?.(box) ?? null

/**
 * A scroll across inside the pages (a row on a page) between the wheel's target and the pages: "scrolls" where it can
 * still move that way, "held" at its end, where the wheel moves nothing (as a scroll inside a page on a phone takes
 * its own touch, bouncing at its end), or none.
 */
const scrollInside = (target: unknown, pages: unknown, across: number): "scrolls" | "held" | null => {
  let box = target as WebBox | null
  while (box && box !== pages) {
    const style = box.scrollWidth > box.clientWidth + 1 ? styleOf(box) : null
    if (style && /auto|scroll/.test(style.overflowX)) {
      const length = box.scrollWidth - box.clientWidth
      // Right to left a browser counts the scroll from 0 at the start down to minus its length
      const [low, high] = style.direction === "rtl" ? [-length, 0] : [0, length]
      return (across > 0 ? box.scrollLeft < high - 0.5 : box.scrollLeft > low + 0.5) ? "scrolls" : "held"
    }
    box = box.parentElement
  }
  return null
}

/**
 * The web's settle onto a page: the spring UIScrollView's paging lands on its page with, read off an iPhone frame by
 * frame (a swipe let go at 2500pt/s comes to rest 260pt on in about a third of a second): critically damped, 19.8
 * radians a second, carrying on from the speed the mouse let go at. A browser's own smooth scroll eases in and out
 * from rest, so a flick would stall at the release.
 */
const SETTLE = { frequency: 19.8, near: 0.5, still: 30 }

/**
 * How near a page the pages count as on it, in points: under a point, as a browser rounds its scroll to a whole pixel
 * (a page 373.5 in, with a gap of 12.5, rests at 374).
 */
const ON_PAGE = 1

type Scroller = ComponentRef<typeof ScrollView>

/**
 * Pages side by side that a swipe turns, one at a time, as iOS's page view controller and Material's horizontal
 * pager: under a SegmentedControl (Material's tabs over a pager) each segment's page, the segment following the swipe
 * through `onPageScroll` and a segment pressed putting its page in place through `page`. A swipe comes to rest on the
 * nearest page: where a phone's browser stops it a few points off a page, the pager finishes the move. Right to left
 * the pages run from the right, the next one coming in from the left. Only the page shown is read by a screen reader
 * and reached by Tab on the web. With reduced motion a page set by `page` comes in at once.
 */
export function Pager({ page, onPageChange, onPageScroll, scrollEnabled = true, gap = 0, children, testID, style }: PagerProps) {
  const theme = useTheme()
  const pages = Children.toArray(children)
  const count = pages.length
  const [width, setWidth] = useState(0)
  // The pager's height too: the web wraps each page in a box of its own, so a page given only a width grows to its
  // content and a vertical scroll inside it never scrolls
  const [height, setHeight] = useState(0)
  // A page's run along the scroll: its width and the room after it
  const room = Math.max(0, gap)
  const stride = width + room
  // The direction of the pager's own place (a right-to-left part of a left-to-right page, too)
  const { ref: root, rtl } = useRTL<ComponentRef<typeof View>>()
  const scroller = useRef<Scroller>(null)
  // The scroll runs left to right in every layout; right to left the pages stand in reverse, so the first is at the
  // right end and the next comes in from the left. Each page keeps the layout's direction inside
  const physical = useCallback((index: number) => (rtl ? count - 1 - index : index), [rtl, count])
  const offset = useRef(0)
  const placed = useRef(false)
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The web: a finger on the pages, so a pause in the drag is not taken as the swipe at rest
  const touching = useRef(false)
  // Where a move the pager started itself is headed: an end of scrolling short of it (a move cut off by a newer
  // page) carries on there rather than being taken as a swipe
  const heading = useRef<number | null>(null)
  // Each swipe at rest, so a page the owner keeps (`page` unchanged after onPageChange) is put back
  const [rested, setRested] = useState(0)
  const [shown, setShown] = useState(page)
  // A page set from outside is shown at once, so its content is read and reachable while the move runs
  const [given, setGiven] = useState(page)
  if (given !== page) {
    setGiven(page)
    setShown(page)
  }
  const latest = useRef({ page, onPageChange, onPageScroll })
  useEffect(() => {
    latest.current = { page, onPageChange, onPageScroll }
  })

  const onLayout = (event: LayoutChangeEvent) => {
    const { width: nextWidth, height: nextHeight } = event.nativeEvent.layout
    setWidth((old) => (old === nextWidth ? old : nextWidth))
    setHeight((old) => (old === nextHeight ? old : nextHeight))
  }

  // The web's settle under way: its frame, stopped by a finger, a wheel, a drag or a newer move
  const gliding = useRef<(() => void) | null>(null)
  // A trackpad's swipe not yet settled: a page set from outside meanwhile takes over from it
  const dropSwipe = useRef<(() => void) | null>(null)
  /** Moves the pages to `to`: the web on the paging spring (SETTLE) from `velocity` (points a second), a phone itself. */
  const moveTo = useCallback((to: number, animated: boolean, velocity = 0) => {
    gliding.current?.()
    gliding.current = null
    const node = Platform.OS === "web" ? scrollNode(scroller.current) : null
    if (!node) {
      scroller.current?.scrollTo({ x: to, y: 0, animated })
      return
    }
    if (!animated) {
      node.scrollLeft = to
      return
    }
    // Followed frame by frame: the browser's snapping waits until the pages are on one
    node.style.setProperty("scroll-snap-type", "none")
    const from = node.scrollLeft - to
    if (Math.abs(from) < SETTLE.near) {
      node.scrollLeft = to
      node.style.removeProperty("scroll-snap-type")
      return
    }
    // A release quicker toward the page than the spring would carry it there quickens the spring to that speed, so
    // the pages come in on it and still never pass the page: as UIScrollView's paging stops on its page, never over it
    const w = from * velocity < 0 ? Math.max(SETTLE.frequency, Math.abs(velocity / from)) : SETTLE.frequency
    let start: number | null = null
    let frame = 0
    const step = (now: number) => {
      if (start == null) start = now
      const t = (now - start) / 1000
      const lag = (from + (velocity + w * from) * t) * Math.exp(-w * t)
      const speed = (velocity - w * (velocity + w * from) * t) * Math.exp(-w * t)
      if (Math.abs(lag) < SETTLE.near && Math.abs(speed) < SETTLE.still) {
        node.scrollLeft = to
        gliding.current = null
        node.style.removeProperty("scroll-snap-type")
        return
      }
      node.scrollLeft = to + lag
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    gliding.current = () => cancelAnimationFrame(frame)
  }, [])

  const scrollTo = useCallback(
    (index: number, animated: boolean) => {
      if (!width) return
      heading.current = animated ? physical(index) : null
      moveTo(physical(index) * stride, animated)
    },
    [width, stride, physical, moveTo],
  )

  // The page set from outside (a segment pressed), or the first layout: the pager moves to it
  useEffect(() => {
    if (!width) return
    dropSwipe.current?.()
    const at = Math.round(offset.current / stride)
    if (physical(page) === at && Math.abs(offset.current - at * stride) < ON_PAGE) {
      // A move toward another page started before any scroll (that page set and taken back at once) stops here
      if (heading.current != null && heading.current !== at) scrollTo(page, false)
      placed.current = true
      return
    }
    // The first place (the first layout, or right to left the first page at the right end) is taken at once
    scrollTo(page, placed.current && !theme.reducedMotion)
    placed.current = true
    // `offset` is read, not watched: only a new page or layout moves the pager
  }, [page, width, stride, physical, scrollTo, theme.reducedMotion])

  /** The swipe at rest: on the nearest page, finishing a move a browser left off a page, and telling the page. */
  const settle = useCallback(() => {
    if (!width || !count) return
    const at = Math.max(0, Math.min(count - 1, Math.round(offset.current / stride)))
    if (heading.current != null) {
      const target = heading.current
      if (Math.abs(offset.current - target * stride) >= ON_PAGE) {
        // A phone's end of scrolling short of it is the move a newer page cut off: the newer move runs on and ends
        // there itself. The web's rest is the scroll gone quiet, so a move that stopped short is carried on
        if (Platform.OS === "web" && !gliding.current) moveTo(target * stride, !theme.reducedMotion)
        return
      }
      heading.current = null
    }
    if (Math.abs(offset.current - at * stride) >= ON_PAGE) {
      if (!gliding.current) moveTo(at * stride, !theme.reducedMotion)
      return
    }
    // A mouse drag's pages snap again once on a page
    if (Platform.OS === "web") scrollNode(scroller.current)?.style.removeProperty("scroll-snap-type")
    const index = rtl ? count - 1 - at : at
    setShown(index)
    latest.current.onPageScroll?.(index)
    if (index !== latest.current.page) {
      latest.current.onPageChange?.(index)
      setRested((n) => n + 1)
    }
  }, [width, stride, count, rtl, theme.reducedMotion, moveTo])

  // A swipe the owner did not take (no onPageChange, or `page` kept): the pager goes back to `page`, and rests there
  useEffect(() => {
    if (!rested || !width) return
    const at = Math.round(offset.current / stride)
    if (physical(latest.current.page) !== at) {
      scrollTo(latest.current.page, !theme.reducedMotion)
      // The page kept is the one shown again at once: a move without animation tells no end of scrolling on Android
      setShown(latest.current.page)
    }
    // Only a rest asks: a new page or layout is the effect above
  }, [rested]) // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.x
    if (width) {
      const at = offset.current / stride
      latest.current.onPageScroll?.(Math.max(0, Math.min(count - 1, rtl ? count - 1 - at : at)))
    }
    // The web has no end of momentum: the swipe is at rest once the scroll events stop with no finger on the pages
    if (Platform.OS === "web") restLater()
  }

  const restLater = () => {
    if (rest.current) clearTimeout(rest.current)
    rest.current = touching.current ? null : setTimeout(settle, WEB_REST)
  }
  const web =
    Platform.OS === "web"
      ? {
          dir: "ltr",
          onTouchStart: () => {
            touching.current = true
            heading.current = null
            gliding.current?.()
            gliding.current = null
            if (rest.current) clearTimeout(rest.current)
          },
          onTouchEnd: () => {
            touching.current = false
            restLater()
          },
          onTouchCancel: () => {
            touching.current = false
            restLater()
          },
        }
      : null

  useEffect(
    () => () => {
      if (rest.current) clearTimeout(rest.current)
      gliding.current?.()
    },
    [],
  )

  // The web: a mouse dragged across the pages turns them as a finger does (a browser scrolls them by touch, a wheel and
  // a trackpad only). The pages follow the pointer; let go, they come to rest on the nearest page, or on the next one
  // past a flick, and the click the drag ends with presses nothing under it
  const restRef = useRef(restLater)
  // Mounted: declared before the drag's effect, so on unmount it is false by the time that effect lets go
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    restRef.current = restLater
  })
  useEffect(() => {
    // A pager of one page is a scroll still (iOS bounces it): a press on it is held back and let go as on more pages
    if (Platform.OS !== "web" || !scrollEnabled || count < 1 || !width) return
    const node = scrollNode(scroller.current)
    const view = webWindow()
    if (!node || !view) return
    let drag: { id: number; x: number; y: number; from: number; moved: boolean; trail: { x: number; t: number }[] } | null = null
    const stop = () => {
      view.removeEventListener("pointermove", move, true)
      view.removeEventListener("pointerup", up, true)
      view.removeEventListener("pointercancel", up, true)
    }
    const down = (event: WebPointer) => {
      // A press on a page is the pager's once it moves, any way: a card around it and a button on it let go
      watchPress(event, view, "x", node)
      if (count < 2 || !takesMouseDrag(event, "x")) return
      // Caught mid-settle, the pages stop under the pointer
      if (gliding.current) {
        gliding.current()
        gliding.current = null
        heading.current = null
      }
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: node.scrollLeft, moved: false, trail: [{ x: event.clientX, t: event.timeStamp }] }
      view.addEventListener("pointermove", move, true)
      view.addEventListener("pointerup", up, true)
      view.addEventListener("pointercancel", up, true)
    }
    const move = (event: WebPointer) => {
      if (!drag || event.pointerId !== drag.id) return
      const across = event.clientX - drag.x
      if (!drag.moved) {
        const down = Math.abs(event.clientY - drag.y)
        // Up or down first, the drag is not the pager's
        if (down >= DRAG_SLOP && down > Math.abs(across)) {
          drag = null
          stop()
          return
        }
        if (Math.abs(across) < DRAG_SLOP) return
        drag.moved = true
        heading.current = null
        touching.current = true
        if (rest.current) clearTimeout(rest.current)
        // Followed point by point: the browser's snapping waits until the pages are let go
        node.style.setProperty("scroll-snap-type", "none")
      }
      view.getSelection?.()?.removeAllRanges()
      node.scrollLeft = drag.from - across
      drag.trail.push({ x: event.clientX, t: event.timeStamp })
      while (drag.trail.length > 2 && event.timeStamp - drag.trail[0].t > 100) drag.trail.shift()
    }
    const up = (event: WebPointer) => {
      if (!drag || event.pointerId !== drag.id) return
      const was = drag
      drag = null
      stop()
      // The click it ends with presses nothing: the press watch (watchPress) swallows it
      if (!was.moved) return
      const first = was.trail[0]
      const held = event.timeStamp - was.trail[was.trail.length - 1].t > 100
      const speed = held || event.timeStamp <= first.t ? 0 : (event.clientX - first.x) / (event.timeStamp - first.t)
      const start = Math.round(was.from / stride)
      const at = node.scrollLeft / stride
      // A flick left brings the page after (further right in the scroll), one right the page before
      const aimed = Math.abs(speed) > FLICK ? (speed < 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1) : Math.round(at)
      // One page a drag, at most, as a finger's swipe
      const place = Math.max(0, Math.min(count - 1, start + 1, Math.max(start - 1, aimed)))
      touching.current = false
      heading.current = place
      // On from the speed it was let go at (the scroll runs against the pointer)
      moveTo(place * stride, !theme.reducedMotion, held ? 0 : -speed * 1000)
      restRef.current()
    }
    // A trackpad's swipe across turns one page, as a finger's: the pages follow its fingers, and once they lift (the
    // inertia the system goes on with, told by its deltas: wheelMomentum) or go quiet, they settle as a drag let go,
    // on the page after past a third of the way or a flick, at the swipe's speed; the rest of the inertia is eaten, as
    // a phone's paging ends at its page and never carries a glide on to the next. A wheel's notch turns a page
    const momentum = wheelMomentum()
    let swipe: { from: number; moved: number; last: number; speed: number; done: boolean; events: number; pixels: boolean } | null = null
    let quiet: ReturnType<typeof setTimeout> | null = null
    const finish = () => {
      if (quiet) clearTimeout(quiet)
      quiet = null
      if (!swipe || swipe.done) return
      swipe.done = true
      // The fingers are taken as lifted: the inertia after them is eaten, though a busy page hands it on after a pause.
      // In pixels: a wheel's notches in lines each turn a page however slow they come. A swipe of one event, a short
      // flick's or a wheel's notch in pixels, waits less for its inertia: a notch that comes later turns a page
      if (swipe.pixels) momentum.settle(swipe.events < 2)
      const start = Math.round(swipe.from / stride)
      // The way the pages moved, not the wheel: past a page's end the wheel moves them no further
      const way = Math.sign(node.scrollLeft - swipe.from)
      const far = Math.abs(node.scrollLeft - start * stride) > stride / 3
      const fast = Math.abs(swipe.speed) > FLICK && Math.sign(swipe.speed) === way
      const place = Math.max(0, Math.min(count - 1, far || fast ? start + way : start))
      touching.current = false
      heading.current = place
      moveTo(place * stride, !theme.reducedMotion, Math.sign(place - start) === Math.sign(swipe.speed) ? swipe.speed * 1000 : 0)
      restRef.current()
    }
    const wheel = (event: WebWheel) => {
      // A pager or a scroll inside the pages takes its own wheel first: a page's row scrolls, the pages stay
      if (count < 2 || event.ctrlKey || event.defaultPrevented) return
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1
      const across = event.deltaX * scale
      const along = event.deltaY * scale
      const taking = swipe != null && !swipe.done
      // Up or down first, the wheel is the page's
      if (across === 0 || (!taking && Math.abs(along) >= Math.abs(across))) return
      const inside = taking ? null : scrollInside(event.target, node, across)
      if (inside === "scrolls") return
      event.preventDefault()
      if (inside === "held") return
      const glide = momentum(across, event.timeStamp)
      if (glide) {
        // The fingers lifted: the swipe settles, and the inertia after it is eaten
        if (taking) finish()
        return
      }
      if (!taking) {
        // Fingers on the pad: a move the pager is making stops under them, and the pages follow them
        gliding.current?.()
        gliding.current = null
        heading.current = null
        touching.current = true
        if (rest.current) clearTimeout(rest.current)
        node.style.setProperty("scroll-snap-type", "none")
        swipe = { from: node.scrollLeft, moved: 0, last: event.timeStamp, speed: 0, done: false, events: 0, pixels: true }
      }
      const live = swipe!
      // A swipe's first event has no pace yet: a wheel's notch alone is read as one over the longest frame
      const pace = live.moved === 0 ? 50 : Math.max(8, Math.min(50, event.timeStamp - live.last))
      live.speed = live.moved === 0 ? across / pace : (live.speed + across / pace) / 2
      live.moved += across
      live.last = event.timeStamp
      live.events += 1
      if (event.deltaMode !== 0) live.pixels = false
      // Between the pages either side of the one it started on, as a swipe turns one page at most
      const start = Math.round(live.from / stride)
      const low = Math.max(0, start - 1) * stride
      const high = Math.min(count - 1, start + 1) * stride
      node.scrollLeft = Math.max(low, Math.min(high, node.scrollLeft + across))
      if (quiet) clearTimeout(quiet)
      quiet = setTimeout(finish, WEB_REST)
    }
    // A picture or a link dragged by the mouse turns the pages; the browser does not take it away
    const keep = (event: WebEvent) => event.preventDefault()
    node.addEventListener("pointerdown", down)
    node.addEventListener("dragstart", keep)
    node.addEventListener("wheel", wheel, { passive: false })
    dropSwipe.current = () => {
      if (quiet) clearTimeout(quiet)
      quiet = null
      if (swipe && !swipe.done) {
        // Done, so the rest of its inertia is still eaten
        swipe.done = true
        touching.current = false
        node.style.removeProperty("scroll-snap-type")
      }
    }
    return () => {
      node.removeEventListener("pointerdown", down)
      node.removeEventListener("dragstart", keep)
      node.removeEventListener("wheel", wheel)
      dropSwipe.current = null
      if (quiet) clearTimeout(quiet)
      // A swipe cut off lets go of the pages as a drag does
      if (swipe && !swipe.done) {
        touching.current = false
        node.style.removeProperty("scroll-snap-type")
        if (alive.current) restRef.current()
      }
      swipe = null
      stop()
      // A drag cut off by a new layout or a pager turned off lets go of the pages: they snap and settle again
      if (drag?.moved) {
        touching.current = false
        node.style.removeProperty("scroll-snap-type")
        // Not once the pager is gone: its settling would tell a page after it
        if (alive.current) restRef.current()
      }
      drag = null
    }
  }, [scrollEnabled, count, width, stride, theme.reducedMotion, moveTo])

  const ordered = rtl ? [...pages].reverse() : pages
  // A finger turns the pages: off, or with one page, a swipe is the screen's (the page scrolls under a vertical one)
  const turns = scrollEnabled && count > 1
  return (
    <View ref={root} testID={testID} style={[styles.root, style]}>
      {/* The pages' box, measured: a pager's padding or border leaves the pages less than its outer size. Left to right
          in every layout, so a scroll a gap wider than the box reaches past it by half the gap either side */}
      <View onLayout={onLayout} style={[styles.frame, styles.ltr]} {...(Platform.OS === "web" ? { dir: "ltr" } : null)}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        // A browser's still scroll view (react-native-web's scrollEnabled false) takes `touch-action: none`, so a finger
        // on it would scroll nothing, not even the page it stands in: on the web it stays enabled and `still` holds it
        scrollEnabled={Platform.OS === "web" || turns}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={Platform.OS === "web" ? undefined : settle}
        // A finger on the pages takes over from a move the pager started
        onScrollBeginDrag={() => {
          heading.current = null
        }}
        // A drag let go on a page with no momentum after it ends there
        onScrollEndDrag={Platform.OS === "web" ? undefined : (event) => event.nativeEvent.velocity?.x === 0 && settle()}
        {...web}
        style={[
          styles.scroller,
          Platform.OS === "web" ? null : styles.ltr,
          Platform.OS === "web" && !turns ? styles.still : null,
          room && width ? { width: stride, alignSelf: "flex-start", marginLeft: -room / 2 } : null,
        ]}
      >
        {ordered.map((child, place) => {
          const index = rtl ? count - 1 - place : place
          // The child's own key, so a page added or moved keeps its state
          const key = isValidElement(child) && child.key != null ? child.key : index
          return (
            <Page key={key} width={width} height={height} room={room} rtl={rtl} current={index === shown}>
              {child}
            </Page>
          )
        })}
      </ScrollView>
      </View>
    </View>
  )
}

/** A page: the pager's width, the layout's direction inside, out of a screen reader's and the web's Tab reach unless shown. */
function Page({ width, height, room, rtl, current, children }: { width: number; height: number; room: number; rtl: boolean; current: boolean; children: ReactNode }) {
  const node = useRef<ComponentRef<typeof View>>(null)
  useEffect(() => {
    if (Platform.OS !== "web") return
    const element = node.current as unknown as HTMLElement | null
    if (element && "inert" in element) element.inert = !current
  }, [current])
  return (
    <View
      ref={node}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? "auto" : "no-hide-descendants"}
      aria-hidden={current ? undefined : true}
      {...(Platform.OS === "web" ? { dir: rtl ? "rtl" : "ltr" } : null)}
      // With a gap, the page's slot is half of it either side of the page
      style={[
        { width: width ? width + room : "100%", height: height || "100%", paddingHorizontal: room / 2 },
        Platform.OS === "web" ? null : { direction: rtl ? "rtl" : "ltr" },
      ]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { overflow: "hidden" },
  // As a scroll view: it takes the pager's room and no more, a tall page inside scrolling in it
  frame: { flexGrow: 1, flexShrink: 1 },
  scroller: { flexGrow: 1 },
  // Still on the web: no finger or wheel scrolls it (its pages still move to `page`), and a pan in any direction goes
  // to what it stands in: a vertical one scrolls the page, a sideways one a carousel the pager is a card of
  still: { overflowX: "hidden", touchAction: "auto" } as ViewStyle,
  // The web takes dir="ltr" (react-native-web has no direction style, and checks every style it is given here)
  ltr: Platform.OS === "web" ? {} : { direction: "ltr" },
})

type ScrollElement = WebTarget & { scrollLeft: number; style: { setProperty: (name: string, value: string) => void; removeProperty: (name: string) => void } }

/** The element a web ScrollView scrolls (react-native-web hands its methods on the node). */
function scrollNode(scroller: Scroller | null) {
  return (scroller as unknown as { getScrollableNode?: () => ScrollElement | null } | null)?.getScrollableNode?.() ?? null
}
