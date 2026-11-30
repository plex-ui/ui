import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

// The messenger's panel was measured on a 430pt phone
test.use({ viewport: { width: 430, height: 932 } })

/** Opens the chat and brings its emoji panel into view. */
async function openPanel(page: Page, platform: "ios" | "android", scheme: "light" | "dark" = "light") {
  await openGallery(page, { platform, scheme, screen: "chat" })
  await page.getByTestId("chat-panel").scrollIntoViewIfNeeded()
  // The field's emoji button lets the keyboard go and shows the panel
  await page.getByTestId("chat-panel-toggle").click()
  await expect(page.getByTestId("chat-panel-emoji-grid")).toBeVisible()
  await page.waitForTimeout(300)
}

const panel = (page: Page) => page.getByTestId("chat-panel-emoji")
/** A part's box from the panel's top-left corner. */
async function at(page: Page, testId: string) {
  const outer = (await panel(page).boundingBox())!
  const box = (await page.getByTestId(testId).first().boundingBox())!
  return { x: box.x - outer.x, y: box.y - outer.y, width: box.width, height: box.height }
}
const scroll = (page: Page) => page.getByTestId("chat-panel-emoji-scroll")
/** Scrolls the panel's grid to an offset, as a finger would. */
async function scrollTo(page: Page, offset: number) {
  // React Native's ScrollView puts its own scrollTo on the node: the offset is set as a finger leaves it
  await scroll(page).evaluate((element, y) => {
    element.scrollTop = y
  }, offset)
  await page.waitForTimeout(350)
}
const draft = (page: Page) => page.getByTestId("chat-panel-composer-input")
const field = (page: Page, id = "chat-panel-emoji") => page.getByTestId(`${id}-field`).locator("input")
const chosen = (page: Page) => page.locator('[data-testid^="chat-panel-emoji-strip-"][aria-selected="true"]').getAttribute("aria-label")

test("iOS: the panel takes the keyboard's place under the composer, the strip, the field and the grid as the messenger's", async ({ page }) => {
  await openPanel(page, "ios")
  const outer = (await panel(page).boundingBox())!
  // The drawn keyboard's height, color and corners
  expect(outer.width).toBe(430)
  expect(outer.height).toBeCloseTo(335, 0)
  const look = await panel(page).evaluate((element) => ({ radius: getComputedStyle(element).borderTopLeftRadius, color: getComputedStyle(element).backgroundColor }))
  expect(look).toEqual({ radius: "30px", color: "rgb(226, 228, 232)" })
  // The composer over it stands as over a keyboard: 16 from the sides and 16 over it
  const composer = page.getByTestId("chat-panel-composer")
  const box = (await composer.boundingBox())!
  expect(box.y + box.height).toBeCloseTo(outer.y, 0)
  expect(await composer.evaluate((element) => [getComputedStyle(element).paddingLeft, getComputedStyle(element).paddingRight, getComputedStyle(element).paddingBottom])).toEqual(["16px", "16px", "16px"])
  // The strip: items 28 square every 36.5 from 12 in, their middles 25 under the top; the recent ones' clock first
  const recents = await at(page, "chat-panel-emoji-strip-recents")
  const smileys = await at(page, "chat-panel-emoji-strip-group:Smileys & Emotion")
  expect(recents).toEqual({ x: 12, y: 11, width: 28, height: 28 })
  expect(smileys.x - recents.x).toBeCloseTo(36.5, 1)
  expect(await chosen(page)).toBe("Frequently Used")
  expect(await page.locator('[data-testid^="chat-panel-emoji-strip-"]').count()).toBe(10)
  // The field 7 under the strip, 12 from the sides
  const field = await at(page, "chat-panel-emoji-field")
  expect(field.y).toBeCloseTo(57, 0)
  expect(field.x).toBeCloseTo(12, 0)
  expect(field.width).toBeCloseTo(430 - 24, 0)
  // Each group under an uppercase heading in the middle, the first 8 under the field (its text 7 into its 26)
  const heading = page.getByTestId("chat-panel-emoji").getByRole("heading", { name: "Frequently Used" })
  expect(await heading.evaluate((element) => [getComputedStyle(element).textTransform, getComputedStyle(element).textAlign])).toEqual(["uppercase", "center"])
  const head = (await heading.boundingBox())!
  expect(head.y - outer.y).toBeCloseTo(field.y + field.height + 8 + 7, 0)
  expect(head.x - outer.x + head.width / 2).toBeCloseTo(215, 0)
  // Its X 9 from the end, the middle of its 24 on the heading's line
  const clear = await at(page, "chat-panel-emoji-clear-recents")
  expect(clear.x + clear.width).toBeCloseTo(430 - 9, 0)
  // 10 columns of 42 from 5 in, rows 49 apart, the emoji 32
  const smileyRows = page.locator('[data-emoji^="1:"]')
  expect(await smileyRows.count()).toBe(10)
  const first = (await page.locator('[data-emoji="1:0"]').boundingBox())!
  const second = (await page.locator('[data-emoji="1:1"]').boundingBox())!
  const below = (await page.locator('[data-emoji="2:0"]').boundingBox())!
  expect(first.x - outer.x).toBeCloseTo(5, 0)
  expect(second.x - first.x).toBeCloseTo(42, 1)
  expect(below.y - first.y).toBeCloseTo(49, 0)
  expect(await page.locator('[data-emoji="1:0"] div').first().evaluate((element) => getComputedStyle(element).fontSize)).toBe("32px")
  // The foot: glass circles of 40, 34 from the sides, 8 over the edge where there is no home indicator
  const globe = await at(page, "chat-panel-emoji-keyboard")
  const backspace = await at(page, "chat-panel-emoji-backspace")
  expect(globe).toEqual({ x: 34, y: 335 - 8 - 40, width: 40, height: 40 })
  expect(backspace).toEqual({ x: 430 - 34 - 40, y: 335 - 8 - 40, width: 40, height: 40 })
})

