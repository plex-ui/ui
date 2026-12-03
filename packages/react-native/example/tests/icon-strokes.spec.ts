import { expect, test, type Locator, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const originals = Object.fromEntries(["sun", "sparkle", "underline", "palette"].map((name) => [
  name, readFileSync(join(__dirname, `../../../../node_modules/lucide-static/icons/${name}.svg`), "utf8"),
]))
const icon = (page: Page, variant: string, name: "sun" | "sparkle") => page.getByTestId(`icon-strokes-${variant}-${name}`)

async function openSample(page: Page, platform: "ios" | "android", scheme: "light" | "dark") {
  await page.goto(`/#platform=${platform}&scheme=${scheme}&brand=plex&screen=icons&open=icon-strokes`)
  await expect(page.getByTestId("icon-strokes-sample")).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function originalGeometry(svg: Locator, original: string) {
  return svg.evaluate((actual, source) => {
    const expected = new DOMParser().parseFromString(source, "image/svg+xml").documentElement
    const shapes = (root: Element) => [...root.querySelectorAll("path,circle,line")].map((node) => ({
      tag: node.tagName.toLowerCase(),
      attributes: Object.fromEntries([...node.attributes]
        .filter(({ name }) => ["d", "cx", "cy", "r", "x1", "x2", "y1", "y2"].includes(name))
        .map(({ name, value }) => [name, name === "d" ? value.trim() : Number(value)])),
    }))
    return { actual: shapes(actual), expected: shapes(expected), viewBox: actual.getAttribute("viewBox") }
  }, original)
}

async function strokes(svg: Locator) {
  return svg.evaluate((element) => {
    const root = element as SVGSVGElement
    const scale = root.getBoundingClientRect().width / root.viewBox.baseVal.width
    return [...root.querySelectorAll("path,circle,line")].map((node) => {
      const style = getComputedStyle(node)
      const width = Number.parseFloat(style.strokeWidth)
      return {
        stroke: style.stroke,
        fill: style.fill,
        width,
        displayedWidth: width * (style.vectorEffect === "non-scaling-stroke" ? 1 : scale),
      }
    })
  })
}

for (const platform of ["ios", "android"] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`Lucide widths use original geometry, scale predictably, and keep color and accessibility (${platform}, ${scheme})`, async ({ page }) => {
      const warnings: string[] = []
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") warnings.push(message.text())
      })
      await openSample(page, platform, scheme)
      const textColor = await page.getByTestId("icon-strokes-text-reference").evaluate((node) => getComputedStyle(node).color)
      const accentColor = await page.getByTestId("icon-strokes-accent-reference").evaluate((node) => getComputedStyle(node).color)
      for (const name of ["sun", "sparkle"] as const) {
        const scaled = icon(page, "scaled", name)
        const geometry = await originalGeometry(scaled, originals[name])
        expect(geometry.viewBox).toBe("0 0 24 24")
        expect(geometry.actual).toEqual(geometry.expected)
        if (name === "sun") {
          expect(geometry.actual.filter((node) => node.tag === "circle")).toHaveLength(1)
          expect(geometry.actual.filter((node) => node.tag === "path")).toHaveLength(8)
        }
        const size = (await scaled.boundingBox())!.width
        expect(size).toBe(platform === "ios" ? 72 : 64)
        for (const stroke of await strokes(scaled)) {
          expect(stroke.stroke).toBe(textColor)
          expect(stroke.fill).toBe("none")
          expect(stroke.displayedWidth).toBeCloseTo(size / 24, 4)
        }
        const thinGeometry = await originalGeometry(icon(page, "thin", name), originals[name])
        expect(thinGeometry.actual).toEqual(thinGeometry.expected)
        expect(await strokes(icon(page, "thin", name))).toEqual(await strokes(scaled))
        for (const [variant, width] of [["regular", 2], ["weight-semibold", 2.5], ["width-wins", 1]] as const) {
          for (const stroke of await strokes(icon(page, variant, name))) expect(stroke.displayedWidth).toBeCloseTo(width * size / 24, 4)
        }
        for (const variant of ["absolute", "absolute-half", "thin-absolute"] as const) {
          const absolute = icon(page, variant, name)
          expect((await absolute.boundingBox())!.width).toBe(variant === "absolute-half" ? size / 2 : size)
          for (const stroke of await strokes(absolute)) expect(stroke.displayedWidth).toBeCloseTo(1, 4)
        }
        for (const stroke of await strokes(icon(page, "semibold", name))) expect(stroke.displayedWidth).toBeCloseTo(size / 24, 4)
        for (const stroke of await strokes(icon(page, "upstream", name))) expect(stroke.displayedWidth).toBeCloseTo(2, 4)
        for (const stroke of await strokes(icon(page, "named", name))) expect(stroke.stroke).toBe(accentColor)
        await expect(icon(page, "named", name)).toHaveRole("img")
        await expect(icon(page, "named", name)).toHaveAccessibleName(name === "sun" ? "Sun" : "Sparkle")
        await expect(scaled).toHaveAttribute("aria-hidden", "true")
        // react-native-svg may omit focusable=false from the DOM; verify the decorative icon's actual behavior.
        await scaled.evaluate((node) => (node as SVGElement).focus())
        await expect(scaled).not.toBeFocused()
      }
      const underline = await originalGeometry(page.getByTestId("icon-strokes-underline"), originals.underline)
      expect(underline.actual).toEqual(underline.expected)
      expect(underline.actual.find((node) => node.tag === "line")?.attributes).toEqual({ x1: 4, x2: 20, y1: 20, y2: 20 })
      // The web must expose ARIA, never leak React Native-only or icon-specific props into SVG attributes.
      const leaked = await page.getByTestId("icon-strokes-sample").locator("svg").evaluateAll((svgs) => svgs.flatMap((svg) =>
        [...svg.attributes].map(({ name }) => name).filter((name) => ["accessible", "accessibilitylabel", "accessibilityrole", "importantforaccessibility", "accessibilityelementshidden", "absolutestrokewidth"].includes(name.toLowerCase())),
      ))
      expect(leaked).toEqual([])
      expect(warnings.filter((message) => /strokeWidth|absoluteStrokeWidth|accessibility|NaN|Infinity/i.test(message))).toEqual([])
    })

    test(`default and invalid widths keep filled outlines; zero removes only strokes (${platform}, ${scheme})`, async ({ page }) => {
      await openSample(page, platform, scheme)
      for (const name of ["sun", "sparkle"] as const) {
        const original = icon(page, "default", name)
        const markup = await original.innerHTML()
        const baseline = await strokes(original)
        expect(baseline.length).toBeGreaterThan(0)
        expect(baseline.every((node) => node.fill !== "none" && (node.stroke === "none" || node.width === 0))).toBe(true)
        for (const invalid of ["negative", "nan", "infinite"]) expect(await icon(page, invalid, name).innerHTML()).toBe(markup)
        const zero = icon(page, "zero", name)
        const geometry = await originalGeometry(zero, originals[name])
        expect(geometry.actual).toEqual(geometry.expected)
        expect((await strokes(zero)).every((node) => node.fill === "none" && (node.stroke === "none" || node.width === 0))).toBe(true)
      }
      const palette = page.getByTestId("icon-strokes-palette-zero")
      const geometry = await originalGeometry(palette, originals.palette)
      expect(geometry.actual).toEqual(geometry.expected)
      const paint = await strokes(palette)
      expect(paint.every((node) => node.stroke === "none" || node.width === 0)).toBe(true)
      expect(paint.filter((node) => node.fill !== "none")).toHaveLength(4)
      await expect(page.getByTestId("icon-strokes-custom-default").locator("line")).toHaveAttribute("stroke-width", "1px")
      await expect(page.getByTestId("icon-strokes-custom-override").locator("line")).toHaveAttribute("stroke-width", "2")
    })
  }
}
