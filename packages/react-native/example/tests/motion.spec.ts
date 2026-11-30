import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

type Glass = { t: number; x: number; y: number; width: number; height: number; corner: string }

/**
 * The menu's glass in every frame from its first for `ms`: its middle, its size and its top leading corner, as the
 * browser draws it (the stage's menu, `motion-menu`, whose glass is its first rounded part on the screen).
 */
async function recordOpening(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const frames: Glass[] = []
    ;(window as unknown as { glassFrames: Glass[] }).glassFrames = frames
    let start = 0
    const tick = (time: number) => {
      const menu = document.querySelector('[data-testid="motion-menu"]')
      const glass = menu
        ? [...menu.querySelectorAll("*")].find((element) => {
            const box = element.getBoundingClientRect()
            return getComputedStyle(element).borderTopLeftRadius !== "0px" && box.width > 2 && box.top > -100
          })
        : undefined
      if (glass) {
        const box = glass.getBoundingClientRect()
        if (!start) start = time
        frames.push({ t: time - start, x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height, corner: getComputedStyle(glass).borderTopLeftRadius })
      }
      if (!start || time - start < ms) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, ms)
  await page.getByTestId("motion-open").click()
  await page.waitForTimeout(ms + 300)
  return page.evaluate(() => (window as unknown as { glassFrames: Glass[] }).glassFrames)
}

/**
 * iOS 27.2 morphs a button into its menu, read frame by frame from 60fps recordings of the simulator over a checkerboard:
 * the button squeezes and fades as a round drop 52pt across comes up on its middle; the drop's middle runs on past its
 * place toward where the menu opens and comes back, its size springs to the panel's, and the panel's corners (34) come
 * in; the rows clear as they swell. A browser draws the same frames on quicker springs (MORPH): the drop round only for
 * its first frames, the corners mostly in by 150ms.
 */
test.describe("a menu grows out of its trigger as iOS's does (web)", () => {
  for (const variant of ["center", "trailing", "bar"]) {
    test(`from the trigger's middle, an ellipse, past its place and back (${variant})`, async ({ page }) => {
      await page.goto(`/#platform=ios&scheme=light&brand=plex&screen=motion&variant=${variant}`)
      await expect(page.getByTestId("screen-motion")).toBeVisible()
      const trigger = (await page.getByTestId("motion-open").boundingBox())!
      const middle = { x: trigger.x + trigger.width / 2, y: trigger.y + trigger.height / 2 }
      const frames = await recordOpening(page, 650)
      const [first] = frames
      const last = frames[frames.length - 1]
      // The drop: 52 across, on the trigger's middle, round
      expect(first.width).toBeCloseTo(52, 0)
      expect(first.height).toBeCloseTo(52, 0)
      expect(Math.abs(first.x - middle.x)).toBeLessThan(1)
      expect(Math.abs(first.y - middle.y)).toBeLessThan(1)
      expect(first.corner).toBe("50%")
      // An ellipse for its first frames, its corners mostly in by 150ms, and its own corners at the end
      for (const frame of frames.filter((frame) => frame.t < 30)) expect(parseFloat(frame.corner)).toBeGreaterThan(45)
      expect(frames.some((frame) => frame.t <= 150 && parseFloat(frame.corner) < 25)).toBe(true)
      expect(last.corner).toBe("34px")
      // The panel's frame at the end: 250 wide, its top on the trigger's top
      expect(last.width).toBeCloseTo(250, 0)
      expect(Math.abs(last.y - last.height / 2 - trigger.y)).toBeLessThan(1)
      // Its middle runs past its place, down toward where it opens, and comes back
      const furthest = Math.max(...frames.map((frame) => frame.y))
      expect(furthest - last.y).toBeGreaterThan(2)
      // The trigger is hidden under the menu
      await expect(page.getByTestId("motion-open").locator("xpath=..")).toHaveCSS("opacity", "0")
    })
  }

  test("closed as it opens, its glass fades from where it stood, with no flash (web)", async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "motion" })
    await page.evaluate(() => {
      const seen: { t: number; glass: number }[] = []
      ;(window as unknown as { glassSeen: typeof seen }).glassSeen = seen
      const tick = (time: number) => {
        const menu = document.querySelector('[data-testid="motion-menu"]')
        if (menu) {
          // The glass's fill: as wide as the glass, with a color and an opacity of its own
          const glass = [...menu.querySelectorAll("*")].find((element) => getComputedStyle(element).borderTopLeftRadius !== "0px" && element.getBoundingClientRect().top > -100)
          const width = glass?.getBoundingClientRect().width ?? 0
          const fill = [...menu.querySelectorAll<HTMLElement>("*")].find((element) => element.style.opacity !== "" && element.style.backgroundColor !== "" && Math.abs(element.getBoundingClientRect().width - width) < 1)
          if (fill) seen.push({ t: time, glass: Number(getComputedStyle(fill).opacity) })
          // As the glass shows, while it is still coming up (it is up in about 35ms, quicker than a key sent from
          // outside the page; the closing takes a frame or two to start)
          if (!closed && seen.length > 0 && seen[seen.length - 1].glass > 0.02) {
            closed = true
            ;(window as unknown as { escapeSent: boolean }).escapeSent = true
            const target = document.activeElement ?? document.body
            for (const type of ["keydown", "keyup"]) target.dispatchEvent(new KeyboardEvent(type, { key: "Escape", bubbles: true }))
          }
        }
        if (seen.length < 40) requestAnimationFrame(tick)
      }
      let closed = false
      requestAnimationFrame(tick)
    })
    await page.getByTestId("motion-open").click()
    await page.waitForFunction(() => (window as unknown as { escapeSent?: boolean }).escapeSent === true)
    await expect(page.getByTestId("motion-menu")).toHaveCount(0)
    const seen = await page.evaluate(() => (window as unknown as { glassSeen: { glass: number }[] }).glassSeen)
    // It never stands more solid than the most it reached as it came up, and it ends gone
    const peak = seen.findIndex((frame, index) => index > 0 && frame.glass < seen[index - 1].glass)
    expect(peak).toBeGreaterThan(0)
    for (const frame of seen.slice(peak)) expect(frame.glass).toBeLessThanOrEqual(seen[peak - 1].glass + 0.01)
    expect(seen[peak - 1].glass).toBeLessThan(0.99)
  })

  test("goes back into its trigger, which shows again (web)", async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "motion" })
    await page.getByTestId("motion-open").click()
    await expect(page.getByTestId("motion-menu")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("motion-menu")).toHaveCount(0)
    const shown = page.getByTestId("motion-open").locator("xpath=..")
    await expect(shown).toHaveCSS("opacity", "1")
    await expect(shown).toHaveCSS("transform", "none")
  })
})

