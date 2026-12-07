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
