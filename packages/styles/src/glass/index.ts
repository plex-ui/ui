/**
 * A refracting lens for the web's Liquid Glass, as Glisse draws it (github.com/0kzh/glisse; its bezel's bend and
 * displacement map adapted here under its MIT License, the notice at the end of this file): the glass's rim a
 * convex squircle bezel that bends what is under it by Snell's law at n = 1.5, so the edge shows what lies past it,
 * drawn into a displacement map (red across, green down) that an SVG filter's feDisplacementMap reads. Chromium alone
 * takes an SVG filter in `backdrop-filter`; elsewhere the glass keeps its frost. The web kit's (React and Vue) copy of
 * @plexui/react-native's lens (src/internal/refraction.ts): the two draw the same rim. `watchGlassRefraction` keeps a
 * glass element's lens in a custom property its CSS adds to its backdrop filter.
 */

/** The lens's measures: the bezel's depth and the glass's thickness, from the glass's shorter side, within bounds. */
export const GLASS_REFRACTION = {
  bezel: { share: 0.26, min: 6, max: 16 },
  thickness: { share: 0.4, min: 10, max: 24 },
  index: 1.5,
} as const

// The few DOM parts the lens draws with, typed here: the package compiles without the DOM's types
type SvgNode = { setAttribute: (name: string, value: string) => void; append: (...nodes: SvgNode[]) => void; appendChild: (node: SvgNode) => unknown; isConnected?: boolean; style: Record<string, string> }
type Canvas = {
  width: number
  height: number
  getContext: (kind: "2d") => { createImageData: (width: number, height: number) => { data: Uint8ClampedArray }; putImageData: (image: { data: Uint8ClampedArray }, x: number, y: number) => void } | null
  toDataURL: () => string
}
type Dom = {
  document?: {
    createElement: (name: "canvas") => Canvas
    createElementNS: (namespace: string, name: string) => SvgNode
    body?: { appendChild: (node: SvgNode) => unknown }
    documentElement?: LensNode
  }
  navigator?: { userAgent?: string }
  devicePixelRatio?: number
  getComputedStyle?: (element: GlassElement) => { getPropertyValue: (name: string) => string; borderTopLeftRadius: string }
  ResizeObserver?: new (callback: (entries: Array<{ target: GlassElement }>) => void) => {
    observe: (element: GlassElement) => void
    unobserve?: (element: GlassElement) => void
    disconnect: () => void
  }
  addEventListener?: (type: "resize", listener: () => void) => void
  setTimeout: (callback: () => void, ms: number) => unknown
  clearTimeout: (timer: unknown) => void
  MutationObserver?: new (callback: (records: LensRecord[]) => void) => {
    observe: (node: LensNode, options: { childList: boolean; subtree: boolean; attributes: boolean; attributeFilter: string[] }) => void
  }
}

/** The few parts of a glass element the watcher reads and writes. */
export type GlassElement = {
  offsetWidth: number
  offsetHeight: number
  style: { setProperty: (name: string, value: string) => void; removeProperty: (name: string) => unknown }
}
// A node of the document as the kit's lenses find their glass in it
type LensNode = GlassElement & {
  nodeType: number
  isConnected: boolean
  matches: (selector: string) => boolean
  querySelectorAll: (selector: string) => ArrayLike<LensNode>
}
type LensRecord = { type: string; target: LensNode; addedNodes: ArrayLike<LensNode>; removedNodes: ArrayLike<LensNode> }
const dom = globalThis as unknown as Dom

