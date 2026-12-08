import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

// The example's sample data: Unicode's emoji by group, each with its name
const DATA = JSON.parse(readFileSync(join(__dirname, "../src/emoji-groups.json"), "utf8")) as { group: string; emojis: [string, string][] }[]
const ALL = DATA.flatMap(({ emojis }) => emojis)

/** Opens the chat's menu and its More: the emoji picker. */
async function openPicker(page: Page, platform: "ios" | "android", scheme: "light" | "dark" = "light") {
  await openGallery(page, { platform, scheme, screen: "chat" })
  await page.getByTestId("chat-menu-bubble").first().click({ button: "right" })
  await page.getByRole("button", { name: "More Reactions" }).click()
  await expect(page.getByTestId("chat-emoji-grid")).toBeVisible()
  await page.waitForTimeout(700)
}

/** The picker's sheet: the chat's emoji panel stands on the same screen with a grid of its own. */
const sheet = (page: Page) => page.getByTestId("chat-emoji")
const cells = (page: Page) => sheet(page).locator("[data-emoji]")
const label = (page: Page, line: number, column: number) => sheet(page).locator(`[data-emoji="${line}:${column}"]`).getAttribute("aria-label")

test("iOS: the search stands in the bar's drawer, the grid 8 a row of 40 in rows of 49 under uppercase headings, the recent ones first", async ({ page }) => {
  await openPicker(page, "ios")
  const close = (await page.getByRole("button", { name: "Close", exact: true }).boundingBox())!
  const field = (await page.getByTestId("chat-emoji-field").boundingBox())!
  // iOS 27.2's navigationBarDrawer: the field 44 tall, 10 under the bar's circles, in line with Close
  expect(field.height).toBeCloseTo(44, 0)
  expect(field.y - (close.y + close.height)).toBeCloseTo(10, 0)
  expect(field.x).toBeCloseTo(close.x, 0)
  const grid = (await page.getByTestId("chat-emoji-grid").boundingBox())!
  expect(grid.y - (field.y + field.height)).toBeCloseTo(10, 0)
  // The recent ones under their heading, then the groups
  const recent = (await sheet(page).getByRole("heading", { name: "Frequently Used" }).boundingBox())!
  const smileys = (await sheet(page).getByRole("heading", { name: "Smileys & Emotion" }).boundingBox())!
  expect(recent.y).toBeLessThan(smileys.y)
  // Each group under an uppercase heading in the middle, its text 7 into its 26, the items in the middle of their 49
  const heading = sheet(page).getByRole("heading", { name: "Frequently Used" })
  expect(await heading.evaluate((element) => [getComputedStyle(element).textTransform, getComputedStyle(element).textAlign, getComputedStyle(element).fontSize])).toEqual(["uppercase", "center", "13px"])
  expect(recent.y - grid.y).toBeCloseTo(7, 0)
  expect(recent.x + recent.width / 2).toBeCloseTo(grid.x + grid.width / 2, 0)
  const firstRecent = (await sheet(page).locator('[data-emoji="0:0"]').boundingBox())!
  expect(firstRecent.y - grid.y).toBeCloseTo(26 + 4.5, 0)
  expect(smileys.y - grid.y).toBeCloseTo(26 + 49 + 7, 0)
  expect([await label(page, 0, 0), await label(page, 0, 1), await label(page, 0, 2)]).toEqual(["Heavy black heart", "Thumbs up sign", "Face with tears of joy"])
  // 353 wide: 8 a row (never under 8), each 44.1 across and 40 tall, rows 49 apart
  const first = (await sheet(page).locator('[data-emoji="1:0"]').boundingBox())!
  const next = (await sheet(page).locator('[data-emoji="2:0"]').boundingBox())!
  expect(await sheet(page).locator('[data-emoji^="1:"]').count()).toBe(8)
  expect(first.width).toBeCloseTo(grid.width / 8, 1)
  expect(first.width).toBeGreaterThanOrEqual(40)
  expect(first.height).toBeCloseTo(40, 0)
  expect(next.y - first.y).toBeCloseTo(49, 0)
  expect(await label(page, 1, 0)).toBe("Grinning face")
})