test("iOS: the strip and the field scroll away, the group's heading stays at the top, a strip item jumps to its group", async ({ page }) => {
  await openPanel(page, "ios")
  const sticky = page.getByTestId("chat-panel-emoji-sticky")
  await expect(sticky).toHaveCount(0)
  // Half the strip gone: the field moves with the grid
  await scrollTo(page, 40)
  expect((await at(page, "chat-panel-emoji-field")).y).toBeCloseTo(57 - 40, 0)
  // Past the first heading: it stays at the top, in the panel's color, hidden from a screen reader (the grid's says it)
  await scrollTo(page, 130)
  await expect(sticky).toHaveText("Frequently Used")
  expect((await at(page, "chat-panel-emoji-sticky")).y).toBe(0)
  expect(await sticky.getAttribute("aria-hidden")).toBe("true")
  // The next heading pushes it up as it reaches it
  const grid = page.getByTestId("chat-panel-emoji-grid")
  const nextTop = await grid.evaluate((element) => {
    const heading = Array.from(element.querySelectorAll('[role="heading"]')).find((node) => node.textContent === "Smileys & Emotion")!
    return heading.getBoundingClientRect().top - element.getBoundingClientRect().top
  })
  const gridTop = await grid.evaluate((element) => (element as HTMLElement).offsetTop)
  // The next heading's 26 (its text 7 in) 10 under the top: the sticky one 16 over it
  await scrollTo(page, gridTop + nextTop - 7 - 10)
  await expect(sticky).toHaveText("Frequently Used")
  expect((await at(page, "chat-panel-emoji-sticky")).y).toBeCloseTo(-16, 0)
  await scrollTo(page, gridTop + nextTop + 1)
  await expect(sticky).toHaveText("Smileys & Emotion")
  // A strip item jumps to its group: its heading at the top, the item chosen
  await scrollTo(page, 0)
  await page.getByTestId("chat-panel-emoji-strip-group:Animals & Nature").click()
  await page.waitForTimeout(350)
  await expect(sticky).toHaveText("Animals & Nature")
  const animals = page.getByTestId("chat-panel-emoji-grid").getByRole("heading", { name: "Animals & Nature" })
  expect((await animals.boundingBox())!.y).toBeCloseTo((await panel(page).boundingBox())!.y + 7, 0)
  // Back to the top: the strip shows the recent ones chosen
  await scrollTo(page, 0)
  expect(await chosen(page)).toBe("Frequently Used")
  await page.getByTestId("chat-panel-emoji-strip-group:Flags").click()
  await page.waitForTimeout(350)
  await expect(sticky).toHaveText("Flags")
  // A little down, the strip still in reach: the clock goes back to the top
  await scrollTo(page, 10)
  await page.getByTestId("chat-panel-emoji-strip-recents").click()
  await page.waitForTimeout(350)
  expect(await scroll(page).evaluate((element) => element.scrollTop)).toBe(0)
})

test("iOS: the foot goes on a scroll down and comes back on a scroll up", async ({ page }) => {
  await openPanel(page, "ios")
  const foot = () => at(page, "chat-panel-emoji-keyboard")
  await scrollTo(page, 600)
  expect((await foot()).y).toBeGreaterThanOrEqual(335)
  await scrollTo(page, 560)
  expect((await foot()).y).toBeCloseTo(287, 0)
  await scrollTo(page, 900)
  expect((await foot()).y).toBeGreaterThanOrEqual(335)
  await scrollTo(page, 0)
  expect((await foot()).y).toBeCloseTo(287, 0)
})

