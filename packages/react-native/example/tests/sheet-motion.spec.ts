import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

const PHONE = { width: 402, height: 874 }
const SHEET = '[data-testid="sheet"] [role="dialog"]'

type Frame = { t: number; top: number | null; dim: number | null }

/** The sheet's top and the dim's opacity in every frame for `ms`, from the next frame on (the sheet `id`). */
async function record(page: Page, ms: number, id = "sheet") {
  await page.evaluate(
    ({ ms, id }) => {
      const sheet = `[data-testid="${id}"] [role="dialog"]`
      const frames: Frame[] = []
      ;(window as unknown as { sheetFrames: Frame[] }).sheetFrames = frames
      let start = 0
      const tick = (time: number) => {
        if (!start) start = time
        const element = document.querySelector(sheet)
        const scrim = document.querySelector(`[data-testid="${id}"]`)?.firstElementChild
        frames.push({ t: time - start, top: element ? element.getBoundingClientRect().top : null, dim: scrim ? Number(getComputedStyle(scrim).opacity) : null })
        if (time - start < ms) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    },
    { ms, id },
  )
}

const frames = (page: Page) => page.evaluate(() => (window as unknown as { sheetFrames: Frame[] }).sheetFrames)

/** Where a critically damped spring of ω 18.2 (UIKit's sheet) stands `t` ms after leaving from rest. */
const spring = (t: number) => (t <= 0 ? 0 : 1 - (1 + 18.2 * (t / 1000)) * Math.exp(-18.2 * (t / 1000)))

async function open(page: Page) {
  await page.getByTestId("open-sheet").click()
  await page.waitForTimeout(700)
  return page.evaluate((sheet) => {
    const box = document.querySelector(sheet)!.getBoundingClientRect()
    return { top: box.top, height: box.height }
  }, SHEET)
}

/** Drags the sheet by its bar `by` points down in steps and holds the finger still. */
async function dragHeld(page: Page, top: number, by: number) {
  await page.mouse.move(150, top + 22)
  await page.mouse.down()
  for (let step = 1; step <= 16; step++) {
    await page.mouse.move(150, top + 22 + (by * step) / 16)
    await page.waitForTimeout(25)
  }
  await page.waitForTimeout(400)
}

/**
 * iOS 27.2's sheet, read frame by frame from 60fps recordings of the simulator under a frame clock (the reference app's
 * `sm-<kind>` screens): presented, dismissed, let go after a drag, one critically damped spring of ω 18.2 from the
 * screen's edge; the dim (20%) follows the sheet's place, under a drag too; a held finger lets it go back short of about
 * 0.44 of its height (41.9% went back, 46.8% closed).
 */
test.describe("a sheet rises and falls as iOS's does (web)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform: "ios", scheme: "light", screen: "overlays" })
  })

  test("rises from the screen's edge on UIKit's spring, never back down", async ({ page }) => {
    await record(page, 700)
    await page.getByTestId("open-sheet").click()
    await page.waitForTimeout(900)
    const shown = (await frames(page)).filter((frame): frame is Frame & { top: number } => frame.top != null)
    const rest = shown[shown.length - 1].top
    const edge = PHONE.height
    // The first frame stands at the screen's edge, and each after it higher or level (the height read a frame late
    // once lifted it to 784 and dropped it back to 829)
    expect(shown[0].top).toBeGreaterThanOrEqual(edge - 1)
    for (let i = 1; i < shown.length; i++) expect(shown[i].top).toBeLessThanOrEqual(shown[i - 1].top + 0.5)
    // On the spring from its last frame at the edge (the first frame drawn may stand there a while): each frame where
    // the spring stood between the frame before it (a frame read may show the one before, as the browser runs the
    // recording and the animation in either order, and a busy browser skips frames) and a frame and a half after it
    const first = shown.findIndex((frame) => frame.top < edge - 0.5)
    const start = shown[first - 1].t
    const at = (t: number) => edge + (rest - edge) * spring(t - start)
    for (let i = first; i < shown.length; i++) {
      expect(shown[i].top).toBeLessThanOrEqual(at(shown[i - 1].t - 17) + 2)
      expect(shown[i].top).toBeGreaterThanOrEqual(at(shown[i].t + 25) - 2)
    }
    // The dim at the sheet's share of its way
    for (const frame of shown) if (frame.dim != null) expect(Math.abs(frame.dim - (edge - frame.top) / (edge - rest))).toBeLessThan(0.02)
  })

  test("a slow page still sees it leave the edge: the spring starts from its first frame drawn", async ({ page }) => {
    // A busy browser (the CPU six times slower): the sheet's first layout and paint take a while, and the spring's clock
    // started before them had it most of the way up in its first frame drawn
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 })
    await record(page, 2500, "long-sheet")
    await page.getByTestId("open-long-sheet").click()
    await page.waitForTimeout(3500)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 })
    const shown = (await frames(page)).filter((frame): frame is Frame & { top: number } => frame.top != null)
    const rest = shown[shown.length - 1].top
    const edge = PHONE.height
    // The first frame drawn stands at the edge, and the first that moves is a frame or two up the spring, not most of
    // the way (0.22 to 0.4 here, 0.6 to 0.8 for a heavier sheet, before the clock waited for the first frame)
    expect(shown[0].top).toBeGreaterThanOrEqual(edge - 1)
    const moving = shown.find((frame) => frame.top < edge - 0.5)!
    expect((edge - moving.top) / (edge - rest)).toBeLessThan(0.15)
    for (let i = 1; i < shown.length; i++) expect(shown[i].top).toBeLessThanOrEqual(shown[i - 1].top + 0.5)
  })

  test("a held finger lets it go back short of 0.44 of its height, and away past it; the dim follows", async ({ page }) => {
    const { top, height } = await open(page)
    await dragHeld(page, top, height * 0.38)
    const held = await page.evaluate((sheet) => {
      const scrim = document.querySelector('[data-testid="sheet"]')?.firstElementChild
      return { top: document.querySelector(sheet)!.getBoundingClientRect().top, dim: Number(getComputedStyle(scrim!).opacity) }
    }, SHEET)
    expect(held.top - top).toBeGreaterThan(height * 0.3)
    expect(Math.abs(held.dim - (1 - (held.top - top) / height))).toBeLessThan(0.02)
    await record(page, 600)
    await page.mouse.up()
    await page.waitForTimeout(800)
    const back = (await frames(page)).filter((frame) => frame.top != null)
    expect(back[back.length - 1].top).toBeCloseTo(top, 0)
    // Back on the spring from rest: a third of the way at about 70ms, not at once
    const moving = back.findIndex((frame) => frame.top! < held.top - 0.5)
    expect(back[moving].top).toBeGreaterThan(held.top - (held.top - top) * 0.2)

    await dragHeld(page, top, height * 0.48)
    await page.mouse.up()
    await expect(page.getByTestId("sheet")).toHaveCount(0)
  })
})

