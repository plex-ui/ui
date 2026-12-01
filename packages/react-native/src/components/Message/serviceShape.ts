/**
 * A service line of several lines, as the messenger's open-source iOS code draws it: each line its own capsule, 22 tall
 * and 7 past the line's words at each side, the lines `step` apart and centred on one another; neighbours less than 40
 * apart in width take the wider's, and where a narrower line meets a wider one the corner is hollowed with a radius
 * of 11 (between two others no more than half the room the lines leave between them), the outer corners round.
 */
export const SERVICE_SHAPE = { height: 22, inset: 7, radius: 11, even: 40 } as const

/** Lines of close widths made one, the widest first, as the messenger evens them before it draws them. */
export function evenLines(widths: readonly number[], within: number = SERVICE_SHAPE.even): number[] {
  const out = [...widths]
  if (out.length < 2) return out
  const order = out.map((_, index) => index).sort((a, b) => out[b] - out[a])
  for (const index of order) {
    for (const side of [-1, 1]) {
      const other = index + side
      if (other < 0 || other >= out.length || Math.abs(out[other] - out[index]) >= within) continue
      const wide = Math.max(out[other], out[index])
      out[other] = wide
      out[index] = wide
    }
  }
  return out
}

type Rect = { x: number; y: number; width: number; height: number }

const contains = (rect: Rect, x: number) => x >= rect.x && x < rect.x + rect.width

/** A rectangle drawn clockwise, each corner round by its own radius (0 square). */
function rectPath({ x, y, width, height }: Rect, [tl, tr, br, bl]: [number, number, number, number]) {
  const right = x + width
  const bottom = y + height
  return (
    `M${x + tl} ${y}H${right - tr}` +
    (tr ? `A${tr} ${tr} 0 0 1 ${right} ${y + tr}` : "") +
    `V${bottom - br}` +
    (br ? `A${br} ${br} 0 0 1 ${right - br} ${bottom}` : "") +
    `H${x + bl}` +
    (bl ? `A${bl} ${bl} 0 0 1 ${x} ${bottom - bl}` : "") +
    `V${y + tl}` +
    (tl ? `A${tl} ${tl} 0 0 1 ${x + tl} ${y}` : "") +
    "Z"
  )
}

/**
 * The hollow where a narrower line meets a wider one: the square of `r` beside the narrower line's side, at the wider
 * one's edge, less the quarter circle away from that corner, drawn clockwise.
 */
function hollowPath(x: number, y: number, r: number, corner: "topLeft" | "topRight" | "bottomLeft" | "bottomRight") {
  switch (corner) {
    case "topLeft":
      return `M${x - r} ${y}H${x}V${y + r}A${r} ${r} 0 0 0 ${x - r} ${y}Z`
    case "topRight":
      return `M${x} ${y}H${x + r}A${r} ${r} 0 0 0 ${x} ${y + r}Z`
    case "bottomLeft":
      return `M${x - r} ${y}A${r} ${r} 0 0 0 ${x} ${y - r}V${y}Z`
    case "bottomRight":
      return `M${x} ${y - r}A${r} ${r} 0 0 0 ${x + r} ${y}H${x}Z`
  }
}

/** A line of a service line's words: its width and its top under the first line's. */
export type ServiceShapeLine = { width: number; top: number }

/**
 * The outline of a service line's capsules, one path (so its fill, with an alpha, is laid once where they overlap):
 * `lines` are its lines with words (a blank one leaves a gap), `width` the box they stand centred in and `height`
 * each capsule's (22, and as much more as larger text makes a line taller). Capsules that overlap are joined, those a
 * blank line parts stand apart.
 */
