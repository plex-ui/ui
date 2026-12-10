import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

// PictureChoice, Telegram's App Icon on each platform: on iOS a grid of 4 across, cells 74 by 102 at the picture's 63
// (corners 15), its name 5 under it, a ring on the chosen one; on Android a row of 58 tiles round 42 circles, a ring of
// 2 on the chosen tile and the name 4 under it

const box = async (page: Page, testID: string) => {
  const found = await page.getByTestId(testID).boundingBox()
  expect(found).not.toBeNull()
  return found!
}

test("iOS: a grid of four across, the chosen picture ringed and its name medium", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  await page.getByTestId("icons").scrollIntoViewIfNeeded()
  const group = await box(page, "icons")
  const first = await box(page, "icons-coral")
  const second = await box(page, "icons-amber")
  const fifth = await box(page, "icons-violet")
  expect([Math.round(first.width), Math.round(first.height)]).toEqual([74, 102])
  // 8 from the card's side, the fifth on a row of its own under the first
  expect(Math.round(first.x - group.x)).toBe(8)
  expect(Math.round(fifth.x)).toBe(Math.round(first.x))
  expect(Math.round(fifth.y - first.y)).toBe(102)
  // The four spread across the card: the last 8 from its other side
  const fourth = await box(page, "icons-ocean")
  expect(Math.round(group.x + group.width - (fourth.x + fourth.width))).toBe(8)
  expect(second.x).toBeGreaterThan(first.x + first.width)
  // The picture 63 with corners of 15, 13 under the cell's top
  const ring = page.getByTestId("icons-coral-ring")
  const ringBox = (await ring.boundingBox())!
  expect([Math.round(ringBox.width), Math.round(ringBox.y - first.y)]).toEqual([63, 13])
  expect(await ring.evaluate((element) => getComputedStyle(element).borderTopLeftRadius)).toBe("15px")
  // The white picture keeps its own thin ring; the others none until chosen
  await expect(page.getByTestId("icons-white-ring")).toBeVisible()
  await expect(page.getByTestId("icons-amber-ring")).toHaveCount(0)
  await page.getByTestId("icons-amber").click()
  await expect(page.getByTestId("icons-amber")).toHaveAttribute("aria-checked", "true")
  await expect(page.getByTestId("icons-coral")).toHaveAttribute("aria-checked", "false")
  await expect(page.getByTestId("icons-amber-ring")).toBeVisible()
  await expect(page.getByTestId("icons-coral-ring")).toHaveCount(0)
  const name = page.getByTestId("icons-amber").getByText("Amber", { exact: true })
  // Medium: the face of Inter's 500
  expect(await name.evaluate((element) => getComputedStyle(element).fontFamily)).toContain("500")
  expect(await name.evaluate((element) => getComputedStyle(element).fontSize)).toBe("12px")
})

test("Android: a row of tiles round circles, the chosen tile ringed", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  await page.getByTestId("icons").scrollIntoViewIfNeeded()
  const group = await box(page, "icons")
  const first = await box(page, "icons-coral")
  const second = await box(page, "icons-amber")
  const ring = await box(page, "icons-coral-ring")
  // The tile 58, 18 from the side and 12 under the row's top; five of them don't fit at 24 apart, so they scroll
  expect([Math.round(ring.width), Math.round(ring.height)]).toEqual([58, 58])
  expect(Math.round(ring.x - group.x)).toBe(18)
  expect(Math.round(ring.y - group.y)).toBe(12)
  expect(Math.round(second.x - (first.x + first.width))).toBe(24)
  const width = (testID: string) => page.getByTestId(testID).evaluate((element) => parseFloat(getComputedStyle(element).borderTopWidth))
  expect(await width("icons-coral-ring")).toBe(2)
  // At rest 0.5 wide (2 pixels at the least), which a browser draws as one pixel
  expect(await width("icons-amber-ring")).toBeLessThanOrEqual(1)
  await page.getByTestId("icons-amber").click()
  await expect(page.getByTestId("icons-amber")).toHaveAttribute("aria-checked", "true")
  await expect.poll(() => width("icons-amber-ring")).toBe(2)
  await expect.poll(() => width("icons-coral-ring")).toBeLessThanOrEqual(1)
})

test("iOS at night: the ring goes gray where the selection is nearly white, and a light picture keeps its own", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  await page.getByTestId("icons").scrollIntoViewIfNeeded()
  const ring = (testID: string) => page.getByTestId(testID).evaluate((element) => [getComputedStyle(element).borderTopColor, parseFloat(getComputedStyle(element).borderTopWidth)] as const)
  expect((await ring("icons-coral-ring"))[0]).toBe("rgb(153, 153, 153)")
  expect((await ring("icons-white-ring"))[1]).toBeGreaterThan(0)
})

test("Android: a row that fits spreads across the width, one a long name widens scrolls (Codex on 0.198.1)", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  await page.getByTestId("icons-few").scrollIntoViewIfNeeded()
  const group = await box(page, "icons-few")
  const last = await box(page, "icons-few-white")
  expect(Math.round(group.x + group.width - (last.x + last.width))).toBe(18)
  // The long row scrolls to its last option
  const scrolls = await page.getByTestId("icons-long").evaluate((node) => {
    const all = [node, ...node.querySelectorAll("*")] as HTMLElement[]
    return all.some((element) => element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).overflowX !== "hidden" && getComputedStyle(element).overflowX !== "visible")
  })
  expect(scrolls).toBe(true)
})

test("web: the options rove as a radio group's, one in the Tab order, the arrows choose (Codex on 0.198.1)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  await page.getByTestId("icons").scrollIntoViewIfNeeded()
  await expect(page.getByTestId("icons-coral")).toHaveAttribute("tabindex", "0")
  await expect(page.getByTestId("icons-amber")).toHaveAttribute("tabindex", "-1")
  await page.getByTestId("icons-coral").focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByTestId("icons-amber")).toHaveAttribute("aria-checked", "true")
  await expect(page.getByTestId("icons-amber")).toBeFocused()
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByTestId("icons-coral")).toHaveAttribute("aria-checked", "true")
  // A chosen value no option has leaves them all in the Tab order (Codex on 0.198.2)
  await expect(page.getByTestId("icons-missing-coral")).toHaveAttribute("tabindex", "0")
  await expect(page.getByTestId("icons-missing-amber")).toHaveAttribute("tabindex", "0")
})
