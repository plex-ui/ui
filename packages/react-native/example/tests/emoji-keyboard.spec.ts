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
const chosen = (page: Page) => page.locator('[data-testid^="chat-panel-emoji-category-"][aria-selected="true"]').getAttribute("aria-label")
/** A press on the search field: it takes the field's focus, as a hand's would. */
const pressField = (page: Page, id = "chat-panel-emoji") => field(page, id).click()

test("iOS: the panel takes the keyboard's place under the composer, the field at its top, the grid, the bar of groups at its foot", async ({ page }) => {
  await openPanel(page, "ios")
  const outer = (await panel(page).boundingBox())!
  // The drawn keyboard's height, color and corners
  expect(outer.width).toBe(430)
  expect(outer.height).toBeCloseTo(335, 0)
  const look = await panel(page).evaluate((element) => ({ radius: getComputedStyle(element).borderTopLeftRadius, color: getComputedStyle(element).backgroundColor }))
  expect(look).toEqual({ radius: "30px", color: "rgb(226, 228, 232)" })
  // The composer over it stands as over a keyboard: 8 from the sides and 8 over it
  const composer = page.getByTestId("chat-panel-composer")
  const box = (await composer.boundingBox())!
  expect(box.y + box.height).toBeCloseTo(outer.y, 0)
  expect(await composer.evaluate((element) => [getComputedStyle(element).paddingLeft, getComputedStyle(element).paddingRight, getComputedStyle(element).paddingBottom])).toEqual(["8px", "8px", "8px"])
  // The field 12 under the top, 12 from the sides, a bar's 44
  const field = await at(page, "chat-panel-emoji-field")
  expect(field).toEqual({ x: 12, y: 12, width: 430 - 24, height: 44 })
  // Each group under an uppercase heading in the middle, the first 8 under the field (its text 7 into its 26)
  const heading = page.getByTestId("chat-panel-emoji").getByRole("heading", { name: "Frequently Used" })
  expect(await heading.evaluate((element) => [getComputedStyle(element).textTransform, getComputedStyle(element).textAlign])).toEqual(["uppercase", "center"])
  const head = (await heading.boundingBox())!
  expect(head.y - outer.y).toBeCloseTo(field.y + field.height + 8 + 7, 0)
  expect(head.x - outer.x + head.width / 2).toBeCloseTo(215, 0)
  // Its X 9 from the end
  const clear = await at(page, "chat-panel-emoji-clear-recents")
  expect(clear.x + clear.width).toBeCloseTo(430 - 9, 0)
  // 10 columns of 42 from 5 in, rows 49 apart, the emoji 32
  expect(await page.locator('[data-emoji^="1:"]').count()).toBe(10)
  const first = (await page.locator('[data-emoji="1:0"]').boundingBox())!
  const second = (await page.locator('[data-emoji="1:1"]').boundingBox())!
  const below = (await page.locator('[data-emoji="2:0"]').boundingBox())!
  expect(first.x - outer.x).toBeCloseTo(5, 0)
  expect(second.x - first.x).toBeCloseTo(42, 1)
  expect(below.y - first.y).toBeCloseTo(49, 0)
  expect(await page.locator('[data-emoji="1:0"] div').first().evaluate((element) => getComputedStyle(element).fontSize)).toBe("32px")
  // The foot, as iOS's emoji keyboard: the letters' key, the bar of groups (WhatsApp's: 42 tall under a hairline, the
  // clock and the nine groups, the chosen one dark in a gray circle), the backspace; 44 wide keys 8 from the sides
  const categories = await at(page, "chat-panel-emoji-categories")
  expect(categories.y + categories.height).toBeCloseTo(335, 0)
  const abc = await at(page, "chat-panel-emoji-keyboard")
  const backspace = await at(page, "chat-panel-emoji-backspace")
  expect(abc).toEqual({ x: 8, y: 335 - 42, width: 44, height: 42 })
  expect(backspace).toEqual({ x: 430 - 8 - 44, y: 335 - 42, width: 44, height: 42 })
  await expect(page.getByTestId("chat-panel-emoji-keyboard")).toHaveText("ABC")
  await expect(page.getByTestId("chat-panel-emoji-categories").getByRole("tab")).toHaveCount(10)
  expect(await chosen(page)).toBe("Frequently Used")
})

