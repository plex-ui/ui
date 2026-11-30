import { expect, test, type Page } from "@playwright/test"

/**
 * iOS 27.2's clear glass (`.glassEffect(.clear)`), an empty capsule 240 x 60 read at 3x on the simulator over flat
 * grounds (ref-app cc-<ground>, 30.11): down its middle the rim's three pixels and the glow under them, at the top and
 * the bottom alike, the glass's middle, and outside its left side the two pixels of its dark line. A browser draws the
 * same within 6 levels (Chromium here; the simulator's Safari as close).
 */
const NATIVE = {
  black: { edge: [131, 102, 79, 51, 47, 45, 43], middle: [32, 32, 32], side: [0, 0] },
  g128: { edge: [255, 255, 226, 184, 178, 174, 171], middle: [154, 154, 154], side: [90, 52] },
  white: { edge: [255, 255, 255, 255, 255, 255, 255], middle: [255, 255, 255], side: [217, 179] },
  blue: { edge: [[103, 255, 255], [79, 255, 255], [60, 223, 255], [37, 180, 255], [34, 174, 255]], middle: [21, 150, 255], side: [[0, 85, 217], [0, 48, 179]] },
  orange: { edge: [[255, 255, 89], [255, 255, 67], [255, 237, 50], [255, 199, 29], [255, 194, 26]], middle: [255, 172, 15], side: [[217, 107, 0], [179, 67, 0]] },
} as const

type Level = number | readonly number[]
const rgb = (level: Level) => (typeof level === "number" ? [level, level, level] : [...level])

/** The page's pixels at device pixels, read from one screenshot. */
async function pixels(page: Page, points: [number, number][]) {
  const png = (await page.screenshot()).toString("base64")
  return page.evaluate(
    async ({ png, points }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext("2d")!
      context.drawImage(image, 0, 0)
      return points.map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3)))
    },
    { png, points },
  )
}

test.describe("the clear glass is lit as iOS 27.2's (web)", () => {
  test.use({ deviceScaleFactor: 3 })
  for (const [ground, native] of Object.entries(NATIVE)) {
    test(`its rim, its glow and its side lines over ${ground}`, async ({ page }) => {
      await page.goto(`/#platform=ios&scheme=light&brand=plex&screen=clear&ground=${ground}`)
      const capsule = page.getByTestId("clear-empty")
      await expect(capsule).toBeVisible()
      const box = (await capsule.boundingBox())!
      const [left, top, bottom] = [Math.round(box.x * 3), Math.round(box.y * 3), Math.round((box.y + box.height) * 3)]
      const middle = Math.round((box.x + box.width / 2) * 3)
      const mid = Math.round((box.y + box.height / 2) * 3)
      const points: [number, number][] = [
        ...native.edge.map((_, index) => [middle, top + index] as [number, number]),
        ...native.edge.map((_, index) => [middle, bottom - 1 - index] as [number, number]),
        [middle, mid],
        [left - 2, mid],
        [left - 1, mid],
      ]
      const want = [...native.edge, ...native.edge, native.middle, ...native.side].map(rgb)
      // Once the glass has its size, and so its light
      await expect
        .poll(async () => {
          const seen = await pixels(page, points)
          return seen.every((color, index) => color.every((channel, at) => Math.abs(channel - want[index][at]) <= 6)) || JSON.stringify(seen)
        })
        .toBe(true)
    })
  }
})
