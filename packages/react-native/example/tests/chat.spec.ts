import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

/** The bubble's own box (the fill and the corners) of a message, by the message's test id. */
const bubble = (page: Page, id: string) => page.getByTestId(`${id}-bubble`).locator(":scope > div").first()
const box = async (page: Page, id: string) => (await bubble(page, id).boundingBox())!
const fill = (page: Page, id: string) => bubble(page, id).evaluate((element) => getComputedStyle(element).backgroundColor)
const corners = (page: Page, id: string) =>
  bubble(page, id).evaluate((element) => {
    const style = getComputedStyle(element)
    return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
  })
const tails = (page: Page, id: string) => page.getByTestId(`${id}-bubble`).locator("svg").count()

test("iOS: Messages' capsule, the tail on the last of a run, 4 within a run and 10 between", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  // One line: 20.33 of text and 10 a side (iOS 27.2's 40.33), radius 20
  const respect = await box(page, "chat-out-2")
  expect(Math.abs(respect.height - 40.33)).toBeLessThan(1)
  expect(await corners(page, "chat-out-2")).toEqual(["20px", "20px", "20px", "20px"])
  // The first of a run has no tail; the last and a single one do
  expect(await tails(page, "chat-out-2")).toBe(0)
  expect(await tails(page, "chat-out-3")).toBe(1)
  expect(await tails(page, "chat-in-1")).toBe(0)
  expect(await tails(page, "chat-in-2")).toBe(1)
  expect(await tails(page, "chat-out-1")).toBe(1)
  // 4 between the bubbles of a run, 10 between runs
  const last = await box(page, "chat-out-3")
  expect(Math.abs(last.y - (respect.y + respect.height) - 4)).toBeLessThan(0.6)
  const out1 = await box(page, "chat-out-1")
  const in1 = await box(page, "chat-in-1")
  expect(Math.abs(in1.y - (out1.y + out1.height) - 10)).toBeLessThan(0.6)
  // Outgoing at the trailing side 16 in, incoming at the leading side 16 in; at most 75.7% of the row between them
  const viewport = page.viewportSize()!.width
  expect(Math.abs(viewport - (out1.x + out1.width) - 16)).toBeLessThan(0.6)
  expect(Math.abs(in1.x - 16)).toBeLessThan(0.6)
  expect(out1.width).toBeLessThanOrEqual((viewport - 32) * 0.757 + 0.5)
  // Messages' gray, the accent and its white words
  expect(await fill(page, "chat-in-1")).toBe("rgb(233, 233, 235)")
  expect(await fill(page, "chat-out-1")).toBe("rgb(2, 133, 255)")
  const words = await page.getByTestId("chat-out-1-bubble").getByText(/Is the lake/).evaluate((element) => getComputedStyle(element).color)
  expect(words).toBe("rgb(255, 255, 255)")
  // The tail hangs 6.78 under the body, in the bubble's color
  const tail = (await page.getByTestId("chat-out-3-bubble").locator("svg").boundingBox())!
  expect(Math.abs(tail.y + tail.height - (last.y + last.height) - 7)).toBeLessThan(0.6)
  expect(await page.getByTestId("chat-out-3-bubble").locator("svg path").evaluate((element) => getComputedStyle(element).fill)).toBe("rgb(2, 133, 255)")
  // The status under the last outgoing, 6 under the body and 21 in from its side
  const seen = (await page.getByTestId("chat-out-3").getByText("Seen", { exact: true }).boundingBox())!
  expect(seen.y).toBeGreaterThan(last.y + last.height + 4)
  expect(Math.abs(last.x + last.width - (seen.x + seen.width) - 21)).toBeLessThan(1.5)
})

test("iOS at night: the incoming gray of Messages' dark scheme", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "chat" })
  expect(await fill(page, "chat-in-1")).toBe("rgb(38, 38, 41)")
  const words = await page.getByTestId("chat-in-1-bubble").getByText(/Colder/).evaluate((element) => getComputedStyle(element).color)
  expect(words).toBe("rgb(255, 255, 255)")
})