test("iOS: the field and the foot stay as the grid scrolls; a group's tab jumps to it, its heading at the grid's top, and is chosen while the grid is in it", async ({ page }) => {
  await openPanel(page, "ios")
  await scrollTo(page, 300)
  expect((await at(page, "chat-panel-emoji-field")).y).toBe(12)
  expect((await at(page, "chat-panel-emoji-keyboard")).y).toBe(335 - 42)
  expect(await chosen(page)).toBe("Smileys & Emotion")
  const view = await at(page, "chat-panel-emoji-scroll")
  for (const name of ["Animals & Nature", "Flags"]) {
    await page.getByTestId(`chat-panel-emoji-category-group:${name}`).click()
    await page.waitForTimeout(350)
    expect(await chosen(page)).toBe(name)
    const heading = (await page.getByTestId("chat-panel-emoji-grid").getByRole("heading", { name }).boundingBox())!
    const top = heading.y - (await panel(page).boundingBox())!.y
    expect(top - view.y).toBeGreaterThanOrEqual(-1)
    expect(top - view.y).toBeLessThan(10)
  }
  // The clock goes back to the top
  await page.getByTestId("chat-panel-emoji-category-recents").click()
  await page.waitForTimeout(350)
  expect(await scroll(page).evaluate((element) => element.scrollTop)).toBe(0)
  expect(await chosen(page)).toBe("Frequently Used")
})

test("iOS: a pick goes into the draft and joins the recent ones, the backspace takes a whole emoji, the X clears them", async ({ page }) => {
  await openPanel(page, "ios")
  await page.getByTestId("chat-panel-emoji-emoji-Grinning face").click()
  await expect(draft(page)).toHaveValue("😀")
  // The flags are far down: their tab reaches them
  await page.getByTestId("chat-panel-emoji-category-group:Flags").click()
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
  await expect(page.getByTestId("chat-panel-emoji-category-recents")).toHaveCount(0)
  expect(await chosen(page)).toBe("Smileys & Emotion")
})

