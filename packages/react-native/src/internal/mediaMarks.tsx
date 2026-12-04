import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react"
import { Platform, StyleSheet, View, type ViewStyle } from "react-native"
import { useTheme } from "../theme/ThemeProvider"
import { blurModule } from "./optional"
import { useReduceTransparency } from "./reduceTransparency"

/*
 * The marks over a message's picture (its time's capsule, Message.MediaBadge, Message.MediaButton) and what stands
 * under them: each blurs what is under its fill, and a Spoiler covering the picture keeps its dust out from under them,
 * so the dots drift under the marks, never through their fill.
 */

type Node = ComponentRef<typeof View>
type Mark = RefObject<Node | null>

/** Where a mark stands over a box, in the box's points: a capsule (a circle where it is square) */
export type MarkHole = { x: number; y: number; width: number; height: number }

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

/** A mark over a picture: its node, and its layout's word to the marks when it moves */
export function useMediaMark() {
  const marks = useContext(MediaMarksContext)
  const ref = useRef<Node>(null)
  useEffect(() => marks?.add(ref), [marks])
  return { ref, onLayout: marks ? () => marks.changed() : undefined }
}

type Rect = { x: number; y: number; width: number; height: number }
const measured = (node: Node) =>
  new Promise<Rect | null>((resolve) => node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null)))

const near = (a: MarkHole[], b: MarkHole[]) =>
  a.length === b.length &&
  a.every((one, index) => {
    const other = b[index]
    return Math.abs(one.x - other.x) < 0.5 && Math.abs(one.y - other.y) < 0.5 && Math.abs(one.width - other.width) < 0.5 && Math.abs(one.height - other.height) < 0.5
  })

/**
 * Where the marks of the message around `box` stand over it, in its points, measured again as either moves (`size`
 * changes with the box's own). None outside a message or while `active` is false.
 */
export function useMarkHoles(box: RefObject<Node | null>, active: boolean, size: string): MarkHole[] {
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
      const nodes = marks.list().flatMap((mark) => (mark.current ? [mark.current] : []))
      const mine = ++turn
      if (own == null || nodes.length === 0) {
        setHoles((last) => (last.length === 0 ? last : []))
        return
      }
      void Promise.all([measured(own), ...nodes.map(measured)]).then(([frame, ...rects]) => {
        if (!live || mine !== turn || frame == null) return
        const next = rects.flatMap((rect) => (rect ? [{ x: rect.x - frame.x, y: rect.y - frame.y, width: rect.width, height: rect.height }] : []))
        setHoles((last) => (near(last, next) ? last : next))
      })
    }
    measure()
    const off = marks.subscribe(measure)
    return () => {
      live = false
      off()
    }
  }, [active, marks, box, size])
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
 */
export function MarkBlur({ radius, style }: { radius: number; style?: ViewStyle }) {
  const theme = useTheme()
  const reduced = useReduceTransparency()
  const blur = theme.length("--message-media-blur", 10)
  if (reduced || !(blur > 0)) return null
  const shape = [StyleSheet.absoluteFill, { borderRadius: radius }, style]
  if (Platform.OS === "web") {
    const filter = `blur(${blur}px)`
    return <View pointerEvents="none" style={[shape, { backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle]} />
  }
  const module = Platform.OS === "ios" ? blurModule() : null
  if (module == null) return null
  return (
    <View pointerEvents="none" style={[shape, { overflow: "hidden" }]}>
      <module.BlurView intensity={intensityOf(blur)} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
    </View>
  )
}
