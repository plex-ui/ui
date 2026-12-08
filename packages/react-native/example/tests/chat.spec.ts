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

test("iOS: the messenger's bubble, radius 16 and 8 in a run, its tail on the last, 2 within a run and 6.67 between", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  // One line is 33 tall (the first baseline 21.67 under the top, the foot 11.33 under it); radius 16, 8 between the
  // bubbles of a run on the sender's side
  const respect = await box(page, "chat-out-2")
  expect(respect.height).toBeCloseTo(33, 1)
  expect(await corners(page, "chat-out-2")).toEqual(["16px", "16px", "8px", "16px"])
  expect(await corners(page, "chat-out-3")).toEqual(["16px", "8px", "16px", "16px"])
  expect(await corners(page, "chat-in-1")).toEqual(["16px", "16px", "16px", "8px"])
  expect(await corners(page, "chat-in-2")).toEqual(["8px", "16px", "16px", "16px"])
  expect(await corners(page, "chat-out-1")).toEqual(["16px", "16px", "16px", "16px"])
  // The first of a run has no tail; the last and a single one do
  expect(await tails(page, "chat-out-2")).toBe(0)
  expect(await tails(page, "chat-out-3")).toBe(1)
  expect(await tails(page, "chat-in-1")).toBe(0)
  expect(await tails(page, "chat-in-2")).toBe(1)
  expect(await tails(page, "chat-out-1")).toBe(1)
  // 2 between the bubbles of a run, 6.67 between runs
  const last = await box(page, "chat-out-3")
  expect(last.y - (respect.y + respect.height)).toBeCloseTo(2, 1)
  const out1 = await box(page, "chat-out-1")
  const in1 = await box(page, "chat-in-1")
  expect(in1.y - (out1.y + out1.height)).toBeCloseTo(20 / 3, 1)
  // 10 from the screen's edge on the sender's side, at least 41 from the other
  const viewport = page.viewportSize()!.width
  expect(viewport - (out1.x + out1.width)).toBeCloseTo(10, 1)
  expect(in1.x).toBeCloseTo(10, 1)
  expect(out1.width).toBeLessThanOrEqual(viewport - 51 + 0.5)
  // The text 10 in at the sides, its first baseline 21.67 under the top
  const text = await bubble(page, "chat-out-1").evaluate((element) => {
    const words = Array.from(element.querySelectorAll("div")).find((one) => one.firstChild?.nodeType === 3 && /Is the lake/.test(one.textContent ?? ""))!
    const range = document.createRange()
    range.selectNodeContents(words.firstChild!)
    // The first line's box
    const rect = range.getClientRects()[0]!
    const size = parseFloat(getComputedStyle(words).fontSize)
    return { x: rect.x, baseline: rect.y + (rect.height - size * 1.211) / 2 + size * 0.969, size, line: getComputedStyle(words).lineHeight }
  })
  expect(text.x - out1.x).toBeCloseTo(10, 1)
  expect(text.baseline - out1.y).toBeCloseTo(65 / 3, 0)
  expect(text.size).toBe(17)
  expect(parseFloat(text.line)).toBeCloseTo(68 / 3, 1)
  // Others' white (a grouped list's cell on the conversation's gray canvas), the reader's by day the messenger's light
  // green under black words
  expect(await fill(page, "chat-in-1")).toBe("rgb(255, 255, 255)")
  expect(await page.getByTestId("chat").evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(243, 243, 243)")
  expect(await fill(page, "chat-out-1")).toBe("rgb(217, 253, 211)")
  const words = await page.getByTestId("chat-out-1-bubble").getByText(/Is the lake/).evaluate((element) => getComputedStyle(element).color)
  expect(words).toBe("rgb(0, 0, 0)")
  // The tail at the body's bottom corner, its foot the bubble's, its tip 4.75 out in a drawing 5 out (whole points, so
  // the web does not move it half a pixel), reaching 17 up into the corner, in the bubble's color; the incoming one
  // at the other side
  const tail = (await page.getByTestId("chat-out-3-bubble").locator("svg").boundingBox())!
  expect(tail.y + tail.height).toBeCloseTo(last.y + last.height, 1)
  expect(tail.height).toBeCloseTo(17, 1)
  expect(tail.x + tail.width - (last.x + last.width)).toBeCloseTo(5, 1)
  expect(await page.getByTestId("chat-out-3-bubble").locator("svg path").evaluate((element) => getComputedStyle(element).fill)).toBe("rgb(217, 253, 211)")
  const in2 = await box(page, "chat-in-2")
  const inTail = (await page.getByTestId("chat-in-2-bubble").locator("svg").boundingBox())!
  expect(in2.x - inTail.x).toBeCloseTo(5, 1)
  // The status under the last outgoing, 6 under the body and in line with its words
  const seen = (await page.getByTestId("chat-out-3").getByText("Seen", { exact: true }).boundingBox())!
  expect(seen.y).toBeGreaterThan(last.y + last.height + 4)
  expect(Math.abs(last.x + last.width - (seen.x + seen.width) - 10)).toBeLessThan(1.5)
})

test("iOS at night: the incoming gray of Messages' dark scheme", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "chat" })
  expect(await fill(page, "chat-in-1")).toBe("rgb(38, 38, 41)")
  const words = await page.getByTestId("chat-in-1-bubble").getByText(/Colder/).evaluate((element) => getComputedStyle(element).color)
  expect(words).toBe("rgb(255, 255, 255)")
})

test("Android: Telegram's bubble, radius 17 and 6 in a run, its tail on the last, 2 within a run and 7 between", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  // Small corners between the bubbles of a run, on the sender's side; the last of a run square over its tail
  expect(await corners(page, "chat-in-1")).toEqual(["17px", "17px", "17px", "6px"])
  expect(await corners(page, "chat-in-2")).toEqual(["6px", "17px", "17px", "0px"])
  expect(await corners(page, "chat-out-2")).toEqual(["17px", "17px", "6px", "17px"])
  expect(await corners(page, "chat-out-3")).toEqual(["17px", "6px", "0px", "17px"])
  expect(await tails(page, "chat-out-2")).toBe(0)
  // Telegram's tail: from the body's side 11 over the foot out to its tip on the foot, in the bubble's color
  const last = await box(page, "chat-out-3")
  const tail = (await page.getByTestId("chat-out-3-bubble").locator("svg").boundingBox())!
  expect(tail.y + tail.height).toBeCloseTo(last.y + last.height, 1)
  expect(tail.height).toBeCloseTo(11, 1)
  expect(tail.x).toBeCloseTo(last.x + last.width, 1)
  expect(tail.width).toBeCloseTo(6, 1)
  expect(await page.getByTestId("chat-out-3-bubble").locator("svg path").evaluate((element) => getComputedStyle(element).fill)).toBe(await fill(page, "chat-out-3"))
  const in1 = await box(page, "chat-in-1")
  const in2 = await box(page, "chat-in-2")
  const inTail = (await page.getByTestId("chat-in-2-bubble").locator("svg").boundingBox())!
  expect(in2.x - inTail.x).toBeCloseTo(6, 1)
  expect(Math.abs(in2.y - (in1.y + in1.height) - 2)).toBeLessThan(0.6)
  const out2 = await box(page, "chat-out-2")
  expect(Math.abs(out2.y - (in2.y + in2.height) - 7)).toBeLessThan(0.6)
  // 11 from the sides; one line of 19, 7 over it and 5.5 under it
  expect(Math.abs(in1.x - 11)).toBeLessThan(0.6)
  expect(Math.abs(last.x + last.width - 393 + 11)).toBeLessThan(0.6)
  expect(Math.abs(in1.height - 31.5)).toBeLessThan(0.6)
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

test("a group chat names the sender in the bubble on iOS; a photo fills its bubble and its tail, as the messenger's", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const name = (await page.getByTestId("chat-author").getByText("Sam", { exact: true }).boundingBox())!
  const first = await box(page, "chat-author")
  expect(name.y).toBeGreaterThan(first.y)
  expect(name.y + name.height).toBeLessThan(first.y + first.height)
  expect(Math.abs(name.x - (first.x + 10))).toBeLessThan(0.5)
  // A 4:3 photo as wide as the messenger shows one, 1 inside the bubble's edge (the bubble's fill a rim round it, as
  // the messenger sets one); the Image itself unseen, keeping the bubble's size, its loading and its name
  const photo = await box(page, "chat-photo")
  expect([Math.round(photo.width), Math.round(photo.height)]).toEqual([302, 227])
  const image = (await page.getByTestId("chat-photo-bubble").locator("img").first().boundingBox())!
  expect([Math.round(image.width), Math.round(image.height)]).toEqual([300, 225])
  expect(image.x - photo.x).toBeCloseTo(1, 1)
  expect(image.y - photo.y).toBeCloseTo(1, 1)
  // The last of a run, it has the tail: one shape drawn, the bubble's outline (8 at the top on the sender's side,
  // after a run's first) running down into the tail's hook, 4.75 out at the foot, and its inner curve cut back into the
  // corner of 16 where they meet (the notch, 6.73 and 2.96 from the corner's foot); the picture drawn into all of it,
  // the tail too, under a rim of 1 of the bubble's fill inside the outline
  expect(await tails(page, "chat-photo")).toBe(1)
  const shape = page.getByTestId("chat-photo-bubble").locator("svg")
  const drawn = (await shape.boundingBox())!
  expect([drawn.x - photo.x, drawn.width, drawn.height]).toEqual([-4.75, 306.75, 227])
  const parts = await shape.evaluate((svg) => {
    const picture = svg.querySelector("image")!
    const rim = svg.querySelector("path[stroke]")!
    return {
      outline: svg.querySelector("clipPath path")!.getAttribute("d")!,
      picture: ["x", "y", "width", "height"].map((name) => Number(picture.getAttribute(name))),
      fit: picture.getAttribute("preserveAspectRatio"),
      clipped: picture.getAttribute("clip-path"),
      rim: [rim.getAttribute("stroke-width"), rim.getAttribute("stroke"), svg.querySelector(":scope > path")!.getAttribute("fill")],
      // The Image's own drawing, under a layer at 0
      unseen: (() => {
        for (let element = svg.parentElement!.querySelector("img"); element && element !== svg.parentElement; element = element.parentElement) {
          if (getComputedStyle(element).opacity !== "1") return getComputedStyle(element).opacity
        }
        return "1"
      })(),
    }
  })
  expect(parts.outline.startsWith("M 302 16 A 16 16 0 0 0 286 0 H 8 A 8 8 0 0 0 0 8 V 218.5 A 11.5 10.5 0 0 1 -4.75 227 L -4.5 227 Q")).toBe(true)
  expect(parts.outline.endsWith("A 16 16 0 0 0 16 227 H 286 A 16 16 0 0 0 302 211 Z")).toBe(true)
  const quadratic = parts.outline.match(/Q \S+ \S+ (\S+) (\S+) A/)!
  expect([Number(quadratic[1]), 227 - Number(quadratic[2])].map((value) => Math.round(value * 100) / 100)).toEqual([6.73, 2.96])
  expect(parts.picture).toEqual([-3.75, 1, 304.75, 225])
  expect(parts.fit).toBe("xMidYMid slice")
  expect(parts.clipped).toMatch(/^url\(#photo/)
  expect(parts.rim).toEqual(["2", "#ffffff", "#ffffff"])
  expect(parts.unseen).toBe("0")
  // Named by the app, the photo is one image to a screen reader
  await expect(page.getByRole("img", { name: "Photo", exact: true })).toBeVisible()
})

test("a touch and hold lifts the bubble for its menu", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-menu-bubble").click({ button: "right" })
  await expect(page.getByRole("menuitem", { name: "Reply" })).toBeVisible()
  await page.getByRole("menuitem", { name: "Reply" }).click()
  await expect(page.getByText("Last: Reply")).toBeVisible()
})

test("Android: the menu's dimming is cut around the bubble's own outline, Telegram's tail lit with it (Codex on 0.162.0)", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const bubble = page.getByTestId("chat-menu-bubble").first()
  await bubble.scrollIntoViewIfNeeded()
  const body = (await bubble.boundingBox())!
  await bubble.click({ button: "right" })
  await expect(page.getByRole("menuitem", { name: "Reply" })).toBeVisible()
  await page.waitForTimeout(400)
  // The tail stands out of the bubble's box under its corner: lit in the bubble's color, the screen beside it dimmed
  const probe = async (x: number, y: number) =>
    page.evaluate(
      ([px, py]) =>
        [...document.querySelectorAll("svg path")]
          .filter((path) => path.getAttribute("fill-rule") === "evenodd" || path.getAttribute("fillRule") === "evenodd")
          .some((path) => {
            const svg = path.ownerSVGElement!
            const point = svg.createSVGPoint()
            const box = svg.getBoundingClientRect()
            point.x = px - box.left
            point.y = py - box.top
            return (path as SVGGeometryElement).isPointInFill(point)
          }),
      [x, y] as const,
    )
  // In the dimming: beside the tail, out past its tip; not under the tail nor the body's square corner
  expect(await probe(body.x + body.width + 2, body.y + body.height - 1)).toBe(false)
  expect(await probe(body.x + body.width - 1, body.y + body.height - 1)).toBe(false)
  expect(await probe(body.x + body.width + 8, body.y + body.height - 1)).toBe(true)
  expect(await probe(body.x + body.width + 2, body.y + body.height - 14)).toBe(true)
})