/** Whether this browser bends a backdrop through an SVG filter (Chromium's engines, Glisse's test). */
export function refractsBackdrop() {
  return dom.document?.body != null && /Chrom(?:e|ium)\//.test(dom.navigator?.userAgent ?? "")
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** How far in from the glass's edge (points) its bend eases in from none. */
const EDGE = 1.5

/** How far the bezel bends a ray, sampled from its outer edge (0) to where it meets the flat (1), and the most. */
function bendCurve(bezel: number, thickness: number) {
  const samples = new Float32Array(128)
  let maximum = 0
  for (let i = 0; i < samples.length; i++) {
    const t = Math.max(0.001, i / (samples.length - 1))
    const surface = (1 - (1 - t) ** 4) ** 0.25
    const incident = Math.atan((1 - t) ** 3 / surface ** 3)
    const refracted = Math.asin(Math.sin(incident) / GLASS_REFRACTION.index)
    samples[i] = Math.tan(incident - refracted) * (thickness + surface * bezel)
    maximum = Math.max(maximum, samples[i])
  }
  return { samples, maximum }
}

/**
 * A lens of its own: how much larger it shows what is under it, its bezel's depth and thickness (points), and how far
 * its rim splits the colors (blue bent that share less than red, green half as much less: the rainbow at iOS 27.2's
 * lens's edge).
 */
export type LensShape = { magnify?: number; bezel?: number; thickness?: number; dispersion?: number }

/**
 * The displacement map of a rounded box: each point pushed out along its edge's normal by the bezel's bend there, and
 * with `magnify` over 1 drawn in toward the middle, so what lies under the glass shows that much larger (a lifted
 * selection's lens: iOS 27.2 shows the tab under it about 15% larger).
 */
function displacementMap(width: number, height: number, radius: number, { magnify = 1, bezel: bezelSet, thickness: thicknessSet, rim = 1 }: LensShape & { rim?: number } = {}) {
  const short = Math.min(width, height)
  const bezel = bezelSet ?? clamp(short * GLASS_REFRACTION.bezel.share, GLASS_REFRACTION.bezel.min, GLASS_REFRACTION.bezel.max)
  const thickness = thicknessSet ?? clamp(short * GLASS_REFRACTION.thickness.share, GLASS_REFRACTION.thickness.min, GLASS_REFRACTION.thickness.max)
  const { samples, maximum } = bendCurve(bezel, thickness)
  const document = dom.document
  if (!document) return null
  const density = Math.min(dom.devicePixelRatio || 1, 2)
  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil(width * density)
  canvas.height = Math.ceil(height * density)
  const context = canvas.getContext("2d")
  if (!context || maximum <= 0) return null
  const field = context.createImageData(canvas.width, canvas.height)
  const pull = magnify > 1 ? 1 - 1 / magnify : 0
  const shifts = new Float32Array(canvas.width * canvas.height * 2)
  let reach = 0
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const px = ((x + 0.5) * width) / canvas.width - width / 2
      const py = ((y + 0.5) * height) / canvas.height - height / 2
      const qx = Math.abs(px) - (width / 2 - radius)
      const qy = Math.abs(py) - (height / 2 - radius)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const length = Math.hypot(ox, oy)
      const distance = radius - (length + Math.min(Math.max(qx, qy), 0))
      const nx = length > 0 ? (ox / length) * Math.sign(px) : qx > qy ? Math.sign(px) : 0
      const ny = length > 0 ? (oy / length) * Math.sign(py) : qx > qy ? 0 : Math.sign(py)
      // The outermost point eases in, so the edge's last pixels read what is beside them and not far past the glass
      const edge = distance >= 0 ? Math.min(1, distance / EDGE) : 0
      let shift = 0
      if (rim > 0 && distance >= 0 && distance < bezel) {
        const sample = (distance / bezel) * (samples.length - 1)
        const lower = Math.floor(sample)
        const a = samples[lower]
        shift = (a + (samples[Math.min(lower + 1, samples.length - 1)] - a) * (sample - lower)) * rim * edge
      }
      // Within the glass, a magnifying lens reads each point from nearer its middle
      const inside = pull * edge
      // Each point reads from within the glass's own box, past which a browser's backdrop ends in nothing
      const dx = clamp(px + nx * shift - px * inside, -width / 2 + 0.5, width / 2 - 0.5) - px
      const dy = clamp(py + ny * shift - py * inside, -height / 2 + 0.5, height / 2 - 0.5) - py
      const j = (y * canvas.width + x) * 2
      shifts[j] = dx
      shifts[j + 1] = dy
      reach = Math.max(reach, Math.abs(dx), Math.abs(dy))
    }
  }
  if (reach <= 0) return null
  for (let k = 0; k < canvas.width * canvas.height; k++) {
    const i = k * 4
    field.data[i] = Math.round(127.5 + (shifts[k * 2] / reach) * 127.5)
    field.data[i + 1] = Math.round(127.5 + (shifts[k * 2 + 1] / reach) * 127.5)
    field.data[i + 2] = 128
    field.data[i + 3] = 255
  }
  context.putImageData(field, 0, 0)
  return { href: canvas.toDataURL(), scale: reach * 2 }
}