test("iOS: a pick goes into the draft and joins the recent ones, the backspace takes a whole emoji, the X clears them", async ({ page }) => {
  await openPanel(page, "ios")
  await page.getByTestId("chat-panel-emoji-emoji-Grinning face").click()
  await expect(draft(page)).toHaveValue("😀")
  // The flags are far down: the strip reaches them
  await page.getByTestId("chat-panel-emoji-strip-group:Flags").click()
  await page.waitForTimeout(350)
  await page.getByTestId("chat-panel-emoji-emoji-Flag: Andorra").click()
  await expect(draft(page)).toHaveValue("😀🇦🇩")
  // The recent ones: the last first
  await scrollTo(page, 0)
  const recent = page.locator('[data-emoji^="0:"]')
  expect(await recent.first().getAttribute("aria-label")).toBe("Flag: Andorra")
  expect(await recent.nth(1).getAttribute("aria-label")).toBe("Grinning face")
  // A flag is two code points: one press takes it
  await page.getByTestId("chat-panel-emoji-backspace").click()
  await expect(draft(page)).toHaveValue("😀")
  await page.getByTestId("chat-panel-emoji-backspace").click()
  await expect(draft(page)).toHaveValue("")
  // The X clears the recent ones: their heading and their clock go
  await page.getByTestId("chat-panel-emoji-clear-recents").click()
  await expect(page.getByTestId("chat-panel-emoji").getByRole("heading", { name: "Frequently Used" })).toHaveCount(0)
  await expect(page.getByTestId("chat-panel-emoji-strip-recents")).toHaveCount(0)
  expect(await chosen(page)).toBe("Smileys & Emotion")
})

test("iOS: the keyboard's button and the field bring the keys back, the field's emoji button the panel", async ({ page }) => {
  await openPanel(page, "ios")
  const composer = page.getByTestId("chat-panel-composer")
  await page.getByTestId("chat-panel-emoji-keyboard").click()
  await expect(panel(page)).toHaveCount(0)
  await expect(draft(page)).toBeFocused()
  // No panel and no keyboard in the browser: the composer at the screen's end again, 28 from the sides
  expect(await composer.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("28px")
  await page.getByTestId("chat-panel-toggle").click()
  await expect(panel(page)).toBeVisible()
  await expect(draft(page)).not.toBeFocused()
  expect(await composer.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("16px")
  // The field's own focus brings the keys back too
  await draft(page).click()
  await expect(panel(page)).toHaveCount(0)
})

test("iOS: a search: the strip goes, the field at the top with Cancel, the finds in one grid, Cancel and Escape end it", async ({ page }) => {
  await openPanel(page, "ios")
  // The field half scrolled away: a press brings the grid back to the top
  await scrollTo(page, 40)
  await page.getByTestId("chat-panel-emoji-field").click()
  await expect(page.getByTestId("chat-panel-emoji-strip")).toHaveCount(0)
  await expect(page.getByTestId("chat-panel-emoji-sticky")).toHaveCount(0)
  const place = await at(page, "chat-panel-emoji-field")
  expect(place.y).toBeCloseTo(15, 0)
  const cancel = await at(page, "chat-panel-emoji-cancel")
  // Cancel after the field, its middle on the field's
  expect(cancel.x).toBeCloseTo(place.x + place.width, 0)
  expect(cancel.y + cancel.height / 2).toBeCloseTo(place.y + place.height / 2, 0)
  // Back at the top: the finds 9 under the field
  await page.keyboard.type("heart")
  await page.waitForTimeout(300)
  expect(await scroll(page).evaluate((element) => element.scrollTop)).toBe(0)
  const firstFind = (await page.locator('[data-emoji="0:0"]').boundingBox())!
  expect(firstFind.y - (await panel(page).boundingBox())!.y).toBeCloseTo(place.y + place.height + 9 + 3.5, 0)
  expect(await page.getByTestId("chat-panel-emoji-grid").getByRole("heading").count()).toBe(0)
  const names = await page.locator("[data-emoji]").evaluateAll((cells) => cells.map((cell) => cell.getAttribute("aria-label")))
  expect(names.every((name) => /heart/i.test(name ?? ""))).toBe(true)
  // Nothing found
  await field(page).fill("zzzz")
  await expect(page.getByTestId("chat-panel-emoji").getByText("No Emoji Found")).toBeVisible()
  // Cancel: the search goes, the strip and the field come back at the top
  await page.getByTestId("chat-panel-emoji-cancel").click()
  await expect(page.getByTestId("chat-panel-emoji-strip")).toBeVisible()
  await expect(field(page)).toHaveValue("")
  expect((await at(page, "chat-panel-emoji-field")).y).toBeCloseTo(57, 0)
  // Escape ends it too
  await page.getByTestId("chat-panel-emoji-field").click()
  await page.keyboard.type("dog")
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("chat-panel-emoji-cancel")).toHaveCount(0)
  await expect(field(page)).toHaveValue("")
})

test("iOS: over the keyboard a search keeps one row of finds, 9 under the field and 16 over the keys", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("emoji-panel-open").click()
  const probe = page.getByTestId("probe-panel")
  await expect(probe).toBeVisible()
  expect((await probe.boundingBox())!.height).toBeCloseTo(335, 0)
  await page.getByTestId("probe-panel-field").click()
  await page.keyboard.type("heart")
  await page.waitForTimeout(700)
  // The window ends over the drawn keys: the panel the field, a row and 16
  const box = (await probe.boundingBox())!
  const keys = (await page.getByTestId("keyboard").boundingBox())!
  expect(box.y + box.height).toBeCloseTo(keys.y, 0)
  expect(box.height).toBeCloseTo(15 + 44 + 9 + 49 + 16, 0)
  const view = (await page.getByTestId("probe-panel-scroll").boundingBox())!
  expect(view.y + view.height - box.y).toBeCloseTo(15 + 44 + 9 + 49, 0)
  // A search that finds nothing says so in that one row (Codex r1: it stood under the view)
  await page.keyboard.type("zzqx")
  const empty = page.getByTestId("probe-panel").getByText("No Emoji Found")
  await expect(empty).toBeVisible()
  const message = (await empty.boundingBox())!
  expect(message.y).toBeGreaterThanOrEqual(view.y)
  expect(message.y + message.height).toBeLessThanOrEqual(view.y + view.height)
  expect(message.y + message.height / 2).toBeCloseTo(view.y + view.height - 49 / 2, 0)
  for (let index = 0; index < 4; index++) await page.keyboard.press("Backspace")
  await page.waitForTimeout(300)
  // The keys go: the finds fill the panel
  await field(page, "probe-panel").blur()
  // The keys gone to the end of their motion
  await expect(page.getByTestId("keyboard")).toHaveCount(0)
  await page.waitForTimeout(200)
  expect((await probe.boundingBox())!.height).toBeCloseTo(335, 0)
  await expect(page.getByTestId("probe-panel-cancel")).toBeVisible()
})

