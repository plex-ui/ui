/** The box an icon's drawing covers, in its viewBox's units */
export type GlyphBounds = { left: number; top: number; right: number; bottom: number }

/** [tag, props, children], as createIcon takes them */
type Node = [string, Record<string, string | number>, Node[]?]

type Box = { left: number; top: number; right: number; bottom: number }

const empty = (): Box => ({ left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity })

function add(box: Box, x: number, y: number, pad = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return
  box.left = Math.min(box.left, x - pad)
  box.top = Math.min(box.top, y - pad)
  box.right = Math.max(box.right, x + pad)
  box.bottom = Math.max(box.bottom, y + pad)
}

const num = (value: string | number | undefined, fallback = 0) => {
  const read = typeof value === "number" ? value : Number.parseFloat(value ?? "")
  return Number.isFinite(read) ? read : fallback
}

const STEPS = 12

/** Every point of an SVG path that bounds it: its ends, and its curves and arcs sampled finely enough for a badge's place */
function pathPoints(d: string, box: Box, pad: number) {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  let at = 0
  let command = ""
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  // The last curve's second control point, mirrored by S and T
  let controlX = 0
  let controlY = 0
  let previous = ""
  const next = () => Number(tokens[at++])
  const more = () => at < tokens.length && !/^[a-zA-Z]$/.test(tokens[at])
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    for (let step = 1; step <= STEPS; step++) {
      const t = step / STEPS
      const u = 1 - t
      add(box, u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3, pad)
    }
  }
  const quadratic = (x1: number, y1: number, x2: number, y2: number) => {
    for (let step = 1; step <= STEPS; step++) {
      const t = step / STEPS
      const u = 1 - t
      add(box, u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2, pad)
    }
  }
  const arc = (rx: number, ry: number, rotation: number, large: number, sweep: number, x2: number, y2: number) => {
    // SVG's endpoint-to-centre conversion (SVG 1.1, F.6.5)
    rx = Math.abs(rx)
    ry = Math.abs(ry)
    if (rx === 0 || ry === 0) return add(box, x2, y2, pad)
    const phi = (rotation * Math.PI) / 180
    const cos = Math.cos(phi)
    const sin = Math.sin(phi)
    const dx = (x - x2) / 2
    const dy = (y - y2) / 2
    const x1p = cos * dx + sin * dy
    const y1p = -sin * dx + cos * dy
    const scale = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
    if (scale > 1) {
      rx *= Math.sqrt(scale)
      ry *= Math.sqrt(scale)
    }
    const top = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    const bottom = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    const factor = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, top / bottom))
    const cxp = (factor * rx * y1p) / ry
    const cyp = (-factor * ry * x1p) / rx
    const cx = cos * cxp - sin * cyp + (x + x2) / 2
    const cy = sin * cxp + cos * cyp + (y + y2) / 2
    const angle = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    const start = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if (!sweep && delta > 0) delta -= 2 * Math.PI
    if (sweep && delta < 0) delta += 2 * Math.PI
    for (let step = 1; step <= STEPS; step++) {
      const theta = start + (delta * step) / STEPS
      add(box, cx + rx * Math.cos(theta) * cos - ry * Math.sin(theta) * sin, cy + rx * Math.cos(theta) * sin + ry * Math.sin(theta) * cos, pad)
    }
  }
  while (at < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[at])) command = tokens[at++]
    else if (command === "") return
    const relative = command === command.toLowerCase()
    const ox = relative ? x : 0
    const oy = relative ? y : 0
    const upper = command.toUpperCase()
    if (upper === "Z") {
      x = startX
      y = startY
      previous = "Z"
      continue
    }
    if (!more()) return
    switch (upper) {
      case "M":
        x = ox + next()
        y = oy + next()
        startX = x
        startY = y
        add(box, x, y, pad)
        // Pairs after a moveto are linetos
        command = relative ? "l" : "L"
        break
      case "L":
        x = ox + next()
        y = oy + next()
        add(box, x, y, pad)
        break
      case "H":
        x = ox + next()
        add(box, x, y, pad)
        break
      case "V":
        y = oy + next()
        add(box, x, y, pad)
        break
      case "C": {
        const x1 = ox + next(), y1 = oy + next(), x2 = ox + next(), y2 = oy + next(), x3 = ox + next(), y3 = oy + next()
        cubic(x1, y1, x2, y2, x3, y3)
        controlX = x2
        controlY = y2
        x = x3
        y = y3
        break
      }
      case "S": {
        const x1 = previous === "C" || previous === "S" ? 2 * x - controlX : x
        const y1 = previous === "C" || previous === "S" ? 2 * y - controlY : y
        const x2 = ox + next(), y2 = oy + next(), x3 = ox + next(), y3 = oy + next()
        cubic(x1, y1, x2, y2, x3, y3)
        controlX = x2
        controlY = y2
        x = x3
        y = y3
        break
      }
      case "Q": {
        const x1 = ox + next(), y1 = oy + next(), x2 = ox + next(), y2 = oy + next()
        quadratic(x1, y1, x2, y2)
        controlX = x1
        controlY = y1
        x = x2
        y = y2
        break
      }
      case "T": {
        const x1 = previous === "Q" || previous === "T" ? 2 * x - controlX : x
        const y1 = previous === "Q" || previous === "T" ? 2 * y - controlY : y
        const x2 = ox + next(), y2 = oy + next()
        quadratic(x1, y1, x2, y2)
        controlX = x1
        controlY = y1
        x = x2
        y = y2
        break
      }
      case "A": {
        const rx = next(), ry = next(), rotation = next(), large = next(), sweep = next(), x2 = ox + next(), y2 = oy + next()
        arc(rx, ry, rotation, large, sweep, x2, y2)
        x = x2
        y = y2
        break
      }
      default:
        return
    }
    previous = upper
  }
}