test("Android: Telegram's context menu, a glass reactions pill 48 over the bubble, the popup 200 at the least under it, the chat dimmed 20%", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "dark", screen: "chat" })
  const bubble = page.getByTestId("chat-menu-bubble").first()
  await bubble.scrollIntoViewIfNeeded()
  const body = (await bubble.boundingBox())!
  await bubble.click({ button: "right" })
  await expect(page.getByRole("menuitem", { name: "Reply" })).toBeVisible()
  await page.waitForTimeout(400)
  const bar = page.getByTestId("chat-menu-reactions")
  const pill = (await bar.boundingBox())!
  expect(Math.round(pill.height)).toBe(48)
  expect(Math.abs(body.y - (pill.y + pill.height) - 8)).toBeLessThan(1)
  // The bar controls' glass: a see-through card with its rims
  const look = await bar.evaluate((element) => {
    const layer = [...element.children].map((child) => getComputedStyle(child)).find((style) => style.position === "absolute" && style.backgroundColor !== "rgba(0, 0, 0, 0)")!
    return { fill: layer.backgroundColor, radius: layer.borderTopLeftRadius, shadow: layer.boxShadow }
  })
  expect(look.fill).toMatch(/^rgba\(.*, 0\.8\)$/)
  expect(look.radius).toBe("24px")
  expect(look.shadow).toContain("inset")
  const menu = (await page.getByRole("menu").boundingBox())!
  expect(menu.width).toBeGreaterThanOrEqual(200)
  expect(menu.y).toBeGreaterThan(body.y + body.height)
  // Telegram's chat scrim: black at 20%, at night as by day
  const dim = await page.evaluate(() =>
    [...document.querySelectorAll("svg path")].filter((path) => (path.getAttribute("fill-rule") ?? path.getAttribute("fillRule")) === "evenodd").map((path) => path.getAttribute("fill-opacity")),
  )
  expect(dim).toContain("0.2")
})

test("a bubble lifted for its menu stays where it was, its tail nearer the screen's side than 16", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bubble = page.getByTestId("chat-menu-bubble").first()
  const before = (await bubble.boundingBox())!
  const width = page.viewportSize()!.width
  // The bubble's frame (its tail with it) stands nearer a side than 16
  expect(Math.min(before.x, width - before.x - before.width)).toBeLessThan(16)
  await bubble.click({ button: "right" })
  const { lifted } = await reactionsLayout(page)
  expect(lifted.x).toBeCloseTo(before.x, 0)
  expect(lifted.width).toBeCloseTo(before.width, 0)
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
      const inner = element.firstElementChild?.getBoundingClientRect()
      return { name: element.getAttribute("aria-label"), x: r.x, y: r.y, width: r.width, height: r.height, inner: inner ? inner.width : 0 }
    }),
  )
  return { bar: (await bar.boundingBox())!, lifted: (await page.getByTestId("chat-menu-bubble").last().boundingBox())!, menu: (await page.getByRole("menu").boundingBox())!, items }
}

