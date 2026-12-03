import { expect, test } from "@playwright/test"
import { openGallery } from "./gallery"

for (const platform of ["ios", "android"] as const) {
  test(`a tab bar selects a tab and names its badge (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "tab-bar" })
    const bar = page.getByTestId("tab-bar-interactive")
    const chats = bar.getByRole("tab", { name: "New, 3" })
    await expect(bar.getByRole("tab", { name: "Home" })).toHaveAttribute("aria-selected", "true")
    await chats.click()
    await expect(chats).toHaveAttribute("aria-selected", "true")
    await expect(page.getByTestId("tab-bar-value")).toHaveText("Selected: new")
    // A disabled tab stays unselected
    const calendar = page.getByRole("tab", { name: "Radio" }).and(page.locator("[aria-disabled=true]"))
    await expect(calendar).toHaveCount(1)
  })
}

test("iOS in Chromium: the tab bar's capsule bends what is under its rim, a lens of its own size after the blur", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "tab-bar" })
  const bar = page.getByTestId("tab-bar-interactive")
  await bar.scrollIntoViewIfNeeded()
  const read = () =>
    bar.evaluate((root) => {
      const glass = [root, ...Array.from(root.querySelectorAll("*"))].find((element) => /blur\(/.test(getComputedStyle(element).backdropFilter))!
      const filter = getComputedStyle(glass).backdropFilter
      const id = /url\("?#([^")]+)"?\)/.exec(filter)?.[1]
      const lens = id ? document.getElementById(id) : null
      const box = glass.getBoundingClientRect()
      return {
        filter,
        id,
        size: [Math.round(box.width), Math.round(box.height)],
        lens: lens ? { width: lens.getAttribute("width"), height: lens.getAttribute("height"), parts: Array.from(lens.children).map((part) => part.tagName) } : null,
      }
    })
  await expect.poll(async () => (await read()).id ?? "", { timeout: 3000 }).toMatch(/^plex-glass-lens-/)
  const glass = await read()
  // After the blur and the tone, so what it brings in from past the edge is as soft as the rest
  expect(glass.filter.indexOf("url(")).toBeGreaterThan(glass.filter.indexOf("blur("))
  // Drawn for the capsule's own size: a map of its displacement read by feDisplacementMap
  expect(glass.id).toBe(`plex-glass-lens-${glass.size[0]}x${glass.size[1]}r${glass.size[1] / 2}`)
  expect(glass.lens).toEqual({ width: String(glass.size[0]), height: String(glass.size[1]), parts: ["feImage", "feDisplacementMap"] })
})

test("Android's bars keep the frost alone; on iOS every glass of the bars bends at its rim", async ({ page }) => {
  const lenses = () => page.evaluate(() => Array.from(document.querySelectorAll("*")).filter((element) => getComputedStyle(element).backdropFilter.includes("url(")).length)
  for (const screen of ["tab-bar", "bars"]) {
    await openGallery(page, { platform: "android", scheme: "light", screen })
    await page.waitForTimeout(500)
    expect(await lenses()).toBe(0)
  }
  // iOS 27.2's glass bends under the rim of its buttons, groups and fields too (ref-app glass-lens)
  await openGallery(page, { platform: "ios", scheme: "light", screen: "bars" })
  await expect.poll(lenses, { timeout: 3000 }).toBeGreaterThan(3)
})

test("iOS's clear glass bends at its rim as well, its lens inset in its wider blur", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const group = page.getByTestId("group-clear")
  const lens = () =>
    group.evaluate((root) => {
      const bent = [root, ...Array.from(root.querySelectorAll("*"))].map((element) => getComputedStyle(element).backdropFilter).find((filter) => filter.includes("url("))
      return bent == null ? null : /plex-glass-lens-(\d+)x(\d+)r[\d.]+i(\d+)/.exec(bent)?.slice(1).map(Number) ?? []
    })
  await expect.poll(lens, { timeout: 3000 }).not.toBeNull()
  // The lens is of the glass's own size, inset in the layer three blur radii wider
  const [width, height, inset] = (await lens())!
  const box = (await group.boundingBox())!
  expect(Math.abs(width - box.width)).toBeLessThanOrEqual(1)
  expect(Math.abs(height - box.height)).toBeLessThanOrEqual(1)
  expect(inset).toBeGreaterThan(0)
})

test("a minimized tab bar shows the selected tab alone and expands on a tap", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "tab-bar" })
  const bar = page.getByTestId("tab-bar-minimized")
  await expect(bar.getByRole("tab")).toHaveCount(2) // the selected tab and the search circle
  const chats = bar.getByRole("tab", { name: "New, 3" })
  expect((await chats.boundingBox())!.width).toBe(40)
  await chats.click()
  await expect(bar.getByRole("tab")).toHaveCount(5)
  // Android's navigation bar does not minimize
  await page.getByTestId("platform-android").click()
  await expect(page.getByTestId("tab-bar-minimized").getByRole("tab")).toHaveCount(5)
})

for (const platform of ["ios", "android"] as const) {
  test(`a prominent tab takes the circle and search joins the tabs (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "tab-bar" })
    const bar = page.getByTestId("tab-bar-both")
    await expect(bar.getByRole("tab")).toHaveCount(5)
    const search = bar.getByRole("tab", { name: "Search" })
    await search.click()
    await expect(search).toHaveAttribute("aria-selected", "true")
    await expect(bar.getByRole("tab", { name: "New playlist" })).toBeVisible()
  })
}

