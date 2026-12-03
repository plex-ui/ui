import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Animated, I18nManager, Platform, StyleSheet, View, type GestureResponderEvent, type ViewStyle } from "react-native"
import { isRTL } from "./direction"
import { takesMouseDrag, type WebPointer, type WebTarget } from "./mouseDrag"
import type { Theme } from "../theme/types"

/** A spring by its response (seconds) and damping ratio, as SwiftUI and UIKit give theirs. */
export const springOf = (response: number, damping: number) => ({ stiffness: ((2 * Math.PI) / response) ** 2, damping: 2 * damping * ((2 * Math.PI) / response), mass: 1 })

/**
 * How a control's selection lifts into a lens under a finger: `growX` wider and `growY` taller than its thumb, on the
 * `lift` spring; the control round it `scale` larger the while; what is under it `magnify` times as large through it.
 */
export type LensLook = { growX: number; growY: number; scale: number; magnify: number; lift: LensSpring }
type LensSpring = ReturnType<typeof springOf>

/**
 * iOS 27.2's selection under a finger, alike in its tab bar and its segmented control (measured frame by frame on the
 * simulator; each control's own LensLook gives its lens's size, its lift and what it magnifies). Let go, the lens is
 * back in about 110ms (0.12s, no bounce) and the control in 0.375s (damping 0.6, a slight undershoot); a press grows
 * the control on 0.32s, damping 0.58 (a 10% overshoot). The lens makes for the pressed segment as it lifts, its leading
 * edge ahead (0.30s) and its trailing one behind (0.36s, both damping 0.9; 0.33s for its middle, as a tap's slide
 * measures), so it stretches on its way. A drag past 6pt carries it with the finger from the pressed segment's middle,
 * as far as the finger goes and 6 past the last segments' middles (0.15s, damping 0.85), flattening it by up to 6pt at
 * speed (4.6 at 166pt/s), which it gives back with a swell as it stops. Let go within 55pt of where it came down, the
 * segment under the lens is selected, and the lens settles on it.
 */
const LENS = { slop: 6, past: 6, squashPerSpeed: 0.028, squashMax: 6, near: 55, still: 60 }
/** The lifted lens's glass comes in once it is up, and goes as it lets go (ms). */
const LENS_GLASS_IN = 100
const LENS_GLASS_OUT = 80
const DROP_SPRING = springOf(0.12, 1)
const PRESS_SPRING = springOf(0.32, 0.58)
const LET_GO_SPRING = springOf(0.375, 0.6)
const LEAD_SPRING = springOf(0.3, 0.9)
const TRAIL_SPRING = springOf(0.36, 0.9)
const FOLLOW_SPRING = springOf(0.15, 0.85)
const SQUASH_SPRING = springOf(0.25, 0.35)

/**
 * A phone's lens, which reads nothing under it: what it covers (the control's labels) drawn again inside it, cut to its
 * shape, while the labels themselves are hidden and drawn again round it, cut away there (masks:
 * @react-native-masked-view/masked-view). It draws them in upright strips, each its own stretch of them: its middle
 * `magnify` times as large about its middle, and toward each end, over its 10pt rim (iOS 27.2's bezel), ever narrower,
 * down to a third at the edge, so the rim draws in what lies past it, squeezed (4pt of it), and meets the control round
 * it (a curve through the strips' edges, with no step from one to the next). All draw the labels at the middle's size,
 * as iOS shows a view scaled up by a transform from a coarser raster.
 */
const LENS_RIM = 10
/** How much of what lies past its edge a lifted lens's rim draws in (pt). */
const LENS_RIM_REACH = 4
/** The strips of each end of a phone's lens. */
const LENS_RIM_STRIPS = 4
/** Each strip reaches this far under the next (pt), past its own stretch, so no hairline of what is under shows between them. */
const LENS_STRIP_OVERLAP = 0.5
/** Past the lens, the mask that cuts it out of the labels reaches this far (more than any control is wide). */
const LENS_HOLE_REACH = 600

