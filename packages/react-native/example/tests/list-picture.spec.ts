import { expect, test } from "@playwright/test"
import { openGallery } from "./gallery"

// A row with a picture taller than the symbol (a 40 photo) is its full height from its first frame: a sheet sized by
// its content does not grow on the second frame. Android's is Telegram's 64 row with a picture
for (const [platform, height] of [["ios", 60], ["android", 64]] as const) {
  test(`a photo row is ${height} from its first frame (${platform})`, async ({ page }) => {
    await page.addInitScript(() => {
      const heights: number[] = []
      ;(window as unknown as { __rowHeights: number[] }).__rowHeights = heights
      const tick = () => {
        const row = document.querySelector('[data-testid="row-photo"]')
        if (row) heights.push(Math.round(row.getBoundingClientRect().height))
        if (heights.length < 30) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await openGallery(page, { platform, scheme: "light", screen: "lists" })
    await expect.poll(() => page.evaluate(() => (window as unknown as { __rowHeights: number[] }).__rowHeights.length)).toBeGreaterThanOrEqual(30)
    const heights = await page.evaluate(() => (window as unknown as { __rowHeights: number[] }).__rowHeights)
    expect(new Set(heights)).toEqual(new Set([height]))
  })
}

/** A row's parts from the list's card: the circle, the picture and the label, and how a screen reader finds it. */
async function selectRow(page: import("@playwright/test").Page, testID: string) {
  return page.getByTestId(testID).evaluate((row) => {
    const card = row.getBoundingClientRect()
    const box = (element: Element | null | undefined) => {
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { x: +(rect.x - card.x).toFixed(2), width: +rect.width.toFixed(2), middle: +(rect.y + rect.height / 2 - card.y).toFixed(2) }
    }
    const checkbox = row.querySelector('[role="checkbox"]')
    const circle = Array.from(row.querySelectorAll("div")).find((element) => {
      const rect = element.getBoundingClientRect()
      return Math.abs(rect.width - 22) < 0.3 && Math.abs(rect.height - 22) < 0.3 && getComputedStyle(element).borderRadius !== "0px"
    })
    const picture = Array.from(row.querySelectorAll("div")).find((element) => {
      const rect = element.getBoundingClientRect()
      return Math.abs(rect.width - 40) < 0.3 && Math.abs(rect.height - 40) < 0.3
    })
    const label = Array.from(row.querySelectorAll("div")).find((element) => element.children.length === 0 && /^[A-Z][a-z]+ [A-Z]/.test(element.textContent ?? ""))
    return {
      height: card.height,
      circle: box(circle),
      picture: box(picture),
      label: box(label),
      checkbox: checkbox ? { name: checkbox.getAttribute("aria-label"), checked: checkbox.getAttribute("aria-checked") } : null,
      rowRole: row.getAttribute("role"),
      rowFocus: row.getAttribute("tabindex"),
    }
  })
}

test("iOS: a row to pick from leads with the selection circle at the inset, its picture 18.67 after it, as a list in edit mode", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "lists" })
  const mia = await selectRow(page, "row-select-mia")
  const anna = await selectRow(page, "row-select-anna")
  // The 22 circle at the row's inset (20), the content 40.67 further in: the picture at 60.67, the text 14 after it
  expect(anna.circle!.x).toBeCloseTo(20, 1)
  expect(anna.picture!.x).toBeCloseTo(60.67, 1)
  expect(anna.picture!.x - (anna.circle!.x + anna.circle!.width)).toBeCloseTo(18.67, 1)
  expect(anna.label!.x).toBeCloseTo(60.67 + 40 + 14, 1)
  expect(anna.circle!.middle).toBeCloseTo(anna.picture!.middle, 1)
  expect(anna.height).toBeCloseTo(60, 1)
  // One element for a screen reader: the checkbox, named by the row, checked while picked; the row itself is no stop
  expect(mia.checkbox).toEqual({ name: "Mia Chen", checked: "true" })
  expect(anna.checkbox).toEqual({ name: "Anna Berg", checked: "false" })
  expect(anna.rowRole).not.toBe("button")
  // A press anywhere on the row picks it, a second unpicks it
  await page.getByTestId("row-select-anna").getByText("Anna Berg").click()
  await expect(page.getByTestId("list-picked")).toHaveText("Picked: Mia Chen, Anna Berg")
  await expect(page.getByRole("checkbox", { name: "Anna Berg" })).toHaveAttribute("aria-checked", "true")
  await page.getByTestId("row-select-mia").click()
  await expect(page.getByTestId("list-picked")).toHaveText("Picked: Anna Berg")
  // A row with a menu of its own is picked, not its menu opened; a disabled row and its box take no press
  await page.getByTestId("row-select-sam").getByText("Sam Rivera").click()
  await expect(page.getByTestId("list-picked")).toHaveText("Picked: Anna Berg, Sam Rivera")
  await expect(page.getByRole("menuitem", { name: "Message" })).toHaveCount(0)
  const leo = page.getByRole("checkbox", { name: "Leo Martin" })
  await expect(leo).toHaveAttribute("aria-disabled", "true")
  await leo.click({ force: true })
  await page.getByTestId("row-select-leo").click({ force: true })
  await expect(page.getByTestId("list-picked")).toHaveText("Picked: Anna Berg, Sam Rivera")
})

test("Android: a row to pick from keeps Material's checkbox at its end, and the row toggles it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "lists" })
  const anna = await selectRow(page, "row-select-anna")
  // The picture on the text line, 20 in (the owner's one vertical), the checkbox after the label at the row's end
  expect(anna.picture!.x).toBeCloseTo(20, 0)
  // The words 14 past the 40 picture, Telegram's choice row's gap
  expect(anna.label!.x).toBeCloseTo(20 + 40 + 14, 0)
  const end = await page.getByRole("checkbox", { name: "Anna Berg" }).evaluate((box) => box.getBoundingClientRect().right - box.closest('[data-testid="row-select-anna"]')!.getBoundingClientRect().right)
  expect(end).toBeGreaterThan(-24)
  expect(anna.checkbox).toEqual({ name: "Anna Berg", checked: "false" })
  await page.getByTestId("row-select-anna").getByText("Anna Berg").click()
  await expect(page.getByTestId("list-picked")).toHaveText("Picked: Mia Chen, Anna Berg")
})
