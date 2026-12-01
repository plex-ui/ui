/**
 * A refracting lens for the web's Liquid Glass, as Glisse draws it (github.com/0kzh/glisse; its bezel's bend and
 * displacement map adapted here under its MIT License, the notice at the end of this file): the glass's rim a
 * convex squircle bezel that bends what is under it by Snell's law at n = 1.5, so the edge shows what lies past it,
 * drawn into a displacement map (red across, green down) that an SVG filter's feDisplacementMap reads. Chromium alone
 * takes an SVG filter in `backdrop-filter`; elsewhere the glass keeps its frost.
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
  document?: { createElement: (name: "canvas") => Canvas; createElementNS: (namespace: string, name: string) => SvgNode; body?: { appendChild: (node: SvgNode) => unknown } }
  navigator?: { userAgent?: string }
  devicePixelRatio?: number
}
const dom = globalThis as unknown as Dom

/** Whether this browser bends a backdrop through an SVG filter (Chromium's engines, Glisse's test). */
export function refractsBackdrop() {
  return dom.document?.body != null && /Chrom(?:e|ium)\//.test(dom.navigator?.userAgent ?? "")
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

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

/** The displacement map of a rounded box: each point pushed out along its edge's normal by the bezel's bend there. */
function displacementMap(width: number, height: number, radius: number) {
  const short = Math.min(width, height)
  const bezel = clamp(short * GLASS_REFRACTION.bezel.share, GLASS_REFRACTION.bezel.min, GLASS_REFRACTION.bezel.max)
  const thickness = clamp(short * GLASS_REFRACTION.thickness.share, GLASS_REFRACTION.thickness.min, GLASS_REFRACTION.thickness.max)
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
      let shift = 0
      if (distance >= 0 && distance < bezel) {
        const sample = (distance / bezel) * (samples.length - 1)
        const lower = Math.floor(sample)
        const a = samples[lower]
        shift = a + (samples[Math.min(lower + 1, samples.length - 1)] - a) * (sample - lower)
      }
      const i = (y * canvas.width + x) * 4
      field.data[i] = Math.round(127.5 + ((nx * shift) / maximum) * 127.5)
      field.data[i + 1] = Math.round(127.5 + ((ny * shift) / maximum) * 127.5)
      field.data[i + 2] = 128
      field.data[i + 3] = 255
    }
  }
  context.putImageData(field, 0, 0)
  return { href: canvas.toDataURL(), scale: maximum * 2 }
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
 * filter made once for each size in a hidden SVG of the document's; none for a box with no size.
 */
export function refractionFilter(width: number, height: number, radius: number): string | null {
  const w = Math.round(width)
  const h = Math.round(height)
  if (w <= 0 || h <= 0) return null
  const r = Math.round(clamp(radius, 0, Math.min(w, h) / 2) * 2) / 2
  const key = `${w}x${h}r${r}`
  const known = lenses.get(key)
  if (known !== undefined) return known
  const document = dom.document
  const body = document?.body
  const map = document && body ? displacementMap(w, h, r) : null
  if (!document || !body || !map) {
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
  filter.append(
    element(document, "feImage", { href: map.href, ...box, preserveAspectRatio: "none", result: "field" }),
    element(document, "feDisplacementMap", { in: "SourceGraphic", in2: "field", scale: +map.scale.toFixed(2), xChannelSelector: "R", yChannelSelector: "G" }),
  )
  host.appendChild(filter)
  const url = `url(#${id})`
  lenses.set(key, url)
  return url
}

/** The theme's token that turns the lens off (`none`). */
export const REFRACTION_TOKEN = "--mobile-glass-web-refraction"

/** How long, in ms, a glass's size holds still before its lens is drawn for it. */
export const REFRACTION_SETTLE = 120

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