for (const [platform, look] of [
  ["ios", { height: 46, item: 36, gap: 8, more: 30, off: 8, menuGap: 16 }],
  ["android", { height: 48, item: 40, gap: 4, more: 32, off: 8, menuGap: 8 }],
] as const) {
  test(`reactions over the lifted bubble, the menu under it, a press reacts and closes (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    await page.getByTestId("chat-menu-bubble").click({ button: "right" })
    const { bar, lifted, menu, items } = await reactionsLayout(page)
    // A capsule of the six and More, its foot over the bubble: on Android at the bubble's end (the right third); on
    // iOS a messenger's bar with its tail, by the side with more room, 27 before the bubble's body, at least 18 from
    // the screen's edge
    expect(bar.height).toBeCloseTo(look.height, 0)
    expect(lifted.y - (bar.y + bar.height)).toBeCloseTo(look.off, 0)
    if (platform === "ios") {
      const body = (await page.getByTestId("chat-menu-bubble").last().locator(":scope > div").first().boundingBox())!
      expect(bar.x).toBeCloseTo(Math.min(page.viewportSize()!.width - 18 - bar.width, body.x - 27), 0)
      await expect(page.getByTestId("chat-menu-reactions-tail-large")).toBeVisible()
    } else {
      // At the bubble's end, and 16 from the screen's sides as iOS's
      expect(bar.x + bar.width).toBeCloseTo(Math.min(lifted.x + lifted.width, page.viewportSize()!.width - 16), 0)
      expect(bar.x).toBeGreaterThanOrEqual(16 - 0.5)
    }
    expect(items.map((item) => item.name)).toEqual(["Heart", "Thumbs Up", "Thumbs Down", "Ha Ha", "Exclamation Marks", "Question Mark", "More Reactions"])
    expect(items[0].width).toBeCloseTo(look.item, 0)
    expect(items[1].x - (items[0].x + items[0].width)).toBeCloseTo(look.gap, 0)
    // More: a circle of 30 (Android's 32) in the middle of an item's room, as the messenger's
    expect(items[6].width).toBeCloseTo(look.item, 0)
    expect(items[6].inner).toBeCloseTo(look.more, 0)
    // The bar's padding at its ends: iOS's 6 (seven reactions and More make 356), Android's 4, so its More 8 from the end
    const pad = platform === "ios" ? 6 : 4
    expect(items[0].x - bar.x).toBeCloseTo(pad, 0)
    expect(bar.x + bar.width - (items[6].x + items[6].width)).toBeCloseTo(pad, 0)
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
  // The bar keeps on the screen, 8 over the bubble (a messenger's, its tail between), which came down for it; the
  // menu under the bubble
  expect(bar.y).toBeGreaterThanOrEqual(0)
  expect(lifted.y).toBeGreaterThan(at.y)
  expect(lifted.y - (bar.y + bar.height)).toBeCloseTo(8, 0)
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

/**
 * Android in a glass bar, Telegram's chat (ChatAvatarContainer in ActionBar's glass): one capsule of the bar's glass 46
 * tall in the middle of the room between Back and the actions, the picture 42 3 in, the name 17.5 Medium 7.66 after it
 * over its 13.5 status (their baselines 19.24 and 37.53 under the capsule's top), 17.33 after the longer line; a long
 * name fills the room and is cut short.
 */
test("Android: a conversation's glass bar as Telegram's chat, the picture, the name and its status in one capsule between Back and the actions", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-bar-telegram").scrollIntoViewIfNeeded()
  const measure = (id: string, name: string) =>
    page.getByTestId(id).evaluate((bar, name) => {
      const at = (element: Element | null | undefined) => {
        if (!element) return null
        const box = element.getBoundingClientRect()
        return { x: box.x, y: box.y, width: box.width, height: box.height }
      }
      const title = bar.querySelector(`[role="button"][aria-label="${name}"]`)!
      const boxes = Array.from(title.querySelectorAll("div"))
      const line = (text: string) => boxes.find((element) => element.textContent === text && element.children.length === 0)
      const buttons = Array.from(bar.querySelectorAll('[role="button"]')).filter((element) => element !== title && !title.contains(element))
      const back = buttons.find((element) => element.getAttribute("aria-label") === "Back") ?? buttons[0]
      const glass = (element: Element) => {
        let node = element as HTMLElement
        while (node.parentElement && node.parentElement !== bar && getComputedStyle(node).borderTopLeftRadius === "0px") node = node.parentElement
        return node
      }
      const actions = buttons.filter((element) => element !== back)
      const name0 = line(name)!
      return {
        back: at(glass(back)),
        actions: at(bar.querySelector('[role="toolbar"]') ?? glass(actions[0])),
        capsule: at(title),
        fill: getComputedStyle(title).backgroundColor,
        avatar: at(boxes.find((element) => Math.abs(element.getBoundingClientRect().width - 42) < 0.3 && Math.abs(element.getBoundingClientRect().height - 42) < 0.3)),
        name: at(name0),
        status: at(line("3 members")),
        font: [getComputedStyle(name0).fontSize, getComputedStyle(name0).fontWeight, getComputedStyle(name0).fontFamily, name0.scrollWidth > name0.clientWidth],
      }
    }, name)
  const bar = await measure("chat-bar-telegram", "Lake trip")
  expect(Math.round(bar.capsule.height)).toBe(46)
  expect(bar.capsule.y).toBeCloseTo(bar.back!.y, 0)
  expect(bar.fill).toMatch(/^rgba\(.*, 0\.8\)$/)
  // In the middle of the room between Back and the actions
  expect(bar.capsule.x - (bar.back!.x + bar.back!.width)).toBeCloseTo(bar.actions!.x - (bar.capsule.x + bar.capsule.width), 0)
  expect(bar.avatar!.x - bar.capsule.x).toBeCloseTo(3, 1)
  expect(bar.avatar!.y + 21).toBeCloseTo(bar.capsule.y + 23, 1)
  expect(bar.name!.x).toBeCloseTo(bar.avatar!.x + 42 + 7.66, 1)
  expect(bar.status!.x).toBeCloseTo(bar.name!.x, 1)
  expect(bar.capsule.x + bar.capsule.width - (Math.max(bar.name!.x + bar.name!.width, bar.status!.x + bar.status!.width))).toBeCloseTo(17.33, 0)
  expect(bar.font[0]).toBe("17.5px")
  expect(Number(bar.font[1]) === 500 || /500|medium/i.test(String(bar.font[2]))).toBe(true)
  // Roboto's baselines (ascent 1900/2048 of the size, in a line of 1.17 of it centered in its box)
  const baseline = (top: number, line: number, size: number) => top + (line - size * (2400 / 2048)) / 2 + size * (1900 / 2048)
  expect(baseline(bar.name!.y, bar.name!.height, 17.5) - bar.capsule.y).toBeCloseTo(19.24, 0)
  expect(baseline(bar.status!.y, bar.status!.height, 13.5) - bar.capsule.y).toBeCloseTo(37.53, 0)
  // A long name takes the room up to 6 from either neighbour and is cut short
  const long = await measure("chat-bar-telegram-long", "Saturday ride to the lake, everyone")
  expect(long.capsule.x - (long.back!.x + long.back!.width)).toBeCloseTo(long.actions!.x - (long.capsule.x + long.capsule.width), 0)
  expect(long.font[3]).toBe(true)
  // The system's larger text: the capsule grows round its lines, nothing cut (Codex on 0.178.0)
  const grown = await page.getByTestId("chat-bar-telegram").evaluate((bar) => {
    const title = bar.querySelector('[role="button"][aria-label="Lake trip"]')!
    for (const element of Array.from(title.querySelectorAll("div"))) {
      if (element.children.length === 0 && (element.textContent === "Lake trip" || element.textContent === "3 members")) {
        const style = (element as HTMLElement).style
        style.fontSize = `${parseFloat(getComputedStyle(element).fontSize) * 1.3}px`
        style.lineHeight = `${parseFloat(getComputedStyle(element).lineHeight) * 1.3}px`
      }
    }
    const capsule = title.getBoundingClientRect()
    const status = Array.from(title.querySelectorAll("div")).find((element) => element.textContent === "3 members" && element.children.length === 0)!.getBoundingClientRect()
    return { height: capsule.height, statusFoot: capsule.bottom - status.bottom }
  })
  expect(grown.height).toBeGreaterThan(48)
  expect(grown.statusFoot).toBeGreaterThan(0)
  // Pressed, the details open
  await page.getByTestId("chat-bar-telegram").getByRole("button", { name: "Lake trip" }).click()
  await expect(page.getByText(/Details opened: 1/)).toBeVisible()
})

/**
 * A messenger's bar on iOS (`avatarPlacement="end"`, measured at 430pt @3x): Back's glass circle, the name over its
 * status in a glass capsule 44 tall with the text 15.33 in, and the picture 38 in a glass circle of 44 at the end.
 */
test("iOS: a messenger's bar, the name over its status in a capsule of 44, the picture 38 in a circle of 44 at the end", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bar = await page.getByTestId("chat-bar-end").evaluate((root) => {
    const origin = root.getBoundingClientRect()
    const at = (element: Element | null | undefined) => {
      if (!element) return null
      const box = element.getBoundingClientRect()
      return { x: +(box.x - origin.x).toFixed(2), y: +(box.y - origin.y).toFixed(2), width: +box.width.toFixed(2), height: +box.height.toFixed(2) }
    }
    const title = root.querySelector('[role="button"][aria-label="Lake trip"]')!
    const sized = (scope: Element, width: number | null, height: number) =>
      Array.from(scope.querySelectorAll("div")).find((element) => {
        const box = element.getBoundingClientRect()
        return Math.abs(box.height - height) < 0.3 && (width == null || Math.abs(box.width - width) < 0.3)
      })
    const text = (content: string) => Array.from(title.querySelectorAll("div")).find((element) => element.textContent === content && element.children.length === 0)!
    const name = text("Lake trip")
    const status = text("3 members")
    // The picture's circle: the last 44 box of the bar, past its middle
    const end = Array.from(root.querySelectorAll("div"))
      .filter((element) => {
        const box = element.getBoundingClientRect()
        return Math.abs(box.width - 44) < 0.3 && Math.abs(box.height - 44) < 0.3 && box.x - origin.x > origin.width / 2
      })
      .pop()!
    return {
      width: origin.width,
      back: at(root.querySelector('[data-testid="chat-bar-end-back"]')),
      capsule: at(sized(title, null, 44)),
      name: at(name),
      status: at(status),
      fonts: [getComputedStyle(name).fontSize, getComputedStyle(name).fontWeight, getComputedStyle(name).fontFamily, getComputedStyle(status).fontSize],
      circle: at(end),
      hidden: end.closest('[aria-hidden="true"]') != null,
      picture: at(sized(end, 38, 38)),
    }
  })
  // The capsule 44 in the middle of the bar, in line with Back
  expect(bar.capsule!.height).toBeCloseTo(44, 1)
  expect(bar.capsule!.x + bar.capsule!.width / 2).toBeCloseTo(bar.width / 2, 0)
  expect(bar.capsule!.y + 22).toBeCloseTo(bar.back!.y + bar.back!.height / 2, 0)
  // The name 17 semibold over the status 12, centered in a capsule at least 150 wide for its text, 14 in (178)
  expect(bar.fonts[0]).toBe("17px")
  expect(Number(bar.fonts[1]) >= 590 || /600|semi/i.test(bar.fonts[2])).toBe(true)
  expect(bar.fonts[3]).toBe("12px")
  expect(bar.capsule!.width).toBeCloseTo(178, 0)
  expect(bar.name!.x + bar.name!.width / 2).toBeCloseTo(bar.capsule!.x + bar.capsule!.width / 2, 0)
  expect(bar.status!.y).toBeGreaterThan(bar.name!.y + bar.name!.height - 1)
  // The picture 38 in a glass circle 44 at the end, as far from it as Back from the start
  expect([bar.circle!.width, bar.circle!.height]).toEqual([44, 44])
  expect(bar.picture!.width).toBeCloseTo(38, 1)
  expect(bar.picture!.x + 19).toBeCloseTo(bar.circle!.x + 22, 1)
  expect(bar.width - (bar.circle!.x + 44)).toBeCloseTo(bar.back!.x, 0)
  expect(bar.circle!.y).toBeCloseTo(bar.back!.y, 0)
  expect(bar.hidden).toBe(true)
  // The title is one button for the details; the picture repeats it for touch, hidden from screen readers
  const before = Number((await page.getByText(/Details opened: \d+/).textContent())!.match(/\d+/)![0])
  await page.getByTestId("chat-bar-end").getByRole("button", { name: "Lake trip" }).click()
  await expect(page.getByText(`Details opened: ${before + 1}`)).toBeVisible()
  const circle = (await page.getByTestId("chat-bar-end").boundingBox())!
  await page.mouse.click(circle.x + bar.circle!.x + 22, circle.y + bar.circle!.y + 22)
  await expect(page.getByText(`Details opened: ${before + 2}`)).toBeVisible()
})

/**
 * A bar from the start on iOS (`avatarPlacement="start"`, measured on a messenger's conversation at 430pt @3x): the
 * picture 40 8.67 after Back's circle and centered on it, the name 17 semibold 8.67 after the picture over its 13pt
 * status, their baselines 14 apart and the pair centered on the picture, no glass round them; More keeps its circle at
 * the end and its own press; a long name is cut short before a group at the end.
 */
test("iOS: a bar from the start, the picture 40 after Back, the name over its status, More with its own press", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bar = await page.getByTestId("chat-bar-start").evaluate((root) => {
    const origin = root.getBoundingClientRect()
    const at = (element: Element | null | undefined) => {
      if (!element) return null
      const box = element.getBoundingClientRect()
      return { x: +(box.x - origin.x).toFixed(2), y: +(box.y - origin.y).toFixed(2), width: +box.width.toFixed(2), height: +box.height.toFixed(2) }
    }
    const title = root.querySelector('[role="button"][aria-label="Lake trip"]')!
    const text = (content: string) => Array.from(title.querySelectorAll("div")).find((element) => element.textContent === content && element.children.length === 0)!
    const name = text("Lake trip")
    const status = text("3 members")
    const picture = Array.from(title.querySelectorAll("div")).find((element) => {
      const box = element.getBoundingClientRect()
      return Math.abs(box.width - 40) < 0.3 && Math.abs(box.height - 40) < 0.3
    })
    // The baseline of a line: its box's top, the half-leading and Inter's ascent (0.968 of the size; its line 1.21)
    const baseline = (element: Element) => {
      const box = element.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(element).fontSize)
      const line = parseFloat(getComputedStyle(element).lineHeight)
      return box.y - origin.y + (line - size * 1.21) / 2 + size * 0.968
    }
    return {
      width: origin.width,
      back: at(root.querySelector('[data-testid="chat-bar-start-back"]')),
      more: at(root.querySelector('[data-testid="chat-bar-start-more"]')),
      title: at(title),
      picture: at(picture),
      name: at(name),
      baselines: [baseline(name), baseline(status)],
      fonts: [getComputedStyle(name).fontSize, getComputedStyle(name).fontWeight, getComputedStyle(name).fontFamily, getComputedStyle(status).fontSize, getComputedStyle(status).color],
      // No glass of its own: nothing round the pair draws a backdrop filter
      glass: Array.from(title.querySelectorAll("div")).some((element) => getComputedStyle(element).backdropFilter !== "none"),
    }
  })
  // The picture 40, 8.67 after Back's circle, centered on its row
  expect(bar.picture!.width).toBeCloseTo(40, 1)
  expect(bar.picture!.x - (bar.back!.x + bar.back!.width)).toBeCloseTo(8.67, 1)
  expect(bar.picture!.y + 20).toBeCloseTo(bar.back!.y + bar.back!.height / 2, 1)
  // The name 8.67 after it, 17 semibold over a 13pt status in the secondary label, baselines 14 apart around its middle
  expect(bar.name!.x - (bar.picture!.x + 40)).toBeCloseTo(8.67, 1)
  expect(bar.fonts[0]).toBe("17px")
  expect(Number(bar.fonts[1]) >= 590 || /600|semi/i.test(bar.fonts[2])).toBe(true)
  expect(bar.fonts[3]).toBe("13px")
  expect(bar.baselines[1]! - bar.baselines[0]!).toBeCloseTo(14, 1)
  expect(bar.glass).toBe(false)
  // The pair hugs its words: More keeps its circle at the end, as far in as Back
  expect(bar.title!.x + bar.title!.width).toBeLessThan(bar.more!.x)
  expect(bar.width - (bar.more!.x + bar.more!.width)).toBeCloseTo(bar.back!.x, 0)
  // The pair opens the details, More its own
  const note = (label: string) => page.getByText(new RegExp(`${label}: \\d+`))
  const count = async (label: string) => Number((await note(label).textContent())!.match(new RegExp(`${label}: (\\d+)`))![1])
  const details = await count("Details opened")
  const more = await count("More opened")
  await page.getByTestId("chat-bar-start").getByRole("button", { name: "Lake trip" }).click()
  await expect(page.getByText(`Details opened: ${details + 1}`)).toBeVisible()
  await page.getByTestId("chat-bar-start-more").click()
  await expect(page.getByText(`More opened: ${more + 1}`)).toBeVisible()
  await expect(page.getByText(`Details opened: ${details + 1}`)).toBeVisible()
  // A long name is cut short before the group at the end, on one line
  const group = await page.getByTestId("chat-bar-start-group").evaluate((root) => {
    const name = Array.from(root.querySelectorAll("div")).find((element) => element.textContent === "Saturday ride to the lake, everyone" && element.children.length === 0)!
    const actions = root.querySelector('[aria-label="Conversation actions"]')!
    return {
      nameEnd: name.getBoundingClientRect().right,
      groupStart: actions.getBoundingClientRect().left,
      cut: name.scrollWidth > name.clientWidth + 1,
      lines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight)),
    }
  })
  expect(group.cut).toBe(true)
  expect(group.lines).toBe(1)
  expect(group.nameEnd).toBeLessThanOrEqual(group.groupStart - 9.5)
})

test("iOS: who is typing takes the status's place in a bar from the start, the dots from the name's start", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bar = page.getByTestId("chat-bar-start")
  await page.getByTestId("chat-bar-typing").click()
  const who = bar.getByText("Sam", { exact: true })
  await expect(who).toBeVisible()
  await expect(bar.getByText("3 members", { exact: true })).toHaveCount(0)
  const look = await bar.evaluate((root) => {
    const name = Array.from(root.querySelectorAll("div")).find((element) => element.textContent === "Lake trip" && element.children.length === 0)!
    const sam = Array.from(root.querySelectorAll("div")).find((element) => element.textContent === "Sam" && element.children.length === 0)!
    const dots = Array.from(root.querySelectorAll("div"))
      .filter((dot) => getComputedStyle(dot).width === "4.5px" && getComputedStyle(dot).height === "4.5px")
      .map((dot) => dot.getBoundingClientRect())
    return { name: name.getBoundingClientRect().left, sam: sam.getBoundingClientRect().left, color: getComputedStyle(sam).color, dots: dots.map((dot) => [dot.left, dot.right]) }
  })
  expect(look.color).toBe("rgb(2, 106, 204)")
  expect(look.dots).toHaveLength(3)
  // The first dot from the name's start: its widest (4.5) reaches the name's edge, its middle 2.25 in (the dots pulse
  // in size, so their middles are measured)
  expect((look.dots[0]![0] + look.dots[0]![1]) / 2 - 2.25).toBeCloseTo(look.name, 1)
  for (const dot of look.dots) expect(dot[1]).toBeLessThanOrEqual(look.sam + 0.5)
  await page.getByTestId("chat-bar-typing").click()
  await expect(bar.getByText("3 members", { exact: true })).toBeVisible()
})

test("iOS: who is typing takes the status's place in the bar, the messenger's three dots in the accent before it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bar = page.getByTestId("chat-bar-end")
  await expect(bar.getByText("3 members", { exact: true })).toBeVisible()
  await page.getByTestId("chat-bar-typing").click()
  const who = bar.getByText("Sam", { exact: true })
  await expect(who).toBeVisible()
  // The status goes as the name comes, in 0.2s
  await expect(bar.getByText("3 members", { exact: true })).toHaveCount(0)
  const look = await who.evaluate((element) => {
    const line = element.getBoundingClientRect()
    // The dots: three round boxes of 4.5 (drawn from 3 to 4.5) before the name, in the name's color
    const dots = Array.from(element.parentElement!.querySelectorAll("div"))
      .filter((dot) => getComputedStyle(dot).width === "4.5px" && getComputedStyle(dot).height === "4.5px")
      .map((dot) => ({ right: dot.getBoundingClientRect().right, color: getComputedStyle(dot).backgroundColor }))
    return { left: line.left, color: getComputedStyle(element).color, size: getComputedStyle(element).fontSize, dots }
  })
  expect(look.size).toBe("12px")
  // The accent's text color
  expect(look.color).toBe("rgb(2, 106, 204)")
  expect(look.dots).toHaveLength(3)
  for (const dot of look.dots) {
    expect(dot.color).toBe(look.color)
    expect(dot.right).toBeLessThanOrEqual(look.left + 0.5)
  }
  // Unset, the status comes back
  await page.getByTestId("chat-bar-typing").click()
  await expect(bar.getByText("3 members", { exact: true })).toBeVisible()
  await expect(bar.getByText("Sam", { exact: true })).toHaveCount(0)
})

/** A reaction's capsule in its bubble: the capsule, its pictures, its words and the bubble around it. */
const reaction = (page: Page, id: string, message: string) =>
  page.evaluate(
    ([id, message]) => {
      const chip = document.querySelector(`[data-testid="${id}"]`)!
      const bubble = document.querySelector(`[data-testid="${message}-bubble"] > div`)!
      const box = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
      }
      // An Avatar's outermost round box each (its fill nests boxes of the same size)
      const round = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return Math.abs(rect.width - rect.height) < 0.3 && rect.width >= 20 && rect.width <= 25 && getComputedStyle(element).borderTopLeftRadius !== "0px"
      }
      const pictures = Array.from(chip.querySelectorAll("div")).filter((element) => round(element) && !(element.parentElement && round(element.parentElement)))
      // The words, a picture's letters drawn text in it
      const words = Array.from(chip.querySelectorAll("div, text")).filter((element) => element.children.length === 0 && element.textContent)
      const range = (element: Element) => {
        const selection = document.createRange()
        selection.selectNodeContents(element)
        const rect = selection.getBoundingClientRect()
        return { x: rect.x, width: rect.width, size: getComputedStyle(element).fontSize, weight: getComputedStyle(element).fontWeight, family: getComputedStyle(element).fontFamily, color: getComputedStyle(element).color }
      }
      return {
        chip: box(chip),
        fill: getComputedStyle(chip).backgroundColor,
        radius: getComputedStyle(chip).borderTopLeftRadius,
        label: chip.getAttribute("aria-label"),
        bubble: box(bubble),
        pictures: pictures.map(box),
        words: words.map(range),
        list: chip.parentElement?.getAttribute("role"),
        // A button of its own, not inside the bubble's: no element around it is a tab stop or a button (the message
        // around it takes a press and a hold beside it, as no element of its own)
        nested: chip.parentElement?.closest('[tabindex="0"], [role="button"]') != null,
      }
    },
    [id, message] as const,
  )

/** An opaque `top` at `amount` over `base`, as the capsules flatten their tints over the bubble's color. */
const over = (top: string, base: string, amount: number) => {
  const a = top.match(/[\d.]+/g)!.map(Number)
  const b = base.match(/[\d.]+/g)!.map(Number)
  return `rgb(${[0, 1, 2].map((i) => Math.round(a[i] * amount + b[i] * (1 - amount))).join(", ")})`
}

for (const platform of ["ios", "android"] as const) {
  test(`reactions in the bubble: capsules of 30 as the messenger's code sizes them, 5.67 over the bubble's foot (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    await page.getByTestId("chat-reacted-in").scrollIntoViewIfNeeded()
    const mine = await reaction(page, "chat-reacted-mine", "chat-reacted-in")
    const heart = await reaction(page, "chat-reacted-heart", "chat-reacted-in")
    // A capsule 30 tall and 68 wide: the emoji's box of 20 at 11 in, one picture of 24 4 after it, 9 from the end
    expect(mine.chip.height).toBeCloseTo(30, 1)
    expect(mine.chip.width).toBeCloseTo(68, 1)
    expect(mine.radius).toBe("15px")
    expect(mine.pictures).toHaveLength(1)
    expect(mine.pictures[0].width).toBeCloseTo(24, 1)
    expect(mine.chip.x + mine.chip.width - (mine.pictures[0].x + 24)).toBeCloseTo(9, 1)
    expect(mine.pictures[0].y - mine.chip.y).toBeCloseTo(3, 1)
    expect(mine.words[0].x + mine.words[0].width / 2 - mine.chip.x).toBeCloseTo(21, 0)
    expect(mine.pictures[0].x - mine.chip.x).toBeCloseTo(35, 1)
    // In a row 6 apart, 1 out from the bubble's text, 5.67 over the bubble's foot; read as a list
    expect(mine.chip.x - (heart.chip.x + heart.chip.width)).toBeCloseTo(6, 1)
    const padX = platform === "ios" ? 10 : 9
    expect(heart.chip.x - heart.bubble.x).toBeCloseTo(padX - 1, 1)
    expect(heart.bubble.y + heart.bubble.height - (heart.chip.y + heart.chip.height)).toBeCloseTo(17 / 3, 1)
    expect(mine.list).toBe("list")
    expect(mine.nested).toBe(false)
    // The bubble's content still opens its menu
    await page.getByTestId("chat-reacted-in-bubble").getByText("Hello").click({ button: "right" })
    await expect(page.getByRole("menuitem", { name: "Reply" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("menuitem", { name: "Reply" })).toHaveCount(0)
    // The capsules 9.67 under the last baseline (3 under the text's frame)
    const baseline = await bubble(page, "chat-reacted-in").evaluate((element) => {
      const words = Array.from(element.querySelectorAll("div")).find((one) => one.firstChild?.nodeType === 3 && one.textContent === "Hello")!
      const range = document.createRange()
      range.selectNodeContents(words.firstChild!)
      const rect = range.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(words).fontSize)
      const roboto = /roboto/i.test(getComputedStyle(words).fontFamily)
      return rect.y + (rect.height - size * (roboto ? 1.172 : 1.211)) / 2 + size * (roboto ? 0.928 : 0.969)
    })
    expect(heart.chip.y - baseline).toBeCloseTo(29 / 3, 0)
    // The messenger's day theme: the reader's own filled with the accent, its ink knocked out to the bubble's color;
    // Sam's the accent at 10% flattened over the bubble's color
    if (platform === "ios") expect(mine.fill).toBe("rgb(2, 133, 255)")
    expect(heart.fill).toBe(over(mine.fill, await fill(page, "chat-reacted-in"), 0.1))
    // In iOS's outgoing bubble the accent, the others' at 12%; two pictures every 14 (overlapping by 10),
    // the capsule 82 and still 9 from the end; a count 11 medium at 36 in and 9 from the end, the capsule 52
    const two = await reaction(page, "chat-reacted-two", "chat-reacted-out")
    const count = await reaction(page, "chat-reacted-count", "chat-reacted-out")
    expect(two.pictures).toHaveLength(2)
    expect(two.pictures[0].width).toBeCloseTo(24, 1)
    expect(two.pictures[1].x - two.pictures[0].x).toBeCloseTo(24 - 10, 0)
    expect(two.chip.x + two.chip.width - (two.pictures[1].x + 24)).toBeCloseTo(9, 1)
    expect(two.chip.width).toBeCloseTo(82, 1)
    if (platform === "ios") {
      expect(two.fill).toBe("rgb(29, 170, 97)")
      expect(count.fill).toBe(over("rgb(29, 170, 97)", await fill(page, "chat-reacted-out"), 0.12))
    }
    const digits = count.words.find((word) => word.size === "11px")!
    expect(digits).toBeTruthy()
    expect(count.chip.x + count.chip.width - (digits.x + digits.width)).toBeCloseTo(9, 0)
    expect(digits.x - count.chip.x).toBeCloseTo(36, 0)
    expect(count.chip.width).toBeCloseTo(52, 0)
    expect(Number(digits.weight) === 500 || /500|medium/i.test(digits.family)).toBe(true)
    expect(count.label).toBe("\u{1F525} 3")
    // A press on the reader's own takes it back
    await page.getByTestId("chat-reacted-mine").click()
    await expect(page.getByText("Mine: None")).toBeVisible()
    await expect(page.getByTestId("chat-reacted-mine")).toHaveCount(0)
  })
}

/** The time in a message: its drawn box, the words' last line, the bubble, and whether a screen reader skips it. */
const timeIn = (page: Page, message: string, time: string) =>
  page.evaluate(
    ([message, time]) => {
      const root = document.querySelector(`[data-testid="${message}-bubble"]`)!
      const bubble = root.firstElementChild!
      const box = (rect: DOMRect) => ({ x: rect.x, y: rect.y, width: rect.width, height: rect.height })
      const texts: { text: string; rect: DOMRect; color: string; hidden: boolean; element: Element }[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const range = document.createRange()
        range.selectNodeContents(node)
        const rects = Array.from(range.getClientRects())
        const element = node.parentElement!
        texts.push({ text: node.textContent ?? "", rect: rects[rects.length - 1], color: getComputedStyle(element).color, hidden: element.closest('[aria-hidden="true"]') != null, element })
      }
      const drawn = texts.find((one) => one.text === time && one.color !== "rgba(0, 0, 0, 0)")!
      // The room's copy, its isolate's marks aside
      const room = texts.find((one) => one.text.replace(/[\u2066-\u2069\u2007\u00a0\u202f]/g, "").endsWith(time) && one.text !== time)
      const words = texts.find((one) => one !== drawn && one !== room && one.text.trim().length > 0 && !/^\d\d:\d\d$/.test(one.text))
      // A baseline: the text's box top, its half leading and the face's ascent (Inter's and Roboto's 0.97 and 0.93)
      const baseline = (element: Element, rect: DOMRect) => {
        const style = getComputedStyle(element)
        const size = parseFloat(style.fontSize)
        const ascent = /roboto/i.test(style.fontFamily) ? 0.928 : 0.969
        const descent = /roboto/i.test(style.fontFamily) ? 0.244 : 0.242
        const content = size * (ascent + descent)
        return rect.y + (rect.height - content) / 2 + size * ascent
      }
      const pill = drawn.element.parentElement!
      return {
        bubble: box(bubble.getBoundingClientRect()),
        time: box(drawn.rect),
        timeBaseline: baseline(drawn.element, drawn.element.getBoundingClientRect()),
        timeSize: getComputedStyle(drawn.element).fontSize,
        timeColor: drawn.color,
        timeHidden: drawn.hidden,
        room: room ? { color: room.color, hidden: room.hidden, x: room.rect.x, width: room.rect.width } : null,
        words: words ? { baseline: baseline(words.element, words.element.getBoundingClientRect()), lineBottom: words.element.getBoundingClientRect().bottom } : null,
        // Its fill: its own, or a layer of it over the blur of the picture
        pill: {
          box: box(pill.getBoundingClientRect()),
          fill: [pill, ...pill.children].map((node) => getComputedStyle(node).backgroundColor).find((color) => color !== "rgba(0, 0, 0, 0)") ?? "none",
          radius: getComputedStyle(pill).borderTopLeftRadius,
        },
      }
    },
    [message, time] as const,
  )

test("words of the other direction at a message's end leave the time's room at its end, under the time", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-mixed").scrollIntoViewIfNeeded()
  // "Hello" sets the paragraph left to right; the Hebrew after it would take the room into its run, at its left
  const mixed = await timeIn(page, "probe-mixed-message", "09:41")
  expect(mixed.room).toBeTruthy()
  expect(mixed.room!.x + mixed.room!.width).toBeCloseTo(mixed.time.x + mixed.time.width, 0)
  expect(mixed.bubble.x + mixed.bubble.width - (mixed.time.x + mixed.time.width)).toBeCloseTo(10, 0)
})

