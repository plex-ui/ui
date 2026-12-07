import { expect, test } from "@playwright/test"
import { openGallery } from "./gallery"

// Telegram Android's look, parts 4 to 6: the numbers Plex's Android bar, dialog and buttons took from it

test("Android's buttons are Telegram's main button: 8 corners and 14 words by default, a pill as `pill`", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "buttons" })
  const look = (name: string) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .evaluate((node) => {
        const text = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0) as HTMLElement | undefined
        return { radius: getComputedStyle(node).borderTopLeftRadius, size: text ? getComputedStyle(text).fontSize : null }
      })
  expect(await look("Continue")).toEqual({ radius: "8px", size: "14px" })
  // `pill` is Android's round shape (the empty state's button here)
  await openGallery(page, { platform: "android", scheme: "light", screen: "content" })
  const pill = page.getByRole("button", { name: "Explore" }).first()
  await pill.scrollIntoViewIfNeeded()
  const box = (await pill.boundingBox())!
  expect(await pill.evaluate((node) => parseFloat(getComputedStyle(node).borderTopLeftRadius))).toBeGreaterThanOrEqual(box.height / 2 - 0.5)
})

test("Android's bar: a row under it 7 under the circles' glass", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "bars" })
  const bar = page.getByRole("toolbar").filter({ has: page.getByRole("heading", { name: "Chats" }) }).first()
  await bar.scrollIntoViewIfNeeded()
  const gap = await bar.evaluate((node) => {
    const circle = [...node.querySelectorAll('[role="button"]')].map((one) => one.getBoundingClientRect()).find((rect) => Math.round(rect.height) === 46)!
    const tabs = node.querySelector('[role="tablist"]')!.getBoundingClientRect()
    return tabs.top - circle.bottom
  })
  expect(gap).toBeCloseTo(7, 0)
})

test("Android's dialog has Telegram's 20 corners", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  await page.getByTestId("open-dialog").click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  const radius = await dialog.evaluate((node) => {
    let at: HTMLElement | null = node as HTMLElement
    for (let depth = 0; at && depth < 6; depth++) {
      const value = parseFloat(getComputedStyle(at).borderTopLeftRadius)
      if (value > 0) return value
      at = at.firstElementChild as HTMLElement | null
    }
    return 0
  })
  expect(radius).toBe(20)
})

test("Android's tab counter is centered 11 past the tab's middle and 10 under its top, as Telegram's", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "tab-bar" })
  const bar = page.getByTestId("tab-bar-interactive")
  await bar.scrollIntoViewIfNeeded()
  const tab = bar.getByRole("tab", { name: "New, 3" })
  const place = await tab.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const count = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === "3")!
    // The capsule: the count's nearest box with a fill
    let capsule = count as HTMLElement
    while (capsule && getComputedStyle(capsule).backgroundColor === "rgba(0, 0, 0, 0)") capsule = capsule.parentElement as HTMLElement
    const rect = capsule.getBoundingClientRect()
    return { x: rect.left + rect.width / 2 - (box.left + box.width / 2), y: rect.top + rect.height / 2 - box.top, height: rect.height }
  })
  expect(place.x).toBeCloseTo(11, 0)
  expect(place.y).toBeCloseTo(10, 0)
  expect(place.height).toBeCloseTo(16 + 2 * 1.33, 0)
})

test("Android's segmented control is Telegram's filled tabs: a 36 capsule, the chosen pill 4 inside it, labels 14 Medium 12 in", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "segmented" })
  const day = page.getByTestId("segmented-day")
  await day.scrollIntoViewIfNeeded()
  const look = await day.evaluate((node) => {
    const capsule = node.parentElement!.getBoundingClientRect()
    const own = node.getBoundingClientRect()
    const leafOf = (segment: Element) => [...segment.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0) as HTMLElement
    // Equal segments take the widest one's width: its label stands 12 in
    const segments = [...node.parentElement!.querySelectorAll('[role="tab"]')]
    const start = Math.min(...segments.map((segment) => leafOf(segment).getBoundingClientRect().left - segment.getBoundingClientRect().left))
    return { capsule: capsule.height, segment: own.height, top: own.top - capsule.top, start, size: getComputedStyle(leafOf(node)).fontSize }
  })
  expect(look.capsule).toBeCloseTo(36, 0)
  expect(look.segment).toBeCloseTo(28, 0)
  expect(look.top).toBeCloseTo(4, 0)
  expect(look.start).toBeCloseTo(12, 0)
  expect(look.size).toBe("14px")
})

test("Android's two-digit tab counter grows both ways about the same middle, its count whole", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const tab = page.getByTestId("tab-own-drawn")
  await tab.scrollIntoViewIfNeeded()
  const place = await tab.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const count = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === "12") as HTMLElement
    let capsule = count as HTMLElement
    while (capsule && getComputedStyle(capsule).backgroundColor === "rgba(0, 0, 0, 0)") capsule = capsule.parentElement as HTMLElement
    const rect = capsule.getBoundingClientRect()
    return { x: rect.left + rect.width / 2 - (box.left + box.width / 2), width: rect.width, text: count.getBoundingClientRect().width }
  })
  expect(place.x).toBeCloseTo(11, 0)
  expect(place.width).toBeGreaterThan(16 + 2 * 1.33)
  expect(place.width).toBeGreaterThanOrEqual(place.text + 8)
})