const SVG = "http://www.w3.org/2000/svg"
const lenses = new Map<string, string | null>()
let host: SvgNode | null = null

const element = (document: NonNullable<Dom["document"]>, name: string, attributes: Record<string, string | number>) => {
  const node = document.createElementNS(SVG, name)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value))
  return node
}

/**
 * The `url(#…)` of a lens for a glass of this size and corner radius (a capsule's 999 is its height's half), its
 * filter made once for each size in a hidden SVG of the document's; none for a box with no size. `shape.magnify` over
 * 1 shows what is under the glass that much larger; its bezel and thickness, when given, replace the glass's own.
 */
export function refractionFilter(width: number, height: number, radius: number, shape: LensShape = {}): string | null {
  const w = Math.round(width)
  const h = Math.round(height)
  if (w <= 0 || h <= 0) return null
  const r = Math.round(clamp(radius, 0, Math.min(w, h) / 2) * 2) / 2
  const zoom = Math.round(Math.max(1, shape.magnify ?? 1) * 100) / 100
  const split = Math.round(Math.max(0, shape.dispersion ?? 0) * 100) / 100
  const own = zoom > 1 || split > 0 || shape.bezel != null || shape.thickness != null
  const key = own ? `${w}x${h}r${r}m${Math.round(zoom * 100)}d${Math.round(split * 100)}b${shape.bezel ?? ""}t${shape.thickness ?? ""}` : `${w}x${h}r${r}`
  const known = lenses.get(key)
  if (known !== undefined) return known
  const document = dom.document
  const body = document?.body
  // A rim that splits the colors bends each channel through a map of its own, its rim weaker by the split and its
  // magnification the same, so what is inside stays sharp; each straight from the backdrop, which a browser extends
  // past the glass's edge, where a result of the filter's own would end in nothing and speckle the rim
  const dispersed = split > 0
  const shares = [1, 1 - split / 2, 1 - split]
  const maps = document && body && dispersed ? shares.map((share) => displacementMap(w, h, r, { ...shape, magnify: zoom, rim: share })) : []
  const map = dispersed ? maps[0] : document && body ? displacementMap(w, h, r, { ...shape, magnify: zoom }) : null
  if (!document || !body || !map || maps.some((each) => each == null)) {
    lenses.set(key, null)
    return null
  }
  if (!host || !host.isConnected) {
    const made = element(document, "svg", { "aria-hidden": "true", width: 0, height: 0 })
    made.style.position = "absolute"
    made.style.pointerEvents = "none"
    body.appendChild(made)
    host = made
  }
  const id = `plex-glass-lens-${key}`
  const box = { x: 0, y: 0, width: w, height: h }
  const filter = element(document, "filter", { id, ...box, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })
  if (!dispersed) {
    filter.append(
      element(document, "feImage", { href: map.href, ...box, preserveAspectRatio: "none", result: "field" }),
      element(document, "feDisplacementMap", { in: "SourceGraphic", in2: "field", scale: +map.scale.toFixed(2), xChannelSelector: "R", yChannelSelector: "G" }),
    )
  } else {
    const keeps = ["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]
    const names = ["red", "green", "blue"]
    maps.forEach((each, index) => {
      const name = names[index]
      filter.append(
        element(document, "feImage", { href: each!.href, ...box, preserveAspectRatio: "none", result: `${name}-field` }),
        element(document, "feDisplacementMap", { in: "SourceGraphic", in2: `${name}-field`, scale: +each!.scale.toFixed(2), xChannelSelector: "R", yChannelSelector: "G", result: `${name}-bent` }),
        element(document, "feColorMatrix", { in: `${name}-bent`, type: "matrix", values: keeps[index], result: name }),
      )
    })
    filter.append(
      element(document, "feComposite", { in: "red", in2: "green", operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: "red-green" }),
      element(document, "feComposite", { in: "red-green", in2: "blue", operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0 }),
    )
  }
  host.appendChild(filter)
  const url = `url(#${id})`
  lenses.set(key, url)
  return url
}

/** The theme's token that turns the lens off (`none`), which the CSS of a glass with a lens reads. */
export const REFRACTION_TOKEN = "--mobile-glass-web-refraction"

/** How long, in ms, a glass's size holds still before its lens is drawn for it. */
export const REFRACTION_SETTLE = 120

/** Set to 1 by the CSS of a glass the kit's lenses are drawn for (a property of its own, not inherited). */
export const LENS_MARK = "--glass-lens"

/** Where a marked glass's lens goes: its CSS puts `var(--glass-refraction-gate, var(--glass-refraction,))` after its filter. */
export const LENS_PROPERTY = "--glass-refraction"

/**
 * The elements that may be glass in a bar: the kit's buttons, links and tabs, a segmented control, a toolbar's or a
 * button group's capsule, a field or a select in one, a tab bar's circles and accessory. Of these only the ones their
 * CSS marks (LENS_MARK) take a lens, so a button on a desktop page or in a capsule of glass takes none.
 */
export const LENS_CANDIDATES = [
  ':is(button, a, [role="link"])[data-variant]',
  "[data-variant][data-orientation]",
  '[role="group"]',
  "[data-toolbar-search-button]",
  ":is(button, a)[data-value]",
  '[data-slot="button-group"]',
  '[data-slot="select-control"]',
  '[data-slot="input"]',
  '[data-slot="input-group"]',
  "[data-glass-lens]",
].join(", ")

// What, on an element or on a bar around it, can make it glass or plain without a change of its size
const LENS_ATTRIBUTES = [
  "class",
  "data-variant",
  "data-color",
  "data-disabled",
  "data-mobile-material",
  "data-mobile-size",
  "data-uniform",
  "data-size",
  "data-orientation",
  "data-placement",
  // A uniform button turns round with it at the same size
  "data-pill",
]

// Draws or takes away the lens of an element: of its size and corner radius, and, `marked`, only while its CSS marks it
// as glass
function drawLens(element: GlassElement, property: string, marked: boolean) {
  const style = dom.getComputedStyle!(element)
  const glass = !marked || style.getPropertyValue(LENS_MARK).trim() === "1"
  const url = glass ? refractionFilter(element.offsetWidth, element.offsetHeight, parseFloat(style.borderTopLeftRadius) || 0) : null
  if (url) element.style.setProperty(property, url)
  else element.style.removeProperty(property)
}

// The lens of one element: drawn once its size has held still, taken away while it changes
function lensWatcher(element: GlassElement, property: string) {
  let timer: unknown
  const observer = new dom.ResizeObserver!(() => {
    element.style.removeProperty(property)
    dom.clearTimeout(timer)
    timer = dom.setTimeout(() => drawLens(element, property, false), REFRACTION_SETTLE)
  })
  observer.observe(element)
  return () => {
    observer.disconnect()
    dom.clearTimeout(timer)
    element.style.removeProperty(property)
  }
}

/**
 * Keeps the lens of a glass element of one corner radius (a capsule's, a circle's): once its size has held still for
 * REFRACTION_SETTLE ms, sets `property` on it to the `url(#…)` of a lens of that size and radius, which its CSS puts
 * after its backdrop filter (`backdrop-filter: var(--mobile-glass-backdrop-filter) var(--tab-bar-refraction,)`); none
 * while the size changes, and none in Safari and Firefox. The CSS leaves the lens out on the Android look and where
 * the theme sets --mobile-glass-web-refraction to none (TabBar.module.css), so a theme or a look that changes on a
 * mounted element turns it off or on at once. Returns the function that stops it and takes the lens away.
 */
export function watchGlassRefraction(element: GlassElement, property: string): () => void {
  if (!refractsBackdrop() || dom.ResizeObserver == null || dom.getComputedStyle == null) return () => {}
  return lensWatcher(element, property)
}

let lensesStarted = false

/**
 * Draws the lens of every glass of the kit's bars in the document, as iOS 27.2's glass bends what is under its rim at
 * every size (ref-app glass-lens): buttons, groups, segmented controls, fields, a tab bar's circles. It finds them
 * (LENS_CANDIDATES) as they come and go, gives each one its CSS marks (LENS_MARK) the lens of its size in
 * LENS_PROPERTY, and keeps it while the document lives. Once per document; each glass component of the kit calls it
 * when it mounts. Chromium only, as the lens: elsewhere it does nothing.
 */
export function startGlassLenses(): void {
  const root = dom.document?.documentElement
  const Mutations = dom.MutationObserver
  if (lensesStarted || root == null || Mutations == null || dom.ResizeObserver == null || dom.getComputedStyle == null || !refractsBackdrop()) return
  lensesStarted = true
  // Each glass's timer: its lens is drawn once its size and marks have held still for REFRACTION_SETTLE ms
  const hosts = new Map<LensNode, unknown>()
  const later = (host: LensNode) => {
    dom.clearTimeout(hosts.get(host))
    hosts.set(
      host,
      dom.setTimeout(() => {
        if (host.isConnected) drawLens(host, LENS_PROPERTY, true)
      }, REFRACTION_SETTLE),
    )
  }
  // One observer for all of them: a glass's lens goes while its size changes
  const sizes = new dom.ResizeObserver((entries) => {
    for (const { target } of entries) {
      const host = target as LensNode
      if (!hosts.has(host)) continue
      host.style.removeProperty(LENS_PROPERTY)
      later(host)
    }
  })
  const add = (node: LensNode) => {
    if (hosts.has(node)) return later(node)
    hosts.set(node, undefined)
    sizes.observe(node)
  }
  const take = (node: LensNode) => {
    if (node.nodeType !== 1) return
    if (node.matches(LENS_CANDIDATES)) add(node)
    Array.from(node.querySelectorAll(LENS_CANDIDATES)).forEach(add)
  }
  take(root)
  new Mutations((records) => {
    let removed = false
    const changed = new Set<LensNode>()
    for (const record of records) {
      // A change of an element's attributes may make it, or the glass in it (a bar's buttons), glass or plain
      if (record.type === "attributes") changed.add(record.target)
      else {
        Array.from(record.addedNodes).forEach(take)
        if (record.removedNodes.length > 0) removed = true
      }
    }
    changed.forEach(take)
    if (!removed) return
    hosts.forEach((timer, host) => {
      if (host.isConnected) return
      dom.clearTimeout(timer)
      sizes.unobserve?.(host)
      hosts.delete(host)
    })
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: LENS_ATTRIBUTES })
  // The page's width can make a glass of the phone's bars plain (a desktop's) or back with no change of its size
  dom.addEventListener?.("resize", () => hosts.forEach((_, host) => later(host)))
}

/*
 * The bezel's bend and the displacement map above are adapted from Glisse.
 *
 * MIT License
 *
 * Copyright (c) 2026 Kelvin Zhang
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