test("a see-through avatar group cuts each avatar where the one before it is, at their own sizes", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-cut").scrollIntoViewIfNeeded()
  const cut = await page.getByTestId("probe-cut").evaluate((probe) => {
    const [first, second] = Array.from(probe.querySelectorAll('[role="list"] > div')).map((element) => element.getBoundingClientRect())
    const hole = probe.querySelector("mask circle")!
    return { first: first.toJSON() as DOMRect, second: second.toJSON() as DOMRect, hole: ["cx", "cy", "r"].map((name) => Number(hole.getAttribute(name))) }
  })
  // The first, 48 across, stands 10 into the second, 32 across, on the row's middle: its circle in the second's terms
  expect([cut.first.width, cut.second.width, cut.second.x - cut.first.x]).toEqual([48, 32, 38])
  expect(cut.hole).toEqual([cut.first.x + 24 - cut.second.x, cut.first.y + 24 - cut.second.y, 25.5])
  expect(cut.hole.slice(0, 2)).toEqual([-14, 16])
})

test("a group's count of the rest under the picture before it reads whole: its '+2' in the middle of what shows of it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-group-count").scrollIntoViewIfNeeded()
  for (const kind of ["ring", "clear"] as const) {
    const seen = await page.getByTestId(`probe-group-count-${kind}`).evaluate((group) => {
      const items = Array.from(group.children) as HTMLElement[]
      const before = (items[1].firstElementChild as HTMLElement).getBoundingClientRect()
      const count = (items[2].firstElementChild as HTMLElement).getBoundingClientRect()
      const text = items[2].querySelector("text")!.getBoundingClientRect()
      return { size: count.width, clear: text.left - before.right, end: count.right - text.right, layers: items.map((item) => Number(getComputedStyle(item).zIndex)) }
    })
    // At the stand's 2xs, 24: the "+" starts past the picture before it and the cut of 3 round it, "+2" inside its circle
    expect(seen.size).toBe(24)
    expect(seen.clear).toBeGreaterThanOrEqual(3 - 0.5)
    expect(seen.end).toBeGreaterThan(0.5)
    // Still under it: the group stacks as it did
    expect(seen.layers[1]).toBeGreaterThan(seen.layers[2])
  }
})

test("a photo's tail only for a still Image drawn as it is, its outline the size the photo is laid out at", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-photos").scrollIntoViewIfNeeded()
  // A blurred Image keeps its own drawing: no tail drawn over it, its picture seen
  expect(await page.getByTestId("probe-photo-blurred-bubble").locator('clipPath[id^="photo"]').count()).toBe(0)
  // One held to a bubble of 200 has its outline 200 wide and the tail 4.75 out past it, not its style's 300
  const held = await box(page, "probe-photo-held")
  const shape = (await page.getByTestId("probe-photo-held-bubble").locator("svg").first().boundingBox())!
  expect(Math.round(held.width)).toBe(200)
  expect([shape.x - held.x, shape.width, shape.height]).toEqual([-4.75, held.width + 4.75, held.height])
})

