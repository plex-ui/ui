import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

const box = (page: Page, id: string) => page.getByTestId(id).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)

/**
 * iOS 27.2's Form, measured on the simulator: a view outside a Section is a section of its own, 35 from its neighbors
 * (less a header's 18.67), and the content ends 20 under the last rows, none past a footer. Android: 12, and 16 at the end.
 */
const STACK = {
  ios: { beside: 35, blocks: 10, beforeHeader: 35 - 18.67, endAfterFooter: 0, room: 20 },
  android: { beside: 12, blocks: 10, beforeHeader: 12, endAfterFooter: 16, room: 16 },
}

for (const platform of ["ios", "android"] as const) {
  test(`a ListStack spaces a block beside a section as a section, and ends as a Form (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const want = STACK[platform]
    const [stack, a, note, note2, b, room, roomA] = await Promise.all(
      ["stack", "stack-a", "stack-note", "stack-note-2", "stack-b", "stack-room", "stack-room-a"].map((id) => box(page, id)),
    )
    expect(note.top - a.bottom).toBeCloseTo(want.beside, 0)
    expect(note2.top - note.bottom).toBeCloseTo(want.blocks, 0)
    expect(b.top - note2.bottom).toBeCloseTo(want.beforeHeader, 0)
    expect(stack.bottom - b.bottom).toBeCloseTo(want.endAfterFooter, 0)
    expect(room.bottom - roomA.bottom).toBeCloseTo(want.room, 0)
  })

  test(`a pressable label takes touches ${platform === "ios" ? 44 : 48} tall in a browser (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const badge = await box(page, "badge-press")
    const reach = ((platform === "ios" ? 44 : 48) - badge.height) / 2
    const x = badge.left + badge.width / 2
    // Inside the reach, above and under the capsule: a press each
    await page.mouse.click(x, badge.top - reach + 2)
    await page.mouse.click(x, badge.bottom + reach - 2)
    await expect(page.getByTestId("badge-presses")).toHaveText("Pressed 2")
    // Past it: none
    await page.mouse.click(x, badge.top - reach - 3)
    await expect(page.getByTestId("badge-presses")).toHaveText("Pressed 2")
  })

  test(`a close in a bar and a label take the clear glass, its light blur in a browser (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const filters = (id: string) =>
      page.getByTestId(id).evaluate((element) =>
        [element, ...element.querySelectorAll("*")].map((node) => {
          const style = getComputedStyle(node)
          return `${style.backdropFilter || style.getPropertyValue("-webkit-backdrop-filter")} ${style.backgroundColor}`
        }),
      )
    for (const id of ["close-clear", "badge-press"]) {
      const layers = await filters(id)
      expect(layers.some((layer) => layer.includes("blur(4px)") && layer.includes("rgba(153, 153, 153, 0.17)")), id).toBe(true)
    }
  })

  test(`a word in a sheet's bar leaves the title in the bar's middle (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-select-sheet").click()
    const sheet = page.getByTestId("select-sheet")
    await expect(sheet.getByTestId("select-all")).toBeVisible()
    await expect.poll(async () => {
      const [frame, title] = await Promise.all([
        sheet.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
        sheet.getByText("Genders", { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
      ])
      return Math.round(Math.abs(title.left + title.width / 2 - (frame.left + frame.width / 2)))
    }).toBeLessThanOrEqual(1)
  })
}