function points(list: string | number | undefined): number[] {
  return String(list ?? "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)
}

function walk(nodes: Node[], box: Box, inherited: number) {
  for (const [tag, props, children] of nodes) {
    // A stroke reaches half its width past the outline (a fill of "none" leaves only the stroke)
    const stroked = props.stroke != null && props.stroke !== "none"
    const width = stroked ? num(props.strokeWidth, inherited || 1) : 0
    const pad = width / 2
    switch (tag) {
      case "path":
        pathPoints(String(props.d ?? ""), box, pad)
        break
      case "rect": {
        const x = num(props.x), y = num(props.y)
        add(box, x, y, pad)
        add(box, x + num(props.width), y + num(props.height), pad)
        break
      }
      case "circle": {
        const r = num(props.r)
        add(box, num(props.cx) - r, num(props.cy) - r, pad)
        add(box, num(props.cx) + r, num(props.cy) + r, pad)
        break
      }
      case "ellipse": {
        const rx = num(props.rx), ry = num(props.ry)
        add(box, num(props.cx) - rx, num(props.cy) - ry, pad)
        add(box, num(props.cx) + rx, num(props.cy) + ry, pad)
        break
      }
      case "line":
        add(box, num(props.x1), num(props.y1), pad)
        add(box, num(props.x2), num(props.y2), pad)
        break
      case "polyline":
      case "polygon": {
        const list = points(props.points)
        for (let i = 0; i + 1 < list.length; i += 2) add(box, list[i], list[i + 1], pad)
        break
      }
    }
    if (children) walk(children, box, stroked ? width : inherited)
  }
}

/** The box an icon's shapes cover, in its viewBox's units; null for an icon that draws nothing it can read */
export function glyphBounds(nodes: Node[]): GlyphBounds | null {
  const box = empty()
  walk(nodes, box, 0)
  return Number.isFinite(box.left) && box.right > box.left && box.bottom > box.top ? box : null
}
