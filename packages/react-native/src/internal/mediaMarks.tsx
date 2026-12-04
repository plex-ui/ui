import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react"
import { Platform, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from "react-native"
import { useTheme } from "../theme/ThemeProvider"
import { blurModule } from "./optional"
import { useReduceTransparency } from "./reduceTransparency"

/*
 * The marks over a message's picture (its time's capsule, Message.MediaBadge, Message.MediaButton) and what stands
 * under them: each blurs what is under its fill, and a Spoiler covering the picture keeps its dust out from under them,
 * so the dots drift under the marks, never through their fill.
 */

type Node = ComponentRef<typeof View>
/**
 * A mark's node, its corners' radius (a capsule's, half its height, where it gives none) and its size as laid out, which
 * against its size in the window tells its own scale (a transform of its own), the radius's too
 */
type Mark = { node: RefObject<Node | null>; round: RefObject<number | undefined>; size: RefObject<number | null> }

/** Where a mark stands over a box, in the box's points, and its corners' radius: a capsule where `round` is left out */
export type MarkHole = { x: number; y: number; width: number; height: number; round?: number }

export type MediaMarks = {
  add: (mark: Mark) => () => void
  /** A mark moved or changed its size */
  changed: () => void
  list: () => Mark[]
  subscribe: (listener: () => void) => () => void
}

/** A message's marks: one per message, so a Spoiler keeps clear of its own picture's marks alone */
export function createMediaMarks(): MediaMarks {
  const marks = new Set<Mark>()
  const listeners = new Set<() => void>()
  const changed = () => listeners.forEach((listener) => listener())
  return {
    add(mark) {
      marks.add(mark)
      changed()
      return () => {
        marks.delete(mark)
        changed()
      }
    },
    changed,
    list: () => [...marks],
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export const MediaMarksContext = createContext<MediaMarks | null>(null)

/**
 * A mark over a picture with corners of `round` (a capsule's when left out): its node, and its word to the marks when
 * it may have moved: on its layout, and on every render, as a browser reports a new size and no new place alone (a
 * MediaBadge given another corner)
 */
export function useMediaMark(round?: number) {
  const marks = useContext(MediaMarksContext)
  const ref = useRef<Node>(null)
  const corners = useRef<number | undefined>(round)
  const tall = useRef<number | null>(null)
  useEffect(() => marks?.add({ node: ref, round: corners, size: tall }), [marks])
  useEffect(() => {
    corners.current = round
    marks?.changed()
  })
  const onLayout = (event: LayoutChangeEvent) => {
    tall.current = event.nativeEvent.layout.height
    marks?.changed()
  }
  return { ref, onLayout }
}

type Rect = { x: number; y: number; width: number; height: number }
const measured = (node: Node) =>
  new Promise<Rect | null>((resolve) => node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null)))

const near = (a: MarkHole[], b: MarkHole[]) =>
  a.length === b.length &&
  a.every((one, index) => {
    const other = b[index]
    return (
      Math.abs(one.x - other.x) < 0.5 &&
      Math.abs(one.y - other.y) < 0.5 &&
      Math.abs(one.width - other.width) < 0.5 &&
      Math.abs(one.height - other.height) < 0.5 &&
      one.round === other.round
    )
  })

/**
 * Where the marks of the message around `box` stand over it, in its own points (`width` by `height` as laid out),
 * measured again as either moves. A scaled ancestor (a context menu's fitted preview) scales both in the window, so the
 * marks are brought back to the box's points by its scale there. None outside a message or while `active` is false.
 */
export function useMarkHoles(box: RefObject<Node | null>, active: boolean, width: number, height: number): MarkHole[] {
  const marks = useContext(MediaMarksContext)
  const [holes, setHoles] = useState<MarkHole[]>([])
  useEffect(() => {
    if (!active || marks == null) {
      setHoles((last) => (last.length === 0 ? last : []))
      return
    }
    let live = true
    let turn = 0
    const measure = () => {
      const own = box.current
      const shown = marks.list().flatMap((mark) => (mark.node.current ? [{ node: mark.node.current, round: mark.round.current, tall: mark.size.current }] : []))
      const mine = ++turn
      if (own == null || shown.length === 0) {
        setHoles((last) => (last.length === 0 ? last : []))
        return
      }
      void Promise.all([measured(own), ...shown.map((mark) => measured(mark.node))]).then(([frame, ...rects]) => {
        if (!live || mine !== turn || frame == null || !(width > 0) || !(height > 0)) return
        const sx = frame.width / width
        const sy = frame.height / height
        const next = rects.flatMap((rect, index) => {
          if (rect == null) return []
          // A radius of the mark's own, in its points: scaled as the mark is against the box
          const { round, tall } = shown[index]
          const own = round != null && tall != null && tall > 0 ? (round * rect.height) / sy / tall : round
          return [{ x: (rect.x - frame.x) / sx, y: (rect.y - frame.y) / sy, width: rect.width / sx, height: rect.height / sy, round: own }]
        })
        setHoles((last) => (near(last, next) ? last : next))
      })
    }
    measure()
    const off = marks.subscribe(measure)
    return () => {
      live = false
      off()
    }
  }, [active, marks, box, width, height])
  return holes
}

/**
 * expo-blur's intensity for a CSS blur radius, as the kit's glass reads it: 5 per px.
 */
const intensityOf = (radius: number) => Math.max(0, Math.min(100, Math.round(radius * 5)))

/**
 * The blur under a mark's fill, its corners the mark's: `--message-media-blur` (10px; 0 for none) in a browser and on
 * an iPhone with expo-blur, as the messenger stands its marks over media on a blurred backdrop. Android's views blur
 * nothing under them, nor does Reduce Transparency: the fill alone stands there, a Spoiler's dust kept out from under it.
 * With `fill` the fill is drawn over the blur, so the blur takes in the picture alone and the fill stays as it is;
 * `corners` are the mark's own radii where its style gives them.
 */
export function MarkBlur({ radius, corners, fill }: { radius: number; corners?: ViewStyle; fill?: string }) {
  const theme = useTheme()
  const reduced = useReduceTransparency()
  const blur = theme.length("--message-media-blur", 10)
  const shape = [StyleSheet.absoluteFill, { borderRadius: radius }, corners]
  const module = Platform.OS === "ios" ? blurModule() : null
  const filter = `blur(${blur}px)`
  const blurred =
    reduced || !(blur > 0) ? null : Platform.OS === "web" ? (
      <View pointerEvents="none" style={[shape, { backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle]} />
    ) : module != null ? (
      <View pointerEvents="none" style={[shape, { overflow: "hidden" }]}>
        <module.BlurView intensity={intensityOf(blur)} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
      </View>
    ) : null
  return (
    <>
      {blurred}
      {fill != null ? <View pointerEvents="none" style={[shape, { backgroundColor: fill }]} /> : null}
    </>
  )
}

const RADII = [
  "borderRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomLeftRadius",
  "borderBottomRightRadius",
  "borderTopStartRadius",
  "borderTopEndRadius",
  "borderBottomStartRadius",
  "borderBottomEndRadius",
] as const

/** The corner radii a mark's style sets (for its fill and blur), and the least of them (for the dust it keeps clear of) */
export function markCorners(style: Readonly<Partial<ViewStyle>> | null | undefined): { corners: ViewStyle; round: number | undefined } {
  const corners: Record<string, unknown> = {}
  let round: number | undefined
  for (const key of RADII) {
    const value = style?.[key]
    if (typeof value !== "number") continue
    corners[key] = value
    round = round == null ? value : Math.min(round, value)
  }
  return { corners: corners as ViewStyle, round }
}