/** A segment of a control laid out: its top and height, and its thumb's edges from the control's start. */
export type LensBox = { value: string; disabled: boolean; y: number; height: number; left: number; right: number }

export const middleOf = (box: { left: number; right: number }) => (box.left + box.right) / 2


/** A copy the lens draws of what is under it: seen, never read (the labels themselves are). */
export const COPY = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants", "aria-hidden": true } as const

/** The lens's place in the control: its start and top, its width and height. */
export type LensPlace = Omit<SelectionLens["place"], "back" | "rest" | "scale">

/** The mask of what is round a lifted lens: all of the control but where the lens stands. */
export function LensHole({ place }: { place: LensPlace }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.hole,
          {
            start: Animated.add(place.start, -LENS_HOLE_REACH),
            top: Animated.add(place.top, -LENS_HOLE_REACH),
            width: Animated.add(place.width, 2 * LENS_HOLE_REACH),
            height: Animated.add(place.height, 2 * LENS_HOLE_REACH),
          },
        ]}
      />
    </View>
  )
}

/**
 * A finger on the control: where it came down, the pressed segment's middle and half its thumb, how fast it moves;
 * `across` once it went across the control first (a scroll's, which the lens leaves).
 */
type Hold = { value: string; anchor: number; half: number; x: number; y: number; rtl: boolean; dragging: boolean; across?: boolean; lastX: number; lastTime: number; speed: number; still?: ReturnType<typeof setTimeout> }

/**
 * The selection of an iOS control (LENS, `look`): its thumb's edges, which slide it between the segments and stretch it on
 * its way, its lift into a lens, the control's growth under a finger and the lens's flattening at speed; the press, the
 * drag and the letting go that drive them. A slide of the thumb engages the lens (its copies drawn) unless
 * `slideEngages` is false.
 */