for (const platform of ["ios", "android"] as const) {
  test(`the time in the bubble: on the last line, at the reactions' end, over a photo (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    await page.getByTestId("chat-time-line").scrollIntoViewIfNeeded()
    const padX = platform === "ios" ? 10 : 9
    // On the last line where it has room: the bubble keeps one line, the time ends where the text ends, 11 regular
    // (Android's 12, Telegram's), its baseline 4 under the words'; the room kept for it is unseen and read with the
    // words, the drawn time not
    const line = await timeIn(page, "chat-time-line", "09:40")
    expect(line.bubble.height).toBeCloseTo(platform === "ios" ? 33 : 31.5, 0)
    expect(line.bubble.x + line.bubble.width - (line.time.x + line.time.width)).toBeCloseTo(padX, 0)
    expect(line.timeSize).toBe(platform === "ios" ? "11px" : "12px")
    expect(line.timeBaseline - line.words!.baseline).toBeCloseTo(4, 0)
    expect(line.timeHidden).toBe(true)
    expect(line.room).toBeTruthy()
    expect(line.room!.color).toBe("rgba(0, 0, 0, 0)")
    expect(line.room!.hidden).toBe(false)
    // The room stands at the end of the words, as wide as the time and the space before it
    expect(line.room!.x + line.room!.width).toBeCloseTo(line.time.x + line.time.width, 0)
    // With reactions: at the end of their row, 6 after the last capsule, its baseline 3 over the capsules' foot,
    // read by a screen reader (the bubble has no name to carry it)
    const row = await timeIn(page, "chat-reacted-in", "09:41")
    const mine = (await page.getByTestId("chat-reacted-mine").boundingBox())!
    expect(row.time.x - (mine.x + mine.width)).toBeCloseTo(6, 0)
    expect(row.bubble.x + row.bubble.width - (row.time.x + row.time.width)).toBeCloseTo(padX, 0)
    expect(mine.y + mine.height - row.timeBaseline).toBeCloseTo(3, 0)
    expect(row.timeHidden).toBe(false)
    expect(row.room).toBeNull()
    // The outgoing bubble's time: iOS draws it in a dark ink of the bubble's green
    const out = await timeIn(page, "chat-reacted-out", "09:42")
    if (platform === "ios") expect(out.timeColor).toBe("rgb(46, 76, 41)")
    expect(out.bubble.x + out.bubble.width - (out.time.x + out.time.width)).toBeCloseTo(padX, 0)
    // Over a photo: white in a capsule of black at 30%, 18 tall, 6 from the photo's end and foot (on iOS the photo 1
    // inside the bubble's edge); the photo's name carries the time, so the drawn one is not read again
    await page.getByTestId("chat-reacted-photo").scrollIntoViewIfNeeded()
    const photo = await timeIn(page, "chat-reacted-photo", "09:43")
    expect(photo.timeColor).toBe("rgb(255, 255, 255)")
    expect(photo.pill.fill).toBe("rgba(0, 0, 0, 0.3)")
    expect(photo.pill.box.height).toBeCloseTo(18, 1)
    expect(photo.pill.radius).toBe("9px")
    const rim = platform === "ios" ? 1 : 0
    expect(photo.bubble.x + photo.bubble.width - (photo.pill.box.x + photo.pill.box.width)).toBeCloseTo(6 + rim, 1)
    expect(photo.bubble.y + photo.bubble.height - (photo.pill.box.y + photo.pill.box.height)).toBeCloseTo(6 + rim, 1)
    expect(photo.time.x - photo.pill.box.x).toBeCloseTo(7, 0)
    expect(photo.timeHidden).toBe(true)
    await expect(page.getByRole("img", { name: "Photo, 09:43" })).toBeVisible()
    // Its reactions stand outside the photo, 6 under it at its start, on iOS as the messenger's under a bubble on its
    // wallpaper: others' its service plate, black at 20% over the canvas; on Android an incoming bubble's;
    // the pictures' initials Avatar's own (half the circle, semibold, as in every avatar), and the second cut 1.5
    // around the first, in the capsule's color
    const laugh = await reaction(page, "chat-reacted-photo-laugh", "chat-reacted-photo")
    expect(laugh.chip.y - (laugh.bubble.y + laugh.bubble.height)).toBeCloseTo(6, 1)
    expect(laugh.chip.x).toBeCloseTo(laugh.bubble.x, 1)
    expect(laugh.pictures).toHaveLength(2)
    expect(laugh.list).toBe("list")
    const heart = await reaction(page, "chat-reacted-heart", "chat-reacted-in")
    const canvas = await page.getByTestId("chat").evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(laugh.fill).toBe(platform === "ios" ? over("rgb(0, 0, 0)", canvas, 0.2) : heart.fill)
    const initial = laugh.words.find((word) => word.size === "12px")!
    expect(initial).toBeTruthy()
    expect(Number(initial.weight) === 600 || /600|semibold/i.test(initial.family)).toBe(true)
    const cut = await page.getByTestId("chat-reacted-photo-laugh").evaluate((chip) => {
      // The first picture's slot: 27 round, its ring and what is under the picture the capsule's color (a browser
      // draws a border of 1.5 at whole device pixels; the fill under the picture keeps the cut 1.5 wide)
      const slot = Array.from(chip.querySelectorAll("div")).find((element) => Math.abs(element.getBoundingClientRect().width - 27) < 0.3)!
      const style = getComputedStyle(slot)
      return { width: slot.getBoundingClientRect().width, ring: style.borderTopColor, under: style.backgroundColor }
    })
    expect(cut.width).toBeCloseTo(27, 1)
    expect(cut.ring).toBe(laugh.fill)
    expect(cut.under).toBe(laugh.fill)
    // Each picture's initials in the middle of its own circle, the cut one's too
    const letters = await page.getByTestId("chat-reacted-photo-laugh").evaluate((chip) =>
      Array.from(chip.querySelectorAll("svg text")).map((text) => {
        const glyph = text.getBoundingClientRect()
        const circle = text.closest("svg")!.getBoundingClientRect()
        return glyph.x + glyph.width / 2 - (circle.x + circle.width / 2)
      }),
    )
    expect(letters).toHaveLength(2)
    letters.forEach((offset) => expect(Math.abs(offset)).toBeLessThan(0.5))
    // The gradients are the messenger's on each platform, top to bottom: Kim's green a lighter top over the color on
    // iOS, the color over a darker foot on Android
    const stops = await page.getByTestId("chat-reacted-photo-laugh").evaluate((chip) => Array.from(chip.querySelectorAll("stop")).map((stop) => stop.getAttribute("stop-color")?.toLowerCase()))
    expect(stops.slice(2)).toEqual(platform === "ios" ? ["#a0de7e", "#54cb68"] : ["#9ad164", "#46ba43"])
  })
}

/** The reactions panel's message: its menu opened, the bar placed. */
async function openPanelBar(page: Page) {
  const trigger = page.getByTestId("chat-reactions-bubble")
  await trigger.scrollIntoViewIfNeeded()
  await trigger.click({ button: "right" })
  const bar = page.getByRole("toolbar", { name: "Reactions" })
  await expect(bar).toBeVisible()
  await expect.poll(async () => (await bar.boundingBox())?.y ?? -1, { timeout: 2000 }).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  return (await bar.boundingBox())!
}

/** A part's box by its test id. */
const boxOf = async (page: Page, id: string) => (await page.getByTestId(id).first().boundingBox())!

for (const [platform, look] of [
  // iOS, as WhatsApp's reactions sheet on a 430pt phone: corners 38, a grabber 40×5 5 under the top; the field 26
  // under it, 18 in and 44 tall; the headings 20 in; seven columns, rows 50 apart; the bar of groups 42 at the foot,
  // the chosen one in a circle of 32
  ["ios", { radius: 38, grabber: [40, 5, 5], fieldTop: 26, fieldInset: 18, field: 44, headingInset: 20, columns: 7, row: 50, bar: 42, circle: 32 }],
  // Android: Material's bottom sheet, corners 28 and its handle 32×4 22 under the top; the field under it
  ["android", { radius: 28, grabber: [32, 4, 22], fieldTop: 48, fieldInset: 16, field: 0, headingInset: 0, columns: 0, row: 0, bar: 48, circle: 40 }],
] as const) {
  test(`the bar's plus brings up a sheet of emoji to the bar's foot, the menu going; a pick reacts and closes (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    const bar = await openPanelBar(page)
    // The lifted copy of the message, over the chat's own
    const lifted = (await page.getByTestId("chat-reactions-bubble").last().boundingBox())!
    const more = page.getByTestId("chat-reactions-more")
    await expect(more).toHaveAttribute("aria-expanded", "false")
    await more.click()
    const panel = page.getByRole("group", { name: "Emoji" })
    await expect(panel).toBeVisible()
    await page.waitForTimeout(700)
    const box = (await panel.boundingBox())!
    const screen = page.viewportSize()!
    // Edge to edge from the screen's foot, at least half of it: over the bar's foot where the bar stood lower, the
    // bar going up onto it (with the message on iOS)
    expect(box.x).toBeCloseTo(0, 0)
    expect(box.width).toBeCloseTo(screen.width, 0)
    expect(box.y + box.height).toBeCloseTo(screen.height, 0)
    expect(box.y).toBeLessThanOrEqual(screen.height / 2 + 0.5)
    const raised = await boxOf(page, "chat-reactions-reactions")
    expect(raised.y + raised.height).toBeCloseTo(Math.min(bar.y + bar.height, box.y), 0)
    if (platform === "ios") expect((await page.getByTestId("chat-reactions-bubble").last().boundingBox())!.y - lifted.y).toBeCloseTo(raised.y - bar.y, 0)
    // Its corners and its grabber
    const sheet = page.getByTestId("chat-reactions-reactions-sheet")
    expect(await sheet.evaluate((element) => getComputedStyle(element).borderTopLeftRadius)).toBe(`${look.radius}px`)
    const grabber = await page.getByTestId("chat-reactions-reactions-sheet-grabber").evaluate((element) => element.firstElementChild!.getBoundingClientRect().toJSON() as DOMRect)
    expect([grabber.width, grabber.height]).toEqual(look.grabber.slice(0, 2))
    expect(grabber.y - box.y).toBeCloseTo(look.grabber[2], 0)
    expect(grabber.x + grabber.width / 2).toBeCloseTo(screen.width / 2, 0)
    // The menu went; the bar stays under the dimming, out of reach
    await expect(page.getByRole("menu")).toHaveCount(0)
    expect(await more.evaluate((element) => element.closest("[inert]") != null)).toBe(true)
    // The field, then the recent ones under their heading
    const field = await boxOf(page, "chat-reactions-emoji-field")
    expect(field.y - box.y).toBeCloseTo(look.fieldTop, 0)
    expect(field.x - box.x).toBeCloseTo(look.fieldInset, 0)
    if (look.field) expect(field.height).toBeCloseTo(look.field, 0)
    const heading = (await panel.getByText("Frequently Used", { exact: true }).boundingBox())!
    expect(heading.y).toBeGreaterThan(field.y + field.height)
    if (look.headingInset) expect(heading.x - box.x).toBeCloseTo(look.headingInset, 0)
    const cells = page.getByTestId("chat-reactions-emoji-grid").getByRole("button")
    await expect(cells.first()).toHaveAttribute("aria-label", "Heavy black heart")
    if (platform === "android") {
      // The outer emoji on the line the field and the headings keep, 16 from the sides
      const grid = page.getByTestId("chat-reactions-emoji-grid")
      const glyph = (at: string) =>
        grid.locator(`[data-emoji="${at}"]`).evaluate((element) => {
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
          walker.nextNode()
          const range = document.createRange()
          range.selectNodeContents(walker.currentNode)
          return range.getBoundingClientRect().toJSON() as DOMRect
        })
      const first = await glyph("1:0")
      const last = await glyph("1:7")
      expect(first.x - box.x).toBeCloseTo(16, 0)
      expect(box.x + box.width - (last.x + last.width)).toBeCloseTo(16, 0)
    }
    if (look.columns) {
      // The recent ones are the ones used lately alone (five here), the first group's rows under them full
      const grid = page.getByTestId("chat-reactions-emoji-grid")
      await expect(grid.locator('[data-emoji^="0:"]')).toHaveCount(5)
      await expect(grid.locator('[data-emoji^="1:"]')).toHaveCount(look.columns)
      const rows = await Promise.all(["1:0", "2:0"].map(async (at) => (await grid.locator(`[data-emoji="${at}"]`).boundingBox())!.y))
      expect(rows[1] - rows[0]).toBeCloseTo(look.row, 0)
    }
    // The bar of groups at the foot: the clock and the nine groups, the clock chosen in its circle
    const categories = page.getByTestId("chat-reactions-emoji-categories")
    const foot = (await categories.boundingBox())!
    expect(foot.y + foot.height).toBeCloseTo(screen.height, 0)
    const tabs = categories.getByRole("tab")
    expect((await tabs.first().boundingBox())!.height).toBeCloseTo(look.bar, 0)
    await expect(tabs).toHaveCount(10)
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true")
    const circle = await tabs.first().evaluate((element) => element.firstElementChild!.getBoundingClientRect().width)
    // A row too narrow for its pitch shares its width, the circle with its tab
    expect(circle).toBeCloseTo(Math.min(look.circle, (screen.width - 16) / 10), 0)
    // A search that finds nothing says so; one that finds, picks
    const search = page.getByTestId("chat-reactions-emoji-field").locator("input")
    await search.fill("zzzz")
    await expect(panel.getByText("No Emoji Found")).toBeVisible()
    await search.fill("party popper")
    await expect(cells).toHaveCount(1)
    await cells.first().click()
    await expect(page.getByRole("group", { name: "Emoji" })).toHaveCount(0)
    await expect(page.getByText("Last: Party popper")).toBeVisible()
    // Opened again: the bar and its menu, the pick first among the recent ones
    await openPanelBar(page)
    await expect(page.getByRole("menu")).toHaveCount(1)
    await page.getByTestId("chat-reactions-more").click()
    await expect(page.getByTestId("chat-reactions-emoji-grid").getByRole("button").first()).toHaveAttribute("aria-label", "Party popper")
  })
}

test("the sheet's bar of groups: a tab jumps to its group, its heading at the grid's top; during a search none is chosen and a tab ends it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await openPanelBar(page)
  await page.getByTestId("chat-reactions-more").click()
  await page.waitForTimeout(700)
  const tabs = page.getByTestId("chat-reactions-emoji-categories")
  const tab = (name: string) => tabs.getByRole("tab", { name, exact: true })
  const scroll = await boxOf(page, "chat-reactions-emoji-scroll")
  for (const name of ["Animals & Nature", "Flags"]) {
    await tab(name).click()
    await expect(tab(name)).toHaveAttribute("aria-selected", "true")
    await page.waitForTimeout(300)
    const heading = (await page.getByTestId("chat-reactions-emoji-grid").getByText(name, { exact: true }).boundingBox())!
    expect(heading.y - scroll.y).toBeGreaterThanOrEqual(-1)
    expect(heading.y - scroll.y).toBeLessThan(8)
  }
  await expect(tabs.getByRole("tab", { selected: true })).toHaveCount(1)
  // A search: the tabs stay, none chosen; a press lets it go and jumps
  await page.getByTestId("chat-reactions-emoji-field").locator("input").fill("cat")
  await expect(tabs.getByRole("tab")).toHaveCount(10)
  await expect(tabs.getByRole("tab", { selected: true })).toHaveCount(0)
  await tab("Food & Drink").click()
  await expect(page.getByTestId("chat-reactions-emoji-field").locator("input")).toHaveValue("")
  await expect(tab("Food & Drink")).toHaveAttribute("aria-selected", "true")
})

test("the sheet closes on a drag down its top past a quarter of it or a press on the dimming; a short drag puts it back", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await openPanelBar(page)
  await page.getByTestId("chat-reactions-more").click()
  const panel = page.getByRole("group", { name: "Emoji" })
  await page.waitForTimeout(700)
  const box = (await panel.boundingBox())!
  const grabber = await boxOf(page, "chat-reactions-reactions-sheet-grabber")
  const drag = async (by: number, fast = false) => {
    await page.mouse.move(grabber.x + grabber.width / 2, grabber.y + grabber.height / 2)
    await page.mouse.down()
    // Slowly (a step every 50ms) or at once
    for (let step = 1; step <= 6; step++) {
      await page.mouse.move(grabber.x + grabber.width / 2, grabber.y + grabber.height / 2 + (by * step) / 6)
      if (!fast) await page.waitForTimeout(50)
    }
    // Followed with the finger
    expect(Math.abs((await panel.boundingBox())!.y - box.y - by)).toBeLessThan(1)
    await page.waitForTimeout(150)
    await page.mouse.up()
  }
  await drag(40)
  await page.waitForTimeout(500)
  expect((await panel.boundingBox())!.y).toBeCloseTo(box.y, 0)
  // A quick short drag held still before it lets go is no fling (Codex r1): it goes back too
  await drag(60, true)
  await page.waitForTimeout(500)
  await expect(panel).toBeVisible()
  expect((await panel.boundingBox())!.y).toBeCloseTo(box.y, 0)
  // The dimming takes no focus (Codex r1): Shift+Tab from the field never lands on it
  expect(await page.getByTestId("chat-reactions-reactions-sheet-dim").getAttribute("tabindex")).toBeNull()
  await drag(box.height / 4 + 20)
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole("menu")).toHaveCount(0)
  // Opened again; the dimming over the chat closes it
  await openPanelBar(page)
  await page.getByTestId("chat-reactions-more").click()
  await expect(panel).toBeVisible()
  await page.waitForTimeout(700)
  await page.getByTestId("chat-reactions-reactions-sheet-dim").click({ position: { x: 20, y: 80 } })
  await expect(panel).toHaveCount(0)
})

