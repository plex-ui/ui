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

/**
 * The outline of a service line's capsules, one path (so its fill, with an alpha, is laid once where they overlap):
 * `lines` are the lines' widths, `width` the box they stand centred in, `step` the lines' distance as laid out and
 * `height` each capsule's (22, and as much more as larger text makes a line taller).
 */
export function serviceShapePath(lines: readonly number[], width: number, step: number, height: number = SERVICE_SHAPE.height): string {
  const { inset, radius } = SERVICE_SHAPE
  const rects: Rect[] = evenLines(lines).map((line, index) => {
    const wide = line + inset * 2
    return { x: (width - wide) / 2, y: index * step, width: wide, height }
  })
  let d = ""
  rects.forEach((rect, index) => {
    const previous = rects[index - 1]
    const next = rects[index + 1]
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
  getBoundingClientRect?: () => DomRect
}
type DomRange = { setStart: (node: DomNode, at: number) => void; setEnd: (node: DomNode, at: number) => void; getClientRects: () => ArrayLike<DomRect> }
type DomGlobals = { document?: { createRange: () => DomRange } }

/**
 * The box under `node` on the web and the widths of its words' lines, in its layout's units: each word's boxes read
 * and joined by the line they stand on, so the space a line breaks at is not counted; with the lines' distance where
 * there are two or more. Null where they cannot be read.
 */
export function webLineWidths(node: unknown): { width: number; lines: number[]; step: number | null } | null {
  const root = node as DomNode | null
  const document = (globalThis as unknown as DomGlobals).document
  if (!root?.getBoundingClientRect || !document) return null
  const drawn = root.getBoundingClientRect()
  // A scaled page (a preview drawn smaller) draws its boxes in the page's units: back into the layout's
  const scale = drawn.width > 0 && root.offsetWidth ? root.offsetWidth / drawn.width : 1
  const lines = new Map<number, { left: number; right: number }>()
  const range = document.createRange()
  const visit = (current: DomNode) => {
    if (current.nodeType === 3) {
      for (const word of (current.data ?? "").matchAll(/\S+/g)) {
        range.setStart(current, word.index)
        range.setEnd(current, word.index + word[0].length)
        const boxes = range.getClientRects()
        for (let index = 0; index < boxes.length; index++) {
          const box = boxes[index]
          if (box.width <= 0) continue
          const key = Math.round((box.top - drawn.top) * scale)
          const line = [...lines.keys()].find((top) => Math.abs(top - key) <= 2) ?? key
          const was = lines.get(line)
          lines.set(line, { left: Math.min(was?.left ?? box.left, box.left), right: Math.max(was?.right ?? box.right, box.right) })
        }
      }
      return
    }
    for (let index = 0; index < current.childNodes.length; index++) visit(current.childNodes[index])
  }
  visit(root)
  const sorted = [...lines.entries()].sort(([a], [b]) => a - b)
  return {
    width: root.offsetWidth ?? drawn.width,
    lines: sorted.map(([, { left, right }]) => (right - left) * scale),
    step: sorted.length > 1 ? sorted[1][0] - sorted[0][0] : null,
  }
}