export function serviceShapePath(lines: readonly ServiceShapeLine[], width: number, height: number = SERVICE_SHAPE.height): string {
  const { inset, radius } = SERVICE_SHAPE
  // Widths evened within each run of joined lines
  const widths: number[] = []
  let run: number[] = []
  lines.forEach((line, index) => {
    if (index > 0 && line.top - lines[index - 1].top >= height) {
      widths.push(...evenLines(run))
      run = []
    }
    run.push(line.width)
  })
  widths.push(...evenLines(run))
  const rects: Rect[] = lines.map((line, index) => {
    const wide = widths[index] + inset * 2
    return { x: (width - wide) / 2, y: line.top, width: wide, height }
  })
  const joined = (upper: Rect | undefined, lower: Rect | undefined) => upper != null && lower != null && lower.y < upper.y + upper.height
  let d = ""
  rects.forEach((rect, index) => {
    const previous = joined(rects[index - 1], rect) ? rects[index - 1] : undefined
    const next = joined(rect, rects[index + 1]) ? rects[index + 1] : undefined
    const right = rect.x + rect.width
    // Between two others a hollow takes no more than half the room the lines around it leave
    const hollow = previous && next ? Math.min(radius, Math.floor((next.y - (previous.y + previous.height)) / 2)) : radius
    const corners: [number, number, number, number] = [radius, radius, radius, radius]
    if (previous) {
      if (contains(previous, rect.x)) {
        corners[0] = 0
        if (Math.abs(rect.x - previous.x) >= radius) d += hollowPath(rect.x, previous.y + previous.height, hollow, "topLeft")
      }
      if (contains(previous, right - 1)) {
        corners[1] = 0
        if (Math.abs(right - (previous.x + previous.width)) >= radius) d += hollowPath(right, previous.y + previous.height, hollow, "topRight")
      }
    }
    if (next) {
      if (contains(next, rect.x)) {
        corners[3] = 0
        if (Math.abs(rect.x - next.x) >= radius) d += hollowPath(rect.x, next.y, hollow, "bottomLeft")
      }
      if (contains(next, right - 1)) {
        corners[2] = 0
        if (Math.abs(right - (next.x + next.width)) >= radius) d += hollowPath(right, next.y, hollow, "bottomRight")
      }
    }
    d += rectPath(rect, corners)
  })
  return d
}

type DomRect = { left: number; right: number; top: number; width: number }
type DomNode = {
  nodeType: number
  data?: string
  childNodes: ArrayLike<DomNode>
  offsetWidth?: number
  parentElement?: DomNode | null
  getBoundingClientRect?: () => DomRect
}
type DomRange = { setStart: (node: DomNode, at: number) => void; setEnd: (node: DomNode, at: number) => void; getClientRects: () => ArrayLike<DomRect> }
type DomGlobals = { document?: { createRange: () => DomRange }; getComputedStyle?: (node: DomNode) => { lineHeight: string; paddingTop: string } }

/**
 * The box under `node` on the web and its lines with words, in its layout's units: each word's boxes read and joined
 * by the line they stand on, so the space a line breaks at is not counted; each line's top under the text's first
 * line, a blank line counted, from the words' line height (`pitch`). Null where they cannot be read.
 */
export function webLineWidths(node: unknown): { width: number; lines: ServiceShapeLine[]; pitch: number | null } | null {
  const root = node as DomNode | null
  const view = globalThis as unknown as DomGlobals
  const document = view.document
  if (!root?.getBoundingClientRect || !document) return null
  const drawn = root.getBoundingClientRect()
  // A scaled page (a preview drawn smaller) draws its boxes in the page's units: back into the layout's
  const scale = drawn.width > 0 && root.offsetWidth ? root.offsetWidth / drawn.width : 1
  const found = new Map<number, { left: number; right: number }>()
  const range = document.createRange()
  let pitch: number | null = null
  // The words start under the box's padding
  const padding = view.getComputedStyle ? parseFloat(view.getComputedStyle(root).paddingTop) : NaN
  const textTop = Number.isFinite(padding) ? padding : null
  const visit = (current: DomNode) => {
    if (current.nodeType === 3) {
      const parent = current.parentElement
      if (pitch == null && parent && view.getComputedStyle) {
        const height = parseFloat(view.getComputedStyle(parent).lineHeight)
        if (height > 0) pitch = height
      }
      for (const word of (current.data ?? "").matchAll(/\S+/g)) {
        range.setStart(current, word.index)
        range.setEnd(current, word.index + word[0].length)
        const boxes = range.getClientRects()
        for (let index = 0; index < boxes.length; index++) {
          const box = boxes[index]
          if (box.width <= 0) continue
          const key = Math.round((box.top - drawn.top) * scale)
          const line = [...found.keys()].find((top) => Math.abs(top - key) <= 2) ?? key
          const was = found.get(line)
          found.set(line, { left: Math.min(was?.left ?? box.left, box.left), right: Math.max(was?.right ?? box.right, box.right) })
        }
      }
      return
    }
    for (let index = 0; index < current.childNodes.length; index++) visit(current.childNodes[index])
  }
  visit(root)
  const sorted = [...found.entries()].sort(([a], [b]) => a - b)
  const first = sorted[0]?.[0] ?? 0
  // Each line's place in lines from the text's top: its words' box stands within its line, so the nearest line's
  const step = pitch ?? (sorted.length > 1 ? sorted[1][0] - first : 0)
  const origin = textTop != null && step > 0 ? first - Math.round((first - textTop) / step) * step : first
  return {
    width: root.offsetWidth ?? drawn.width,
    lines: sorted.map(([top, { left, right }]) => ({ width: (right - left) * scale, top: step > 0 ? Math.round((top - origin) / step) * step : top - first })),
    pitch,
  }
}
