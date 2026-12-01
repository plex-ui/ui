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
/** A press on the field's hint, which the feelings after it draw: it takes the field's focus, as a hand's would. */
const pressField = (page: Page, id = "chat-panel-emoji") => page.getByTestId(`${id}-feelings`).getByText("Search Emoji").click()

test("iOS: the panel takes the keyboard's place under the composer, the strip, the field and the grid as the messenger's", async ({ page }) => {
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
  // The strip: items 28 every 36.5 from 12 in, their middles 25 under the top, a chosen one's fill round; the recent
  // ones' clock first, then Unicode's groups folded into one item, its cells of 26 2 in, as the messenger's
  const recents = await at(page, "chat-panel-emoji-strip-recents")
  const set = await at(page, "chat-panel-emoji-strip-set")
  const smileys = await at(page, "chat-panel-emoji-strip-group:Smileys & Emotion")
  expect(recents).toEqual({ x: 12, y: 11, width: 28, height: 28 })
  expect(set.x - recents.x).toBeCloseTo(36.5, 1)
  expect(set.width).toBeCloseTo(28, 0)
  expect(smileys.x - set.x).toBeCloseTo(2, 1)
  expect(smileys.width).toBeCloseTo(26, 1)
  expect(await chosen(page)).toBe("Frequently Used")
  expect(await page.getByTestId("chat-panel-emoji-strip-recents").evaluate((element) => getComputedStyle(element).borderTopLeftRadius)).toBe("14px")
  expect(await page.locator('[data-testid^="chat-panel-emoji-strip-"]').count()).toBe(11)
  // The messenger's feelings after the field's hint
  expect(await page.locator('[data-testid^="chat-panel-emoji-feeling-"]').count()).toBe(7)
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

test("iOS: the strip stays, the field scrolls away under it, the group's heading stays under it, a strip item jumps to its group", async ({ page }) => {
  await openPanel(page, "ios")
  const sticky = page.getByTestId("chat-panel-emoji-sticky")
  await expect(sticky).toHaveCount(0)
  // The field moves with the grid, under the strip, which stays
  await scrollTo(page, 40)
  expect((await at(page, "chat-panel-emoji-field")).y).toBeCloseTo(57 - 40, 0)
  expect((await at(page, "chat-panel-emoji-strip-recents")).y).toBe(11)
  // Past the first heading: it stays under the strip, in the panel's color, hidden from a screen reader (the grid's
  // says it)
  await scrollTo(page, 70)
  await expect(sticky).toHaveText("Frequently Used")
  expect((await at(page, "chat-panel-emoji-sticky")).y).toBe(50)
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
  expect((await at(page, "chat-panel-emoji-sticky")).y).toBeCloseTo(50 - 16, 0)
  await scrollTo(page, gridTop + nextTop + 1)
  await expect(sticky).toHaveText("Smileys & Emotion")
  // A strip item jumps to its group: its heading under the strip, the item chosen, the strip and the foot staying
  await scrollTo(page, 0)
  await page.getByTestId("chat-panel-emoji-strip-group:Animals & Nature").click()
  await page.waitForTimeout(500)
  await expect(sticky).toHaveText("Animals & Nature")
  const animals = page.getByTestId("chat-panel-emoji-grid").getByRole("heading", { name: "Animals & Nature" })
  expect((await animals.boundingBox())!.y).toBeCloseTo((await panel(page).boundingBox())!.y + 50 + 7, 0)
  expect(await chosen(page)).toBe("Animals & Nature")
  expect((await at(page, "chat-panel-emoji-strip-recents")).y).toBe(11)
  expect((await at(page, "chat-panel-emoji-keyboard")).y).toBe(335 - 8 - 40)
  // Back to the top: the strip shows the recent ones chosen
  await scrollTo(page, 0)
  expect(await chosen(page)).toBe("Frequently Used")
  await page.getByTestId("chat-panel-emoji-strip-group:Flags").click()
  await page.waitForTimeout(350)
  await expect(sticky).toHaveText("Flags")
  // The clock goes back to the top
  await scrollTo(page, 10)
  await page.getByTestId("chat-panel-emoji-strip-recents").click()
  await page.waitForTimeout(350)
  expect(await scroll(page).evaluate((element) => element.scrollTop)).toBe(0)
})

test("iOS: a feeling in the field shows its emoji alone, the strip keeping its items with none chosen; the back arrow or an item lets it go", async ({ page }) => {
  await openPanel(page, "ios")
  const love = page.getByTestId("chat-panel-emoji-feeling-love")
  await love.click()
  await expect(love).toHaveAttribute("aria-pressed", "true")
  // Its emoji alone, under no heading; the strip's items stay, none of them chosen
  await expect(page.getByTestId("chat-panel-emoji-grid").getByRole("heading")).toHaveCount(0)
  expect(await page.locator("[data-emoji]").count()).toBeLessThan(30)
  await expect(page.getByTestId("chat-panel-emoji-strip-recents")).toBeVisible()
  expect(await page.locator('[data-testid^="chat-panel-emoji-strip-"][aria-selected="true"]').count()).toBe(0)
  // The magnifier a back arrow, which lets the feeling go
  const back = page.getByTestId("chat-panel-emoji-back")
  await back.click()
  await expect(back).toHaveCount(0)
  await expect(love).toHaveAttribute("aria-pressed", "false")
  expect(await chosen(page)).toBe("Frequently Used")
  // A strip item lets it go too and jumps to its group
  await love.click()
  await page.getByTestId("chat-panel-emoji-strip-group:Smileys & Emotion").click()
  await page.waitForTimeout(500)
  await expect(page.getByTestId("chat-panel-emoji-sticky")).toHaveText("Smileys & Emotion")
  expect(await chosen(page)).toBe("Smileys & Emotion")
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

test("iOS: a search: the strip goes, the field at the top with Cancel, the finds in one grid, Cancel and Escape end it", async ({ page }) => {
  await openPanel(page, "ios")
  // The field partly under the strip: a press brings the grid back to the top
  await scrollTo(page, 20)
  await pressField(page)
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
