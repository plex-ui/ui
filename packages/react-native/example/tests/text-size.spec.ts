import { expect, test, type Locator, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

// ThemeProvider `textScale`: the kit's text at an iOS Dynamic Type size (in proportion, React Native's factors) or an
// Android font scale (Android 14's curve), a button with words grown by its line's growth, a bar's words at their size

const type = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return { size: parseFloat(style.fontSize), line: parseFloat(style.lineHeight) }
  })
const heightOf = (locator: Locator) => locator.evaluate((element) => element.getBoundingClientRect().height)
// The button a label stands in: the nearest box with the button's role
const buttonOf = (label: Locator) => label.locator("xpath=ancestor::*[@role='button'][1]")

async function measure(page: Page, platform: "ios" | "android", text: string | undefined) {
  await openGallery(page, { platform, scheme: "light", screen: "buttons", text })
  const label = page.getByText("Continue", { exact: true }).first()
  return { label: await type(label), button: await heightOf(buttonOf(label)), header: await type(page.getByText("Plex UI", { exact: true })) }
}

test("iOS: text grows in proportion to the Dynamic Type size, a button by its line's growth, the gallery's header at its own", async ({ page }) => {
  const base = await measure(page, "ios", undefined)
  const large = await measure(page, "ios", "accessibility2")
  expect(large.label.size).toBeCloseTo(base.label.size * 2.143, 1)
  expect(large.label.line).toBeCloseTo(base.label.line * 2.143, 1)
  expect(large.button).toBeCloseTo(base.button + base.label.line * 1.143, 0)
  // The gallery's own header keeps the default size
  expect(large.header).toEqual(base.header)
})

test("Android: text grows by Android 14's curve, large text less than small, a button by its line's growth", async ({ page }) => {
  const base = await measure(page, "android", undefined)
  const large = await measure(page, "android", "2")
  // At 200%: 14sp draws 26dp, a line of 20 draws 34 (FontScaleConverterFactory)
  expect(base.label).toEqual({ size: 14, line: 20 })
  expect(large.label).toEqual({ size: 26, line: 34 })
  expect(large.button).toBeCloseTo(base.button + 14, 0)
})

test("a bar's words keep their size at any text size, a large title grows (iOS)", async ({ page }) => {
  const sizes = async (text: string | undefined) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "bars", text })
    return { inline: await type(page.getByText("Inbox", { exact: true }).first()), large: await type(page.getByText("Notes", { exact: true }).first()) }
  }
  const base = await sizes(undefined)
  const large = await sizes("accessibility2")
  expect(large.inline).toEqual(base.inline)
  expect(large.large.size).toBeCloseTo(base.large.size * 2.143, 1)
})

test("a field's words grow with the text size, and the field by their line's growth", async ({ page }) => {
  const field = async (platform: "ios" | "android", text: string | undefined) => {
    await openGallery(page, { platform, scheme: "light", screen: "fields", text })
    const input = page.getByPlaceholder("Full name").first()
    return { type: await type(input), box: await heightOf(input.locator("xpath=..")) }
  }
  const base = await field("ios", undefined)
  const large = await field("ios", "xxxLarge")
  expect(large.type.size).toBeCloseTo(base.type.size * 1.353, 1)
  expect(large.box - base.box).toBeCloseTo(base.type.line * 0.353, 0)
  // Android at 130%: the outlined field's 16sp, between 14 (18.8dp) and 18 (21.6dp) on the curve, draws 20.2, its line
  // of 20 draws 23.6
  const androidBase = await field("android", undefined)
  const androidLarge = await field("android", "1.3")
  expect(androidBase.type).toEqual({ size: 16, line: 20 })
  expect(androidLarge.type.size).toBeCloseTo(20.2, 1)
  expect(androidLarge.type.line).toBeCloseTo(23.6, 1)
})

test("a section's room is among the kit's lengths, by the names SectionHeading reads on each platform", async ({ page }) => {
  for (const platform of ["ios", "android"] as const) {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await expect(page.getByTestId("section-room")).toHaveText("32 12")
  }
})
