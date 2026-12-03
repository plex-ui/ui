import { expect, test, type Page } from "@playwright/test"

const VERIFIED = "Email verified"
const ERROR = "Email could not be verified"
const FIELDS = [
  ["stacked", "Email"],
  ["horizontal", "Backup email"],
  ["row", "Contact email"],
  ["vertical", "Billing email"],
  ["hidden", "Private email"],
  ["render", "Team email"],
  ["text-field", "Work email"],
] as const
const input = (page: Page, id: string) => page.getByTestId(`status-${id}-control`).getByRole("textbox")

async function openStatus(page: Page, platform: "ios" | "android", scheme: "light" | "dark") {
  await page.goto(`/#platform=${platform}&scheme=${scheme}&brand=plex&screen=fields-more&open=field-status`)
  await expect(page.getByTestId("field-status-sample")).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

for (const platform of ["ios", "android"] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`success describes every Field layout and TextField without marking it invalid (${platform}, ${scheme})`, async ({ page }) => {
      await openStatus(page, platform, scheme)
      for (const [id, label] of FIELDS) {
        const control = input(page, id)
        const success = page.getByTestId(`success-${id}`)
        await expect(control).toHaveAccessibleName(label)
        await expect(control).toHaveAccessibleDescription(VERIFIED)
        await expect(control).not.toHaveAttribute("aria-invalid", "true")
        await expect(success).toHaveText(VERIFIED)
        await expect(success.locator("svg")).toHaveCount(1)
        await expect(success.locator("svg")).toHaveAttribute("aria-hidden", "true")
        // Every referenced description exists; generated IDs of separate fields never collide.
        const ids = (await control.getAttribute("aria-describedby"))!.trim().split(/\s+/)
        for (const id of ids) expect(await page.locator("[id]").evaluateAll((nodes, id) => nodes.filter((node) => node.id === id).length, id)).toBe(1)
      }
      const color = await page.getByTestId("status-success-color").evaluate((element) => getComputedStyle(element).color)
      await expect(page.getByTestId("success-stacked").getByText(VERIFIED, { exact: true })).toHaveCSS("color", color)
      await expect(input(page, "text-field")).toHaveAttribute("maxlength", "64")
      await expect(page.getByText("14/64", { exact: true })).toBeVisible()
      await input(page, "text-field").fill("grace@plexui.com")
      await expect(page.getByText("16/64", { exact: true })).toBeVisible()
      await expect(input(page, "text-field")).toHaveAccessibleDescription(VERIFIED)
      await expect(input(page, "footer")).toHaveAccessibleName("Footer email")
      await expect(input(page, "footer")).toHaveAccessibleDescription(VERIFIED)
      await expect(input(page, "footer")).not.toHaveAttribute("aria-invalid", "true")
      await expect(page.getByTestId("success-footer").locator("svg")).toHaveCount(1)
      await expect(page.getByTestId("success-footer").getByText(VERIFIED, { exact: true })).toHaveCSS("color", color)
    })

    test(`errors and an invalid control suppress success, and clearing it removes the description (${platform}, ${scheme})`, async ({ page }) => {
      await openStatus(page, platform, scheme)
      await page.getByTestId("status-error-toggle").click()
      for (const [id] of FIELDS) {
        await expect(input(page, id)).toHaveAttribute("aria-invalid", "true")
        await expect(input(page, id)).toHaveAccessibleDescription(ERROR)
        await expect(page.getByTestId(`success-${id}`)).toHaveCount(0)
      }
      await expect(page.getByTestId("success-footer")).toHaveCount(0)
      await expect(page.getByTestId("status-footer-list").getByText(ERROR, { exact: true })).toBeVisible()
      await expect(input(page, "footer")).toHaveAttribute("aria-invalid", "true")
      await expect(input(page, "footer")).not.toHaveAttribute("aria-describedby")
      await page.getByTestId("status-error-toggle").click()
      await expect(input(page, "stacked")).toHaveAccessibleDescription(VERIFIED)
      await expect(input(page, "footer")).toHaveAccessibleDescription(VERIFIED)
      await page.getByTestId("status-invalid-toggle").click()
      for (const [id] of FIELDS.filter(([id]) => id !== "render")) {
        await expect(input(page, id)).toHaveAttribute("aria-invalid", "true")
        await expect(page.getByTestId(`success-${id}`)).toHaveCount(0)
        await expect(input(page, id)).toHaveAccessibleDescription("")
      }
      await page.getByTestId("status-invalid-toggle").click()
      await page.getByTestId("status-toggle").click()
      for (const [id] of FIELDS) {
        await expect(page.getByTestId(`success-${id}`)).toHaveCount(0)
        await expect(input(page, id)).toHaveAccessibleDescription("")
        await expect(input(page, id)).not.toHaveAttribute("aria-describedby")
        await expect(input(page, id)).not.toHaveAttribute("aria-invalid", "true")
      }
      await expect(page.getByTestId("success-footer")).toHaveCount(0)
      await expect(input(page, "footer")).toHaveAccessibleDescription("")
      await expect(input(page, "footer")).not.toHaveAttribute("aria-describedby")
      await page.getByTestId("status-toggle").click()
      await expect(input(page, "row")).toHaveAccessibleDescription(VERIFIED)
    })

    test(`success preserves caller descriptions and hints, reads its tokens and wraps its message (${platform}, ${scheme})`, async ({ page }) => {
      await openStatus(page, platform, scheme)
      await expect(input(page, "preserved")).toHaveAccessibleName("Saved email")
      await expect(input(page, "row-preserved")).toHaveAccessibleName("Saved contact email")
      for (const id of ["preserved", "row-preserved", "text-field-preserved"]) {
        await expect(input(page, id)).toHaveAccessibleDescription(`Managed by your profile ${VERIFIED}`)
        expect((await input(page, id).getAttribute("aria-describedby"))!.split(/\s+/)).toContain("field-status-help")
      }
      await expect(page.getByTestId("status-preserved-hint")).toHaveText("Choose an address you can access")
      await expect(page.getByTestId("status-row-preserved-hint")).toHaveText("Choose an address you can access")
      await page.getByTestId("status-toggle").click()
      for (const id of ["preserved", "row-preserved", "text-field-preserved"]) {
        await expect(input(page, id)).toHaveAccessibleDescription("Managed by your profile")
        await expect(input(page, id)).toHaveAttribute("aria-describedby", "field-status-help")
      }
      await expect(page.getByTestId("status-preserved-hint")).toHaveText("Choose an address you can access")
      await expect(page.getByTestId("status-row-preserved-hint")).toHaveText("Choose an address you can access")

      const tokenStatus = page.getByTestId("success-tokens")
      const words = tokenStatus.getByText("Token status", { exact: true })
      await expect(words).toHaveCSS("color", "rgb(23, 92, 211)")
      await expect(words).toHaveCSS("font-size", "19px")
      await expect(words).toHaveCSS("line-height", "28px")
      const geometry = await tokenStatus.evaluate((element) => {
        const icon = element.querySelector("svg")!
        const text = [...element.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "Token status")!
        const glyph = icon.getBoundingClientRect()
        const words = text.getBoundingClientRect()
        const path = icon.querySelector("path")!
        return { width: glyph.width, height: glyph.height, gap: words.left - glyph.right, iconColor: getComputedStyle(path).fill }
      })
      expect(geometry).toEqual({ width: 20, height: 20, gap: 9, iconColor: "rgb(23, 92, 211)" })

      const long = page.getByTestId("success-long")
      await long.scrollIntoViewIfNeeded()
      const wrap = await long.evaluate((element) => {
        const text = [...element.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent?.startsWith("Your email address"))!
        const row = element.getBoundingClientRect()
        const words = text.getBoundingClientRect()
        const glyph = element.querySelector("svg")!.getBoundingClientRect()
        return { line: parseFloat(getComputedStyle(text).lineHeight), height: words.height, textEnd: words.right, rowEnd: row.right, firstLineCenter: words.top + parseFloat(getComputedStyle(text).lineHeight) / 2, iconCenter: glyph.top + glyph.height / 2, overflow: element.scrollWidth - element.clientWidth }
      })
      expect(wrap.height).toBeGreaterThan(wrap.line * 2)
      expect(wrap.textEnd).toBeLessThanOrEqual(wrap.rowEnd + 0.5)
      expect(wrap.overflow).toBeLessThanOrEqual(1)
      expect(wrap.iconCenter).toBeCloseTo(wrap.firstLineCenter, 0)
    })
  }
}