test("the keyboard opens the reactions sheet: Enter on the plus, the field takes the focus, Tab to the grid, Enter picks", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await openPanelBar(page)
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.getAttribute("role") ?? "")
  await expect.poll(focused).toBe("menu")
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab")
  await expect.poll(focused).toBe("Heart")
  await page.keyboard.press("End")
  await expect.poll(focused).toBe("More Reactions")
  await page.keyboard.press("Enter")
  await expect.poll(focused).toBe("Search")
  await page.keyboard.type("party popper")
  await expect(page.getByTestId("chat-reactions-emoji-grid").getByRole("button")).toHaveCount(1)
  await page.keyboard.press("Tab")
  await expect.poll(focused).toBe("Party popper")
  // The menu went: Tab from the grid never reaches its items
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab")
    expect(["Reply", "Copy"]).not.toContain(await focused())
  }
  await page.getByTestId("chat-reactions-emoji-grid").getByRole("button").first().focus()
  await page.keyboard.press("Enter")
  await expect(page.getByText("Last: Party popper")).toBeVisible()
  await expect(page.getByRole("group", { name: "Emoji" })).toHaveCount(0)
})

/** A text's baseline from its box: its half leading and the face's ascent (Inter's 0.969 of 1.211, Roboto's 0.928 of 1.172). */
const textBaseline = (page: Page, message: string, text: RegExp) =>
  page
    .getByTestId(message)
    .getByText(text)
    .first()
    .evaluate((element) => {
      const style = getComputedStyle(element)
      const size = parseFloat(style.fontSize)
      const roboto = /roboto/i.test(style.fontFamily)
      const [ascent, descent] = roboto ? [0.928, 0.244] : [0.969, 0.242]
      // The first line's: its height the text's line height
      const rect = element.getBoundingClientRect()
      const line = parseFloat(style.lineHeight)
      return { x: rect.x, y: rect.y, baseline: rect.y + (line - size * (ascent + descent)) / 2 + size * ascent, color: style.color, size }
    })

/** The checks after a message's time: each one's box, and the drawn time's end. */
const checksOf = (page: Page, message: string) =>
  page.getByTestId(`${message}-bubble`).evaluate((root) => {
    const body = root.querySelector(":scope > div")!.getBoundingClientRect()
    const checks = Array.from(root.querySelectorAll("svg"))
      .map((svg) => svg.getBoundingClientRect())
      .filter((rect) => Math.round(rect.width) === 11 && Math.round(rect.height) === 9)
      .map((rect) => ({ fromEnd: body.right - rect.right, top: rect.y - body.y }))
    const label = root.querySelector('[role="img"]')?.getAttribute("aria-label") ?? null
    // The checks' color as the browser resolves it
    const probe = document.createElement("span")
    probe.style.color = root.querySelector("svg path[stroke]")?.getAttribute("stroke") ?? ""
    document.body.appendChild(probe)
    const stroke = getComputedStyle(probe).color
    probe.remove()
    return { checks, label, stroke }
  })

test("iOS group chat: the name in the bubble in its color, the picture by the last of a run, the checks, the pills", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("group").scrollIntoViewIfNeeded()
  const group = (await page.getByTestId("group").boundingBox())!
  // The name inside the first of a run: semibold 14, its baseline 19 under the bubble's top, the words' first
  // 40.67; 10 in, as the words; in the color its avatar's gradient has for that name (Anna orange, Marco red, Nora
  // violet)
  const anna = await box(page, "group-anna-1")
  const name = await textBaseline(page, "group-anna-1", /^Anna$/)
  const words = await textBaseline(page, "group-anna-1", /Who's up/)
  expect(name.baseline - anna.y).toBeCloseTo(19, 1)
  expect(words.baseline - anna.y).toBeCloseTo(122 / 3, 1)
  expect([name.x - anna.x, words.x - anna.x, name.size]).toEqual([10, 10, 14])
  expect(name.color).toBe("rgb(214, 119, 34)")
  expect((await textBaseline(page, "group-marco", /^Marco$/)).color).toBe("rgb(204, 80, 73)")
  expect((await textBaseline(page, "group-nora-1", /^Nora$/)).color).toBe("rgb(149, 92, 219)")
  // Not over the bubble: the run's second has no name
  await expect(page.getByTestId("group-anna-2").getByText(/^Anna$/)).toHaveCount(0)
  // The bubbles 48 from the edge, the picture 34 at 7 by the last of the run only, its foot on the bubble's
  const last = await box(page, "group-anna-2")
  expect([anna.x - group.x, last.x - group.x]).toEqual([48, 48])
  const picture = async (id: string) =>
    page.getByTestId(id).evaluate((row) => {
      const found = Array.from(row.querySelectorAll("div")).find((element) => getComputedStyle(element).position === "absolute" && element.getBoundingClientRect().x < row.getBoundingClientRect().x + 45)
      return found ? found.getBoundingClientRect() : null
    })
  expect(await picture("group-anna-1")).toBeNull()
  const avatar = (await picture("group-anna-2"))!
  expect([avatar.x - group.x, avatar.width, avatar.height]).toEqual([7, 34, 34])
  expect(Math.abs(avatar.y + avatar.height - (last.y + last.height))).toBeLessThan(0.5)
  // The checks: read, the second 6 after the first; the time 23 from the bubble's end (its 10 and the checks' 13),
  // the sent check's box 11 from it and the read one's 5 (its ink 7.5); their box 8.47 over the time's baseline; the
  // bubble's green by day, read as "Read"
  const out = await checksOf(page, "group-out-1")
  expect(out.checks.map((check) => Math.round(check.fromEnd * 100) / 100)).toEqual([11, 5])
  const outBox = await box(page, "group-out-1")
  const time = await textBaseline(page, "group-out-1-bubble", /^09:14$/)
  expect(time.baseline - outBox.y - out.checks[0].top).toBeCloseTo(8.47, 1)
  expect(out.stroke).toBe("rgb(29, 170, 97)")
  expect(out.label).toBe("Read")
  const sent = await checksOf(page, "group-out-run-0")
  expect(sent.checks).toHaveLength(2)
  // The day and a service line: pills 22 tall, white at 80% (13 medium, 13 regular)
  for (const id of ["group-day", "group-service"]) {
    const pill = page.getByTestId(id).locator(":scope > div").first()
    expect(Math.round((await pill.boundingBox())!.height)).toBe(22)
    expect(await pill.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgba(255, 255, 255, 0.8)")
  }
  // Service lines as the messenger spaces them: 6.67 under the day, 2.67 between two, 5.33 over the bubble; a name
  // semibold in the line's 13
  const pillOf = async (id: string) => (await page.getByTestId(id).locator(":scope > div").first().boundingBox())!
  const day = await pillOf("group-day")
  const created = await pillOf("group-service")
  const renamed = await pillOf("group-service-renamed")
  const opening = (await bubble(page, "group-anna-1").boundingBox())!
  expect(created.y - (day.y + day.height)).toBeCloseTo(20 / 3, 1)
  expect(renamed.y - (created.y + created.height)).toBeCloseTo(8 / 3, 1)
  expect(opening.y - (renamed.y + renamed.height)).toBeCloseTo(16 / 3, 1)
  const named = await page
    .getByTestId("group-service")
    .getByText(/^Anna$/)
    .evaluate((element) => [getComputedStyle(element).fontSize, getComputedStyle(element).fontFamily, getComputedStyle(element.parentElement!).fontFamily])
  expect(named[0]).toBe("13px")
  expect([named[1], named[2]].map((family) => /semibold|600/i.test(family))).toEqual([true, false])
  // A line of two: one shape under it, a capsule for each line 15.67 apart, the narrower's corners hollowed into the
  // wider's (two capsules, two hollows), laid once in the pill's white
  expect(renamed.height).toBeCloseTo(22 + 47 / 3, 0)
  const shape = await page.getByTestId("group-service-renamed").evaluate((row) => {
    const pill = row.firstElementChild as HTMLElement
    const path = pill.querySelector("path")
    return { background: getComputedStyle(pill).backgroundColor, paths: pill.querySelectorAll("path").length, fill: path ? getComputedStyle(path).fill : "", d: path?.getAttribute("d") ?? "" }
  })
  expect(shape.background).toBe("rgba(0, 0, 0, 0)")
  expect([shape.paths, shape.fill]).toEqual([1, "rgba(255, 255, 255, 0.8)"])
  expect(shape.d.match(/M/g)).toHaveLength(4)
  // The reader's thumbs up, joined to Marco's in one capsule, taken back with a press on it: Marco's stays alone; a
  // message sent joins the reader's run with one check
  const thumb = page.getByTestId("group-anna-2-reacted-\u{1F44D}")
  await expect(thumb.locator(":scope > div").nth(1).locator(":scope > div")).toHaveCount(2)
  await thumb.click()
  await expect(thumb.locator(":scope > div").nth(1).locator(":scope > div")).toHaveCount(1)
  await expect(thumb).toHaveAttribute("aria-pressed", "false")
  await page.getByTestId("group-composer-input").fill("On my way")
  await page.getByTestId("group-composer-send").click()
  await expect(page.getByTestId("group-out-run-1")).toBeVisible()
  const added = await checksOf(page, "group-out-run-1")
  expect([added.checks.length, added.label]).toEqual([1, "Sent"])
  expect(await corners(page, "group-out-run-0")).toEqual(["16px", "16px", "8px", "16px"])
})

test("Android group chat: the name over the bubble, the picture 42 at 6, the checks in the time's ink", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  await page.getByTestId("group").scrollIntoViewIfNeeded()
  const group = (await page.getByTestId("group").boundingBox())!
  const anna = await box(page, "group-anna-1")
  const name = await textBaseline(page, "group-anna-1", /^Anna$/)
  expect(name.y).toBeLessThan(anna.y)
  const last = await box(page, "group-anna-2")
  expect(last.x - group.x).toBe(59)
  const avatar = await page.getByTestId("group-anna-2").evaluate((row) => {
    const found = Array.from(row.querySelectorAll("div")).find((element) => getComputedStyle(element).position === "absolute" && element.getBoundingClientRect().x < row.getBoundingClientRect().x + 50)
    return found!.getBoundingClientRect()
  })
  expect([avatar.x - group.x, avatar.width, avatar.height]).toEqual([6, 42, 42])
  expect(Math.abs(avatar.y + avatar.height - (last.y + last.height))).toBeLessThan(0.5)
  const out = await checksOf(page, "group-out-1")
  expect(out.checks).toHaveLength(2)
  const time = await textBaseline(page, "group-out-1-bubble", /^09:14$/)
  expect(out.stroke).toBe(time.color)
})

test("the unread band: edge to edge, 25 tall 9.33 under a bubble on iOS, white under gray words; Android's strip of 27", async ({ page }) => {
  const band = async () => {
    await page.getByTestId("group-unread").scrollIntoViewIfNeeded()
    const group = (await page.getByTestId("group").boundingBox())!
    const box = (await page.getByTestId("group-unread").boundingBox())!
    const over = (await page.getByTestId("group-out-2").boundingBox())!
    const under = (await page.getByTestId("group-marco").boundingBox())!
    const look = await page.getByTestId("group-unread").evaluate((element) => {
      const words = element.firstElementChild as HTMLElement
      const a = element.getBoundingClientRect()
      const b = words.getBoundingClientRect()
      return {
        fill: getComputedStyle(element).backgroundColor,
        ink: getComputedStyle(words).color,
        size: getComputedStyle(words).fontSize,
        text: words.textContent,
        middle: Math.round((b.x + b.width / 2 - (a.x + a.width / 2)) * 100) / 100,
        level: Math.round((b.y + b.height / 2 - (a.y + a.height / 2)) * 100) / 100,
      }
    })
    return { group, box, above: box.y - (over.y + over.height), below: under.y - (box.y + box.height), ...look }
  }
  // iOS by day: the messenger's band, white edge to edge, "Unread Messages" 13 regular in the pills' gray in its middle,
  // 6 under the row over it (9.33 from the bubble's foot) and 5 over the next (8.33 from its bubble)
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const day = await band()
  expect([day.box.x, day.box.width]).toEqual([day.group.x, day.group.width])
  expect(day.box.height).toBeCloseTo(25, 1)
  expect(day.above).toBeCloseTo(28 / 3, 1)
  expect(day.below).toBeCloseTo(25 / 3, 1)
  expect([day.fill, day.ink, day.size, day.text, day.middle, day.level]).toEqual(["rgb(255, 255, 255)", "rgb(141, 142, 147)", "13px", "Unread Messages", 0, 0])
  // At night: 27,27,27 under white words
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "chat" })
  const night = await band()
  expect([night.fill, night.ink]).toEqual(["rgb(27, 27, 27)", "rgb(255, 255, 255)"])
  // Android: the messenger's compact strip, 27 tall 7 under the row over it, 14 medium in the variant ink on the
  // surface container high, edge to edge
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const strip = await band()
  expect([strip.box.x, strip.box.width]).toEqual([strip.group.x, strip.group.width])
  expect(strip.box.height).toBeCloseTo(27, 1)
  expect(strip.size).toBe("14px")
  expect(strip.fill).not.toBe("rgba(0, 0, 0, 0)")
  expect([strip.middle, strip.level]).toEqual([0, 0])
})

/** A message of the group opened by a right-click on its bubble (an outgoing one stands at the row's end). */
async function openGroupMenu(page: Page, id: string) {
  const row = page.getByTestId(id)
  await row.evaluate((element) => element.scrollIntoView({ block: "center" }))
  await bubble(page, id).click({ button: "right" })
  const bar = page.getByTestId(`${id}-reactions`)
  await expect(bar).toBeVisible()
  await expect.poll(async () => (await bar.boundingBox())?.y ?? -1, { timeout: 2000 }).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  // The lifted copy of the bubble over the dimming
  const lifted = (await page.getByTestId(`${id}-bubble`).last().locator(":scope > div").first().boundingBox())!
  return { bar: (await bar.boundingBox())!, lifted }
}