test("Android: Google Messages' corners, no tails, 2 within a run and 16 between", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  // Small corners between the bubbles of a run, on the sender's side
  expect(await corners(page, "chat-in-1")).toEqual(["20px", "20px", "20px", "4px"])
  expect(await corners(page, "chat-in-2")).toEqual(["4px", "20px", "20px", "20px"])
  expect(await corners(page, "chat-out-2")).toEqual(["20px", "20px", "4px", "20px"])
  expect(await corners(page, "chat-out-3")).toEqual(["20px", "4px", "20px", "20px"])
  expect(await tails(page, "chat-out-3")).toBe(0)
  const in1 = await box(page, "chat-in-1")
  const in2 = await box(page, "chat-in-2")
  expect(Math.abs(in2.y - (in1.y + in1.height) - 2)).toBeLessThan(0.6)
  const out2 = await box(page, "chat-out-2")
  expect(Math.abs(out2.y - (in2.y + in2.height) - 16)).toBeLessThan(0.6)
  // 8 from the sides; one line of 24 and 8 a side
  expect(Math.abs(in1.x - 8)).toBeLessThan(0.6)
  expect(Math.abs(in1.height - 40)).toBeLessThan(0.6)
})

test("a failed send retries: the red mark on iOS, a press on the bubble on Android", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const failed = page.getByTestId("chat-failed")
  await expect(failed.getByText("Not Delivered")).toBeVisible()
  const color = await failed.getByText("Not Delivered").evaluate((element) => getComputedStyle(element).color)
  expect(color).not.toBe("rgb(0, 0, 0)")
  await page.getByRole("button", { name: "Try Again" }).click()
  await expect(failed.getByText("Delivered", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Try Again" })).toHaveCount(0)

  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  await page.reload()
  await expect(page.getByTestId("chat-failed").getByText("Not Delivered")).toBeVisible()
  await expect(page.getByRole("button", { name: "Try Again" })).toHaveCount(0)
  // The bubble is the retry, a button (its hint, the retry's name, is a phone's)
  await expect(page.getByTestId("chat-failed-bubble")).toHaveAttribute("role", "button")
  await page.getByTestId("chat-failed-bubble").click()
  await expect(page.getByTestId("chat-failed").getByText("Delivered", { exact: true })).toBeVisible()
})

test("a group chat names the sender over the bubble; a photo fills its bubble with no tail", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const name = (await page.getByTestId("chat-author").getByText("Sam", { exact: true }).boundingBox())!
  const first = await box(page, "chat-author")
  expect(name.y + name.height).toBeLessThanOrEqual(first.y + 0.5)
  expect(Math.abs(name.x - (first.x + 15))).toBeLessThan(1.5)
  const photo = await box(page, "chat-photo")
  expect([Math.round(photo.width), Math.round(photo.height)]).toEqual([240, 180])
  expect(await tails(page, "chat-photo")).toBe(0)
  expect(await bubble(page, "chat-photo").evaluate((element) => getComputedStyle(element).overflow)).toBe("hidden")
  // Named by the app, the photo is one image to a screen reader
  await expect(page.getByRole("img", { name: "Photo" })).toBeVisible()
})

test("a touch and hold lifts the bubble for its menu", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-menu-bubble").click({ button: "right" })
  await expect(page.getByRole("menuitem", { name: "Reply" })).toBeVisible()
  await page.getByRole("menuitem", { name: "Reply" }).click()
  await expect(page.getByText("Last: Reply")).toBeVisible()
})