test("Android: the search opens from the bar's magnifier, the bar's row its field after the X; the grid 8 square columns", async ({ page }) => {
  await openPicker(page, "android")
  const close = (await page.getByRole("button", { name: "Close", exact: true }).boundingBox())!
  // No field until the magnifier at the bar's end opens one, in line with Close, 12 from the sheet's side
  await expect(page.getByTestId("chat-emoji-field")).toHaveCount(0)
  const magnifier = page.getByTestId("chat-emoji-search-open")
  const glass = (await magnifier.boundingBox())!
  const panel = (await sheet(page).boundingBox())!
  expect(glass.width).toBeCloseTo(46, 0)
  expect(glass.y + glass.height / 2).toBeCloseTo(close.y + close.height / 2, 0)
  expect(panel.x + panel.width - (glass.x + glass.width)).toBeCloseTo(12, 0)
  await magnifier.click()
  // The bar's row is the field now: the title gone, the X where Close stood, the field the bar's 46 capsule across
  // the rest of the row, focused, its words 18 in with no magnifier of its own
  const field = page.getByTestId("chat-emoji-field")
  const words = field.locator("input")
  await expect(words).toBeFocused()
  await expect(sheet(page).getByRole("heading", { name: "Emoji", exact: true })).toHaveCount(0)
  const cancel = (await page.getByRole("button", { name: "Cancel", exact: true }).boundingBox())!
  expect(cancel.x).toBeCloseTo(close.x, 0)
  expect(cancel.y).toBeCloseTo(close.y, 0)
  // The capsule is the field's box; the words' input inside it
  const capsule = await field.evaluate((box) => {
    const outer = box.getBoundingClientRect()
    const input = box.querySelector("input")!
    return { x: outer.x, right: outer.right, y: outer.y, height: outer.height, text: input.getBoundingClientRect().x - outer.x, glyphs: box.querySelectorAll("svg").length }
  })
  expect(capsule.height).toBeCloseTo(46, 0)
  expect(capsule.y + capsule.height / 2).toBeCloseTo(close.y + close.height / 2, 0)
  expect(capsule.x - (cancel.x + cancel.width)).toBeCloseTo(6, 0)
  expect(panel.x + panel.width - capsule.right).toBeCloseTo(12, 0)
  expect(capsule.text).toBeCloseTo(18, 0)
  expect(capsule.glyphs).toBe(0)
  // The X ends the search: the bar back, its title and its magnifier
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await expect(field).toHaveCount(0)
  await expect(sheet(page).getByRole("heading", { name: "Emoji", exact: true })).toBeVisible()
  await expect(magnifier).toBeVisible()
  const grid = (await page.getByTestId("chat-emoji-grid").boundingBox())!
  const first = (await sheet(page).locator('[data-emoji="1:0"]').boundingBox())!
  const next = (await sheet(page).locator('[data-emoji="2:0"]').boundingBox())!
  expect(await sheet(page).locator('[data-emoji^="1:"]').count()).toBe(8)
  expect(first.width).toBeCloseTo(grid.width / 8, 1)
  expect(first.height).toBeCloseTo(first.width, 1)
  expect(next.y - first.y).toBeCloseTo(first.width, 1)
})