/** The pictures of who reacted at the end of the menu's first row: their boxes and how many are cut by a mask. */
const whoReacted = (page: Page, id: string) =>
  page.getByTestId(`${id}-who`).evaluate((group) => ({
    pictures: Array.from(group.children).map((child) => {
      const r = child.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
    masks: group.querySelectorAll("mask").length,
    // What stands behind the pictures: nothing, so the menu's glass shows between them
    fills: Array.from(group.querySelectorAll("div")).map((element) => getComputedStyle(element).backgroundColor).filter((color) => color !== "rgba(0, 0, 0, 0)"),
    row: group.closest('[role="menuitem"]')!.getBoundingClientRect().toJSON() as DOMRect,
  }))

test("iOS group chat: a message's menu as the messenger's, the bar's tail of two drops, who reacted, its items", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const width = page.viewportSize()!.width
  // Anna's message at the left: the bar stands at its right, past its far side, no nearer the screen's edge than 18
  const { bar, lifted } = await openGroupMenu(page, "group-anna-2")
  expect(lifted.y - (bar.y + bar.height)).toBeCloseTo(8, 0)
  expect(bar.x).toBeCloseTo(Math.max(18, lifted.x + lifted.width + 28 - bar.width), 0)
  const large = (await page.getByTestId("group-anna-2-reactions-tail-large").boundingBox())!
  const small = (await page.getByTestId("group-anna-2-reactions-tail-small").boundingBox())!
  // The large drop 16 on the bar's foot by the bubble's corner, the small 8, 2 under it and 9 out
  expect([large.width, large.height, small.width, small.height]).toEqual([16, 16, 8, 8])
  expect(large.y + large.height / 2).toBeCloseTo(bar.y + bar.height, 0)
  expect(large.x + large.width / 2).toBeCloseTo(Math.min(bar.x + bar.width - 23, lifted.x + lifted.width + 2), 0)
  expect(small.y - (large.y + large.height)).toBeCloseTo(2, 1)
  expect(small.x + small.width / 2 - (large.x + large.width / 2)).toBeCloseTo(9, 1)
  // Who reacted first: two pictures of 24 every 14 at the row's end, the second cut see-through
  const who = await whoReacted(page, "group-anna-2-menu")
  expect(who.pictures.map((picture) => [picture.width, picture.height])).toEqual([[24, 24], [24, 24]])
  expect(who.pictures[1].x - who.pictures[0].x).toBe(14)
  expect([who.masks, who.fills]).toEqual([1, []])
  await expect(page.getByTestId("group-anna-2-menu-reacted")).toContainText("2 Reactions")
  // Read with who reacted, in the order they did, each picture once (the cut one's drawing is hidden, its name is
  // the avatar's)
  await expect(page.getByTestId("group-anna-2-menu-reacted")).toHaveAccessibleName("2 Reactions Marco You")
  const items = await page.getByRole("menuitem").evaluateAll((elements) => elements.map((element) => element.textContent?.replace(/^\d+ Reactions?.*$/, "Reactions")))
  expect(items).toEqual(["Reactions", "Reply", "Copy", "Speak", "Pin", "Forward", "Report", "Delete", "Select"])
  // The bar's own reaction is in its circle; another replaces it (one each) and closes the menu: Marco's thumbs up
  // alone, the reader's grin after it
  await expect(page.getByTestId("group-anna-2-bar-Thumbs Up")).toHaveAttribute("aria-pressed", "true")
  await page.getByTestId("group-anna-2-bar-Grinning").click()
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(page.getByTestId("group-anna-2-reacted-\u{1F601}")).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByTestId("group-anna-2-reacted-\u{1F44D}")).toHaveAttribute("aria-pressed", "false")
  // The reader's message at the right: the bar at its left, 27 before its near side, the small drop leaning left;
  // its own message has no Report; more reactions than a message keeps by name: the sum and no pictures
  const out = await openGroupMenu(page, "group-out-2")
  expect(out.lifted.y - (out.bar.y + out.bar.height)).toBeCloseTo(8, 0)
  expect(out.bar.x).toBeCloseTo(Math.min(width - 18 - out.bar.width, out.lifted.x - 27), 0)
  const outLarge = (await page.getByTestId("group-out-2-reactions-tail-large").boundingBox())!
  const outSmall = (await page.getByTestId("group-out-2-reactions-tail-small").boundingBox())!
  expect(outLarge.x + outLarge.width / 2).toBeCloseTo(Math.max(out.bar.x + 23, out.lifted.x - 1.5), 0)
  expect(outSmall.x + outSmall.width / 2 - (outLarge.x + outLarge.width / 2)).toBeCloseTo(-9, 1)
  await expect(page.getByTestId("group-out-2-menu-reacted")).toHaveAccessibleName("11 Reactions")
  expect((await whoReacted(page, "group-out-2-menu")).pictures).toEqual([])
  await expect(page.getByRole("menuitem", { name: "Report" })).toHaveCount(0)
  await page.getByRole("menuitem", { name: "Forward" }).click()
  await expect(page.getByText(/Menu: Forward/)).toBeVisible()
  // Three people on Marco's: three pictures, their end 14 in from the row's (the menu's 24 less its 10 of inset)
  await openGroupMenu(page, "group-marco")
  const three = await whoReacted(page, "group-marco-menu")
  expect(three.pictures.map((picture) => picture.x - three.pictures[0].x)).toEqual([0, 14, 28])
  expect(three.masks).toBe(2)
  expect(three.row.x + three.row.width - (three.pictures[2].x + 24)).toBeCloseTo(14, 0)
})

/** A capsule's pictures and its count, as drawn. */
const capsule = (page: Page, id: string) =>
  // The live one: a lifted copy may still leave over the page
  page.getByTestId(id).first().evaluate((element) => {
    // After the emoji's box: the pictures' row (a slot each) or the count's text
    const after = element.children[1]
    return {
      pictures: after?.children.length ?? 0,
      count: after && after.children.length === 0 ? after.textContent : null,
      pressed: element.getAttribute("aria-pressed"),
      fill: getComputedStyle(element).backgroundColor,
    }
  })

test("iOS group chat: reactions as the messenger keeps them, one capsule per emoji, pictures while three at most, else counts", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const FIRE = "\u{1F525}"
  const THUMB = "\u{1F44D}"
  const GRIN = "\u{1F601}"
  // Marco's fire: the reader's joins it, one capsule of two pictures, the reader's first and filled
  await openGroupMenu(page, "group-anna-1")
  await page.getByTestId("group-anna-1-bar-Fire").click()
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(page.locator('[data-testid^="group-anna-1-reacted-"]')).toHaveCount(1)
  expect(await capsule(page, `group-anna-1-reacted-${FIRE}`)).toMatchObject({ pictures: 2, pressed: "true" })
  // Three reactions on Marco's, each giver known: pictures; the reader's makes four, more than a message keeps by name,
  // so every capsule shows its count
  expect(await capsule(page, `group-marco-reacted-${THUMB}`)).toMatchObject({ pictures: 2, count: null })
  await page.getByTestId(`group-marco-reacted-${THUMB}`).click()
  expect(await capsule(page, `group-marco-reacted-${THUMB}`)).toMatchObject({ pictures: 0, count: "3", pressed: "true" })
  expect(await capsule(page, `group-marco-reacted-${GRIN}`)).toMatchObject({ pictures: 0, count: "1", pressed: "false" })
  // A message many liked: counts in the messenger's order (by how many), the reader's grin joins the twelve
  const order = await page.locator('[data-testid^="group-mia-reacted-"]').evaluateAll((elements) => elements.map((element) => element.getAttribute("data-testid")!.slice("group-mia-reacted-".length)))
  expect(order).toEqual([GRIN, "❤️‍\u{1F525}", THUMB, "\u{1F92F}"])
  await openGroupMenu(page, "group-mia")
  await expect(page.getByTestId("group-mia-menu-reacted")).toContainText("19 Reactions")
  await page.getByTestId("group-mia-bar-Grinning").click()
  expect(await capsule(page, `group-mia-reacted-${GRIN}`)).toMatchObject({ count: "13", pressed: "true" })
  // Under the photo, on the page: as the messenger's reactions under a bubble on its wallpaper, others' capsule its
  // service plate, black at 20% over the canvas, the reader's white at 80% over it
  const canvas = await page.getByTestId("chat").evaluate((element) => getComputedStyle(element).backgroundColor)
  const photo = await capsule(page, "group-nora-photo-reacted-❤️")
  expect(photo.fill).toBe(photo.pressed === "true" ? over("rgb(255, 255, 255)", canvas, 0.8) : over("rgb(0, 0, 0)", canvas, 0.2))
})

test("iOS group chat: a photo's menu saves it where words' speaks them; with reactions under it a photo has no tail", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  // Its reactions end the message, as the messenger's: no tail drawn, the photo cut to the bubble's corners
  expect(await page.getByTestId("group-nora-photo-bubble").locator('clipPath[id^="photo"]').count()).toBe(0)
  expect(await bubble(page, "group-nora-photo").evaluate((element) => getComputedStyle(element).overflow)).toBe("hidden")
  await openGroupMenu(page, "group-nora-photo")
  const items = await page.getByRole("menuitem").evaluateAll((elements) => elements.map((element) => element.textContent?.replace(/^\d+ Reactions?.*$/, "Reactions")))
  expect(items).toEqual(["Reactions", "Reply", "Copy", "Save Photo", "Pin", "Forward", "Report", "Delete", "Select"])
  await page.getByTestId("group-nora-photo-menu-save").click()
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(page.getByText(/Menu: Save Photo$/)).toBeVisible()
})

/**
 * A tall photo in a short window: the sheet takes half the screen, the bar going up onto its top with the photo.
 */
test("iOS group chat: a tall photo's sheet in a short window takes half of it, the bar going up onto it", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 600 })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await openGroupMenu(page, "group-nora-photo")
  const more = page.getByTestId("group-nora-photo-bar-more")
  await more.click()
  const panel = page.getByRole("group", { name: "Emoji" })
  await expect(panel).toBeVisible()
  await page.waitForTimeout(700)
  const box = (await panel.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(299.5)
  expect(box.y + box.height).toBeCloseTo(600, 0)
  const bar = (await more.locator("xpath=ancestor::*[@role='toolbar'][1]").boundingBox())!
  expect(bar.y + bar.height).toBeLessThanOrEqual(box.y + 0.5)
})

/**
 * A screen too narrow for all the reactions: as Telegram's bar, the bar shows as many as its room between the screen's
 * sides holds, the last of them going and More kept at its end (Codex on 0.177.0: seven and More made 356 on 360).
 */
for (const [platform, edge, viewport] of [
  ["android", 16, 360],
  ["ios", 18, 375],
] as const) {
  test(`${platform} group chat: on a ${viewport} screen the reactions bar keeps ${edge} from the sides, its last reactions going and More kept`, async ({ page }) => {
    await page.setViewportSize({ width: viewport, height: 800 })
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    await openGroupMenu(page, "group-nora-photo")
    const more = page.getByTestId("group-nora-photo-bar-more")
    await expect(more).toBeVisible()
    const toolbar = more.locator("xpath=ancestor::*[@role='toolbar'][1]")
    await page.waitForTimeout(500)
    const bar = (await toolbar.boundingBox())!
    expect(bar.x).toBeGreaterThanOrEqual(edge - 0.5)
    expect(bar.x + bar.width).toBeLessThanOrEqual(viewport - edge + 0.5)
    const names = await toolbar.getByRole("button").evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label")))
    expect(names).toEqual(["Thumbs Up", "Grinning", "Fire", "Heart on Fire", "Exploding Head", "Crying", "More Reactions"])
  })
}

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true })

test("a touch and hold anywhere on a message opens its menu, on its time beside the reactions too, selecting nothing", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const time = page.getByTestId("group-mia-bubble").getByText(/^09:36$/)
  await time.evaluate((element) => element.scrollIntoView({ block: "center" }))
  // The scroll's event comes after it, and a scroll ends a touch
  await page.waitForTimeout(300)
  // Nothing in a message takes a selection: a long press is its menu's
  expect(await time.evaluate((element) => getComputedStyle(element).userSelect)).toBe("none")
  await time.evaluate(async (element) => {
    const r = element.getBoundingClientRect()
    const x = r.x + r.width / 2
    const y = r.y + r.height / 2
    const touch = new Touch({ identifier: 1, target: element, clientX: x, clientY: y, pageX: x + window.scrollX, pageY: y + window.scrollY })
    element.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [touch], targetTouches: [touch], changedTouches: [touch] }))
    await new Promise((resolve) => setTimeout(resolve, 800))
    element.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [touch] }))
  })
  await expect(page.getByTestId("group-mia-reactions")).toBeVisible()
})
})

test("Android group chat: a message's menu with who reacted at its first row's end, the bar with no tail", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  await openGroupMenu(page, "group-anna-2")
  await expect(page.getByTestId("group-anna-2-reactions-tail-large")).toHaveCount(0)
  const who = await whoReacted(page, "group-anna-2-menu")
  expect(who.pictures.map((picture) => [picture.width, picture.height])).toEqual([[24, 24], [24, 24]])
  expect(who.masks).toBe(1)
  // The popup widens for the pictures: the label 12 before them at the least, on one line
  const label = await page.getByTestId("group-anna-2-menu-reacted").getByText("2 Reactions").boundingBox()
  expect(who.pictures[0].x - (label!.x + label!.width)).toBeGreaterThanOrEqual(12)
  expect(label!.height).toBeLessThan(24)
})

/**
 * A reply, a role, an edited mark and a thread's count, as the messenger draws them on iOS (measured at 3x): the quote
 * a box 40 tall with corners of 4, a stripe of 3 and its fill the quoted author's color at 10%, the author and the
 * words (14 on 17) at baselines 15.67 and 32.67 under its top, 9 in; 7 under the name's baseline, 11 under the
 * bubble's top without a name, the words' first baseline 21.67 under it; the role 13 in the time's color on the
 * name's baseline, 1 in from the words' end; the arrow on the time's baseline, the count 4.6 after it, the time 5
 * after the count, "edited" before the time.
 */