type SubFrame = { t: number; x: number; y: number; width: number; height: number; turn: string }

/** The submenu's glass frame and its heading's chevron in every frame from its first on the screen, for `ms`. */
async function recordSubmenu(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const frames: SubFrame[] = []
    ;(window as unknown as { subFrames: SubFrame[] }).subFrames = frames
    let start = 0
    const tick = (time: number) => {
      const panel = document.querySelector('[role="menu"][aria-label="Group by"]')
      // The submenu's frame: its glass and the clip over its rows fill it
      const frame = panel?.parentElement?.parentElement
      const box = frame?.getBoundingClientRect()
      if (box && box.top > -100) {
        if (!start) start = time
        const chevron = [...panel!.querySelectorAll<HTMLElement>("*")].find((element) => element.style.transform.includes("rotate"))
        frames.push({ t: time - start, x: box.left, y: box.top, width: box.width, height: box.height, turn: chevron?.style.transform ?? "" })
      }
      if (!start || time - start < ms) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, ms)
}

/**
 * iOS 27.2 unrolls a submenu from the row that opens it (UIKit's, read from a 60fps recording of the simulator): the
 * glass grows from the row's frame down over the submenu's rows, its top on the row, its sides out to the menu's, on a
 * spring of ζ 0.84 at ω 16 (about half of the way at 90ms, settled by about 320ms); the heading's chevron turns down in
 * about 67ms. Going back, it goes back toward the row and fades.
 */
test("a submenu unrolls from its row and goes back into it, as iOS's does (web)", async ({ page }) => {
  await page.goto("/#platform=ios&scheme=light&screen=motion&variant=sub")
  await page.getByTestId("motion-open").click()
  await page.waitForTimeout(800)
  const row = (await page.getByTestId("motion-sub").boundingBox())!
  const menu = (await page.locator('[role="menu"][aria-label="Actions"]').boundingBox())!
  await recordSubmenu(page, 600)
  await page.getByTestId("motion-sub").click()
  await page.waitForTimeout(900)
  const frames = await page.evaluate(() => (window as unknown as { subFrames: SubFrame[] }).subFrames)
  const [first] = frames
  const last = frames[frames.length - 1]
  // It starts on the row
  expect(Math.abs(first.x - row.x)).toBeLessThan(1)
  expect(Math.abs(first.y - row.y)).toBeLessThan(1)
  expect(Math.abs(first.width - row.width)).toBeLessThan(1)
  expect(Math.abs(first.height - row.height)).toBeLessThan(1)
  // It ends as wide as the menu, where the menu stood, its top a gutter over the row
  expect(Math.abs(last.x - menu.x)).toBeLessThan(1)
  expect(last.width).toBeCloseTo(250, 0)
  expect(Math.abs(last.y - (row.y - 10))).toBeLessThan(1)
  // Its top stays on the row as its end comes down: about half of the way at 90ms, nearly all of it at 250ms
  for (const frame of frames) expect(frame.y).toBeGreaterThan(row.y - 11)
  const share = (t: number) => {
    const frame = frames.reduce((best, frame) => (Math.abs(frame.t - t) < Math.abs(best.t - t) ? frame : best))
    return (frame.y + frame.height - (row.y + row.height)) / (last.y + last.height - (row.y + row.height))
  }
  expect(share(90)).toBeGreaterThan(0.3)
  expect(share(90)).toBeLessThan(0.7)
  expect(share(250)).toBeGreaterThan(0.9)
  // The heading's chevron turns down by 100ms
  expect(frames.find((frame) => frame.t >= 100)!.turn).toBe("rotate(90deg)")
  // Going back, it closes up toward the row, its chevron turns forward, and it goes, the menu's row there again
  await recordSubmenu(page, 400)
  await page.locator('[role="menu"][aria-label="Group by"] [role="menuitem"]').first().click()
  await expect(page.locator('[role="menu"][aria-label="Group by"]')).toHaveCount(0)
  const back = await page.evaluate(() => (window as unknown as { subFrames: SubFrame[] }).subFrames)
  const ends = back.map((frame) => frame.y + frame.height)
  for (let index = 1; index < ends.length; index++) expect(ends[index]).toBeLessThanOrEqual(ends[index - 1] + 0.5)
  expect(Math.min(...ends)).toBeLessThan(row.y + row.height + 30)
  expect(back[back.length - 1].turn).toBe("rotate(0deg)")
  await expect(page.getByTestId("motion-sub")).toBeVisible()
})
