import { expect, test } from "@playwright/test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { openGallery } from "./gallery"

for (const platform of ["ios", "android"] as const) {
  test(`a switch, a checkbox and a radio group change their values (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "controls" })
    const wifi = page.getByRole("switch", { name: "Wi-Fi" })
    await expect(wifi).toHaveAttribute("aria-checked", "true")
    await wifi.click()
    await expect(wifi).toHaveAttribute("aria-checked", "false")
    await expect(page.getByTestId("switch-value")).toHaveText("Wi-Fi: off")
    // A disabled switch does not move
    const disabled = page.getByRole("switch", { name: "VPN" })
    await disabled.click({ force: true })
    await expect(disabled).toHaveAttribute("aria-checked", "true")

    const terms = page.getByRole("checkbox", { name: "Subscribe to the newsletter" })
    await terms.click()
    await expect(page.getByTestId("checkbox-value")).toHaveText("Newsletter: true")
    await expect(page.getByRole("checkbox", { name: "Select all" })).toHaveAttribute("aria-checked", "mixed")

    const yearly = page.getByRole("radio", { name: "Yearly" })
    await yearly.click()
    await expect(yearly).toHaveAttribute("aria-checked", "true")
    await expect(page.getByRole("radio", { name: "Monthly" })).toHaveAttribute("aria-checked", "false")
    await expect(page.getByTestId("radio-value")).toHaveText("Plan: yearly")
    await page.getByRole("radio", { name: "Lifetime" }).click({ force: true })
    await expect(page.getByTestId("radio-value")).toHaveText("Plan: yearly")
  })

  test(`a field clears, shows its error and a select chooses an option (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "fields" })
    const search = page.getByRole("searchbox", { name: "Search" })
    await expect(search).toHaveValue("Coffee")
    await page.getByRole("button", { name: "Clear", exact: true }).first().click()
    await expect(search).toHaveValue("")
    await search.fill("Tea")
    await expect(search).toHaveValue("Tea")

    const email = page.getByRole("textbox", { name: "Email" })
    await expect(email).toHaveAttribute("aria-invalid", "true")
    // (on Android the error's words stand in the label's place: the drawn ones, after the hidden copy sizing the line's cut)
    await expect(page.getByText("Enter a full address").last()).toBeVisible()
    await email.fill("hello@plexui.com")
    await expect(page.getByText("Enter a full address")).toHaveCount(0)

    await page.getByTestId("select-country").click()
    const menu = page.getByTestId("select-country-menu")
    await expect(menu.getByRole("menuitemradio", { name: "United Kingdom" })).toBeVisible()
    await menu.getByRole("menuitemradio", { name: "Germany" }).click()
    await expect(page.getByTestId("select-value")).toHaveText("Country or region: Germany")
    await expect(page.getByTestId("select-country-menu")).toHaveCount(0)
  })
}

test("the keyboard of the web: Space toggles a switch and a checkbox, the arrows choose a radio", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "controls" })
  const wifi = page.getByRole("switch", { name: "Wi-Fi" })
  await wifi.focus()
  await page.keyboard.press("Space")
  await expect(page.getByTestId("switch-value")).toHaveText("Wi-Fi: off")
  await page.getByRole("checkbox", { name: "Subscribe to the newsletter" }).focus()
  await page.keyboard.press("Space")
  await expect(page.getByTestId("checkbox-value")).toHaveText("Newsletter: true")
  // One radio in the tab order, the chosen one; the arrows move and choose, past the disabled one
  await expect(page.getByRole("radio", { name: "Yearly" })).toHaveAttribute("tabindex", "-1")
  await page.getByRole("radio", { name: "Monthly" }).focus()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByTestId("radio-value")).toHaveText("Plan: yearly")
  await expect(page.getByRole("radio", { name: "Yearly" })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByTestId("radio-value")).toHaveText("Plan: monthly")
  // A description is read with its control
  await expect(page.getByRole("radio", { name: "Monthly" })).toHaveAccessibleDescription("$4.99 a month")
})

// Android's outlined field at rest (owner's review, 26.11): its line is Material 3's `outline` and its label
// `onSurfaceVariant`, so the field reads on its surface. The line needs 3:1 (a control's boundary, WCAG 1.4.11), the
// label 4.5:1 (text), empty (the label on the line's middle) and filled (the label floating on the top line).
for (const scheme of ["light", "dark"] as const) {
  test(`Android's outlined field: its idle line and its label read on the surface (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "fields-more" })
    for (const [name, label] of [["Email address", "empty"], ["Password", "filled"]] as const) {
      const field = page.getByLabel(name, { exact: true })
      const contrast = await field.evaluate((input, labelText) => {
        const rgb = (css: string) => (css.match(/[\d.]+/g) ?? []).map(Number)
        const lum = ([r, g, b]: number[]) => [r, g, b].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
          .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
        const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
        // The field's box: the nearest ancestor that holds the outlined frame and the label
        let box: Element | null = input
        let frame: Element | undefined
        let tag: Element | undefined
        while (box && !(frame && tag)) {
          box = box.parentElement
          if (!box) break
          const all = Array.from(box.querySelectorAll("*"))
          frame = all.find((e) => { const s = getComputedStyle(e); return s.borderTopStyle === "solid" && parseFloat(s.borderTopWidth) > 0 && rgb(s.borderTopColor)[3] !== 0 })
          // The label as drawn, not a hidden copy that sizes the field
          tag = all.find((e) => e.childElementCount === 0 && e.textContent === labelText && e !== input && e.checkVisibility({ opacityProperty: true }))
        }
        let surface: Element | null = box
        while (surface && (getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)" || rgb(getComputedStyle(surface).backgroundColor)[3] === 0)) surface = surface.parentElement
        const back = rgb(getComputedStyle(surface ?? document.body).backgroundColor)
        return {
          line: frame ? ratio(rgb(getComputedStyle(frame).borderTopColor), back) : 0,
          label: tag ? ratio(rgb(getComputedStyle(tag).color), back) : 0,
        }
      }, name)
      expect(contrast.line, `${label} field's line`).toBeGreaterThanOrEqual(3)
      expect(contrast.label, `${label} field's label`).toBeGreaterThanOrEqual(4.5)
    }
  })
}