test("a tab bar with an accessory keeps its height when it minimizes", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "tab-bar" })
  const expanded = (await page.getByTestId("tab-bar-accessory").boundingBox())!.height
  const minimized = (await page.getByTestId("tab-bar-accessory-minimized").boundingBox())!.height
  expect(expanded).toBe(151)
  expect(minimized).toBe(expanded)
})

/**
 * Minimized, the accessory stands in the row beside the circles while the bar keeps its height: the fade of the
 * screen's color starts at the row's top, as an expanded bar's at its highest capsule's, and the metrics tell that top.
 * Its curve is whole by the row's foot (over the row's 48, not 12 under it), and expanded comes in over its 60 again.
 */
test("a minimized tab bar with an accessory fades in from its row's top, whole by its foot, and its metrics tell that top", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "tab-bar" })
  await expect(page.getByTestId("tab-bar-accessory-metrics-minimized")).toHaveText("Capsule 48 at 28, accessory 0 0 over it, top 76")
  const bar = page.getByTestId("tab-bar-fade-minimized")
  // From the bar's bottom: where the fade starts and where its curve is whole
  const fade = () =>
    bar.evaluate((element) => {
      const bottom = element.getBoundingClientRect().bottom
      const veil = element.firstElementChild!
      return { top: bottom - veil.getBoundingClientRect().top, whole: bottom - veil.firstElementChild!.getBoundingClientRect().bottom }
    })
  const minimized = await fade()
  expect(minimized.top).toBeCloseTo(76, 0)
  expect(minimized.whole).toBeCloseTo(28, 0)
  await bar.getByRole("tab").first().click()
  await expect(bar.getByRole("tab")).toHaveCount(5)
  await expect.poll(async () => Math.round((await fade()).top - (await fade()).whole)).toBe(60)
})