export function useSelectionLens<B extends LensBox>({
  boxes,
  pill,
  reducedMotion,
  release,
  look,
  slideEngages = true,
}: {
  boxes?: B[]
  pill?: B
  reducedMotion: boolean
  release: (box: B) => void
  look: LensLook
  slideEngages?: boolean
}) {
  const [left] = useState(() => new Animated.Value(0))
  const [right] = useState(() => new Animated.Value(0))
  const [lift] = useState(() => new Animated.Value(0))
  const [grow] = useState(() => new Animated.Value(0))
  const [squash] = useState(() => new Animated.Value(0))
  const [top] = useState(() => new Animated.Value(0))
  const [height] = useState(() => new Animated.Value(0))
  // The lens's glass (the web's bend and magnification), shown once the lens is up
  const [clear] = useState(() => new Animated.Value(0))
  // The selection's place in the control: the thumb between its edges, lifted into the lens (growX wider, growY taller,
  // about its middle), flattened at speed; the thumb at rest fades as it lifts, the control grows. Drawn again for a new
  // look (a control that turns large or glass), the values under it kept
  const { growX, growY, scale, magnify } = look
  const place = useMemo(() => {
    const start = Animated.subtract(left, Animated.multiply(lift, growX / 2))
    const placeTop = Animated.add(Animated.subtract(top, Animated.multiply(lift, growY / 2)), Animated.multiply(squash, 0.5))
    return {
      start,
      // Never narrower than nothing, whatever the edges do on their springs
      width: Animated.add(Animated.subtract(right, left).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: "clamp" }), Animated.multiply(lift, growX)),
      top: placeTop,
      height: Animated.subtract(Animated.add(height, Animated.multiply(lift, growY)), squash),
      /** Back from the lens's place to the control's start and top, for what it shows of the control. */
      back: { start: Animated.multiply(start, -1), top: Animated.multiply(placeTop, -1) },
      rest: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + scale] }),
    }
  }, [left, right, lift, grow, squash, top, height, growX, growY, scale])
  // A phone's lens in strips (LENS_RIM): where each starts in the lens and the stretch of the control it shows, from the
  // lens's start (σ, a curve: the middle's magnification, m, at the rim's inner edge, bending to `reach` past the edge),
  // how much it narrows what it shows, and how much taller it draws it about the lens's middle
  const strips = useMemo(() => {
    const zoom = magnify
    const m = lift.interpolate({ inputRange: [0, 1], outputRange: [1, zoom] })
    const shrink = Animated.divide(1, m)
    const half = Animated.multiply(place.width, 0.5)
    // How far out the middle pushes what is at the rim's inner edge: the rim takes it back, and `reach` with it
    const pushed = Animated.multiply(half, Animated.subtract(1, shrink))
    const inner = Animated.add(pushed, Animated.multiply(shrink, LENS_RIM))
    const bend = Animated.multiply(Animated.add(Animated.multiply(lift, LENS_RIM_REACH), pushed), -1 / (LENS_RIM * LENS_RIM))
    const at = (x: number) => Animated.add(Animated.add(inner, Animated.multiply(shrink, x - LENS_RIM)), Animated.multiply(bend, (x - LENS_RIM) ** 2))
    const width = LENS_RIM / LENS_RIM_STRIPS
    const rim = Array.from({ length: LENS_RIM_STRIPS }, (_, index) => {
      const from = at(index * width)
      const to = at((index + 1) * width)
      return { inset: index * width, width, from, to, scaleX: Animated.divide(width / zoom, Animated.subtract(to, from)) }
    })
    // Each strip shows the segments from the control's start, its own stretch of them at its start edge
    const faces = (node: Animated.AnimatedNode) => Animated.multiply(Animated.add(place.start, node), -zoom)
    return {
      // Each reaches past its far edge, under the next, its start edge where its stretch begins
      strips: [
        ...rim.map((strip) => ({ place: { start: strip.inset, width: strip.width + LENS_STRIP_OVERLAP }, start: faces(strip.from), scaleX: strip.scaleX })),
        { place: { start: LENS_RIM, end: LENS_RIM - LENS_STRIP_OVERLAP }, start: faces(inner), scaleX: Animated.divide(m, zoom) },
        // The far end mirrors the near one about the lens's middle
        ...rim
          .map((strip) => ({ place: { end: strip.inset - LENS_STRIP_OVERLAP, width: strip.width + LENS_STRIP_OVERLAP }, start: faces(Animated.subtract(place.width, strip.to)), scaleX: strip.scaleX }))
          .reverse(),
      ],
      top: Animated.multiply(Animated.subtract(1, m), Animated.multiply(place.height, 0.5)),
      facesTop: Animated.multiply(place.top, -zoom),
      scaleY: Animated.divide(m, zoom),
    }
  }, [lift, place, magnify])
  const [engaged, setEngaged] = useState(false)
  // Whether the lens's glass is in, from its fading in till it has faded out: a backdrop's filter costs while it stands
  const [glassy, setGlassy] = useState(false)
  // The segment last pressed, whose size the lens takes while it is held
  const [pressed, setPressed] = useState<string | null>(null)
  const [settled, setSettled] = useState(0)
  const shown = useRef(false)
  const aim = useRef<number | null>(null)
  const hold = useRef<Hold | null>(null)
  // The thumb slides to its place after a hold, and clears the lens's engagement once there
  const sliding = useRef(false)
  // A drag let go: the click a browser sends after it (on the segment where it began) is no tap
  const dropped = useRef(false)
  const latest = useRef({ boxes, release, reducedMotion, slideEngages })
  latest.current = { boxes, release, reducedMotion, slideEngages }
  const spring = (value: Animated.Value, toValue: number, config: LensSpring) => Animated.spring(value, { toValue, ...config, useNativeDriver: false })
  // The edges make for their place, the leading one ahead and the trailing one behind (a drag's follow, together)
  const go = (from: number, to: number, follow: boolean, done?: () => void) => {
    const middle = (from + to) / 2
    const forward = aim.current == null || middle >= aim.current
    aim.current = middle
    if (latest.current.reducedMotion) {
      left.setValue(from)
      right.setValue(to)
      done?.()
      return
    }
    const lead = follow ? FOLLOW_SPRING : LEAD_SPRING
    const trail = follow ? FOLLOW_SPRING : TRAIL_SPRING
    // Each edge on a spring of its own, which takes over the last one's speed: not Animated.parallel, whose stop of an
    // edge stops the other with `stopAnimation`, so that edge would start each move of a finger from rest, lag behind
    // the first and stretch, squeeze or turn the lens inside out
    let moving = 2
    const end = ({ finished }: { finished: boolean }) => {
      moving -= 1
      if (finished && moving === 0) done?.()
    }
    spring(left, from, forward ? trail : lead).start(end)
    spring(right, to, forward ? lead : trail).start(end)
  }
  const pillLeft = pill?.left
  const pillRight = pill?.right
  const pillValue = pill?.value
  // The segment the thumb was last placed on or sent to, where, and the holds let go by then
  const placedOn = useRef<{ value?: string; left: number; right: number; settled: number } | null>(null)
  // The lens's height and top are the segments' (the circle's selection leaves the control no thumb, and a press lifts one)
  const row = pill ?? boxes?.[0]
  const pillTop = row?.y
  const pillHeight = row?.height
  useLayoutEffect(() => {
    if (pillTop != null) top.setValue(pillTop)
    if (pillHeight != null) height.setValue(pillHeight)
  }, [pillTop, pillHeight, top, height])
  // The thumb goes where the selected segment is: in place the first time, else sliding there, unless a finger holds it
  useLayoutEffect(() => {
    if (pillLeft == null || pillRight == null) {
      shown.current = false
      return
    }
    if (hold.current) return
    // The same segment, moved by a layout (its label's font come in, the control resized), or another segment where
    // the thumb already stands (segments reordered under it), with the thumb at rest
    const last = placedOn.current
    const stays = last != null && last.left === pillLeft && last.right === pillRight
    const laidOut = !sliding.current && last?.settled === settled && (last.value === pillValue || stays)
    placedOn.current = { value: pillValue, left: pillLeft, right: pillRight, settled }
    // In place the first time, and as a layout moves it, as UIKit lays its thumb out
    if (!shown.current || laidOut) {
      left.setValue(pillLeft)
      right.setValue(pillRight)
      aim.current = (pillLeft + pillRight) / 2
      shown.current = true
      return
    }
    if (latest.current.slideEngages && aim.current != null && Math.abs(aim.current - (pillLeft + pillRight) / 2) > 0.5) setEngaged(true)
    sliding.current = true
    go(pillLeft, pillRight, false, () => {
      sliding.current = false
      if (!hold.current) setEngaged(false)
    })
    // `go` reads the latest refs; the effect runs when the place or the segment changes, or a hold lets go
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillLeft, pillRight, pillValue, settled])
  useEffect(() => () => clearTimeout(hold.current?.still), [])
  const letGo = () => {
    clearTimeout(hold.current?.still)
    hold.current = null
    Animated.timing(clear, { toValue: 0, duration: LENS_GLASS_OUT, useNativeDriver: false }).start(({ finished }) => {
      if (finished && !hold.current) setGlassy(false)
    })
    // Down again, the lens is done unless the thumb slides on (no thumb in the control, or one placed as it appears)
    spring(lift, 0, DROP_SPRING).start(({ finished }) => {
      if (finished && !hold.current && !sliding.current) setEngaged(false)
    })
    spring(grow, 0, LET_GO_SPRING).start()
    spring(squash, 0, SQUASH_SPRING).start()
    setSettled((count) => count + 1)
  }
  const pressIn = (value: string, event: GestureResponderEvent) => {
    const box = latest.current.boxes?.find((tab) => tab.value === value)
    if (!box || latest.current.reducedMotion) return
    const { pageX, pageY, timestamp } = event.nativeEvent
    const rtl = isRTL(event.currentTarget)
    dropped.current = false
    // With no thumb in the control (the circle's segment is selected), the lens lifts from the pressed segment
    if (!shown.current) {
      left.setValue(box.left)
      right.setValue(box.right)
      aim.current = middleOf(box)
    }
    const held: Hold = { value, anchor: middleOf(box), half: (box.right - box.left) / 2, x: pageX, y: pageY, rtl, dragging: false, lastX: pageX, lastTime: timestamp || Date.now(), speed: 0 }
    hold.current = held
    setPressed(value)
    setEngaged(true)
    // Its glass is drawn for the lifted size, so it comes in once the lens is up and still held
    spring(lift, 1, look.lift).start(({ finished }) => {
      if (!finished || hold.current !== held) return
      setGlassy(true)
      Animated.timing(clear, { toValue: 1, duration: LENS_GLASS_IN, useNativeDriver: false }).start()
    })
    spring(grow, 1, PRESS_SPRING).start()
    go(box.left, box.right, false)
  }
  const pressOut = (value: string) => {
    const held = hold.current
    // A short press's press out comes late (130ms), maybe after another segment's press: that hold is not its own
    if (!held || held.value !== value || held.dragging) return
    // The segment's press comes after its press out (on the web, with the click after it): the segment is selected by then
    setTimeout(() => {
      if (hold.current === held) letGo()
    }, 0)
  }
  // Where the lens's middle is for a finger at pageX: from the pressed segment's middle, as far as the finger has gone
  const middleAt = (held: Hold, pageX: number) => {
    const all = latest.current.boxes ?? []
    const moved = (pageX - held.x) * (held.rtl ? -1 : 1)
    if (!all.length) return held.anchor + moved
    return Math.min(middleOf(all[all.length - 1]) + LENS.past, Math.max(middleOf(all[0]) - LENS.past, held.anchor + moved))
  }
  const follow = (event: GestureResponderEvent) => {
    const held = hold.current
    if (!held) return
    const { pageX, timestamp } = event.nativeEvent
    const middle = middleAt(held, pageX)
    go(middle - held.half, middle + held.half, true)
    const now = timestamp || Date.now()
    const speed = Math.abs(pageX - held.lastX) / (Math.max(1, now - held.lastTime) / 1000)
    held.speed = held.speed * 0.6 + speed * 0.4
    held.lastX = pageX
    held.lastTime = now
    spring(squash, Math.min(LENS.squashMax, held.speed * LENS.squashPerSpeed), SQUASH_SPRING).start()
    // A finger that stops sends nothing: the lens gives its flattening back once none comes
    clearTimeout(held.still)
    held.still = setTimeout(() => {
      held.speed = 0
      spring(squash, 0, SQUASH_SPRING).start()
    }, LENS.still)
  }
  const drop = (event: GestureResponderEvent, released: boolean) => {
    const held = hold.current
    if (!held) return
    const all = latest.current.boxes ?? []
    if (released && all.length && Math.abs(event.nativeEvent.pageY - held.y) <= LENS.near) {
      const middle = middleAt(held, event.nativeEvent.pageX)
      const open = all.filter((box) => !box.disabled)
      // The segment the lens's middle stands on (segments may differ in width; where two overlap, the one whose middle
      // is nearer), else the one whose middle is nearest
      const under = open.filter((box) => middle >= box.left && middle <= box.right)
      const target = (under.length ? under : open).sort((a, b) => Math.abs(middleOf(a) - middle) - Math.abs(middleOf(b) - middle))[0]
      if (target) latest.current.release(target)
    }
    dropped.current = true
    setTimeout(() => {
      dropped.current = false
    }, 0)
    letGo()
  }
  const dragged = () => dropped.current
  // In a browser a mouse drag along the control is the lens's: a scroll round it along the same axis leaves it, one
  // across it still takes it
  const listening = useRef<{ node: WebTarget; claim: (event: WebPointer) => void } | null>(null)
  const ref = useCallback((node: unknown) => {
    if (Platform.OS !== "web") return
    if (listening.current) listening.current.node.removeEventListener("pointerdown", listening.current.claim)
    listening.current = null
    const target = node as WebTarget | null
    if (!target?.addEventListener) return
    const claim = (event: WebPointer) => {
      takesMouseDrag(event, "x")
    }
    target.addEventListener("pointerdown", claim)
    listening.current = { node: target, claim }
  }, [])
  // The control takes the touch from the segment once the finger has moved past the slop along it, more along it than
  // across; a finger that goes across it first is a scroll's, and the lens leaves it
  const responder = {
    ref,
    onMoveShouldSetResponderCapture: (event: GestureResponderEvent) => {
      const held = hold.current
      if (!held || held.dragging || held.across) return false
      const along = Math.abs(event.nativeEvent.pageX - held.x)
      const across = Math.abs(event.nativeEvent.pageY - held.y)
      if (across > LENS.slop && across >= along) {
        held.across = true
        return false
      }
      if (along <= LENS.slop || along < across) return false
      held.dragging = true
      return true
    },
    onResponderTerminationRequest: () => false,
    onResponderMove: follow,
    onResponderRelease: (event: GestureResponderEvent) => drop(event, true),
    onResponderTerminate: (event: GestureResponderEvent) => drop(event, false),
  }
  return { place, lift, clear, glassy, strips, engaged, held: pressed, pressIn, pressOut, dragged, responder }
}