for (const platform of ["ios", "android"] as const) {
  test(`the grid draws only the rows near the screen, to the last flag and back (${platform})`, async ({ page }) => {
    await openPicker(page, platform)
    expect(ALL.length).toBeGreaterThan(1500)
    expect(await cells(page).count()).toBeLessThan(400)
    await page.mouse.move(200, 500)
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 2000)
    await page.waitForTimeout(600)
    const last = ALL[ALL.length - 1][1]
    await expect(page.getByRole("button", { name: last, exact: true })).toBeInViewport()
    expect(await cells(page).count()).toBeLessThan(400)
    await expect(sheet(page).getByRole("heading", { name: "Frequently Used" })).toHaveCount(0)
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, -2000)
    await page.waitForTimeout(600)
    await expect(sheet(page).getByRole("heading", { name: "Frequently Used" })).toBeInViewport()
  })

  test(`a search finds the emoji its words begin a word of, in one grid; the X ends it (${platform})`, async ({ page }) => {
    await openPicker(page, platform)
    // Android opens it from the bar's magnifier, the field taking the focus
    if (platform === "android") await page.getByTestId("chat-emoji-search-open").click()
    else await page.getByTestId("chat-emoji-field").click()
    await page.keyboard.type("cat")
    const found = ALL.filter(([, name]) => name.toLowerCase().split(/[\s\-_,.:;()&]+/).some((word) => word.startsWith("cat")))
    await expect(cells(page)).toHaveCount(found.length)
    await expect(sheet(page).getByRole("heading", { name: "Frequently Used" })).toHaveCount(0)
    expect(await label(page, 0, 0)).toBe(found[0][1])
    if (platform === "ios") {
      // The bar goes while searching: the field stands in its row, the X 10.67 after it
      await expect(sheet(page).getByRole("heading", { name: "Emoji", exact: true })).toHaveCount(0)
      const field = (await page.getByTestId("chat-emoji-field").boundingBox())!
      const cancel = (await page.getByRole("button", { name: "Cancel", exact: true }).boundingBox())!
      expect(cancel.x - (field.x + field.width)).toBeCloseTo(10, 0)
      expect(cancel.width).toBeCloseTo(44, 0)
    }
    await page.keyboard.type(" grin")
    await expect(cells(page)).toHaveCount(found.filter(([, name]) => /\bgrin/i.test(name)).length)
    await page.getByRole("button", { name: "Cancel", exact: true }).click()
    // Android's bar gives its row back to the title, the field gone
    if (platform === "android") await expect(sheet(page).getByRole("textbox", { name: "Search Emoji" })).toHaveCount(0)
    else await expect(sheet(page).getByRole("textbox", { name: "Search Emoji" })).toHaveValue("")
    await expect(sheet(page).getByRole("heading", { name: "Frequently Used" })).toBeVisible()
    await expect(sheet(page).getByRole("heading", { name: "Emoji", exact: true })).toBeVisible()
  })
}

test("a search splits its words as the names do: T-rex finds T-rex", async ({ page }) => {
  await openPicker(page, "ios")
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.type("T-rex")
  await expect(page.getByRole("button", { name: "T-rex", exact: true })).toBeVisible()
  await sheet(page).getByRole("textbox", { name: "Search Emoji" }).fill("e-mail")
  await expect(page.getByRole("button", { name: "E-mail symbol", exact: true })).toBeVisible()
  // A search of nothing but a hyphen finds nothing, not everything
  await sheet(page).getByRole("textbox", { name: "Search Emoji" }).fill("-")
  await expect(sheet(page).getByText("No Emoji Found")).toBeVisible()
})

test("a new search starts at the top of its finds, the sheet scrolled down before (ios)", async ({ page }) => {
  await openPicker(page, "ios")
  await page.mouse.move(200, 500)
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 2000)
  await page.waitForTimeout(400)
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.type("s")
  const found = ALL.filter(([, name]) => name.toLowerCase().split(/[\s\-_,.:;()&]+/).some((word) => word.startsWith("s")))
  expect(found.length).toBeGreaterThan(200)
  const first = sheet(page).locator('[data-emoji="0:0"]')
  await expect(first).toHaveAttribute("aria-label", found[0][1])
  const field = (await page.getByTestId("chat-emoji-field").boundingBox())!
  // The first find stands at the grid's top, 10 under the field, in the middle of its row of 49
  await expect.poll(async () => ((await first.boundingBox())?.y ?? 0) - (field.y + field.height)).toBeCloseTo(10 + 4.5, 0)
})

test("the grid keeps a Tab stop when a search or a scroll takes the last one focused away (web)", async ({ page }) => {
  await openPicker(page, "ios")
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("data-emoji") ?? document.activeElement?.getAttribute("aria-label"))
  // Into the grid and down to its fourth row: the tab stop is 3:0
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown")
  expect(await focused()).toBe("3:0")
  // A search with two rows of finds: Tab from the field still reaches the grid, at its first find
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.type("cat")
  const found = ALL.filter(([, name]) => name.toLowerCase().split(/[\s\-_,.:;()&]+/).some((word) => word.startsWith("cat")))
  expect(found.length).toBeLessThanOrEqual(24)
  await expect(cells(page)).toHaveCount(found.length)
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  expect(await focused()).toBe("0:0")
  // The search ended and the grid scrolled to its end: the first row is no longer drawn, Tab reaches a drawn one
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await page.mouse.move(200, 500)
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 2000)
  await page.waitForTimeout(400)
  await expect(sheet(page).locator('[data-emoji="0:0"]')).toHaveCount(0)
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  expect(await focused()).toMatch(/^\d+:\d+$/)
})