/** The lifted bubble (the copy over the dimming), the reactions bar and its items, the menu: their boxes. */
async function reactionsLayout(page: Page) {
  const bar = page.getByRole("toolbar", { name: "Reactions" })
  await expect(bar).toBeVisible()
  // Placed once both are measured: the bar's foot stays put between two reads
  // (a bar opened again while the last one goes is drawn anew: between the two it has no box)
  await expect.poll(async () => (await bar.boundingBox())?.y ?? -1, { timeout: 2000 }).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  const items = await bar.getByRole("button").evaluateAll((elements) =>
    elements.map((element) => {
      const r = element.getBoundingClientRect()
      return { name: element.getAttribute("aria-label"), x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )
  return { bar: (await bar.boundingBox())!, lifted: (await page.getByTestId("chat-menu-bubble").last().boundingBox())!, menu: (await page.getByRole("menu").boundingBox())!, items }
}

for (const [platform, look] of [
  ["ios", { height: 46, item: 36, gap: 8, more: 30, off: 7, menuGap: 16 }],
  ["android", { height: 48, item: 40, gap: 4, more: 32, off: 8, menuGap: 8 }],
] as const) {
  test(`reactions over the lifted bubble, the menu under it, a press reacts and closes (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    await page.getByTestId("chat-menu-bubble").click({ button: "right" })
    const { bar, lifted, menu, items } = await reactionsLayout(page)
    // A capsule of the six and More, its foot over the bubble, at the bubble's end (the right third)
    expect(bar.height).toBeCloseTo(look.height, 0)
    expect(lifted.y - (bar.y + bar.height)).toBeCloseTo(look.off, 0)
    expect(bar.x + bar.width).toBeCloseTo(lifted.x + lifted.width, 0)
    expect(items.map((item) => item.name)).toEqual(["Heart", "Thumbs Up", "Thumbs Down", "Ha Ha", "Exclamation Marks", "Question Mark", "More Reactions"])
    expect(items[0].width).toBeCloseTo(look.item, 0)
    expect(items[1].x - (items[0].x + items[0].width)).toBeCloseTo(look.gap, 0)
    expect(items[6].width).toBeCloseTo(look.more, 0)
    // Each item stands on the capsule's middle
    for (const item of items) expect(item.y + item.height / 2).toBeCloseTo(bar.y + bar.height / 2, 0)
    // The menu under the bubble, though it stands in the screen's lower half
    expect(menu.y - (lifted.y + lifted.height)).toBeCloseTo(look.menuGap, 0)
    await page.getByRole("button", { name: "Thumbs Up" }).click()
    // The lifted bubble goes back from where it stood (it went to the screen's middle at no size)
    const going = (await page.getByTestId("chat-menu-bubble").last().boundingBox())!
    expect(going.width).toBeCloseTo(lifted.width, 0)
    expect(going.y).toBeCloseTo(lifted.y, 0)
    await expect(page.getByRole("toolbar", { name: "Reactions" })).toHaveCount(0)
    await expect(page.getByRole("menu")).toHaveCount(0)
    await expect(page.getByText("Last: Thumbs Up")).toBeVisible()
    // The chosen one is marked the next time
    await page.getByTestId("chat-menu-bubble").click({ button: "right" })
    await expect(page.getByRole("button", { name: "Thumbs Up" })).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("button", { name: "Heart" })).not.toHaveAttribute("aria-pressed", "true")
  })
}

test("the keyboard reaches the reactions: Tab from the menu, the arrows round the row, Enter reacts", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-menu-bubble").click({ button: "right" })
  await reactionsLayout(page)
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.getAttribute("role") ?? "")
  await expect.poll(focused).toBe("menu")
  // The menu's items first, then the bar's
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab")
  await expect.poll(focused).toBe("Heart")
  await page.keyboard.press("ArrowRight")
  await expect.poll(focused).toBe("Thumbs Up")
  await page.keyboard.press("End")
  await expect.poll(focused).toBe("More Reactions")
  await page.keyboard.press("ArrowRight")
  await expect.poll(focused).toBe("Heart")
  await page.keyboard.press("ArrowLeft")
  await expect.poll(focused).toBe("More Reactions")
  await page.keyboard.press("Home")
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Enter")
  await expect(page.getByText("Last: Thumbs Down")).toBeVisible()
  await expect(page.getByRole("menu")).toHaveCount(0)
})

test("a bubble at the screen's top comes down under its reactions (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const trigger = page.getByTestId("chat-menu-bubble")
  // The gallery's bar stays over its screens: the bubble is moved to 10 from the window's top
  await trigger.evaluate((element) => {
    const holder = element.parentElement as HTMLElement
    holder.style.transform = `translateY(${10 - element.getBoundingClientRect().y}px)`
  })
  const at = (await trigger.boundingBox())!
  expect(at.y).toBeCloseTo(10, 0)
  // Under the gallery's bar a pointer cannot reach it: the right click is sent to it
  await trigger.dispatchEvent("contextmenu", { bubbles: true, cancelable: true })
  const { bar, lifted, menu } = await reactionsLayout(page)
  // The bar keeps on the screen, 7 over the bubble, which came down for it; the menu under the bubble
  expect(bar.y).toBeGreaterThanOrEqual(0)
  expect(lifted.y).toBeGreaterThan(at.y)
  expect(lifted.y - (bar.y + bar.height)).toBeCloseTo(7, 0)
  expect(menu.y).toBeGreaterThan(lifted.y + lifted.height)
})

/** Moves the bubble to `y` from the window's top (the gallery's bar stays over its screens) and opens its menu. */
async function openAt(page: Page, y: number) {
  const trigger = page.getByTestId("chat-menu-bubble")
  await trigger.evaluate((element, to) => {
    const holder = element.parentElement as HTMLElement
    holder.style.transform = `translateY(${to - element.getBoundingClientRect().y}px)`
  }, y)
  await trigger.dispatchEvent("contextmenu", { bubbles: true, cancelable: true })
  return reactionsLayout(page)
}

const apart = (a: { y: number; height: number }, b: { y: number; height: number }) => a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5

for (const platform of ["ios", "android"] as const) {
  test(`a short window: the menu takes the room left, covering neither the bubble nor its reactions (${platform})`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: platform === "ios" ? 250 : 300 })
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    const { bar, lifted, menu } = await openAt(page, 150)
    expect(apart(menu, bar)).toBe(true)
    expect(apart(menu, lifted)).toBe(true)
    expect(apart(bar, lifted)).toBe(true)
    // Within the window, its rows scrolling
    expect(menu.y).toBeGreaterThanOrEqual(0)
    expect(menu.y + menu.height).toBeLessThanOrEqual(platform === "ios" ? 250 : 300)
  })
}

test("a bubble too tall to leave room on either side: the menu covers the bubble, never the reactions (android)", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 300 })
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  // A long message: 180 tall at 65 leaves 39 under it and less over its reactions
  await page.getByTestId("chat-menu-bubble").evaluate((element) => {
    ;(element as HTMLElement).style.minHeight = "180px"
  })
  expect((await page.getByTestId("chat-menu-bubble").first().boundingBox())!.height).toBeGreaterThanOrEqual(179)
  const { bar, menu } = await openAt(page, 65)
  expect(apart(menu, bar)).toBe(true)
  expect(menu.y).toBeGreaterThanOrEqual(bar.y + bar.height + 8 - 0.5)
  expect(menu.y + menu.height).toBeLessThanOrEqual(300)
  // Its first row takes a press: nothing of the bar lies over it
  const first = page.getByRole("menuitem").first()
  const box = (await first.boundingBox())!
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[role=menuitem]") != null, [box.x + box.width / 2, box.y + box.height / 2])
  expect(hit).toBe(true)
})

test("opened again while it still closes, the reactions come back in their place", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const trigger = page.getByTestId("chat-menu-bubble").first()
  await trigger.click({ button: "right" })
  const first = await reactionsLayout(page)
  await page.getByRole("button", { name: "Heart" }).click()
  await trigger.dispatchEvent("contextmenu", { bubbles: true, cancelable: true })
  const again = await reactionsLayout(page)
  expect(again.bar.y).toBeCloseTo(first.bar.y, 0)
  expect(again.bar.x).toBeCloseTo(first.bar.x, 0)
})

/** The parts of the conversation's bar from its top-left corner: Back, the title's button, its picture and capsule, the name. */
const conversationBar = (page: Page) =>
  page.getByTestId("chat-bar").evaluate((bar) => {
    const origin = bar.getBoundingClientRect()
    const at = (element: Element | null | undefined) => {
      if (!element) return null
      const box = element.getBoundingClientRect()
      return { x: +(box.x - origin.x).toFixed(2), y: +(box.y - origin.y).toFixed(2), width: +box.width.toFixed(2), height: +box.height.toFixed(2) }
    }
    const title = bar.querySelector('[role="button"][aria-label="Lake trip"]')!
    const boxes = Array.from(title.querySelectorAll("div"))
    const sized = (width: number | null, height: number) => boxes.find((element) => {
      const box = element.getBoundingClientRect()
      return Math.abs(box.height - height) < 0.3 && (width == null || Math.abs(box.width - width) < 0.3)
    })
    const name = boxes.find((element) => element.textContent === "Lake trip" && element.children.length === 0)!
    return {
      back: at(bar.querySelector('[data-testid="chat-bar-back"]')),
      title: at(title),
      avatar60: at(sized(60, 60)),
      avatar36: at(sized(36, 36)),
      capsule: at(sized(null, 33)),
      name: at(name),
      font: [getComputedStyle(name).fontSize, getComputedStyle(name).fontWeight, getComputedStyle(name).fontFamily],
      chevron: at(Array.from(title.querySelectorAll("svg")).pop()),
      call: at(bar.querySelector('[aria-label="Call"]')),
    }
  })

test("iOS: a conversation's bar as Messages', the picture 60 over the name's capsule of 33, a chevron after the name", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bar = await conversationBar(page)
  const width = (await page.getByTestId("chat-bar").boundingBox())!.width
  // The picture in the middle, its top on Back's
  expect(bar.avatar60!.x + 30).toBeCloseTo(width / 2, 0)
  expect(bar.avatar60!.y).toBeCloseTo(bar.back!.y, 0)
  // The capsule under it, its top 5.33 under the picture's foot
  expect(bar.capsule!.y).toBeCloseTo(bar.avatar60!.y + 60 - 5.33, 1)
  expect(bar.capsule!.x + bar.capsule!.width / 2).toBeCloseTo(width / 2, 0)
  // The name 17 semibold 14 in, its middle on the capsule's; the chevron's glyph 6.67 after it and 11.67 from the end
  expect(bar.font[0]).toBe("17px")
  // The example's Inter takes a family a weight (Inter_600SemiBold)
  expect(Number(bar.font[1]) >= 590 || /600|semi/i.test(bar.font[2])).toBe(true)
  expect(bar.name!.x - bar.capsule!.x).toBeCloseTo(14, 1)
  expect(bar.name!.y + bar.name!.height / 2).toBeCloseTo(bar.capsule!.y + 16.5, 0)
  expect(bar.chevron!.x + (21 * 9) / 24 - (bar.name!.x + bar.name!.width)).toBeCloseTo(6.67, 1)
  expect(bar.capsule!.x + bar.capsule!.width - (bar.chevron!.x + (21 * 17) / 24)).toBeCloseTo(11.67, 0)
  // One button named by the name opens the details
  await page.getByTestId("chat-bar").getByRole("button", { name: "Lake trip" }).click()
  await expect(page.getByText("Details opened: 1")).toBeVisible()
})

test("Android: a conversation's bar as Google Messages', the picture 36 8 after Back, the name 12 after it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const bar = await conversationBar(page)
  expect(bar.avatar36!.x).toBeCloseTo(bar.back!.x + bar.back!.width + 8, 0)
  expect(bar.avatar36!.y + 18).toBeCloseTo(bar.back!.y + bar.back!.height / 2, 0)
  expect(bar.name!.x).toBeCloseTo(bar.avatar36!.x + 36 + 12, 0)
  expect(bar.font[0]).toBe("18px")
  expect(Number(bar.font[1]) === 400 && !/[5-9]00|medium|semi|bold/i.test(bar.font[2])).toBe(true)
  expect(bar.call).not.toBeNull()
})
