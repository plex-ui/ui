import { expect, test } from "@playwright/test"
import { openGallery } from "./gallery"

// An app's own room over a sheet's first block (`--bottom-sheet-content-gap`): on iOS under the bar's row as Close sets
// it (20 under the sheet's top, 44 tall), a Save in the bar or not; unset, where the bar's soft edge ends (32 under it)
test("iOS: a sheet's first block stands the app's room under the bar's row, a Save in the bar or not", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  const firstUnderTop = async (name: string) => {
    await page.getByTestId(`open-gap-${name}`).scrollIntoViewIfNeeded()
    await page.getByTestId(`open-gap-${name}`).click()
    const sheet = page.getByRole("dialog", { name: `Gap ${name}` })
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(700)
    const top = (await sheet.boundingBox())?.y
    const first = (await page.getByTestId(`gap-first-${name}`).boundingBox())?.y
    expect(top).not.toBeNull()
    expect(first).not.toBeNull()
    await page.keyboard.press("Escape")
    await expect(sheet).toBeHidden()
    return Math.round((first ?? 0) - (top ?? 0))
  }
  expect(await firstUnderTop("set")).toBe(20 + 44 + 24)
  expect(await firstUnderTop("set-save")).toBe(20 + 44 + 24)
  // The kit's own: the bar (20, its row, 10) and its soft edge's 32
  expect(await firstUnderTop("kit")).toBe(20 + 44 + 10 + 32)
})