/** useTabBarMetrics with an accessory tells where the bar's highest capsule stands: its tokens, the drawn bar's. */
for (const platform of ["ios", "android"] as const) {
  test(`a tab bar's metrics tell its accessory's capsule and gap, the top a screen keeps clear (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "tab-bar" })
    const told = await page.getByTestId("tab-bar-accessory-metrics").textContent()
    expect(told).toBe(platform === "ios" ? "Capsule 62 at 21, accessory 48 8 over it, top 139" : "Capsule 56 at 8, accessory 56 8 over it, top 128")
    // The drawn bar: its accessory's capsule, as high as told, stands that top over the bar's bottom
    const drawn = await page.getByTestId("tab-bar-accessory").evaluate((bar, height) => {
      const box = bar.getBoundingClientRect()
      const capsules = Array.from(bar.querySelectorAll("div")).filter((element) => {
        const rect = element.getBoundingClientRect()
        return rect.width > 200 && Math.abs(rect.height - height) < 0.5
      })
      return Math.max(...capsules.map((element) => box.bottom - element.getBoundingClientRect().top))
    }, platform === "ios" ? 48 : 56)
    expect(drawn).toBeCloseTo(platform === "ios" ? 139 : 128, 0)
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`tabs answer the keyboard: arrows move the selection, Space selects (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "segmented" })
    const week = page.getByTestId("segmented-week")
    const month = page.getByTestId("segmented-month")
    // One tab in the Tab order: the selected one
    await expect(week).toHaveAttribute("tabindex", "0")
    await expect(month).toHaveAttribute("tabindex", "-1")
    await week.focus()
    await page.keyboard.press("ArrowRight")
    await expect(month).toHaveAttribute("aria-selected", "true")
    await expect(month).toBeFocused()
    await page.keyboard.press("Home")
    await expect(page.getByTestId("segmented-day")).toHaveAttribute("aria-selected", "true")
    await page.getByTestId("segmented-year").focus()
    await page.keyboard.press(" ")
    await expect(page.getByTestId("segmented-year")).toHaveAttribute("aria-selected", "true")
    // The tab bar too
    await openGallery(page, { platform, scheme: "light", screen: "tab-bar" })
    const bar = page.getByTestId("tab-bar-interactive")
    await bar.getByRole("tab", { name: "Home" }).focus()
    await page.keyboard.press("ArrowRight")
    await expect(page.getByTestId("tab-bar-value")).toHaveText("Selected: new")
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`a segmented control selects a segment and moves its selection (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "segmented" })
    const control = page.getByTestId("segmented")
    const month = page.getByTestId("segmented-month")
    await expect(page.getByTestId("segmented-week")).toHaveAttribute("aria-selected", "true")
    await month.click()
    await expect(month).toHaveAttribute("aria-selected", "true")
    await expect(page.getByTestId("segmented-week")).toHaveAttribute("aria-selected", "false")
    // The badge is read with the name, not drawn
    const mailbox = page.getByTestId("segmented-mailbox")
    await expect(mailbox.getByRole("tab", { name: "Unread, 2" })).toBeVisible()
    await expect(mailbox.getByText("2", { exact: true })).toHaveCount(0)
    // Equal segments, as UISegmentedControl
    const widths = await control.getByRole("tab").evaluateAll((tabs) => tabs.map((tab) => Math.round(tab.getBoundingClientRect().width)))
    expect(new Set(widths).size).toBe(1)
    if (platform === "ios") {
      // The thumb lands under the selected segment
      await expect
        .poll(async () => {
          const thumb = await control.evaluate((element) => {
            // The web's thumb is a CSS slide; the glass's lens is an absolute view too, so the slide is found by name
            const slide = element.querySelector("[data-plex-slide]")
            const views = [...element.querySelectorAll("div")].filter((div) => getComputedStyle(div).position === "absolute" && div.getAttribute("role") !== "tab")
            const box = (slide ?? views[0])?.getBoundingClientRect()
            return box ? Math.round(box.left) : -1
          })
          return thumb - Math.round((await month.boundingBox())!.x)
        })
        .toBe(0)
    }
  })
}

test("the large control is 48 high, the small 32 and the bar's row 44, a glass chip's", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "bars" })
  const heights = await page.getByRole("tablist").evaluateAll((lists) => lists.map((list) => list.getBoundingClientRect().height))
  expect(heights).toEqual([48, 44])
  await openGallery(page, { platform: "ios", scheme: "light", screen: "segmented" })
  const sizes = await page.getByRole("tablist").evaluateAll((lists) => lists.slice(0, 5).map((list) => list.getBoundingClientRect().height))
  expect(sizes).toEqual([48, 32, 32, 48, 49])
})

test("a toolbar's title is a header, centered on both platforms", async ({ page }) => {
  for (const platform of ["android", "ios"] as const) {
    await openGallery(page, { platform, scheme: "light", screen: "bars" })
    const inbox = page.getByRole("heading", { name: "Inbox", exact: true })
    await expect(inbox).toBeVisible()
    const frame = (await inbox.boundingBox())!
    // The middle of the title is the middle of the bar (393 wide): iOS 26, and Android's centered title
    expect(Math.abs(frame.x + frame.width / 2 - 393 / 2)).toBeLessThan(2)
  }
})

test("a link scrolls a screen and opens an overlay, and the address keeps both", async ({ page }) => {
  await page.goto("/#platform=ios&scheme=light&brand=plex&screen=lists&scroll=1200")
  const lists = page.getByTestId("screen-lists")
  await expect(lists).toBeVisible()
  await expect.poll(() => lists.evaluate((element) => element.scrollTop)).toBe(1200)
  await expect(page).toHaveURL(/scroll=1200/)
  // Once reached, the offset is left alone: a later change of the layout keeps where the reader scrolled to
  await page.mouse.move(200, 500)
  await page.mouse.wheel(0, -900)
  await expect.poll(() => lists.evaluate((element) => element.scrollTop)).toBe(300)
  await page.setViewportSize({ width: 393, height: 700 })
  await page.waitForTimeout(300)
  expect(await lists.evaluate((element) => element.scrollTop)).toBe(300)
  // A control of the gallery drops the link's offset
  await page.getByTestId("scheme-dark").click()
  await expect(page).not.toHaveURL(/scroll=/)

  await page.goto("/#platform=ios&scheme=light&brand=plex&screen=overlays&open=menu")
  await expect(page.getByTestId("menu")).toBeVisible()
  await expect(page).toHaveURL(/open=menu/)
  await page.goto("/#platform=android&scheme=light&brand=plex&screen=overlays&open=toast-success")
  await expect(page.getByText("Payment sent")).toBeVisible()
})