/** A control's selection lens (useSelectionLens). */
export type SelectionLens = ReturnType<typeof useSelectionLens>

/**
 * A phone's lens drawn: its strips (LENS_RIM), each its own stretch of `children` (the control's labels laid out from its
 * start, `magnify` times as large), larger in the middle and squeezed toward the ends.
 */
export function LensStrips({ lens, place, children }: { lens: SelectionLens; place: LensPlace; children: ReactNode }) {
  return (
    <Animated.View pointerEvents="none" {...COPY} style={[styles.lens, place]}>
      {lens.strips.strips.map((strip, index) => (
        <View key={index} style={[styles.strip, strip.place]}>
          <Animated.View
            style={[
              styles.frame,
              // Scaled from its start edge, which the strip's stretch of the labels begins at
              { top: lens.strips.top, transformOrigin: I18nManager.isRTL ? "right top" : "left top", transform: [{ scaleX: strip.scaleX }, { scaleY: lens.strips.scaleY }] },
            ]}
          >
            <Animated.View style={[styles.row, { start: strip.start, top: lens.strips.facesTop }]}>{children}</Animated.View>
          </Animated.View>
        </View>
      ))}
    </Animated.View>
  )
}

/**
 * The lens a selection lifts into: a hairline rim, a faint fill, light at its edges and a shadow under it, as the
 * slider's held thumb; `prefix` names its tokens (`<prefix>-background`, `<prefix>-rim`).
 */