test("iOS: a reply's quote over the words, a role by the name, an edited mark and a thread's count by the time", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const quote = page.getByTestId("chat-reply-in-reply")
  await quote.scrollIntoViewIfNeeded()
  const bubbleBox = await box(page, "chat-reply-in")
  const name = await textBaseline(page, "chat-reply-in", /^Sam$/)
  const q = (await quote.boundingBox())!
  expect(q.y - name.baseline).toBeCloseTo(7, 0)
  expect(q.height).toBeCloseTo(40, 1)
  expect(q.x - bubbleBox.x).toBeCloseTo(10, 1)
  expect(bubbleBox.x + bubbleBox.width - (q.x + q.width)).toBeCloseTo(10, 1)
  const look = await quote.evaluate((element) => {
    const style = getComputedStyle(element)
    const stripe = element.firstElementChild as HTMLElement
    return { radius: style.borderTopLeftRadius, fill: style.backgroundColor, stripe: stripe.getBoundingClientRect().width, ink: getComputedStyle(stripe).backgroundColor }
  })
  expect(look.radius).toBe("4px")
  expect(look.stripe).toBeCloseTo(3, 1)
  // Anna's color, as her name's in the group, at 10%
  expect(look.fill).toBe(look.ink.replace("rgb(", "rgba(").replace(")", ", 0.1)"))
  const title = await textBaseline(page, "chat-reply-in-reply", /^Anna$/)
  const words = await textBaseline(page, "chat-reply-in-reply", /^Who's up/)
  expect(title.baseline - q.y).toBeCloseTo(47 / 3, 0)
  expect(words.baseline - q.y).toBeCloseTo(98 / 3, 0)
  expect(title.x - q.x).toBeCloseTo(9, 0)
  expect(title.color).toBe(look.ink)
  const text = await textBaseline(page, "chat-reply-in", /^Me, if the boat/)
  expect(text.baseline - (q.y + q.height)).toBeCloseTo(65 / 3, 0)
  // The role on the name's baseline, 13 in the time's color, 1 in from the words' end
  const role = await textBaseline(page, "chat-reply-in", /^admin$/)
  const roleBox = (await page.getByTestId("chat-reply-in").getByText("admin", { exact: true }).boundingBox())!
  expect(role.baseline).toBeCloseTo(name.baseline, 0)
  expect(role.size).toBe(13)
  expect(bubbleBox.x + bubbleBox.width - (roleBox.x + roleBox.width)).toBeCloseTo(11, 0)
  const time = await textBaseline(page, "chat-reply-in", /^edited 09:44$/)
  expect(role.color).toBe(time.color)
  // The edited mark before the time, in its text
  await expect(page.getByTestId("chat-reply-in").getByText("edited 09:44", { exact: true })).toBeVisible()
  // The thread's count: the arrow standing on the time's baseline, its count 4.6 after it, the time 5 after the count
  const mark = page.getByTestId("chat-reply-in").getByLabel("3 replies", { exact: true })
  const arrow = (await mark.locator("svg").boundingBox())!
  const count = await textBaseline(page, "chat-reply-in", /^3$/)
  const countBox = (await page.getByTestId("chat-reply-in").getByText("3", { exact: true }).boundingBox())!
  expect(arrow.y + arrow.height).toBeCloseTo(time.baseline, 0)
  expect(arrow.width).toBeCloseTo(10.5, 1)
  expect(countBox.x - (arrow.x + arrow.width)).toBeCloseTo(4.6, 0)
  expect(count.baseline).toBeCloseTo(time.baseline, 0)
  expect(time.x - (countBox.x + countBox.width)).toBeCloseTo(5, 0)
  // Without a name the quote stands 11 under the bubble's top
  const plain = (await page.getByTestId("chat-reply-plain-reply").boundingBox())!
  expect(plain.y - (await box(page, "chat-reply-plain")).y).toBeCloseTo(11, 0)
  // Read as a reply on its own; a press takes the app to the quoted message
  await expect(page.getByTestId("chat-reply-plain-reply")).toHaveAttribute("aria-label", "Reply to Sam: Me, if the boat has room")
  await quote.click()
  await expect(page.getByText(/Quote pressed: 1/)).toBeVisible()
  // A hold on the quote is the bubble's: its menu opens, and the quote is not pressed
  const held = (await quote.boundingBox())!
  await page.mouse.move(held.x + held.width / 2, held.y + held.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(800)
  await page.mouse.up()
  await expect(page.getByRole("menu")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(page.getByText(/Quote pressed: 1/)).toBeVisible()
  // In the reader's own bubble the quote is its green, darkened to read on its tint
  const own = await page.getByTestId("chat-reply-out-reply").evaluate((element) => getComputedStyle(element.firstElementChild!).backgroundColor)
  expect(own).toBe("rgb(0, 146, 80)")
  // A bubble with a name of its own reads them all in it, in order; 1,200 shortened to 1K
  await expect(page.getByTestId("chat-reply-named-bubble")).toHaveAttribute("aria-label", "Leo, owner, Leo's plan, 1200 replies, 09:47")
  await expect(page.getByTestId("chat-reply-named").getByText("1K", { exact: true })).toBeVisible()
})

/** On Android the quote is Material's, corners of 8 and a stripe of 4 in the primary, and the role follows the name over the bubble. */
test("Android: the date is Telegram's pill, 14 medium on 16.67, 3 over and under it and 8 at its sides, corners of 11", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const day = page.getByTestId("group-day")
  await day.scrollIntoViewIfNeeded()
  const look = await day.getByText("Today", { exact: true }).evaluate((words) => {
    const pill = words.parentElement as HTMLElement
    const box = pill.getBoundingClientRect()
    const text = words.getBoundingClientRect()
    const style = getComputedStyle(words)
    return {
      height: box.height,
      side: text.left - box.left,
      radius: getComputedStyle(pill).borderTopLeftRadius,
      fill: getComputedStyle(pill).backgroundColor,
      size: style.fontSize,
      medium: style.fontFamily.includes("Medium") || style.fontWeight === "500",
      centered: Math.abs(box.left + box.width / 2 - (document.documentElement.clientWidth / 2)) < 1,
    }
  })
  expect(look.height).toBeCloseTo(50 / 3 + 6, 0)
  expect(look.side).toBeCloseTo(8, 0)
  expect(look.radius).toBe("11px")
  expect(look.fill).not.toBe("rgba(0, 0, 0, 0)")
  expect(look.size).toBe("14px")
  expect(look.medium).toBe(true)
  expect(look.centered).toBe(true)
})

// Android's service lines are Telegram's service messages, in the date's pill and words; on a plain canvas the pills
// are Telegram's compact chat's (chat_compact_actionBackground, actionText): black at 5% over the canvas under black
// words, white at 10% under white ones at night, so they show on whatever canvas the app sets
for (const scheme of ["light", "dark"] as const) {
  test(`Android: a service line is Telegram's in the date's pill, both a tint of the canvas (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "chat" })
    const rgb = (css: string) => (css.match(/[\d.]+/g) ?? []).map(Number)
    for (const [id, words] of [["group-day", "Today"], ["group-service", "created the group"]] as const) {
      const row = page.getByTestId(id)
      await row.scrollIntoViewIfNeeded()
      const look = await row.getByText(words, { exact: false }).last().evaluate((node) => {
        let text: Element = node
        while (text.parentElement && !getComputedStyle(text.parentElement).backgroundColor.match(/rgba?\((?!0, 0, 0, 0\))/)) text = text.parentElement
        const pill = text.parentElement as HTMLElement
        let canvas: Element | null = pill.parentElement
        while (canvas && getComputedStyle(canvas).backgroundColor === "rgba(0, 0, 0, 0)") canvas = canvas.parentElement
        const style = getComputedStyle(node)
        return {
          fill: getComputedStyle(pill).backgroundColor,
          canvas: getComputedStyle(canvas ?? document.body).backgroundColor,
          radius: getComputedStyle(pill).borderTopLeftRadius,
          height: pill.getBoundingClientRect().height,
          color: style.color,
          size: style.fontSize,
          medium: style.fontFamily.includes("Medium") || style.fontWeight === "500",
        }
      })
      const [r, g, b] = rgb(look.canvas)
      const want = scheme === "light" ? [r, g, b].map((c) => c * 0.95) : [r, g, b].map((c) => c * 0.9 + 255 * 0.1)
      rgb(look.fill).slice(0, 3).forEach((c, i) => expect(Math.abs(c - want[i]), `${id} fill ${look.fill} on ${look.canvas}`).toBeLessThanOrEqual(1))
      expect(look.color, id).toBe(scheme === "light" ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)")
      expect(look.radius, id).toBe("11px")
      expect(look.height, id).toBeCloseTo(50 / 3 + 6, 0)
      expect(look.size, id).toBe("14px")
      expect(look.medium, id).toBe(true)
    }
    // A line that wraps stands in one stepped pill of the same fill, as Telegram's: its lines 16.67 apart, 3 over the
    // first and under the last
    const renamed = page.getByTestId("group-service-renamed")
    await renamed.scrollIntoViewIfNeeded()
    const shape = await renamed.evaluate((row) => {
      const svg = row.querySelector("svg")
      const path = svg?.querySelector("path")
      return { height: svg?.getBoundingClientRect().height ?? 0, fill: path ? getComputedStyle(path).fill : "", d: path?.getAttribute("d") ?? "" }
    })
    expect(shape.height).toBeCloseTo((50 / 3) * 2 + 6, 0)
    expect(shape.d.length).toBeGreaterThan(20)
    const day = await page.getByTestId("group-day").getByText("Today").evaluate((node) => getComputedStyle(node.parentElement as Element).backgroundColor)
    expect(shape.fill).toBe(day)
  })
}

test("Android: a reply's quote as Telegram's in the primary, and the role after the name over the bubble", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const quote = page.getByTestId("chat-reply-in-reply")
  await quote.scrollIntoViewIfNeeded()
  const look = await quote.evaluate((element) => {
    const stripe = element.firstElementChild as HTMLElement
    return { radius: getComputedStyle(element).borderTopLeftRadius, stripe: stripe.getBoundingClientRect().width }
  })
  // Telegram's: corners of 5, a bar of 3, 8 in from the bubble's sides, the name and the words 14 on lines of 16.67
  expect(look).toEqual({ radius: "5px", stripe: 3 })
  const [block, bubbleBox] = [(await quote.boundingBox())!, await box(page, "chat-reply-in")]
  expect(block.x - bubbleBox.x).toBeCloseTo(8, 1)
  expect(bubbleBox.x + bubbleBox.width - (block.x + block.width)).toBeCloseTo(8, 1)
  expect(block.height).toBeCloseTo(2 * (50 / 3) + 8, 0)
  const name = (await page.getByTestId("chat-reply-in").getByText("Sam", { exact: true }).first().boundingBox())!
  const role = (await page.getByTestId("chat-reply-in").getByText("admin", { exact: true }).boundingBox())!
  expect(role.x - (name.x + name.width)).toBeCloseTo(6, 0)
  expect(role.y + role.height).toBeLessThan((await box(page, "chat-reply-in")).y)
})

/**
 * A hold on a message leaves the composer its focus, as an iOS menu leaves the first responder: the keyboard stays up
 * under the menu, the field keeps its caret, and the menu still takes a press; Escape closes it with the field still
 * focused.
 */
test("a message's menu opened by a hold leaves the composer its focus", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bubble = page.getByTestId("chat-menu-bubble")
  await bubble.scrollIntoViewIfNeeded()
  const field = page.getByTestId("group-composer").locator("textarea").first()
  await field.focus()
  const typing = () => page.evaluate(() => document.activeElement?.tagName)
  const hold = async () => {
    // The field's focus scrolled the page to it: the message back in view, the focus staying
    await bubble.scrollIntoViewIfNeeded()
    const at = (await bubble.boundingBox())!
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(700)
    await page.mouse.up()
    await expect(page.getByRole("menu")).toBeVisible()
  }
  await hold()
  expect(await typing()).toBe("TEXTAREA")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  expect(await typing()).toBe("TEXTAREA")
  // An item still takes a press, and the field keeps the focus after it
  await hold()
  await page.getByRole("menuitem", { name: "Copy" }).click()
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(page.getByText(/Last: Copy/)).toBeVisible()
  expect(await typing()).toBe("TEXTAREA")
  // An input method's Enter (picking a word) stays the field's: the menu stays, the field keeps the focus
  await hold()
  await field.evaluate((node) => node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })))
  await expect(page.getByRole("menu")).toBeVisible()
  expect(await typing()).toBe("TEXTAREA")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  // The keyboard takes the menu over: an arrow goes to its first item, Enter presses it (and sends no draft), and the
  // focus comes back to the field
  await hold()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("menuitem", { name: "Reply" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(page.getByText(/Last: Reply/)).toBeVisible()
  await expect(field).toBeFocused()
  // Tab takes the focus into the menu too
  await hold()
  await page.keyboard.press("Tab")
  expect(await page.evaluate(() => document.activeElement?.closest('[role="menu"]') != null)).toBe(true)
  await page.keyboard.press("Escape")
  await expect(field).toBeFocused()
})

/**
 * A bubble's pure shapes (the tail, the service capsule, the thread's arrow, the checks, the sending clock) are hidden
 * from assistive technology: the words and the bubble's name carry their meaning, and a check for text over symbols
 * finds none under the words.
 */
for (const platform of ["ios", "android"] as const)
  test(`a bubble's shapes are hidden from assistive technology (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "chat" })
    const shown = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid$="-bubble"] svg, [data-testid^="group-service"] svg, [data-testid="probe-sending"] svg')]
          // a reaction's capsule is a button of its own, named for who reacted
          .filter((svg) => svg.closest('[aria-hidden="true"]') == null && svg.closest('[data-testid*="-reacted-"]') == null)
          .map((svg) => svg.closest("[data-testid]")?.getAttribute("data-testid")),
      )
    const drawn = await page.locator('[data-testid$="-bubble"] svg, [data-testid^="group-service"] svg').count()
    expect(drawn).toBeGreaterThan(platform === "ios" ? 10 : 5)
    expect(await shown()).toEqual([])
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await expect(page.getByTestId("probe-sending").locator("svg").first()).toBeAttached()
    expect(await shown()).toEqual([])
  })
