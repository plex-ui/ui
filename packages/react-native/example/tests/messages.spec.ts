import { expect, test, type Locator, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

const PHONE = { width: 393, height: 852 }

/** A screenshot of the whole phone screen once the overlay has finished opening. */
async function expectOverlay(page: Page, name: string) {
  await page.waitForTimeout(450)
  await expect(page).toHaveScreenshot(name)
}

/** Holds a press on an element past the long press (500ms), as a finger does. */
async function longPress(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded()
  const box = (await target.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
}

for (const platform of ["ios", "android"] as const) {
  test(`an alert announces danger, runs an action and closes (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    await expect(page.getByTestId("alert-danger")).toHaveAttribute("role", "alert")
    await page.getByTestId("alert-upgrade").click()
    await expect(page.getByTestId("messages-last")).toHaveText("Last: Upgrade")
    await page.getByTestId("alert-storage").getByRole("button", { name: "Dismiss" }).click()
    await expect(page.getByTestId("alert-storage")).toHaveCount(0)
    await page.getByTestId("alert-again").click()
    await expect(page.getByTestId("alert-storage")).toBeVisible()
  })

  test(`a tip closes and runs its action; a popover tip opens at its control (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    const inline = page.getByTestId("tip-inline")
    await expect(inline).toHaveAttribute("role", "note")
    await inline.getByRole("button", { name: "Close tip" }).click()
    await expect(inline).toHaveCount(0)
    await page.getByTestId("tip-again").click()
    await expect(page.getByTestId("tip-inline")).toBeVisible()
    await page.getByTestId("tip-turn-on").click()
    await expect(page.getByTestId("messages-last")).toHaveText("Last: Turn on")

    await page.getByTestId("open-tip-popover").click()
    // The test id marks the overlay; the panel is a dialog named by the tip's title
    const tip = page.getByTestId("tip-popover").getByRole("dialog", { name: "Filter the list" })
    await expect(tip).toBeVisible()
    await expectOverlay(page, `messages-tip-popover-${platform}-light.png`)
    // Under its control, past the arrow
    const control = (await page.getByTestId("open-tip-popover").boundingBox())!
    const panel = (await tip.boundingBox())!
    expect(panel.y).toBeGreaterThan(control.y + control.height)
    await tip.getByRole("button", { name: "Close tip" }).click()
    await expect(page.getByTestId("tip-popover")).toHaveCount(0)
  })

  // A dismissible card's close is the platform's in a gray circle: iOS 26's TipKit close (30) with its centre at the
  // centre of the 26 corner's arc, concentric with it; Android's as Pixel's Settings cards (28), 16 under the top and 20
  // from the end
  test(`a tip's and an alert's close is the platform's at the card's corner (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    // Android's is Telegram's chat list hint's (msg_close, the owner's): a 14 cross with no fill at rest in a 36 target,
    // its cross ending 20 short of the card's end, on the title's line (16 under the top, a 24 line)
    if (platform === "android") {
      for (const [card, name] of [["tip-inline", "Close tip"], ["alert-storage", "Dismiss"]] as const) {
        const box = (await page.getByTestId(card).boundingBox())!
        const button = page.getByTestId(card).getByRole("button", { name })
        // The lines' box (a box with their strokes is 2 larger each way)
        const cross = await button.locator("svg path").first().evaluate((path) => {
          const at = path.getBoundingClientRect()
          return { x: at.x, y: at.y, width: at.width, height: at.height }
        })
        expect(Math.round(cross.width)).toBe(14)
        expect(box.x + box.width - (cross.x + cross.width)).toBeCloseTo(20, 0)
        expect(cross.y + cross.height / 2).toBeCloseTo(box.y + 28, 0)
        const ripple = button.locator("div").first()
        const look = await ripple.evaluate((node) => ({ fill: getComputedStyle(node).backgroundColor, width: node.getBoundingClientRect().width }))
        expect(look.fill).toBe("rgba(0, 0, 0, 0)")
        expect(Math.round(look.width)).toBe(36)
      }
      return
    }
    const [size, fromEnd, fromTop] = [30, 26, 26]
    for (const [card, name] of [["tip-inline", "Close tip"], ["alert-storage", "Dismiss"]] as const) {
      const box = (await page.getByTestId(card).boundingBox())!
      const circle = page.getByTestId(card).getByRole("button", { name }).locator("div").first()
      const at = (await circle.boundingBox())!
      expect([Math.round(at.width), Math.round(at.height)]).toEqual([size, size])
      expect(at.x + at.width / 2).toBeCloseTo(box.x + box.width - fromEnd, 0)
      expect(at.y + at.height / 2).toBeCloseTo(box.y + fromTop, 0)
      const look = await circle.evaluate((node) => ({ fill: getComputedStyle(node).backgroundColor, radius: getComputedStyle(node).borderTopLeftRadius }))
      expect(look.fill).not.toBe("rgba(0, 0, 0, 0)")
      expect(look.radius).toBe(`${size / 2}px`)
    }
  })

  test(`a popover opens at its trigger, shakes and closes from inside (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    const trigger = page.getByTestId("open-popover")
    await trigger.click()
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    const popover = page.getByTestId("popover").getByRole("dialog", { name: "Generate" })
    await expect(popover).toBeVisible()
    await expectOverlay(page, `messages-popover-${platform}-light.png`)
    // Once grown in: below the trigger, 8 from it, at least 300 wide
    const triggerBox = (await trigger.boundingBox())!
    const panel = (await popover.boundingBox())!
    expect(Math.round(panel.y - (triggerBox.y + triggerBox.height))).toBe(8)
    expect(panel.width).toBeGreaterThanOrEqual(300)
    await page.getByTestId("popover-shake").click()
    await expect(popover).toBeVisible()
    await page.getByTestId("popover-done").click()
    await expect(page.getByTestId("popover")).toHaveCount(0)
    await expect(page.getByTestId("messages-last")).toHaveText("Last: Generated")

    // Escape closes it too
    await trigger.click()
    await expect(page.getByTestId("popover")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("popover")).toHaveCount(0)
  })

  test(`a long press shows a tooltip, which hides by itself (${platform})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    const button = page.getByTestId("tooltip-button")
    // The content describes the trigger
    await expect(button).toHaveAccessibleDescription("Copy to clipboard")
    await longPress(page, button)
    const tooltip = page.getByTestId("tooltip-icon").getByRole("tooltip")
    await expect(tooltip).toHaveText("Copy to clipboard")
    const triggerBox = (await button.boundingBox())!
    const panel = (await tooltip.boundingBox())!
    expect(panel.y + panel.height).toBeLessThanOrEqual(triggerBox.y)
    await expect(page.getByTestId("tooltip-icon")).toHaveCount(0, { timeout: 3000 })

    // A tap opens text's tooltip, with the dotted underline while open
    await page.getByTestId("tooltip-trigger").click()
    await expect(page.getByTestId("tooltip-text")).toBeVisible()
    await expectOverlay(page, `messages-tooltip-${platform}-light.png`)
  })

  test(`a copy tooltip copies and says so (${platform})`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    await page.getByTestId("copy-session").click()
    await expect(page.getByTestId("copy-tooltip").getByText("Copied!")).toBeVisible()
    await expect(page.getByTestId("messages-last")).toHaveText("Last: Copied")
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("sess_12345abcdefg")
  })

  test(`a separator marks a grouping, links go where they say (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "messages" })
    const separator = page.getByTestId("separator-semantic")
    await expect(separator).toHaveAttribute("role", "separator")
    await expect(separator).toHaveAttribute("aria-orientation", "horizontal")
    await expect(page.getByRole("separator")).toHaveCount(1)

    const external = page.getByTestId("link-external")
    await expect(external).toHaveAttribute("href", "https://example.com")
    await expect(external).toHaveAttribute("target", "_blank")
    await expect(page.getByRole("link", { name: "responses endpoint" })).toHaveAttribute("href", "#")
    await page.getByRole("button", { name: "contact us" }).click()
    await expect(page.getByTestId("messages-last")).toHaveText("Last: Contact")
  })
}