// Android's text field shows its clear button while it has focus and text (Material Components'
// ClearTextEndIconDelegate), not on a field at rest, and draws it as `mtrl_ic_cancel`: a solid circle with the X cut
// out, in onSurfaceVariant (the color of a label at rest)
for (const scheme of ["light", "dark"] as const) {
  test(`Android's text field: its clear button shows with focus and text, filled, in onSurfaceVariant (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "fields" })
    const field = page.getByRole("textbox", { name: "Full name", exact: true })
    // The search field below keeps its own clear button: the field's is the one in its own box
    const clears = page.getByRole("button", { name: "Clear" })
    const others = await clears.count()
    const clear = field.locator('xpath=ancestor::*[.//*[@role="button" and @aria-label="Clear"]][1]//*[@role="button" and @aria-label="Clear"]')
    await field.click()
    await expect(clears).toHaveCount(others)
    await field.pressSequentially("Jane")
    await expect(clears).toHaveCount(others + 1)
    const glyph = await clear.evaluate((button) => {
      const path = button.querySelector("svg path")
      return { d: path?.getAttribute("d") ?? "", fill: path ? getComputedStyle(path).fill : "" }
    })
    // The filled shape: one solid circle (its outer arc only, no inner ring of the outlined `cancel`)
    expect(glyph.d.startsWith("M12 2C6.47 2 2 6.47 2 12")).toBe(true)
    // The resting label of a field is onSurfaceVariant too
    const label = await page.getByLabel("Name", { exact: true }).evaluate((input) => {
      let box: Element | null = input
      while (box && !Array.from(box.querySelectorAll("*")).some((e) => e.childElementCount === 0 && e.textContent === "Name" && e !== input && e.checkVisibility({ opacityProperty: true }))) box = box.parentElement
      const tag = Array.from(box!.querySelectorAll("*")).find((e) => e.childElementCount === 0 && e.textContent === "Name" && e !== input && e.checkVisibility({ opacityProperty: true }))!
      return getComputedStyle(tag).color
    })
    expect(glyph.fill).toBe(label)
    // Away from the field the button goes, the text stays
    await page.getByRole("textbox", { name: "Name", exact: true }).click()
    await expect(clears).toHaveCount(others)
    await expect(field).toHaveValue("Jane")
    // Back in it, the button returns and clears
    await field.click()
    await clear.click()
    await expect(field).toHaveValue("")
    await expect(field).toBeFocused()
    // From the keyboard: Clear focused, Enter clears, the field keeps editing; away from it the button stays gone
    await field.pressSequentially("Ann")
    await clear.focus()
    await expect(clear).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(field).toHaveValue("")
    await expect(field).toBeFocused()
    await field.pressSequentially("Bo")
    await page.getByRole("textbox", { name: "Name", exact: true }).click()
    await expect(clears).toHaveCount(others)
  })
}

// The web kit's Plex Android look draws the same field (android.css): its `--android-outline` and
// `--android-on-surface-variant` are the colors this package draws for the idle line and the label
const androidCss = readFileSync(join(__dirname, "../../../styles/src/styles/android.css"), "utf8")
const webPair = (token: string) => {
  const match = androidCss.match(new RegExp(`${token}: light-dark\\((#[0-9a-f]+), (#[0-9a-f]+)\\)`, "i"))
  if (!match) throw new Error(`${token} not found`)
  const rgb = (hex: string) => {
    const full = hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex
    return `rgb(${[1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16)).join(", ")})`
  }
  return { light: rgb(match[1]), dark: rgb(match[2]) }
}
for (const scheme of ["light", "dark"] as const) {
  test(`the web kit's Android field takes the same outline and label colors (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "fields-more" })
    const drawn = await page.getByLabel("Email address", { exact: true }).evaluate((input) => {
      let box: Element | null = input
      let line = ""
      let label = ""
      while (box && !(line && label)) {
        box = box.parentElement
        if (!box) break
        for (const e of Array.from(box.querySelectorAll("*"))) {
          const s = getComputedStyle(e)
          if (!line && s.borderTopStyle === "solid" && parseFloat(s.borderTopWidth) > 0) line = s.borderTopColor
          if (!label && e.childElementCount === 0 && e.textContent === "Email address" && e.checkVisibility({ opacityProperty: true })) label = s.color
        }
      }
      return { line, label }
    })
    expect(webPair("--android-outline")[scheme]).toBe(drawn.line)
    expect(webPair("--android-on-surface-variant")[scheme]).toBe(drawn.label)
  })
}