export const lensLook = (theme: Theme, prefix: string): ViewStyle => {
  const dark = theme.scheme === "dark"
  return {
    borderWidth: 0.5,
    backgroundColor: theme.color(`${prefix}-background`, dark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.04)"),
    borderColor: theme.color(`${prefix}-rim`, dark ? "rgba(255, 255, 255, 0.29)" : "rgba(0, 0, 0, 0.21)"),
    boxShadow: dark
      ? "0 4px 9px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(255, 255, 255, 0.06)"
      : "0 4px 9px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.7), inset 0 -1px 0 rgba(255, 255, 255, 0.5), inset 0 4px 6px rgba(0, 0, 0, 0.04)",
  } as ViewStyle
}

const styles = StyleSheet.create({
  lens: { position: "absolute", borderRadius: 999, overflow: "hidden" },
  strip: { position: "absolute", top: 0, bottom: 0, overflow: "hidden" },
  frame: { position: "absolute", start: 0 },
  row: { position: "absolute" },
  // The mask's hole clips to its bounds: an opaque border iOS then draws as the layer's own (on the GPU), where one
  // standing past its bounds is painted into an image, the hole's some 1300pt across, each frame the lens moves
  hole: { position: "absolute", borderRadius: 999, borderColor: "#000000", borderWidth: LENS_HOLE_REACH, overflow: "hidden" },
})
