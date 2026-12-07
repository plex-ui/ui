import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

const PHONE = { width: 393, height: 852 }

/** A screenshot of the whole phone screen once the overlay has finished opening. */
async function expectOverlay(page: Page, name: string) {
  await page.waitForTimeout(450)
  await expect(page).toHaveScreenshot(name)
}

for (const platform of ["ios", "android"] as const) {
  test(`a dialog runs its action and closes (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "overlays" })
    await page.getByTestId("open-dialog").click()
    const dialog = page.getByTestId("dialog")
    await expect(page.getByRole("alertdialog")).toBeVisible()
    await expect(dialog.getByText("Delete this photo?")).toBeVisible()
    await expectOverlay(page, `dialog-${platform}-light.png`)
    await page.getByTestId("dialog-delete").click()
    await expect(page.getByTestId("dialog")).toHaveCount(0)
    await expect(page.getByTestId("overlay-last")).toHaveText("Last: Deleted")

    await page.getByTestId("open-dialog-three").click()
    await expectOverlay(page, `dialog-three-${platform}-light.png`)
    await page.getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByTestId("dialog-three")).toHaveCount(0)

    await page.getByTestId("open-dialog-field").click()
    await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Untitled folder")
    await expectOverlay(page, `dialog-field-${platform}-light.png`)
  })

  test(`a bottom sheet and an action sheet open and close (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "overlays" })
    await page.getByTestId("open-sheet").click()
    await expect(page.getByTestId("sheet").getByRole("heading", { name: "Share", exact: true })).toBeVisible()
    if (platform === "android") {
      // The first block 24 under the bar's row, the Close's ring (a 40 circle in 46), as iOS keeps a sheet's first group
      await page.waitForTimeout(400)
      const close = (await page.getByTestId("sheet").getByRole("button", { name: "Close" }).boundingBox())!
      const first = (await page.getByTestId("sheet").getByRole("button", { name: "Copy link" }).boundingBox())!
      const avatar = (await page.getByTestId("sheet").getByRole("button").filter({ hasNotText: /Copy|Mail|Close/ }).first().boundingBox())!
      const ring = close.y + close.height / 2 + 23
      expect(Math.round(Math.min(avatar.y, first.y) - ring)).toBe(24)
      // Telegram's grip over the bar: 36x4, 12 under the sheet's top, in its middle
      const frame = (await page.getByRole("dialog", { name: "Share" }).boundingBox())!
      const grip = (await page.getByTestId("sheet-grip").locator("div").first().boundingBox())!
      expect([Math.round(grip.width), Math.round(grip.height), Math.round(grip.y - frame.y)]).toEqual([36, 4, 12])
      expect(Math.round(grip.x + grip.width / 2)).toBe(Math.round(frame.x + frame.width / 2))
    }
    await expectOverlay(page, `sheet-${platform}-light.png`)
    // A tap on the dim closes it
    await page.getByTestId("sheet-scrim").click({ position: { x: 20, y: 40 } })
    await expect(page.getByTestId("sheet")).toHaveCount(0)

    await page.getByTestId("open-actions").click()
    if (platform === "android") {
      // Telegram's sheet of choices: a 36x4 grip 12 under the top, in its middle; the big title, 20 in the text color on
      // the card's words' line (12 + 20 in), not the gray of the message under it; the sheet's corners 24
      await page.waitForTimeout(400)
      const sheet = page.getByRole("dialog", { name: "Photo" })
      const frame = (await sheet.boundingBox())!
      const grip = (await page.getByTestId("actions-grip").locator("div").first().boundingBox())!
      expect([Math.round(grip.width), Math.round(grip.height), Math.round(grip.y - frame.y)]).toEqual([36, 4, 12])
      expect(Math.round(grip.x + grip.width / 2)).toBe(Math.round(PHONE.width / 2))
      expect(await sheet.evaluate((node) => getComputedStyle(node).borderTopLeftRadius)).toBe("24px")
      const title = await page.getByRole("heading", { name: "Photo" }).evaluate((node) => ({ size: getComputedStyle(node).fontSize, color: getComputedStyle(node).color, left: node.getBoundingClientRect().left }))
      const message = await page.getByText("What would you like to do with it?").evaluate((node) => getComputedStyle(node).color)
      expect([title.size, Math.round(title.left)]).toEqual(["20px", 32])
      expect(title.color).not.toBe(message)
    }
    await expectOverlay(page, `action-sheet-${platform}-light.png`)
    await page.getByTestId("action-share").click()
    await expect(page.getByTestId("actions")).toHaveCount(0)
    await expect(page.getByTestId("overlay-last")).toHaveText("Last: Share")
  })

  test(`an action sheet from its button stands at it, with no Cancel on iOS (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "overlays" })
    const trigger = page.getByTestId("open-sourced")
    await trigger.click()
    await expect(page.getByTestId("sourced-delete")).toBeVisible()
    if (platform === "ios") {
      await page.waitForTimeout(450)
      const triggerBox = (await trigger.boundingBox())!
      const panel = (await page.getByTestId("sourced").getByRole("dialog").boundingBox())!
      // Over its button, not at the bottom of the screen, and no Cancel
      expect(panel.y + panel.height).toBeLessThanOrEqual(triggerBox.y)
      expect(triggerBox.y - (panel.y + panel.height)).toBeLessThan(24)
      await expect(page.getByTestId("sourced-cancel")).toHaveCount(0)
      await expectOverlay(page, `action-sheet-source-${platform}-light.png`)
    }
    await page.getByTestId("sourced-delete").click()
    await expect(page.getByTestId("sourced")).toHaveCount(0)
    await expect(page.getByTestId("overlay-last")).toHaveText("Last: Delete draft")
  })

  test(`a menu opens over its trigger and runs an item (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "overlays" })
    const trigger = page.getByTestId("open-menu")
    await trigger.click()
    const menu = page.getByTestId("menu").getByRole("menu")
    await expect(menu).toBeVisible()
    // iOS's menu settles in about 0.45s, as iOS 27.2's does
    await page.waitForTimeout(650)
    const triggerBox = (await trigger.boundingBox())!
    const menuBox = (await menu.boundingBox())!
    expect(Math.round(menuBox.x)).toBe(Math.round(triggerBox.x))
    // Over its trigger (Android's popup, the web's phone menu): the panel covers the trigger's line
    expect(menuBox.y).toBeLessThan(triggerBox.y + triggerBox.height)
    expect(menuBox.y + menuBox.height).toBeGreaterThan(triggerBox.y)
    if (platform === "ios") expect(Math.round(menuBox.width)).toBe(250)
    await expectOverlay(page, `menu-${platform}-light.png`)
    await page.getByTestId("menu-rename").click()
    await expect(page.getByTestId("menu")).toHaveCount(0)
    await expect(page.getByTestId("overlay-last")).toHaveText("Last: Rename")
  })

  test(`toasts appear, run their action and leave (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "overlays" })
    await page.getByTestId("toast-success").click()
    const toaster = page.getByTestId("toaster")
    await expect(toaster.getByText("Payment sent")).toBeVisible()
    await expectOverlay(page, `toast-${platform}-light.png`)
    await page.getByTestId("toast-action").click()
    await toaster.getByRole("button", { name: "Undo" }).click()
    await expect(page.getByTestId("overlay-last")).toHaveText("Last: Undo")
    await expect(toaster.getByText("Message deleted")).toHaveCount(0)
  })

  test(`a toast with closeButton closes from its button on Android only (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "overlays" })
    await page.getByTestId("toast-close").click()
    const toaster = page.getByTestId("toaster")
    await expect(toaster.getByText("Connection lost")).toBeVisible()
    const close = toaster.getByRole("button", { name: "Close toast" })
    if (platform === "ios") {
      // iOS banners close with a swipe: the option is ignored
      await expect(close).toHaveCount(0)
      return
    }
    await expectOverlay(page, "toast-close-android-light.png")
    await close.click()
    await expect(toaster.getByText("Connection lost")).toHaveCount(0)
  })
}
