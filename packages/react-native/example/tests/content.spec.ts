import { expect, test } from "@playwright/test"
import { openGallery } from "./gallery"

for (const platform of ["ios", "android"] as const) {
  test(`chips toggle and remove, an avatar is a named button (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "content" })
    const open = page.getByRole("checkbox", { name: "Open now" })
    await expect(open).toHaveAttribute("aria-checked", "false")
    await open.click()
    await expect(open).toHaveAttribute("aria-checked", "true")
    await expect(page.getByTestId("chip-value")).toHaveText("Filters: Nearby, Open now")
    await page.getByRole("checkbox", { name: "Nearby" }).click()
    await expect(page.getByTestId("chip-value")).toHaveText("Filters: Open now")
    if (platform === "android") {
      await page.getByRole("button", { name: "Remove Mobile" }).click()
    } else {
      // iOS's token: no cross; a first press selects the chip, a second removes it, and Delete removes a focused one
      const mobile = page.getByRole("button", { name: "Mobile", exact: true })
      const plex = page.getByTestId("screen-content").getByRole("button", { name: "Plex", exact: true })
      await mobile.click()
      await expect(mobile).toHaveAttribute("aria-pressed", "true")
      // Choosing another token lets the first go: its next press chooses it again, not removes it
      await plex.click()
      await expect(mobile).toHaveAttribute("aria-pressed", "false")
      await mobile.click()
      await expect(page.getByText("Mobile", { exact: true })).toHaveCount(1)
      await mobile.click()
      const design = page.getByRole("button", { name: "Design", exact: true })
      await design.focus()
      await page.keyboard.press("Backspace")
      await expect(design).toHaveCount(0)
    }
    await expect(page.getByText("Mobile", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Grace Hopper" })).toBeVisible()
    await expect(page.getByRole("img", { name: "Ada" }).first()).toBeVisible()
  })

  test(`a label: one size, a hairline rim, a chevron when it leads somewhere, glass over a color (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "content" })
    const quiet = page.getByTestId("label-quiet")
    await quiet.scrollIntoViewIfNeeded()
    const geometry = await quiet.evaluate((badge) => {
      const box = badge.getBoundingClientRect()
      const text = [...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "Last seen today")!
      const style = getComputedStyle(text)
      // The rim: a layer of its own over the edge, so the label keeps its 10 from the ends
      const rim = [...badge.children].map((child) => getComputedStyle(child)).find((child) => child.position === "absolute")
      return {
        height: box.height,
        start: text.getBoundingClientRect().left - box.left,
        // Medium: a weight, or the face's Medium family where the fonts come one per weight
        font: `${style.fontSize}/${style.lineHeight} ${style.fontWeight === "510" || /medium/i.test(style.fontFamily) ? "medium" : style.fontWeight}`,
        fill: getComputedStyle(badge).backgroundColor,
        // A 0.5 line; a browser that snaps lines to whole pixels draws it 1 wide (the headless one here)
        rim: rim ? `${rim.borderTopWidth === "1px" ? "0.5px" : rim.borderTopWidth} ${rim.borderTopColor}` : null,
        radius: parseFloat(getComputedStyle(badge).borderTopLeftRadius),
      }
    })
    expect(geometry.height).toBe(24)
    expect(geometry.start).toBe(10)
    expect(geometry.font).toBe("13px/18px medium")
    expect(geometry.fill).toBe("rgba(118, 118, 128, 0.12)")
    expect(geometry.rim).toBe("0.5px rgba(0, 0, 0, 0.08)")
    expect(geometry.radius).toBeGreaterThan(100)

    // A label that leads somewhere is a button named by its label, its chevron after it
    const press = page.getByRole("button", { name: "72% complete" })
    await expect(press).toHaveAttribute("data-testid", "label-press")
    const ends = await press.evaluate((badge) => {
      const box = badge.getBoundingClientRect()
      const svg = badge.querySelector("svg")!.getBoundingClientRect()
      const text = [...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "72% complete")!.getBoundingClientRect()
      // The glyph's ink starts a third into its box: 4 after the label
      return { gap: Math.round((svg.left + svg.width / 3 - text.right) * 10) / 10, height: box.height }
    })
    expect(ends).toEqual({ gap: 4, height: 24 })
    await press.click()
    await expect(page.getByTestId("label-value")).toHaveText("Opened: profile")

    // Over a color: the quiet label on glass (iOS's, or Android's bar-circle glass), its fill see-through
    const glass = page.getByTestId("label-glass")
    const glassLook = await glass.evaluate((badge) => {
      const layer = [...badge.children].map((child) => getComputedStyle(child)).find((child) => child.position === "absolute")
      return { fill: getComputedStyle(badge).backgroundColor, layer: layer != null, text: getComputedStyle([...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "2 km away")!).color }
    })
    expect(glassLook.fill).toBe("rgba(0, 0, 0, 0)")
    expect(glassLook.layer).toBe(true)
    // Clear glass: the kit's #f5f5f5 label in both themes
    const clearText = await page.getByTestId("label-clear").evaluate((badge) => getComputedStyle([...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "1/6")!).color)
    expect(clearText).toBe("rgb(245, 245, 245)")
  })

  test(`a list row opens, a slider and a page control move (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "lists" })
    await page.getByRole("button", { name: "Language, English" }).click()
    await expect(page.getByTestId("list-value")).toHaveText("Opened: language")
    // A disabled row does not open
    await page.getByRole("button", { name: "Screen Time" }).click({ force: true })
    await expect(page.getByTestId("list-value")).toHaveText("Opened: language")
    await page.getByRole("button", { name: "Sunset over the hills, Sintra" }).click()
    await expect(page.getByTestId("list-value")).toHaveText("Opened: photo card")

    const volume = page.getByRole("slider", { name: "Volume" })
    await expect(volume).toHaveAttribute("aria-valuenow", "60")
    await volume.focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 62, brightness: 30")
    await page.keyboard.press("End")
    await expect(volume).toHaveAttribute("aria-valuenow", "100")
    // A press on the track takes the value under it; the step of 10 rounds it
    const brightness = page.getByTestId("slider-brightness")
    const track = page.getByRole("slider", { name: "Brightness" })
    await track.scrollIntoViewIfNeeded()
    const box = (await track.boundingBox())!
    await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2)
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 100, brightness: 100")
    await expect(brightness).toBeVisible()

    const pages = page.getByTestId("pages-four")
    await pages.scrollIntoViewIfNeeded()
    const dots = (await pages.boundingBox())!
    // A tap on the trailing side of the current (first) dot shows the next page
    await page.mouse.click(dots.x + dots.width - 6, dots.y + dots.height / 2)
    await expect(page.getByTestId("pages-value")).toHaveText("Page 2 of 4")
    await pages.focus()
    await page.keyboard.press("End")
    await expect(page.getByTestId("pages-value")).toHaveText("Page 4 of 4")
    await expect(pages).toHaveAttribute("aria-valuetext", "Page 4 of 4")

    // A fractional position: at 1.5 the second and third marks are each halfway between a dot and the pill, their
    // length together that of a dot and the pill at 1, and the rest stay dots
    const length = async (id: string, index: number) => (await page.getByTestId(`${id}-mark-${index}`).boundingBox())!.width
    const dot = await length("pages-whole", 0)
    const pill = await length("pages-whole", 1)
    expect(pill).toBeGreaterThan(dot * 2)
    const second = await length("pages-half", 1)
    const third = await length("pages-half", 2)
    expect(second).toBeCloseTo((dot + pill) / 2, 1)
    expect(third).toBeCloseTo((dot + pill) / 2, 1)
    expect(second + third).toBeCloseTo(dot + pill, 1)
    expect(await length("pages-half", 0)).toBeCloseTo(dot, 1)
    expect(await length("pages-half", 3)).toBeCloseTo(dot, 1)
    const half = (await page.getByTestId("pages-half").boundingBox())!.width
    const whole = (await page.getByTestId("pages-whole").boundingBox())!.width
    expect(half).toBeCloseTo(whole, 1)
  })

  test(`a range, marks, a reset and a vertical slider (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "lists" })
    const more = page.getByTestId("slider-more-value")
    // Each thumb of a range is a slider of its own, named Minimum and Maximum as Radix names the web's
    const low = page.getByRole("slider", { name: "Price Minimum" })
    const high = page.getByRole("slider", { name: "Price Maximum" })
    await expect(low).toHaveAttribute("aria-valuetext", "$100")
    await low.focus()
    await page.keyboard.press("ArrowRight")
    await expect(more).toContainText("Price: 110–300")
    // A thumb stops minStepsBetweenThumbs (5 x 10) short of the other
    await page.keyboard.press("End")
    await expect(more).toContainText("Price: 250–300")
    await high.focus()
    await page.keyboard.press("Home")
    await expect(more).toContainText("Price: 250–300")
    // A press on the track moves the nearest thumb
    const track = low.locator("..")
    await track.scrollIntoViewIfNeeded()
    const box = (await track.boundingBox())!
    await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2)
    await expect(more).toContainText("Price: 250–500")
    // The pressed thumb takes the focus, so the arrows go on moving it
    await expect(high).toBeFocused()
    await page.mouse.click(box.x + 2, box.y + box.height / 2)
    await expect(more).toContainText("Price: 0–500")
    await expect(low).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await expect(more).toContainText("Price: 10–500")

    // The marks stand under the track
    // On Android a hidden accent copy of each mark blends in as a thumb nears it: the first copy is the one a screen
    // reader reads
    for (const mark of ["Small", "Default", "Large"]) await expect(page.getByText(mark, { exact: true }).first()).toBeVisible()

    // The reset shows once the value leaves it, and brings it back
    const reset = page.getByRole("button", { name: "Reset to default" })
    await expect(reset).toHaveCount(0)
    const volume = page.getByRole("slider", { name: "Volume" })
    await volume.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 59, brightness: 30")
    await reset.click()
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 60, brightness: 30")
    await expect(reset).toHaveCount(0)

    // A vertical slider runs from the bottom up
    const bass = page.getByRole("slider", { name: "Bass" })
    await expect(bass).toHaveAttribute("aria-orientation", "vertical")
    await expect(low).toHaveAttribute("aria-orientation", "horizontal")
    await bass.scrollIntoViewIfNeeded()
    await bass.focus()
    await page.keyboard.press("ArrowUp")
    await expect(more).toContainText("bass: 41")
    const column = (await bass.boundingBox())!
    await page.mouse.click(column.x + column.width / 2, column.y + 2)
    await expect(more).toContainText("bass: 100")
    await page.mouse.click(column.x + column.width / 2, column.y + column.height - 2)
    await expect(more).toContainText("bass: 0")
  })
}

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true })

  test("a tap on a range slider focuses the thumb it moved", async ({ page }) => {
    await openGallery(page, { platform: "android", scheme: "light", screen: "lists" })
    const more = page.getByTestId("slider-more-value")
    const low = page.getByRole("slider", { name: "Price Minimum" })
    const high = page.getByRole("slider", { name: "Price Maximum" })
    const track = low.locator("..")
    await track.scrollIntoViewIfNeeded()
    const box = (await track.boundingBox())!
    // A tap's emulated mouse events come after the touch ends; the focus the release gave stays
    await page.touchscreen.tap(box.x + box.width - 2, box.y + box.height / 2)
    await expect(more).toContainText("Price: 100–500")
    await expect(high).toBeFocused()
    await page.keyboard.press("ArrowLeft")
    await expect(more).toContainText("Price: 100–490")
  })
})