test("a search that finds nothing says so", async ({ page }) => {
  await openPicker(page, "ios")
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.type("zzqx")
  await expect(sheet(page).getByText("No Emoji Found")).toBeVisible()
  await expect(cells(page)).toHaveCount(0)
})

test("a pick closes the sheet and joins the recent ones", async ({ page }) => {
  await openPicker(page, "ios")
  await sheet(page).getByRole("button", { name: "Grinning face", exact: true }).click()
  await expect(page.getByTestId("chat-emoji-grid")).toHaveCount(0)
  await expect(page.getByText("Last: Grinning face")).toBeVisible()
  await page.getByTestId("chat-menu-bubble").first().click({ button: "right" })
  await page.getByRole("button", { name: "More Reactions" }).click()
  await expect(page.getByTestId("chat-emoji-grid")).toBeVisible()
  expect(await label(page, 0, 0)).toBe("Grinning face")
  expect(await label(page, 0, 1)).toBe("Heavy black heart")
})

test("the keyboard: Tab reaches one emoji, the arrows, Home and End move, Enter picks (web)", async ({ page }) => {
  await openPicker(page, "ios")
  await page.getByTestId("chat-emoji-field").click()
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))
  // The field, then the X that ends the search, then the grid's one stop
  await page.keyboard.press("Tab")
  expect(await focused()).toBe("Cancel")
  await page.keyboard.press("Tab")
  expect(await focused()).toBe("Heavy black heart")
  await page.keyboard.press("ArrowRight")
  expect(await focused()).toBe("Thumbs up sign")
  await page.keyboard.press("ArrowDown")
  expect(await focused()).toBe("Grinning face with smiling eyes")
  await page.keyboard.press("End")
  expect(await focused()).toBe(ALL[7][1])
  await page.keyboard.press("Home")
  expect(await focused()).toBe("Grinning face")
  await page.keyboard.press("ArrowUp")
  expect(await focused()).toBe("Heavy black heart")
  await page.keyboard.press("ArrowDown")
  expect(await focused()).toBe("Grinning face")
  // One stop: Tab leaves the grid for the sheet's Close (the trap wraps round), and comes back to the emoji it left
  await page.keyboard.press("Tab")
  expect(await focused()).toBe("Close")
  await page.keyboard.press("Tab")
  expect(await focused()).toBe("Search Emoji")
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  expect(await focused()).toBe("Grinning face")
  await page.keyboard.press("Enter")
  await expect(page.getByText("Last: Grinning face")).toBeVisible()
})

test("the search lets go as the focus leaves it, with no wait on the page's timers (web)", async ({ page }) => {
  await openPicker(page, "ios")
  // A busy page runs its input before its timers: a timer of no delay waits 3 seconds here
  await page.evaluate(() => {
    const later = window.setTimeout
    window.setTimeout = ((run: TimerHandler, delay?: number, ...rest: unknown[]) => later(run, delay ? delay : 3000, ...rest)) as typeof window.setTimeout
  })
  await page.getByTestId("chat-emoji-field").click()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeFocused()
  // From the X into the grid: the search is over at once, the bar and Close back
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Close", exact: true })).toBeVisible({ timeout: 1000 })
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0)
})

test("Space picks the emoji in focus too (web)", async ({ page }) => {
  await openPicker(page, "android")
  await sheet(page).locator('[data-emoji="1:0"]').focus()
  await page.keyboard.press("Space")
  await expect(page.getByText("Last: Grinning face")).toBeVisible()
})

for (const platform of ["ios", "android"] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`the picker's look (${platform}, ${scheme})`, async ({ page }) => {
      await openPicker(page, platform, scheme)
      await expect(page).toHaveScreenshot(`emoji-picker-${platform}-${scheme}.png`)
    })
  }
}
