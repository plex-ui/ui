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

  test(`a group in clear glass takes the clear glass, its items its label and no glass of their own (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const layers = (id: string) =>
      page.getByTestId(id).evaluate((element) =>
        [element, ...element.querySelectorAll("*")].map((node) => {
          const style = getComputedStyle(node)
          return `${style.backdropFilter || style.getPropertyValue("-webkit-backdrop-filter")} ${style.backgroundColor}`
        }),
      )
    expect((await layers("group-clear")).some((layer) => layer.includes("blur(4px)") && layer.includes("rgba(153, 153, 153, 0.17)"))).toBe(true)
    expect((await layers("group-clear-share")).some((layer) => layer.includes("blur("))).toBe(false)
    const label = await page.getByTestId("group-clear").getByText("3 of 10").evaluate((element) => getComputedStyle(element).color)
    expect(label).toBe("rgb(245, 245, 245)")
    const glyph = await page.getByTestId("group-clear-share").evaluate((element) => element.querySelector("path")?.getAttribute("fill"))
    expect(glyph?.toLowerCase()).toBe("#f5f5f5")
    // Selected, it keeps the clear label over a fill of it
    const selected = await page.getByTestId("group-clear-selected").evaluate((element) => ({
      fill: element.querySelector("path")?.getAttribute("fill")?.toLowerCase(),
      background: getComputedStyle(element).backgroundColor,
    }))
    expect(selected.fill).toBe("#f5f5f5")
    expect(selected.background).toBe("rgba(245, 245, 245, 0.16)")
  })

  test(`a bar's middle button gives way to its edges and cuts its label (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const [close, middle, confirm] = await Promise.all(["narrow-close", "narrow-middle", "narrow-confirm"].map((id) => box(page, id)))
    expect(middle.left).toBeGreaterThanOrEqual(close.right)
    expect(middle.right).toBeLessThanOrEqual(confirm.left)
    // One line, cut with an ellipsis
    const label = await page.getByTestId("narrow-middle").getByText(/^Configurar/).evaluate((element) => ({
      cut: element.scrollWidth > element.clientWidth,
      overflow: getComputedStyle(element).textOverflow,
      height: element.getBoundingClientRect().height,
    }))
    expect(label.cut).toBe(true)
    expect(label.overflow).toBe("ellipsis")
    expect(label.height).toBeLessThan(30)
  })

  test(`a word in a sheet's bar leaves the title in the bar's middle (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-select-sheet").click()
    const sheet = page.getByTestId("select-sheet")
    await expect(sheet.getByTestId("select-all")).toBeVisible()
    await expect.poll(async () => {
      const [frame, title] = await Promise.all([
        sheet.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
        sheet.getByText("Albums", { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
      ])
      return Math.round(Math.abs(title.left + title.width / 2 - (frame.left + frame.width / 2)))
    }).toBeLessThanOrEqual(1)
  })
}

test("an app on Material 3's switch takes its 52x32 track on Android, the compact one by default", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const sizes = await page.getByTestId("switch-m3").evaluate((element) =>
    [element, ...element.querySelectorAll("*")].map((node) => {
      const rect = node.getBoundingClientRect()
      return `${Math.round(rect.width)}x${Math.round(rect.height)}`
    }),
  )
  expect(sizes).toContain("52x32")
})

test("a held switch row holds its Material 3 switch: the 28dp handle", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const row = page.getByTestId("switch-row-m3")
  const handles = () =>
    row.evaluate((element) =>
      [...element.querySelectorAll("*")].filter((node) => {
        const rect = node.getBoundingClientRect()
        return Math.round(rect.width) === 28 && Math.round(rect.height) === 28 && getComputedStyle(node).backgroundColor !== "rgba(0, 0, 0, 0)"
      }).length,
    )
  expect(await handles()).toBe(0)
  await row.scrollIntoViewIfNeeded()
  const frame = (await row.boundingBox())!
  await page.mouse.move(frame.x + 40, frame.y + frame.height / 2)
  await page.mouse.down()
  await expect.poll(handles).toBe(1)
  await page.mouse.up()
  await expect.poll(handles).toBe(0)
})

test("a primary Material 3 switch keeps its handle readable on its track at night", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "dark", screen: "probes" })
  const colors = await page.getByTestId("switch-m3-primary").evaluate((element) => {
    const of = (w: number, h: number) =>
      [element, ...element.querySelectorAll("*")]
        .filter((node) => {
          const rect = node.getBoundingClientRect()
          return Math.round(rect.width) === w && Math.round(rect.height) === h
        })
        .map((node) => getComputedStyle(node).backgroundColor)
        .find((color) => color !== "rgba(0, 0, 0, 0)") ?? ""
    return [of(52, 32), of(24, 24)]
  })
  const level = (color: string) => {
    const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map(Number)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  expect(colors.every(Boolean), colors.join(" / ")).toBe(true)
  expect(Math.abs(level(colors[0]) - level(colors[1])), colors.join(" / ")).toBeGreaterThan(120)
})

for (const platform of ["ios", "android"] as const) {
  test(`a typed digit moves the focus to the next empty cell (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "fields" })
    const cells = page.getByTestId("otp-code").locator("input")
    const filled = await cells.evaluateAll((inputs) => (inputs as HTMLInputElement[]).map((input) => input.value !== ""))
    await cells.first().click()
    await page.keyboard.type("1")
    const next = filled.findIndex((full, at) => at > 0 && !full)
    expect(next).toBeGreaterThan(1)
    await expect.poll(() => cells.evaluateAll((inputs) => inputs.indexOf(document.activeElement as Element))).toBe(next)
  })
}