test("the grid draws only the rows near the view, to the last flag and back", async ({ page }) => {
  await openPanel(page, "ios")
  expect(await page.locator("[data-emoji]").count()).toBeLessThan(400)
  const height = await scroll(page).evaluate((element) => element.scrollHeight)
  await scrollTo(page, height)
  await expect(page.getByTestId("chat-panel-emoji-emoji-Flag: Zimbabwe")).toBeVisible()
  expect(await page.locator("[data-emoji]").count()).toBeLessThan(400)
  await scrollTo(page, 0)
  await expect(page.getByTestId("chat-panel-emoji-emoji-Grinning face")).toBeVisible()
})

test("in a browser the strip's tabs, the field and the grid's one stop take the Tab key, the arrows move in the grid", async ({ page }) => {
  await openPanel(page, "ios")
  await page.getByTestId("chat-panel-emoji-strip-recents").focus()
  // The strip's items, then the field (whose focus starts a search: end it), then the grid
  await page.getByTestId("chat-panel-emoji-strip-group:Flags").focus()
  await page.keyboard.press("Tab")
  await expect(field(page)).toBeFocused()
  await page.keyboard.press("Escape")
  await page.locator('[data-emoji="0:0"]').focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.locator('[data-emoji="0:1"]')).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.locator('[data-emoji="1:1"]')).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(draft(page)).toHaveValue(/.+/)
})

test("Android: 8 square columns, the headings at the start, the foot's icon buttons of 40dp", async ({ page }) => {
  await openPanel(page, "android")
  const outer = (await panel(page).boundingBox())!
  expect(outer.height).toBeCloseTo(336.38, 0)
  expect(await page.locator('[data-emoji^="1:"]').count()).toBe(8)
  const first = (await page.locator('[data-emoji="1:0"]').boundingBox())!
  expect(first.width).toBeCloseTo(430 / 8, 0)
  expect(first.height).toBeCloseTo(430 / 8, 0)
  const heading = page.getByTestId("chat-panel-emoji").getByRole("heading", { name: "Smileys & Emotion" })
  expect(await heading.evaluate((element) => getComputedStyle(element).textTransform)).toBe("none")
  expect((await heading.boundingBox())!.x - outer.x).toBeCloseTo(16, 0)
  const keyboard = await at(page, "chat-panel-emoji-keyboard")
  expect(keyboard.width).toBe(40)
})

for (const [platform, scheme] of [
  ["ios", "light"],
  ["ios", "dark"],
  ["android", "light"],
] as const) {
  test(`the panel's look: ${platform} ${scheme}`, async ({ page }) => {
    await openPanel(page, platform, scheme)
    await expect(page.getByTestId("chat-panel")).toHaveScreenshot(`emoji-keyboard-${platform}-${scheme}.png`)
  })
}