test.describe("a sheet mounted open, its list in a scroll view of its own (web)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  })

  test("rises from the screen's edge as one opened later does", async ({ page }) => {
    // The sheet mounts with `open` already true: it stood in its place at once
    await record(page, 900, "own-scroll-sheet")
    await page.getByTestId("open-own-scroll-sheet").click()
    await page.waitForTimeout(1200)
    const shown = (await frames(page)).filter((frame): frame is Frame & { top: number } => frame.top != null)
    const rest = shown[shown.length - 1].top
    expect(rest).toBeLessThan(PHONE.height - 200)
    expect(shown[0].top).toBeGreaterThanOrEqual(PHONE.height - 1)
    for (let i = 1; i < shown.length; i++) expect(shown[i].top).toBeLessThanOrEqual(shown[i - 1].top + 0.5)
  })

  test("its own scroll shows the bar's soft edge, its top hides it again", async ({ page }) => {
    await page.getByTestId("open-own-scroll-sheet").click()
    await page.waitForTimeout(900)
    // The bar's soft edge: the veil over a blur of 10 behind its row
    const edge = () =>
      page.evaluate(() => {
        const sheet = document.querySelector('[data-testid="own-scroll-sheet"] [role="dialog"]')!
        return [...sheet.querySelectorAll("div")].some((element) => getComputedStyle(element).backdropFilter.includes("blur(10px)"))
      })
    expect(await edge()).toBe(false)
    await page.getByTestId("own-scroll-list").evaluate((list) => (list.scrollTop = 240))
    await expect.poll(edge).toBe(true)
    await page.getByTestId("own-scroll-list").evaluate((list) => (list.scrollTop = 0))
    await expect.poll(edge).toBe(false)
  })
})

/**
 * Android: a drag down from a sheet's content takes the sheet only while that content stands at its top. A list in a
 * scroll view of its own (useSheetScroll) gives the drag its own scroll: scrolled, a drag down on it leaves the sheet
 * in place; at its top, the same drag takes the sheet.
 */
test("a list of the app's own keeps the sheet's drag until it is back at its top (android)", async ({ page }) => {
  await page.setViewportSize(PHONE)
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-own-scroll-sheet").click()
  await page.waitForTimeout(900)
  const top = () => page.evaluate(() => document.querySelector('[data-testid="own-scroll-sheet"] [role="dialog"]')!.getBoundingClientRect().top)
  const rest = await top()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 })
  // A finger down 120 in steps on the list, the sheet's lowest point read while it is still down
  const drag = async () => {
    const x = 200
    const y = rest + 260
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] })
    let lowest = rest
    for (let step = 1; step <= 12; step++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + step * 10 }] })
      await page.waitForTimeout(16)
      lowest = Math.max(lowest, await top())
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    await page.waitForTimeout(700)
    return lowest - rest
  }
  const list = page.getByTestId("own-scroll-list")
  await list.evaluate((element) => (element.scrollTop = 400))
  await page.waitForTimeout(200)
  expect(await drag()).toBeLessThan(1)
  // Another view of the app's own back at its top leaves the list's own scroll as it is
  const strip = page.getByTestId("own-scroll-strip")
  await strip.evaluate((element) => (element.scrollTop = 120))
  await page.waitForTimeout(200)
  await strip.evaluate((element) => (element.scrollTop = 0))
  await page.waitForTimeout(200)
  expect(await drag()).toBeLessThan(1)
  await list.evaluate((element) => (element.scrollTop = 0))
  await page.waitForTimeout(200)
  expect(await drag()).toBeGreaterThan(30)
})