test("iOS: the keyboard's button and the field bring the keys back, the field's emoji button the panel", async ({ page }) => {
  await openPanel(page, "ios")
  const composer = page.getByTestId("chat-panel-composer")
  await page.getByTestId("chat-panel-emoji-keyboard").click()
  await expect(panel(page)).toHaveCount(0)
  await expect(draft(page)).toBeFocused()
  // No panel and no keyboard in the browser: the composer at the screen's end again, 26 from the sides
  expect(await composer.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("26px")
  await page.getByTestId("chat-panel-toggle").click()
  await expect(panel(page)).toBeVisible()
  await expect(draft(page)).not.toBeFocused()
  // It rises as the keys would, the composer's sides with it
  await expect.poll(() => composer.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("8px")
  // The field's own focus brings the keys back too
  await draft(page).click()
  await expect(panel(page)).toHaveCount(0)
})

/** The y of a part's top in each frame for a while from now, as an action runs. */
async function framesOf(page: Page, testId: string, act: () => Promise<void>) {
  await page.evaluate((id) => {
    const node = document.querySelector(`[data-testid="${id}"]`)!
    const out: number[] = []
    ;(window as unknown as { frames_: number[] }).frames_ = out
    const start = performance.now()
    const step = () => {
      out.push(node.getBoundingClientRect().y)
      if (performance.now() - start < 900) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, testId)
  await act()
  await page.waitForTimeout(1000)
  return page.evaluate(() => (window as unknown as { frames_: number[] }).frames_)
}

test("iOS: the panel takes the drawn keys' place in one frame and gives it back so, nothing over them moving; from rest it rises as they do", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("composer-keys-open").click()
  const input = page.getByTestId("composer-keys-input")
  await input.click()
  await expect(page.getByTestId("keyboard")).toBeVisible()
  await page.waitForTimeout(600)
  const toggle = page.getByTestId("composer-keys-toggle")
  const keysAt = (await page.getByTestId("keyboard").boundingBox())!
  // The keys for the panel: the composer stays in every frame, the keys gone at once, the panel in their place
  const swap = await framesOf(page, "composer-keys-add", () => toggle.click())
  expect(swap.length).toBeGreaterThan(20)
  for (const y of swap) expect(y).toBeCloseTo(swap[0], 0)
  await expect(page.getByTestId("keyboard")).toBeHidden()
  const panelAt = (await page.getByTestId("composer-keys-panel").boundingBox())!
  expect(panelAt.y).toBeCloseTo(keysAt.y, 0)
  // And back: the keys in the panel's place, the composer still
  const back = await framesOf(page, "composer-keys-add", () => toggle.click())
  for (const y of back) expect(y).toBeCloseTo(swap[0], 0)
  await expect(page.getByTestId("composer-keys-panel")).toHaveCount(0)
  await expect(input).toBeFocused()
  // From rest the panel rises as the keys would: the composer goes up with it, never down, from its place at rest
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await expect(page.getByTestId("keyboard")).toBeHidden()
  await page.waitForTimeout(800)
  const rise = await framesOf(page, "composer-keys-add", () => toggle.click())
  expect(rise[0] - rise[rise.length - 1]).toBeGreaterThan(150)
  expect(rise[rise.length - 1]).toBeCloseTo(swap[0], 0)
  for (let index = 1; index < rise.length; index++) expect(rise[index]).toBeLessThanOrEqual(rise[index - 1] + 0.5)
  // Moving: more than three frames between its place at rest and its place over the panel
  expect(rise.filter((y) => y < rise[0] - 1 && y > rise[rise.length - 1] + 1).length).toBeGreaterThan(3)
})

test("iOS: a search: the field with Cancel, the finds in one grid, none of the groups chosen; Cancel and Escape end it", async ({ page }) => {
  await openPanel(page, "ios")
  // Down in the grid: a search brings it back to the top
  await scrollTo(page, 20)
  await pressField(page)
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
  // The groups' tabs stay with the keys down, none chosen
  await expect(page.getByTestId("chat-panel-emoji-categories").getByRole("tab")).toHaveCount(10)
  expect(await page.locator('[data-testid^="chat-panel-emoji-category-"][aria-selected="true"]').count()).toBe(0)
  // Nothing found
  await field(page).fill("zzzz")
  await expect(page.getByTestId("chat-panel-emoji").getByText("No Emoji Found")).toBeVisible()
  // Cancel: the search goes, the field back in its place
  await page.getByTestId("chat-panel-emoji-cancel").click()
  await expect(page.getByTestId("chat-panel-emoji-cancel")).toHaveCount(0)
  await expect(field(page)).toHaveValue("")
  expect((await at(page, "chat-panel-emoji-field")).y).toBeCloseTo(12, 0)
  expect(await chosen(page)).toBe("Frequently Used")
  // Escape ends it too
  await pressField(page)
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
  await pressField(page, "probe-panel")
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

test("in a browser the field, the grid's one stop, the letters' key, the groups' tabs and the backspace take the Tab key, the arrows move in the grid", async ({ page }) => {
  await openPanel(page, "ios")
  await page.locator('[data-emoji="0:0"]').focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.locator('[data-emoji="0:1"]')).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.locator('[data-emoji="1:1"]')).toBeFocused()
  // From the grid on: the letters' key, then the tabs
  await page.keyboard.press("Tab")
  await expect(page.getByTestId("chat-panel-emoji-keyboard")).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByTestId("chat-panel-emoji-category-recents")).toBeFocused()
  await page.locator('[data-emoji="1:1"]').focus()
  await page.keyboard.press("Enter")
  await expect(draft(page)).toHaveValue(/.+/)
})

test("Android: 8 square columns, the headings at the start, the foot's keys of 48dp on its row of 48", async ({ page }) => {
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
  expect([keyboard.width, keyboard.height]).toEqual([48, 48])
  expect(keyboard.y + keyboard.height).toBeCloseTo(outer.height, 0)
})

for (const [platform, scheme] of [
  ["ios", "light"],
  ["ios", "dark"],
  ["android", "light"],
] as const) {
  test(`the panel's look: ${platform} ${scheme}`, async ({ page }) => {
    await openPanel(page, platform, scheme)
    // The pointer off the panel, so no part of it is drawn hovered
    await page.mouse.move(0, 0)
    await expect(page.getByTestId("chat-panel")).toHaveScreenshot(`emoji-keyboard-${platform}-${scheme}.png`)
  })
}
