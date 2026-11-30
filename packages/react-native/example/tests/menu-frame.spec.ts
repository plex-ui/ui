import { expect, test, type Page } from "@playwright/test"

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

/**
 * A page framed in a rounded box, as a demo shows an app in a phone's outline: Chrome there drew a menu's blur, which
 * reaches 36 past the glass, over the whole box its parent's rounded overflow cut, a square under the 34 corners. Each
 * layer that filters the backdrop keeps the glass's corners itself (Glass's cornerMask).
 */
for (const scheme of ["dark", "light"] as const) {
  test(`a menu's glass keeps its corners in a framed iframe (${scheme}, web)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 440, height: 900 })
    await page.setContent(
      `<body style="margin:0;background:#888"><div style="margin:10px;width:402px;height:874px;border-radius:55px;overflow:hidden">` +
        `<iframe src="${baseURL}/#platform=ios&scheme=${scheme}&screen=motion&variant=center" style="width:402px;height:874px;border:0;border-radius:55px"></iframe></div></body>`,
    )
    const frame = page.frameLocator("iframe")
    await frame.getByTestId("motion-open").click()
    await page.waitForTimeout(1200)
    const box = (await frame.locator('[role="menu"]').first().boundingBox())!
    const scale = 2
    // Just inside each corner of the menu's box, outside its rounded glass: the stage's checkerboard, black or white,
    // not the blur's gray
    const inset = 3
    const corners: [number, number][] = [
      [box.x + inset, box.y + inset],
      [box.x + box.width - inset, box.y + inset],
      [box.x + inset, box.y + box.height - inset],
      [box.x + box.width - inset, box.y + box.height - inset],
    ]
    const read = await pixels(
      page,
      corners.map(([x, y]) => [Math.round(x * scale), Math.round(y * scale)]),
    )
    for (const pixel of read) for (const level of pixel) expect(level < 40 || level > 215, `corner pixel ${pixel.join(",")}`).toBe(true)
    // The glass itself is still the blur's gray
    const [middle] = await pixels(page, [[Math.round((box.x + box.width / 2) * scale), Math.round((box.y + 12) * scale)]])
    for (const level of middle) expect(level).toBeGreaterThan(60)
  })
}

/**
 * Chrome draws no backdrop filter under an ancestor's overflow cut by elliptical corners: a menu's drop, growing into
 * its panel with corners of a share of its size ("31% / 30%"), showed no blur until it settled on its round 34. Each
 * layer that filters the backdrop keeps the glass's shape itself, under no clip, at every frame of the opening.
 */
test("a menu's growing glass blurs under no clip of elliptical corners (web)", async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 })
  await page.goto("/#platform=ios&scheme=dark&screen=motion&variant=center")
  await page.getByTestId("motion-open").waitFor()
  await page.evaluate(() => {
    const found: string[] = []
    let frames = 0
    ;(window as unknown as { clipped: string[]; blurFrames: () => number }).clipped = found
    ;(window as unknown as { blurFrames: () => number }).blurFrames = () => frames
    const start = performance.now()
    const tick = () => {
      for (const layer of document.querySelectorAll("div")) {
        if (getComputedStyle(layer).backdropFilter === "none" || layer.getBoundingClientRect().width > 380) continue
        frames++
        for (let element = layer.parentElement; element && element !== document.body; element = element.parentElement) {
          const style = getComputedStyle(element)
          if (style.overflow === "visible" || style.overflow === "") continue
          const radius = style.borderTopLeftRadius.split(" ")
          if (radius.length === 2 && radius[0] !== radius[1]) found.push(`${style.overflow} ${style.borderTopLeftRadius}`)
        }
      }
      if (performance.now() - start < 800) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.getByTestId("motion-open").click()
  await page.waitForTimeout(1000)
  expect(await page.evaluate(() => (window as unknown as { blurFrames: () => number }).blurFrames())).toBeGreaterThan(10)
  expect(await page.evaluate(() => (window as unknown as { clipped: string[] }).clipped)).toEqual([])
})
