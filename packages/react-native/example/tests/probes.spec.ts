import { expect, test, type Locator, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

/** The page's pixels at device pixels, read from one screenshot. */
async function pixels(page: Page, points: [number, number][]) {
  const png = (await page.screenshot()).toString("base64")
  return page.evaluate(
    async ({ png, points }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext("2d")!
      context.drawImage(image, 0, 0)
      return points.map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3)))
    },
    { png, points },
  )
}

const box = (page: Page, id: string) => page.getByTestId(id).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)

/**
 * iOS 27.2's Form, measured on the simulator: a view outside a Section is a section of its own, 35 from its neighbors
 * (less a header's 18.67), and the content ends 20 under the last rows, none past a footer. Android: 12, and 16 at the end.
 */
const STACK = {
  ios: { beside: 35, blocks: 10, beforeHeader: 35 - 18.67, endAfterFooter: 0, room: 20 },
  android: { beside: 12, blocks: 10, beforeHeader: 12, endAfterFooter: 16, room: 16 },
}

/** A larger leading picture's numbers: TipKit's mini tip on iOS, Material's leading avatar and image on Android. */
const LEADING = {
  ios: { symbol: 34, symbolGap: 18, symbolOffset: 10, image: 64, imageGap: 12, alertTop: 17, tipTop: 14 },
  android: { symbol: 40, symbolGap: 16, symbolOffset: 0, image: 56, imageGap: 16, alertTop: 16, tipTop: 16 },
}

for (const platform of ["ios", "android"] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`a tip's small icon, frame and description and a conversation's failure mark take brand tokens (${platform}, ${scheme})`, async ({ page }) => {
      await openGallery(page, { platform, scheme, screen: "probes" })
      for (const [id, width, height, size] of [
        ["lead-tip-small", 24, platform === "ios" ? 22 : 24, 24],
        ["lead-tip-small-own", 24, platform === "ios" ? 22 : 24, 18],
        ["lead-tip-small-brand", 48, 50, 40],
        ["lead-tip-small-brand-own", 48, 50, 18],
      ] as const) {
        await page.getByTestId(id).scrollIntoViewIfNeeded()
        const { icon, frame } = await page.getByTestId(`${id}-icon`).evaluate((element) => ({
          icon: element.getBoundingClientRect().toJSON() as DOMRect,
          frame: element.parentElement!.getBoundingClientRect().toJSON() as DOMRect,
        }))
        expect(icon.width, `${id}: icon width`).toBeCloseTo(size, 1)
        expect(icon.height, `${id}: icon height`).toBeCloseTo(size, 1)
        expect(frame.width, `${id}: frame width`).toBeCloseTo(width, 1)
        expect(frame.height, `${id}: frame height`).toBeCloseTo(height, 1)
        expect(icon.x + icon.width / 2, `${id}: centered across the frame`).toBeCloseTo(frame.x + frame.width / 2, 1)
        expect(icon.y + icon.height / 2, `${id}: centered down the frame`).toBeCloseTo(frame.y + frame.height / 2, 1)
      }
      for (const id of ["lead-tip-small-brand", "lead-tip-small-brand-own"]) {
        await expect(page.getByTestId(id).getByText("Get updates", { exact: true })).toHaveCSS("color", "rgb(113, 63, 167)")
      }
      await expect(page.getByTestId("probe-conversation-failed-brand").getByText("!", { exact: true })).toHaveCSS("color", "rgb(18, 52, 86)")
    })
  }

  test(`an alert's and a tip's larger picture stands at the start, the text and its top by the title, a picture of its own kept (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const want = LEADING[platform]
    const rect = (testID: string, text: string) => page.getByTestId(testID).getByText(text, { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
    for (const [id, title] of [["lead-alert-symbol", "Family Sharing"], ["lead-tip-symbol", "Turn on notifications"]] as const) {
      await page.getByTestId(id).scrollIntoViewIfNeeded()
      const card = await box(page, id)
      const words = await rect(id, title)
      // A kit's symbol: its circle fills the size (the icon's box 24 of its 20), the text 18 (16) from it
      const svg = await page.getByTestId(id).locator("svg").first().evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
      expect(svg.width).toBeCloseTo((want.symbol * 24) / 20, 1)
      const symbol = { x: svg.x + (svg.width - want.symbol) / 2, y: svg.y + (svg.height - want.symbol) / 2 }
      // On Android the card's first thing stands on the rows' text line, 20 in (the owner's one vertical)
      expect(symbol.x - card.x).toBeCloseTo(platform === "android" ? 20 : 16, 0)
      expect(words.x - symbol.x).toBeCloseTo(want.symbol + want.symbolGap, 0)
      expect(words.y - card.y).toBeCloseTo(id.startsWith("lead-alert") ? want.alertTop : want.tipTop, 0)
      expect(symbol.y - words.y).toBeCloseTo(want.symbolOffset, 0)
    }
    // A picture of its own keeps its size and color in the middle of the image's square, the text after the square (one
    // narrower than the image's size, one as wide as iOS's); the square's top on the title line's
    for (const [id, picture, title, width] of [["lead-alert-image", "lead-alert-picture", "Back up this phone", 48], ["lead-tip-image", "lead-tip-picture", "Try the app", 64]] as const) {
      await page.getByTestId(id).scrollIntoViewIfNeeded()
      const card = await box(page, id)
      const own = await box(page, picture)
      const words = await rect(id, title)
      const inset = (want.image - width) / 2
      expect(own.width).toBeCloseTo(width, 1)
      expect(own.height).toBeCloseTo(width, 1)
      // On Android the card's first thing on the rows' text line, 20 in (the owner's one vertical)
      const start = platform === "android" ? 20 : 16
      expect(own.x - card.x).toBeCloseTo(start + inset, 0)
      expect(words.x - card.x).toBeCloseTo(start + want.image + want.imageGap, 0)
      expect(own.y - words.y).toBeCloseTo(inset, 0)
      expect(await page.getByTestId(picture).evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(id === "lead-alert-image" ? "rgb(255, 149, 0)" : "rgb(255, 59, 48)")
    }
    // A round mark that sets absoluteFill or a size of 100% fills the symbol's square: the theme's size, where a symbol
    // of the kit's stands
    for (const [id, mark, title] of [["lead-alert-filled", "lead-alert-mark", "Anna joined"], ["lead-tip-filled", "lead-tip-mark", "Meet Ben"]] as const) {
      await page.getByTestId(id).scrollIntoViewIfNeeded()
      const card = await box(page, id)
      const filled = await box(page, mark)
      const words = await rect(id, title)
      expect(filled.width).toBeCloseTo(want.symbol, 1)
      expect(filled.height).toBeCloseTo(want.symbol, 1)
      expect(filled.x - card.x).toBeCloseTo(platform === "android" ? 20 : 16, 0)
      expect(words.x - filled.x).toBeCloseTo(want.symbol + want.symbolGap, 0)
      expect(filled.y - words.y).toBeCloseTo(want.symbolOffset, 0)
    }
  })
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
    await page.getByTestId("badge-press").scrollIntoViewIfNeeded()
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

  // iOS: the light blur with the veil in its filters and the saturation after it, then the glow, the rim's two layers
  // and the sides' lines, each its filters seen through a mask; Android: the light blur under black at 50%, a dark
  // circle the label reads on over a white photo too
  const isClearGlass = (layers: string[]) =>
    platform === "ios"
      ? layers.some((layer) => layer.includes("blur(4px) contrast(0.794) brightness(1.212) saturate(1.1)")) &&
        ["contrast(0.787) brightness(1.583) saturate(1.05)", "contrast(0.853) brightness(1.505)", "contrast(0.918) brightness(1.231)", "brightness(0.627) contrast(1.594)"].every((light) =>
          layers.some((layer) => layer.startsWith(light) && layer.endsWith("mask")),
        )
      : layers.some((layer) => layer.includes("blur(4px)") && layer.includes("rgba(0, 0, 0, 0.5)"))

  test(`a close in a bar and a label take the clear glass, its light blur in a browser (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const filters = (id: string) =>
      page.getByTestId(id).evaluate((element) =>
        [element, ...element.querySelectorAll("*")].map((node) => {
          const style = getComputedStyle(node)
          return `${style.backdropFilter || style.getPropertyValue("-webkit-backdrop-filter")} ${style.backgroundColor}${style.maskImage && style.maskImage !== "none" ? " mask" : ""}`
        }),
      )
    for (const id of ["close-clear", "badge-press"]) expect(isClearGlass(await filters(id)), id).toBe(true)
  })

  test(`a group in clear glass takes the clear glass, its items its label and no glass of their own (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const layers = (id: string) =>
      page.getByTestId(id).evaluate((element) =>
        [element, ...element.querySelectorAll("*")].map((node) => {
          const style = getComputedStyle(node)
          return `${style.backdropFilter || style.getPropertyValue("-webkit-backdrop-filter")} ${style.backgroundColor}${style.maskImage && style.maskImage !== "none" ? " mask" : ""}`
        }),
      )
    expect(isClearGlass(await layers("group-clear"))).toBe(true)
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

  test(`a floating bar of one side is as wide as its items, so a tip at it points at their middle (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const [rateBar, down, up, sendBar, send] = await Promise.all(["rate-bar", "thumb-down", "thumb-up", "send-bar", "send"].map((id) => box(page, id)))
    expect(rateBar.left).toBeCloseTo(down.left, 0)
    expect(rateBar.right).toBeCloseTo(up.right, 0)
    expect(sendBar.left).toBeCloseTo(send.left, 0)
    expect(sendBar.right).toBeCloseTo(send.right, 0)
  })

  for (const scheme of ["light", "dark"] as const) {
    /**
     * A hero's media at the sheet's top: from its top edge and across it under the bar, Close standing over it and
     * taking the press, its foot the sheet's own color (the fade into the sheet), the title under it.
     */
    test(`a sheet's hero media runs edge to edge under Close and fades into the sheet (${platform}, ${scheme})`, async ({ page }) => {
      await openGallery(page, { platform, scheme, screen: "probes" })
      await page.getByTestId("open-hero-sheet").click()
      const sheet = page.getByTestId("hero-sheet")
      const media = page.getByTestId("hero-sheet-hero-media")
      await expect(media).toBeVisible()
      await page.waitForTimeout(700)
      const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      const [frame, band] = await Promise.all([rect(sheet.getByRole("dialog")), rect(media)])
      expect(band.top).toBeCloseTo(frame.top, 0)
      expect(band.left).toBeCloseTo(frame.left, 0)
      expect(band.width).toBeCloseTo(frame.width, 0)
      expect(band.height).toBeCloseTo((frame.width * 3) / 4, 0)
      // Close over the media takes the press
      const close = sheet.getByRole("button", { name: "Close" })
      const button = await rect(close)
      const middle = { x: button.left + button.width / 2, y: button.top + button.height / 2 }
      expect(middle.y).toBeGreaterThan(band.top)
      expect(middle.y).toBeLessThan(band.bottom)
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[aria-label="Close"]') != null, middle)).toBe(true)
      // The title under the media
      const title = await rect(sheet.getByRole("heading", { name: "What's New" }))
      expect(title.top).toBeGreaterThanOrEqual(band.bottom - 0.5)
      // The media's foot is the sheet's color: its last row as the sheet beside the title; its top the picture's red
      const scale = await page.evaluate(() => devicePixelRatio)
      const [foot, ground, picture] = await pixels(page, [
        // The last row of device pixels the media reaches into, though only in part
        [Math.round((band.left + band.width / 2) * scale), Math.ceil(band.bottom * scale) - 1],
        [Math.round((frame.left + 6) * scale), Math.round((title.top + title.height / 2) * scale)],
        [Math.round((band.left + band.width / 2) * scale), Math.round((band.top + band.height * 0.3) * scale)],
      ])
      for (const [index, level] of foot.entries()) expect(Math.abs(level - ground[index])).toBeLessThanOrEqual(3)
      expect(picture[0]).toBeGreaterThan(200)
      expect(picture[1]).toBeLessThan(110)
      await close.click()
      await expect(media).toHaveCount(0)
    })
  }

  /**
   * A hero's media as its backdrop, as a plan sheet's brand picture: from the sheet's top under Close and edge to edge,
   * down to the hero's foot, behind the symbol (white) and the words, fading into the sheet over its whole height; it
   * takes no room, the sheet laid out as the symbol's hero.
   */
  // A padding shorthand in the app's contentStyle: the sheet's own top stands (React Native's paddingTop wins over it),
  // set last so the web reads it alike, and the backdrop reaches from the sheet's top over it
  test(`a sheet's backdrop starts at its top under a contentStyle padding shorthand (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const sheet = page.getByTestId("hero-sheet")
    const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    await page.getByTestId("open-backdrop-padded-hero-sheet").click()
    const media = page.getByTestId("hero-sheet-hero-media")
    await expect(media).toBeAttached()
    await page.waitForTimeout(700)
    const [frame, band, title, body] = await Promise.all([
      rect(sheet.getByRole("dialog")),
      rect(media),
      rect(sheet.getByRole("heading", { name: "What's New" })),
      rect(page.getByTestId("hero-sheet-body")),
    ])
    expect(band.top).toBeCloseTo(frame.top, 0)
    expect(band.left).toBeCloseTo(frame.left, 0)
    expect(band.width).toBeCloseTo(frame.width, 0)
    expect(band.bottom).toBeGreaterThan(title.bottom)
    expect(band.bottom).toBeLessThanOrEqual(body.top + 0.5)
    // Close stands over the picture, the symbol under it
    const close = await rect(sheet.getByRole("button", { name: "Close" }))
    expect(title.top).toBeGreaterThan(close.bottom)
  })

  // A percentage top in the app's contentStyle (of the content's width) stands as it does under the symbol alone
  test(`a sheet's backdrop keeps a contentStyle percentage top (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const sheet = page.getByTestId("hero-sheet")
    const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const place = async () => {
      await page.waitForTimeout(700)
      const [frame, title, body] = await Promise.all([
        rect(sheet.getByRole("dialog")),
        rect(sheet.getByRole("heading", { name: "What's New" })),
        rect(page.getByTestId("hero-sheet-body")),
      ])
      return { frame, title, body }
    }
    await page.getByTestId("open-symbol-percent-hero-sheet").click()
    await expect(page.getByTestId("hero-symbol")).toBeVisible()
    const alone = await place()
    await page.getByTestId("hero-sheet-done").click()
    await expect(sheet.getByRole("dialog")).toHaveCount(0)
    await page.getByTestId("open-backdrop-percent-hero-sheet").click()
    const media = page.getByTestId("hero-sheet-hero-media")
    await expect(media).toBeAttached()
    const behind = await place()
    // 30% of the content's width under the sheet's top, as with the symbol alone
    expect(behind.title.top - behind.frame.top).toBeCloseTo(alone.title.top - alone.frame.top, 0)
    expect(behind.body.top - behind.frame.top).toBeCloseTo(alone.body.top - alone.frame.top, 0)
    const band = await rect(media)
    expect(band.top).toBeCloseTo(behind.frame.top, 0)
    expect(band.bottom).toBeGreaterThan(behind.title.bottom)
  })

  // A share that comes once the sheet is open, in a sheet narrower than the screen (Android's in landscape): read of
  // the content's width, measured before
  if (platform === "android")
    test(`a sheet's backdrop reads a later contentStyle percentage of its own width (${platform})`, async ({ page }) => {
      await page.setViewportSize({ width: 852, height: 393 })
      await openGallery(page, { platform, scheme: "light", screen: "probes" })
      const sheet = page.getByTestId("hero-sheet")
      const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      const place = async () => {
        await page.waitForTimeout(900)
        const [frame, title] = await Promise.all([rect(sheet.getByRole("dialog")), rect(sheet.getByRole("heading", { name: "What's New" }))])
        return { frame, title }
      }
      await page.getByTestId("open-symbol-percent-hero-sheet").click()
      const alone = await place()
      expect(alone.frame.width).toBeLessThan(800)
      await page.getByTestId("hero-sheet-done").click()
      await expect(sheet.getByRole("dialog")).toHaveCount(0)
      await page.getByTestId("open-backdrop-late-hero-sheet").click()
      const behind = await place()
      expect(behind.title.top - behind.frame.top).toBeCloseTo(alone.title.top - alone.frame.top, 0)
    })

  /**
   * A profile's actions: round buttons with their labels under them, together in the middle a pitch apart on iOS (closer
   * when more would not fit); on Android Telegram's tiles sharing the row 7 apart, 54 tall, the glyph and label inside; a
   * counter at the button's top-trailing edge; the button alone read, as "label, count", the label taking a press too; a
   * brand's own button in the same place; right to left.
   */
  test(`action tiles stand a pitch apart, their labels and counters in place (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-action-tiles").click()
    await page.getByTestId("tiles-pressed").scrollIntoViewIfNeeded()
    const box = (id: string) => page.getByTestId(id).first().evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const android = platform === "android"
    const [row, message, call, label, count] = await Promise.all(["tiles-two", "tile-message", "tile-call", "tile-message-label", "tile-message-count"].map(box))
    expect(message.height).toBeCloseTo(android ? 54 : 50, 0)
    const middle = (r: DOMRect) => r.left + r.width / 2
    if (android) {
      // The row's width shared, 7 apart: each a half less 3.5
      expect(message.width).toBeCloseTo((row.width - 7) / 2, 0)
      expect(call.left - message.right).toBeCloseTo(7, 0)
      expect(message.left).toBeCloseTo(row.left, 0)
    } else {
      expect(message.width).toBeCloseTo(50, 0)
      // Together in the middle, 100 apart
      expect(middle(call) - middle(message)).toBeCloseTo(100, 0)
      expect((middle(message) + middle(call)) / 2).toBeCloseTo(row.left + row.width / 2, 0)
    }
    // The label under the button (on Android inside the tile: the glyph 7 under its top, the label's line 3.2 under the
    // glyph, its baseline on Telegram's 43.8), the counter over its top-trailing edge
    if (android) {
      const glyph = await page.getByTestId("tile-message").first().evaluate((node) => node.querySelector("svg")!.getBoundingClientRect().toJSON() as DOMRect)
      expect(glyph.top - message.top).toBeCloseTo(7, 0)
      expect(glyph.height).toBeCloseTo(24, 0)
      expect(middle(glyph)).toBeCloseTo(middle(message), 0)
      expect(label.top - glyph.bottom).toBeCloseTo(3.2, 1)
      expect(label.height).toBeCloseTo(13, 0)
      // The cards' color, white on the page's gray
      const fill = await page.getByTestId("tile-message").first().evaluate((node) => getComputedStyle(node).backgroundColor)
      expect(fill).toBe("rgb(255, 255, 255)")
    } else expect(label.top - message.bottom).toBeCloseTo(6, 0)
    expect(count.top).toBeCloseTo(message.top - (android ? 2 : 4), 0)
    expect(count.right).toBeCloseTo(message.right + (android ? 4 : 8), 0)
    // Read as one: the button, "label, count"; the label and the counter hidden, the label taking a press
    await expect(page.getByTestId("tile-message").first()).toHaveAttribute("aria-label", "Message, 3")
    expect(await page.getByTestId("tile-message-label").evaluate((node) => node.closest('[aria-hidden="true"]') != null)).toBe(true)
    expect(await page.getByTestId("tile-message-count").evaluate((node) => node.closest('[aria-hidden="true"]') != null)).toBe(true)
    await page.getByTestId("tile-message-label").click()
    await page.getByTestId("tile-message").first().click()
    await expect(page.getByTestId("tiles-pressed")).toHaveText("message message")
    // More than fit come closer, all in the row, each as wide
    const [many, first, last] = await Promise.all(["tiles-many", "tile-many-message", "tile-many-like"].map(box))
    const tiles = await page.getByTestId("tiles-many").evaluate((node) => [...node.children].map((child) => child.getBoundingClientRect().width))
    expect(tiles.length).toBe(5)
    for (const width of tiles) expect(width).toBeCloseTo(tiles[0], 0)
    expect(first.left).toBeGreaterThanOrEqual(many.left - 0.5)
    expect(last.right).toBeLessThanOrEqual(many.right + 0.5)
    // A brand's own button at the same size and line, read the same way
    const [plain, uplift] = await Promise.all(["tile-plain", "tile-uplift"].map(box))
    expect(uplift.width).toBeCloseTo(plain.width, 0)
    expect(uplift.top).toBeCloseTo(plain.top, 0)
    await expect(page.getByTestId("tile-uplift").first()).toHaveAttribute("aria-label", "Uplift, 2")
    // On Android its fill shows through the glyph's own 24 disc, 7 under the tile's top and 3.2 over the label's line,
    // as an icon (it was a 32 disc 3 under the top, meeting the label)
    if (android) {
      const disc = await page.getByTestId("tile-uplift").first().evaluate((tile) => {
        const clip = [...tile.querySelectorAll<HTMLElement>("*")].find((node) => getComputedStyle(node).overflow === "hidden" && parseFloat(getComputedStyle(node).borderTopLeftRadius) > 0)!
        const at = clip.getBoundingClientRect()
        return { width: at.width, height: at.height, top: at.top - tile.getBoundingClientRect().top }
      })
      expect(disc.width).toBeCloseTo(24, 1)
      expect(disc.height).toBeCloseTo(24, 1)
      expect(disc.top).toBeCloseTo(7, 1)
    }
    // An app's button that keeps the given look draws as the tile's own (Android's tonal colors too)
    const spread = await box("tile-spread")
    const scale = await page.evaluate(() => devicePixelRatio)
    const inside = (r: DOMRect): [number, number] => [Math.round((r.left + 6) * scale), Math.round((r.top + r.height / 2) * scale)]
    const [plainFill, spreadFill] = await pixels(page, [inside(plain), inside(spread)])
    for (const [index, level] of plainFill.entries()) expect(Math.abs(level - spreadFill[index])).toBeLessThanOrEqual(2)
    // The labels out of the tab order: the buttons alone take the focus
    const stops = await page.getByTestId("tiles-brand").evaluate((node) => [...node.querySelectorAll('[tabindex="0"]')].map((element) => element.getAttribute("data-testid")))
    expect(stops).toEqual(["tile-plain", "tile-uplift", "tile-spread"])
    // No button inside a button: on Android, where the tile is the button, its control has no role of its own
    const nested = await page.getByTestId("tiles-brand").evaluate((node) => node.querySelectorAll('button button, [role="button"] [role="button"], button [role="button"], [role="button"] button').length)
    expect(nested).toBe(0)
    await page.getByTestId("tile-uplift-label").click()
    await expect(page.getByTestId("tiles-pressed")).toHaveText("message message uplift")
    // A long label in two lines, not cut, the row as tall as it; on Android one line in the tile, which keeps its 54
    if (android) {
      const long = await box("tile-long-label")
      expect(long.height).toBeCloseTo(13, 0)
      expect((await box("tile-long")).height).toBeCloseTo(54, 0)
    }
    if (!android) {
      const words = await page.getByTestId("tile-long-label").evaluate((node) => {
        const text = node.querySelector("div, span") as HTMLElement
        const range = document.createRange()
        range.selectNodeContents(text)
        return { lines: new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size, cut: text.scrollHeight > text.clientHeight + 1, bottom: node.getBoundingClientRect().bottom }
      })
      expect(words.lines).toBe(2)
      expect(words.cut).toBe(false)
      expect((await box("tiles-long")).bottom).toBeGreaterThanOrEqual(words.bottom - 0.5)
    }
    // Right to left: the first at the right, its counter over the button's left edge
    const [rtlMessage, rtlCall, rtlCount] = await Promise.all(["tile-rtl-message", "tile-rtl-call", "tile-rtl-message-count"].map(box))
    expect(rtlMessage.left).toBeGreaterThan(rtlCall.left)
    expect(rtlCount.left).toBeCloseTo(rtlMessage.left - (android ? 4 : 8), 0)
    // A pitch of 0 shares the row's width on iOS as on Android: each about a half
    const [shared, sharedMessage] = await Promise.all(["tiles-shared", "tile-shared-message"].map(box))
    const sharedTile = await page.getByTestId("tiles-shared").evaluate((node) => node.firstElementChild!.getBoundingClientRect().width)
    expect(sharedTile).toBeCloseTo(android ? (shared.width - 7) / 2 : shared.width / 2, 0)
    expect(sharedMessage.left).toBeGreaterThanOrEqual(shared.left - 0.5)
    if (android) {
      // An app's control in an Android tile's glyph: its glyph 24, centered, 7 under the top; the tile at least 54 and
      // growing with its words, nothing clipped
      const glyph = await page.getByTestId("tile-spread").first().evaluate((node) => {
        const tile = node.getBoundingClientRect()
        const svg = node.querySelector("svg")!.getBoundingClientRect()
        const style = getComputedStyle(node)
        return { size: svg.width, middle: svg.left + svg.width / 2 - (tile.left + tile.width / 2), top: svg.top - tile.top, minHeight: style.minHeight, overflow: style.overflow }
      })
      expect(glyph.size).toBeCloseTo(24, 0)
      expect(glyph.middle).toBeCloseTo(0, 0)
      // In the ink, as the tile's own icon
      const inks = await Promise.all(["tile-plain", "tile-spread"].map((id) =>
        page.getByTestId(id).first().evaluate((node) => [...node.querySelector("svg")!.querySelectorAll("*")].map((one) => `${getComputedStyle(one).stroke}|${getComputedStyle(one).fill}`).join(" ")),
      ))
      expect(inks[1]).toBe(inks[0])
      expect(glyph.top).toBeCloseTo(7, 0)
      expect(glyph.minHeight).toBe("54px")
      expect(glyph.overflow).not.toBe("hidden")
      // A solid control's fill kept to the glyph's 24 disc, inside the tile and clear of the label
      const disc = await page.getByTestId("tile-uplift").first().evaluate((node) => {
        const tile = node.getBoundingClientRect()
        const clip = [...node.querySelectorAll<HTMLElement>("*")].find((one) => getComputedStyle(one).overflow === "hidden" && getComputedStyle(one).borderTopLeftRadius === "12px")!
        const rect = clip.getBoundingClientRect()
        return { size: rect.width, top: rect.top - tile.top, bottom: rect.bottom - tile.top }
      })
      const upliftLabel = await box("tile-uplift-label")
      expect(disc.size).toBeCloseTo(24, 0)
      expect(disc.top).toBeGreaterThanOrEqual(0)
      expect(disc.bottom + (await box("tile-uplift")).top).toBeLessThanOrEqual(upliftLabel.top + 0.5)
    }
    // The measures, and loading in the same shape: Android's tiles 54 with corners of 16, iOS's circles 50
    await expect(page.getByTestId("tiles-metrics")).toHaveText(android ? "tile 54 16 0 7 0 13" : "circle 50 25 100 0 6 16")
    const places = await page.getByTestId("tiles-loading").evaluate((node) =>
      [...node.children].map((child) => {
        const shape = child.firstElementChild as HTMLElement
        const rect = shape.getBoundingClientRect()
        return { width: rect.width, height: rect.height, radius: getComputedStyle(shape).borderTopLeftRadius }
      }),
    )
    expect(places.length).toBe(3)
    for (const place of places) {
      expect(place.height).toBeCloseTo(android ? 54 : 50, 0)
      if (android) expect(place.radius).toBe("16px")
      else expect(place.width).toBeCloseTo(50, 0)
    }
    await expect(page.getByTestId("tiles-loading")).toHaveAttribute("aria-busy", "true")
    // A loading row as tall as a loaded one: iOS's bar in the middle of the label's full line (50 + 6 + 16)
    const loadingRow = (await page.getByTestId("tiles-loading").boundingBox())!
    const loadedRow = (await page.getByTestId("tiles-rtl").boundingBox())!
    expect(loadingRow.height).toBeCloseTo(loadedRow.height, 1)
    if (!android) expect(loadingRow.height).toBeCloseTo(72, 1)
    // And at a larger text size, the placeholder's line growing as the label's
    const loadingScaled = (await page.getByTestId("tiles-loading-scaled").boundingBox())!
    const loadedScaled = (await page.getByTestId("tiles-loaded-scaled").boundingBox())!
    expect(loadingScaled.height).toBeCloseTo(loadedScaled.height, 1)
    if (!android) expect(loadedScaled.height).toBeGreaterThan(72 + 2)
    // A brand's taller Android tile takes the growth: 64 loading and loaded
    const loadingTall = (await page.getByTestId("tiles-loading-tall").boundingBox())!
    const loadedTall = (await page.getByTestId("tiles-loaded-tall").boundingBox())!
    expect(loadingTall.height).toBeCloseTo(loadedTall.height, 1)
    if (android) expect(loadedTall.height).toBeCloseTo(64, 1)
    // A smaller text size: the line shrinks, loading as loaded (a brand's 52 tile on Android holds its 52)
    const loadingSmall = (await page.getByTestId("tiles-loading-small").boundingBox())!
    const loadedSmall = (await page.getByTestId("tiles-loaded-small").boundingBox())!
    expect(loadingSmall.height).toBeCloseTo(loadedSmall.height, 1)
    expect(loadedSmall.height).toBeLessThan(android ? 54 - 1 : 72 - 1)
  })

  /**
   * A strip's label may take two lines (labelLines 2): a count and its noun wraps onto the second line instead of
   * ending in an ellipsis; the strip as tall as one with a sublabel.
   */
  test(`a strip's label wraps onto the second line when it may (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-strip-lines").click()
    const box = (id: string) => page.getByTestId(id).evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const label = (id: string) =>
      page.getByTestId(id).evaluate((node) => {
        const text = [...node.querySelectorAll("div, span")].find((element) => element.textContent === "7 mentions J'aime" && element.children.length === 0) as HTMLElement
        const rects = [...text.getClientRects()]
        const range = document.createRange()
        range.selectNodeContents(text)
        const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)))
        return { lines: lines.size, cut: text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 1, top: rects[0].top }
      })
    await page.getByTestId("strip-two").scrollIntoViewIfNeeded()
    const [oneSub, twoSub, one, two] = await Promise.all(["strip-one-sub", "strip-two-sub", "strip-one", "strip-two"].map(box))
    // A strip with a sublabel keeps its height; one without takes the second line, as tall as one with a sublabel
    expect(twoSub.height).toBeCloseTo(oneSub.height, 1)
    expect(two.height).toBeCloseTo(oneSub.height, 1)
    expect(one.height).toBeLessThan(oneSub.height - 10)
    // Two lines, not cut, the first where the one-line label stands
    const [kept, wrapped, wrappedSub] = await Promise.all([label("strip-one-likes"), label("strip-two-likes"), label("strip-two-sub-likes")])
    expect(kept.lines).toBe(1)
    expect(kept.cut).toBe(true)
    for (const item of [wrapped, wrappedSub]) {
      expect(item.lines).toBe(2)
      expect(item.cut).toBe(false)
    }
    expect(wrapped.top - two.top).toBeCloseTo(kept.top - one.top, 1)
  })

  test(`an empty message's description stands under a title of the app's own as under its own (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-empty-title").click()
    await page.getByTestId("empty-kit-line-sm").scrollIntoViewIfNeeded()
    const pair = (id: string) =>
      page.getByTestId(id).evaluate((node) => {
        const leaf = (words: string) => [...node.querySelectorAll("*")].find((element) => element.textContent === words && element.children.length === 0)!
        const title = leaf("No matches").getBoundingClientRect()
        const description = leaf("Try another word.").getBoundingClientRect()
        return { height: title.height, gap: description.top - title.bottom }
      })
    const [kit, own, ownLine, kitLine] = await Promise.all(["empty-kit", "empty-own", "empty-own-line", "empty-kit-line"].map(pair))
    // titleDescriptionGap on Inter's content area (1.2109375 of the size), up to a third: the description's words as far
    // under a 40/34 title's as its own lines are apart, past the platform's own gap (iOS 1 under 20/25, Android 8)
    const description = platform === "ios" ? { fontSize: 17, lineHeight: 25 } : { fontSize: 14, lineHeight: 20 }
    const half = (line: { fontSize: number; lineHeight: number }) => (line.lineHeight - 1.2109375 * line.fontSize) / 2
    const third = (value: number) => Math.ceil(value * 3 - 1e-6) / 3
    const gap = (title: { fontSize: number; lineHeight: number }) => Math.max(platform === "ios" ? 1 : 8, third(half(description) - half(title)))
    const display = gap({ fontSize: 40, lineHeight: 34 })
    expect(display).toBeGreaterThan(gap(platform === "ios" ? { fontSize: 20, lineHeight: 25 } : { fontSize: 20, lineHeight: 24 }))
    // Unset, nothing moves: the app's own title keeps the gap measured for the message's
    expect(kit.gap).toBeCloseTo(gap(platform === "ios" ? { fontSize: 20, lineHeight: 25 } : { fontSize: 20, lineHeight: 24 }), 1)
    expect(own.gap).toBeCloseTo(kit.gap, 1)
    // Set, the gap is the display title's, and the message's own title takes its size and line
    expect(ownLine.gap).toBeCloseTo(display, 1)
    expect(kitLine.height).toBeCloseTo(34, 1)
    expect(kitLine.gap).toBeCloseTo(display, 1)
    // The compact message: the same, its Title's spacing(1) under it counted once, and none taken from an app's own title
    const [kitSm, ownSm, ownLineSm, kitLineSm] = await Promise.all(["empty-kit-sm", "empty-own-sm", "empty-own-line-sm", "empty-kit-line-sm"].map(pair))
    const compact = platform === "ios" ? { fontSize: 15, lineHeight: 20 } : { fontSize: 14, lineHeight: 20 }
    const gapSm = (title: { fontSize: number; lineHeight: number }) => Math.max(4, third(half(compact) - half(title)))
    expect(kitSm.gap).toBeCloseTo(gapSm(platform === "ios" ? { fontSize: 14, lineHeight: 20 } : { fontSize: 16, lineHeight: 20 }), 1)
    // Unset, an app's own title keeps what it had (the Title's spacing(1) taken off as before)
    expect(ownSm.gap).toBeCloseTo(kitSm.gap - 4, 1)
    expect(ownLineSm.gap).toBeCloseTo(gapSm({ fontSize: 40, lineHeight: 34 }), 1)
    expect(kitLineSm.height).toBeCloseTo(34, 1)
    expect(kitLineSm.gap).toBeCloseTo(gapSm({ fontSize: 40, lineHeight: 34 }), 1)
  })

  test(`a sheet hero's description stands under its title by titleDescriptionGap, a brand's step past the platform's own, the hero's own in its place (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const gap = async (which: string, opener: string) => {
      await page.getByTestId(opener).scrollIntoViewIfNeeded()
      await page.getByTestId(opener).click()
      const sheet = page.getByTestId(which)
      const title = sheet.getByRole("heading", { name: "What's New" })
      const description = sheet.getByText("Replies now quote the message they answer.")
      await expect(description).toBeVisible()
      await page.waitForTimeout(700)
      const [a, b] = await Promise.all([title, description].map((element) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)))
      await page.keyboard.press("Escape")
      await expect(description).toBeHidden()
      return b.top - a.bottom
    }
    // The platform's own: iOS 4 under 28/34, Android 16 under 24/32 (the faces' room under the title less than that)
    expect(await gap("hero-step-plain", "open-hero-step-plain")).toBeCloseTo(platform === "ios" ? 4 : 16, 1)
    // A brand's step of 20: titleDescriptionGap on Inter's content area (1.2109375 of the size), up to a third
    const half = (line: { fontSize: number; lineHeight: number }) => (line.lineHeight - 1.2109375 * line.fontSize) / 2
    const third = (value: number) => Math.ceil(value * 3 - 1e-6) / 3
    const [title, description] = platform === "ios" ? [{ fontSize: 28, lineHeight: 34 }, { fontSize: 17, lineHeight: 22 }] : [{ fontSize: 24, lineHeight: 32 }, { fontSize: 14, lineHeight: 20 }]
    expect(await gap("hero-step-step", "open-hero-step")).toBeCloseTo(third(half(description) - half(title) + 20), 1)
    // The hero's own step in the platform's place, under the same 20: 30 further, 0 the platform's gap again
    expect(await gap("hero-step-own", "open-hero-step-own")).toBeCloseTo(third(half(description) - half(title) + 30), 1)
    expect(await gap("hero-step-none", "open-hero-step-none")).toBeCloseTo(platform === "ios" ? 4 : 16, 1)
  })

  test(`a card's metrics give a screen the card's corner on the platform, a brand's when it sets one (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("card-metrics-brand").scrollIntoViewIfNeeded()
    await expect(page.getByTestId("card-metrics")).toHaveText(platform === "ios" ? "16 16 26" : "16 12 16")
    await expect(page.getByTestId("card-metrics-brand")).toHaveText(platform === "ios" ? "16 16 20" : "16 12 20")
    // The card standing alone rounds as the metrics say
    const corner = (id: string) => page.getByTestId(id).evaluate((node) => parseFloat(getComputedStyle(node).borderTopLeftRadius))
    expect(await corner("card-metrics-card")).toBeCloseTo(platform === "ios" ? 26 : 16, 1)
    expect(await corner("card-metrics-brand-card")).toBeCloseTo(20, 1)
  })

  test(`a page's metrics are the kit's page tokens, a brand's when it sets them (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("page-metrics-brand").scrollIntoViewIfNeeded()
    const read = async (id: string) => (await page.getByTestId(id).textContent())!.split(" ").map(Number)
    const [alone, tab, actions, [barTop, barGap, actionsTop], brand, brandTab] = await Promise.all(
      ["page-metrics", "page-metrics-tab", "page-metrics-actions", "page-metrics-under", "page-metrics-brand", "page-metrics-brand-tab"].map(read),
    )
    // gutter, contentTop, contentEnd, bottom (no safe area on the web), floatGap, floatBottom, headingTop, introTop, introEnd,
    // listGutter (Android Telegram's settings cards 12 from the screen's sides, iOS the gutter)
    // contentTop: iOS 16, Android 4 (Telegram's first card 4 under its bar)
    // headingTop and introTop: iOS 16 and 8 under its bar (26 and 18 under its buttons), Android 21 and 13 (as far under
    // the glass bar's circles, its foot 5)
    // floatGap: iOS 8, Android 14 (Telegram's floating button over its bottom tabs)
    const [gap, end, lists, top, heading, intro] = platform === "ios" ? [8, 34, 16, 16, 16, 8] : [14, 16, 12, 4, 21, 13]
    expect(alone).toEqual([16, top, 48, 48, gap, gap, heading, intro, 24, lists])
    expect(barGap).toBe(gap)
    expect(tab).toEqual([16, top, end, barTop + end, gap, barTop + gap, heading, intro, 24, lists])
    // Two floating actions win over nothing: the content ends over their top
    expect(actions.slice(2, 4)).toEqual([end, actionsTop + end])
    // An app's own numbers through its brand tokens
    expect(brand).toEqual(platform === "ios" ? [16, 8, 24, 24, 12, 12, 20, 28, 20, 16] : [12, 8, 24, 24, 20, 20, 20, 28, 20, 10])
    expect(brandTab[5]).toBe(barTop + (platform === "ios" ? 12 : 20))
    // Words outside cards: iOS a section's gap, Android Telegram's between its info texts (17 and 10)
    await expect(page.getByTestId("page-metrics-text")).toHaveText(platform === "ios" ? "35" : "27")
  })

  test(`a list's, a chip's, a composer's and a scroll edge's metrics are the kit's, a brand's section gap with them (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("kit-metrics-brand-b").scrollIntoViewIfNeeded()
    const read = async (id: string) => (await page.getByTestId(id).textContent())!.split(" ").map(Number)
    const ios = platform === "ios"
    // rowInset, radius, sectionGap, top, headerTop: the platform's, then a brand's gap of 30 (20 on Android)
    expect(await read("kit-metrics-list")).toEqual(ios ? [20, 26, 35, 17.67, 1.33] : [20, 16, 12, 4, 4])
    expect(await read("kit-metrics-brand-list")).toEqual(ios ? [20, 26, 30, 17.67, 1.33] : [20, 16, 20, 4, 4])
    // A Form's start under a bar (iOS 26 Settings): a first card 17.67 under it, 40.33 under a header's block; Android
    // Telegram's first card 4 under its bar, its header inside the card
    const [stack, row, headed, headedRow] = await Promise.all(["stack-start", "stack-start-row", "stack-start-header", "stack-start-header-row"].map((id) => box(page, id)))
    expect(row.top - stack.top).toBeCloseTo(ios ? 17.67 : 4, 1)
    if (ios) expect(headedRow.top - headed.top).toBeCloseTo(40.33, 1)
    // Two sections of rows alone stand the gap apart, a brand's too
    for (const [id, gap] of [["kit-metrics", ios ? 35 : 12], ["kit-metrics-brand", ios ? 30 : 20]] as const) {
      const [a, b] = await Promise.all([box(page, `${id}-a`), box(page, `${id}-b`)])
      expect(b.top - a.bottom).toBeCloseTo(gap, 1)
    }
    // A chip's height, target and gap: tag, glass, small
    // Android's glass chip is its bar's capsule, 46
    expect(await read("kit-metrics-chip")).toEqual(ios ? [40, 44, 8, 44, 44, 8, 36, 44, 8] : [32, 48, 8, 46, 48, 8, 32, 48, 8])
    // A composer's side, bottom, gap, height, radius and accessory gap at rest, its bottom from the screen's edge with the
    // safe area in it (iOS 6 into it, 16 at the least; Android Telegram's 9 over it), then over the keyboard (8 over its
    // top on iOS, 9 on Android); Android's circles and field 7 from the sides and 6 apart, as iOS's in Telegram's sizes
    const [side, gap, height, radius] = ios ? [26, 6, 40, 20] : [7, 6, 44, 22]
    for (const [inset, bottom] of ios ? [[34, 28], [24, 18], [0, 16]] : [[34, 43], [24, 33], [0, 9]]) {
      expect(await read(`kit-metrics-composer-${inset}`)).toEqual([side, bottom, gap, height, radius, 8])
    }
    expect(await read("kit-metrics-composer-keys")).toEqual(ios ? [8, 8, gap, height, radius, 8] : [7, 9, gap, height, radius, 8])
    expect(await read("kit-metrics-edge")).toEqual([32])
  })

  test(`a reply quotes the picture it answers, and stands over a picture alone (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("media-marks").scrollIntoViewIfNeeded()
    const scale = await page.evaluate(() => window.devicePixelRatio)
    const at = async (x: number, y: number) => (await pixels(page, [[Math.round(x * scale), Math.round(y * scale)]]))[0]
    const ios = platform === "ios"
    // The thumbnail: two of the author's lines square (17 on iOS, Telegram's 16.67 on Android), 4 under the quote's top,
    // at the words' start (9), corners of 4, the words 6 after it; an element of the app's own or an image source
    for (const id of ["reply-thumb", "reply-thumb-source"]) {
      const [quote, thumb] = await Promise.all([box(page, `${id}-reply`), box(page, `${id}-reply-picture`)])
      const side = ios ? 34 : 100 / 3
      expect(thumb.width).toBeCloseTo(side, 1)
      expect(thumb.height).toBeCloseTo(side, 1)
      expect(thumb.top - quote.top).toBeCloseTo(4, 1)
      expect(Math.abs(thumb.left - quote.left)).toBeCloseTo(9, 1)
      const author = (await page.getByTestId(`${id}-reply`).getByText(id === "reply-thumb" ? "Anna" : "Sam", { exact: true }).boundingBox())!
      expect(author.x - thumb.right).toBeCloseTo(6, 0)
      expect(await page.getByTestId(`${id}-reply-picture`).evaluate((node) => parseFloat(getComputedStyle(node).borderTopLeftRadius))).toBeCloseTo(4, 1)
      // The quote is tall enough for it
      expect(quote.bottom).toBeGreaterThanOrEqual(thumb.bottom - 0.5)
    }
    await page.getByTestId("reply-thumb").scrollIntoViewIfNeeded()
    const thumb = await box(page, "reply-thumb-reply-picture")
    expect(await at(thumb.left + thumb.width / 2, thumb.top + thumb.height / 2)).toEqual([0, 80, 255])
    await page.getByTestId("media-marks").scrollIntoViewIfNeeded()
    // Over a picture alone: the quote at the bubble's top in its fill, as wide as the picture less the sides it keeps
    // over words, the picture under it (6 on iOS, 4 on Android) in the bubble's rim (1 on iOS); a long quote does not
    // widen the bubble
    for (const id of ["reply-media", "reply-media-out"]) {
      // The bubble: the picture's clip's parent
      const bubble = await page.getByTestId(`${id}-picture`).evaluate((node) => node.parentElement!.parentElement!.getBoundingClientRect().toJSON() as DOMRect)
      const [quote, picture] = await Promise.all([box(page, `${id}-reply`), box(page, `${id}-picture`)])
      const rim = ios ? 1 : 0
      expect(picture.width).toBeCloseTo(200, 1)
      expect(bubble.width).toBeCloseTo(200 + 2 * rim, 1)
      expect(picture.top - quote.bottom).toBeCloseTo(ios ? 6 : 4, 1)
      expect(bubble.bottom - picture.bottom).toBeCloseTo(rim, 1)
      expect(quote.left - bubble.left).toBeCloseTo(bubble.right - quote.right, 1)
      expect(quote.top).toBeGreaterThan(bubble.top + 2)
      // The bubble's fill over the quote: not the picture's green
      expect(await at(bubble.left + bubble.width / 2, bubble.top + 1.5)).not.toEqual([0, 160, 80])
    }
    // The bubble over a picture alone keeps its tail on iOS: the last of a run reaches past its side
    const [single, first] = await Promise.all([page.getByTestId("reply-media").evaluate((n) => n.querySelectorAll("svg").length), page.getByTestId("reply-media-out").evaluate((n) => n.querySelectorAll("svg").length)])
    if (ios) expect(single).toBeGreaterThan(first)
    // A timed picture's marks: its seconds 6 from the corner in the time's capsule (18 tall, white on black at 30%),
    // one at the opposite corner, and the control in the middle on the same fill with a white icon
    // A kit icon in the mark is white, as its words are
    const iconFill = await page.getByTestId("media-badge-icon").locator("path").first().evaluate((path) => getComputedStyle(path).fill)
    expect(iconFill).toBe("rgb(255, 255, 255)")
    const [frame, badge, end, button] = await Promise.all([box(page, "media-marks-picture"), box(page, "media-badge"), box(page, "media-badge-end"), box(page, "media-button")])
    expect(badge.height).toBeCloseTo(18, 1)
    expect(badge.top - frame.top).toBeCloseTo(6, 1)
    expect(Math.min(badge.left - frame.left, frame.right - badge.right)).toBeCloseTo(6, 1)
    expect(frame.bottom - end.bottom).toBeCloseTo(6, 1)
    expect(Math.min(end.left - frame.left, frame.right - end.right)).toBeCloseTo(6, 1)
    await expect(page.getByTestId("media-badge")).toHaveText("0:10")
    expect(await page.getByTestId("media-badge").getByText("0:10").evaluate((node) => getComputedStyle(node).color)).toBe("rgb(255, 255, 255)")
    // 30% black over the green: 0, 112, 56
    const fill = await at(badge.left + 2, badge.top + badge.height / 2)
    expect(fill[1]).toBeGreaterThan(105)
    expect(fill[1]).toBeLessThan(118)
    expect(button.left + button.width / 2).toBeCloseTo(frame.left + frame.width / 2, 0)
    expect(button.top + button.height / 2).toBeCloseTo(frame.top + frame.height / 2, 0)
    const ring = await at(button.left + 4, button.top + button.height / 2)
    expect(ring[1]).toBeGreaterThan(105)
    expect(ring[1]).toBeLessThan(118)
    expect(await at(button.left + button.width / 2, button.top + button.height * 0.62)).toEqual([255, 255, 255])
  })

  test(`a spoiler covers hidden media with light dust over the whole of it, and clear glass over a message's picture draws no box (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("clear-in-media").scrollIntoViewIfNeeded()
    await page.getByTestId("spoiler-cover-box").scrollIntoViewIfNeeded()
    const scale = await page.evaluate(() => window.devicePixelRatio)
    const [frame, cover] = await Promise.all([box(page, "spoiler-cover-box"), box(page, "spoiler-cover")])
    // The spoiler fills the box it is given
    expect(cover.width).toBeCloseTo(frame.width, 1)
    expect(cover.height).toBeCloseTo(frame.height, 1)
    await expect(page.getByTestId("spoiler-cover")).toHaveAccessibleName("Hidden media")
    // Light dots over the dark picture in every third of it, top to bottom
    const points: [number, number][] = []
    for (let y = frame.top + 1; y < frame.bottom - 1; y += 1) for (let x = frame.left + 1; x < frame.right - 1; x += 2) points.push([Math.round(x * scale), Math.round(y * scale)])
    const colors = await pixels(page, points)
    const thirds = [0, 0, 0]
    colors.forEach((color, index) => {
      if (Math.min(...color) > 150) thirds[Math.min(2, Math.floor(((points[index][1] / scale - frame.top) / frame.height) * 3))]++
    })
    for (const count of thirds) expect(count).toBeGreaterThan(20)
    // Clear glass over the picture: the corners of its box, outside its round shape, are the picture's green
    await page.getByTestId("clear-in-media").scrollIntoViewIfNeeded()
    const button = await box(page, "clear-in-media-button")
    const corners = await pixels(page, [
      [Math.round((button.left + 2) * scale), Math.round((button.top + 2) * scale)],
      [Math.round((button.right - 2) * scale), Math.round((button.bottom - 2) * scale)],
    ])
    for (const color of corners) {
      expect(Math.abs(color[0] - 0)).toBeLessThan(24)
      expect(Math.abs(color[1] - 160)).toBeLessThan(24)
      expect(Math.abs(color[2] - 80)).toBeLessThan(24)
    }
  })

  test(`hidden media's dust drifts under its marks, which blur what is under their fill (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("hidden-marks-flat").scrollIntoViewIfNeeded()
    await page.getByTestId("hidden-marks").scrollIntoViewIfNeeded()
    // The marks: the seconds' capsule, the control and the time's capsule (the box its words stand in)
    const marks = async (id: string) => {
      const [badge, button] = await Promise.all([box(page, `${id}-badge`), box(page, `${id}-button`)])
      const time = await page.getByTestId(id).getByText(/^09:4/).evaluate((node) => node.parentElement!.getBoundingClientRect().toJSON() as DOMRect)
      return [badge, button, time]
    }
    // Every dot's middle, on the page (a scaled picture's dots scaled with it)
    const dots = (id: string) =>
      page.getByTestId(`${id}-spoiler`).evaluate((cover) =>
        [...cover.querySelectorAll("svg")].flatMap((svg) => {
          const frame = svg.getBoundingClientRect()
          const scale = frame.width / svg.width.baseVal.value
          const d = svg.querySelector("path")?.getAttribute("d") ?? ""
          return [...d.matchAll(/M([\d.]+) ([\d.]+)a([\d.]+)/g)].map((m) => ({
            x: frame.left + (Number(m[1]) + Number(m[3])) * scale,
            y: frame.top + Number(m[2]) * scale,
            r: Number(m[3]) * scale,
          }))
        }),
      )
    await page.getByTestId("hidden-marks-scaled").scrollIntoViewIfNeeded()
    await page.getByTestId("hidden-marks").scrollIntoViewIfNeeded()
    // Scaled as a context menu's preview, and its seconds moved to the other corner (a new place, the same size)
    const ids = ["hidden-marks", "hidden-marks-flat", "hidden-marks-scaled", "hidden-marks-scaled", "hidden-marks-scaled"]
    for (const [step, id] of ids.entries()) {
      if (step > 2) await page.getByTestId("hidden-marks-corner").click()
      await expect.poll(async () => (await dots(id)).length).toBeGreaterThan(500)
      const [all, rects] = await Promise.all([dots(id), marks(id)])
      // No dot under a mark's capsule (a circle where it is square), even its edge
      const under = (dot: { x: number; y: number; r: number }, rect: DOMRect) => {
        const round = Math.min(rect.width, rect.height) / 2
        const x = Math.max(rect.left + round, Math.min(dot.x, rect.right - round))
        const y = Math.max(rect.top + round, Math.min(dot.y, rect.bottom - round))
        return Math.hypot(dot.x - x, dot.y - y) < round + dot.r
      }
      await expect.poll(async () => (await dots(id)).filter((dot) => rects.some((rect) => under(dot, rect))).length).toBe(0)
      // ...but all round them
      const near = all.filter((dot) => dot.y > rects[1].top - 20 && dot.y < rects[1].bottom + 20 && dot.x > rects[1].left - 20 && dot.x < rects[1].right + 20)
      expect(near.length).toBeGreaterThan(5)
    }
    // Each mark's fill stands over a blur of 10px; with --message-media-blur at 0 over nothing
    const blurs = (id: string) =>
      page.getByTestId(id).evaluate((root) => [...root.querySelectorAll("*")].map((node) => getComputedStyle(node).backdropFilter).filter((filter) => filter && filter !== "none"))
    expect(await blurs("hidden-marks")).toEqual(["blur(10px)", "blur(10px)", "blur(10px)"])
    expect(await blurs("hidden-marks-flat")).toEqual([])
    // The white stripes under the seconds' capsule: even under the blur, a stripe and its gap apart where it is flat
    const scale = await page.evaluate(() => window.devicePixelRatio)
    const spread = async (id: string) => {
      const badge = await box(page, `${id}-badge`)
      const row = await pixels(page, Array.from({ length: 4 }, (_, step) => [Math.round((badge.left + 2 + step) * scale), Math.round((badge.top + badge.height / 2) * scale)] as [number, number]))
      const greens = row.map((color) => color[1])
      return Math.max(...greens) - Math.min(...greens)
    }
    expect(await spread("hidden-marks")).toBeLessThan(48)
    expect(await spread("hidden-marks-flat")).toBeGreaterThan(100)
    // A mark of the app's shape keeps it: its fill and blur in corners of 4, the dust out from under all of it
    await page.getByTestId("hidden-marks-square").scrollIntoViewIfNeeded()
    const square = await box(page, "hidden-marks-square-badge")
    const layers = await page.getByTestId("hidden-marks-square-badge").evaluate((node) =>
      [...node.children].map((child) => getComputedStyle(child)).filter((style) => style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.backdropFilter !== "none").map((style) => style.borderTopLeftRadius),
    )
    expect(layers).toEqual(["4px", "4px"])
    // A button with one corner of its own: its blur keeps that corner and the button's round at the others
    const button = await box(page, "hidden-marks-square-button")
    const blurCorners = await page.getByTestId("hidden-marks-square-button").evaluate((node) => {
      const blur = [...node.parentElement!.children].map((child) => getComputedStyle(child)).find((style) => style.backdropFilter !== "none")!
      return [blur.borderTopLeftRadius, blur.borderBottomRightRadius]
    })
    expect(blurCorners[0]).toBe("12px")
    expect(parseFloat(blurCorners[1])).toBeCloseTo(button.height / 2, 0)
    await expect
      .poll(async () => (await dots("hidden-marks-square")).filter((dot) => dot.x > square.left - dot.r && dot.x < square.right + dot.r && dot.y > square.top - dot.r && dot.y < square.bottom + dot.r).length)
      .toBe(0)
    // The fill over the blur, not taken into it: 30% black over white is 178 at the capsule's middle and by its end
    await page.getByTestId("white-marks").scrollIntoViewIfNeeded()
    const white = await box(page, "white-marks-badge")
    const ends = await pixels(page, [
      [Math.round((white.left + 3) * scale), Math.round((white.top + white.height / 2) * scale)],
      [Math.round((white.left + white.width / 2) * scale), Math.round((white.top + 2) * scale)],
    ])
    for (const color of ends) for (const channel of color) expect(Math.abs(channel - 178)).toBeLessThan(5)
  })

  test(`a date's field alone stands its words in from its start, as an outlined Input's (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const field = page.getByTestId("field-alone-date")
    await field.scrollIntoViewIfNeeded()
    const [frame, words] = await Promise.all([
      field.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect),
      field.getByText("Jan", { exact: false }).first().evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect),
    ])
    // Android: the outlined field's gutter, 16 (Input's, Telegram's page field); iOS: its capsule centers the words
    if (platform === "android") expect(words.left - frame.left).toBeCloseTo(16, 0)
    else expect(words.left - frame.left).toBeGreaterThan(4)
  })

  test(`clear glass under a clip with round corners keeps its shape and fill on the web (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("glass-clip-square").scrollIntoViewIfNeeded()
    await page.getByTestId("glass-clip-moved").scrollIntoViewIfNeeded()
    const scale = await page.evaluate(() => window.devicePixelRatio)
    // Past the round button's corner the clip's white shows, under a clip moved by a transform, a still one and a square
    // one alike (Chromium drew a masked backdrop filter under a round clip as a gray square)
    for (const kind of ["moved", "still", "square"]) {
      const icon = await box(page, `glass-clip-${kind}-icon`)
      const [corner] = await pixels(page, [[Math.round((icon.left + 2) * scale), Math.round((icon.top + 2) * scale)]])
      for (const channel of corner) expect(channel).toBeGreaterThan(240)
    }
    // A bar's prominent action keeps its blur at the bar's backdrop opacity there (0.6 in light), as out of such a clip
    if (platform !== "ios") return
    // And clear glass bends what is under its rim there, its lens in its blur as out of such a clip
    const lensed = async (kind: string) =>
      page.getByTestId(`glass-clip-${kind}-icon`).evaluate((node) =>
        [node, ...node.querySelectorAll("*")].some((element) => getComputedStyle(element).backdropFilter.includes("url(")),
      )
    for (const kind of ["moved", "still", "square"]) await expect.poll(() => lensed(kind)).toBe(true)
    const blurs = async (kind: string) =>
      page.getByTestId(`glass-clip-${kind}-prominent`).evaluate((node) =>
        [node, ...node.querySelectorAll("*")]
          .map((element) => getComputedStyle(element))
          .filter((style) => style.backdropFilter.startsWith("blur(12px)"))
          .map((style) => style.opacity),
      )
    for (const kind of ["moved", "still", "square"]) expect(await blurs(kind)).toEqual(["0.6"])
  })

  test(`bottom actions keep the kit's side, or the app's line through --bottom-actions-side, and Android's the page's gutter (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const read = async (id: string) => Number(await page.getByTestId(id).textContent())
    // iOS: 36 at every width unless the app says otherwise; its words' line is 36 under 414pt and 40 from it. Android: 16
    expect(await read("actions-side-wide")).toBe(platform === "ios" ? 36 : 16)
    expect(await read("actions-side-wide-line")).toBe(platform === "ios" ? 40 : 16)
    expect(await read("actions-side-line")).toBe(platform === "ios" ? 36 : 16)
    // Android's side is the page's gutter an app sets, unless it sets the side itself; iOS keeps its own
    expect(await read("actions-side-gutter")).toBe(platform === "ios" ? 36 : 24)
    expect(await read("actions-side-own")).toBe(platform === "ios" ? 36 : 20)
  })

  test(`Tabler's filled icons draw filled on a phone (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("tabler-filled").scrollIntoViewIfNeeded()
    const frame = await box(page, "tabler-filled")
    const scale = await page.evaluate(() => window.devicePixelRatio)
    // The flame's body, 12 of 24 across and 16 down, in its color
    const [body] = await pixels(page, [[Math.round((frame.left + frame.width / 2) * scale), Math.round((frame.top + (frame.height * 16) / 24) * scale)]])
    expect(body).toEqual([255, 0, 0])
  })

  test(`a bar's title takes an action after its words, and a bar's metrics are the bar's own (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-title-action").scrollIntoViewIfNeeded()
    await page.getByTestId("open-title-action").click()
    await page.getByTestId("title-action-pressed").scrollIntoViewIfNeeded()
    const rect = (locator: Locator) => locator.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    // The metrics as the bars draw them: Android's opaque bar 4 + 48 + 4, 4 from the sides
    const read = async (id: string) => (await page.getByTestId(id).textContent())!.split(" ").map(Number)
    const [hard, soft] = await Promise.all([read("toolbar-metrics-hard"), read("toolbar-metrics-soft")])
    if (platform === "android") expect(hard).toEqual([56, 48, 4, 4, 4])
    // Android's glass bar, Telegram's redesigned one: its 46 circles 5 from the row's top and foot, 6 from the sides
    if (platform === "android") expect(soft).toEqual([56, 46, 5, 5, 6])
    expect(hard[0]).toBe(hard[1] + hard[2] + hard[3])
    expect((await box(page, "title-action-short")).height).toBeCloseTo(hard[0], 1)
    expect((await box(page, "metrics-soft-bar")).height).toBeCloseTo(soft[0], 1)
    // The action right after the words: 6 on Android, 10 on iOS
    const gap = platform === "ios" ? 10 : 6
    const short = page.getByTestId("title-action-short")
    const [words, action] = await Promise.all([rect(short.getByRole("heading", { name: "Matches" })), box(page, "title-action-short-action")])
    expect(action.left - words.right).toBeCloseTo(gap, 0)
    expect(action.top + action.height / 2).toBeCloseTo(words.top + words.height / 2, 0)
    // Android's opaque bar: the words 20 after the back button's target, as the title alone stands
    if (platform === "android") expect(words.left - (await box(page, "title-action-short")).left).toBeCloseTo(4 + 48 + 20, 0)
    // A long title is cut short before its action, which keeps its place before the trailing items
    const long = page.getByTestId("title-action-long")
    const heading = long.getByRole("heading")
    const [longWords, longAction, search] = await Promise.all([rect(heading), box(page, "title-action-long-action"), box(page, "title-action-long-search")])
    expect(await heading.evaluate((node) => node.scrollWidth > node.clientWidth + 1)).toBe(true)
    expect(longAction.left - longWords.right).toBeCloseTo(gap, 0)
    expect(longAction.right).toBeLessThanOrEqual(search.left + 0.5)
    // The action is a control of its own, read after the header, and pressed
    await expect(long.getByRole("button", { name: "Filter title-action-long" })).toBeVisible()
    await page.getByTestId("title-action-long-action").click()
    await expect(page.getByTestId("title-action-pressed")).toHaveText("title-action-long")
    // titleShown={false}: the title and its action unseen, unread and untouched, their room kept
    const hidden = page.getByTestId("title-action-hidden")
    await expect(hidden.getByRole("heading")).toHaveCount(0)
    await expect(hidden.getByRole("button", { name: "Filter title-action-hidden" })).toHaveCount(0)
    await page.getByTestId("title-action-hidden-action").click({ force: true })
    await expect(page.getByTestId("title-action-pressed")).toHaveText("title-action-long")

    // With a subtitle the action stands after the two lines, centered on them, clear of the subtitle; the bar keeps
    // its height, and a long subtitle is cut short before the action
    for (const id of ["title-action-sub", "title-action-sub-long"]) {
      const bar = page.getByTestId(id)
      const subtitle = bar.getByText(id === "title-action-sub" ? "This week" : /^Everyone who liked you/)
      const [title, second, action, frame, search] = await Promise.all([
        rect(bar.getByRole("heading", { name: "Likes" })),
        rect(subtitle),
        box(page, `${id}-action`),
        box(page, id),
        box(page, `${id}-search`),
      ])
      expect(action.left - Math.max(title.right, second.right)).toBeCloseTo(gap, 0)
      expect(action.top + action.height / 2).toBeCloseTo((title.top + second.bottom) / 2, 0)
      expect(second.right).toBeLessThanOrEqual(action.left + 0.5)
      expect(action.right).toBeLessThanOrEqual(search.left + 0.5)
      expect(frame.height).toBeCloseTo((await box(page, "title-action-short")).height, 0)
      if (id === "title-action-sub-long") expect(await subtitle.evaluate((node) => node.scrollWidth > node.clientWidth + 1)).toBe(true)
    }
    if (platform !== "ios") return
    // iOS's large title riding the scroll: the large copy's action takes the press, the inline copy's none until it shows
    const large = page.getByTestId("title-action-large")
    const copies = large.getByTestId("title-action-large-action")
    await expect(copies).toHaveCount(2)
    const hiddenCopy = async () => {
      const places = await copies.evaluateAll((nodes) => nodes.map((node) => ({ hidden: node.closest("[aria-hidden='true']") != null, ...node.getBoundingClientRect().toJSON() })))
      return places.find((place) => place.hidden)!
    }
    await expect(large.getByRole("button", { name: "Filter large" })).toHaveCount(1)
    await large.getByRole("button", { name: "Filter large" }).click()
    await expect(page.getByTestId("title-action-pressed")).toHaveText("large-0")
    const inline = await hiddenCopy()
    await page.getByTestId("title-action-large-down").click()
    await page.waitForTimeout(500)
    await page.getByTestId("title-action-large-top").click()
    await page.waitForTimeout(500)
    await page.mouse.click(inline.x + inline.width / 2, inline.y + inline.height / 2)
    await expect(page.getByTestId("title-action-pressed")).toHaveText("large-0")
    // Scrolled under the bar: the inline copy is the one read and pressed
    await page.getByTestId("title-action-large-down").click()
    await expect(large.getByRole("button", { name: "Filter large" })).toHaveCount(1)
    await page.waitForTimeout(500)
    await large.getByRole("button", { name: "Filter large" }).click()
    await expect(page.getByTestId("title-action-pressed")).toHaveText("large-200")
  })

  test(`a screen's bottom actions' metrics are where BottomActions stands them (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("actions-metrics-box").scrollIntoViewIfNeeded()
    const [side, height, gap, paddingTop, bottom, top] = (await page.getByTestId("actions-metrics").textContent())!.split(" ").map(Number)
    // The platform's: iOS 36 from the sides, 52 tall; Android 16 and 48; 8 apart, 8 over the first
    expect([side, height, gap, paddingTop]).toEqual(platform === "ios" ? [36, 52, 8, 8] : [16, 48, 8, 8])
    const [frame, first, second] = await Promise.all(["actions-metrics-box", "actions-metrics-first", "actions-metrics-second"].map((id) => box(page, id)))
    expect(first.left - frame.left).toBeCloseTo(side, 1)
    expect(frame.right - first.right).toBeCloseTo(side, 1)
    expect(first.height).toBeCloseTo(height, 1)
    expect(second.top - first.bottom).toBeCloseTo(gap, 1)
    expect(first.top - frame.top).toBeCloseTo(paddingTop, 1)
    expect(frame.bottom - second.bottom).toBeCloseTo(bottom, 1)
    expect(frame.height).toBeCloseTo(top, 1)
  })

  test(`a screen's bottom actions: iOS's capsule, Android's Button shape (8 corners, a pill where asked) (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("actions-pill").scrollIntoViewIfNeeded()
    const radius = (id: string) => page.getByTestId(id).evaluate((node) => parseFloat(getComputedStyle(node).borderTopLeftRadius))
    // Telegram's main button at a screen's foot is its square 8; iOS 26's is a capsule (52 tall)
    expect(await radius("actions-metrics-first")).toBeCloseTo(platform === "ios" ? 26 : 8, 1)
    expect(await radius("actions-pill-button")).toBeCloseTo(platform === "ios" ? 26 : 24, 1)
    // A round one of a smaller size stands the actions' height, a pill of it
    expect(await radius("actions-pill-small")).toBeCloseTo(platform === "ios" ? 26 : 24, 1)
  })

  test(`floating actions' soft edge starts and eases in where their metrics say (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("actions-edge-frame").scrollIntoViewIfNeeded()
    const [top, fade, twoTop] = (await page.getByTestId("actions-edge-metrics").textContent())!.split(" ").map(Number)
    // iOS: the bar's veil, 118 from the screen's edge whatever the count, whole 4 over it; Android: 13 over the first
    // action (8 over it in a box 8 + 48 + 16 tall), easing in over 60
    expect([top, fade, twoTop]).toEqual(platform === "ios" ? [118, 114, 118] : [77, 60, 133])
    // The edge drawn starts there, from the screen's bottom (here the frame's, which the floating actions stand on)
    const frame = await box(page, "actions-edge-frame")
    const edgeTop = await page.getByTestId("actions-edge").evaluate((node) => node.firstElementChild!.getBoundingClientRect().top)
    expect(frame.bottom - edgeTop).toBeCloseTo(top, 1)
  })

  test(`an intro header takes an app's own title, steps over it and a hint under it, each gap the kit's or a brand's (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("intro-brand").scrollIntoViewIfNeeded()
    const ios = platform === "ios"
    const rows = (id: string) =>
      page.getByTestId(id).evaluate((node) =>
        [...node.children].map((child) => {
          const rect = child.getBoundingClientRect()
          return { top: rect.top, bottom: rect.bottom }
        }),
      )
    // The kit's own: the symbol's box 24 over the title on iOS, Title 2 right under Title 2; Android 16 and 16
    const plain = await rows("intro-plain")
    expect(plain[1].top - plain[0].bottom).toBeCloseTo(ios ? 24 : 16, 1)
    expect(plain[2].top - plain[1].bottom).toBeCloseTo(ios ? 0 : 16, 1)
    // An app's title at 32/32: the steps 16 over it, the body description by the pair's gap (its words as far under
    // the title's as its own lines are apart: iOS 17/22 13/3, Android 16/24 6), the hint as far under the description
    const own = await rows("intro-own")
    expect(own[1].top - own[0].bottom).toBeCloseTo(16, 1)
    expect(own[1].bottom - own[1].top).toBeCloseTo(32, 1)
    const pair = ios ? 13 / 3 : 6
    expect(own[2].top - own[1].bottom).toBeCloseTo(pair, 1)
    expect(own[2].bottom - own[2].top).toBeCloseTo(ios ? 22 : 24, 1)
    expect(own[3].top - own[2].bottom).toBeCloseTo(pair, 1)
    // Media in the middle on either platform: a kit icon 80 in the middle, 24 over the title, in the color it sets
    const center = await page.getByTestId("intro-center").evaluate((node) => {
      const frame = node.getBoundingClientRect()
      const media = node.children[0].getBoundingClientRect()
      const svg = node.querySelector("svg")!
      const drawn = [...svg.querySelectorAll("*")].map((one) => `${getComputedStyle(one).stroke} ${getComputedStyle(one).fill}`).join(" ") + getComputedStyle(svg).color
      return { middle: media.left + media.width / 2 - (frame.left + frame.width / 2), size: svg.getBoundingClientRect().width, gap: node.children[1].getBoundingClientRect().top - media.bottom, drawn }
    })
    expect(center.middle).toBeCloseTo(0, 0)
    expect(center.size).toBeCloseTo(80, 0)
    expect(center.gap).toBeCloseTo(24, 1)
    expect(center.drawn).toContain("rgb(255, 45, 85)")
    // A brand's gaps: the steps 12 over the symbol, the symbol 40 over the title
    const brand = await rows("intro-brand")
    expect(brand[1].top - brand[0].bottom).toBeCloseTo(12, 1)
    expect(brand[2].top - brand[1].bottom).toBeCloseTo(40, 1)
  })

  test(`Android's opaque bar lifts on scroll when it says so, its title where it stood (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("lift-plain").scrollIntoViewIfNeeded()
    const scale = await page.evaluate(() => devicePixelRatio)
    // Inside each bar near its end (no item there), and 2 under it, where a shadow falls
    const look = async () => {
      const [lift, plain] = await Promise.all([box(page, "lift-bar"), box(page, "lift-plain")])
      const at = (frame: DOMRect, y: number): [number, number] => [Math.round((frame.right - 12) * scale), Math.round(y * scale)]
      const [liftFill, plainFill, liftUnder, ground] = await pixels(page, [at(lift, lift.top + lift.height / 2), at(plain, plain.top + plain.height / 2), at(lift, lift.bottom + 2), at(lift, lift.bottom + 14)])
      const title = await page.getByTestId("lift-bar").getByRole("heading", { name: "Matches" }).evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      return { liftFill, plainFill, liftUnder, ground, title, height: lift.height }
    }
    const rest = await look()
    await page.getByTestId("lift-toggle").click()
    await page.waitForTimeout(300)
    const lifted = await look()
    // Lifted, it is the opaque bar as it always stood: the cards' color, its shadow under it
    expect(lifted.liftFill).toEqual(lifted.plainFill)
    if (platform === "android") {
      // At rest: the screen's color, as the page under it, and no shadow
      expect(rest.liftFill).toEqual(rest.ground)
      expect(rest.liftFill).not.toEqual(rest.plainFill)
      expect(rest.liftUnder).toEqual(rest.ground)
      expect(lifted.liftUnder).not.toEqual(lifted.ground)
    } else {
      // iOS's opaque bar draws its own background on scroll anyway: the same either way
      expect(rest.liftFill).toEqual(rest.plainFill)
    }
    // The title and the bar stay where they stood
    expect(lifted.title.left).toBeCloseTo(rest.title.left, 1)
    expect(lifted.title.top).toBeCloseTo(rest.title.top, 1)
    expect(lifted.height).toBeCloseTo(rest.height, 1)

    if (platform !== "android") return
    // A bar told only the scroll's offset, as a number and as an animated value: at rest at 0, lifted past it
    const fill = async (id: string) => {
      const frame = await box(page, id)
      const [inside, under] = await pixels(page, [
        [Math.round((frame.right - 12) * scale), Math.round((frame.top + frame.height / 2) * scale)],
        [Math.round((frame.right - 12) * scale), Math.round((frame.bottom + 14) * scale)],
      ])
      return { inside, under }
    }
    await page.getByTestId("lift-move").scrollIntoViewIfNeeded()
    for (const id of ["lift-number", "lift-animated"]) {
      const still = await fill(id)
      expect(still.inside).toEqual(still.under)
    }
    await page.getByTestId("lift-scroll").click()
    await page.waitForTimeout(300)
    for (const id of ["lift-number", "lift-animated"]) expect((await fill(id)).inside).toEqual(lifted.plainFill)
    // A move from a bar at rest, held at its start, shows the bar it comes from: the screen's color, not the new bar's
    expect((await fill("lift-move")).inside).toEqual(rest.ground)
  })

  for (const kept of [false, true]) {
  test(`a sheet's hero media lies behind its symbol and words, the layout the symbol's (${platform}${kept ? ", kept" : ""})`, async ({ page }) => {
    const suffix = kept ? "-kept" : ""
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const sheet = page.getByTestId("hero-sheet")
    const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const place = async () => {
      await page.waitForTimeout(700)
      const [frame, title, symbol, body, done] = await Promise.all([
        rect(sheet.getByRole("dialog")),
        rect(sheet.getByRole("heading", { name: "What's New" })),
        rect(page.getByTestId("hero-symbol")),
        rect(page.getByTestId("hero-sheet-body")),
        rect(page.getByTestId("hero-sheet-done")),
      ])
      return { frame, title, symbol, body, done }
    }
    await page.getByTestId(`open-symbol${suffix}-hero-sheet`).click()
    await expect(page.getByTestId("hero-symbol")).toBeVisible()
    const alone = await place()
    await expect(page.getByTestId("hero-sheet-hero-media")).toHaveCount(0)
    await page.getByTestId("hero-sheet-done").click()
    await expect(sheet.getByRole("dialog")).toHaveCount(0)
    await page.getByTestId(`open-backdrop${suffix}-hero-sheet`).click()
    const media = page.getByTestId("hero-sheet-hero-media")
    await expect(media).toBeAttached()
    const behind = await place()
    // No room of its own: everything where the symbol's hero has it
    for (const part of ["frame", "title", "symbol", "body", "done"] as const) {
      expect(behind[part].top, part).toBeCloseTo(alone[part].top, 0)
      expect(behind[part].height, part).toBeCloseTo(alone[part].height, 0)
    }
    // From the sheet's top, edge to edge, to the hero's foot (24 under the description), over the words
    const band = await rect(media)
    expect(band.top).toBeCloseTo(behind.frame.top, 0)
    expect(band.left).toBeCloseTo(behind.frame.left, 0)
    expect(band.width).toBeCloseTo(behind.frame.width, 0)
    expect(band.bottom).toBeGreaterThan(behind.title.bottom)
    expect(band.bottom).toBeLessThanOrEqual(behind.body.top + 0.5)
    // Close over it takes the press
    if (!kept) {
      const close = await rect(sheet.getByRole("button", { name: "Close" }))
      const middle = { x: close.left + close.width / 2, y: close.top + close.height / 2 }
      expect(middle.y).toBeGreaterThan(band.top)
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[aria-label="Close"]') != null, middle)).toBe(true)
    }
    // The picture's red at its top, the sheet's color at its foot, the symbol in white
    const scale = await page.evaluate(() => devicePixelRatio)
    const x = Math.round((behind.frame.left + behind.frame.width / 2) * scale)
    const [top, foot, ground] = await pixels(page, [
      [x, Math.round((band.top + band.height * 0.15) * scale)],
      [x, Math.ceil(band.bottom * scale) - 1],
      [x, Math.round((behind.body.top + behind.body.height / 2) * scale)],
    ])
    expect(top[0]).toBeGreaterThan(200)
    expect(top[1]).toBeLessThan(110)
    for (const [index, level] of foot.entries()) expect(Math.abs(level - ground[index])).toBeLessThanOrEqual(3)
    const ink = await page.getByTestId("hero-symbol").evaluate((node) => {
      const path = node.querySelector("path") ?? node
      const style = getComputedStyle(path)
      return [style.fill, style.stroke]
    })
    expect(ink.some((paint) => paint === "rgb(255, 255, 255)")).toBe(true)
  })
  }

  test(`a sheet's hero media starts at its top edge with no Close over it (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-fixed-hero-sheet").click()
    const sheet = page.getByTestId("hero-sheet")
    const media = page.getByTestId("hero-sheet-hero-media")
    await expect(media).toBeVisible()
    await page.waitForTimeout(700)
    const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const [frame, band] = await Promise.all([rect(sheet.getByRole("dialog")), rect(media)])
    expect(band.top).toBeCloseTo(frame.top, 0)
    expect(band.width).toBeCloseTo(frame.width, 0)
    await expect(sheet.getByRole("button", { name: "Close" })).toHaveCount(0)
    await page.getByTestId("hero-sheet-done").click()
    await expect(media).toHaveCount(0)
  })

  for (const rtl of [false, true]) {
    /**
     * A page sheet led by its media (`mediaEdge="edge"`, `align="leading"`): the picture whole to its last row, a
     * distinct edge, the title the sheet's gap under it; the title and the description at the content's start, as its
     * body text, in either layout direction.
     */
    test(`a sheet's hero media can end on an edge, its words at the start (${platform}${rtl ? ", right to left" : ""})`, async ({ page }) => {
      if (rtl) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => (document.documentElement.dir = "rtl")))
      await openGallery(page, { platform, scheme: "light", screen: "probes" })
      await page.getByTestId("open-page-hero-sheet").click()
      const sheet = page.getByTestId("hero-sheet")
      const media = page.getByTestId("hero-sheet-hero-media")
      await expect(media).toBeVisible()
      await page.waitForTimeout(700)
      const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      // The words' own extent: the text's ranges, not their boxes across the content
      const words = (element: Locator) =>
        element.evaluate((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getBoundingClientRect().toJSON() as DOMRect
        })
      const heading = sheet.getByRole("heading", { name: "What's New" })
      const description = sheet.getByText("Replies now quote the message they answer.")
      const [frame, band, title, line, body] = await Promise.all([
        rect(sheet.getByRole("dialog")),
        rect(media),
        words(heading),
        words(description),
        words(page.getByTestId("hero-sheet-body")),
      ])
      expect(band.top).toBeCloseTo(frame.top, 0)
      expect(band.width).toBeCloseTo(frame.width, 0)
      expect((await rect(heading)).top - band.bottom).toBeCloseTo(platform === "ios" ? 20 : 16, 0)
      // At the start, as the body's text: boxes across the content, their text aligned as the body's, by its own
      // direction (the web's dir="auto": these English lines on the left in a right-to-left layout too, a Hebrew one
      // on the right; a phone's natural alignment follows the layout)
      const bodyText = page.getByTestId("hero-sheet-body")
      const [titleBox, bodyBox] = await Promise.all([rect(heading), rect(bodyText)])
      expect(titleBox.left).toBeCloseTo(bodyBox.left, 0)
      expect(titleBox.right).toBeCloseTo(bodyBox.right, 0)
      const textAlign = (element: Locator) => element.evaluate((node) => getComputedStyle(node).textAlign)
      for (const element of [heading, description]) expect(await textAlign(element)).toBe(await textAlign(bodyText))
      expect(title.left).toBeCloseTo(body.left, 0)
      expect(line.left).toBeCloseTo(body.left, 0)
      expect(Math.abs(title.left + title.width / 2 - (frame.left + frame.width / 2))).toBeGreaterThan(40)
      // The media's foot is the picture's: its last whole row of device pixels still the red, no fade
      const scale = await page.evaluate(() => devicePixelRatio)
      const [foot] = await pixels(page, [[Math.round((band.left + band.width / 2) * scale), Math.floor(band.bottom * scale) - 1]])
      expect(foot[0]).toBeGreaterThan(200)
      expect(foot[1]).toBeLessThan(110)
    })
  }

  /**
   * `textInset="actions"`: the hero's words on the Footer actions' line (iOS 36 from the sides, concentric with the
   * screen's corners; Android the footer's inset), the media still edge to edge; `mediaIcon`, a mark of the set in
   * the middle of the media at the theme's size, in white.
   */
  test(`a sheet's hero words can stand on its actions' line, a mark over its media (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await expect(page.getByTestId("hero-tokens")).toHaveText(platform === "ios" ? "56 72 56" : "24 64 56")
    await page.getByTestId("open-actions-hero-sheet").click()
    const sheet = page.getByTestId("hero-sheet")
    const media = page.getByTestId("hero-sheet-hero-media")
    await expect(media).toBeVisible()
    await page.waitForTimeout(700)
    const rect = (element: Locator) => element.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const [frame, band, title, done, mark] = await Promise.all([
      rect(sheet.getByRole("dialog")),
      rect(media),
      rect(sheet.getByRole("heading", { name: "What's New" })),
      rect(page.getByTestId("hero-sheet-done")),
      rect(page.getByTestId("hero-mark")),
    ])
    expect(band.left).toBeCloseTo(frame.left, 0)
    expect(band.width).toBeCloseTo(frame.width, 0)
    expect(title.left).toBeCloseTo(done.left, 0)
    expect(title.right).toBeCloseTo(done.right, 0)
    if (platform === "ios") expect(title.left - frame.left).toBeCloseTo(36, 0)
    // The mark: the theme's size, in the media's middle, white
    expect(mark.width).toBeCloseTo(platform === "ios" ? 72 : 64, 0)
    expect(mark.left + mark.width / 2).toBeCloseTo(band.left + band.width / 2, 0)
    expect(mark.top + mark.height / 2).toBeCloseTo(band.top + band.height / 2, 0)
    const paint = await page.getByTestId("hero-mark").evaluate((node) => {
      const shape = node.querySelector("path")!
      const style = getComputedStyle(shape)
      return style.fill !== "none" ? style.fill : style.stroke
    })
    expect(paint).toBe("rgb(255, 255, 255)")
  })

  // `textInset="rows"`: the hero's words on the line of the rows under it (the card's side and the list's row inset:
  // 40 from the sheet's sides on iOS, 32 on Android), a teammate's
  test(`a sheet's hero words can stand on its rows' line (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-rows-hero-sheet").click()
    const sheet = page.getByTestId("hero-sheet")
    await expect(page.getByTestId("hero-sheet-row")).toBeVisible()
    await page.waitForTimeout(700)
    const [frame, title, words] = await Promise.all([
      sheet.getByRole("dialog").evaluate((node) => node.getBoundingClientRect().left),
      sheet.getByRole("heading", { name: "What's New" }).evaluate((node) => node.getBoundingClientRect().left),
      page.getByTestId("hero-sheet-row").evaluate((row) => [...row.querySelectorAll<HTMLElement>("*")].find((node) => node.childElementCount === 0 && node.textContent === "Replies")!.getBoundingClientRect().left),
    ])
    expect(title).toBeCloseTo(words, 0)
    expect(title - frame).toBeCloseTo(platform === "ios" ? 40 : 32, 0)
    // `iconSize="large"`: the symbol at iOS's 56 on both platforms (a teammate's), on the words' line
    const symbol = await page.getByTestId("hero-symbol").evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    expect(symbol.width).toBeCloseTo(56, 0)
    expect(symbol.left).toBeCloseTo(title, 0)
  })

  test(`a word in a sheet's bar leaves the title in the bar's middle (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-select-sheet").click()
    const sheet = page.getByTestId("select-sheet")
    await expect(sheet.getByTestId("select-all")).toBeVisible()
    await expect.poll(async () => {
      const [frame, title] = await Promise.all([
        sheet.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
        sheet.getByRole("heading", { name: "Albums", exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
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

// A code field focused on opening puts the caret where the code goes on, as Telegram's code field and iOS's: in its
// first empty cell, or in its last when every cell is filled
for (const platform of ["ios", "android"] as const) {
  test(`a code field with autoFocus takes the focus in its first empty cell, or its last when full (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    for (const [button, at] of [["otp-autofocus-partial", 3], ["otp-autofocus-full", 5]] as const) {
      await page.getByTestId(button).scrollIntoViewIfNeeded()
      await page.getByTestId(button).click()
      const cells = page.getByTestId("otp-autofocus").locator("input")
      await expect(cells).toHaveCount(6)
      await expect.poll(() => cells.evaluateAll((inputs) => inputs.indexOf(document.activeElement as Element))).toBe(at)
    }
  })
}

/** The popover tip's outline in a browser (its glass's mask): its arrow's point and its corners' radii, on the page. */
async function tipShape(page: Page) {
  const glass = page.getByTestId("tip-popover-glass")
  await expect(glass).toBeVisible()
  return glass.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    const mask = decodeURIComponent(style.maskImage || style.getPropertyValue("-webkit-mask-image"))
    const path = / d="([^"]+)"/.exec(mask)?.[1] ?? ""
    const tokens = path.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
    const counts: Record<string, number> = { M: 2, L: 2, C: 6, A: 7, Z: 0 }
    const points: [number, number][] = []
    const arcs: number[] = []
    let command = ""
    for (let index = 0; index < tokens.length; ) {
      if (/[A-Za-z]/.test(tokens[index])) command = tokens[index++]
      const args = tokens.slice(index, index + counts[command]).map(Number)
      index += counts[command]
      if (command === "Z") continue
      if (command === "A") arcs.push(args[0])
      points.push([args[args.length - 2], args[args.length - 1]])
    }
    // The arrow points down from the tip over its control: its point the lowest
    const point = points.reduce((low, next) => (next[1] > low[1] ? next : low))
    return { point: { x: rect.left + point[0], y: rect.top + point[1] }, arcs, left: rect.left, right: rect.right, bottom: rect.bottom }
  })
}

/** Colors at points of the page (a screenshot read back through a canvas). */
async function colorsAt(page: Page, points: { x: number; y: number }[]) {
  const png = (await page.screenshot()).toString("base64")
  return page.evaluate(
    async ({ png, points, scale }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext("2d")!
      context.drawImage(image, 0, 0)
      return points.map(({ x, y }) => Array.from(context.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data.slice(0, 3)))
    },
    { png, points, scale: await page.evaluate(() => window.devicePixelRatio) },
  )
}

/**
 * TipKit's popover tip at a control by the screen's side (iOS 27.2, measured on the simulator): the arrow's point
 * at the control's middle down to 19 from the tip's side, the corner beside it giving way (full at 57 in).
 */
const cornerBeside = (at: number) => 26 * Math.pow(Math.min(1, Math.max(0, (at - 18.8) / 37.96)), 1.4)

test("a tip at a button by the screen's side points at its middle, the corner beside giving way (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("open-tip-send").click()
  const send = await box(page, "send")
  const shape = await tipShape(page)
  const middle = send.left + send.width / 2
  expect(shape.point.x).toBeCloseTo(middle, 0)
  const at = middle - shape.left
  expect(at).toBeLessThan(57)
  // The contour's arcs: top left, bottom left (beside the arrow), bottom right, top right
  expect(shape.arcs[1]).toBeCloseTo(cornerBeside(at), 0)
  expect(shape.arcs[0]).toBe(26)
  expect(shape.arcs[2]).toBe(26)
})

test("a tip that keeps its corners holds its arrow clear of them, the corner beside it whole (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("open-tip-send-round").click()
  const shape = await tipShape(page)
  // Its point at least the corner's 26 and half the 47 arrow in: off the button's middle, every corner whole
  expect(shape.point.x - shape.left).toBeCloseTo(26 + 47 / 2, 0)
  expect(shape.arcs).toEqual([26, 26, 26, 26])
})

/** An inline tip's outline (its shape's path): its arrow's point, pointing up, and its corners' radii. */
async function inlineTipShape(page: Page, testID: string) {
  const outline = page.getByTestId(testID).getByTestId("tip-shape").locator("path").first()
  await expect(outline).toBeAttached()
  return outline.evaluate((element) => {
    const tip = element.closest("[data-testid^='tip-corner']")!.getBoundingClientRect()
    const svg = element.ownerSVGElement!.getBoundingClientRect()
    const tokens = (element.getAttribute("d") ?? "").match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
    const counts: Record<string, number> = { M: 2, L: 2, C: 6, A: 7, Z: 0 }
    const points: [number, number][] = []
    const arcs: number[] = []
    let command = ""
    for (let index = 0; index < tokens.length; ) {
      if (/[A-Za-z]/.test(tokens[index])) command = tokens[index++]
      const args = tokens.slice(index, index + counts[command]).map(Number)
      index += counts[command]
      if (command === "Z") continue
      if (command === "A") arcs.push(args[0])
      points.push([args[args.length - 2], args[args.length - 1]])
    }
    const point = points.reduce((high, next) => (next[1] < high[1] ? next : high))
    return { at: svg.left + point[0] - tip.left, arcs }
  })
}

test("an inline tip's arrow by its start: TipKit's corner gives way, keepCorners holds it round and the arrow clear (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("tip-corner-keep").scrollIntoViewIfNeeded()
  const [yielding, keeping] = [await inlineTipShape(page, "tip-corner-yield"), await inlineTipShape(page, "tip-corner-keep")]
  // TipKit's: the point as near as 19 to the side, the corner square there
  expect(yielding.at).toBeCloseTo(47 * 0.4, 0)
  expect(Math.min(...yielding.arcs)).toBeLessThan(1)
  // Kept: the point 26 + 23.5 in, every corner whole
  expect(keeping.at).toBeCloseTo(26 + 47 / 2, 0)
  expect(Math.min(...keeping.arcs)).toBe(26)
  // A side arrow on a title-only tip, its edge too short for both corners whole: the arrow keeps its shape, its foot
  // across the edge's height, the corners only as round as it leaves room for
  const side = page.getByTestId("tip-corner-side")
  await side.scrollIntoViewIfNeeded()
  const arrow = await side.getByTestId("tip-shape").locator("path").first().evaluate((element) => {
    const card = element.closest("[data-testid='tip-corner-side']")!.getBoundingClientRect()
    const svg = element.ownerSVGElement!.getBoundingClientRect()
    const tokens = (element.getAttribute("d") ?? "").match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
    const counts: Record<string, number> = { M: 2, L: 2, C: 6, A: 7, Z: 0 }
    const out: number[] = []
    let command = ""
    for (let index = 0; index < tokens.length; ) {
      if (/[A-Za-z]/.test(tokens[index])) command = tokens[index++]
      const args = tokens.slice(index, index + counts[command]).map(Number)
      index += counts[command]
      if (command === "Z") continue
      const [x, y] = args.slice(-2)
      if (svg.left + x < card.left - 1) out.push(svg.top + y)
    }
    return { span: out.length ? Math.max(...out) - Math.min(...out) : 0, height: card.height }
  })
  // The arrow's points more than 1 out from its foot span 18.6 of its 47 (14.2 to 32.8); collapsed, none
  expect(arrow.height).toBeLessThan(26 * 2 + 47)
  expect(arrow.span).toBeGreaterThan(15)
})

for (const platform of ["ios", "android"] as const) {
  test(`a tip's action keeps its Button's own size, and its own width with block={false} (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("tip-compact-own").scrollIntoViewIfNeeded()
    const [tipKit, compact, own, tip, compactTip] = await Promise.all([
      box(page, "inline-on"),
      box(page, "compact-upgrade"),
      box(page, "compact-upgrade-own"),
      box(page, "tip-compact-own"),
      box(page, "tip-compact"),
    ])
    // The tip's own capsule (TipKit's 48, Material's 40) and the compact one: shorter, across its share
    expect(tipKit.height).toBeCloseTo(platform === "ios" ? 48 : 40, 0)
    expect(compact.height).toBeLessThanOrEqual(tipKit.height - 8)
    expect(compact.width).toBeGreaterThan(compactTip.width / 2)
    // Its own width: at the start, the height the same
    expect(own.height).toBeCloseTo(compact.height, 0)
    expect(own.width).toBeLessThan(tip.width / 2)
    // Beside the tip's own capsule it keeps its own height
    const [later, upgrade] = await Promise.all([box(page, "mixed-later"), box(page, "mixed-upgrade")])
    expect(upgrade.height).toBeCloseTo(compact.height, 0)
    expect(later.height).toBeCloseTo(tipKit.height, 0)
  })
}

test("a tip's shadow is cast from its glass's own mask, so its rim stays even at a fractional scale (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("open-tip-send").click()
  const glass = page.getByTestId("tip-popover-glass")
  await expect(glass).toBeVisible()
  const layers = await glass.evaluate((element) => {
    const mask = (node: Element) => getComputedStyle(node).maskImage || getComputedStyle(node).getPropertyValue("-webkit-mask-image")
    const shadow = element.nextElementSibling!
    const shape = shadow.firstElementChild!
    return { glass: mask(element), hole: decodeURIComponent(mask(shadow)), shape: mask(shape), clip: getComputedStyle(shape).clipPath }
  })
  // A clip-path cut against a mask drifted a part of a pixel at a zoom of 0.92 (a DPR of 1.85): a hard black line on
  // one side of the rim and none on the other. The shape is the glass's mask, the hole's mask stretches a viewBox too
  expect(layers.shape).toBe(layers.glass)
  expect(layers.clip).toBe("none")
  expect(layers.hole).toMatch(/viewBox="0 0 [\d.]+ [\d.]+" preserveAspectRatio="none"/)
})

for (const scheme of ["light", "dark"] as const) {
  test(`a solid tip is the opaque elevated surface over a color, the same shape and shadow (ios, ${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    await page.getByTestId("open-tip-solid").click()
    const glass = page.getByTestId("tip-popover-glass")
    await expect(glass).toBeVisible()
    const look = await glass.evaluate((element) => {
      const style = getComputedStyle(element)
      return { fill: style.backgroundColor, filter: style.backdropFilter || style.getPropertyValue("-webkit-backdrop-filter"), mask: style.maskImage || style.getPropertyValue("-webkit-mask-image"), shadow: getComputedStyle(element.nextElementSibling!).filter }
    })
    // --tip-popover-background: the elevated surface, white in light, the dark one at night
    expect(look.fill).toBe(scheme === "light" ? "rgb(255, 255, 255)" : "rgb(48, 48, 48)")
    expect(look.filter).toBe("none")
    expect(look.mask).toContain("svg")
    expect(look.shadow).toContain("drop-shadow")
    // Nothing of the color under it shows through: inside the tip by its top left corner, the fill itself
    await expect.poll(async () => {
      const tip = await box(page, "tip-popover-glass")
      const [inside, outside] = await colorsAt(page, [
        { x: tip.left + 10, y: tip.top + 10 },
        { x: tip.left + tip.width / 2, y: tip.top - 24 },
      ])
      // Over the stage's color, which shows round it (the shadow's tail a level at most)
      outside.forEach((channel, at) => expect(Math.abs(channel - [200, 150, 110][at])).toBeLessThanOrEqual(2))
      return inside
    }).toEqual(scheme === "light" ? [255, 255, 255] : [48, 48, 48])
  })
}

/**
 * iOS 27.2's light rim on a popover tip (the simulator at 3x over black: the outer third of a point 42 levels over the
 * fill along the top, then 28, 18 and 5; 29, 27, 17 and 4 along the bottom; nothing at the sides), on the glass and on
 * a solid tip in dark; a solid tip in light is white, with nothing to lift. Read at a DPR of 2, the outer half point.
 */
for (const [scheme, kind] of [["dark", "rate"], ["dark", "solid"], ["light", "rate"]] as const) {
  test(`a popover tip has a light rim along its top and bottom and none at its sides (ios, ${scheme}, ${kind === "rate" ? "glass" : "solid"})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    await page.getByTestId("tip-stage").evaluate((element) => ((element as HTMLElement).style.backgroundColor = "rgb(0, 0, 0)"))
    await page.getByTestId(`open-tip-${kind}`).click()
    const rim = page.getByTestId("tip-popover-rim")
    await expect(rim).toBeVisible()
    expect(await rim.evaluate((element) => getComputedStyle(element).backdropFilter || getComputedStyle(element).getPropertyValue("-webkit-backdrop-filter"))).toContain("brightness(1.408)")
    await expect.poll(async () => {
      const body = await page.getByTestId("tip-popover-glass").evaluate((element) => element.parentElement!.getBoundingClientRect().toJSON() as DOMRect)
      const x = body.left + body.width * 0.22
      // The brightest of the device rows by each edge (the tip may stand at a part of a pixel), the ground darker
      const rows = [-0.5, 0, 0.5, 1]
      const colors = await colorsAt(page, [
        { x, y: body.top + 4 },
        { x: body.left + 1, y: body.top + body.height / 2 },
        ...rows.map((at) => ({ x, y: body.top + at })),
        ...rows.map((at) => ({ x, y: body.bottom - at })),
      ])
      const fill = colors[0][0]
      const top = Math.max(...colors.slice(2, 6).map((color) => color[0])) - fill
      const bottom = Math.max(...colors.slice(6).map((color) => color[0])) - fill
      return { top: top >= 25 && top <= 50, bottom: bottom >= 15 && bottom <= 40, side: Math.abs(colors[1][0] - fill) <= 4 }
    }).toEqual({ top: true, bottom: true, side: true })
  })
}

/**
 * A menu's clear glass over a ground (iOS 27.2's menus on the simulator, ref-app menu-glass): light reads black 136,
 * gray 128 203, white 254, bending toward white without reaching it (a light app's 235 238 249 reads 246 249 255, its
 * tint kept), pink 255 140 177; dark bends as native's (black 32, the 28 sheet 56, gray 116, white 122, a light warm 144 126 102,
 * pink 255 49 90) through its tone's layers, which Safari and Chrome draw alike, and levels off at 119 from the middle
 * up, where native rises to 129 at a light gray: a light photo never reads lighter than white, so white words keep 4.1:1.
 */
const MENU_GLASS = {
  light: [
    ["rgb(0, 0, 0)", [136, 136, 136]],
    ["rgb(128, 128, 128)", [203, 203, 203]],
    // A light app's ground keeps its tint under the glass, as native's does: the glass bends toward white, never reaching it
    ["rgb(235, 238, 249)", [246, 249, 255]],
    ["rgb(255, 255, 255)", [254, 254, 254]],
    // An app's teal card (the owner's device shots, 30.11): the simulator reads 158 205 199 over it
    ["rgb(74, 122, 115)", [158, 205, 199]],
    ["rgb(255, 46, 84)", [255, 140, 177]],
    ["rgb(0, 122, 255)", [89, 208, 255]],
  ],
  dark: [
    ["rgb(0, 0, 0)", [31, 31, 31]],
    // A dark app's ground, near black
    ["rgb(9, 5, 22)", [40, 35, 55]],
    ["rgb(28, 28, 28)", [53, 53, 53]],
    ["rgb(128, 128, 128)", [111, 111, 111]],
    ["rgb(192, 192, 192)", [117, 117, 117]],
    ["rgb(255, 255, 255)", [119, 119, 119]],
    ["rgb(240, 214, 180)", [140, 115, 82]],
    ["rgb(225, 180, 160)", [152, 109, 90]],
    // The teal card in dark: 71 119 112 on the simulator, 69 113 106 on a device by the card's foot
    ["rgb(74, 122, 115)", [71, 119, 112]],
    ["rgb(255, 46, 84)", [254, 55, 91]],
  ],
} as const

for (const scheme of ["light", "dark"] as const) {
  test(`a menu is clear glass: what is under it shows through, lit as iOS 27.2's (ios, ${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    const stage = page.getByTestId("menu-glass-stage")
    await stage.scrollIntoViewIfNeeded()
    for (const [ground, want] of MENU_GLASS[scheme]) {
      await stage.evaluate((element, color) => ((element as HTMLElement).style.backgroundColor = color), ground)
      await page.getByTestId("open-menu-glass").click()
      const menu = page.getByRole("menu")
      await expect(menu).toBeVisible()
      // The panel's glass, once it has grown out of the trigger: the element under the menu's middle that blurs
      const find = () => menu.evaluate((root) => {
        const m = root.getBoundingClientRect()
        const y = m.top + m.height / 2
        const glass = [...document.querySelectorAll("*")].find((node) => {
          const r = node.getBoundingClientRect()
          return /blur/.test(getComputedStyle(node).backdropFilter) && r.left <= m.left + 1 && r.right >= m.right - 1 && r.top <= y && r.bottom >= y && r.width < 400
        })
        if (!glass) return null
        const r = glass.getBoundingClientRect()
        // Beside the words and 40 in from the edge: Chrome's blur thins out near a glass's edge, where what is under it
        // shows through unfiltered (Safari's does not)
        return { x: r.right - 40, y: r.top + r.height / 2 }
      })
      await expect.poll(find).not.toBeNull()
      const at = (await find())!
      await expect
        .poll(async () => {
          const [color] = await colorsAt(page, [at])
          return color.every((channel, index) => Math.abs(channel - want[index]) <= 6)
        })
        .toBe(true)
      await page.keyboard.press("Escape")
      await expect(menu).toBeHidden()
    }
  })
}

// The large control over a ground, iOS 27.2's in a bar (ref-app seg-ground, @3x): the track, then the thumb, which darkens
// what shows through the glass under it. Light within a few levels of native over any ground; dark is a linear map
// (dark grounds first), so it is checked where the app's grounds are: black and a sheet's 28
const SEGMENT_GLASS = {
  light: [
    ["rgb(0, 0, 0)", [130, 130, 130], [98, 98, 98]],
    ["rgb(255, 255, 255)", [249, 249, 249], [235, 235, 235]],
    ["rgb(255, 46, 84)", [255, 132, 167], [244, 98, 140]],
  ],
  dark: [
    ["rgb(0, 0, 0)", [31, 31, 31], [10, 10, 10]],
    ["rgb(28, 28, 28)", [58, 58, 58], [33, 33, 33]],
  ],
} as const

for (const scheme of ["light", "dark"] as const) {
  test(`a large segmented control's thumb darkens what shows through its glass, over any ground (ios, ${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    const stage = page.getByTestId("seg-glass-stage")
    await stage.scrollIntoViewIfNeeded()
    // Above the labels: the selected segment over the thumb, the other over the track
    const points = await page.getByTestId("seg-glass").evaluate((root) => {
      const tabs = [...root.querySelectorAll('[role="tab"]')]
      const at = (tab: Element) => {
        const r = tab.getBoundingClientRect()
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 9) }
      }
      return { thumb: at(tabs.find((tab) => tab.getAttribute("aria-selected") === "true")!), track: at(tabs.find((tab) => tab.getAttribute("aria-selected") !== "true")!) }
    })
    for (const [ground, track, thumb] of SEGMENT_GLASS[scheme]) {
      await stage.evaluate((element, color) => ((element as HTMLElement).style.backgroundColor = color), ground)
      await expect
        .poll(async () => {
          const [onTrack, onThumb] = await colorsAt(page, [points.track, points.thumb])
          const near = (color: readonly number[], want: readonly number[]) => color.every((channel, index) => Math.abs(channel - want[index]) <= 8)
          return near(onTrack, track) && near(onThumb, thumb) && onThumb[1] < onTrack[1]
        })
        .toBe(true)
    }
  })
}

test("a button the menu stands on is not drawn while the menu is open, and is back once it has closed (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const trigger = page.getByTestId("open-menu-glass")
  await trigger.scrollIntoViewIfNeeded()
  // What the button shows: its own opacity times its parents'
  const shown = () =>
    trigger.evaluate((element) => {
      let opacity = 1
      for (let node: Element | null = element; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
      return opacity
    })
  expect(await shown()).toBe(1)
  await trigger.click()
  await expect(page.getByRole("menu")).toBeVisible()
  await expect.poll(shown).toBe(0)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toBeHidden()
  await expect.poll(shown).toBe(1)
})

// iOS 27.2 turns a menu's source into the menu whatever its size (ref-app menu-wide, 30.11): a full-width button is gone
// under the panel, which stands centred on it, its top on the button's top
test("a full-width button the menu stands on is gone while the menu is open (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "probes" })
  const trigger = page.getByTestId("open-menu-wide")
  await trigger.scrollIntoViewIfNeeded()
  const shown = () =>
    trigger.evaluate((element) => {
      let opacity = 1
      for (let node: Element | null = element; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
      return opacity
    })
  const button = (await trigger.boundingBox())!
  await trigger.click()
  await expect(page.getByRole("menu")).toBeVisible()
  await expect.poll(shown).toBe(0)
  await page.waitForTimeout(600)
  const panel = (await page.getByRole("menu").boundingBox())!
  expect(panel.width).toBeLessThan(button.width)
  expect(Math.abs(panel.x + panel.width / 2 - (button.x + button.width / 2))).toBeLessThanOrEqual(1)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toBeHidden()
  await expect.poll(shown).toBe(1)
})

// Chrome blurs a backdrop thinly within about two radii of the filtered element's edge, so a row's white words read
// through a menu's right edge; the blur, a layer three radii wider cut back to the glass, takes them in to the edge
for (const scheme of ["dark", "light"] as const) {
  test(`a menu's glass blurs the words under it to its very edge (ios, ${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    const trigger = page.getByTestId("open-menu-rows")
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    await expect(page.getByRole("menu")).toBeVisible()
    await page.waitForTimeout(700)
    const panel = (await page.getByRole("menu").boundingBox())!
    // A column 5 in from the panel's right edge, down the part clear of its round corners and its items' words
    const points = Array.from({ length: 41 }, (_, index) => ({ x: panel.x + panel.width - 5, y: panel.y + 40 + ((panel.height - 80) * index) / 40 }))
    const levels = (await colorsAt(page, points)).map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b)
    // Words in focus swing it by 150 and more; blurred to the edge, the rows' lines fade into an even glass
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(40)
  })
}

test("a tip and its arrow are one glass, iOS's regular glass over a color (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("open-tip-rate").click()
  const shape = await tipShape(page)
  // The tip's edge over its control: the arrow (13 tall) stands under it
  const edge = shape.point.y - 13
  // Over the stage's color (200 150 110): the arrow by its foot and the tip over it, and a point of the tip away from it
  const [inArrow, overArrow, body] = await colorsAt(page, [
    { x: shape.point.x, y: edge + 4 },
    { x: shape.point.x, y: edge - 4 },
    { x: shape.left + 40, y: edge - 4 },
  ])
  // The blur (12, a photo's detail as faint as native's) draws the control under the point a little into the arrow's foot
  for (let channel = 0; channel < 3; channel++) {
    expect(Math.abs(inArrow[channel] - overArrow[channel])).toBeLessThanOrEqual(8)
    expect(Math.abs(body[channel] - overArrow[channel])).toBeLessThanOrEqual(3)
  }
  // iOS's popover tip over 200 150 110 reads 248 201 164
  const native = [248, 201, 164]
  for (let channel = 0; channel < 3; channel++) expect(Math.abs(body[channel] - native[channel])).toBeLessThanOrEqual(6)
})

/**
 * A tab bar of symbols alone (labels="hidden"). iOS 27.2's UITabBar with no titles, measured on the simulator: the
 * capsule keeps its height, each symbol stands in its middle (7 lower than over a label), the badge and the selected
 * pill stay where they were. Android: the symbol in its pill's middle, the badge with it (8 lower), the tabs of one width.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a tab bar of symbols alone centers each symbol and keeps its name (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const symbol = (id: string) => page.getByTestId(id).locator("svg").first().evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
    const middle = (rect: DOMRect) => rect.top + rect.height / 2
    const [barShown, barHidden, tabShown, tabHidden, iconShown, iconHidden] = await Promise.all([
      box(page, "tabs-visible"),
      box(page, "tabs-hidden"),
      box(page, "tab-home-visible"),
      box(page, "tab-home-hidden"),
      symbol("tab-home-visible"),
      symbol("tab-home-hidden"),
    ])
    // The bar and its tabs keep their size; the symbol moves to its tab's middle
    expect(barHidden.height).toBeCloseTo(barShown.height, 0)
    expect(tabHidden.height).toBeCloseTo(tabShown.height, 0)
    expect(middle(iconHidden) - tabHidden.top).toBeCloseTo(tabHidden.height / 2, 0)
    expect(middle(iconHidden) - tabHidden.top - (middle(iconShown) - tabShown.top)).toBeCloseTo(platform === "ios" ? 7 : 8, 0)
    // No label drawn, the name kept
    await expect(page.getByTestId("tabs-hidden").getByText("Home", { exact: true })).toHaveCount(0)
    // (Android also lays the labels out once, out of sight, to give its tabs their widths)
    expect(await page.getByTestId("tabs-visible").getByText("Home", { exact: true }).count()).toBeGreaterThan(0)
    await expect(page.getByRole("tab", { name: "Alerts, 3" })).toHaveCount(2)
    // The badge: in place on iOS, with the symbol on Android
    const badgeTop = async (labels: string) => {
      const tab = await box(page, `tab-alerts-${labels}`)
      const badge = await page.getByTestId(`tab-alerts-${labels}`).getByText("3", { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
      return middle(badge) - tab.top
    }
    expect((await badgeTop("hidden")) - (await badgeTop("visible"))).toBeCloseTo(platform === "ios" ? 0 : 8, 0)
    if (platform === "android") {
      const widths = await Promise.all(["home", "alerts", "find", "settings"].map(async (tab) => (await box(page, `tab-${tab}-hidden`)).width))
      for (const width of widths) expect(width).toBeCloseTo(widths[0], 0)
    }
  })
}

/**
 * A tab's badge from the symbol's drawn edge. iOS 26's UITabBar on the simulator (a heart, a bell, a house): the badge's
 * left edge stands 1.67 to 2.67 inside the symbol's right edge whatever the symbol's width, its top fixed. The kit's
 * icons draw inside their 28pt box with room at the sides (the bell 20.7 wide), so the badge goes in by that room.
 */
test("a tab's badge stands 2.33 inside its symbol's drawn right edge (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const tab = page.getByTestId("tab-alerts-visible")
  const glyph = await tab.locator("svg path").evaluateAll((paths) => Math.max(...paths.map((path) => path.getBoundingClientRect().right)))
  const badge = await tab.getByText("3", { exact: true }).evaluate((element) => element.parentElement!.getBoundingClientRect().left)
  expect(glyph - badge).toBeGreaterThan(1.67)
  expect(glyph - badge).toBeLessThan(2.67)
})

/**
 * Badges on icons the bar does not size: a kit icon at its own size, an icon of the app's own, a kit icon inside a
 * component of the app's. iOS 27.2 sets the badge on the drawn symbol's top trailing corner (its start 1.67 to 2.67
 * inside the symbol's ink: heart 2, message bubble 2.67, person and tray 1.67, read on the simulator), so each
 * stands inside its own drawing's edge, not the 28 box's.
 */
// A page that draws the phone at half its size (a scale over the bar) keeps the badge where it stands in the phone's
// own points
for (const scale of [1, 0.5]) {
  test(`a tab's badge stands inside the drawn edge of any icon${scale === 1 ? "" : ", the phone drawn at half its size"} (ios)`, async ({ page }) => {
    if (scale !== 1) await page.addInitScript((by) => document.addEventListener("DOMContentLoaded", () => document.body.style.setProperty("transform", `scale(${by})`)), scale)
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
    for (const [id, count] of [
      ["tab-own-sized", "3"],
      ["tab-own-drawn", "12"],
      ["tab-own-wrapped", "1"],
    ] as const) {
      const tab = page.getByTestId(id)
      const ink = await tab.locator("svg path, svg circle").evaluateAll((shapes) => Math.max(...shapes.map((shape) => shape.getBoundingClientRect().right)))
      const badge = await tab.getByText(count, { exact: true }).evaluate((element) => element.parentElement!.getBoundingClientRect().left)
      expect((ink - badge) / scale, id).toBeGreaterThan(1.67)
      expect((ink - badge) / scale, id).toBeLessThan(2.67)
    }
  })
}

/**
 * Material 3's BadgedBox (Compose) on a tab's 24dp icon: a large badge 16 tall, its start at the icon's middle (12 in
 * from its end) and 14 of it over the icon (its top 2 above the icon's); the 6dp dot 6 in from the icon's end, level
 * with its top. The kit's 1.33 ring stands outside them.
 */
test("a tab's badge stands on its icon's top end corner as Telegram's counter, the dot as Material's (android)", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const read = (id: string) =>
    page.getByTestId(id).evaluate((tab) => {
      const icon = tab.querySelector("svg")!.parentElement!.getBoundingClientRect()
      // The badge is the one element of the tab with a border, its 1.33 ring (Chrome draws it a whole device pixel wide)
      const ring = [...tab.querySelectorAll("div")].find((element) => parseFloat(getComputedStyle(element).borderTopWidth) > 0)!
      const outer = ring.getBoundingClientRect()
      const inset = 1.33
      return { icon: icon.toJSON() as DOMRect, body: { left: outer.left + inset, top: outer.top + inset, width: outer.width - 2 * inset, height: outer.height - 2 * inset } }
    })
  const count = await read("tab-alerts-visible")
  expect(count.icon.width).toBeCloseTo(24, 0)
  // Its middle 11 past the icon's (23 from its start), 6 under its top
  expect(count.body.left + count.body.width / 2 - count.icon.left).toBeCloseTo(23, 0)
  expect(count.body.top - count.icon.top).toBeCloseTo(-2, 0)
  expect(count.body.height).toBeCloseTo(16, 0)
  const dot = await read("tab-own-dot")
  expect(dot.body.left - dot.icon.left).toBeCloseTo(18, 0)
  expect(dot.body.top - dot.icon.top).toBeCloseTo(0, 0)
  expect(dot.body.width).toBeCloseTo(6, 0)
})

/**
 * A row whose menu picks an option (items with `checked`) ends as a Select in a row: iOS 26's menu picker chevrons
 * after the value, in an 8.5 by 22 box; Android the value alone. A menu of actions keeps More in a 44 box, on Android
 * Telegram's 60 slot at the card's end.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a row's menu of options ends as a picker, a menu of actions with More (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const icons = (id: string) => page.getByTestId(id).locator("svg").evaluateAll((svgs) => svgs.map((svg) => svg.parentElement!.getBoundingClientRect().width))
    const picker = await icons("picker-row")
    const actions = await icons("actions-row")
    if (platform === "ios") {
      expect(picker).toHaveLength(1)
      expect(picker[0]).toBeCloseTo(8.5, 0)
    } else expect(picker).toHaveLength(0)
    expect(actions).toHaveLength(1)
    expect(actions[0]).toBeGreaterThan(30)
    if (platform === "android") {
      // Telegram's member row: a 60 slot at the card's end, the dots 24 in its middle, 30 from the card's edge
      const more = await page.getByTestId("actions-row").evaluate((row) => {
        const svg = row.querySelector("svg")!.getBoundingClientRect()
        const card = row.closest('[data-testid="menu-rows"]')!.getBoundingClientRect()
        return { slot: row.querySelector("svg")!.parentElement!.getBoundingClientRect().width, size: svg.height, fromEdge: card.right - (svg.left + svg.width / 2) }
      })
      expect(more.slot).toBeCloseTo(60, 0)
      expect(more.size).toBeCloseTo(24, 0)
      expect(more.fromEdge).toBeCloseTo(30, 0)
    }
    await expect(page.getByTestId("picker-row").getByText("Light", { exact: true })).toBeVisible()
  })
}

/**
 * A stack's bar over a move (Toolbar transition). iOS 27.2's push, measured on the simulator: the bar's buttons stand
 * still, one both bars have as it is, one that changes crossfading (out from 40ms, in from 100ms of a card that leaves
 * 0.81 of its way each frame); the titles travel with their screens, the incoming on the card, the outgoing a third as
 * far. Android's bar stays and fades through: the old parts out over the first 35%, the new in over the rest. The bar
 * draws its own parts in place; the other bar's are copies over and under it that take no touches.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a stack's bar moves its screen's parts and crossfades its items (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const rect = (locator: ReturnType<typeof page.locator>) => locator.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
    // How much of a part shows: its opacity and its ancestors'
    const seen = (locator: ReturnType<typeof page.locator>) =>
      locator.evaluate((element) => {
        let shown = 1
        for (let node: Element | null = element; node; node = node.parentElement) shown *= Number(getComputedStyle(node).opacity)
        return shown
      })
    const opacity = (id: string) => seen(page.getByTestId(id))
    // A title's middle: the titles stand centered, each of its own width
    const title = async (layer: string, text: string) => {
      const drawn = await rect(page.getByTestId(layer).getByText(text, { exact: true }))
      return { left: drawn.left + drawn.width / 2 }
    }
    const bar = page.getByTestId("move-bar")
    // Bars of other gutters (16 and 20) share no button: the old back button, a copy at 16, fades as the bar's own at
    // 20 comes, rather than the one at 20 standing there from the start
    if (platform === "ios") {
      const widened = page.getByTestId("gutter-move-bar")
      const widenedLeft = (await rect(widened)).left
      const oldBack = page.getByTestId("gutter-move-bar-from-items").getByRole("button", { name: "Back", includeHidden: true })
      expect((await rect(oldBack)).left - widenedLeft).toBeCloseTo(16, 0)
      expect((await rect(widened.getByRole("button", { name: "Back" }))).left - widenedLeft).toBeCloseTo(20, 0)
      expect(await seen(oldBack)).toBeGreaterThan(0)
      expect(await seen(widened.getByRole("button", { name: "Back" }))).toBeLessThan(1)
      // A bar that sets the gutter the platform gives it (16 on a phone under 414) shares its back button with one
      // that sets none
      expect(await seen(page.getByTestId("same-gutter-move-bar").getByRole("button", { name: "Back" }))).toBe(1)
    }
    const still = await title("still-bar", "Inbox")
    const frame = await box(page, "move-bar")
    const at = async (value: number) => {
      await page.getByTestId(`move-${value}`).click()
      await page.waitForTimeout(50)
    }
    // The bar keeps its room
    expect(frame.height).toBeCloseTo((await box(page, "still-bar")).height, 0)
    await at(0.5)
    // The back button both bars have stays as it is, the bar's own
    expect(await seen(bar.getByRole("button", { name: "Back" }))).toBe(1)
    if (platform === "ios") {
      // Half way: the incoming title half a screen in, on the bar itself; the outgoing a sixth of one out, under it
      expect((await title("move-bar", "Inbox")).left - still.left).toBeCloseTo(frame.width / 2, 0)
      expect((await title("move-bar-under", "Mail")).left - still.left).toBeCloseTo(-0.15 * frame.width, 0)
      // The trailing button: the old one part way out (an eased fade from 40ms), the new one not yet in (from 100ms)
      expect(await opacity("move-bar-from-items")).toBeCloseTo(0.83, 1)
      // A copy is inert on the web: out of the keyboard's way too
      expect(await page.getByTestId("move-bar-from-items").evaluate((element) => (element as HTMLElement).inert)).toBe(true)
      expect(await seen(bar.getByRole("button", { name: "Favorite" }))).toBe(0)
      await at(1)
      expect((await title("move-bar", "Inbox")).left).toBeCloseTo(still.left, 0)
      expect(await seen(bar.getByRole("button", { name: "Favorite" }))).toBe(1)
      expect(await opacity("move-bar-from-items")).toBe(0)
      // Nothing of the old bar stands over the new button: a press there reaches it (in the window, where a point is
      // looked up)
      await bar.getByRole("button", { name: "Favorite" }).scrollIntoViewIfNeeded()
      const favorite = await rect(bar.getByRole("button", { name: "Favorite" }))
      const reached = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('[aria-label="Favorite"]') != null,
        { x: favorite.left + favorite.width / 2, y: favorite.top + favorite.height / 2 },
      )
      expect(reached).toBe(true)
      // A back: the leaving screen rides the card off, the one under comes back from a third of the way
      await page.getByTestId("move-direction").click()
      await at(0.5)
      expect((await title("move-bar-card", "Mail")).left - still.left).toBeCloseTo(frame.width / 2, 0)
      expect((await title("move-bar-under", "Inbox")).left - still.left).toBeCloseTo(-0.15 * frame.width, 0)
      expect(await seen(bar.getByRole("button", { name: "Back" }))).toBe(1)
      // The bar's own screen, hidden under the copy that draws it, is inert meanwhile
      expect(await bar.getByText("Inbox", { exact: true }).evaluate((element) => element.closest("[inert]") != null)).toBe(true)
    } else {
      // The background both bars share lies under the old parts, not over them
      const order = await page.evaluate(() => {
        const [kept, old] = ["move-bar-backdrop", "move-bar-from"].map((id) => document.querySelector(`[data-testid="${id}"]`))
        return kept && old ? kept.compareDocumentPosition(old) & Node.DOCUMENT_POSITION_FOLLOWING : -1
      })
      expect(order).toBeGreaterThan(0)
      // and mounts none of the bar's parts (no button or field of the copy to take a press or the focus)
      await expect(page.getByTestId("move-bar-backdrop").getByRole("button")).toHaveCount(0)
      expect((await box(page, "move-bar-backdrop")).height).toBeCloseTo(frame.height, 0)
      // Half way the old parts are gone, the new ones part way in; nothing moves
      expect(await opacity("move-bar-from")).toBe(0)
      expect(await seen(bar.getByText("Inbox", { exact: true }))).toBeCloseTo(0.15 / 0.65, 2)
      expect((await title("move-bar", "Inbox")).left).toBeCloseTo(still.left, 0)
      await at(1)
      expect(await seen(bar.getByText("Inbox", { exact: true }))).toBe(1)
    }
    // The old bar's copies are out of reach: no Share to press or read, and its tooltip held open opens no overlay
    await expect(page.getByTestId("move-stage").getByRole("button", { name: "Share" })).toHaveCount(0)
    await expect(page.getByTestId("copy-tooltip")).toHaveCount(0)
    // The copies (this bar's screen under a leaving card, a background both bars share) leave the bar's own refs
    // alone: once the move ends its Favorite still has its ref
    if (platform === "android") await page.getByTestId("move-direction").click()
    await page.getByTestId("move-toggle").click()
    await page.getByTestId("move-ref").click()
    await expect(page.getByTestId("move-ref")).toHaveText("ref held")
    // and its parts are live again
    expect(await bar.getByText("Inbox", { exact: true }).evaluate((element) => element.closest("[inert]") != null)).toBe(false)
    // A menu round the bar still opens at its trigger: a copy of the trigger (this bar's screen drawn under the card of
    // a back) told the menu nothing, so its going left the menu the live trigger
    await bar.getByRole("button", { name: "Favorite" }).click()
    await expect(page.getByTestId("move-menu-pin")).toBeVisible()
    const trigger = await rect(bar.getByRole("button", { name: "Favorite" }))
    // Read once the menu has placed itself at the trigger it measured (it shows from its first frame)
    await expect.poll(async () => Math.abs((await rect(page.getByTestId("move-menu-pin"))).top - trigger.bottom)).toBeLessThan(120)
    await page.keyboard.press("Escape")
  })
}

/**
 * Android: a bar whose title gives way to a search field over a move between screens keeps no old title of its own to
 * fade out (its own search swap would hold it 150ms): the move fades the old screen's parts, its copy draws them.
 */
test("a bar's search swaps at once over a move, keeping no old title (android)", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("move-0.5").click()
  await page.getByTestId("swap-toggle").click()
  // Read at once: a held title would stand for 150ms
  expect(await page.getByTestId("swap-bar").getByText("Mail", { exact: true }).count()).toBe(0)
  await expect(page.getByTestId("swap-bar").getByRole("textbox", { name: "Search mail" })).toHaveCount(1)
  // The old bar's trigger, whose menu the new screen lacks, is drawn in its copy, wired to nothing
  await expect(page.getByTestId("swap-bar-from").getByText("Sort", { exact: true })).toHaveCount(1)
})

/**
 * `titleShown`: the bar's inline title waits unseen and unread in its place (a section's heading still on the screen)
 * and comes in over the large title's 300ms once told, the "+" staying where it stands; with reduced motion at once.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a bar's inline title comes and goes by titleShown, nothing in the bar moving (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const bar = page.getByTestId("title-shown-bar")
    await bar.scrollIntoViewIfNeeded()
    // How much of the title shows (its opacity and its ancestors' within the bar) and whether a reader skips it
    const title = () =>
      bar.evaluate((element) => {
        const node = Array.from(element.querySelectorAll("*")).find((each) => each.textContent === "Recent" && !each.children.length)!
        let shown = 1
        let hidden = false
        let inert = false
        for (let up: Element | null = node; up && up !== element; up = up.parentElement) {
          shown *= Number(getComputedStyle(up).opacity)
          if (up.getAttribute("aria-hidden") === "true") hidden = true
          if ((up as HTMLElement).inert) inert = true
        }
        // Hidden, it takes no pointer and no keyboard either
        return { shown, hidden, untouched: inert && getComputedStyle(node).pointerEvents === "none" }
      })
    expect(await title()).toEqual({ shown: 0, hidden: true, untouched: true })
    const add = await box(page, "title-shown-add")
    // Its opacity frame by frame from the press: under way at a third of the time, there by 300ms
    const timeline = await bar.evaluate(
      (element) =>
        new Promise<[number, number][]>((done) => {
          const node = Array.from(element.querySelectorAll("*")).find((each) => each.textContent === "Recent" && !each.children.length)!
          const read = () => {
            let value = 1
            for (let up: Element | null = node; up && up !== element; up = up.parentElement) value *= Number(getComputedStyle(up).opacity)
            return value
          }
          const out: [number, number][] = []
          const start = performance.now()
          document.querySelector<HTMLElement>('[data-testid="title-shown-toggle"]')!.click()
          const tick = () => {
            out.push([performance.now() - start, read()])
            if (performance.now() - start < 420) requestAnimationFrame(tick)
            else done(out)
          }
          requestAnimationFrame(tick)
        }),
    )
    const at = (time: number) => timeline.find(([when]) => when >= time)![1]
    expect(at(100)).toBeGreaterThan(0.1)
    expect(at(100)).toBeLessThan(0.9)
    expect(at(340)).toBeGreaterThan(0.99)
    expect(await title()).toEqual({ shown: 1, hidden: false, untouched: false })
    expect(await box(page, "title-shown-add")).toEqual(add)
    // And back
    await page.getByTestId("title-shown-toggle").click()
    await page.waitForTimeout(500)
    expect(await title()).toEqual({ shown: 0, hidden: true, untouched: true })
  })
}

test("a bar's inline title comes at once by titleShown with reduced motion (ios)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const bar = page.getByTestId("title-shown-bar")
  await bar.scrollIntoViewIfNeeded()
  await page.getByTestId("title-shown-toggle").click()
  await page.waitForTimeout(60)
  const shown = await bar.evaluate((element) => {
    const node = Array.from(element.querySelectorAll("*")).find((each) => each.textContent === "Recent" && !each.children.length)!
    let value = 1
    for (let up: Element | null = node; up && up !== element; up = up.parentElement) value *= Number(getComputedStyle(up).opacity)
    return value
  })
  expect(shown).toBe(1)
})

/**
 * The controls of one bar stand as tall and read alike: a Toolbar.Row's segmented control is a glass chip's 44 (Maps'
 * filters under its search field, measured on an iPhone), a chip in a row takes its 15pt Medium labels (Calendar's
 * segments), and a row with `scroll` runs
 * its chips across the bar's width, the first at the gutter where the segments start, 8 apart, 10 under the segments,
 * their glass rims whole. The small chip keeps its 36 in a 44 box.
 */
test("a bar's rows of segments and glass chips stand as tall and in one type (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("rows-bar").scrollIntoViewIfNeeded()
  const bar = await box(page, "rows-bar")
  const segments = await box(page, "rows-segments")
  // The row's scroll, past the row's gutters
  const filters = await page.getByTestId("rows-filters").evaluate((element) => element.firstElementChild!.getBoundingClientRect().toJSON() as DOMRect)
  const filter = await box(page, "rows-filter")
  const sort = await box(page, "rows-sort")
  const today = await box(page, "rows-chip-0")
  const small = await box(page, "rows-small")
  expect(segments.height).toBeCloseTo(44, 1)
  for (const chip of [filter, sort, today, small]) expect(chip.height).toBeCloseTo(44, 1)
  // The filter button a 44 circle
  expect(filter.width).toBeCloseTo(44, 1)
  // 10 under the segments, the row across the bar, its first chip on the segments' start, the chips 8 apart
  expect(filter.top - segments.bottom).toBeCloseTo(10, 1)
  expect(filters.left).toBeCloseTo(bar.left, 1)
  expect(filters.right).toBeCloseTo(bar.right, 1)
  expect(filter.left).toBeCloseTo(segments.left, 1)
  expect(sort.left - filter.right).toBeCloseTo(8, 1)
  // The scroll reaches 4 over and under the chips, so their rims are not cut
  expect(filter.top - filters.top).toBeCloseTo(4, 1)
  expect(filters.bottom - filter.bottom).toBeCloseTo(4, 1)
  // One type: a segment's label and a chip's alike, 15 Medium
  const type = (id: string, text: string) =>
    page
      .getByTestId(id)
      .getByText(text, { exact: true })
      .evaluate((element) => {
        const style = getComputedStyle(element)
        return { size: style.fontSize, weight: style.fontWeight, family: style.fontFamily }
      })
  const segmentType = await type("rows-segments", "Paid")
  expect(segmentType).toEqual(await type("rows-sort", "Sort"))
  expect(segmentType).toEqual(await type("rows-chip-1", "Delivery"))
  // The small chip too, at its own 36
  expect(segmentType).toEqual(await type("rows-small", "Small"))
  expect(segmentType.size).toBe("15px")
  // Medium: a weight of 500 or more, or the face's Medium file
  expect(Number(segmentType.weight) >= 500 || /medium/i.test(segmentType.family), JSON.stringify(segmentType)).toBe(true)
})

/**
 * iOS 26's large title over a scroll (`Toolbar scrollY`): the title rides the content up under the controls, its row
 * stops 10 under them, and once the title has gone under the bar (its bottom at the bar's) the bar shows it inline
 * over 300ms, a glass background with it. Pulled past the top, the title and the row come down with the content.
 */
for (const kind of ["Number", "Animated"] as const) {
  test(`a large title rides the scroll and turns inline under the bar, told as a ${kind.toLowerCase()} (ios)`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
    if (kind === "Animated") await page.getByTestId("collapse-kind").click()
    await expect(page.getByTestId("collapse-kind")).toHaveText(kind)
    const bar = page.getByTestId("collapse-bar")
    // The two titles by their size, each with how much of it shows (its opacity and its ancestors')
    const titles = () =>
      bar.evaluate((element) => {
        const out: Record<string, { top: number; bottom: number; shown: number; hidden: boolean }> = {}
        for (const node of Array.from(element.querySelectorAll("*"))) {
          if (node.textContent !== "Orders" || node.children.length) continue
          const size = parseFloat(getComputedStyle(node).fontSize)
          let shown = 1
          let hidden = false
          for (let up: Element | null = node; up && up !== element.parentElement; up = up.parentElement) {
            shown *= Number(getComputedStyle(up).opacity)
            if (up.getAttribute("aria-hidden") === "true") hidden = true
          }
          const rect = node.getBoundingClientRect()
          out[size > 30 ? "large" : "inline"] = { top: rect.top, bottom: rect.bottom, shown, hidden }
        }
        return out
      })
    // The bar's glass: the box of the blur, and how much of it shows
    const glass = () =>
      bar.evaluate((element) => {
        // As wide as the bar: not the glass of a button
        const width = element.getBoundingClientRect().width
        const blur = Array.from(element.querySelectorAll<HTMLElement>("*")).find(
          (node) => getComputedStyle(node).backdropFilter.includes("blur") && node.getBoundingClientRect().width >= width - 1,
        )
        if (!blur) return null
        let shown = 1
        for (let up: Element | null = blur; up && up !== element.parentElement; up = up.parentElement) shown *= Number(getComputedStyle(up).opacity)
        const rect = blur.getBoundingClientRect()
        return { top: rect.top, bottom: rect.bottom, shown }
      })
    const at = async (y: number) => {
      await page.getByTestId(`collapse-${y}`).click()
      // The swap's 300ms
      await page.waitForTimeout(450)
    }
    await at(0)
    const rest = await titles()
    const field = await box(page, "collapse-field")
    const share = await box(page, "collapse-share")
    const frame = await box(page, "collapse-bar")
    expect(rest.large.shown).toBeCloseTo(1, 2)
    expect(rest.inline.shown).toBeCloseTo(0, 2)
    expect(rest.inline.hidden).toBe(true)
    expect(rest.large.hidden).toBe(false)
    expect(await glass()).toBeNull()

    // Part way up: the title and the row ride the content, the title still the large one, no glass yet
    await at(30)
    const part = await titles()
    expect(part.large.top - rest.large.top).toBeCloseTo(-30, 0)
    expect((await box(page, "collapse-field")).top - field.top).toBeCloseTo(-30, 0)
    expect(part.inline.shown).toBeCloseTo(0, 2)
    expect((await glass())?.shown ?? 0).toBeCloseTo(0, 2)

    // Past the title's height: the row stops 10 under the controls, the title is inline, the glass reaches under the row
    await at(60)
    const gone = await titles()
    const pinned = await box(page, "collapse-field")
    expect(gone.large.top - rest.large.top).toBeCloseTo(-60, 0)
    expect(pinned.top - share.bottom).toBeCloseTo(10, 0)
    expect(gone.inline.shown).toBeCloseTo(1, 2)
    expect(gone.inline.hidden).toBe(false)
    expect(gone.large.hidden).toBe(true)
    // Gone under the bar the large title fades out, whatever the background
    expect(gone.large.shown).toBeCloseTo(0, 2)
    const shownGlass = await glass()
    expect(shownGlass?.shown).toBeCloseTo(1, 2)
    expect(shownGlass!.top).toBeCloseTo(frame.top, 0)
    // The bar's padding under its last row, as under a row in the bar
    expect(shownGlass!.bottom - pinned.bottom).toBeCloseTo(10, 0)
    // The inline title stands in the middle of the controls' row, centered
    expect((gone.inline.top + gone.inline.bottom) / 2).toBeCloseTo((share.top + share.bottom) / 2, 0)

    // Far up the row stays; the title goes on with the content
    await at(200)
    expect((await titles()).large.top - rest.large.top).toBeCloseTo(-200, 0)
    expect((await box(page, "collapse-field")).top).toBeCloseTo(pinned.top, 0)

    // Pulled past the top, both come down with the content
    await at(-20)
    const pulled = await titles()
    expect(pulled.large.top - rest.large.top).toBeCloseTo(20, 0)
    expect((await box(page, "collapse-field")).top - field.top).toBeCloseTo(20, 0)
    expect(pulled.inline.shown).toBeCloseTo(0, 2)
    expect(await glass()).toBeNull()
  })
}

/**
 * The same bar turned inline and back while it rides the scroll, then given a subtitle: its row keeps its text, the
 * title still turns inline, and the row still stops 10 under the controls as the title grows.
 */
test("a large title's bar keeps its row and where it stops as its title changes (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const field = page.getByTestId("collapse-field").locator("input")
  await field.fill("kim")
  await page.getByTestId("collapse-style").click()
  await expect(page.getByTestId("collapse-style")).toHaveText("Inline")
  await page.getByTestId("collapse-style").click()
  await expect(page.getByTestId("collapse-style")).toHaveText("Large")
  // The row was not drawn anew
  await expect(field).toHaveValue("kim")
  const pinnedGap = async () => (await box(page, "collapse-field")).top - (await box(page, "collapse-share")).bottom
  await page.getByTestId("collapse-60").click()
  await page.waitForTimeout(450)
  expect(await pinnedGap()).toBeCloseTo(10, 0)
  // A subtitle makes the title taller: the row goes on standing 10 under the controls, once scrolled past it
  await page.getByTestId("collapse-subtitle").click()
  await page.getByTestId("collapse-200").click()
  await page.waitForTimeout(450)
  expect(await pinnedGap()).toBeCloseTo(10, 0)
  await page.getByTestId("collapse-0").click()
  await page.waitForTimeout(450)
  // At rest the row stands under the subtitle, as far as in the bar
  expect(await pinnedGap()).toBeGreaterThan(60)
})

/** A bar handed a scroll that stands past its title draws its inline title at once, with no swap from the large one */
test("a large title's bar handed a scrolled animated value starts collapsed (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("collapse-200").click()
  await page.waitForTimeout(450)
  await page.getByTestId("collapse-kind").click()
  await expect(page.getByTestId("collapse-kind")).toHaveText("Animated")
  // Well inside the swap's 300ms
  await page.waitForTimeout(60)
  const inline = await page.getByTestId("collapse-bar").evaluate((element) => {
    for (const node of Array.from(element.querySelectorAll("*"))) {
      if (node.textContent !== "Orders" || node.children.length || parseFloat(getComputedStyle(node).fontSize) > 30) continue
      let shown = 1
      for (let up: Element | null = node; up && up !== element.parentElement; up = up.parentElement) shown *= Number(getComputedStyle(up).opacity)
      return shown
    }
    return -1
  })
  expect(inline).toBeCloseTo(1, 2)
})

/**
 * iOS: a sheet's title stands on one line as UINavigationBar sets an inline title: in the bar's middle when it fits
 * there, moved toward Close as far as it must when it does not (up to the action, 8 from it), and cut only once the
 * room between Close and the action is too narrow.
 */
for (const [id, name, way] of [
  ["open-select-sheet", "Albums", "middle"],
  ["open-sheet-long", "Recently Deleted", "moved"],
  ["open-sheet-longer", "Albums Shared With Your Family and Friends", "cut"],
] as const) {
  test(`a sheet's title stands on one line, ${way} (ios)`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
    await page.getByTestId(id).click()
    const sheet = page.getByTestId("select-sheet")
    await expect(sheet.getByTestId("select-all")).toBeVisible()
    const heading = sheet.getByRole("heading", { name, exact: true })
    const read = () =>
      Promise.all([
        sheet.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
        heading.evaluate((element) => ({ ...(element.getBoundingClientRect().toJSON() as DOMRect), cut: element.scrollWidth > element.clientWidth + 1 })),
        sheet.getByRole("button", { name: "Close" }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
        sheet.getByTestId("select-all").evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect),
      ])
    // Settled once the bar has measured the title
    await page.waitForTimeout(300)
    const [frame, title, close, action] = await read()
    // One line: the title's line box, 22
    expect(title.height).toBeLessThan(23)
    // Clear of Close and of the action
    expect(title.left).toBeGreaterThanOrEqual(close.right + 8 - 0.5)
    expect(title.right).toBeLessThanOrEqual(action.left - 8 + 0.5)
    const middle = frame.left + frame.width / 2
    const center = title.left + title.width / 2
    if (way === "middle") {
      expect(title.cut).toBe(false)
      expect(Math.abs(center - middle)).toBeLessThanOrEqual(1)
    } else if (way === "moved") {
      // Whole, off the middle toward Close, against the action
      expect(title.cut).toBe(false)
      expect(center).toBeLessThan(middle - 1)
      expect(title.right).toBeCloseTo(action.left - 8, 0)
    } else {
      // Cut, filling the room between them
      expect(title.cut).toBe(true)
      expect(title.left).toBeCloseTo(close.right + 8, 0)
      expect(title.right).toBeCloseTo(action.left - 8, 0)
    }
  })
}

/** A color's alpha (1 for an opaque one), from the browser's rgb()/rgba() */
const alphaOf = (color: string) => {
  const parts = color.match(/[\d.]+/g)?.map(Number) ?? []
  return parts.length === 4 ? parts[3] : parts.length === 3 ? 1 : NaN
}

/**
 * TipKit's tip with buttons (TipView on iOS 26 and 27.2, measured on the simulator): its card the label color at 5%
 * over the screen with a hairline rim, the actions capsules side by side 8 apart and 48 tall, each its Button's own
 * look (a soft secondary one the gray at a low alpha); on a popover's glass that gray is the alert's fill.
 */
test("a tip's buttons stand side by side in their own colors, a gray one on the glass the alert's fill (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const card = await page.getByTestId("tip-inline").evaluate((element) => {
    const style = getComputedStyle(element)
    return { background: style.backgroundColor, shadow: style.boxShadow }
  })
  expect(alphaOf(card.background)).toBeCloseTo(0.05, 2)
  expect(card.shadow).toContain("inset")
  const later = await box(page, "inline-later")
  const on = await box(page, "inline-on")
  expect(later.top).toBeCloseTo(on.top, 0)
  expect(later.height).toBeCloseTo(48, 0)
  expect(on.height).toBeCloseTo(48, 0)
  expect(later.width).toBeCloseTo(on.width, 0)
  expect(on.left - (later.left + later.width)).toBeCloseTo(8, 0)
  const fill = (testID: string) => page.getByTestId(testID).evaluate((element) => getComputedStyle(element).backgroundColor)
  // A soft secondary button: the gray at a low alpha, so it darkens the card under it as iOS's Gray does
  expect(alphaOf(await fill("inline-later"))).toBeCloseTo(0.08, 2)
  await page.getByTestId("open-tip-ask").click()
  await expect(page.getByTestId("ask-later")).toBeVisible()
  // The alert's fill (`--dialog-alert-fill`, black at 15% in light)
  expect(alphaOf(await fill("ask-later"))).toBeCloseTo(0.15, 2)
  expect(alphaOf(await fill("ask-on"))).toBe(1)
})

/**
 * A slider that is a List's row, as Settings' Balance on the owner's iPhone (26.11): an 81pt cell, the track 20 in
 * from the card's edges with its middle 25 over the cell's bottom; L, the value and R over the track in 15/20, the
 * baseline 31 over the track's middle, L and R 5 in from the track's ends, the value over its middle. iOS 27.2's ticks:
 * a 3pt dot 8.5 under the track's middle where the thumb stands on each step, in the opaque separator (#c6c6c8). The
 * list's header names the slider.
 */
test("a slider in a List is Balance's cell: marks over the track, a dot at each step (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const cell = await box(page, "balance")
  expect(cell.height).toBeCloseTo(81, 0)
  const track = page.getByRole("slider", { name: "Balance" })
  const control = await track.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
  expect(control.left - cell.left).toBeCloseTo(20, 0)
  expect(cell.right - control.right).toBeCloseTo(20, 0)
  const middle = control.top + control.height / 2
  expect(cell.bottom - middle).toBeCloseTo(25, 0)
  // Within the cell: a picture's initial elsewhere on the page may read the same
  const text = async (label: string) => (await page.getByTestId("balance").getByText(label, { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON())) as DOMRect
  const left = await text("L")
  const right = await text("R")
  const value = await text("0.00")
  // Inter's baseline in a 20 line of 15: (20 - 1.2109375 x 15) / 2 + 0.96875 x 15
  const baseline = left.top + (20 - 1.2109375 * 15) / 2 + 0.96875 * 15
  expect(middle - baseline).toBeCloseTo(31, 0)
  expect(left.height).toBeCloseTo(20, 0)
  expect(left.left - control.left).toBeCloseTo(5, 0)
  expect(control.right - right.right).toBeCloseTo(5, 0)
  expect(value.left + value.width / 2).toBeCloseTo(control.left + control.width / 2, 0)
  expect(value.top).toBeCloseTo(left.top, 0)
  // Five steps from -1 to 1: a dot at each, where the 38 thumb's centre stands on it
  const dots = await page.getByTestId("balance").getByTestId("slider-tick").evaluateAll((elements) =>
    elements.map((element) => ({ ...(element.getBoundingClientRect().toJSON() as DOMRect), color: getComputedStyle(element).backgroundColor })),
  )
  expect(dots).toHaveLength(5)
  dots.forEach((dot, index) => {
    expect(dot.width).toBeCloseTo(3, 1)
    expect(dot.height).toBeCloseTo(3, 1)
    expect(dot.top + dot.height / 2 - middle).toBeCloseTo(8.5, 0)
    expect(dot.left + dot.width / 2).toBeCloseTo(control.left + 19 + (index / 4) * (control.width - 38), 0)
    expect(dot.color).toBe("rgb(198, 198, 200)")
  })
  // A press on R's end takes the value there; the value over the middle follows it
  await track.click({ position: { x: control.width - 2, y: control.height / 2 } })
  await expect(page.getByText("1.00", { exact: true })).toBeVisible()
})

/**
 * iOS 27.2's ticks hold the thumb, as measured frame by frame on the simulator (UISlider allowing tick values only and
 * SwiftUI's Slider(step:) with SliderTick): a press on the thumb keeps its value; the finger's first 0.2 of a step does
 * nothing, the thumb stays on its step to a quarter of a step past that and gives way after; the value moves on 0.7
 * of a step from the press and the thumb runs to the new step on a spring (0.3s, damping 0.75), not at once, the fill
 * ending at its center, and stays there while the finger has not reached it; the value goes back a third of a step
 * back from the step it reached.
 */
test("ticks hold the thumb and it glides to each new step on a spring (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const slider = page.getByTestId("balance")
  const track = await page.getByRole("slider", { name: "Balance" }).boundingBox()
  const thumb = slider.getByTestId("slider-thumb")
  const step = (track!.width - 38) / 4
  const start = track!.x + 19 + 2 * step
  const center = async () => {
    const box = await thumb.boundingBox()
    return (box!.x + box!.width / 2 - start) / step
  }
  const y = track!.y + track!.height / 2
  // Each frame's place of the thumb, in steps from where it stood
  await thumb.evaluate((element, [from, length]) => {
    const log: number[] = []
    ;(window as unknown as { glide: number[] }).glide = log
    const tick = () => {
      const box = element.getBoundingClientRect()
      log.push((box.left + box.width / 2 - from) / length)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [start, step])
  const frames = () => page.evaluate(() => (window as unknown as { glide: number[] }).glide.splice(0))
  const to = async (at: number) => {
    await page.mouse.move(start + at * step, y, { steps: 4 })
    await page.waitForTimeout(50)
  }
  await page.mouse.move(start, y)
  await page.mouse.down()
  await expect(page.getByText("0.00", { exact: true })).toBeVisible()
  // Held: a third of a step on, the thumb has not moved
  await to(0.35)
  await page.waitForTimeout(400)
  expect(Math.abs(await center())).toBeLessThan(0.01)
  // Giving way, short of half way, the value still its own
  await to(0.6)
  await page.waitForTimeout(400)
  const giving = await center()
  expect(giving).toBeGreaterThan(0.1)
  expect(giving).toBeLessThan(0.5)
  await expect(page.getByText("0.00", { exact: true })).toBeVisible()
  // On to the next step: the value moves, the thumb glides there over frames and stands on it, the finger short of it
  await frames()
  await to(0.9)
  await expect(page.getByText("0.50", { exact: true })).toBeVisible()
  await page.waitForTimeout(600)
  const run = await frames()
  expect(run.filter((at) => at > giving + 0.05 && at < 0.95).length).toBeGreaterThan(2)
  expect(Math.max(...run)).toBeLessThan(1.05)
  expect(Math.abs((await center()) - 1)).toBeLessThan(0.01)
  // The fill ends at the thumb's center
  const fill = await slider.getByTestId("slider-fill").boundingBox()
  expect((fill!.x + fill!.width - start) / step).toBeCloseTo(1, 1)
  // Back: still 0.50 at 0.72 of a step from the press, back to 0.00 at 0.6
  await to(0.72)
  await expect(page.getByText("0.50", { exact: true })).toBeVisible()
  await to(0.6)
  await expect(page.getByText("0.00", { exact: true })).toBeVisible()
  await page.mouse.up()
  await page.waitForTimeout(600)
  expect(Math.abs(await center())).toBeLessThan(0.01)
})

/**
 * A Select at a row's end. With `valueDisplay="labels"` the picks are the row's value: beside the label while they fit,
 * under it once they do not, the chevrons (iOS) at the row's end. A multiple menu stays open as options are picked;
 * options in groups take one pick each, a submenu group shows its pick under its row's label. `picker="sheet"` opens a
 * bottom sheet of rows: one pick closes it, several leave it open.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a select's picks as labels move under the row's label once they do not fit; groups take one pick each (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const row = page.getByTestId("alerts-row")
    // The row's own text, after the unseen copy that measures it on one line
    const box = async (text: string) => (await row.getByText(text, { exact: true }).last().boundingBox())!
    const label = await box("Alerts")
    const one = await box("Messages")
    // One pick fits beside the label
    expect(Math.abs(one.y + one.height / 2 - (label.y + label.height / 2))).toBeLessThan(2)
    await page.getByTestId("alerts-row").click()
    const menu = page.getByTestId("pick-alerts-menu")
    for (const name of ["Mentions", "Reactions", "Calls"]) {
      await menu.getByRole("menuitemcheckbox", { name }).click()
      await expect(menu).toBeVisible()
    }
    await page.keyboard.press("Escape")
    await expect(menu).toHaveCount(0)
    // Read together: the row's press scrolled the screen
    const all = await box("Messages · Mentions · Reactions · Calls")
    const under = await box("Alerts")
    expect(all.y).toBeGreaterThanOrEqual(under.y + under.height - 1)

    await page.getByTestId("look-row").click()
    const look = page.getByTestId("pick-look-menu")
    await look.getByRole("menuitemradio", { name: "Dark" }).click()
    await expect(look).toBeVisible()
    await expect(look.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true")
    await expect(look.getByRole("menuitemradio", { name: "Automatic" })).toHaveAttribute("aria-checked", "false")
    await expect(look.getByText("Text size", { exact: true })).toBeVisible()
    const language = page.getByTestId("pick-look-group-language")
    await expect(language.getByText("English", { exact: true })).toBeVisible()
    await language.click()
    await page.getByRole("menuitemradio", { name: "Français" }).click()
    await expect(page.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "false")
    await page.keyboard.press("Escape")
    if (await look.count()) await page.keyboard.press("Escape")
    await expect(look).toHaveCount(0)
    await expect(page.getByTestId("look-row").getByText("Dark · Default · Français", { exact: true }).last()).toBeVisible()
  })

  test(`a select's sheet picker: its rows are a draft, the confirm applies them and Close leaves the value (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("currency-row").click()
    const sheet = page.getByTestId("pick-currency-sheet")
    await expect(sheet).toBeVisible()
    const confirm = page.getByTestId("pick-currency-confirm")
    await expect(confirm).toBeDisabled()
    await page.getByTestId("pick-currency-option-eur").click()
    // The row checks itself in the draft; the sheet stays open until the confirm
    await expect(page.getByTestId("pick-currency-option-eur")).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByTestId("pick-currency-option-usd")).toHaveAttribute("aria-pressed", "false")
    await expect(confirm).toBeEnabled()
    await confirm.click()
    await expect(sheet).toHaveCount(0)
    await expect(page.getByTestId("currency-row").getByText("Euro", { exact: true })).toBeVisible()

    await page.getByTestId("sheet-row").click()
    const several = page.getByTestId("pick-sheet-sheet")
    await expect(several).toBeVisible()
    await page.getByTestId("pick-sheet-option-calls").click()
    await expect(page.getByTestId("pick-sheet-option-calls")).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByTestId("pick-sheet-option-messages")).toHaveAttribute("aria-pressed", "true")
    // Close leaves the value as it was
    await several.getByRole("button", { name: "Close" }).click()
    await expect(several).toHaveCount(0)
    await expect(page.getByTestId("sheet-row").getByText("Messages", { exact: true })).toBeVisible()
    await page.getByTestId("sheet-row").click()
    await expect(page.getByTestId("pick-sheet-option-calls")).toHaveAttribute("aria-pressed", "false")
    await page.getByTestId("pick-sheet-option-calls").click()
    await page.getByTestId("pick-sheet-confirm").click()
    await expect(several).toHaveCount(0)
    await expect(page.getByTestId("sheet-row").getByText("2 selected", { exact: true })).toBeVisible()
  })
}

for (const scheme of ["light", "dark"] as const) {
  test(`a tinted glass chip draws a faint rim of its own, no white line and no gray bands (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    // iOS 27.2's .glassEffect(.regular.tint(_:)) capsule: white at 25% at its top and bottom edge, gone in 1.3pt, and a
    // 4% lift over 5pt; the plain glass beside it keeps a rim of its own
    const look = (id: string) =>
      page.getByTestId(id).evaluate((element) => {
        const glass = [...element.querySelectorAll("*")].find((node) => getComputedStyle(node).backgroundImage.includes("gradient"))
        const style = glass ? getComputedStyle(glass) : null
        return { shadow: style?.boxShadow ?? "", bands: style?.backgroundImage ?? "" }
      })
    for (const id of ["tint-primary-0", "tint-accent-0"]) {
      const { shadow, bands } = await look(id)
      expect(shadow).toContain("rgba(255, 255, 255, 0.12) 0px 0.67px 0px 0px inset")
      expect(shadow).not.toMatch(/rgb\(255, 255, 255\) 0px 1px/)
      expect([...bands.matchAll(/rgba\(255, 255, 255, ([\d.]+)\)/g)].every((match) => Number(match[1]) <= 0.04)).toBe(true)
    }
    expect((await look("tint-plain-0")).shadow).not.toContain("rgba(255, 255, 255, 0.12) 0px 0.67px 0px 0px inset")
  })
}

/**
 * The plain glass capsule's light, as iOS 27.2 draws a regular `.glass` capsule (ref-app glass-bands, @3x, down its
 * middle): in light a rim of white two pixels deep (over black it lifts 31 levels, which white over the glass cannot
 * follow, so it is held under 225 there), under it next to no sheen (over black 3 levels at 2pt) and a shallow dip of
 * 4 levels at 7-13pt, the fill 5 over the grouped gray and 133 over black, a line 25 below the ground above it and a
 * little darker below; in dark a faint rim (over black 42 levels) and the fill 32 over black (41 here, dark grounds
 * first) and 185 over white
 */
const CAPSULE_LIGHT = {
  light: [
    { row: 0, ground: 255, fill: 253, dip: 249, rim: [250, 255], sheen: 3 },
    { row: 1, ground: 242, fill: 247, dip: 243, rim: [250, 255], sheen: 3, line: [212, 222] },
    { row: 2, ground: 0, fill: 133, dip: 131, rim: [140, 225], sheen: 6 },
  ],
  dark: [
    { row: 0, ground: 255, fill: 186, dip: 183, rim: [188, 215], sheen: 8 },
    { row: 2, ground: 0, fill: 41, dip: 41, rim: [55, 95], sheen: 8 },
  ],
} as const

for (const scheme of ["light", "dark"] as const) {
  test(`a glass capsule is lit as iOS 27.2's: its fill over the ground, a thin rim, no bright sheen (ios, ${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    for (const want of CAPSULE_LIGHT[scheme]) {
      const chip = page.getByTestId(`tint-plain-${want.row}`)
      await chip.scrollIntoViewIfNeeded()
      // Its label out of the way: the column runs down its middle
      await chip.evaluate((element) => element.querySelectorAll<HTMLElement>("*").forEach((node) => (node.style.color = "transparent")))
      const r = (await chip.boundingBox())!
      const x = r.x + r.width / 2
      // The ground above; the line over the top; the rim; 2.5pt in; the dip at 9pt; the fill a little over the middle
      // (Chrome's blur thins toward a glass's foot, Safari's does not); the line under the foot
      const ys = [-4, -1, -0.5, 0.25, 0.5, 2.5, 9, r.height * 0.45, r.height + 0.25, r.height + 0.75]
      const read = async () => (await colorsAt(page, ys.map((dy) => ({ x, y: r.y + dy })))).map((color) => color[0])
      await expect.poll(async () => Math.abs((await read())[7] - want.fill)).toBeLessThanOrEqual(3)
      const [ground, lineA, lineB, rimA, rimB, sheen, dip, fill, footA, footB] = await read()
      expect(ground).toBe(want.ground)
      expect(Math.abs(dip - want.dip)).toBeLessThanOrEqual(3)
      const rim = Math.max(rimA, rimB)
      expect(rim).toBeGreaterThanOrEqual(want.rim[0])
      expect(rim).toBeLessThanOrEqual(want.rim[1])
      // Next to no sheen under the rim: the old 75% white read 207 over black at a point in
      expect(sheen - fill).toBeLessThanOrEqual(want.sheen)
      if ("line" in want) {
        const top = Math.min(lineA, lineB)
        expect(top).toBeGreaterThanOrEqual(want.line[0])
        expect(top).toBeLessThanOrEqual(want.line[1])
        expect(Math.min(footA, footB)).toBeLessThanOrEqual(top + 1)
      }
    }
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`a page's icon stands in place of its dot in the dots' colors, in a row and a column (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    // UIPageControl's indicator image on iOS 27.2: a symbol fitted into 12pt, the dots' spacing on either side, the
    // capsule thicker by as much as the slot passes a dot; Android's `md` the same (the owner's)
    const want = { slot: 12, dot: 8, gap: 8 }
    const mark = (id: string, index: number) => box(page, `${id}-mark-${index}`)
    const [seal, first, second] = await Promise.all([mark("icon-pages", 0), mark("icon-pages", 1), mark("icon-pages", 2)])
    expect(seal.width).toBeCloseTo(want.slot, 1)
    expect(seal.height).toBeCloseTo(want.slot, 1)
    expect(first.width).toBeCloseTo(want.dot, 1)
    expect(first.left - seal.right).toBeCloseTo(want.gap, 1)
    expect(second.left - first.right).toBeCloseTo(want.gap, 1)
    // The icon's colors against the dots': dimmed as a dot away from the current page, in full on it
    const look = (id: string) =>
      page.getByTestId(id).evaluate((control) => {
        const norm = (color: string | null) => {
          const probe = document.createElement("div")
          probe.style.color = color ?? ""
          document.body.appendChild(probe)
          const out = getComputedStyle(probe).color
          probe.remove()
          return out
        }
        const icon = control.querySelector('[data-testid$="-mark-0"]') as HTMLElement
        const [base, over] = [icon.children[0] as Element, icon.children[icon.children.length - 1] as HTMLElement]
        const dot = control.querySelector('[data-testid$="-mark-1"]') as HTMLElement
        const current = [...control.querySelectorAll<HTMLElement>('[data-testid*="-mark-"]')].find((m) => m !== icon && Number(getComputedStyle(m.firstElementChild as HTMLElement).opacity) > 0.99)
        return {
          base: norm(base.querySelector("[fill]")?.getAttribute("fill") ?? null),
          over: norm(over.querySelector("[fill]")?.getAttribute("fill") ?? null),
          shown: Number(getComputedStyle(over).opacity),
          off: getComputedStyle(dot).backgroundColor,
          on: current ? getComputedStyle(current.firstElementChild as HTMLElement).backgroundColor : null,
        }
      })
    const away = await look("icon-pages")
    expect(away.base).toBe(away.off)
    expect(away.over).toBe(away.on)
    expect(away.shown).toBeLessThan(0.01)
    // On its page (Home from the keyboard): the icon in full
    await page.getByTestId("icon-pages").focus()
    await page.keyboard.press("Home")
    await expect.poll(async () => (await look("icon-pages")).shown).toBeGreaterThan(0.99)
    // The capsule round an icon: thicker by what the slot passes a dot
    const capsule = (id: string) => page.getByTestId(id).evaluate((control) => (control.firstElementChild as HTMLElement).getBoundingClientRect().height)
    expect((await capsule("icon-pages-prominent")) - (await capsule("plain-pages-prominent"))).toBeCloseTo(want.slot - want.dot, 1)
    // A column: the icon's slot along it, the dots' spacing after it, the first page current
    const [top, next] = await Promise.all([mark("icon-pages-column", 0), mark("icon-pages-column", 1)])
    expect(top.height).toBeCloseTo(want.slot, 1)
    expect(next.top - top.bottom).toBeCloseTo(want.gap, 1)
    expect((await look("icon-pages-column")).shown).toBeGreaterThan(0.99)
  })
}

for (const scheme of ["light", "dark"] as const) {
  test(`an Android glass chip is the glass of its bar's circles: the card at 80%, a thin rim, a soft shadow by day (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "probes" })
    // Each painted layer of a chip: its fill and its shadow
    const layers = (id: string) =>
      page.getByTestId(id).evaluate((element) =>
        [...element.querySelectorAll<HTMLElement>("*")]
          .map((node) => getComputedStyle(node))
          .filter((style) => style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.boxShadow !== "none")
          .map((style) => ({ fill: style.backgroundColor, shadow: style.boxShadow })),
      )
    // Unselected, on white and on the grouped gray: the bar's glass, its fill at 80% under a 0.55 rim, the shadow 2.33
    // down and 8 soft by day (none at night), no veil of the text color
    for (const id of ["tint-plain-0", "tint-plain-1"]) {
      const painted = await layers(id)
      const glass = painted.find((layer) => layer.shadow.includes("0.55px"))
      expect(glass?.fill).toMatch(/, 0\.8\)$/)
      expect(glass?.shadow.includes("0px 2.33px 8px")).toBe(scheme === "light")
    }
    // A selected one is filled in its color over the same glass
    const chosen = await layers("tint-primary-0")
    expect(chosen.some((layer) => layer.shadow.includes("0.55px"))).toBe(true)
    expect(chosen.some((layer) => /^rgb\(/.test(layer.fill))).toBe(true)
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`a bar's prominent action takes the app's --toolbar-prominent-* (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    // The fill is the button's own or a layer inside it (on iOS the prominent glass: the color at 90% in light, as a
    // standalone prominent button's, since the accent's own color is kept); the glyph takes the prominent color
    const look = await page.getByTestId("prominent-ink").evaluate((button) => {
      const fills = [button, ...button.querySelectorAll("*")].map((node) => getComputedStyle(node).backgroundColor)
      const ink = [...button.querySelectorAll("svg *")].map((node) => getComputedStyle(node).stroke + " " + getComputedStyle(node).fill + " " + getComputedStyle(node).color)
      return { fills, ink: ink.join(" ") }
    })
    expect(look.fills).toContain(platform === "ios" ? "rgba(18, 52, 86, 0.9)" : "rgb(18, 52, 86)")
    expect(look.ink).toContain("rgb(254, 220, 186)")
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`an avatar's initial in the system's face is its semibold, not the page's serif (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const face = await page.getByTestId("avatar-system-face").evaluate((avatar) => {
      const letters = avatar.querySelector("svg text")
      return letters ? { family: getComputedStyle(letters).fontFamily, weight: getComputedStyle(letters).fontWeight } : null
    })
    expect(face).not.toBeNull()
    expect(face!.family).toContain("-apple-system")
    expect(face!.weight).toBe("600")
  })

  test(`a bar over media: Android's system bar protection from the edge to 1.2 times the bar, iOS nothing (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const read = (id: string) =>
      page.getByTestId(id).evaluate((bar) => {
        const box = bar.getBoundingClientRect()
        const layer = [...bar.querySelectorAll("*")].find((node) => getComputedStyle(node).backgroundImage.startsWith("linear-gradient(rgba(0, 0, 0,"))
        if (!layer) return null
        const rect = layer.getBoundingClientRect()
        return { bar: box.height, top: rect.top - box.top, height: rect.height, image: getComputedStyle(layer).backgroundImage }
      })
    const own = await read("media-bar")
    const brand = await read("media-bar-brand")
    if (platform === "ios") {
      expect(own).toBeNull()
      expect(brand).toBeNull()
      return
    }
    expect(own!.top).toBe(0)
    expect(own!.height).toBeCloseTo(own!.bar * 1.2, 1)
    // 50% black at the edge, eased out (half way at the middle) to clear
    expect(own!.image).toMatch(/^linear-gradient\(rgba\(0, 0, 0, 0\.5\) 0%, .*rgba\(0, 0, 0, 0\) 100%\)$/)
    expect(brand!.image).toMatch(/^linear-gradient\(rgba\(0, 0, 0, 0\.6\) 0%/)
  })

  test(`attachments: a composer's tiles, each remove on its corner's arc, the viewer, a gallery (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const radius = platform === "ios" ? 12 : 17
    const state = page.getByTestId("attachment-state")
    const lake = await box(page, "attachment-lake")
    expect([lake.width, lake.height]).toEqual([56, 56])
    expect((await box(page, "attachment-brief")).height).toBe(56)
    // The remove's middle on the center of the tile corner's arc
    const remove = await box(page, "attachment-lake-remove")
    expect(remove.x + remove.width / 2).toBeCloseTo(lake.right - radius, 0)
    expect(remove.y + remove.height / 2).toBeCloseTo(lake.top + radius, 0)
    await expect(page.getByTestId("attachment-brief")).toContainText("Brief.pdf")
    await expect(page.getByTestId("attachment-brief")).toContainText("PDF · 240 KB")
    await expect(page.getByRole("list", { name: "Attached files" }).getByRole("listitem")).toHaveCount(3)

    // A press beside the remove (its box reaches the middle of the tile on Android, 32 round its 18) opens the viewer at
    // its picture; Home, → and Escape
    const beside = { position: { x: 12, y: 44 } }
    await page.getByTestId("attachment-mia-open").click(beside)
    const count = page.getByTestId("attachment-viewer-count")
    await expect(count).toHaveText("2 of 2")
    await expect(state).toHaveText("lake,mia,brief open 1")
    await page.keyboard.press("Home")
    await expect(count).toHaveText("1 of 2")
    await page.keyboard.press("ArrowRight")
    await expect(count).toHaveText("2 of 2")
    await page.keyboard.press("ArrowRight")
    await expect(count).toHaveText("2 of 2")
    await page.keyboard.press("Escape")
    await expect(state).toHaveText("lake,mia,brief closed")
    await page.getByTestId("attachment-lake-open").click(beside)
    await expect(count).toHaveText("1 of 2")
    await page.getByTestId("attachment-viewer-close").click()
    await expect(state).toHaveText("lake,mia,brief closed")

    await page.getByTestId("attachment-brief-remove").click()
    await expect(state).toHaveText("lake,mia closed")

    // A gallery: three square, two to a row; one alone at its shape, up to 240 tall
    const gallery = await box(page, "attachment-gallery")
    const cells = await page.getByTestId("attachment-gallery").evaluate((group) => [...group.children].map((cell) => [cell.getBoundingClientRect().width, cell.getBoundingClientRect().height]))
    const cell = (gallery.width - 4) / 2
    for (const [width, height] of cells) {
      expect(width).toBeCloseTo(cell, 0)
      expect(height).toBeCloseTo(cell, 0)
    }
    const alone = await page.getByTestId("attachment-alone").evaluate((group) => group.children[0].getBoundingClientRect().toJSON() as DOMRect)
    expect(alone.width / alone.height).toBeCloseTo(4 / 3, 2)
    expect(alone.height).toBeLessThanOrEqual(240)
    // Without its size, its shape once it loads: a browser's load event carries it on the image
    await expect
      .poll(() => page.getByTestId("attachment-alone-unsized").evaluate((group) => {
        const tile = group.children[0].getBoundingClientRect()
        return Math.round((tile.width / tile.height) * 100) / 100
      }))
      .toBe(1.33)
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`comment pins: the sharp corner on the spot, tones, the open thread's ring, the others faded, a card on hover (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const screen = await box(page, "pin-box")
    // The sharp corner on the spot: the first two turn at the box's top and right edge
    const spots = { title: [0.3, 0.04, "top-left"], button: [0.94, 0.5, "bottom-right"], list: [0.42, 0.78, "bottom-left"], draft: [0.5, 0.5, "bottom-left"] } as const
    const inner = { left: screen.x + 1, top: screen.y + 1, width: screen.width - 2, height: screen.height - 2 }
    for (const [id, [x, y, corner]] of Object.entries(spots)) {
      const pin = await box(page, `pin-${id}`)
      const spotX = inner.left + x * inner.width
      const spotY = inner.top + y * inner.height
      expect(corner.endsWith("left") ? pin.x : pin.x + pin.width).toBeCloseTo(spotX, 0)
      expect(corner.startsWith("top") ? pin.y : pin.y + pin.height).toBeCloseTo(spotY, 0)
      expect(pin.width).toBeGreaterThanOrEqual(32)
      expect(pin.height).toBe(32)
    }
    // The corner on the spot is square, the rest round
    const radii = await page.getByTestId("pin-button").evaluate((pin) => {
      const look = getComputedStyle(pin)
      return [look.borderTopLeftRadius, look.borderTopRightRadius, look.borderBottomLeftRadius, look.borderBottomRightRadius]
    })
    expect(radii).toEqual(["16px", "16px", "16px", "0px"])
    // Its people overlap by a step (-4), as a design tool's pins: two pictures of 24 and a count, a pin 72 wide
    expect(Math.round((await box(page, "pin-title")).width)).toBe(72)
    // Tones: new in the info fill, read on the surface, resolved muted; the draft a mark
    const fill = (id: string) => page.getByTestId(`pin-${id}`).evaluate((pin) => getComputedStyle(pin).backgroundColor)
    const [fresh, read, resolved] = [await fill("title"), await fill("button"), await fill("list")]
    expect(new Set([fresh, read, resolved]).size).toBe(3)
    expect(read).toBe("rgb(255, 255, 255)")
    await expect(page.getByTestId("pin-draft")).toHaveAttribute("role", "img")
    // The open thread's ring; the others faded
    const ringOf = (id: string) => page.getByTestId(`pin-${id}`).evaluate((pin) => [...pin.querySelectorAll("div")].some((part) => getComputedStyle(part).borderTopWidth === "2px" && getComputedStyle(part).position === "absolute"))
    expect(await ringOf("title")).toBe(true)
    expect(await ringOf("button")).toBe(false)
    const opacity = (id: string) => page.getByTestId(`pin-${id}`).evaluate((pin) => getComputedStyle(pin).opacity)
    expect([await opacity("title"), await opacity("button"), await opacity("list")]).toEqual(["1", "0.5", "0.5"])
    // Hovered, the read pin opens into its card, whole; away, it closes
    await expect(page.getByText("This button reads as a link.")).toHaveCount(0)
    await page.getByTestId("pin-button").hover()
    await expect(page.getByText("This button reads as a link.")).toBeVisible()
    expect(await opacity("button")).toBe("1")
    await page.mouse.move(0, 0)
    await expect(page.getByText("This button reads as a link.")).toHaveCount(0)
    // A card narrower than its people: hovered at its far end, the pin keeps their size, so it stays open under the pointer
    const narrow = await box(page, "pin-narrow")
    await page.mouse.move(narrow.x + narrow.width - 3, narrow.y + narrow.height / 2)
    await expect(page.getByText("Ok", { exact: true })).toBeVisible()
    await page.mouse.move(narrow.x + narrow.width - 2, narrow.y + narrow.height / 2)
    await page.waitForTimeout(200)
    await expect(page.getByText("Ok", { exact: true })).toBeVisible()
    const opened = await box(page, "pin-narrow")
    expect(opened.width).toBeGreaterThanOrEqual(narrow.width - 0.5)
    expect([opened.x, opened.y + opened.height]).toEqual([narrow.x, narrow.y + narrow.height])
    await page.mouse.move(0, 0)
    // A pin held open shows its card without a pointer
    await expect(page.getByText("Held open.")).toBeVisible()
    // In a box with padding the spot is a fraction of the whole box, padding too, as on the web, whichever corner is sharp
    const padded = await box(page, "pin-pad-box")
    const [left, right] = [await box(page, "pin-pad-left"), await box(page, "pin-pad-right")]
    expect(left.x).toBeCloseTo(padded.x + 1 + 0.5 * (padded.width - 2), 0)
    expect(left.y + left.height).toBeCloseTo(padded.y + 1 + 0.5 * (padded.height - 2), 0)
    expect([right.x + right.width, right.y]).toEqual([left.x, left.y + left.height])
    // A caller's stacking holds, open or not
    const stackOf = () => page.getByTestId("pin-pad-left").evaluate((pin) => getComputedStyle(pin.parentElement!.parentElement!).zIndex)
    expect(await stackOf()).toBe("10")
    await page.getByTestId("pin-pad-left").hover()
    await expect(page.getByText("Stacked.")).toBeVisible()
    expect(await stackOf()).toBe("10")
    await page.mouse.move(0, 0)
    // A press opens another thread: the ring moves
    await page.getByTestId("pin-list").click()
    await page.mouse.move(0, 0)
    expect(await ringOf("list")).toBe(true)
    expect(await ringOf("title")).toBe(false)
    expect([await opacity("title"), await opacity("list")]).toEqual(["0.5", "1"])
  })
  test(`a person's gradient goes by their place, in the platform's colors (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("person-gradients").scrollIntoViewIfNeeded()
    const ends = (person: number) => page.getByTestId(`person-gradient-${person}`).locator("stop").evaluateAll((stops) => stops.slice(0, 2).map((stop) => (stop.getAttribute("stop-color") ?? "").toLowerCase()))
    // Red, orange and violet for the first three, red again for the eighth: iOS's lighter top over the color, Android's
    // color over a darker foot
    const expected =
      platform === "ios"
        ? [["#ff885e", "#ff516a"], ["#ffcd6a", "#ffa85c"], ["#82b1ff", "#665fff"]]
        : [["#ff845e", "#d45246"], ["#febb5b", "#f68136"], ["#b694f9", "#6c61df"]]
    expect([await ends(0), await ends(1), await ends(2), await ends(7)]).toEqual([...expected, expected[0]])
    // A brand's ends are its own on either platform, iOS's too
    expect(await page.getByTestId("person-gradient-brand").locator("stop").evaluateAll((stops) => stops.slice(0, 2).map((stop) => (stop.getAttribute("stop-color") ?? "").toLowerCase()))).toEqual(["#ff885e", "#ff516a"])
  })
  test(`a person's avatar in every fill: soft and solid, flat and a gradient, one initial and two (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("avatar-fills").scrollIntoViewIfNeeded()
    const look = (id: string) =>
      page.getByTestId(id).evaluate((avatar) => {
        const parse = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
        const text = avatar.querySelector("text")!
        return {
          fill: parse(getComputedStyle(avatar).backgroundColor),
          stops: [...avatar.querySelectorAll("stop")].slice(0, 2).map((stop) => (stop.getAttribute("stop-color") ?? "").toLowerCase()),
          ink: parse(getComputedStyle(text).fill),
          letters: text.textContent,
          size: parseFloat(text.getAttribute("font-size") ?? getComputedStyle(text).fontSize),
        }
      })
    // Person 2 is green flat and violet as a gradient. Solid: the green deep (#228539) under white
    const solid = await look("avatar-fill-solid")
    expect(solid.fill).toEqual([34, 133, 57])
    expect(solid.ink).toEqual([255, 255, 255])
    expect(solid.letters).toBe("A")
    // A solid gradient: the platform's violet ends under white
    const solidGradient = await look("avatar-fill-solid-gradient")
    expect(solidGradient.stops).toEqual(platform === "ios" ? ["#82b1ff", "#665fff"] : ["#b694f9", "#6c61df"])
    expect(solidGradient.ink).toEqual([255, 255, 255])
    // A soft gradient: a light tint of the same ends under a dark violet ink
    const softGradient = await look("avatar-fill-soft-gradient")
    if (platform === "ios") expect(softGradient.stops).toEqual(["#e8f1ff", "#c8cfff"])
    const channels = (stop: string) => (stop.startsWith("#") ? (stop.slice(1).match(/../g) ?? []).map((hex) => parseInt(hex, 16)) : (stop.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number))
    for (const stop of softGradient.stops) for (const channel of channels(stop)) expect(channel).toBeGreaterThan(170)
    expect(Math.max(...softGradient.ink)).toBeLessThan(140)
    expect(softGradient.ink[2]).toBeGreaterThan(softGradient.ink[1])
    // Soft flat: the green's tint under a dark green
    const soft = await look("avatar-fill-soft")
    expect(soft.fill[1]).toBeGreaterThan(200)
    expect(soft.ink[1]).toBeGreaterThan(soft.ink[0])
    // Two initials: the first and the last word's, at 0.4 of the circle; a single word keeps one at 0.5
    const [two, oneWord, tiny] = await Promise.all(["avatar-fill-two", "avatar-fill-two-one-word", "avatar-fill-2xs"].map(look))
    expect([two.letters, two.size]).toEqual(["AL", 16])
    expect([oneWord.letters, oneWord.size]).toEqual(["A", 20])
    expect([tiny.letters, tiny.size, tiny.ink]).toEqual(["AL", 6.4, [255, 255, 255]])
  })
  test(`mention list: the people over a field as @ is typed, a press putting the name in at the caret, the field keeping the focus (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const note = page.getByTestId("mention-note").locator("textarea")
    await note.scrollIntoViewIfNeeded()
    const people = page.getByTestId("mention-people")
    await note.click()
    // An address's @ opens nothing
    await note.pressSequentially("mail@host ")
    await expect(people).toHaveCount(0)
    // A trigger at a word's start lists the people, named; the query keeps those a word of whose name it begins
    await note.pressSequentially("Hi @")
    await expect(people).toBeVisible()
    await expect(people).toHaveAccessibleName("Suggestions")
    await expect(people.getByRole("option")).toHaveCount(5)
    await note.pressSequentially("b")
    await expect(people.getByRole("option")).toHaveCount(1)
    await expect(people.getByRole("option").first()).toHaveAccessibleName("Ben Ito, Engineering")
    // It stands over the field
    const [list, field] = [await box(page, "mention-people"), await box(page, "mention-note")]
    expect(list.y + list.height).toBeLessThanOrEqual(field.y)
    // A press puts the name in place of the trigger and the query, the caret after it, the focus in the field
    await page.getByTestId("mention-people-option-0").click()
    await expect(note).toHaveValue("mail@host Hi @Ben Ito ")
    await expect(people).toHaveCount(0)
    await expect(page.getByTestId("mention-taken")).toHaveText("Taken ben")
    expect(await note.evaluate((one: HTMLTextAreaElement) => [document.activeElement === one, one.selectionStart])).toEqual([true, 22])
    // The other trigger opens its own list; ↓ and ↩ take the second, the return putting in no line
    await note.pressSequentially("#")
    const channels = page.getByTestId("mention-channels")
    await expect(channels).toHaveAccessibleName("Channels")
    await note.press("ArrowDown")
    await note.press("Enter")
    await expect(note).toHaveValue("mail@host Hi @Ben Ito #launch ")
    await expect(channels).toHaveCount(0)
    // Esc closes the list and leaves the text as it is
    await note.pressSequentially("@")
    await expect(people).toBeVisible()
    await note.press("Escape")
    await expect(people).toHaveCount(0)
    await expect(note).toHaveValue("mail@host Hi @Ben Ito #launch @")
    // Over a composer the list stands over its field, within it; ↩ takes an option and sends nothing
    const input = page.getByTestId("mention-composer-input")
    await input.scrollIntoViewIfNeeded()
    await input.click()
    await input.pressSequentially("@ch")
    await expect(page.getByTestId("mention-composer-list")).toBeVisible()
    const [over, composerField] = [await box(page, "mention-composer-list"), await box(page, "mention-composer-input")]
    expect(over.y + over.height).toBeLessThanOrEqual(composerField.y)
    await input.press("Enter")
    await expect(input).toHaveValue("@Chloé Martin ")
    await expect(page.getByTestId("mention-sent")).toHaveText("Sent 0")
  })
  test(`mention list over a field in a list's card: over the rows above it, the field where it was, its rows a list's (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const field = page.getByTestId("mention-card-field").locator("textarea")
    await field.scrollIntoViewIfNeeded()
    await field.click()
    const before = await box(page, "mention-card-field")
    await field.pressSequentially("@")
    const list = page.getByTestId("mention-card")
    await expect(list).toBeVisible()
    // The field stays where it was; the list stands on its top, over the rows above it
    const [after, panel] = [await box(page, "mention-card-field"), await box(page, "mention-card")]
    expect(Math.abs(after.y - before.y)).toBeLessThan(0.5)
    expect(panel.y + panel.height).toBeLessThanOrEqual(after.y)
    // Not cut at the card's edge: its top, over the list's header, is the list's own
    const seen = await list.evaluate((node) => {
      const r = node.getBoundingClientRect()
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + 6)
      return node.contains(at)
    })
    expect(seen).toBe(true)
    // Its rows a list's, a name and its line under it: 54 on iOS (6 over and under), Material's 56 on Android
    expect(Math.round((await box(page, "mention-card-option-0")).height)).toBe(platform === "ios" ? 54 : 56)
    await page.getByTestId("mention-card-option-1").click()
    await expect(field).toHaveValue("@Ben Ito ")
    await expect(list).toHaveCount(0)
  })
  test(`a reply's Composer in a MentionList in a sheet's footer stands by its own measures, as alone (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("open-mention-sheet").scrollIntoViewIfNeeded()
    await page.getByTestId("open-mention-sheet").click()
    const composer = page.getByTestId("mention-sheet-composer")
    await expect(composer).toBeVisible()
    await page.waitForTimeout(600)
    // The footer is bare: the composer runs the sheet's width, its own sides inside it
    const width = await composer.evaluate((node) => {
      let sheet: HTMLElement | null = node as HTMLElement
      while (sheet && sheet.getAttribute("data-testid") !== "mention-sheet") sheet = sheet.parentElement
      const panel = sheet!.getBoundingClientRect()
      return { composer: node.getBoundingClientRect().width, sheet: panel.width }
    })
    expect(Math.abs(width.composer - width.sheet)).toBeLessThan(1)
  })
  test(`a held row's lifted copy: its card as tall as the copy, at the row's top, no separator in it (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const row = page.getByTestId("lift-row")
    await row.scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    const rowBox = await box(page, "lift-row")
    await row.click({ button: "right" })
    await expect(page.getByRole("menu")).toBeVisible()
    await page.waitForTimeout(600)
    const copies = await page.getByTestId("lift-row").count()
    if (platform === "android" && copies < 2) return
    expect(copies).toBe(2)
    const lifted = await page.getByTestId("lift-row").nth(1).evaluate((copy: HTMLElement) => {
      const card = copy.parentElement!.parentElement!
      const hairlines = [...card.querySelectorAll<HTMLElement>("*")].filter((node) => {
        const style = getComputedStyle(node)
        return style.position === "absolute" && node.getBoundingClientRect().height > 0 && node.getBoundingClientRect().height <= 1 && style.backgroundColor !== "rgba(0, 0, 0, 0)"
      })
      const [c, k] = [card.getBoundingClientRect(), copy.getBoundingClientRect()]
      // A preview wider than the screen less 16 a side is drawn smaller about its middle
      const scale = new DOMMatrix(getComputedStyle(card).transform).a
      return { cardTop: c.top, cardHeight: card.offsetHeight, copyHeight: copy.offsetHeight, hairlines: hairlines.length, scale, seenHeight: c.height, k: k.height }
    })
    expect(lifted.hairlines).toBe(0)
    expect(Math.abs(lifted.cardHeight - lifted.copyHeight)).toBeLessThan(0.5)
    // Without its chevron the copy's words take a line fewer on iOS: the card leaves no room at its foot
    if (platform === "ios") expect(rowBox.height - lifted.copyHeight).toBeGreaterThan(15)
    // At the row's top as it is seen, the copy's words where the row's were
    expect(Math.abs(lifted.cardTop - (rowBox.y + (rowBox.height * (1 - lifted.scale)) / 2))).toBeLessThan(0.5)
    // The menu 16 under the card, or over it
    const menu = (await page.getByRole("menu").boundingBox())!
    const under = menu.y - (lifted.cardTop + lifted.seenHeight)
    const over = lifted.cardTop - (menu.y + menu.height)
    expect(Math.min(Math.abs(under - 16), Math.abs(over - 16))).toBeLessThan(1)
  })
  test(`a message row: the name semibold and when after it, the words in full under them, the picture and the More on the head's line (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const row = page.getByTestId("msg-row")
    await row.scrollIntoViewIfNeeded()
    const look = await row.evaluate((element: HTMLElement) => {
      const texts = [...element.querySelectorAll<HTMLElement>("div[dir], span, div")].filter((node) => node.childElementCount === 0 && node.textContent)
      const of = (words: string) => texts.find((node) => node.textContent!.startsWith(words))!
      const [name, when, said] = [of("Ada Lovelace"), of("2m"), of("The title wraps")]
      const top = element.getBoundingClientRect().top
      // The More's dots: the drawing furthest to the end
      const dots = [...element.querySelectorAll("svg")].map((svg) => svg.getBoundingClientRect()).sort((a, b) => b.right - a.right)[0]
      const head = name.getBoundingClientRect()
      return {
        nameWeight: `${getComputedStyle(name).fontFamily} ${getComputedStyle(name).fontWeight}`,
        saidWeight: `${getComputedStyle(said).fontFamily} ${getComputedStyle(said).fontWeight}`,
        whenColor: getComputedStyle(when).color,
        saidColor: getComputedStyle(said).color,
        nameColor: getComputedStyle(name).color,
        saidLines: Math.round(said.getBoundingClientRect().height / parseFloat(getComputedStyle(said).lineHeight)),
        whenAfter: when.getBoundingClientRect().left - head.right,
        headTop: head.top - top,
        avatarTop: (element.querySelector('[data-testid="msg-avatar"]') as HTMLElement).getBoundingClientRect().top - top,
        dotsMiddle: dots.top + dots.height / 2 - (head.top + head.height / 2),
        saidUnder: said.getBoundingClientRect().top - head.bottom,
        reactionUnder: (element.querySelector('[data-testid="msg-reaction"]') as HTMLElement).getBoundingClientRect().top - said.getBoundingClientRect().bottom,
      }
    })
    const padding = platform === "ios" ? 10 : 12
    // The gallery's faces carry their weights: semibold on iOS, Material's medium on Android, the words regular
    expect(look.nameWeight.split(" ")[0]).toBe(platform === "ios" ? "Inter_600SemiBold" : "Inter_500Medium")
    expect(look.saidWeight.split(" ")[0]).toBe("Inter_400Regular")
    // The words in the name's ink, at full length; when in the secondary label after the name
    expect(look.saidColor).toBe(look.nameColor)
    expect(look.whenColor).not.toBe(look.nameColor)
    expect(look.saidLines).toBeGreaterThan(1)
    expect(look.whenAfter).toBeCloseTo(6, 0)
    // The picture and the text from the row's top, the More on the head's line
    expect(look.headTop).toBeCloseTo(padding, 0)
    expect(look.avatarTop).toBeCloseTo(padding, 0)
    expect(Math.abs(look.dotsMiddle)).toBeLessThan(1)
    expect(look.saidUnder).toBeCloseTo(0, 0)
    expect(look.reactionUnder).toBeCloseTo(8, 0)
    // The row's press opens its menu
    await row.click({ position: { x: 100, y: 20 } })
    await expect(page.getByRole("menu")).toBeVisible()
    await page.getByRole("menuitem", { name: "Edit" }).click()
    await expect(page.getByTestId("msg-said")).toHaveText("Edit")
    // The More after a row's pictures, both on the head's line
    const [pictures, rowBox] = [await box(page, "msg-pictures"), await box(page, "msg-row-pictures")]
    const dots = await page.getByTestId("msg-row-pictures").evaluate((element) => {
      const svgs = [...element.querySelectorAll("svg")]
      return svgs[svgs.length - 1].getBoundingClientRect().toJSON() as DOMRect
    })
    expect(dots.left).toBeGreaterThan(pictures.right)
    expect(Math.abs(dots.top + dots.height / 2 - (pictures.top + pictures.height / 2))).toBeLessThan(1)
    expect(pictures.top - rowBox.top).toBeLessThan(padding)
  })
  test(`a message row's pictures keep its words clear, its reactions are buttons of their own, and its selection circle shows (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("msg-row-select").scrollIntoViewIfNeeded()
    // The words start under what overhangs the head's line: a 32 picture centred on a 20 line
    const pictures = await box(page, "msg-pictures")
    const said = await page.getByTestId("msg-row-pictures").evaluate((row) => [...row.querySelectorAll<HTMLElement>("div, span")].find((node) => node.childElementCount === 0 && node.textContent === "Two pictures of it.")!.getBoundingClientRect().toJSON() as DOMRect)
    expect(said.top).toBeGreaterThanOrEqual(pictures.bottom - 0.5)
    // A row with reactions under its words is two elements: the row's button, and the reactions beside it, not in it
    const nested = await page.getByTestId("msg-reaction").evaluate((chip) => chip.parentElement!.closest("button, [role=button]") != null)
    expect(nested).toBe(false)
    await expect(page.getByTestId("msg-row")).not.toHaveAttribute("role", "button")
    await expect(page.getByTestId("msg-row").getByRole("button", { name: /^Ada Lovelace/ })).toHaveCount(1)
    // A message row's selection: iOS's circle before the picture at the row's middle, Android's box at its end
    const row = page.getByTestId("msg-row-select")
    const box_ = await row.boundingBox()
    const check = row.getByRole("checkbox", { name: /Chloé Martin/ })
    await expect(check).toHaveAttribute("aria-checked", "false")
    const circle = (await check.boundingBox())!
    if (platform === "ios") {
      expect(Math.abs(circle.y + circle.height / 2 - (box_!.y + box_!.height / 2))).toBeLessThan(1)
      expect(circle.x + circle.width).toBeLessThan((await box(page, "msg-select-avatar")).left)
    } else expect(circle.x).toBeGreaterThan(box_!.x + box_!.width / 2)
    await row.click({ position: { x: box_!.width / 2, y: 12 } })
    await expect(check).toHaveAttribute("aria-checked", "true")
  })
  test(`an unread row: iOS's dot in the margin on its first line, Android's label semibold and a dot at its end; named unread (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("unread-row").scrollIntoViewIfNeeded()
    const size = platform === "ios" ? 10 : 8
    const read = (id: string) =>
      page.getByTestId(id).evaluate((row: HTMLElement, size: number) => {
        const box = row.getBoundingClientRect()
        const dots = [...row.querySelectorAll<HTMLElement>("div")].filter((node) => {
          const one = node.getBoundingClientRect()
          return Math.abs(one.width - size) < 0.1 && Math.abs(one.height - size) < 0.1 && getComputedStyle(node).borderTopLeftRadius === `${size / 2}px` && node.childElementCount === 0
        })
        const label = [...row.querySelectorAll<HTMLElement>("div, span")].find((node) => node.childElementCount === 0 && /^(Ada Lovelace|Ben Ito|Chloé Martin|Dev Patel)$/.test(node.textContent ?? ""))!
        const line = parseFloat(getComputedStyle(label).lineHeight)
        const words = label.getBoundingClientRect()
        const dot = dots[0]?.getBoundingClientRect()
        return {
          dots: dots.length,
          x: dot ? dot.left + dot.width / 2 - box.left : null,
          fromLine: dot ? dot.top + dot.height / 2 - (words.top + line / 2) : null,
          endGap: dot ? box.right - dot.right : null,
          face: getComputedStyle(label).fontFamily,
          name: row.getAttribute("aria-label"),
        }
      }, size)
    const [first, short, done, message] = [await read("unread-row"), await read("unread-row-short"), await read("read-row"), await read("unread-message")]
    expect(done.dots).toBe(0)
    expect(first.name).toBe("Unread, Ada Lovelace")
    expect(done.name).toBe("Chloé Martin")
    for (const row of [first, short, message]) expect(row.dots).toBe(1)
    if (platform === "ios") {
      // In the 20 of margin before the picture or the text, centred on the first line
      for (const row of [first, short, message]) {
        expect(row.x).toBeCloseTo(10, 0)
        expect(Math.abs(row.fromLine!)).toBeLessThan(0.75)
      }
      expect(first.face).toBe(done.face)
    } else {
      // Gmail's: the label semibold, the dot at the row's end
      expect(first.face).toBe("Inter_600SemiBold")
      expect(done.face).toBe("Inter_400Regular")
      expect(message.face).toBe("Inter_600SemiBold")
      expect(short.endGap).toBeGreaterThan(0)
      expect(short.endGap).toBeLessThan(80)
    }
  })
  test(`an unread row says so where a screen reader stops: its control, or its words; a row turning unread shows its dot (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("unread-later").scrollIntoViewIfNeeded()
    // A message row's box to tick is still the row's control: named by the row, unread first, and a press on the row ticks it
    const row = page.getByTestId("unread-message-check")
    const box = row.getByRole("checkbox", { name: "Unread, Fay Ng" })
    await expect(box).toHaveAttribute("aria-checked", "false")
    const frame = (await row.boundingBox())!
    await row.click({ position: { x: frame.width / 2, y: 12 } })
    await expect(box).toHaveAttribute("aria-checked", "true")
    // A taller control there (a box with its own label and description) keeps the message's words under it clear of it
    const tall = page.getByTestId("message-tall-check")
    const bottom = (await tall.getByText("Pinned on top", { exact: true }).boundingBox())!
    const words = (await tall.getByText("Words that stay clear of the box.", { exact: true }).boundingBox())!
    expect(words.y).toBeGreaterThanOrEqual(bottom.y + bottom.height - 1)
    // A selection circle takes the row's focus, and says unread
    await expect(page.getByTestId("unread-select").getByRole("checkbox", { name: "Unread, Gil Roy" })).toHaveCount(1)
    // A row that only shows reads the word before its own, unseen
    const word = page.getByTestId("unread-still").getByText("Unread", { exact: true })
    await expect(word).toHaveCount(1)
    const seen = await word.evaluate((node) => ({ color: getComputedStyle(node).color, width: node.getBoundingClientRect().width }))
    expect(seen.color).toBe("rgba(0, 0, 0, 0)")
    expect(seen.width).toBeLessThanOrEqual(1)
    // A row that turns unread: its dot shows at once, on its label's line (iOS), or at its end (Android)
    const size = platform === "ios" ? 10 : 8
    const dot = () =>
      page.getByTestId("unread-later").evaluate((node: HTMLElement, size: number) => {
        const one = [...node.querySelectorAll<HTMLElement>("div")].find((each) => {
          const r = each.getBoundingClientRect()
          return Math.abs(r.width - size) < 0.1 && Math.abs(r.height - size) < 0.1 && getComputedStyle(each).borderTopLeftRadius === `${size / 2}px` && each.childElementCount === 0
        })
        return one ? getComputedStyle(one).opacity : null
      }, size)
    expect(await dot()).toBeNull()
    await page.getByTestId("unread-later-on").click()
    await expect.poll(dot).toBe("1")
    await expect(page.getByTestId("unread-later")).toHaveAttribute("aria-label", "Unread, Eve Adams, 1h")
  })
  test(`a plain list stands across the screen with no card, its text and header at the margin and its hairlines to the edge; inset keeps the card (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("plain-list").scrollIntoViewIfNeeded()
    const read = (id: string) =>
      page.getByTestId(id).evaluate((root: HTMLElement) => {
        const frame = root.getBoundingClientRect()
        const list = root.querySelector<HTMLElement>("[role=list]")!
        // The card: the list itself on iOS, round its header and rows on Android
        const style = getComputedStyle([list, list.parentElement!].find((node) => getComputedStyle(node).borderTopLeftRadius !== "0px") ?? list)
        const leaf = (text: string) => [...root.querySelectorAll<HTMLElement>("div, span")].find((node) => node.childElementCount === 0 && node.textContent === text)
        const from = (text: string) => (leaf(text) ? leaf(text)!.getBoundingClientRect().left - frame.left : null)
        // The hairline under a row: a line a pixel or less tall in the separator's gray
        const lines = [...list.querySelectorAll<HTMLElement>("div")]
          .filter((node) => node.getBoundingClientRect().height > 0 && node.getBoundingClientRect().height <= 1 && node.childElementCount === 0)
          .map((node) => ({ left: node.getBoundingClientRect().left - frame.left, right: frame.right - node.getBoundingClientRect().right }))
        return { fill: style.backgroundColor, radius: style.borderTopLeftRadius, width: list.getBoundingClientRect().width - frame.width, lines, from }
      })
    const plain = await read("plain-list")
    const texts = await page.getByTestId("plain-list").evaluate((root: HTMLElement) => {
      const frame = root.getBoundingClientRect()
      // Where the words start: the text's box and its own padding (a footer pads its text)
      const at = (text: string) => {
        const node = [...root.querySelectorAll<HTMLElement>("*")].find((each) => each.childElementCount === 0 && each.textContent === text)!
        return node.getBoundingClientRect().left + parseFloat(getComputedStyle(node).paddingLeft) - frame.left
      }
      return { header: at("Today"), ben: at("Ben Ito"), load: at("Load earlier"), footer: at("Three comments") }
    })
    const inset = await read("inset-list")
    if (platform === "ios") {
      // No card: the screen's own background, square, as wide as the list
      expect(plain.fill).toBe("rgba(0, 0, 0, 0)")
      expect(plain.radius).toBe("0px")
      expect(plain.width).toBeCloseTo(0, 0)
      // The text, a button row's words, the header and the footer at the screen's margin, 16
      for (const at of [texts.header, texts.ben, texts.load, texts.footer]) expect(at).toBeCloseTo(16, 0)
      // Three hairlines, from the text to the screen's edge, the button row's too
      expect(plain.lines.length).toBe(3)
      for (const line of plain.lines) expect(line.right).toBeCloseTo(0, 0)
      for (const line of plain.lines.slice(1)) expect(line.left).toBeCloseTo(16, 0)
      // Inset: today's card in the plain secondary gray, 26 round, its text 20 in
      expect(inset.fill).not.toBe("rgba(0, 0, 0, 0)")
      expect(inset.radius).toBe("26px")
    } else {
      // Android's plain list: no card, its text 20 in; inset a 16dp card
      expect(plain.radius).toBe("0px")
      expect(texts.ben).toBeCloseTo(20, 0)
      expect(texts.load).toBeCloseTo(20, 0)
      expect(inset.radius).toBe("16px")
    }
  })
  // A plain list in a sheet runs out to the sheet's sides by itself, its rows' own inset setting their words in (a
  // teammate's); a grouped list keeps the sheet's side, a plain one in a card keeps to the card, and a sheet that sets its
  // own sides gives its list those. useSheetInset reads the side
  test(`a plain list in a sheet runs out to the sheet's sides; useSheetInset tells the side (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").evaluate((node: HTMLElement) => node.click())
    const side = platform === "ios" ? 20 : 12
    const rect = (id: string) => page.getByTestId(id).evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
    const read = async () => {
      const frame = await page.getByTestId("plain-sheet").getByRole("dialog").evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      const [plain, grouped, card, carded] = await Promise.all(["plain-sheet-list", "plain-sheet-grouped", "plain-sheet-card", "plain-sheet-carded"].map(rect))
      const ben = await page.getByTestId("plain-sheet-row-2").evaluate((row) => [...row.querySelectorAll<HTMLElement>("*")].find((node) => node.childElementCount === 0 && node.textContent === "Ben Ito")!.getBoundingClientRect().left)
      // The hairline under the first row: a line a pixel or less tall
      const line = await page.getByTestId("plain-sheet-list").evaluate((root) =>
        [...root.querySelectorAll<HTMLElement>("div")].map((node) => node.getBoundingClientRect()).find((box) => box.height > 0 && box.height <= 1)?.right ?? null,
      )
      return { frame, plain, grouped, card, carded, ben, line, inset: await page.getByTestId("plain-sheet-inset").textContent(), side: await page.getByTestId("plain-sheet-side").textContent() }
    }
    await page.getByTestId("open-plain-sheet").evaluate((node: HTMLElement) => node.click())
    await expect(page.getByTestId("plain-sheet-row-2")).toBeVisible()
    await page.waitForTimeout(800)
    const sheet = await read()
    expect(sheet.inset).toBe(`${side} ${side}`)
    // The sheet's own side, and Android's side token read with no fallback (iOS has none)
    const own = `${side} ${platform === "ios" ? 0 : 12}`
    expect(sheet.side).toBe(own)
    // The plain list from side to side, its words at its rows' inset (iOS's 16, Android's 20) and its lines to the edge
    expect(sheet.plain.left - sheet.frame.left).toBeCloseTo(0, 0)
    expect(sheet.frame.right - sheet.plain.right).toBeCloseTo(0, 0)
    expect(sheet.ben - sheet.frame.left).toBeCloseTo(platform === "ios" ? 16 : 20, 0)
    if (platform === "ios") expect(sheet.frame.right - sheet.line!).toBeCloseTo(0, 0)
    // The grouped list keeps the sheet's side; the plain one in a card keeps to the card
    expect(sheet.grouped.left - sheet.frame.left).toBeCloseTo(side, 0)
    expect(sheet.frame.right - sheet.grouped.right).toBeCloseTo(side, 0)
    expect(sheet.carded.left).toBeGreaterThanOrEqual(sheet.card.left - 0.5)
    expect(sheet.carded.right).toBeLessThanOrEqual(sheet.card.right + 0.5)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("plain-sheet-row-2")).toHaveCount(0)
    // The sheet's sides set to 0 by its contentStyle: nothing to run out by
    await page.getByTestId("open-plain-sheet-bare").evaluate((node: HTMLElement) => node.click())
    await expect(page.getByTestId("plain-sheet-row-2")).toBeVisible()
    await page.waitForTimeout(800)
    const bare = await read()
    expect(bare.inset).toBe("0 0")
    // Its own side still the sheet's: content that takes the sides off sets its parts in by it
    expect(bare.side).toBe(own)
    expect(bare.plain.left - bare.frame.left).toBeCloseTo(0, 0)
    expect(bare.frame.right - bare.plain.right).toBeCloseTo(0, 0)
    expect(bare.grouped.left - bare.frame.left).toBeCloseTo(0, 0)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("plain-sheet-row-2")).toHaveCount(0)
    // A share of the sheet's width, as the layout reads it
    await page.getByTestId("open-plain-sheet-share").evaluate((node: HTMLElement) => node.click())
    await expect(page.getByTestId("plain-sheet-row-2")).toBeVisible()
    await page.waitForTimeout(800)
    const share = await read()
    const [start, end] = share.inset!.split(" ").map(Number)
    expect(start).toBeCloseTo(share.frame.width / 10, 0)
    expect(end).toBeCloseTo(share.frame.width / 10, 0)
    expect(share.grouped.left - share.frame.left).toBeCloseTo(start, 0)
    expect(share.plain.left - share.frame.left).toBeCloseTo(0, 0)
    expect(share.frame.right - share.plain.right).toBeCloseTo(0, 0)
    // Codex on 0.193.0: an app's `padding` leaves the sheet's own side, which is more particular; `paddingInline` 0 takes it off
    for (const [id, inset, grouped] of [
      ["open-plain-sheet-padding", `${side} ${side}`, side],
      ["open-plain-sheet-inline", "0 0", 0],
    ] as const) {
      await page.keyboard.press("Escape")
      await expect(page.getByTestId("plain-sheet-row-2")).toHaveCount(0)
      await page.getByTestId(id).evaluate((node: HTMLElement) => node.click())
      await expect(page.getByTestId("plain-sheet-row-2")).toBeVisible()
      await page.waitForTimeout(800)
      const now = await read()
      expect(now.inset).toBe(inset)
      expect(now.grouped.left - now.frame.left).toBeCloseTo(grouped, 0)
      expect(now.plain.left - now.frame.left).toBeCloseTo(0, 0)
      expect(now.frame.right - now.plain.right).toBeCloseTo(0, 0)
    }
  })
  test(`a large sheet whose top meets the window's draws its top corners square, round to square on its way up; over a status bar they stay round (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const corners = (name: string) => page.getByRole("dialog", { name }).evaluate((sheet) => [getComputedStyle(sheet).borderTopLeftRadius, getComputedStyle(sheet).borderTopRightRadius, Math.round(sheet.getBoundingClientRect().top)])
    const round = platform === "ios" ? "38px" : "24px"
    // Over a status bar's room: round, as before
    await page.getByTestId("open-edge-sheet-47").scrollIntoViewIfNeeded()
    await page.getByTestId("open-edge-sheet-47").click()
    await page.waitForTimeout(900)
    expect(await corners("Comments 47")).toEqual([round, round, 47])
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog", { name: "Comments 47" })).toHaveCount(0)
    // At the window's top: round while it comes up, square at its place
    await page.getByTestId("open-edge-sheet-0").click()
    const seen: string[] = []
    for (let frame = 0; frame < 40; frame++) {
      const now = await page.getByRole("dialog", { name: "Comments 0" }).evaluate((sheet) => getComputedStyle(sheet).borderTopLeftRadius).catch(() => null)
      if (now) seen.push(now)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(600)
    expect(await corners("Comments 0")).toEqual(["0px", "0px", 0])
    expect(seen).toContain(round)
    // Between the two on the way: neither all round nor all square
    expect(seen.some((radius) => radius !== round && radius !== "0px")).toBe(true)
  })
  test(`a composer's add off alone: drawn off in its place, the field keeping its width, a press taking nothing (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const add = page.getByTestId("add-off-add")
    await add.scrollIntoViewIfNeeded()
    await add.click()
    await expect(page.getByTestId("add-off-added")).toHaveText("Added 1")
    const field = async () => {
      const one = await page.getByTestId("add-off-input").boundingBox()
      return [Math.round(one!.x), Math.round(one!.width)]
    }
    const before = [await box(page, "add-off-add"), await field()]
    await page.getByTestId("add-off-toggle").click()
    await expect(add).toHaveAttribute("aria-disabled", "true")
    expect([await box(page, "add-off-add"), await field()]).toEqual(before)
    await add.click({ force: true })
    await expect(page.getByTestId("add-off-added")).toHaveText("Added 1")
    await page.getByTestId("add-off-toggle").click()
    await expect(add).not.toHaveAttribute("aria-disabled", "true")
  })
  test(`mention list: the room a field has, a disabled composer, held keys, a field left, the keys' option in view and named (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    // A field that takes 12 at most gets what fits of the name
    const short = page.getByTestId("mention-short").locator("input")
    await short.scrollIntoViewIfNeeded()
    await short.click()
    await short.pressSequentially("@a")
    await page.getByTestId("mention-short-list-option-0").click()
    await expect(short).toHaveValue("@Ada Lovelac")
    // The field names the list and the option the keys are on
    const note = page.getByTestId("mention-note").locator("textarea")
    const people = page.getByTestId("mention-people")
    await note.click()
    await note.pressSequentially("@")
    await expect(people).toBeVisible()
    const named = async () => {
      const [controls, activeOption, expanded] = await note.evaluate((one) => [one.getAttribute("aria-controls"), one.getAttribute("aria-activedescendant"), one.getAttribute("aria-expanded")])
      const list = await people.getAttribute("id")
      const option = activeOption ? await page.locator(`[id="${activeOption}"]`).getAttribute("data-testid") : null
      return [controls === list, option, expanded]
    }
    expect(await named()).toEqual([true, "mention-people-option-0", "true"])
    // ↓ to the fifth, past the four and a half shown: the list scrolls to it
    for (let at = 0; at < 4; at++) await note.press("ArrowDown")
    expect(await named()).toEqual([true, "mention-people-option-4", "true"])
    const [list, last] = [await box(page, "mention-people"), await box(page, "mention-people-option-4")]
    expect(last.y + last.height).toBeLessThanOrEqual(list.y + list.height + 0.5)
    expect(last.y).toBeGreaterThanOrEqual(list.y - 0.5)
    // ⇧↩ is a new line, no option taken
    await note.press("Shift+Enter")
    await expect(note).toHaveValue("@\n")
    await expect(people).toHaveCount(0)
    expect(await note.getAttribute("aria-expanded")).toBe("false")
    // Left, the field's list goes
    await note.pressSequentially("@")
    await expect(people).toBeVisible()
    await page.getByTestId("mention-taken").click()
    await expect(people).toHaveCount(0)
    // A composer disabled with its list open: the list goes and nothing reaches its text
    const input = page.getByTestId("mention-composer-input")
    await input.scrollIntoViewIfNeeded()
    await input.click()
    await input.pressSequentially("@a")
    await expect(page.getByTestId("mention-composer-list")).toBeVisible()
    await page.getByTestId("mention-composer-lock").evaluate((button: HTMLElement) => button.click())
    await expect(page.getByTestId("mention-composer-list")).toHaveCount(0)
    await expect(input).toHaveValue("@a")
  })
  test(`reaction chips: the count a messenger's, one's own in the accent, a press toggling it, who gave it held (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    const thumbs = page.getByTestId("reaction-👍")
    await thumbs.scrollIntoViewIfNeeded()
    // Each emoji with its count, the long one as a messenger prints it; named with who gave it
    await expect(thumbs).toHaveAccessibleName("👍 3: Ada, Ben, You")
    await expect(page.getByTestId("reaction-🔥")).toHaveAccessibleName("🔥 1: Chloé")
    await expect(page.getByTestId("reaction-🎉")).toHaveAccessibleName("🎉 1.2K")
    await expect(page.getByTestId("reaction-add")).toHaveAccessibleName("Add reaction")
    // One's own pressed, in the accent; the others not
    await expect(thumbs).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByTestId("reaction-🔥")).toHaveAttribute("aria-pressed", "false")
    const fill = (id: string) => page.getByTestId(id).evaluate((chip) => getComputedStyle(chip).backgroundColor)
    expect(await fill("reaction-👍")).not.toBe(await fill("reaction-🔥"))
    // The chips stand in one row, the group's gap apart, all as tall
    const [a, b] = [await box(page, "reaction-👍"), await box(page, "reaction-🔥")]
    expect(b.y).toBeCloseTo(a.y, 0)
    expect(b.x - (a.x + a.width)).toBeCloseTo(4, 0)
    expect(b.height).toBe(a.height)
    // (Android's: Telegram's 26)
    expect(a.height).toBe(platform === "android" ? 26 : 28)
    // A press gives one's own or takes it back
    await page.getByTestId("reaction-🔥").click()
    await expect(page.getByTestId("reaction-🔥")).toHaveAccessibleName("🔥 2: Chloé, You")
    await expect(page.getByTestId("reaction-🔥")).toHaveAttribute("aria-pressed", "true")
    await thumbs.click()
    await expect(thumbs).toHaveAccessibleName("👍 2: Ada, Ben")
    await expect(thumbs).toHaveAttribute("aria-pressed", "false")
    // Held, it shows who gave it (the tooltip, after the chip's hidden description), and the press does not toggle it
    const tip = page.getByText("Chloé, You", { exact: true }).last()
    const chip = await box(page, "reaction-🔥")
    await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(900)
    await page.mouse.up()
    await expect(tip).toBeVisible()
    await expect(page.getByTestId("reaction-🔥")).toHaveAttribute("aria-pressed", "true")
    // A chip with no one to show takes a held press as a press: no tooltip's long press holds it back
    await expect(tip).toBeHidden()
    const party = await box(page, "reaction-🎉")
    await page.mouse.move(party.x + party.width / 2, party.y + party.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(900)
    await page.mouse.up()
    await expect(page.getByTestId("reaction-🎉")).toHaveAttribute("aria-pressed", "true")
  })

}

/** A sheet's page, frame by frame from the next frame for `ms`: its offset from the sheet's left, its opacity, and where each confirm stands. */
const sampleSheetPage = (page: Page, ms = 700) =>
  page.evaluate(
    (ms) =>
      new Promise<{ t: number; offset: number | null; opacity: number | null; confirms: { left: number; seen: number; inPage: boolean }[] }[]>((resolve) => {
        const frames: { t: number; offset: number | null; opacity: number | null; confirms: { left: number; seen: number; inPage: boolean }[] }[] = []
        const start = performance.now()
        const left = (id: string, from: number) => {
          const element = document.querySelector(`[data-testid="${id}"]`)
          return element ? element.getBoundingClientRect().left - from : null
        }
        // How much of an element shows: its opacity and its ancestors'
        const seen = (element: Element) => {
          let opacity = 1
          for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
          return opacity
        }
        const tick = () => {
          const sheet = document.querySelector('[role="dialog"]')!.getBoundingClientRect()
          const layer = document.querySelector('[data-testid="paged-page"]')
          frames.push({
            t: performance.now() - start,
            offset: left("paged-page", sheet.left),
            opacity: layer ? Number(getComputedStyle(layer).opacity) : null,
            // Every confirm drawn (each screen's own and the copies over a move): where it is, how much of it shows, and
            // whether it stands in the moving page, under its clip
            confirms: [...document.querySelectorAll('[data-testid="paged-confirm"], [data-testid="paged-page-confirm"]')].map((element) => ({
              left: element.getBoundingClientRect().left - sheet.left,
              seen: seen(element),
              inPage: element.closest('[data-testid="paged-page"]') != null,
            })),
          })
          if (performance.now() - start < ms) requestAnimationFrame(tick)
          else resolve(frames)
        }
        requestAnimationFrame(tick)
      }),
    ms,
  )

for (const platform of ["ios", "android"] as const) {
  test(`a sheet that first opens on a page: back on its root, the root's rows take presses again (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-paged-sheet-on-page").click()
    await expect(page.getByTestId("paged-distance")).toBeVisible()
    await page.waitForTimeout(700)
    await page.getByTestId("paged-page").getByRole("button", { name: "Back" }).first().click()
    await expect(page.getByTestId("paged-distance")).toBeHidden()
    await page.waitForTimeout(700)
    // Nothing between the sheet and the root's rows is inert, and a row's press pushes its page again
    const inert = await page.getByTestId("paged-sort").evaluate((row) => {
      const held: string[] = []
      for (let node: HTMLElement | null = row; node; node = node.parentElement) if (node.inert) held.push(node.tagName + (node.dataset.testid ? `#${node.dataset.testid}` : ""))
      return held
    })
    expect(inert).toEqual([])
    await page.getByTestId("paged-sort").click()
    await expect(page.getByTestId("paged-distance")).toBeVisible()
  })
  test(`a sheet's page comes in over its root and goes back as the platform's push and pop, the sheet staying open (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-paged-sheet").click()
    await expect(page.getByTestId("paged-sort")).toBeVisible()
    // The sheet in its place first: a click waits for what it presses to stand still
    await page.waitForTimeout(700)
    const width = (await box(page, "paged-sheet-scrim")).width
    const confirmLeft = (await box(page, "paged-confirm")).left - (await box(page, "paged-sheet-scrim")).left
    const pushing = sampleSheetPage(page)
    await page.getByTestId("paged-sort").click()
    const push = (await pushing).filter((frame) => frame.offset != null)
    const last = push[push.length - 1]
    expect(last.offset).toBeCloseTo(0, 0)
    expect(last.opacity).toBe(1)
    if (platform === "ios") {
      // From the trailing edge, on a spring that starts moving at once: past 30% of the way four frames in (native
      // 44% at 66ms), in place within 0.45s
      expect(push[0].offset!).toBeGreaterThan(width * 0.6)
      expect(push[4].offset!).toBeLessThan(width * 0.7)
      expect(push.every((frame, index) => index === 0 || frame.offset! <= push[index - 1].offset! + 0.5)).toBe(true)
      expect(push.find((frame) => frame.offset! < 2)!.t - push[0].t).toBeLessThan(450)
      // The confirm both screens have stays in place over the moving page, one of it shown all along, above the page's clip
      for (const frame of push) {
        const shown = frame.confirms.filter((confirm) => confirm.seen > 0.01)
        expect(shown).toHaveLength(1)
        expect(shown[0].seen).toBe(1)
        expect(Math.abs(shown[0].left - confirmLeft)).toBeLessThan(1)
        if (frame.offset! > 1) expect(shown[0].inPage).toBe(false)
      }
    } else {
      // Material's shared axis X: 30dp to its place, faded in over the last 65%
      expect(push[0].offset!).toBeCloseTo(30, 0)
      expect(push[0].opacity).toBe(0)
      expect(push.every((frame) => frame.offset! <= 30.5)).toBe(true)
    }
    // Back is the page's leading item; the root's Close is not read under it
    await expect(page.getByTestId("paged-page").getByRole("button", { name: "Back" })).toBeVisible()
    await expect(page.getByTestId("paged-sheet").getByRole("button", { name: "Close" })).toHaveCount(0)
    // Focus went into the page
    expect(await page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe("paged-page")
    await page.waitForTimeout(300)
    const popping = sampleSheetPage(page)
    await page.getByTestId("paged-page").getByRole("button", { name: "Back" }).click()
    const pop = (await popping).filter((frame) => frame.offset != null)
    expect(pop.every((frame, index) => index === 0 || frame.offset! >= pop[index - 1].offset! - 0.5)).toBe(true)
    expect(pop[pop.length - 1].offset!).toBeGreaterThan(platform === "ios" ? width - 4 : 25)
    await expect(page.getByTestId("paged-page")).toHaveCount(0)
    await expect(page.getByTestId("paged-sheet")).toBeVisible()
    // Focus is back on the row that opened the page
    expect(await page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe("paged-sort")
  })

  // Codex on 0.195.0: the bar's items that move over a page's push read the sheet's side as the bar's own do
  test(`a sheet's bar items read the sheet's side over a page's push too (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-paged-sheet").click()
    await expect(page.getByTestId("paged-confirm")).toBeVisible()
    await page.waitForTimeout(400)
    const seen = page.evaluate(
      () =>
        new Promise<{ unsided: number; most: number }>((resolve) => {
          let unsided = 0
          let most = 0
          const start = performance.now()
          const tick = () => {
            unsided = Math.max(unsided, document.querySelectorAll('[data-testid$="confirm-unsided"]').length)
            most = Math.max(most, document.querySelectorAll('[data-testid="paged-confirm"]').length)
            if (performance.now() - start < 900) requestAnimationFrame(tick)
            else resolve({ unsided, most })
          }
          requestAnimationFrame(tick)
        }),
    )
    await page.getByTestId("paged-sort").click()
    const { unsided, most } = await seen
    expect(unsided).toBe(0)
    // iOS draws the moving copies of the bar's items over the push, and they read the side too
    if (platform === "ios") expect(most).toBeGreaterThan(1)
  })

  test(`a sheet's page whose field takes the focus as it mounts keeps it there, and a pop gives it back (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-paged-sheet").click()
    await page.getByTestId("paged-note").click()
    await expect(page.getByTestId("paged-note-page")).toBeVisible()
    await page.waitForTimeout(500)
    const focused = () => page.evaluate(() => document.activeElement?.closest("[data-testid]")?.getAttribute("data-testid"))
    expect(await focused()).toBe("paged-note-field")
    await page.getByTestId("paged-note-page").getByRole("button", { name: "Back" }).click()
    await expect(page.getByTestId("paged-note-page")).toHaveCount(0)
    expect(await focused()).toBe("paged-note")
  })

  test(`a Composer in a sheet's Footer stands by its own measures, the footer adding none (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-composer-sheet").click()
    await expect(page.getByTestId("composer-sheet-composer")).toBeVisible()
    await page.waitForTimeout(600)
    const [side, bottom] = (await page.getByTestId("composer-sheet-metrics").innerText()).split(" ").map(Number)
    const look = await page.getByTestId("composer-sheet-composer").evaluate((composer) => {
      const footer = composer.parentElement!
      const box = composer.getBoundingClientRect()
      const own = getComputedStyle(composer)
      const foot = getComputedStyle(footer)
      return {
        left: box.left - footer.getBoundingClientRect().left,
        right: footer.getBoundingClientRect().right - box.right,
        under: footer.getBoundingClientRect().bottom - box.bottom,
        padStart: parseFloat(own.paddingLeft),
        padBottom: parseFloat(own.paddingBottom),
        footSides: parseFloat(foot.paddingLeft) + parseFloat(foot.paddingRight),
        footBottom: parseFloat(foot.paddingBottom),
      }
    })
    expect(look.footSides).toBe(0)
    expect(look.footBottom).toBe(0)
    expect(look.left).toBeCloseTo(0, 0)
    expect(look.right).toBeCloseTo(0, 0)
    expect(look.under).toBeCloseTo(0, 0)
    expect(look.padStart).toBeCloseTo(side, 1)
    expect(look.padBottom).toBeCloseTo(bottom, 1)
  })

  test(`a toast shown while a sheet is open stands over it, its action in reach, the sheet staying (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-composer-sheet").click()
    await expect(page.getByTestId("composer-sheet-resolve")).toBeVisible()
    await page.waitForTimeout(500)
    await page.getByTestId("composer-sheet-resolve").click()
    const undo = page.getByRole("button", { name: "Undo" })
    await expect(undo).toBeVisible()
    await page.waitForTimeout(400)
    await undo.click()
    await expect(page.getByTestId("composer-sheet-undone")).toHaveText("Undone")
    await expect(page.getByTestId("composer-sheet")).toBeVisible()
  })

  test(`a toast whose action closes the sheet under it leaves once, not drawn again at the app's root (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-composer-sheet").click()
    await expect(page.getByTestId("composer-sheet-archive-toast")).toBeVisible()
    await page.waitForTimeout(500)
    await page.getByTestId("composer-sheet-archive-toast").click()
    const open = page.getByRole("button", { name: "Open archive" })
    await expect(open).toBeVisible()
    await page.waitForTimeout(400)
    await open.click()
    await expect(page.getByTestId("composer-sheet")).toHaveCount(0)
    await page.waitForTimeout(800)
    await expect(page.getByRole("button", { name: "Open archive" })).toHaveCount(0)
    await expect(page.getByTestId("composer-sheet-archive")).toHaveText("opened 1, dismissed 1")
  })

  test(`Escape closes a sheet's page, not the sheet (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-paged-sheet").click()
    await page.getByTestId("paged-sort").click()
    await expect(page.getByTestId("paged-page")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("paged-page")).toHaveCount(0)
    await expect(page.getByTestId("paged-sheet")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("paged-sheet")).toHaveCount(0)
  })

  // A sheet closed while its page still goes back: its screens leave mid-move and Animated stops the move's value
  test(`a sheet closed while its page goes back opens again with its rows to press (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-paged-sheet").click()
    await page.getByTestId("paged-sort").click()
    await expect(page.getByTestId("paged-page")).toBeVisible()
    await page.waitForTimeout(600)
    await page.getByTestId("paged-page").getByRole("button", { name: "Back" }).click()
    await page.waitForTimeout(50)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("paged-sheet")).toHaveCount(0)
    await page.waitForTimeout(600)
    await page.getByTestId("open-paged-sheet").click()
    await expect(page.getByTestId("paged-page")).toHaveCount(0)
    await page.getByTestId("paged-sort").click({ timeout: 3000 })
    await expect(page.getByTestId("paged-page")).toBeVisible()
  })
}

test("a swipe back takes a sheet's page with the finger: let go short and slow it returns, past half it goes back (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("open-paged-sheet").click()
  await page.getByTestId("paged-sort").click()
  await expect(page.getByTestId("paged-page")).toBeVisible()
  await page.waitForTimeout(600)
  const layer = await box(page, "paged-page")
  const drag = async (from: { x: number; y: number }, to: number, slow: boolean) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let step = 1; step <= 12; step++) {
      await page.mouse.move(from.x + (layer.width * to * step) / 12, from.y)
      if (slow) await page.waitForTimeout(50)
    }
    const offset = (await box(page, "paged-page")).left - layer.left
    if (slow) await page.waitForTimeout(150)
    await page.mouse.up()
    return offset
  }
  // A fifth of the way, slowly: the page follows the finger, then returns to its place
  const followed = await drag({ x: layer.left + 120, y: layer.top + layer.height * 0.8 }, 0.2, true)
  expect(followed).toBeGreaterThan(layer.width * 0.12)
  await expect.poll(async () => (await box(page, "paged-page")).left - layer.left).toBeCloseTo(0, 0)
  // From the leading edge over a row, past half the width: the page goes back and the row is not pressed
  const row = await box(page, "paged-rating")
  await drag({ x: layer.left + 8, y: row.top + row.height / 2 }, 0.6, false)
  await expect(page.getByTestId("paged-page")).toHaveCount(0)
  await expect(page.getByTestId("paged-sort")).toContainText("Distance")
  await expect(page.getByTestId("paged-sheet")).toBeVisible()
})

/** Frames of the tour's tips in their group over `ms`: the place's height, where the block under it stands, and each tip. */
const sampleTipGroup = (page: Page, ms: number) =>
  page.evaluate(
    (ms) =>
      new Promise<{ t: number; place: number; below: number; tips: Record<string, { seen: number; top: number; height: number } | null> }[]>((resolve) => {
        const frames: { t: number; place: number; below: number; tips: Record<string, { seen: number; top: number; height: number } | null> }[] = []
        const start = performance.now()
        const seen = (element: Element) => {
          let opacity = 1
          for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
          return opacity
        }
        const tick = () => {
          const group = document.querySelector('[data-testid="tip-group"]')!.getBoundingClientRect()
          const tips: Record<string, { seen: number; top: number; height: number } | null> = {}
          for (const name of ["welcome", "explore"]) {
            const element = document.querySelector(`[data-testid="tip-group-${name}"]`)
            const box = element?.getBoundingClientRect()
            tips[name] = element && box ? { seen: seen(element), top: box.top - group.top, height: box.height } : null
          }
          frames.push({ t: performance.now() - start, place: group.height, below: document.querySelector('[data-testid="tip-group-below"]')!.getBoundingClientRect().top - group.top, tips })
          if (performance.now() - start < ms) requestAnimationFrame(tick)
          else resolve(frames)
        }
        requestAnimationFrame(tick)
      }),
    ms,
  )

for (const platform of ["ios", "android"] as const) {
  // A tour's inline tips over its dim (a teammate's, the owner's): the dim over the whole screen while the group shows a
  // tip, the tip lit where it stood on the elevated surface, the page keeping its room; the next step keeps the dim, a
  // tap on the dim (and Escape) runs the group's onPress and the dim goes with the tip
  test(`a tip group's spotlight dims the screen under its tip, the tip lit where it stands (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("tip-spot-stage").scrollIntoViewIfNeeded()
    const below = await box(page, "tip-spot-below")
    await page.getByTestId("tip-spot-start").click()
    await expect(page.getByTestId("tip-spot-welcome")).toBeVisible()
    await page.waitForTimeout(800)
    const [group, tip, under] = await Promise.all([box(page, "tip-spot"), box(page, "tip-spot-welcome"), box(page, "tip-spot-below")])
    // Where the group stands, the page keeping its room under it
    expect(tip.top).toBeCloseTo(group.top, 0)
    expect(tip.left).toBeCloseTo(group.left, 0)
    expect(tip.width).toBeCloseTo(group.width, 0)
    expect(group.height).toBeCloseTo(tip.height + 12, 0)
    expect(under.top - group.top).toBeCloseTo(group.height + 12, 0)
    expect(under.top).toBeGreaterThan(below.top)
    // The tour's dim over the screen, Plex UI's 40% by day as the hook reads it
    expect(await page.getByTestId("tip-spot-spotlight").evaluate((root) => getComputedStyle(root.firstElementChild!).backgroundColor)).toBe("rgba(0, 0, 0, 0.4)")
    await expect(page.getByTestId("tip-spot-scrim")).toHaveText("rgba(0, 0, 0, 0.4) 0")
    const hit = (x: number, y: number) => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[data-testid]")?.getAttribute("data-testid") ?? null, [x, y] as const)
    expect(await hit(under.left + under.width / 2, under.top + under.height / 2)).toBe("tip-spot-spotlight-scrim")
    // The tip lit on the elevated surface, opaque, and in reach
    const fill = await page.getByRole("dialog", { name: "Welcome to the feed" }).evaluate((root) => {
      const card = [...root.querySelectorAll<HTMLElement>("div")].find((node) => getComputedStyle(node).backgroundColor !== "rgba(0, 0, 0, 0)")
      return card ? getComputedStyle(card).backgroundColor : null
    })
    expect(fill).toMatch(/^rgb\(/)
    await page.getByTestId("tip-spot-next").click()
    await expect(page.getByTestId("tip-spot-filters")).toBeVisible()
    await page.waitForTimeout(800)
    // The next step keeps the dim
    const next = await box(page, "tip-spot-filters")
    expect(next.top).toBeCloseTo(group.top, 0)
    expect(await hit(under.left + under.width / 2, (await box(page, "tip-spot-below")).top + under.height / 2)).toBe("tip-spot-spotlight-scrim")
    // A tap on the dim runs the group's onPress: the tip goes and the dim with it
    await page.getByTestId("tip-spot-spotlight-scrim").click({ position: { x: 8, y: 8 } })
    await expect(page.getByTestId("tip-spot-scrim")).toHaveText("rgba(0, 0, 0, 0.4) 1")
    await expect(page.getByTestId("tip-spot-spotlight")).toHaveCount(0)
    await expect(page.getByTestId("tip-spot-filters")).toHaveCount(0)
    await page.waitForTimeout(800)
    expect((await box(page, "tip-spot-below")).top).toBeCloseTo(below.top, 0)
    // Escape too
    await page.getByTestId("tip-spot-start").click()
    await expect(page.getByTestId("tip-spot-welcome")).toBeVisible()
    await page.waitForTimeout(500)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("tip-spot-scrim")).toHaveText("rgba(0, 0, 0, 0.4) 2")

    // Codex on 0.194.0: the group's logical padding kept over the dim, and the group placed anew while lit followed
    await page.waitForTimeout(500)
    await page.getByTestId("tip-spot-start-narrow").click()
    await expect(page.getByTestId("tip-spot-welcome")).toBeVisible()
    await page.waitForTimeout(1400)
    const [narrowed, lit] = await Promise.all([box(page, "tip-spot"), box(page, "tip-spot-welcome")])
    expect(narrowed.width).toBeCloseTo(group.width - 64, 0)
    expect(lit.left - narrowed.left).toBeCloseTo(8, 0)
    expect(narrowed.right - lit.right).toBeCloseTo(8, 0)
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`a tip group's tips take each other's place and go with the platform's motion, what is under them moving (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("tip-group-stage").scrollIntoViewIfNeeded()
    await expect(page.getByTestId("tip-group-welcome")).toBeVisible()
    const spacing = 12
    const welcome = (await box(page, "tip-group-welcome")).height
    expect((await box(page, "tip-group")).height).toBeCloseTo(welcome + spacing, 0)

    // The next tip takes the welcome's place: the place goes from one tip's height to the other's, never past either
    const swapping = sampleTipGroup(page, 1200)
    await page.getByTestId("tip-group-next").click()
    const swap = (await swapping).filter((frame) => frame.tips.explore != null)
    const explore = swap[swap.length - 1].tips.explore!.height
    expect(swap[swap.length - 1].place).toBeCloseTo(explore + spacing, 0)
    expect(swap[swap.length - 1].tips.welcome).toBeNull()
    for (const [index, frame] of swap.entries()) {
      expect(frame.place).toBeLessThanOrEqual(welcome + spacing + 0.5)
      expect(frame.place).toBeGreaterThanOrEqual(explore + spacing - 0.5)
      if (index > 0) expect(frame.place).toBeLessThanOrEqual(swap[index - 1].place + 0.5)
      // What is under the place moves with it
      expect(frame.below).toBeCloseTo(frame.place, 0)
    }
    const both = swap.filter((frame) => frame.tips.welcome != null && frame.tips.welcome.seen > 0.05 && frame.tips.welcome.seen < 0.95)
    // iOS's crossover lasts as the spring does, 0.05 to 0.95 of the way in about 350ms; Android's old content is out in
    // 90ms, a few frames. In time, not in frames: a busy machine draws fewer of them
    expect(both.length).toBeGreaterThan(0)
    if (platform === "ios") expect(both[both.length - 1].t - both[0].t).toBeGreaterThan(200)
    if (platform === "ios") {
      // One spring for it all: the words cross over as the height goes, both tips where they stood
      for (const frame of both) {
        expect(frame.tips.welcome!.seen + frame.tips.explore!.seen).toBeCloseTo(1, 1)
        expect(frame.tips.welcome!.top).toBeCloseTo(0, 0)
        expect(frame.tips.explore!.top).toBeCloseTo(0, 0)
      }
    } else {
      // AnimatedContent: the old content out before the new comes in, the new from 92% of its size
      for (const frame of both) expect(frame.tips.explore!.seen).toBeLessThan(0.05)
      // Caught on its way in, its size with its fade: one value drives both, so a frame anywhere in it shows where the
      // size starts (the page reflows under the place each frame, so a busy machine draws one in 100ms or so and the
      // frames as it comes are few)
      const coming = swap.find((frame) => frame.tips.explore!.seen > 0.05 && frame.tips.explore!.seen < 0.95)!
      expect(coming.tips.explore!.height).toBeCloseTo(explore * (0.92 + 0.08 * coming.tips.explore!.seen), 0)
    }
    // Settled within the spring
    const settled = swap.find((frame) => Math.abs(frame.place - (explore + spacing)) < 0.5 && frame.tips.explore!.seen > 0.99)!
    expect(settled.t - swap[0].t).toBeLessThan(platform === "ios" ? 700 : 550)

    // The last tip goes: nothing is left where it was, and what was under it moves up
    const going = sampleTipGroup(page, 1200)
    await page.getByTestId("tip-group-next").click()
    const gone = await going
    const last = gone[gone.length - 1]
    expect(last.tips.explore).toBeNull()
    expect(last.place).toBeCloseTo(0, 0)
    expect(last.below).toBeCloseTo(0, 0)
    const fading = gone.filter((frame) => frame.tips.explore != null && frame.tips.explore.seen > 0.05 && frame.tips.explore.seen < 0.95)
    // Three frames at least, as a busy machine draws them, each where it should be
    expect(fading.length).toBeGreaterThanOrEqual(3)
    for (const frame of fading) {
      // iOS: it fades where it stands, what is under it moving up over it; Android: pulled out at the top with its space
      if (platform === "ios") expect(frame.tips.explore!.top).toBeCloseTo(0, 0)
      else expect(frame.tips.explore!.top).toBeCloseTo(frame.place - (explore + spacing), 0)
    }
    // A tip that goes takes no touches and is hidden from assistive technologies
    await expect(page.getByTestId("tip-group-explore")).toHaveCount(0)

    // A tip that comes: it fades in (iOS where it stands, Android pulled in from above) as the place opens
    const coming = sampleTipGroup(page, 1200)
    await page.getByTestId("tip-group-reset").click()
    const back = (await coming).filter((frame) => frame.tips.welcome != null)
    expect(back[back.length - 1].place).toBeCloseTo(welcome + spacing, 0)
    expect(back[back.length - 1].tips.welcome!.seen).toBe(1)
    const opening = back.filter((frame) => frame.place > 2 && frame.place < welcome)
    expect(opening.length).toBeGreaterThanOrEqual(3)
    for (const frame of opening) {
      if (platform === "ios") expect(frame.tips.welcome!.top).toBeCloseTo(0, 0)
      else expect(frame.tips.welcome!.top).toBeCloseTo(frame.place - (welcome + spacing), 0)
    }
  })
}

test("a tip closed from the keyboard hands the focus to the next, and a tip going when another comes keeps going (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("tip-group-stage").scrollIntoViewIfNeeded()
  await expect(page.getByTestId("tip-group-welcome")).toBeVisible()
  // Enter on the welcome's Close: the welcome goes inert at once (Enter again cannot reach it), the focus on the next tip
  await page.getByTestId("tip-group-welcome").getByRole("button", { name: "Close tip" }).focus()
  await page.keyboard.press("Enter")
  const state = await page.evaluate(() => {
    const welcome = document.querySelector('[data-testid="tip-group-welcome"]')
    const explore = document.querySelector('[data-testid="tip-group-explore"]')
    return {
      welcomeInert: welcome?.closest("[inert]") != null,
      focusInExplore: explore != null && explore.contains(document.activeElement),
    }
  })
  expect(state.welcomeInert).toBe(true)
  expect(state.focusInExplore).toBe(true)
  await expect(page.getByTestId("tip-group-welcome")).toHaveCount(0)
  await expect(page.getByTestId("tip-group-explore")).toBeVisible()

  // The last tip goes, and part way the tour starts again: the one going keeps going from where it was, never back to full
  await page.waitForTimeout(800)
  const sampling = sampleTipGroup(page, 1100)
  await page.getByTestId("tip-group-next").click()
  // Part way out (on the frame it is under 70% seen, as the page sees it, not after a wait a busy machine stretches)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const tick = () => {
          const explore = document.querySelector('[data-testid="tip-group-explore"]')
          let seen = 1
          for (let node: Element | null = explore; node && node !== document.body; node = node.parentElement) seen *= Number(getComputedStyle(node).opacity)
          if (explore && seen < 0.7) {
            ;(document.querySelector('[data-testid="tip-group-reset"]') as HTMLElement).click()
            resolve()
          } else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  const frames = (await sampling).filter((frame) => frame.tips.explore != null)
  const seen = frames.map((frame) => frame.tips.explore!.seen)
  // It was on its way out when the welcome came, and fades on, frame after frame, to nothing
  expect(Math.min(...seen)).toBeLessThan(0.05)
  for (let index = 1; index < seen.length; index++) expect(seen[index]).toBeLessThanOrEqual(seen[index - 1] + 0.01)
  const cut = frames.findIndex((frame) => frame.tips.welcome != null)
  expect(cut).toBeGreaterThan(0)
  expect(frames[cut].tips.explore!.seen).toBeGreaterThan(0.1)
  await expect(page.getByTestId("tip-group-welcome")).toBeVisible()
  await expect(page.getByTestId("tip-group-explore")).toHaveCount(0)
})

// A tab bar's glass measured while its screen stood pushed aside (the browser's edge cut its leading part) kept that cut
// once the screen came back: a transform moves it with no scroll or resize. How much of it shows is watched, so it
// measures again
test("a tab bar's glass on a screen pushed aside and back blurs all of itself again (ios, web)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const tabs = page.getByTestId("pushed-tabs")
  await tabs.scrollIntoViewIfNeeded()
  await page.getByTestId("push-aside").click()
  await page.waitForTimeout(150)
  // Measured mid-push, as a page's own change (here a resize) measures it
  await page.evaluate(() => window.dispatchEvent(new Event("resize")))
  await page.waitForTimeout(400)
  const cut = () =>
    tabs.evaluate((root) =>
      [...root.querySelectorAll<HTMLElement>("*")]
        .filter((element) => getComputedStyle(element).backdropFilter !== "none")
        .map((element) => Math.max(parseFloat(element.style.left) || 0, parseFloat(element.style.right) || 0)),
    )
  // Aside, the browser's edge cuts it
  expect(Math.max(...(await cut()))).toBeGreaterThan(10)
  await page.getByTestId("push-back").click()
  await page.waitForTimeout(600)
  expect(Math.max(...(await cut()))).toBeLessThan(0.5)
})

/**
 * A wheel's rows by their place from the band (0 on it, 1 the row under it, -1 the one over it): each row's label and
 * whether it stands in the lighter tone of a row that cannot be chosen. Read from the wheel's scroll, not the band's
 * copy.
 */
async function wheelRows(page: Page, id: string) {
  const rows = await page.getByTestId(id).evaluate((column) => {
    const scroller = column.firstElementChild as HTMLElement
    const box = column.getBoundingClientRect()
    const band = box.top + box.height / 2
    const found: { place: number; label: string; alpha: number }[] = []
    for (const element of scroller.querySelectorAll<HTMLElement>("*")) {
      if (element.childElementCount > 0 || !element.textContent) continue
      const rect = element.getBoundingClientRect()
      const middle = rect.top + rect.height / 2
      if (middle < box.top || middle > box.bottom) continue
      const color = getComputedStyle(element).color.match(/[\d.]+/g)!.map(Number)
      found.push({ place: middle - band, label: element.textContent, alpha: color[3] ?? 1 })
    }
    return found
  })
  // iOS's rows 32 apart (its wheels 216 or 202 tall), Android's 54 (five, 270)
  const row = (await page.getByTestId(id).evaluate((column) => column.getBoundingClientRect().height)) > 250 ? 54 : 32
  const byPlace = new Map<number, { label: string; disabled: boolean }>()
  // The rows stand in the ink under the scroll's mask, a row that cannot be chosen in a lighter tone of it
  for (const found of rows) byPlace.set(Math.round(found.place / row), { label: found.label, disabled: found.alpha < 0.9 })
  return byPlace
}

/** Turns a wheel by rows (down the list for more) and waits for it to come to rest. */
async function turnWheel(page: Page, id: string, rows: number) {
  await page.getByTestId(id).evaluate((column, by) => {
    const scroller = column.firstElementChild as HTMLElement
    const row = column.getBoundingClientRect().height > 250 ? 54 : 32
    scroller.scrollTop += by * row
  }, rows)
  await page.waitForTimeout(900)
}

test.describe("the date wheels run on past the latest date as UIDatePicker's (ios)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 874 })
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
    await page.getByTestId("wheels-max").scrollIntoViewIfNeeded()
  })

  test("past it the days, the months and the years stand in the lighter tone", async ({ page }) => {
    const day = await wheelRows(page, "wheels-max-day")
    expect(day.get(0)).toEqual({ label: "28", disabled: false })
    expect(day.get(1)).toEqual({ label: "29", disabled: true })
    expect(day.get(2)).toEqual({ label: "30", disabled: true })
    expect(day.get(-1)).toEqual({ label: "27", disabled: false })
    const month = await wheelRows(page, "wheels-max-month")
    expect(month.get(0)).toEqual({ label: "February", disabled: false })
    expect(month.get(1)).toEqual({ label: "March", disabled: true })
    expect(month.get(-1)).toEqual({ label: "January", disabled: false })
    expect(month.get(-2)).toEqual({ label: "December", disabled: true })
    const year = await wheelRows(page, "wheels-max-year")
    expect(year.get(0)).toEqual({ label: "2006", disabled: false })
    expect(year.get(1)).toEqual({ label: "2007", disabled: true })
    expect(year.get(-1)).toEqual({ label: "2005", disabled: false })
  })

  test("a wheel stopped past it turns back to it", async ({ page }) => {
    for (const part of ["day", "month", "year"]) {
      await turnWheel(page, `wheels-max-${part}`, 1)
      await expect(page.getByTestId("wheels-max-value")).toHaveText("2006-02-28 12:00")
      expect((await wheelRows(page, "wheels-max-day")).get(0)?.label).toBe("28")
      expect((await wheelRows(page, "wheels-max-month")).get(0)?.label).toBe("February")
      expect((await wheelRows(page, "wheels-max-year")).get(0)?.label).toBe("2006")
    }
  })

  test("the days and the months turn round; a month of fewer days brings the day to its last", async ({ page }) => {
    await page.getByTestId("wheels-free").scrollIntoViewIfNeeded()
    expect((await wheelRows(page, "wheels-free-day")).get(1)).toEqual({ label: "1", disabled: false })
    expect((await wheelRows(page, "wheels-free-month")).get(-1)).toEqual({ label: "December", disabled: false })
    await turnWheel(page, "wheels-free-month", 1)
    await expect(page.getByTestId("wheels-free-value")).toHaveText("2005-02-28 12:00")
    const day = await wheelRows(page, "wheels-free-day")
    expect(day.get(0)?.label).toBe("28")
    expect(day.get(1)).toEqual({ label: "29", disabled: true })
    await turnWheel(page, "wheels-free-day", -27)
    await expect(page.getByTestId("wheels-free-value")).toHaveText("2005-02-01 12:00")
    await turnWheel(page, "wheels-free-day", -1)
    await expect(page.getByTestId("wheels-free-value")).toHaveText("2005-02-28 12:00")
    // The months turn round on their own: the year stays
    await turnWheel(page, "wheels-free-month", -3)
    await expect(page.getByTestId("wheels-free-value")).toHaveText("2005-11-28 12:00")
  })

  test("a wheel turned round and round goes back to its middle round: it never runs out of rows", async ({ page }) => {
    await page.getByTestId("wheels-12h").scrollIntoViewIfNeeded()
    // Two whole rounds of the minutes bring 59 back (iOS's minutes leave the hour), the next row is 00
    await turnWheel(page, "wheels-12h-minutes", 60)
    await turnWheel(page, "wheels-12h-minutes", 60)
    await expect(page.getByTestId("wheels-12h-value")).toHaveText("2026-11-13 11:59")
    await turnWheel(page, "wheels-12h-minutes", 1)
    await expect(page.getByTestId("wheels-12h-value")).toHaveText("2026-11-13 11:00")
  })

  test("the band's labels are drawn once, under a mask on the scroll that stands still as it turns", async ({ page }) => {
    await page.getByTestId("wheels-12h").scrollIntoViewIfNeeded()
    const column = page.getByTestId("wheels-12h-hours")
    expect(await column.evaluate((element) => getComputedStyle(element.firstElementChild!).maskImage || getComputedStyle(element.firstElementChild!).webkitMaskImage)).toContain("linear-gradient")
    // The scroll alone: no copy of the band's rows beside it to lag the scroll
    expect(await column.evaluate((element) => element.childElementCount)).toBe(1)
  })
})

test("the date wheels stop at the latest date, and turn round short of it, as Android's spinners (android)", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 })
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("wheels-max").scrollIntoViewIfNeeded()
  const day = await wheelRows(page, "wheels-max-day")
  expect(day.get(0)?.label).toBe("28")
  expect(day.get(-1)?.label).toBe("27")
  expect(day.has(1)).toBe(false)
  const month = await wheelRows(page, "wheels-max-month")
  expect(month.get(0)?.label).toBe("February")
  expect(month.get(-1)?.label).toBe("January")
  expect(month.has(1)).toBe(false)
  expect((await wheelRows(page, "wheels-max-year")).has(1)).toBe(false)
  await page.getByTestId("wheels-free").scrollIntoViewIfNeeded()
  expect((await wheelRows(page, "wheels-free-day")).get(1)?.label).toBe("1")
  expect((await wheelRows(page, "wheels-free-month")).get(-1)?.label).toBe("December")
  // A month of fewer days: the day wheel holds its days alone
  await turnWheel(page, "wheels-free-month", 1)
  await expect(page.getByTestId("wheels-free-value")).toHaveText("2005-02-28 12:00")
  expect((await wheelRows(page, "wheels-free-day")).get(1)?.label).toBe("1")
  // A day turned on from the month's last turns the month, months turned back past January the year
  await turnWheel(page, "wheels-free-day", 1)
  await expect(page.getByTestId("wheels-free-value")).toHaveText("2005-03-01 12:00")
  await turnWheel(page, "wheels-free-month", -3)
  await expect(page.getByTestId("wheels-free-value")).toHaveText("2004-12-01 12:00")
  // On the earliest date the days and the months stop at it; a day on, they turn round again
  await page.getByTestId("wheels-min").scrollIntoViewIfNeeded()
  expect((await wheelRows(page, "wheels-min-month")).has(-1)).toBe(false)
  await turnWheel(page, "wheels-min-day", 1)
  await expect(page.getByTestId("wheels-min-value")).toHaveText("2005-01-02 12:00")
  expect((await wheelRows(page, "wheels-min-month")).get(-1)?.label).toBe("December")
})

for (const platform of ["ios", "android"] as const) {
  test(`a 12-hour time's hour turned on from 11 brings PM; ${platform === "ios" ? "the minute leaves the hour" : "the minute turns the hour"} (${platform})`, async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 874 })
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("wheels-12h").scrollIntoViewIfNeeded()
    await turnWheel(page, "wheels-12h-hours", 1)
    await expect(page.getByTestId("wheels-12h-value")).toHaveText("2026-11-13 12:59")
    expect((await wheelRows(page, "wheels-12h-period")).get(0)?.label).toBe("PM")
    await turnWheel(page, "wheels-12h-minutes", 1)
    await expect(page.getByTestId("wheels-12h-value")).toHaveText(platform === "ios" ? "2026-11-13 12:00" : "2026-11-13 13:00")
    await turnWheel(page, "wheels-12h-hours", -2)
    await expect(page.getByTestId("wheels-12h-value")).toHaveText(platform === "ios" ? "2026-11-13 10:00" : "2026-11-13 11:00")
    // A whole round of the hours passes 11 to 12 once: AM turns PM
    await turnWheel(page, "wheels-12h-hours", 12)
    await expect(page.getByTestId("wheels-12h-value")).toHaveText(platform === "ios" ? "2026-11-13 22:00" : "2026-11-13 23:00")
    expect((await wheelRows(page, "wheels-12h-period")).get(0)?.label).toBe("PM")
  })

  test(`a 12-hour time's rows stand in range by the hour their turn reaches: the 12 under 11 is noon (${platform})`, async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 874 })
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("wheels-noon").scrollIntoViewIfNeeded()
    const hours = await wheelRows(page, "wheels-noon-hours")
    expect(hours.get(0)).toEqual({ label: "11", disabled: false })
    expect(hours.get(1)).toEqual({ label: "12", disabled: false })
    if (platform === "ios") {
      expect(hours.get(-2)).toEqual({ label: "9", disabled: false })
      expect(hours.get(2)).toEqual({ label: "1", disabled: true })
      expect(hours.get(-3)).toEqual({ label: "8", disabled: true })
    }
    await turnWheel(page, "wheels-noon-hours", 1)
    await expect(page.getByTestId("wheels-noon-value")).toHaveText("2026-11-13 12:30")
    expect((await wheelRows(page, "wheels-noon-period")).get(0)?.label).toBe("PM")
    // Past the latest the wheel turns back to it, the value kept
    await turnWheel(page, "wheels-noon-hours", 1)
    await expect(page.getByTestId("wheels-noon-value")).toHaveText("2026-11-13 12:30")
    expect((await wheelRows(page, "wheels-noon-hours")).get(0)?.label).toBe("12")
  })
}

/**
 * iOS 27.2 sets a bar button's menu on the button's corner (ref-app menus-bar4, 30.11): a top bar's on its top leading
 * or trailing corner; a bottom bar's 3pt past its side, its foot on the button's (no lower than the safe area's, which a
 * browser has none of), and, opened up, its items listed from the button: the first nearest it, the groups the other
 * way round. Android's popup keeps its order.
 */
const BAR_ITEMS = ["Select", "View as Gallery", "Delete All"]
const NOTES = Array.from({ length: 12 }, (_, index) => `Note ${index + 1}`)
const TEMPLATES = Array.from({ length: 12 }, (_, index) => `Template ${index + 1}`)
const BAR_MENUS = [
  { id: "tl", label: "Filter", side: "left", up: false, items: BAR_ITEMS },
  { id: "tr", label: "More", side: "right", up: false, items: BAR_ITEMS },
  { id: "bl", label: "Folders", side: "left", up: true, items: [...BAR_ITEMS].reverse() },
  // Taller than the screen, its sections begun by labels alone: each label keeps its own items under it
  { id: "br", label: "Compose", side: "right", up: true, items: [...TEMPLATES].reverse().concat([...NOTES].reverse()) },
] as const

test("a bar's menus stand on their buttons' corners, a bottom bar's 3pt past its side and listed from its button (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("bar-menus-open").click()
  for (const { id, label, side, up, items } of BAR_MENUS) {
    await page.getByTestId(`bar-menu-${id}`).click()
    const menu = page.getByRole("menu", { name: label })
    await expect(menu).toBeVisible()
    await page.waitForTimeout(700)
    const [trigger, panel] = await Promise.all([box(page, `bar-menu-${id}`), menu.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)])
    const out = up ? 3 : 0
    if (side === "left") expect(panel.left).toBeCloseTo(trigger.left - out, 0)
    else expect(panel.right).toBeCloseTo(trigger.right + out, 0)
    if (up) expect(panel.bottom).toBeCloseTo(trigger.bottom, 0)
    else expect(panel.top).toBeCloseTo(trigger.top, 0)
    expect(await menu.getByRole("menuitem").allTextContents()).toEqual(items)
    if (id === "br") {
      // The label "Recent" over its notes, under the templates; the menu starts at its foot, Note 1 by the button
      const [lastTemplate, recent, lastNote, first] = await Promise.all(
        ["Template 1", "Recent", "Note 12", "Note 1"].map((text) => menu.getByText(text, { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)),
      )
      expect(recent.top).toBeGreaterThan(lastTemplate.bottom - 1)
      expect(recent.bottom).toBeLessThan(lastNote.top + 1)
      expect(first.bottom).toBeLessThan(panel.bottom)
      expect(first.top).toBeGreaterThan(panel.bottom - 80)
      await expect(menu.getByText("Template 12", { exact: true })).not.toBeInViewport()
    }
    await page.keyboard.press("Escape")
    await expect(menu).toHaveCount(0)
  }
})

// Android's bottom bar's menu, opened up, lists its first item nearest the button, as iOS's: one order on both (the owner's)
test("a bottom bar's menu lists its first item nearest the button on Android too (android)", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("bar-menus-open").click()
  await page.getByTestId("bar-menu-tl").click()
  await expect(page.getByRole("menu", { name: "Filter" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu", { name: "Filter" })).toHaveCount(0)
  await page.getByTestId("bar-menu-bl").click()
  const menu = page.getByRole("menu", { name: "Folders" })
  await expect(menu).toBeVisible()
  expect(await menu.getByRole("menuitem").allTextContents()).toEqual([...BAR_ITEMS].reverse())
})

/**
 * Each bar menu grows from its own corner, as iOS 27.2's (menus-bar4, read frame by frame): the drop leaves the button
 * toward the screen's middle, the edges that end on the button's corner coming to it from inside, never past it, and the
 * far edge across the screen's height running past its place (16 of 167 from a bottom bar) and back.
 */
for (const id of ["tl", "bl"] as const) {
  test(`a bar's menu grows from its corner: its corner's edges come from inside, the far one runs past its place (${id}, ios)`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
    await page.getByTestId("bar-menus-open").click()
    // Opened and closed once, the bar stands where the screen's edges are
    await page.getByTestId("bar-menu-tl").click()
    await expect(page.getByRole("menu", { name: "Filter" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("menu", { name: "Filter" })).toHaveCount(0)
    await page.waitForTimeout(400)
    await page.evaluate((menuId) => {
      const frames: { left: number; top: number; right: number; bottom: number }[] = []
      ;(window as unknown as { barFrames: typeof frames }).barFrames = frames
      let start = 0
      const tick = (time: number) => {
        const menu = document.querySelector(`[data-testid="${menuId}"]`)
        const glass = menu
          ? [...menu.querySelectorAll("*")].find((element) => {
              const box = element.getBoundingClientRect()
              return getComputedStyle(element).borderTopLeftRadius !== "0px" && box.width > 2 && box.top > -100
            })
          : undefined
        if (glass) {
          if (!start) start = time
          const box = glass.getBoundingClientRect()
          frames.push({ left: box.left, top: box.top, right: box.right, bottom: box.bottom })
        }
        if (!start || time - start < 600) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, `bar-menu-${id}-menu`)
    await page.getByTestId(`bar-menu-${id}`).click()
    await page.waitForTimeout(900)
    const frames = await page.evaluate(() => (window as unknown as { barFrames: { left: number; top: number; right: number; bottom: number }[] }).barFrames)
    const last = frames[frames.length - 1]
    expect(frames.length).toBeGreaterThan(10)
    // Once the drop (52 across, on the button's middle, a little wider than a 44 or 48 button) has left the button
    const grown = frames.filter((frame) => frame.right - frame.left > 60)
    for (const frame of grown) expect(frame.left).toBeGreaterThan(last.left - 1)
    if (id === "tl") {
      for (const frame of grown) expect(frame.top).toBeGreaterThan(last.top - 1)
      // Down past its place and back
      expect(Math.max(...frames.map((frame) => frame.bottom)) - last.bottom).toBeGreaterThan(6)
    } else {
      for (const frame of grown) expect(frame.bottom).toBeLessThan(last.bottom + 1)
      // Its foot leaves the button and comes back to it; its top runs up past its place and back
      expect(last.bottom - Math.min(...frames.map((frame) => frame.bottom))).toBeGreaterThan(15)
      expect(last.top - Math.min(...frames.map((frame) => frame.top))).toBeGreaterThan(8)
    }
  })
}

type RestoreFrame = { top: number; left: number; width: number; strength: number; dim: number } | null

/**
 * The element `id`'s place, the strength it shows at (every opacity over it) and the dim of the overlay `overlay` in each
 * frame for 600ms.
 */
async function recordShown(page: Page, id: string, overlay: string) {
  await page.evaluate(
    ({ id, overlay }) => {
      const frames: RestoreFrame[] = []
      ;(window as unknown as { restoreFrames: RestoreFrame[] }).restoreFrames = frames
      let start = 0
      const tick = (time: number) => {
        if (!start) start = time
        const element = document.querySelector(`[data-testid="${id}"]`)
        const scrim = document.querySelector(`[data-testid="${overlay}"]`)?.firstElementChild
        if (!element || !scrim) frames.push(null)
        else {
          let strength = 1
          for (let node: Element | null = element; node; node = node.parentElement) strength *= Number(getComputedStyle(node).opacity)
          const box = element.getBoundingClientRect()
          frames.push({ top: box.top, left: box.left, width: box.width, strength, dim: Number(getComputedStyle(scrim).opacity) })
        }
        if (time - start < 600) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    },
    { id, overlay },
  )
}

const shownFrames = (page: Page) => page.evaluate(() => (window as unknown as { restoreFrames: RestoreFrame[] }).restoreFrames)

/**
 * Overlays drawn again as they stood (OverlayRestore): the probe's screen is made again with its dialog or its sheet
 * open, as Android makes an Activity again on a change of language and restores its DialogFragment with no entrance.
 * After a frame or two unseen (the actions measured, iOS presenting a frame later) the panel stands in its place at full
 * strength in every frame, over its whole dim: it neither grows nor fades in, nor rises.
 */
for (const { kind, platform } of [
  { kind: "dialog", platform: "android" },
  { kind: "dialog", platform: "ios" },
  { kind: "sheet", platform: "ios" },
  { kind: "sheet", platform: "android" },
  // At its source it opens once its anchor is measured, and is restored all the same
  { kind: "actions", platform: "ios" },
] as const) {
  test(`a ${kind} drawn again in an OverlayRestore stands in place (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId(`restore-${kind}-open`).click()
    const redraw = page.getByTestId(`restore-${kind}-redraw`)
    await expect(redraw).toBeVisible()
    await page.waitForTimeout(900)
    const rest = await redraw.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
    const dim = await page.getByTestId(`restore-${kind}`).evaluate((element) => Number(getComputedStyle(element.firstElementChild!).opacity))
    await recordShown(page, `restore-${kind}-redraw`, `restore-${kind}`)
    // An action sheet's action closes it: the screen is drawn again under it
    if (kind === "actions") await page.evaluate(() => (window as unknown as { restoreRedraw: () => void }).restoreRedraw())
    else await redraw.click()
    await page.waitForTimeout(900)
    const frames = await shownFrames(page)
    // Unseen for at most a few frames, then in place at full strength
    const shown = frames.filter((frame): frame is NonNullable<RestoreFrame> => frame != null && frame.strength > 0.01)
    expect(frames.length - shown.length).toBeLessThanOrEqual(4)
    for (const frame of shown) {
      expect(frame.strength).toBeGreaterThan(0.99)
      expect(frame.top).toBeCloseTo(rest.top, 0)
      expect(frame.left).toBeCloseTo(rest.left, 0)
      expect(frame.width).toBeCloseTo(rest.width, 0)
      expect(frame.dim).toBeCloseTo(dim, 2)
    }
    // Closed and opened again, it comes in as usual
    if (kind === "dialog") await page.getByTestId("restore-dialog").getByRole("button", { name: "Close", exact: true }).click()
    else await page.keyboard.press("Escape")
    await expect(redraw).toHaveCount(0)
    await recordShown(page, `restore-${kind}-redraw`, `restore-${kind}`)
    await page.getByTestId(`restore-${kind}-open`).click()
    await page.waitForTimeout(900)
    // (its dim comes in from nothing, an action sheet's while its panel is still measured off the screen)
    const again = (await shownFrames(page)).filter((frame): frame is NonNullable<RestoreFrame> => frame != null)
    expect(again.some((frame) => frame.dim < dim - 0.05 || (frame.strength > 0.01 && (frame.strength < 0.9 || Math.abs(frame.top - rest.top) > 2)))).toBe(true)
  })
}
/** A box once it stands still: the sheet has come up (two reads 120ms apart agree). */
async function settledBox(page: Page, id: string) {
  let last = await box(page, id)
  await expect
    .poll(async () => {
      await page.waitForTimeout(120)
      const next = await box(page, id)
      const still = Math.abs(next.top - last.top) < 0.5 && Math.abs(next.left - last.left) < 0.5
      last = next
      return still
    })
    .toBe(true)
  return last
}

test(`a sheet's search stands at its foot as iOS 27.2's searchable sheet, and over the keyboard while active (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("sheet-search-open").click()
  const field = page.getByTestId("sheet-search-field")
  await expect(field).toBeVisible()
  const view = page.viewportSize()!
  // Idle: the capsule 48 tall, 28 from the sides (native 27.33), over the screen's edge as a bottom bar stands: 28 on a
  // phone with a home indicator (native 27.7), 16 in this browser, which has no inset at the foot
  const idle = await settledBox(page, "sheet-search-field")
  expect(idle.height).toBeCloseTo(48, 0)
  expect(idle.left).toBeCloseTo(28, 0)
  expect(view.width - idle.right).toBeCloseTo(28, 0)
  expect(view.height - idle.bottom).toBeCloseTo(16, 0)
  // The list scrolled to its end ends 7 over the field (native 6.67)
  const last = page.getByTestId("sheet-search-row-Zurich")
  await last.evaluate((row) => {
    let node: HTMLElement | null = row
    while (node && !(node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY !== "visible")) node = node.parentElement
    if (node) node.scrollTop = node.scrollHeight
  })
  await expect.poll(async () => idle.top - (await box(page, "sheet-search-row-Zurich")).bottom).toBeCloseTo(7, 0)
  // Active: the sheet's bar goes (its title with it), an X 12 after the field; over the keyboard the field stands 8
  // from the sides and 7 over it
  await field.locator("input").click()
  await expect(page.getByTestId("sheet-search").getByRole("heading", { name: "Cities" })).toHaveCount(0)
  const end = page.getByTestId("sheet-search-end")
  await expect(end).toBeVisible()
  await expect.poll(async () => (await box(page, "sheet-search-field")).left).toBeCloseTo(8, 0)
  const [active, x] = await Promise.all([box(page, "sheet-search-field"), box(page, "sheet-search-end")])
  expect(x.left - active.right).toBeCloseTo(12, 0)
  expect(view.width - x.right).toBeCloseTo(8, 0)
  // Ending it: the X clears the query and the field leaves the keyboard, the bar comes back
  await end.click()
  await expect(page.getByTestId("sheet-search").getByRole("heading", { name: "Cities" })).toBeVisible()
  await expect(page.getByTestId("sheet-search-end")).toHaveCount(0)
})

/**
 * How many layers of iOS 27.2's soft bottom edge stand under a sheet's search bar: its blurs, each let go by a mask (the
 * field's own glass blurs too, unmasked)
 */
const softEdgeLayers = (page: Page) =>
  page.getByTestId("sheet-search-bar").evaluate(
    (bar) =>
      Array.from(bar.querySelectorAll("div")).filter((element) => {
        const style = getComputedStyle(element)
        const mask = style.maskImage || style.getPropertyValue("-webkit-mask-image")
        return /blur\(/.test(style.backdropFilter) && mask !== "" && mask !== "none"
      }).length,
  )

test(`a sheet's search shows the soft edge only while rows run on under it (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  // As tall as its content, its rows ending 7 over the field: no edge over the last row
  await page.getByTestId("sheet-search-short-open").click()
  const field = await settledBox(page, "sheet-search-field")
  expect(field.top - (await box(page, "sheet-search-row-Budapest")).bottom).toBeCloseTo(7, 0)
  expect(await softEdgeLayers(page)).toBe(0)
  // A long list runs on under the field: the edge, until it is scrolled to its end, 7 over the field (a fresh page: a
  // gallery opened again by its hash alone keeps the sheet)
  await page.goto("about:blank")
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("sheet-search-open").click()
  await settledBox(page, "sheet-search-field")
  await expect.poll(() => softEdgeLayers(page)).toBeGreaterThan(0)
  await page.getByTestId("sheet-search-row-Zurich").evaluate((row) => {
    let node: HTMLElement | null = row
    while (node && !(node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY !== "visible")) node = node.parentElement
    if (node) node.scrollTop = node.scrollHeight
  })
  await expect.poll(() => softEdgeLayers(page)).toBe(0)
})

test(`a content-height sheet keeps its fullest height while its search leaves fewer rows (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("sheet-search-short-open").click()
  await expect(page.getByTestId("sheet-search-field")).toBeVisible()
  const before = await settledBox(page, "sheet-search-field")
  await page.getByTestId("sheet-search-field").locator("input").fill("zz")
  await page.getByTestId("sheet-search-field").locator("input").blur()
  // No rows: the field stays where it was
  await expect(page.getByTestId("sheet-search-row-Amsterdam")).toHaveCount(0)
  await expect.poll(async () => (await box(page, "sheet-search-field")).top).toBeCloseTo(before.top, 0)
})

test(`on Android a sheet searches from its bar: the magnifier opens the field in the bar's row, the close ends it and clears it`, async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("sheet-search-open").click()
  // Once the sheet has come up: the magnifier at the bar's end, no field in the content
  const glass = await settledBox(page, "sheet-search-bar-open")
  await expect(page.getByTestId("sheet-search-field")).toHaveCount(0)
  // The bar's title, the heading (an unseen title keeps the sheet's name while it searches)
  const title = page.getByTestId("sheet-search").getByRole("heading", { name: "Cities", exact: true })
  const heading = await title.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
  expect(glass.top + glass.height / 2).toBeCloseTo(heading.top + heading.height / 2, 0)
  const first = await box(page, "sheet-search-row-Amsterdam")
  // Pressed: the field in the bar's row, focused, the title gone; the list where it stood
  await page.getByTestId("sheet-search-bar-open").click()
  const words = page.getByTestId("sheet-search-field").locator("input")
  await expect(words).toBeFocused()
  // The bar's title gone, the sheet keeps its name for a screen reader
  await expect(page.getByRole("dialog", { name: "Cities" })).toBeVisible()
  await expect(title).toHaveCount(0)
  const field = await box(page, "sheet-search-field")
  expect(field.top + field.height / 2).toBeCloseTo(glass.top + glass.height / 2, 0)
  expect((await box(page, "sheet-search-row-Amsterdam")).top).toBeCloseTo(first.top, 0)
  await page.keyboard.type("Zur")
  await expect(page.getByTestId("sheet-search-row-Amsterdam")).toHaveCount(0)
  // A query keeps it open with the keyboard down
  await words.blur()
  await expect(words).toHaveValue("Zur")
  // The close where the bar's Close stood ends it: the query cleared, the bar's title and magnifier back
  await page.getByTestId("sheet-search-end").click()
  await expect(page.getByTestId("sheet-search-field")).toHaveCount(0)
  await expect(title).toBeVisible()
  await expect(page.getByTestId("sheet-search-row-Amsterdam")).toBeVisible()
  await page.getByTestId("sheet-search-bar-open").click()
  await expect(words).toHaveValue("")
})

test(`a sheet's search stands on its footer's actions, and the sheet keeps its name while searching (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("sheet-search-footer-open").click()
  const field = await settledBox(page, "sheet-search-field")
  const apply = await box(page, "sheet-search-apply")
  // The field over the actions, clear of them
  expect(field.bottom).toBeLessThanOrEqual(apply.top - 8)
  // The list scrolled to its end ends over the field, not under the actions
  await page.getByTestId("sheet-search-row-Zurich").evaluate((row) => {
    let node: HTMLElement | null = row
    while (node && !(node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY !== "visible")) node = node.parentElement
    if (node) node.scrollTop = node.scrollHeight
  })
  await expect.poll(async () => field.top - (await box(page, "sheet-search-row-Zurich")).bottom).toBeCloseTo(7, 0)
  // Searching takes the bar and its title, not the sheet's name
  await page.getByTestId("sheet-search-field").locator("input").click()
  await expect(page.getByTestId("sheet-search-end")).toBeVisible()
  await expect(page.getByRole("dialog", { name: "Cities" })).toBeVisible()
  // Still over the actions with the keyboard up
  await expect.poll(async () => (await box(page, "sheet-search-field")).bottom <= (await box(page, "sheet-search-apply")).top).toBe(true)
})

test(`a glass chip cut by its row's edge blurs within its capsule's arc (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("tint-row-2")
  await row.scrollIntoViewIfNeeded()
  const chip = page.getByTestId("tint-plain-2")
  // Scroll the row until 13 of the chip shows at its leading edge, its trailing end with its arc
  await row.evaluate((element, id) => {
    const scroller = [element, ...element.querySelectorAll<HTMLElement>("*")].find((node) => node.scrollWidth > node.clientWidth + 1)!
    const target = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
    const by = target.getBoundingClientRect().right - 13 - scroller.getBoundingClientRect().left
    scroller.scrollLeft += by
  }, "tint-plain-2")
  // The blur's layer over the part that shows: cut to the whole capsule, moved by the part that is hidden
  const read = () =>
    chip.evaluate((element) => {
      const own = element.getBoundingClientRect()
      const layer = [...element.querySelectorAll<HTMLElement>("*")].find((node) => /blur/.test(getComputedStyle(node).backdropFilter) && node.style.clipPath.startsWith("path("))
      if (!layer) return null
      const box = layer.getBoundingClientRect()
      return { clip: layer.style.clipPath, layerWidth: box.width, chipWidth: own.width, chipHeight: own.height }
    })
  await expect.poll(async () => (await read())?.layerWidth ?? 0).toBeGreaterThan(10)
  const seen = (await read())!
  expect(seen.layerWidth).toBeLessThan(16)
  const radius = Math.min(seen.chipHeight / 2, seen.chipWidth / 2)
  // The path starts at the hidden part's far side (its top left corner, a radius in) and arcs with the capsule's radius
  // (the browser writes it back spaced: "M -19.97 0 H -9.26 A 22.14 22.14 …")
  const start = /^path\("M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*H\s*(-?[\d.]+)\s*A\s*([\d.]+)[\s,]+([\d.]+)/.exec(seen.clip)
  expect(start).not.toBeNull()
  const [, x, , , rx] = start!.map(Number)
  expect(x).toBeCloseTo(-(seen.chipWidth - seen.layerWidth) + radius, 0)
  expect(rx).toBeCloseTo(radius, 0)
})

for (const platform of ["ios", "android"] as const) {
  test(`accent counts keep the accent when the selection is recolored, and take their own role (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    // Each count's capsule (the element round its digits) and the chosen segment's label color
    const read = (id: string) =>
      page.getByTestId(id).evaluate((control) => {
        const capsule = (digits: string) => {
          const text = [...control.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === digits)!
          let node: Element | null = text
          while (node && getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)") node = node.parentElement
          return { fill: node ? getComputedStyle(node).backgroundColor : null, ink: getComputedStyle(text).color }
        }
        const day = [...control.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "Day")!
        return { counts: [capsule("3"), capsule("12")], chosen: getComputedStyle(day).color }
      })
    const accent = await read("badge-role-accent")
    for (const count of accent.counts) {
      expect(count.fill).toBe("rgb(2, 133, 255)")
      expect(count.ink).toBe("rgb(255, 255, 255)")
    }
    // Android's chosen segment is Material's primary: the recolor took there, the counts stayed
    if (platform === "android") expect(accent.chosen).toBe("rgb(17, 17, 17)")
    const own = await read("badge-role-own")
    for (const count of own.counts) {
      expect(count.fill).toBe("rgb(18, 52, 86)")
      expect(count.ink).toBe("rgb(254, 220, 186)")
    }
  })
}

test(`a button among a Text's words keeps its own label: its color and size, no span of the words (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const words = page.getByTestId("probe-words")
  await words.scrollIntoViewIfNeeded()
  const style = (element: Element) => [getComputedStyle(element).color, getComputedStyle(element).fontSize, getComputedStyle(element).fontFamily]
  const around = await words.evaluate(style)
  const name = await words.getByText("Anna", { exact: true }).evaluate(style)
  const label = await page.getByTestId("probe-words-button").getByText("Join", { exact: true }).evaluate(style)
  // The name: the words' color and size, its own face
  expect([name[0], name[1]]).toEqual([around[0], around[1]])
  expect(name[2]).not.toBe(around[2])
  // The label: the button's white on its accent, not the words' gray
  expect(label[0]).toBe("rgb(255, 255, 255)")
  expect(label[0]).not.toBe(around[0])
})

for (const platform of ["ios", "android"] as const) {
  test(`a disabled composer dims only its words and icons, its glass and field whole (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const composer = page.getByTestId("probe-composer-disabled")
    await composer.scrollIntoViewIfNeeded()
    const look = await composer.evaluate((root) => {
      // Nothing between the composer and its buttons or field is drawn see-through
      const faded = [...root.querySelectorAll("*")].filter((node) => Number(getComputedStyle(node).opacity) < 1 && !node.closest('[aria-hidden="true"]'))
      const input = root.querySelector("textarea") as HTMLTextAreaElement
      const alpha = (color: string) => Number(color.match(/rgba?\(([^)]+)\)/)![1].split(",")[3] ?? 1)
      return { faded: faded.length, readOnly: input.readOnly, ink: alpha(getComputedStyle(input).color) }
    })
    expect(look.faded).toBe(0)
    expect(look.readOnly).toBe(true)
    // The words in iOS's tertiary label, Material's on-surface at 38%
    expect(look.ink).toBeLessThan(0.45)
    await expect(page.getByTestId("probe-composer-disabled-add")).toBeDisabled()
    await expect(page.getByTestId("probe-composer-disabled-voice")).toBeDisabled()
    await expect(page.getByTestId("probe-composer-disabled-like")).toBeDisabled()
  })

  test(`a disabled field button with an icon of its own color dims it whole (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const button = page.getByTestId("probe-adornment-own")
    await button.scrollIntoViewIfNeeded()
    await expect(button).toBeDisabled()
    // By the disabled ink's alpha: Material's 38%, iOS's tertiary label's 30%
    const opacity = await button.evaluate((element) => Number(getComputedStyle(element.firstElementChild as HTMLElement).opacity))
    expect(opacity).toBeCloseTo(platform === "android" ? 0.38 : 0.3, 2)
  })

  test(`a message not sent keeps no checks, its retry beside it (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const message = page.getByTestId("probe-failed-receipt")
    await message.scrollIntoViewIfNeeded()
    await expect(message.getByRole("img", { name: /^(Sending|Sent|Read)$/ })).toHaveCount(0)
    if (platform === "ios") {
      // The messenger's: the red mark alone, no words under it
      await expect(page.getByTestId("probe-failed-receipt-retry")).toBeVisible()
      await expect(message.getByText("Not Delivered")).toHaveCount(0)
    } else await expect(message.getByText("Not Delivered")).toBeVisible()
  })
}

test(`a message sending shows the messenger's clock after its time, its hands turning (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const message = page.getByTestId("probe-sending")
  await message.scrollIntoViewIfNeeded()
  const clock = message.getByRole("img", { name: "Sending" })
  await expect(clock).toBeVisible()
  const look = () =>
    clock.evaluate((element) => {
      const face = element.querySelector("svg")!
      const [hour, minute] = [...face.parentElement!.children].slice(1) as HTMLElement[]
      const time = element.previousElementSibling as HTMLElement
      return {
        face: face.getBoundingClientRect().toJSON() as DOMRect,
        receipt: element.getBoundingClientRect().toJSON() as DOMRect,
        time: time.getBoundingClientRect().toJSON() as DOMRect,
        radius: Number(face.querySelector("circle")!.getAttribute("r")),
        hands: [hour, minute].map((hand) => getComputedStyle(hand.firstElementChild as HTMLElement).transform),
      }
    })
  const first = await look()
  // The messenger's: a circle of 11 (radius 5 to the stroke's middle), 3 after the time, 1 over the checks' box
  expect([first.face.width, first.face.height]).toEqual([11, 11])
  expect(first.radius).toBe(5)
  expect(first.face.left - first.time.right).toBeCloseTo(3, 0)
  expect(first.face.top - first.receipt.top).toBeCloseTo((13 - 11 * 1.21) / 2 + 11 * 0.968 - 8.47 - 1, 1)
  // The minute hand turns once a second
  await page.waitForTimeout(300)
  const later = await look()
  expect(later.hands[1]).not.toBe(first.hands[1])
})

for (const scheme of ["light", "dark"] as const) {
  test(`a service line's photo stands as the messenger's: 212 in a frame 2 out, 8 under the words, the next line 3.83 under it (ios ${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    const row = page.getByTestId("probe-service-photo")
    await row.scrollIntoViewIfNeeded()
    const look = await row.evaluate((element) => {
      const pill = element.firstElementChild as HTMLElement
      const photo = element.querySelector('[data-testid="probe-service-photo-photo"]') as HTMLElement
      const frame = photo.parentElement as HTMLElement
      const next = document.querySelector('[data-testid="probe-service-after"]')!.firstElementChild as HTMLElement
      const box = (node: Element) => node.getBoundingClientRect()
      const style = getComputedStyle(frame)
      const stroke = getComputedStyle(frame.lastElementChild as HTMLElement)
      return {
        pill: box(pill),
        frame: box(frame),
        photo: box(photo),
        next: box(next),
        photoRadius: getComputedStyle(photo).borderTopLeftRadius,
        frameRadius: style.borderTopLeftRadius,
        frameColor: style.backgroundColor,
        stroke: [stroke.borderTopWidth, stroke.borderTopColor],
      }
    })
    // The messenger's: the photo 212 with corners of 15.5, its frame 216 with corners of 16, centered under the line
    expect(look.photo.width).toBeCloseTo(212, 0)
    expect(look.photo.height).toBeCloseTo(212, 0)
    expect(look.frame.width).toBeCloseTo(216, 0)
    expect(look.photo.left - look.frame.left).toBeCloseTo(2, 0)
    expect(look.photoRadius).toBe("15.5px")
    expect(look.frameRadius).toBe("16px")
    expect(look.frame.left + look.frame.width / 2).toBeCloseTo(look.pill.left + look.pill.width / 2, 0)
    // The frame 8 under the words (the pill reaching 3.17 past them), the next line's pill 3.83 under the frame
    expect(look.frame.top - look.pill.bottom).toBeCloseTo(8 - (22 - 47 / 3) / 2, 1)
    expect(look.next.top - look.frame.bottom).toBeCloseTo(23 / 6, 1)
    // White by day with a blue-gray hairline at 50%, the incoming bubble's color at night with none to see
    // Half a point: a screen of 1x draws it as a pixel
    expect(["0.5px", "1px"]).toContain(look.stroke[0])
    if (scheme === "light") {
      expect(look.frameColor).toBe("rgb(255, 255, 255)")
      expect(look.stroke[1]).toBe("rgba(134, 169, 201, 0.5)")
    } else expect(look.stroke[1]).toBe(look.frameColor)
  })
}

test(`a service line's photo on Android: 212, 8 under the line, corners of 16`, async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const row = page.getByTestId("probe-service-photo")
  await row.scrollIntoViewIfNeeded()
  const look = await row.evaluate((element) => {
    const photo = element.querySelector('[data-testid="probe-service-photo-photo"]') as HTMLElement
    const words = element.firstElementChild as HTMLElement
    return { words: words.getBoundingClientRect(), photo: photo.getBoundingClientRect(), radius: getComputedStyle(photo).borderTopLeftRadius }
  })
  expect(look.photo.width).toBeCloseTo(212, 0)
  expect(look.photo.top - look.words.bottom).toBeCloseTo(8, 0)
  expect(look.radius).toBe("16px")
})

test(`a service line with a blank line keeps its capsules apart, its shape within its box (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("probe-service-blank")
  await row.scrollIntoViewIfNeeded()
  await expect(row.locator("path")).toHaveCount(1)
  const look = await row.evaluate((element) => {
    const pill = element.firstElementChild as HTMLElement
    return { pill: pill.getBoundingClientRect().height, shape: pill.querySelector("svg")!.getBoundingClientRect().height, d: pill.querySelector("path")!.getAttribute("d")! }
  })
  // Three lines of 15.67, the middle blank: the box 22 + 2 × 15.67 and the shape as tall; a capsule for each line with
  // words, the second two lines under the first, none hollowed into the other
  expect(look.pill).toBeCloseTo(22 + 94 / 3, 0)
  expect(look.shape).toBeCloseTo(look.pill, 0)
  const tops = [...look.d.matchAll(/M[\d.-]+ ([\d.-]+)/g)].map((match) => Number(match[1]))
  expect(tops).toHaveLength(2)
  expect(tops[0]).toBe(0)
  expect(tops[1]).toBeCloseTo(94 / 3, 1)
})


/**
 * `pressTarget="title"`: the card opens on a tap anywhere on it, its title is the button a screen reader and the
 * keyboard reach it by, and its own buttons stay buttons of their own (no button in a button); Card.Header `align`
 * stands the actions on the middle of the words, Card.Action keeps its buttons the token's gap apart (12 on iOS, 8 on
 * Android), and two descriptions stand line under line.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a card its title opens keeps its own controls, its actions centered and spaced by the token (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const card = page.getByTestId("card-opens")
    await card.scrollIntoViewIfNeeded()
    const state = page.getByTestId("card-opens-state")
    const roles = await card.evaluate((root) => {
      const title = Array.from(root.querySelectorAll('[role="button"]')).find((element) => element.textContent === "Lisbon guide")
      return {
        root: root.getAttribute("role"),
        // Out of the keyboard's order: no tab stop of its own
        focusable: (root.getAttribute("tabindex") ?? "-1") !== "-1",
        title: title ? { label: title.getAttribute("aria-label"), focusable: title.getAttribute("tabindex") === "0" } : null,
        nested: root.querySelectorAll('[role="button"] [role="button"], [role="button"] button, button button').length,
        buttons: Array.from(root.querySelectorAll('[role="button"], button')).map((element) => element.getAttribute("aria-label") ?? element.textContent),
      }
    })
    expect(roles).toMatchObject({ root: null, focusable: false, title: { label: "Open the Lisbon guide", focusable: true }, nested: 0 })
    expect(roles.buttons.slice(0, 4)).toEqual(["Open the Lisbon guide", "Like", "Share", "Save"])
    // A tap on the card's surface, on its title and on its own button
    const box = (await card.boundingBox())!
    await page.mouse.click(box.x + box.width - 24, box.y + box.height - 12)
    await expect(state).toHaveText("Opened 1, saved 0")
    await page.getByRole("button", { name: "Open the Lisbon guide" }).click()
    await expect(state).toHaveText("Opened 2, saved 0")
    await page.getByTestId("card-opens-save").click()
    await expect(state).toHaveText("Opened 2, saved 1")
    await page.getByTestId("card-opens-like").click()
    await expect(state).toHaveText("Opened 2, saved 1")
    // A page control of its own pages without opening the card
    const pages = (await page.getByTestId("card-opens-pages").boundingBox())!
    await page.mouse.click(pages.x + pages.width - 6, pages.y + pages.height / 2)
    await page.waitForTimeout(150)
    await expect(state).toHaveText("Opened 2, saved 1")
    // The keyboard reaches the title and opens the card with it
    await page.getByRole("button", { name: "Open the Lisbon guide" }).focus()
    await page.keyboard.press("Enter")
    await expect(state).toHaveText("Opened 3, saved 1")
    // The actions on the words' middle, the token apart
    const header = (await page.getByTestId("card-opens-header").boundingBox())!
    const actions = (await page.getByTestId("card-opens-actions").boundingBox())!
    expect(actions.y + actions.height / 2).toBeCloseTo(header.y + header.height / 2, 0)
    const like = (await page.getByTestId("card-opens-like").boundingBox())!
    const share = (await page.getByTestId("card-opens-share").boundingBox())!
    expect(share.x - (like.x + like.width)).toBeCloseTo(platform === "ios" ? 12 : 8, 0)
    // Two descriptions, line under line
    const lines = await card.evaluate((root) =>
      ["12 places to see", "Updated today"].map((words) => {
        const element = Array.from(root.querySelectorAll("*")).find((node) => node.textContent === words && !node.children.length)!
        const rect = element.getBoundingClientRect()
        return { top: rect.top, bottom: rect.bottom }
      }),
    )
    expect(lines[1].top).toBeCloseTo(lines[0].bottom, 1)
  })

  test(`a still skeleton does not pulse, and a redacted run of words is as wide as the words, unseen and unread (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const still = page.getByTestId("skeleton-still")
    await still.scrollIntoViewIfNeeded()
    const opacities: string[] = []
    for (let step = 0; step < 4; step += 1) {
      opacities.push(await still.evaluate((element) => getComputedStyle(element).opacity))
      await page.waitForTimeout(250)
    }
    expect(new Set(opacities)).toEqual(new Set(["1"]))
    const words = await page.getByTestId("skeleton-words").evaluate((element) => {
      const style = getComputedStyle(element)
      const probe = document.createElement("span")
      probe.textContent = element.textContent
      probe.style.font = style.font
      element.parentElement!.appendChild(probe)
      const width = probe.getBoundingClientRect().width
      probe.remove()
      return { width: element.getBoundingClientRect().width, words: width, fill: style.backgroundColor, ink: style.color, hidden: element.getAttribute("aria-hidden") }
    })
    expect(words.width).toBeCloseTo(words.words, 0)
    expect(words.fill).not.toBe("rgba(0, 0, 0, 0)")
    // The words clear over the band, not drawn again in its color over it
    expect(words.ink).toBe("rgba(0, 0, 0, 0)")
    expect(words.hidden).toBe("true")
  })
}

/**
 * SectionHeading: a page's section title in Title 2 bold (Material's Title Large on Android), 12 over its content and
 * 32 under the section before it; one that opens its collection is a button with a chevron right after its words, on
 * their line (Material's chevron on Android).
 */
for (const platform of ["ios", "android"] as const) {
  test(`a section heading names its section, 12 over its content and 32 under the one before, and opens its collection (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("headings").scrollIntoViewIfNeeded()
    await expect(page.getByRole("heading", { name: "Recently played" })).toBeVisible()
    const opens = page.getByRole("button", { name: "Top picks for you" })
    await expect(opens).toBeVisible()
    const plain = await box(page, "heading-plain")
    const plainContent = await box(page, "heading-plain-content")
    const heading = await box(page, "heading-opens")
    const content = await box(page, "heading-opens-content")
    expect(plainContent.top - plain.bottom).toBeCloseTo(12, 1)
    expect(heading.top - plainContent.bottom).toBeCloseTo(32, 1)
    expect(content.top - heading.bottom).toBeCloseTo(12, 1)
    // Content that keeps room inside its frame says so: the 32 and the 12 run to what it shows
    const inset = await box(page, "heading-inset")
    const insetContent = await box(page, "heading-inset-content")
    expect(inset.top - content.bottom).toBeCloseTo(32 - 8, 1)
    expect(insetContent.top - inset.bottom).toBeCloseTo(12 - 9, 1)
    const type = await page.getByTestId("heading-opens").evaluate((root) => {
      const words = Array.from(root.querySelectorAll("*")).find((node) => node.textContent === "Top picks for you" && !node.children.length)!
      const style = getComputedStyle(words)
      const range = document.createRange()
      range.selectNodeContents(words)
      const svg = root.querySelector("svg")!.getBoundingClientRect()
      const glyph = root.querySelector("svg path")!.getBoundingClientRect()
      const line = words.getBoundingClientRect()
      return {
        size: style.fontSize,
        line: style.lineHeight,
        weight: style.fontWeight,
        family: style.fontFamily,
        wordsEnd: range.getBoundingClientRect().right,
        mark: { left: svg.left, right: svg.right },
        glyph: { left: glyph.left, middle: glyph.top + glyph.height / 2 },
        lineMiddle: line.top + line.height / 2,
        end: root.getBoundingClientRect().right,
      }
    })
    expect(type).toMatchObject({ size: "22px", line: "28px" })
    if (platform === "ios") {
      expect(Number(type.weight) >= 700 || /bold/i.test(type.family)).toBe(true)
      // The chevron right after the words, not at the row's end
      expect(type.mark.left - type.wordsEnd).toBeGreaterThan(2)
      expect(type.mark.left - type.wordsEnd).toBeLessThan(10)
    } else {
      // Material's chevron right after the words (its glyph 8 in its 24 frame), not at the row's end
      expect(type.glyph.left - type.wordsEnd).toBeGreaterThan(4)
      expect(type.glyph.left - type.wordsEnd).toBeLessThan(12)
      expect(type.end - type.mark.right).toBeGreaterThan(40)
    }
    // On the words' line
    expect(Math.abs(type.glyph.middle - type.lineMiddle)).toBeLessThan(2)
    await opens.click()
    await expect(page.getByTestId("heading-state")).toHaveText("Opened 1")
    // Its target reaches 8 over and under the words' line, to 44, in a browser too
    await page.mouse.click(heading.left + 40, heading.top - 6)
    await expect(page.getByTestId("heading-state")).toHaveText("Opened 2")
    await page.mouse.click(heading.left + 40, heading.bottom + 6)
    await expect(page.getByTestId("heading-state")).toHaveText("Opened 3")
    // An ancestor that turns the pointer off turns the reach off too
    await page.getByTestId("headings").evaluate((root) => ((root as HTMLElement).style.pointerEvents = "none"))
    await page.mouse.click(heading.left + 40, heading.top - 6)
    await page.mouse.click(heading.left + 40, heading.top + 14)
    await page.waitForTimeout(150)
    await expect(page.getByTestId("heading-state")).toHaveText("Opened 3")
  })

  // The chevron's middle on the capitals' middle, as iOS sets a symbol beside words: in the system face, and in a
  // display face whose capitals stand high in a tight line (Georgia 24 on 26, its metrics the brand's) (a teammate's)
  test(`a section heading's chevron stands on its capitals' middle, in a brand's face too (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("heading-brand-opens").scrollIntoViewIfNeeded()
    for (const id of ["heading-opens", "heading-brand-opens"]) {
      const at = await page.getByTestId(id).evaluate((root) => {
        const words = Array.from(root.querySelectorAll("*")).find((node) => !node.children.length && (node.textContent ?? "").trim().length > 3 && !node.closest("svg"))!
        const style = getComputedStyle(words)
        // The baseline: a mark of no height standing on it
        const foot = document.createElement("span")
        foot.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline"
        words.appendChild(foot)
        const baseline = foot.getBoundingClientRect().bottom
        foot.remove()
        const context = document.createElement("canvas").getContext("2d")!
        context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const cap = context.measureText("H").actualBoundingBoxAscent
        const glyph = root.querySelector("svg path")!.getBoundingClientRect()
        const line = words.getBoundingClientRect()
        return { capMiddle: baseline - cap / 2, glyph: glyph.top + glyph.height / 2, line: line.height, size: style.fontSize, family: style.fontFamily, row: root.getBoundingClientRect().height }
      })
      expect(Math.abs(at.glyph - at.capMiddle), `${id}: ${JSON.stringify(at)}`).toBeLessThan(0.75)
      if (id === "heading-brand-opens") {
        expect(at.size).toBe("24px")
        expect(at.family).toContain("Georgia")
        // The row as tall as the words' line: the chevron takes no room of its own over or under it
        expect(at.row).toBeCloseTo(26, 0)
      }
    }
  })
}

/**
 * ListItem `action`: a row that opens a person and a Follow of its own at its end are two elements, the row's not
 * around the action's. A press on the row opens it, one on the action follows only; Tab reaches the row, then the action.
 */
for (const platform of ["ios", "android"] as const) {
  test(`a row's own action at its end is an element and a press of its own (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const row = page.getByTestId("row-action")
    await row.scrollIntoViewIfNeeded()
    const named = page.getByRole("button", { name: "Anna Petrova" })
    const follow = page.getByRole("button", { name: "Follow" })
    await expect(named).toHaveCount(1)
    await expect(follow).toHaveCount(1)
    // No button around a button
    expect(await follow.evaluate((element) => element.parentElement?.closest('[role="button"], button') == null)).toBe(true)
    expect(await named.evaluate((element) => element.querySelector('[role="button"], button') == null)).toBe(true)
    // The row's words are read once, by its element: the description is its hint
    await expect(named).toHaveAccessibleDescription("Designer")
    expect(await row.evaluate((root) => Array.from(root.querySelectorAll('[aria-hidden="true"]')).some((node) => node.textContent === "Anna PetrovaDesigner"))).toBe(true)
    const state = page.getByTestId("row-action-state")
    const frame = await box(page, "row-action")
    await page.mouse.click(frame.left + 60, frame.top + frame.height / 2)
    await expect(state).toHaveText("Opened 1, followed 0")
    await follow.click()
    await expect(state).toHaveText("Opened 1, followed 1")
    await named.focus()
    await page.keyboard.press("Enter")
    await expect(state).toHaveText("Opened 2, followed 1")
    await page.keyboard.press("Tab")
    await expect(follow).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(state).toHaveText("Opened 2, followed 2")
  })
}

/**
 * Pager on the web: a mouse dragged across the pages turns them as a finger does. The pages follow it; let go, they
 * rest on the nearest page, or on the next one past a flick; the click the drag ends with presses nothing.
 */
test("a mouse drags a pager's pages: they follow it, rest on the nearest or the next past a flick, and the drag presses nothing", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const frame = await box(page, "pager-drag")
  const state = page.getByTestId("pager-drag-state")
  const scrolled = () =>
    pager.evaluate((root) => (Array.from(root.querySelectorAll<HTMLElement>("*")).find((node) => /auto|scroll/.test(getComputedStyle(node).overflowX)) ?? root).scrollLeft)
  const x = frame.left + frame.width / 2
  // The page's ground, over its button
  const y = frame.top + 8
  // A slider on the page drags its own value, not the pages
  const slider = await box(page, "pager-drag-slider")
  await page.mouse.move(slider.left + slider.width / 2, slider.top + slider.height / 2)
  await page.mouse.down()
  await page.mouse.move(slider.left + slider.width / 2 - 80, slider.top + slider.height / 2, { steps: 8 })
  await page.mouse.up()
  expect(await scrolled()).toBe(0)
  await expect(state).not.toHaveText(/level 50$/)
  await expect(state).toHaveText(/^Page 0, pressed 0,/)
  // Held at 30% of a page, let go: back to the first (the drag starts on the page's button, which it does not press)
  const button = await box(page, "pager-drag-One")
  await page.mouse.move(button.left + button.width / 2, button.top + button.height / 2)
  await page.mouse.down()
  await page.mouse.move(button.left + button.width / 2 - frame.width * 0.3, button.top + button.height / 2, { steps: 8 })
  expect(await scrolled()).toBeCloseTo(frame.width * 0.3, -1)
  await page.waitForTimeout(200)
  await page.mouse.up()
  await expect.poll(scrolled).toBeCloseTo(0, 0)
  await expect(state).toHaveText(/^Page 0, pressed 0,/)
  // Held past half a page: the next
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - frame.width * 0.6, y, { steps: 8 })
  await page.waitForTimeout(200)
  await page.mouse.up()
  await expect(state).toHaveText(/^Page 1, pressed 0,/)
  await expect.poll(scrolled).toBeCloseTo(frame.width, 0)
  // A short flick: the next again
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - frame.width * 0.15, y, { steps: 3 })
  await page.mouse.up()
  await expect(state).toHaveText(/^Page 2, pressed 0,/)
  // A click with no drag presses
  await page.getByTestId("pager-drag-Three").click()
  await expect(state).toHaveText(/^Page 2, pressed 1,/)
})

/**
 * ElasticScrollView in a browser: UIScrollView's mouse drag, glide and rubber band, its pressure kept from the page, and
 * no press after a drag.
 */
test("an elastic scroll: a mouse drags it, a throw glides on, its ends stretch and spring back, a drag presses nothing", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("elastic-row")
  await row.scrollIntoViewIfNeeded()
  const state = page.getByTestId("elastic-row-state")
  expect(await row.evaluate((node) => getComputedStyle(node).overscrollBehaviorX)).toBe("contain")
  const frame = await box(page, "elastic-row")
  const scrolled = () => row.evaluate((node) => node.scrollLeft)
  const stretch = () => row.evaluate((node) => new DOMMatrix(getComputedStyle(node.firstElementChild!).transform).e)
  const setScroll = (to: "start" | "end") => row.evaluate((node, end) => (node.scrollLeft = end ? node.scrollWidth : 0), to === "end")
  const x = frame.left + frame.width / 2
  const y = frame.top + frame.height / 2
  // The content follows the mouse; held before the release, it stays
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 100, y, { steps: 8 })
  expect(await scrolled()).toBeGreaterThan(80)
  await page.waitForTimeout(200)
  const held = await scrolled()
  await page.mouse.up()
  await page.waitForTimeout(200)
  expect(await scrolled()).toBeCloseTo(held, 0)
  await expect(state).toHaveText("Pressed 0")
  // Thrown, it glides on after the release, slowing
  await setScroll("start")
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 120, y, { steps: 3 })
  await page.mouse.up()
  const released = await scrolled()
  await page.waitForTimeout(400)
  expect(await scrolled()).toBeGreaterThan(released + 30)
  await page.waitForTimeout(1500)
  await expect(state).toHaveText("Pressed 0")
  // Pulled past the start it stretches less than the pull, and springs back in about half a second
  await setScroll("start")
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 150, y, { steps: 10 })
  const pulled = await stretch()
  expect(pulled).toBeGreaterThan(20)
  expect(pulled).toBeLessThan(140)
  await page.mouse.up()
  await expect.poll(stretch, { timeout: 2500 }).toBeCloseTo(0, 0)
  // A trackpad pressing on the end stretches it, and it comes back once the trackpad goes quiet
  await setScroll("end")
  await page.mouse.move(x, y)
  for (let i = 0; i < 6; i++) await page.mouse.wheel(40, 0)
  expect(await stretch()).toBeLessThan(-5)
  await expect.poll(stretch, { timeout: 2500 }).toBeCloseTo(0, 0)
  // A click with no drag presses
  await setScroll("start")
  await page.getByTestId("elastic-row-0").click()
  await expect(state).toHaveText("Pressed 1")
})

/**
 * A trackpad's swipe with the inertia the system goes on with once the fingers lift, as wheel events: the fingers
 * at an even pace, then deltas falling a little each frame. Each about 16 ms apart, as a trackpad's frames.
 */
const trackpadSwipe = async (page: Page, across: number, fingers = 12, tail = 40) => {
  const way = Math.sign(across)
  for (let i = 0; i < fingers; i++) {
    await page.mouse.wheel(across, 0)
    await page.waitForTimeout(12)
  }
  for (let k = 1; k <= tail; k++) {
    const delta = Math.abs(across) * 0.94 ** k
    if (delta < 0.5) break
    await page.mouse.wheel(way * delta, 0)
    await page.waitForTimeout(12)
  }
}

/** A value sampled at every frame until `stop` is called: what a page reads frame by frame. */
const sampleFrames = (page: Page, testID: string, read: "scroll" | "stretch") =>
  page.getByTestId(testID).evaluate((root, what) => {
    const node = (what === "scroll" ? Array.from(root.querySelectorAll<HTMLElement>("*")).find((one) => /auto|scroll/.test(getComputedStyle(one).overflowX)) : root) ?? root
    const values: number[] = []
    const frame = () => {
      values.push(what === "scroll" ? node.scrollLeft : new DOMMatrix(getComputedStyle(node.firstElementChild!).transform).e)
      ;(window as unknown as { __frames?: number }).__frames = requestAnimationFrame(frame)
    }
    ;(window as unknown as { __values?: number[] }).__values = values
    frame()
  }, read)
const stopFrames = (page: Page) =>
  page.evaluate(() => {
    const own = window as unknown as { __frames?: number; __values?: number[] }
    cancelAnimationFrame(own.__frames!)
    return own.__values!
  })

/**
 * ElasticScrollView under a trackpad's swipe with its inertia, as UIScrollView under a finger's: the fingers pressing
 * on the end stretch it, and the inertia after them never presses on: a stretch the fingers made goes back as they
 * lift; a glide that runs into the end strikes it as a thrown scroll does, a small give that comes back. At rest half a
 * second after the last event.
 */
test("an elastic scroll under a trackpad's swipe: its inertia bounces the end a little and never presses on it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("elastic-row")
  await row.scrollIntoViewIfNeeded()
  const frame = await box(page, "elastic-row")
  const stretch = () => row.evaluate((node) => new DOMMatrix(getComputedStyle(node.firstElementChild!).transform).e)
  const length = await row.evaluate((node) => node.scrollWidth - node.clientWidth)
  await page.mouse.move(frame.left + frame.width / 2, frame.top + frame.height / 2)
  // The fingers lift short of the end, the inertia runs into it: a give of at most 40 that comes back
  await row.evaluate((node, to) => (node.scrollLeft = to), Math.max(0, length - 420))
  await page.waitForTimeout(100)
  await sampleFrames(page, "elastic-row", "stretch")
  await trackpadSwipe(page, 24)
  const last = Date.now()
  await expect.poll(stretch, { timeout: 2000, intervals: [16] }).toBeCloseTo(0, 0)
  const settled = Date.now() - last
  const values = await stopFrames(page)
  expect(Math.min(...values)).toBeGreaterThan(-40)
  expect(settled).toBeLessThan(500)
  expect(await row.evaluate((node) => node.scrollLeft)).toBeGreaterThan(length - 2)
  // The fingers press on the end and lift: the stretch they made goes back with the inertia, never growing under it
  await row.evaluate((node, to) => (node.scrollLeft = to), length)
  await page.waitForTimeout(100)
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(24, 0)
    await page.waitForTimeout(12)
  }
  const lifted = await stretch()
  expect(lifted).toBeLessThan(-5)
  await sampleFrames(page, "elastic-row", "stretch")
  for (let k = 1; k <= 40; k++) {
    await page.mouse.wheel(24 * 0.94 ** k, 0)
    await page.waitForTimeout(12)
  }
  // The first falling delta may still be the fingers' (slowing as they lift): one more frame's press at most
  const tail = await stopFrames(page)
  expect(Math.min(...tail)).toBeGreaterThan(lifted - 10)
  await expect.poll(stretch, { timeout: 600 }).toBeCloseTo(0, 0)
  // A long pull, 600 points of the fingers at the end, pulls the rubber band at half its length: a stretch of
  // (1 - 1 / (300 × 0.55 / d + 1)) × d, a quarter of the row or so, where the whole pull stretched it past a third
  await page.waitForTimeout(300)
  await row.evaluate((node, to) => (node.scrollLeft = to), length)
  await page.waitForTimeout(100)
  for (let i = 0; i < 25; i++) {
    await page.mouse.wheel(48, 0)
    await page.waitForTimeout(12)
  }
  const d = frame.width
  const half = (1 - 1 / ((300 * 0.55) / d + 1)) * d
  expect(Math.abs(-(await stretch()) - half)).toBeLessThan(6)
  await expect.poll(stretch, { timeout: 1200 }).toBeCloseTo(0, 0)
})

/**
 * Pager under a trackpad's swipe with its inertia, as a finger's swipe on a phone: one page a swipe, the pages
 * following the fingers and settling on the next page as they lift, the inertia eaten (never a second page, never
 * back), a swipe longer than a page held at the next; short of a third and slow, back on the page it left; a wheel's
 * notch turns a page. A row scrolling across on a page takes the wheel over it, and a page set from outside while a
 * swipe is settling is where the pages go.
 */
test("a pager under a trackpad's swipe turns one page, its inertia eaten, never moving back", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const frame = await box(page, "pager-drag")
  const state = page.getByTestId("pager-drag-state")
  const scrolled = () =>
    pager.evaluate((root) => (Array.from(root.querySelectorAll<HTMLElement>("*")).find((node) => /auto|scroll/.test(getComputedStyle(node).overflowX)) ?? root).scrollLeft)
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 8)
  // A swipe longer than a page is held at the next, and never pulled back to it
  await sampleFrames(page, "pager-drag", "scroll")
  await trackpadSwipe(page, 24, 24)
  await expect(state).toContainText("Page 1,")
  await page.waitForTimeout(700)
  const values = await stopFrames(page)
  await expect(state).toContainText("Page 1,")
  // Never back: each frame at or past the one before, and at rest on the page
  const back = values.slice(1).map((value, i) => values[i] - value)
  expect(Math.max(...back)).toBeLessThan(0.5)
  const stride = values[values.length - 1]
  expect(stride).toBeGreaterThan(frame.width * 0.8)
  // Back the other way, a swipe's length
  await sampleFrames(page, "pager-drag", "scroll")
  await trackpadSwipe(page, -24)
  await expect(state).toContainText("Page 0,")
  await page.waitForTimeout(700)
  const longer = await stopFrames(page)
  const forth = longer.slice(1).map((value, i) => value - longer[i])
  expect(Math.max(...forth)).toBeLessThan(0.5)
  expect(Math.min(...longer)).toBeGreaterThan(-0.5)
  // A short slow swipe goes back to its page
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(8, 0)
    await page.waitForTimeout(40)
  }
  await page.waitForTimeout(700)
  await expect(state).toContainText("Page 0,")
  // A wheel's notch turns a page
  await page.mouse.wheel(100, 0)
  await expect(state).toContainText("Page 1,")
  await page.waitForTimeout(500)
  // A row across on the page scrolls under the wheel; the pages stay
  const row = page.getByTestId("pager-drag-row")
  const rowBox = (await row.boundingBox())!
  await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2)
  const pagesAt = await scrolled()
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(30, 0)
    await page.waitForTimeout(16)
  }
  await expect.poll(() => row.evaluate((node) => node.scrollLeft)).toBeGreaterThan(20)
  await page.waitForTimeout(500)
  expect(await scrolled()).toBeCloseTo(pagesAt, 0)
  await expect(state).toContainText("Page 1,")
  // At either end of the row the wheel moves nothing: the pages are not scrolled through it
  for (const end of ["end", "start"] as const) {
    await row.evaluate((node, last) => (node.scrollLeft = last ? node.scrollWidth : 0), end === "end")
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(end === "end" ? 60 : -60, 0)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(500)
    expect(await scrolled()).toBeCloseTo(pagesAt, 0)
    await expect(state).toContainText("Page 1,")
  }
  // A page set from outside while a swipe is settling: the pages go there
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 8)
  await page.mouse.wheel(-30, 0)
  await page.getByTestId("pager-drag-last").evaluate((node) => (node as HTMLElement).click())
  await page.waitForTimeout(900)
  await expect(state).toContainText("Page 2,")
  expect(await scrolled()).toBeCloseTo(stride * 2, 0)
})

/** A paging ElasticScrollView: the mouse drag follows the pointer and rests on a page; the caller's transform stays under a stretch. */
test("a paging elastic scroll follows the mouse and rests on a page, its own transform kept", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pages = page.getByTestId("elastic-pages")
  await pages.scrollIntoViewIfNeeded()
  const frame = await box(page, "elastic-pages")
  const scrolled = () => pages.evaluate((node) => node.scrollLeft)
  const matrix = () => pages.evaluate((node) => {
    const m = new DOMMatrix(getComputedStyle(node.firstElementChild!).transform)
    return { d: m.d, e: m.e }
  })
  const x = frame.left + frame.width / 2
  const y = frame.top + frame.height / 2
  // Followed point by point, not snapped on each move
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 80, y, { steps: 8 })
  expect(await scrolled()).toBeGreaterThan(55)
  expect(await scrolled()).toBeLessThan(90)
  await page.waitForTimeout(200)
  await page.mouse.up()
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(0, 0)
  // Past half a page it rests on the next
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 130, y, { steps: 8 })
  await page.waitForTimeout(200)
  await page.mouse.up()
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(200, 0)
  expect((await matrix()).d).toBe(-1)
  // Pulled past the start, the stretch moves the content and its own turn stays
  await pages.evaluate((node) => (node.scrollLeft = 0))
  await page.waitForTimeout(700)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 100, y, { steps: 8 })
  const stretched = await matrix()
  expect(stretched.e).toBeGreaterThan(10)
  expect(stretched.d).toBe(-1)
  await page.mouse.up()
  await expect.poll(async () => (await matrix()).e, { timeout: 2500 }).toBeCloseTo(0, 0)
  expect((await matrix()).d).toBe(-1)
  // The caller turns it back: the next stretch keeps it upright and gives back the upright content
  await page.getByTestId("elastic-pages-turn").click()
  await expect.poll(async () => (await matrix()).d).toBe(1)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 100, y, { steps: 8 })
  expect((await matrix()).e).toBeGreaterThan(10)
  expect((await matrix()).d).toBe(1)
  await page.mouse.up()
  await expect.poll(async () => (await matrix()).e, { timeout: 2500 }).toBeCloseTo(0, 0)
  await page.waitForTimeout(300)
  expect((await matrix()).d).toBe(1)
})

/** A pager in a card that presses: a mouse press on a page that moves, any way, lets the card go and presses nothing. */
test("a press on a pager in a card is the pager's once it moves: the card lets go, the click presses nothing", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("press-cancel-pager")
  await pager.scrollIntoViewIfNeeded()
  const state = page.getByTestId("press-cancel-state")
  const frame = await box(page, "press-cancel-pager")
  // The page's ground, off its button, near its end so the drag stays on the page
  const x = frame.left + frame.width - 24
  const y = frame.top + 12
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(state).toHaveText(/^Held,/)
  // Dragged across: the pages follow and the card lets go of its press (its highlight goes)
  await page.mouse.move(x - 60, y, { steps: 8 })
  await expect(state).toHaveText(/^Free,/)
  // Held before the release: no flick, back to the first page
  await page.waitForTimeout(200)
  await page.mouse.up()
  await expect(state).toHaveText("Free, card 0, button 0, page 0, day")
  // The pages back in their place before the button is found
  const scrolled = () => pager.evaluate((node) => [node, ...node.querySelectorAll("*")].find((element) => element.scrollWidth > element.clientWidth + 1)?.scrollLeft)
  await expect.poll(scrolled).toBe(0)
  // Up and down over the button: not the pager's drag, yet no press of the button's or the card's
  const button = await box(page, "press-cancel-A")
  const bx = button.left + button.width / 2
  const by = button.top + button.height / 2
  await page.mouse.move(bx, by)
  await page.mouse.down()
  await page.mouse.move(bx, by + 30, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(150)
  await expect(state).toHaveText("Free, card 0, button 0, page 0, day")
  // A click that does not move presses: the button, then the card
  await page.mouse.click(bx, by)
  await expect(state).toHaveText("Free, card 0, button 1, page 0, day")
  await page.mouse.click(x, y)
  await expect(state).toHaveText("Free, card 1, button 1, page 0, day")
  // A drag along the segmented control on the page is the control's: its lens takes it to Night, the pages stay
  const segments = await box(page, "press-cancel-segments")
  const sy = segments.top + segments.height / 2
  await page.mouse.move(segments.left + segments.width / 4, sy)
  await page.mouse.down()
  await page.mouse.move(segments.left + (segments.width * 3) / 4, sy, { steps: 10 })
  await page.waitForTimeout(100)
  await page.mouse.up()
  await expect(state).toHaveText("Free, card 1, button 1, page 0, night")
  expect(await scrolled()).toBe(0)
})

/** A brand's weight for the section heading: a face of one weight in its weight, not bold. */
test("a section heading takes the brand's weight", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  // The example sets Inter a family a weight (interFonts): the weight is the face the theme gives it
  const faceOf = (id: string) => page.getByTestId(id).getByRole("heading").evaluate((node) => getComputedStyle(node).fontFamily)
  await page.getByTestId("heading-weight").scrollIntoViewIfNeeded()
  expect(await faceOf("heading-plain")).toContain("Inter_700Bold")
  expect(await faceOf("heading-weight")).toContain("Inter_400Regular")
  // The brand's own face is not tracked as the system's at 22
  const trackingOf = (id: string) => page.getByTestId(id).getByRole("heading").evaluate((node) => parseFloat(getComputedStyle(node).letterSpacing) || 0)
  expect(await trackingOf("heading-plain")).toBeLessThan(0)
  expect(await trackingOf("heading-brand")).toBe(0)
})

/** A bottom scroll edge under buttons that float higher: iOS's bar edge raised to 46 above their top, full below; Android's the same. */
for (const platform of ["ios", "android"] as const)
test(`a bottom scroll edge reaches 46 above the floating buttons' top, as iOS's bar edge raised (${platform})`, async ({ page }) => {
  await openGallery(page, { platform, scheme: "light", screen: "probes" })
  const edge = page.getByTestId("edge-reach")
  await edge.scrollIntoViewIfNeeded()
  const look = await edge.evaluate((node) => {
    const layers = Array.from(node.querySelectorAll<HTMLElement>("*")).filter((layer) => getComputedStyle(layer).maskImage !== "none")
    return {
      height: node.getBoundingClientRect().height,
      bottom: node.getBoundingClientRect().bottom - node.parentElement!.getBoundingClientRect().bottom,
      masks: layers.map((layer) => getComputedStyle(layer).maskImage),
      blurs: layers.map((layer) => getComputedStyle(layer).backdropFilter).filter((blur) => blur !== "none"),
    }
  })
  expect(look.height).toBe(164)
  expect(look.bottom).toBe(0)
  // Five blurs over one another and the veil; the lightest blur starts 46 higher than iOS's 110, whole by 132
  expect(look.blurs).toHaveLength(5)
  expect(look.masks[0]).toContain("132px")
  expect(look.masks[0]).toContain("156px")
  // The veil full at the screen's edge up to 50, gone at 164
  const veil = look.masks[look.masks.length - 1]
  expect(veil).toContain("50px")
  expect(veil).toMatch(/rgba\(0, 0, 0, 0\) 164px/)
})

/** A mouse press in a pager is held back as UIScrollView holds its content's touches back; a drag down is the sheet's. */
test("a press in a pager is held back: a drag at once lights nothing, a drag down pulls the sheet round it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("press-cancel-pager")
  await pager.scrollIntoViewIfNeeded()
  const state = page.getByTestId("press-cancel-state")
  const sheet = page.getByTestId("press-cancel-sheet")
  const scrolled = () => pager.evaluate((node) => [node, ...node.querySelectorAll("*")].find((element) => element.scrollWidth > element.clientWidth + 1)?.scrollLeft)
  const frame = await box(page, "press-cancel-pager")
  const x = frame.left + frame.width - 24
  const y = frame.top + 12
  // Dragged at once: the card never shows its press
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 40, y, { steps: 2 })
  await page.waitForTimeout(250)
  await expect(sheet).toHaveText("Pulled 0, pressed in 0, long 0")
  await page.mouse.up()
  await expect.poll(scrolled).toBe(0)
  // Dragged down: across the pager, the sheet round it takes it
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 40, { steps: 5 })
  await expect.poll(async () => Number((await sheet.textContent())?.match(/Pulled (-?\d+)/)?.[1])).toBeGreaterThan(25)
  await page.mouse.up()
  await expect(state).toHaveText("Free, card 0, button 0, page 0, day")
  expect(await sheet.textContent()).toMatch(/pressed in 0, long 0$/)
  // Held still, the press shows, and a click presses the card
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(state).toHaveText(/^Held,/)
  await page.mouse.up()
  await expect(state).toHaveText("Free, card 1, button 0, page 0, day")
  // A quick click presses too
  await page.mouse.click(x, y)
  await expect(state).toHaveText("Free, card 2, button 0, page 0, day")
  // A pager of one photo: a drag on it presses nothing, a click presses the card
  const single = await box(page, "press-cancel-single")
  const singleState = page.getByTestId("press-cancel-single-state")
  await page.mouse.move(single.left + single.width / 2, single.top + 20)
  await page.mouse.down()
  await page.mouse.move(single.left + single.width / 2 - 60, single.top + 20, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(150)
  await expect(singleState).toHaveText("Single card 0")
  await page.mouse.click(single.left + single.width / 2, single.top + 20)
  await expect(singleState).toHaveText("Single card 1")
  const count = async (name: string) => Number((await sheet.textContent())?.match(new RegExp(`${name} (-?\\d+)`))?.[1])
  const cardsNow = async () => Number((await state.textContent())?.match(/card (\d+)/)?.[1])
  // Dragged up, across the pager, and nothing round it takes it: nothing in the card presses, short or long
  await pager.scrollIntoViewIfNeeded()
  const again = await box(page, "press-cancel-pager")
  const pressIns = await count("pressed in")
  const cardCount = await cardsNow()
  await page.mouse.move(x, again.top + 80)
  await page.mouse.down()
  await page.mouse.move(x, again.top + 30, { steps: 2 })
  await page.waitForTimeout(900)
  expect(await count("pressed in")).toBe(pressIns)
  expect(await count("long")).toBe(0)
  await page.mouse.up()
  await page.waitForTimeout(150)
  expect(await cardsNow()).toBe(cardCount)
  // Held till it shows, then dragged down: the card lets go and the sheet takes the drag
  await page.mouse.move(x, again.top + 12)
  await page.mouse.down()
  await expect(state).toHaveText(/^Held,/)
  await page.mouse.move(x, again.top + 82, { steps: 7 })
  await expect.poll(() => count("Pulled")).toBeGreaterThan(55)
  await expect(state).toHaveText(/^Free,/)
  await page.mouse.up()
  await page.waitForTimeout(150)
  expect(await cardsNow()).toBe(cardCount)
  // The window loses the pointer while the press is held back: it never shows, and its release presses nothing
  const before = await count("pressed in")
  await page.mouse.move(x, again.top + 12)
  await page.mouse.down()
  await page.evaluate(() => window.dispatchEvent(new Event("blur")))
  await page.waitForTimeout(300)
  expect(await count("pressed in")).toBe(before)
  await page.mouse.up()
  await page.waitForTimeout(150)
  expect(await cardsNow()).toBe(cardCount)
  // A field in a pager: its clear button keeps the field focused, as React's handler for the press still has it
  const fieldPager = page.getByTestId("press-cancel-field-pager")
  await fieldPager.scrollIntoViewIfNeeded()
  const field = fieldPager.locator("input")
  await field.click()
  await field.fill("abc")
  await fieldPager.getByRole("button", { name: "Clear" }).click()
  await expect(field).toHaveValue("")
  await expect(field).toBeFocused()
})

/** A line's capitals start where the face puts them: the theme's cap inset is the browser's own, face by face. */
test("the theme's cap inset is where a line's capitals start, in the kit's face, the system's and a brand's", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const read = async (id: string) => JSON.parse((await page.getByTestId(id).textContent()) ?? "{}") as Record<string, number>
  const insets = await read("cap-inset")
  const brand = await read("cap-inset-brand")
  const variable = await read("cap-inset-variable")
  const android = await read("cap-inset-android")
  const alias = await read("cap-inset-alias")
  // The browser's: half the leading over the face's box, then the face's room over an H
  const measured = await page.evaluate(async () => {
    await document.fonts.ready
    const context = document.createElement("canvas").getContext("2d")!
    const inset = (font: string, size: number, line: number) => {
      context.font = `${size}px ${font}`
      const box = context.measureText("H")
      return (line - box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2 + box.fontBoundingBoxAscent - box.actualBoundingBoxAscent
    }
    // A variable as the page resolves it (this page sets no --font-sans: the face it inherits)
    const probe = document.createElement("span")
    probe.style.fontFamily = "var(--font-sans)"
    document.body.appendChild(probe)
    const variable = getComputedStyle(probe).fontFamily
    probe.remove()
    return { sans: inset("Inter_400Regular", 17, 22), system: inset("system-ui", 17, 22), title: inset("Inter_400Regular", 34, 41), systemTitle: inset("system-ui", 34, 41), variable: inset(variable, 34, 41) }
  })
  expect(Math.abs(insets.sans - measured.sans)).toBeLessThan(0.05)
  expect(Math.abs(insets.title - measured.title)).toBeLessThan(0.05)
  if (process.platform === "darwin") expect(Math.abs(insets.system - measured.system)).toBeLessThan(0.05)
  // A face given as a CSS variable is the face the page resolves it to; the system face is the browser's (a Mac's SF)
  // under Android's look as well
  expect(Math.abs(variable.title - measured.variable)).toBeLessThan(0.05)
  if (process.platform === "darwin") expect(Math.abs(android.title - measured.systemTitle)).toBeLessThan(0.05)
  // react-native-web's System, its system stack
  if (process.platform === "darwin") expect(Math.abs(alias.title - measured.systemTitle)).toBeLessThan(0.05)
  // A brand's face by its token, its ascent and descent in whole pixels as the browser lays a line out
  expect(brand.georgia).toBeCloseTo((22 - Math.round(0.917 * 17) - Math.round(0.219 * 17)) / 2 + Math.round(0.917 * 17) - 0.692 * 17, 2)
})

/** A face the page's own CSS sets is the face measured: a variable it overrides, a stack ending in one of its own. */
test("the theme's cap inset takes the face the page resolves a family to", async ({ page }) => {
  await page.addInitScript(() => {
    const set = () => {
      document.documentElement?.style.setProperty("--probe-face", "system-ui")
      document.documentElement?.style.setProperty("--probe-fallback", "system-ui")
    }
    set()
    document.addEventListener("readystatechange", set)
  })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const read = async (id: string) => JSON.parse((await page.getByTestId(id).textContent()) ?? "{}") as Record<string, number>
  const own = await read("cap-inset-page")
  const stack = await read("cap-inset-stack")
  const measured = await page.evaluate(async () => {
    await document.fonts.ready
    const context = document.createElement("canvas").getContext("2d")!
    const inset = (font: string) => {
      context.font = `34px ${font}`
      const box = context.measureText("H")
      return (41 - box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2 + box.fontBoundingBoxAscent - box.actualBoundingBoxAscent
    }
    return { system: inset("system-ui"), inter: inset("Inter_400Regular") }
  })
  expect(Math.abs(own.title - measured.system)).toBeLessThan(0.05)
  expect(Math.abs(stack.title - measured.inter)).toBeLessThan(0.05)
})

/**
 * A verified photo's label, by default: a short light leaning forward crosses it in a second, easing in and out, lit
 * only on the outline, and comes again after two seconds' rest.
 */
test("a badge's glint sweeps across its outline now and then", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const badge = page.getByTestId("badge-glint")
  await badge.scrollIntoViewIfNeeded()
  const frame = (await badge.boundingBox())!
  // One light, on the outline's ring the line's width in from the edge, leaning forward by 25 degrees
  const band = badge.locator("rect")
  await expect(band).toHaveCount(1)
  const ring = await badge.locator("clipPath path").getAttribute("d")
  expect(ring!.match(/M /g)).toHaveLength(2)
  expect(await badge.locator("clipPath path").getAttribute("clip-rule")).toBe("evenodd")
  expect(await band.locator("xpath=..").getAttribute("transform")).toBe("skewX(-25)")
  expect((await badge.locator("stop").nth(2).getAttribute("stop-color"))?.toLowerCase()).toBe("#ffffff")
  // A third of the badge wide
  expect(Number(await band.getAttribute("width")) / frame.width).toBeCloseTo(0.3, 2)
  // Its course over four seconds: across in a second, out of sight for one, and across again
  const lean = frame.height * Math.tan((25 * Math.PI) / 180)
  const width = Number(await band.getAttribute("width"))
  const samples = await band.evaluate(async (rect) => {
    const out: { t: number; x: number }[] = []
    const start = performance.now()
    while (performance.now() - start < 4000) {
      // Its x, and the browser's animation of it along (a CSS transform)
      const moved = getComputedStyle(rect).transform
      out.push({ t: performance.now() - start, x: (rect as SVGRectElement).x.baseVal.value + (moved === "none" ? 0 : new DOMMatrixReadOnly(moved).e) })
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return out
  })
  const crossing = samples.filter((sample) => sample.x > -width + 0.5 && sample.x < frame.width + lean - 0.5)
  expect(crossing.length).toBeGreaterThan(10)
  // The passes: runs of frames on the badge, each a second or less, a second's rest between them
  const passes: { t: number; x: number }[][] = []
  for (const sample of crossing) {
    const last = passes[passes.length - 1]
    if (last && sample.t - last[last.length - 1].t < 200) last.push(sample)
    else passes.push([sample])
  }
  for (const pass of passes) {
    expect(pass[pass.length - 1].t - pass[0].t).toBeLessThan(1100)
    // From the start to the end, never back
    for (let index = 1; index < pass.length; index++) expect(pass[index].x).toBeGreaterThanOrEqual(pass[index - 1].x - 0.01)
  }
  const whole = passes.filter((pass) => pass[pass.length - 1].t - pass[0].t > 700)
  expect(whole.length).toBeGreaterThan(0)
  // Two passes in four seconds at least, a second's rest between them (and the light's way in and out off the badge)
  expect(passes.length).toBeGreaterThan(1)
  const rest = passes[1][0].t - passes[0][passes[0].length - 1].t
  expect(rest).toBeGreaterThan(800)
  expect(rest).toBeLessThan(1700)
  // Its look: a color, the line's ring as wide as asked and a glow's ring inside it
  const look = page.getByTestId("badge-glint-sweep-look")
  await expect(look.locator("rect")).toHaveCount(2)
  await expect(look.locator("clipPath")).toHaveCount(2)
  expect((await look.locator("stop").nth(2).getAttribute("stop-color"))?.toLowerCase()).toBe("#ffd37a")
})

/** A badge hidden (a screen pushed over it, `display: none`) and shown again: its glint goes on, sweep and orbit. */
test("a badge's glint goes on after the badge was hidden and shown again", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const toggle = page.getByTestId("badge-glint-hide")
  await toggle.scrollIntoViewIfNeeded()
  const read = () =>
    page.evaluate(() => ({
      x: ((rect: SVGRectElement | null) => (rect ? rect.x.baseVal.value + (getComputedStyle(rect).transform === "none" ? 0 : new DOMMatrixReadOnly(getComputedStyle(rect).transform).e) : NaN))(document.querySelector('[data-testid="badge-glint-hidden"] rect')),
      offset: parseFloat(getComputedStyle(document.querySelector('[data-testid="badge-glint-hidden-orbit"] path[stroke-dasharray]')!).strokeDashoffset),
    }))
  await toggle.click()
  await expect(page.getByTestId("badge-glint-hidden")).toBeHidden()
  await page.waitForTimeout(400)
  await toggle.click()
  await expect(page.getByTestId("badge-glint-hidden")).toBeVisible()
  await page.waitForTimeout(200)
  const before = await read()
  await page.waitForTimeout(400)
  const after = await read()
  expect(Number.isFinite(before.x) && Number.isFinite(before.offset)).toBe(true)
  expect(after.x).not.toBeCloseTo(before.x, 1)
  expect(after.offset).not.toBeCloseTo(before.offset, 1)
})

/**
 * A spectrum, as Spotify rings its Wrapped chip: the whole outline lit in peach, light blue, violet and green, each
 * blending into the next, flowing round it clockwise once in 7.5 seconds. Its line is 1.5 with a glow inside it, so it
 * shows on a label's own color as well as on a dark one, and it reaches the badge's edges.
 */
test("a badge's spectrum glint lights its whole outline in colors that flow round it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "probes" })
  const badge = page.getByTestId("badge-glint-spectrum")
  await badge.scrollIntoViewIfNeeded()
  const parts = badge.locator("path[stroke-dasharray]")
  const read = () =>
    parts.evaluateAll((paths) => ({
      at: performance.now(),
      parts: paths.map((path) => {
        const total = (path as SVGPathElement).getTotalLength()
        return {
          // The path goes three times round
          turn: total / 3,
          dash: Number(path.getAttribute("stroke-dasharray")!.split(/[ ,]+/)[0]),
          offset: parseFloat(getComputedStyle(path).strokeDashoffset),
          stroke: (path.getAttribute("stroke") ?? "").toLowerCase(),
          width: Number(path.getAttribute("stroke-width")),
          // The glow's dashes are in a group faint as a whole
          group: Number(path.parentElement?.getAttribute("opacity") ?? 1),
        }
      }),
    }))
  const before = await read()
  const first = before.parts.filter((part) => part.group === 1)
  // Dashes end to end, one turn of the outline together, every 2pt or so, a 1.5pt line
  expect(first.length).toBeGreaterThanOrEqual(24)
  const turn = first[0].turn
  expect(first.length).toBeGreaterThanOrEqual(Math.round(turn / 2) - 1)
  const covered = first.reduce((sum, part) => sum + part.dash - 0.5, 0)
  expect(covered / turn).toBeCloseTo(1, 2)
  expect(first.every((part) => part.width === 1.5)).toBe(true)
  // The glow on by default: a ring of dashes twice as wide inside the line, faint as a whole (0.3), each dash opaque
  const glowing = before.parts.filter((part) => part.group < 1)
  expect(glowing.length).toBeGreaterThanOrEqual(12)
  expect(glowing.every((part) => part.width === 3 && part.group === 0.3)).toBe(true)
  // The drawing fills the badge to its edges, though a browser measures the badge in whole pixels
  const fits = await badge.evaluate((el) => {
    const outer = el.getBoundingClientRect()
    const svg = el.querySelector("svg")!.getBoundingClientRect()
    return [svg.width - outer.width, svg.height - outer.height, svg.x - outer.x]
  })
  for (const gap of fits) expect(Math.abs(gap)).toBeLessThan(0.05)
  // The colors: the measured peach on the first, and four distinct hues among them
  const rgb = (value: string) => {
    const hex = /^#([0-9a-f]{6})$/.exec(value)
    if (hex) return [0, 2, 4].map((at) => parseInt(hex[1].slice(at, at + 2), 16))
    return (/rgba?\((\d+), (\d+), (\d+)/.exec(value) ?? []).slice(1).map(Number)
  }
  expect(rgb(first[0].stroke)).toEqual([0xec, 0xb8, 0x6e])
  const hue = ([r, g, b]: number[]) => {
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    if (max === min) return 0
    const h = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min)
    return (h * 60 + 360) % 360
  }
  const hues = new Set(first.map((part) => Math.round(hue(rgb(part.stroke)) / 60) % 6))
  expect(hues.size).toBeGreaterThanOrEqual(3)
  // All move on together, clockwise (the offsets fall), at a turn in 7.5 seconds; a turn's end starts the next
  await page.waitForTimeout(750)
  const after = await read()
  const moved = after.parts.filter((part) => part.group === 1).map((part, index) => (((first[index].offset - part.offset) % turn) + turn) % turn)
  for (const step of moved) expect(step).toBeCloseTo(moved[0], 1)
  const pace = moved[0] / turn / ((after.at - before.at) / 1000)
  expect(pace).toBeGreaterThan(1 / 7.5 / 1.6)
  expect(pace).toBeLessThan((1 / 7.5) * 1.6)
  // Its own colors in any form (a name, a translucent rgba), blended as a gradient, a wider line and a glow inside it
  const look = page.getByTestId("badge-glint-spectrum-look").locator("path[stroke-dasharray]")
  const own = await look.evaluateAll((paths) =>
    paths.map((path) => ({ stroke: path.getAttribute("stroke"), width: Number(path.getAttribute("stroke-width")), opacity: Number(path.parentElement?.getAttribute("opacity") ?? 1) })),
  )
  const line = own.filter((part) => part.opacity === 1)
  const glow = own.filter((part) => part.opacity < 1)
  // The glow ring lies inside the line, its dashes twice as long
  expect(glow.length).toBeGreaterThanOrEqual(12)
  expect(glow.length).toBeLessThan(line.length)
  expect(line.every((part) => part.width === 2)).toBe(true)
  expect(glow.every((part) => part.width === 4)).toBe(true)
  expect(rgb((line[0].stroke ?? "").toLowerCase())).toEqual([255, 0, 0])
  // Halfway to the translucent blue: a violet, not a block of either, and half as far clear
  const half = line[Math.round(line.length / 4)].stroke ?? ""
  const [red, , blue] = rgb(half)
  expect(red).toBeGreaterThan(60)
  expect(blue).toBeGreaterThan(60)
  expect(Number(/, ([\d.]+)\)$/.exec(half)?.[1])).toBeCloseTo(0.75, 1)
  // `glow: false` takes the glow away: the line alone
  const plain = page.getByTestId("badge-glint-spectrum-plain")
  await expect(plain.locator("path[stroke-dasharray]").first()).toBeAttached()
  expect(await plain.locator("g[opacity] path").count()).toBe(0)
})

/** An orbit: a light runs round the outline, full in its middle, fading toward both ends. */
test("a badge's glint goes round its outline", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const badge = page.getByTestId("badge-glint-orbit")
  await badge.scrollIntoViewIfNeeded()
  const parts = badge.locator("path[stroke-dasharray]")
  // The line's eight layers
  await expect(parts).toHaveCount(8)
  const read = () =>
    parts.evaluateAll((paths) =>
      paths.map((path) => {
        const total = (path as SVGPathElement).getTotalLength()
        const dash = Number(path.getAttribute("stroke-dasharray")!.split(/[ ,]+/)[0])
        const from = -parseFloat(getComputedStyle(path).strokeDashoffset)
        return { total, dash, from, to: from + dash, color: path.getAttribute("stroke"), width: Number(path.getAttribute("stroke-width")) }
      }),
    )
  const started = Date.now()
  const first = await read()
  // Each layer stays on its path, twice round the outline, never across the path's end: the light never breaks
  for (const part of first) {
    expect(part.from).toBeGreaterThanOrEqual(-0.5)
    expect(part.to).toBeLessThanOrEqual(part.total + 0.5)
  }
  // The line covers half the outline, white over the picture, 1 wide at its middle and thinner toward its ends
  const line = first
  const around = line[0].total / 2
  expect(line[0].dash / around).toBeCloseTo(0.5, 1)
  expect(line[0].color?.toLowerCase()).toBe("#ffffff")
  expect(line[line.length - 1].width).toBeCloseTo(1, 2)
  expect(line[0].width).toBeLessThan(0.6)
  // It moves on at an even pace: once round in 8 seconds
  await page.waitForTimeout(400)
  const next = await read()
  const elapsed = Date.now() - started
  const moved = (((next[0].from - line[0].from) % around) + around) % around
  expect(moved / around).toBeGreaterThan((0.6 * 400) / 8000)
  expect(moved / around).toBeLessThan((1.4 * elapsed) / 8000)
  // Its look: a color, a width, the glow's five layers inside the edge under the line's eight
  const look = page.getByTestId("badge-glint-look").locator("path[stroke-dasharray]")
  await expect(look).toHaveCount(13)
  expect((await look.last().getAttribute("stroke"))?.toLowerCase()).toBe("#ffd37a")
  expect(Number(await look.last().getAttribute("stroke-width"))).toBeCloseTo(2, 2)
})

/** A small page control's and a card's measures, as their helpers give them, are the ones they draw. */
for (const platform of ["ios", "android"] as const) {
  test(`page control and card metrics match what they draw (${platform})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
    const id = platform === "android" ? "metrics-android" : "metrics"
    const values = page.getByTestId(`${id}-values`)
    await values.scrollIntoViewIfNeeded()
    const { pages, card } = JSON.parse((await values.textContent()) ?? "{}")
    // Small dots are 5 on both platforms, in the 16 capsule
    expect(pages.inset).toBe(5.5)
    // The control takes its thickness of room, its dots the inset in from its edges
    const control = page.getByTestId(`${id}-pages`)
    const drawn = await control.evaluate((node) => {
      const frame = node.getBoundingClientRect()
      const dots = [...node.querySelectorAll("div")].map((dot) => dot.getBoundingClientRect()).filter((r) => r.width > 0 && r.width < 8 && Math.abs(r.width - r.height) < 0.01)
      const room = (node.parentElement as HTMLElement).getBoundingClientRect()
      return { room: room.height, dot: dots[0].height, top: dots[0].top - (frame.top + frame.height / 2) }
    })
    expect(drawn.room).toBeCloseTo(pages.thickness, 1)
    expect(drawn.dot).toBeCloseTo(pages.dot, 1)
    expect(drawn.top + pages.thickness / 2).toBeCloseTo(pages.inset, 1)
    // The card's parts stand its gap apart, its words its inset in from its edge
    const frame = (await page.getByTestId(`${id}-card`).boundingBox())!
    const header = (await page.getByTestId(`${id}-card-header`).boundingBox())!
    const content = (await page.getByTestId(`${id}-card-content`).boundingBox())!
    expect(content.y - (header.y + header.height)).toBeCloseTo(card.gap, 1)
    expect(header.x - frame.x).toBeCloseTo(card.inset, 1)
  })
}

/** A badge's case: lower case set by the language's rules and raised to its x-height's middle; capitals as they are. */
test("a badge's text case sets the words and their optical centre", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const words = (id: string) => page.getByTestId(id).locator("div[dir], span").filter({ hasText: /online/i }).last()
  await page.getByTestId("badge-case-none").scrollIntoViewIfNeeded()
  await expect(page.getByTestId("badge-case-none")).toHaveText("Online")
  await expect(page.getByTestId("badge-case-lower")).toHaveText("online")
  await expect(page.getByTestId("badge-case-upper")).toHaveText("ONLINE")
  const top = async (id: string) => (await words(id).boundingBox())!.y - (await page.getByTestId(id).boundingBox())!.y
  // Raised by half what the capitals pass the x-height: SF's 13pt, about 1.1
  const raised = (await top("badge-case-none")) - (await top("badge-case-lower"))
  expect(raised).toBeGreaterThan(0.8)
  expect(raised).toBeLessThan(1.6)
  expect(await top("badge-case-upper")).toBeCloseTo(await top("badge-case-none"), 1)
  // A weight of its own
  const face = await words("badge-case-upper").evaluate((node) => `${getComputedStyle(node).fontWeight} ${getComputedStyle(node).fontFamily}`)
  expect(face).toMatch(/^700 |700|bold/i)
})

/** A label and a counter take the four sizes: a label in iOS's text sizes, a counter in its own proportion. */
test("a label and a counter take their sizes", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("badge-label-md").scrollIntoViewIfNeeded()
  for (const [size, height, font] of [["sm", 20, 12], ["md", 24, 13], ["lg", 28, 15], ["xl", 32, 17]] as const) {
    const badge = page.getByTestId(`badge-label-${size}`)
    expect((await badge.boundingBox())!.height).toBeCloseTo(height, 0)
    expect(await badge.locator("div[dir], span").filter({ hasText: "New" }).last().evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBe(font)
  }
  // 20.666 round 13 at md: round 15, 23.85 tall
  const counter = (await page.getByTestId("badge-counter-lg").boundingBox())!
  expect(counter.height).toBeCloseTo((20.666 * 15) / 13, 0)
  expect(counter.width).toBeGreaterThanOrEqual(counter.height - 0.5)
})

/** Content that fits along an ElasticScrollView does not move under a wheel, across or down, unless it is to bounce always. */
test("an elastic scroll whose content fits stays still under a wheel, unless it bounces always", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("elastic-fit-row").scrollIntoViewIfNeeded()
  const shift = (id: string, axis: "e" | "f") => page.getByTestId(id).evaluate((node, which) => new DOMMatrix(getComputedStyle(node.firstElementChild!).transform)[which as "e" | "f"], axis)
  const press = async (id: string, dx: number, dy: number) => {
    const frame = (await page.getByTestId(id).boundingBox())!
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2)
    for (let i = 0; i < 15; i++) await page.mouse.wheel(dx, dy)
  }
  // Across and down: nothing moves
  await press("elastic-fit-row", 30, 0)
  expect(await shift("elastic-fit-row", "e")).toBe(0)
  expect(await page.getByTestId("elastic-fit-row").evaluate((node) => node.scrollLeft)).toBe(0)
  await press("elastic-fit-column", 0, 30)
  expect(await shift("elastic-fit-column", "f")).toBe(0)
  // A dragged mouse leaves it still too
  const frame = (await page.getByTestId("elastic-fit-row").boundingBox())!
  await page.mouse.move(frame.x + 100, frame.y + 16)
  await page.mouse.down()
  await page.mouse.move(frame.x + 20, frame.y + 16, { steps: 6 })
  expect(await shift("elastic-fit-row", "e")).toBe(0)
  await page.mouse.up()
  // Bouncing always: it stretches on the rubber band, less than the pull (450 in a view 120 wide, at half its length
  // and no faster than a hand: about 50), and comes back
  await press("elastic-fit-bounce", 30, 0)
  const stretched = -(await shift("elastic-fit-bounce", "e"))
  expect(stretched).toBeGreaterThan(35)
  expect(stretched).toBeLessThan(65)
  await expect.poll(() => shift("elastic-fit-bounce", "e"), { timeout: 2500 }).toBeCloseTo(0, 0)
})

/**
 * A glass chip under a finger, as Maps' filters: it grows to 1.12 and turns white at the touch, its label dims to 17%
 * and its chevron goes out 150ms on (or at a quick release), and let go it is its size again and its label comes back;
 * a drag is a scroll's and lifts nothing.
 */
test("a glass chip lifts under the finger, its label lit after a moment or at the release", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const chip = page.getByTestId("glass-lift")
  await chip.scrollIntoViewIfNeeded()
  const scale = () => chip.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)
  const label = () => chip.getByText("All Cuisines").evaluate((node) => Number(getComputedStyle(node.parentElement!).opacity))
  const chevron = () => chip.locator("svg").last().evaluate((node) => Number(getComputedStyle(node.parentElement!).opacity))
  const white = () =>
    chip.evaluate((node) => {
      const veil = [...node.querySelectorAll("div")].find((el) => getComputedStyle(el).backgroundColor === "rgb(255, 255, 255)")
      return veil ? Number(getComputedStyle(veil).opacity) : -1
    })
  const frame = (await chip.boundingBox())!
  const x = frame.x + frame.width / 2
  const y = frame.y + frame.height / 2
  // Held: it grows and whitens at once, and its label lights a moment on
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect.poll(scale, { timeout: 300 }).toBeCloseTo(1.12, 2)
  await expect.poll(white, { timeout: 300 }).toBeCloseTo(1, 1)
  await expect.poll(label, { timeout: 600 }).toBeCloseTo(0.17, 2)
  expect(await chevron()).toBe(0)
  // Let go: its size at once, the label and the chevron back
  await page.mouse.up()
  await expect.poll(scale, { timeout: 300 }).toBeCloseTo(1, 2)
  await expect.poll(label, { timeout: 1000 }).toBe(1)
  expect(await chevron()).toBe(1)
  await expect.poll(white, { timeout: 1500 }).toBe(0)
  // A quick tap lights the label at the release
  await page.mouse.down()
  await page.mouse.up()
  expect(await label()).toBeLessThan(0.9)
  await expect.poll(label, { timeout: 1000 }).toBe(1)
  // A drag is a scroll's: it lets the capsule go, unlit
  await page.waitForTimeout(600)
  await page.mouse.down()
  await expect.poll(scale, { timeout: 300 }).toBeCloseTo(1.12, 2)
  await page.mouse.move(x + 30, y, { steps: 4 })
  await expect.poll(scale, { timeout: 300 }).toBeCloseTo(1, 2)
  await page.mouse.up()
  await expect.poll(label, { timeout: 1000 }).toBe(1)
  // Pressed at its edge and let go off it: the window hears the release, and the chip is its size again
  await page.waitForTimeout(600)
  await page.mouse.move(frame.x + 4, y)
  await page.mouse.down()
  await expect.poll(scale, { timeout: 300 }).toBeCloseTo(1.12, 2)
  await page.mouse.move(frame.x - 2, y)
  await page.mouse.up()
  await expect.poll(scale, { timeout: 300 }).toBeCloseTo(1, 2)
  await expect.poll(white, { timeout: 1500 }).toBe(0)
  // The app's own transform stays under the lift
  const moved = page.getByTestId("glass-lift-moved")
  expect(await moved.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).e)).toBeCloseTo(24, 1)
  // A key's press is no finger's: the chip dims as any chip does
  await chip.focus()
  await page.keyboard.down("Enter")
  await expect.poll(() => chip.evaluate((node) => Number(getComputedStyle(node).opacity)), { timeout: 500 }).toBeCloseTo(0.7, 2)
  await page.keyboard.up("Enter")
  await expect.poll(() => chip.evaluate((node) => Number(getComputedStyle(node).opacity)), { timeout: 500 }).toBe(1)
})


/** The scroll of a carousel's pictures, sampled each frame for `ms`. */
const sampleCarousel = (carousel: Locator, ms: number) =>
  carousel.evaluate(async (root, span) => {
    // The scroll itself (with a gap, the box round it reaches past it too)
    const node = [...root.querySelectorAll("div")].find((element) => element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(element).overflowX))!
    const out: { t: number; x: number }[] = []
    const start = performance.now()
    while (performance.now() - start < span) {
      out.push({ t: performance.now() - start, x: node.scrollLeft })
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return out
  }, ms)

/**
 * A carousel of pictures, as a post's on an iPhone: dragged and let go, the pictures land on the next one on
 * UIScrollView's paging spring (on from the speed let go at, at rest in about a third of a second, never past it), and
 * the count over the corner comes up and goes three seconds after.
 */
test("a carousel's pictures follow a mouse and land on the next on iOS's paging spring", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "carousel" })
  const carousel = page.getByTestId("carousel")
  await carousel.scrollIntoViewIfNeeded()
  const box = (await carousel.boundingBox())!
  const first = (await page.getByTestId("carousel-picture-0").boundingBox())!
  // At rest the first picture fills the carousel, the count out of sight, the dots below
  expect(first.x).toBeCloseTo(box.x, 0)
  expect(first.width).toBeCloseTo(box.width, 0)
  const counter = page.getByTestId("carousel-counter")
  const shown = () => counter.evaluate((node) => Number(getComputedStyle(node).opacity))
  expect(await shown()).toBe(0)
  await expect(page.getByTestId("carousel-dots")).toBeVisible()
  // Dragged a third of the way and let go moving
  const y = first.y + first.height / 2
  await page.mouse.move(box.x + box.width * 0.8, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 4 })
  const sampling = sampleCarousel(carousel, 1200)
  await page.mouse.move(box.x + box.width * 0.45, y, { steps: 2 })
  await page.mouse.up()
  const samples = await sampling
  const width = first.width
  const last = samples[samples.length - 1]
  expect(last.x).toBeCloseTo(width, 0)
  // Onward only, never past the picture
  for (let index = 1; index < samples.length; index++) expect(samples[index].x).toBeGreaterThanOrEqual(samples[index - 1].x - 0.5)
  expect(Math.max(...samples.map((sample) => sample.x))).toBeLessThanOrEqual(width + 0.5)
  // From halfway to within a point of it: the spring's tail, a few hundred milliseconds
  const half = samples.find((sample) => sample.x >= width / 2)!
  const there = samples.find((sample) => sample.x >= width - 1)!
  expect(there.t - half.t).toBeLessThan(600)
  // The count came up with the second picture, and goes three seconds after the rest
  await expect.poll(shown, { timeout: 500 }).toBe(1)
  await expect(counter).toHaveText("2/4")
  await page.waitForTimeout(1200)
  expect(await shown()).toBe(1)
  await expect.poll(shown, { timeout: 3000 }).toBe(0)
})

/** A gap keeps the pictures apart only while they move, and a page the app sets slides there on the same spring. */
test("a carousel's gap shows only while its pictures move, and the app's page slides to its place", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "carousel" })
  const carousel = page.getByTestId("carousel-gap")
  await carousel.scrollIntoViewIfNeeded()
  const box = (await carousel.boundingBox())!
  const picture = (index: number) => page.getByTestId(`carousel-gap-picture-${index}`).boundingBox()
  const first = (await picture(0))!
  expect(first.x).toBeCloseTo(box.x, 0)
  expect(first.width).toBeCloseTo(box.width, 0)
  // Held past halfway: 12 between the first picture and the second
  const y = first.y + first.height / 2
  await page.mouse.move(box.x + box.width * 0.9, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 8 })
  await page.waitForTimeout(150)
  const a = (await picture(0))!
  const b = (await picture(1))!
  expect(b.x - (a.x + a.width)).toBeCloseTo(12, 0)
  await page.mouse.up()
  // At rest the second picture fills it edge to edge
  await expect.poll(async () => (await picture(1))!.x, { timeout: 1500 }).toBeCloseTo(box.x, 0)
  // Come to rest, the carousel tells the app (its dots on the second page): the app's page is the second
  await expect(page.getByTestId("carousel-gap-dots")).toHaveAttribute("aria-valuenow", "2")
  // On the way it told the app where the pictures stood on each frame: between two pages, then at rest on the second
  const told = page.getByTestId("carousel-gap-position")
  await expect(told).toHaveText(/^At 1\.00, /)
  expect(Number((await told.textContent())!.match(/between ([\d.]+)/)![1])).toBeGreaterThan(0.2)
  // The app's next page: from rest, onward, to its place
  const sampling = sampleCarousel(carousel, 1000)
  await page.getByTestId("carousel-next").click()
  const samples = await sampling
  const stride = first.width + 12
  expect(samples[samples.length - 1].x).toBeCloseTo(2 * stride, 0)
  for (let index = 1; index < samples.length; index++) expect(samples[index].x).toBeGreaterThanOrEqual(samples[index - 1].x - 0.5)
  const moving = samples.filter((sample) => sample.x > stride + 1 && sample.x < 2 * stride - 1)
  expect(moving.length).toBeGreaterThan(5)
  expect((await picture(2))!.x).toBeCloseTo(box.x, 0)
})

test("a carousel flicked fast near the next picture lands on it without passing it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "carousel" })
  const carousel = page.getByTestId("carousel")
  await carousel.scrollIntoViewIfNeeded()
  const box = (await carousel.boundingBox())!
  const y = box.y + box.width * 0.3
  // Dragged a third of the way, then the rest in two quick moves and let go at speed, a sixth of a picture short
  await page.mouse.move(box.x + box.width * 0.9, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 4 })
  await page.waitForTimeout(150)
  const sampling = sampleCarousel(carousel, 900)
  await page.mouse.move(box.x + box.width * 0.4, y)
  await page.mouse.move(box.x + box.width * 0.25, y)
  await page.mouse.up()
  const samples = await sampling
  const width = box.width
  expect(samples[samples.length - 1].x).toBeCloseTo(width, 0)
  for (let index = 1; index < samples.length; index++) expect(samples[index].x).toBeGreaterThanOrEqual(samples[index - 1].x - 0.5)
  expect(Math.max(...samples.map((sample) => sample.x))).toBeLessThanOrEqual(width + 0.5)
})

test("a carousel whose gap is off a whole pixel still tells its page, and a pager's tall page scrolls in its room", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "carousel" })
  const carousel = page.getByTestId("carousel-half")
  await carousel.scrollIntoViewIfNeeded()
  const box = (await carousel.boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.9, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByTestId("carousel-half-page")).toHaveText("Page 2")
  // Its dots stand in a capsule (dotsBackground prominent); the first carousel's have none
  const capsule = (id: string) =>
    page.getByTestId(id).evaluate((root) =>
      [root, ...Array.from(root.querySelectorAll("*"))].some((node) => {
        const color = getComputedStyle(node).backgroundColor
        return color !== "rgba(0, 0, 0, 0)" && color !== "transparent" && node.getBoundingClientRect().width > 30
      }),
    )
  expect(await capsule("carousel-half-dots")).toBe(true)
  expect(await capsule("carousel-dots")).toBe(false)
  const second = (await page.getByTestId("carousel-half-picture-1").boundingBox())!
  expect(Math.abs(second.x - box.x)).toBeLessThan(1)
  // The pager 200pt high: its page as high, its long list scrolling inside it
  const tall = page.getByTestId("pager-tall-scroll")
  await tall.scrollIntoViewIfNeeded()
  const scroll = await tall.evaluate((node) => {
    node.scrollTop = 300
    return { client: node.clientHeight, height: node.scrollHeight, top: node.scrollTop }
  })
  expect(scroll.client).toBeCloseTo(200, 0)
  expect(scroll.height).toBeGreaterThan(1000)
  expect(scroll.top).toBeCloseTo(300, 0)
})

/** A spoiler's groups of dust: each one's opacity and transform as the page computes them, and its dots. */
function inkGroups(spoiler: Locator) {
  return spoiler.evaluate((node) =>
    Array.from(node.querySelectorAll("svg")).map((svg) => {
      const twinkle = svg.parentElement!
      const wander = twinkle.parentElement!
      const path = svg.querySelector("path")!
      return {
        opacity: Number(getComputedStyle(twinkle).opacity),
        animation: getComputedStyle(twinkle).animationName,
        drift: getComputedStyle(wander).transform,
        dots: (path.getAttribute("d") ?? "").split("M").length - 1,
        width: svg.getBoundingClientRect().width,
      }
    }),
  )
}

test("a spoiler's ink twinkles and drifts by CSS over each hidden line, no script a frame", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "spoiler" })
  const spoiler = page.getByTestId("spoiler")
  await spoiler.scrollIntoViewIfNeeded()
  // Two lines of body text: 22pt each, as wide as the longest line
  const box = (await spoiler.boundingBox())!
  expect(box.height).toBeCloseTo(44, 0)
  expect(box.width).toBeCloseTo(220, 0)
  const first = await inkGroups(spoiler)
  expect(first).toHaveLength(8)
  // Dust in every group, about one dot in eight square points of the band over both lines
  const dots = first.reduce((sum, group) => sum + group.dots, 0)
  expect(dots).toBeGreaterThan(400)
  expect(dots).toBeLessThan(900)
  first.forEach((group) => expect(group.dots).toBeGreaterThan(20))
  // Each group runs keyframes of its own: no two groups at one opacity, about half the dust showing
  first.forEach((group) => expect(group.animation).not.toBe("none"))
  const mean = first.reduce((sum, group) => sum + group.opacity, 0) / first.length
  expect(mean).toBeGreaterThan(0.25)
  expect(mean).toBeLessThan(0.75)
  // Over half a cycle every group comes and goes and stands a little elsewhere, whatever its phase at the start
  const samples = [first]
  for (let step = 0; step < 6; step++) {
    await page.waitForTimeout(180)
    samples.push(await inkGroups(spoiler))
  }
  first.forEach((_, index) => {
    const seen = samples.map((sample) => sample[index].opacity)
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.3)
    expect(new Set(samples.map((sample) => sample[index].drift)).size).toBeGreaterThan(1)
  })
  // The page renders nothing a frame for it: no node under the spoiler changes while it moves
  const changes = await spoiler.evaluate(
    (node) =>
      new Promise<number>((resolve) => {
        let count = 0
        const watch = new MutationObserver((records) => (count += records.length))
        watch.observe(node, { subtree: true, attributes: true, childList: true, characterData: true })
        setTimeout(() => {
          watch.disconnect()
          resolve(count)
        }, 500)
      }),
  )
  expect(changes).toBe(0)
  // Lines by shares of the width: the first as wide as the spoiler, the second six tenths, in the secondary label
  const share = page.getByTestId("spoiler-share")
  const wide = (await share.boundingBox())!
  expect(wide.width).toBeGreaterThan(300)
  const span = await share.evaluate((node) => {
    const boxes = Array.from(node.querySelectorAll("path")).flatMap((path) => {
      const svg = path.ownerSVGElement!.getBoundingClientRect()
      const own = (path as SVGPathElement).getBBox()
      return [{ left: svg.left + own.x, right: svg.left + own.x + own.width, top: own.y, bottom: own.y + own.height }]
    })
    return { right: Math.max(...boxes.map((each) => each.right)) - node.getBoundingClientRect().left }
  })
  expect(span.right).toBeLessThanOrEqual(wide.width + 0.5)
  expect(span.right).toBeGreaterThan(wide.width - 4)
})

test("a spoiler's ink stands still with reduced motion, and a press reveals its text", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "spoiler" })
  const spoiler = page.getByTestId("spoiler")
  await spoiler.scrollIntoViewIfNeeded()
  const first = await inkGroups(spoiler)
  expect(first).toHaveLength(8)
  first.forEach((group) => expect(group.opacity).toBeCloseTo(0.7, 2))
  await page.waitForTimeout(300)
  expect(await inkGroups(spoiler)).toEqual(first)
  // Read as one piece of hidden text; the one a press reveals is a button
  await expect(page.getByRole("button", { name: "Hidden ending" })).toBeVisible()
  await page.getByTestId("spoiler-reveal").click()
  await expect(page.getByTestId("spoiler-revealed")).toBeVisible()
})

/**
 * In a phone's browser a finger dragged up on a pager scrolls the page the pager stands in: a pager of one photo (a
 * still scroll view, which react-native-web gives `touch-action: none`) as much as one of several, whose sideways
 * scroll leaves a vertical pan to the page.
 */
test.describe("a pager in a phone's browser leaves a vertical finger to the page", () => {
  test.use({ hasTouch: true, isMobile: true })

  for (const id of ["press-cancel-single", "press-cancel-pager"]) {
    test(id, async ({ page }) => {
      await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
      const pager = page.getByTestId(id)
      await pager.scrollIntoViewIfNeeded()
      // What scrolls the screen: the pager's nearest ancestor that scrolls up and down, or the document
      const scrolled = () =>
        pager.evaluate((element) => {
          let around = element.parentElement
          while (around && !(/(auto|scroll)/.test(getComputedStyle(around).overflowY) && around.scrollHeight > around.clientHeight)) around = around.parentElement
          return Math.round((around ?? document.scrollingElement!).scrollTop)
        })
      const box = (await pager.boundingBox())!
      const before = await scrolled()
      const cdp = await page.context().newCDPSession(page)
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] })
      for (let step = 1; step <= 10; step++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - step * 15 }] })
        await page.waitForTimeout(16)
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
      await expect.poll(async () => (await scrolled()) - before, { timeout: 2000 }).toBeGreaterThan(60)
    })
  }
})

/**
 * A pager that does not turn by a swipe keeps its scroll view enabled in a browser (for a finger to reach the page),
 * so a wheel over it reaches the pager: in a move set by `page` it leaves the move be, landing on the page asked for
 * with no page of the pager's own on the way.
 */
test("a wheel over a pager that does not turn leaves its move to the page asked for", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "carousel" })
  const pager = page.getByTestId("pager-still")
  await pager.scrollIntoViewIfNeeded()
  const box = (await pager.boundingBox())!
  await page.getByTestId("pager-still-move").click()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let step = 0; step < 6; step++) {
    await page.mouse.wheel(0, 20)
    await page.waitForTimeout(30)
  }
  await page.waitForTimeout(1000)
  await expect(page.getByTestId("pager-still-changes")).toHaveText("Changed by the pager: none")
  const left = await pager.evaluate((element) => {
    const scroller = Array.from(element.querySelectorAll("div")).find((node) => getComputedStyle(node).overflowX === "hidden" && node.scrollWidth > node.clientWidth)!
    return Math.round(scroller.scrollLeft / scroller.clientWidth)
  })
  expect(left).toBe(2)
})

/**
 * iOS 26's minimize: one spring with no bounce (SwiftUI's duration 0.38): the capsule closes to the selected tab's
 * circle 28 from the bar's start, the search circle shrinks from 62 to 48, the accessory comes down into the row
 * between them and its words cross-fade to the row's; an expand runs it back. Reduce Motion takes the bar there at once.
 */
/**
 * Minimized, the accessory stands in the row between the two circles: a press and a pointer over it reach it, not the
 * row of the bar (as wide as the bar), and the circles stay theirs, expanded as well.
 */
test("a minimized tab bar's accessory and circles take the presses over them", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("morph-toggle").scrollIntoViewIfNeeded()
  const hits = (testID: string) =>
    page.evaluate((id) => {
      const target = document.querySelector(`[data-testid="${id}"]`)!
      const rect = target.getBoundingClientRect()
      const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
      return top != null && target.contains(top)
    }, testID)
  const circleHit = (name: string) =>
    page.evaluate((label) => {
      const bar = document.querySelector('[data-testid="morph-bar"]')!
      const tab = [...bar.querySelectorAll('[role="tab"]')].find((each) => each.getAttribute("aria-label")?.startsWith(label))!
      const rect = tab.getBoundingClientRect()
      const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
      return top != null && tab.contains(top)
    }, name)
  expect(await hits("morph-words")).toBe(true)
  await page.getByTestId("morph-toggle").click()
  await page.waitForTimeout(900)
  expect(await hits("morph-words-inline")).toBe(true)
  expect(await circleHit("Inbox")).toBe(true)
  expect(await circleHit("Search")).toBe(true)
})

/**
 * A tab's badge stands over the bar's glass, as UITabBar's: while the bar minimizes and expands, the selected tab's
 * badge is drawn whole over the capsule closing in on it, not cut by its round edge, and so at rest.
 */
test("a tab bar's badge is drawn whole while the bar minimizes and expands, and at rest", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("morph-toggle").scrollIntoViewIfNeeded()
  // On every frame: the badges seen (their own opacity and their layers') that a clipping box cuts, by four points on
  // their edges against each clipping ancestor's rounded box
  const watch = () =>
    page.evaluate(() => {
      const log: { seen: number; cut: number }[] = []
      ;(window as unknown as { badges: unknown }).badges = log
      const start = performance.now()
      const opacity = (node: Element | null) => {
        let all = 1
        for (let at = node; at; at = at.parentElement) all *= Number(getComputedStyle(at).opacity)
        return all
      }
      const inside = (x: number, y: number, box: DOMRect, radius: number) => {
        if (x < box.left - 0.5 || x > box.right + 0.5 || y < box.top - 0.5 || y > box.bottom + 0.5) return false
        const cx = Math.min(Math.max(x, box.left + radius), box.right - radius)
        const cy = Math.min(Math.max(y, box.top + radius), box.bottom - radius)
        return Math.hypot(x - cx, y - cy) <= radius + 0.5
      }
      const tick = () => {
        const bar = document.querySelector('[data-testid="morph-bar"]')!
        let seen = 0
        let cut = 0
        for (const text of bar.querySelectorAll("*")) {
          if (text.children.length > 0 || text.textContent !== "2") continue
          let badge = text.parentElement
          while (badge && badge !== bar && getComputedStyle(badge).backgroundColor === "rgba(0, 0, 0, 0)") badge = badge.parentElement
          if (!badge || badge === bar || opacity(badge) < 0.05) continue
          seen++
          const r = badge.getBoundingClientRect()
          const points = [
            [r.left + r.width / 2, r.top + 1],
            [r.left + r.width / 2, r.bottom - 1],
            [r.left + 1, r.top + r.height / 2],
            [r.right - 1, r.top + r.height / 2],
          ]
          for (let at = badge.parentElement; at && at !== document.body; at = at.parentElement) {
            const style = getComputedStyle(at)
            if (style.overflowX === "visible" && style.overflowY === "visible") continue
            const box = at.getBoundingClientRect()
            const radius = Math.min(parseFloat(style.borderTopRightRadius) || 0, box.width / 2, box.height / 2)
            if (points.some(([x, y]) => !inside(x, y, box, radius))) {
              cut++
              break
            }
          }
        }
        log.push({ seen, cut })
        if (performance.now() - start < 900) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  const frames = async () => {
    await page.waitForTimeout(1000)
    return (await page.evaluate(() => (window as unknown as { badges: unknown }).badges)) as { seen: number; cut: number }[]
  }
  for (const label of ["minimize", "expand"]) {
    await watch()
    await page.getByTestId("morph-toggle").click()
    const log = await frames()
    expect(log.filter((frame) => frame.seen > 0).length, label).toBeGreaterThan(10)
    expect(log.filter((frame) => frame.cut > 0), label).toEqual([])
  }
})

test("a tab bar minimizes and expands on one spring with no bounce, its accessory's words cross-fading", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const bar = page.getByTestId("morph-bar")
  await page.getByTestId("morph-toggle").scrollIntoViewIfNeeded()
  const barBox = (await bar.boundingBox())!
  // The expanded capsule: from 10 before its first tab to 10 past its last
  const tabs = await bar.getByRole("tab").evaluateAll((all) => all.map((tab) => tab.getBoundingClientRect().toJSON() as DOMRect))
  const capsule = { left: tabs[0].left - 10, width: tabs[2].right + 10 - (tabs[0].left - 10) }
  type Sample = { at: number; capsule: { left: number; width: number } | null; words: number | null; inline: number | null }
  // Samples the redrawn capsule and the two words' opacities on every frame for a while after the button
  const run = async () => {
    await page.evaluate(() => {
      const samples: unknown[] = []
      ;(window as unknown as { morph: unknown[] }).morph = samples
      const start = performance.now()
      const opacity = (id: string) => {
        const words = document.querySelector(`[data-testid="${id}"]`)
        return words?.parentElement ? Number(getComputedStyle(words.parentElement).opacity) : null
      }
      const tick = () => {
        const morph = document.querySelector('[data-testid="morph-bar-morph"]')
        const rect = morph?.getBoundingClientRect()
        samples.push({ at: performance.now() - start, capsule: rect ? { left: rect.left, width: rect.width } : null, words: opacity("morph-words"), inline: opacity("morph-words-inline") })
        if (performance.now() - start < 1100) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await page.getByTestId("morph-toggle").click()
    await page.waitForTimeout(1200)
    return (await page.evaluate(() => (window as unknown as { morph: unknown[] }).morph)) as Sample[]
  }
  const moving = (samples: Sample[]) => samples.filter((sample) => sample.capsule != null) as (Sample & { capsule: { left: number; width: number } })[]

  // Minimize: the capsule shrinks to 48 without going under it, within about 0.4 s, and goes once it rests
  const down = await run()
  const shrinking = moving(down)
  expect(shrinking.length).toBeGreaterThan(5)
  expect(shrinking[0].capsule.width).toBeGreaterThan(48 + 0.6 * (capsule.width - 48))
  for (let at = 1; at < shrinking.length; at++) expect(shrinking[at].capsule.width).toBeLessThanOrEqual(shrinking[at - 1].capsule.width + 0.01)
  expect(Math.min(...shrinking.map((sample) => sample.capsule.width))).toBeGreaterThan(47.9)
  const near = shrinking.find((sample) => sample.capsule.width < 49)!
  // (critically damped at 2π / 0.38: within a point of the end of its 227 after 0.42 s)
  expect(near.at - shrinking[0].at).toBeLessThan(520)
  expect(down[down.length - 1].capsule).toBeNull()
  // The words cross-fade: the row's come up as the others go
  const crossing = shrinking.filter((sample) => sample.words != null && sample.inline != null && sample.inline > 0.2 && sample.inline < 0.8)
  expect(crossing.length).toBeGreaterThan(0)
  for (const sample of crossing) expect(sample.words! + sample.inline!).toBeCloseTo(1, 1)
  await expect(page.getByTestId("morph-words")).toHaveCount(0)
  // The copy that faded out left the app's ref on its accessory's words
  await page.getByTestId("morph-ref").click()
  await expect(page.getByTestId("morph-ref")).toHaveText("held")
  // At rest: the bar's own capsule, 48 at 28 from its start, the selected tab alone in it
  const alone = (await bar.getByRole("tab", { name: "Inbox, 2" }).boundingBox())!
  expect(alone.x - 4 - barBox.x).toBeCloseTo(28, 0)
  expect(shrinking[shrinking.length - 1].capsule.left - barBox.x).toBeCloseTo(28, 0)

  // Expand: back to the capsule it was, never past it
  const up = await run()
  const growing = moving(up)
  expect(growing.length).toBeGreaterThan(5)
  for (let at = 1; at < growing.length; at++) expect(growing[at].capsule.width).toBeGreaterThanOrEqual(growing[at - 1].capsule.width - 0.01)
  expect(Math.max(...growing.map((sample) => sample.capsule.width))).toBeLessThan(capsule.width + 0.1)
  expect(growing[growing.length - 1].capsule.width).toBeCloseTo(capsule.width, 0)
  expect(growing[growing.length - 1].capsule.left).toBeCloseTo(capsule.left, 0)
  await expect(bar.getByRole("tab")).toHaveCount(4)

  // A tap while the bar expands waits for the tabs to come: where the minimized tab stood, Home is still on its way
  await page.getByTestId("morph-toggle").click()
  await page.waitForTimeout(1000)
  await expect(bar.getByRole("tab")).toHaveCount(2)
  await page.getByTestId("morph-toggle").click()
  await page.mouse.click(alone.x + alone.width / 2, alone.y + alone.height / 2)
  await page.waitForTimeout(1000)
  await expect(bar.getByRole("tab", { name: "Inbox, 2" })).toHaveAttribute("aria-selected", "true")

  // Reduce Motion: no spring, the new look at once
  await page.emulateMedia({ reducedMotion: "reduce" })
  const instant = await run()
  expect(moving(instant)).toHaveLength(0)
  await expect(bar.getByRole("tab")).toHaveCount(2)
})

/**
 * iOS 18's zoom transition, as Music opens its player from the mini player: the sheet grows out of the view it is
 * given, from its frame to the sheet's own, fading in over the first fifth, and shrinks back into it as it closes.
 */
test("a sheet whose view comes as it opens keeps its content, and the focus in it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const opener = page.getByTestId("zoom-late")
  await opener.scrollIntoViewIfNeeded()
  await opener.click()
  await page.waitForTimeout(1200)
  await expect(opener).toContainText("mounted 1")
  expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') != null)).toBe(true)
})

test("a sheet zooms out of the view it comes from and back into it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const sourceView = page.getByTestId("zoom-source")
  await sourceView.scrollIntoViewIfNeeded()
  const from = (await sourceView.boundingBox())!
  type Frame = { at: number; x: number; y: number; width: number; height: number; opacity: number } | null
  const sample = async (act: () => Promise<void>) => {
    await page.evaluate(() => {
      const frames: unknown[] = []
      ;(window as unknown as { zoom: unknown[] }).zoom = frames
      const start = performance.now()
      const tick = () => {
        const clip = document.querySelector('[data-testid="zoom-sheet-zoom"]')
        const rect = clip?.getBoundingClientRect()
        frames.push(rect ? { at: performance.now() - start, x: rect.x, y: rect.y, width: rect.width, height: rect.height, opacity: Number(getComputedStyle(clip!).opacity) } : null)
        if (performance.now() - start < 1100) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await act()
    await page.waitForTimeout(1200)
    return ((await page.evaluate(() => (window as unknown as { zoom: unknown[] }).zoom)) as Frame[]).filter((frame) => frame != null) as NonNullable<Frame>[]
  }
  // Opening: from the view's frame, faint, to the sheet's own across the screen
  const opening = await sample(() => sourceView.click())
  expect(opening.length).toBeGreaterThan(5)
  const first = opening[0]
  expect(Math.abs(first.width - from.width)).toBeLessThan(20)
  expect(Math.abs(first.x - from.x)).toBeLessThan(10)
  expect(first.y).toBeGreaterThan(from.y - 60)
  expect(first.opacity).toBeLessThan(0.6)
  for (let at = 1; at < opening.length; at++) expect(opening[at].width).toBeGreaterThanOrEqual(opening[at - 1].width - 0.01)
  // The sheet keeps its content as the view's frame comes in (no second mount), so the focus it takes stays in it
  expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') != null)).toBe(true)
  const rest = opening[opening.length - 1]
  const viewport = page.viewportSize()!
  expect(rest.width).toBeCloseTo(viewport.width, 0)
  expect(rest.y + rest.height).toBeCloseTo(viewport.height, 0)
  expect(rest.opacity).toBe(1)
  // The content stands at its own size at rest
  await expect(page.getByRole("dialog").getByText("Blinding Lights")).toBeVisible()
  // Closing: back into the view, fading as it comes to it
  const closing = await sample(() => page.getByRole("dialog").getByRole("button", { name: "Close" }).click())
  expect(closing.length).toBeGreaterThan(5)
  const last = closing[closing.length - 1]
  expect(Math.abs(last.width - from.width)).toBeLessThan(40)
  expect(Math.abs(last.y - from.y)).toBeLessThan(60)
  expect(last.opacity).toBeLessThan(0.5)
  await expect(page.getByTestId("zoom-sheet-zoom")).toHaveCount(0)
})

/**
 * A busy page hands a trackpad's inertia on after a pause, past the one the pager takes as the fingers lifting: the
 * inertia that comes then is still eaten, so the swipe turns one page, not two (a teammate's swipe: 12 of 24, then
 * 24 falling 6% a frame).
 */
test("a pager's swipe turns one page though its inertia comes after a busy page's pause", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const frame = await box(page, "pager-drag")
  const state = page.getByTestId("pager-drag-state")
  for (const pause of [150, 300]) {
    await page.getByTestId("pager-drag-first").click()
    await expect(state).toContainText("Page 0,")
    await page.mouse.move(frame.left + frame.width / 2, frame.top + 8)
    await page.waitForTimeout(600)
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(24, 0)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(pause)
    for (let k = 1; 24 * 0.94 ** k >= 0.5; k++) {
      await page.mouse.wheel(24 * 0.94 ** k, 0)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(700)
    await expect(state, `after a pause of ${pause}`).toContainText("Page 1,")
  }
})

/** A wheel's notches in lines each turn a page, however slowly they come and however small: none is taken for inertia. */
test("a pager turns a page for each of a wheel's notches, a slower and smaller one too", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const state = page.getByTestId("pager-drag-state")
  const notch = (lines: number) =>
    pager.evaluate((root, deltaX) => {
      const node = Array.from(root.querySelectorAll<HTMLElement>("*")).find((one) => /auto|scroll/.test(getComputedStyle(one).overflowX)) ?? root
      node.dispatchEvent(new WheelEvent("wheel", { deltaX, deltaMode: 1, bubbles: true, cancelable: true }))
    }, lines)
  await notch(3)
  await expect(state).toContainText("Page 1,")
  await page.waitForTimeout(350)
  await notch(2)
  await expect(state).toContainText("Page 2,")
})

/** A short trackpad flick (two events) whose inertia comes after a busy page's pause turns one page, not two. */
test("a pager's short flick turns one page though its inertia comes late", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const frame = await box(page, "pager-drag")
  const state = page.getByTestId("pager-drag-state")
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 8)
  await page.mouse.wheel(100, 0)
  await page.waitForTimeout(12)
  await page.mouse.wheel(80, 0)
  await page.waitForTimeout(150)
  for (const delta of [70, 65, 60]) {
    await page.mouse.wheel(delta, 0)
    await page.waitForTimeout(12)
  }
  await page.waitForTimeout(600)
  await expect(state).toContainText("Page 1,")
})

/** A mouse wheel's notches in pixels, of other sizes and slow (48 then 32, 470 ms apart): each turns a page. */
test("a pager turns a page for each of a wheel's notches in pixels, whatever their size", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const frame = await box(page, "pager-drag")
  const state = page.getByTestId("pager-drag-state")
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 8)
  await page.mouse.wheel(48, 0)
  await page.waitForTimeout(470)
  await page.mouse.wheel(32, 0)
  await page.waitForTimeout(600)
  await expect(state).toContainText("Page 2,")
})

/** A flick of one event whose inertia comes after a busy page's pause (100, then 80, 70, 60) turns one page. */
test("a pager's one-event flick turns one page though its inertia comes late", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pager = page.getByTestId("pager-drag")
  await pager.scrollIntoViewIfNeeded()
  const frame = await box(page, "pager-drag")
  const state = page.getByTestId("pager-drag-state")
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 8)
  await page.mouse.wheel(100, 0)
  await page.waitForTimeout(150)
  for (const delta of [80, 70, 60]) {
    await page.mouse.wheel(delta, 0)
    await page.waitForTimeout(16)
  }
  await page.waitForTimeout(600)
  await expect(state).toContainText("Page 1,")
})

/**
 * A trackpad's torn pull on an end (deltas 39, 37, 9.5, 29.5, 30, 13.5, 24, 17 a frame, three times over, as fingers
 * send them): a drop from 37 to 9.5 is the fingers', not the inertia's, so the stretch never springs back under them;
 * after a pause (60, 150, 300 ms) the same pull goes on from the stretch shown.
 */
test("an elastic row's end pulled by torn trackpad deltas never steps back under the fingers", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("elastic-short")
  await row.scrollIntoViewIfNeeded()
  const frame = await box(page, "elastic-short")
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 16)
  // The gap before each wheel event, by the page's clock: past the wheel's quiet (120 ms, a busy machine's pause) the
  // end rightly springs back before the event takes it on
  await page.evaluate(() => {
    const seen = window as unknown as { lastWheel: number; wheelGap: number }
    seen.lastWheel = -Infinity
    window.addEventListener("wheel", (event) => {
      seen.wheelGap = event.timeStamp - seen.lastWheel
      seen.lastWheel = event.timeStamp
    }, true)
  })
  const read = () =>
    row.evaluate((root) => {
      const node = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))].find((one) => /auto|scroll/.test(getComputedStyle(one).overflowX))!
      return { at: node.scrollLeft - new DOMMatrix(getComputedStyle(node.firstElementChild!).transform).e, gap: (window as unknown as { wheelGap: number }).wheelGap }
    })
  // (The mouse's wheel goes in device pixels: twice the points sent)
  const block = [39, 37, 9.5, 29.5, 30, 13.5, 24, 17].map((delta) => delta * 2)
  const pull = async (times: number) => {
    let before = await read()
    for (let round = 0; round < times; round++) {
      for (const delta of block) {
        await page.mouse.wheel(-delta, 0)
        await page.waitForTimeout(16)
        const now = await read()
        // Out past the start, never back toward it while the fingers pull
        if (now.gap < 110) expect(now.at - before.at).toBeLessThan(2)
        before = now
      }
    }
    return before.at
  }
  expect(await pull(3)).toBeLessThan(-20)
  for (const pause of [60, 150, 300]) {
    await page.waitForTimeout(pause)
    await pull(1)
  }
  await page.waitForTimeout(800)
  expect(await row.evaluate((root) => new DOMMatrix(getComputedStyle([root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))].find((one) => /auto|scroll/.test(getComputedStyle(one).overflowX))!.firstElementChild!).transform).e)).toBeCloseTo(0, 0)
})

/**
 * A mouse's quick, uneven swipe (deltas of 40 to 110 a frame, as a Magic Mouse sends them) over a row 85 longer than
 * its view: the stretch at an end follows the swipe, never stepping back against it while the fingers go on, and
 * after a busy page's pause (which lets the end spring back) the press goes on from where the spring has it rather
 * than jumping back to the end.
 */
test("an elastic row under a quick uneven swipe never steps back against it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("elastic-short")
  await row.scrollIntoViewIfNeeded()
  const frame = await box(page, "elastic-short")
  await page.mouse.move(frame.left + frame.width / 2, frame.top + 16)
  // The content's place: the scroll and the stretch past an end, and the page's time
  const read = () =>
    row.evaluate((root) => {
      const node = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))].find((one) => /auto|scroll/.test(getComputedStyle(one).overflowX))!
      return { at: node.scrollLeft - new DOMMatrix(getComputedStyle(node.firstElementChild!).transform).e, time: performance.now() }
    })
  const offset = async () => (await read()).at
  const fingers = [40, 70, 110, 90, 105, 60, 95, 80]
  for (const way of [1, -1, 1]) {
    let before = await read()
    for (const delta of fingers) {
      await page.mouse.wheel(way * delta, 0)
      await page.waitForTimeout(12)
      const now = await read()
      // Fingers a frame apart; a busy machine's longer gap is a pause, where the end rightly springs back
      if (now.time - before.time < 100) expect(way * (now.at - before.at)).toBeGreaterThan(-2)
      before = now
    }
    for (let k = 1; 80 * 0.85 ** k >= 2; k++) {
      await page.mouse.wheel(way * 80 * 0.85 ** k, 0)
      await page.waitForTimeout(12)
    }
    await page.waitForTimeout(700)
    // At rest at the end it went to, unstretched
    expect(await offset()).toBeCloseTo(way > 0 ? 85 : 0, 0)
  }
  // A busy page's pause among the fingers: the end springs back meanwhile, and the next delta takes it on from there
  await row.evaluate((root) => {
    const node = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))].find((one) => /auto|scroll/.test(getComputedStyle(one).overflowX))!
    node.scrollLeft = 0
  })
  await page.waitForTimeout(300)
  for (const delta of fingers.slice(0, 4)) {
    await page.mouse.wheel(delta, 0)
    await page.waitForTimeout(12)
  }
  await page.waitForTimeout(160)
  const sprung = await offset()
  await page.mouse.wheel(105, 0)
  await page.waitForTimeout(12)
  expect(await offset()).toBeGreaterThan(sprung)
  await page.waitForTimeout(700)
})

/**
 * A paging ElasticScrollView under a trackpad: one swipe turns one page however far the fingers go, the inertia eaten;
 * a wheel's notch turns one; a short slow swipe goes back to its page.
 */
test("a paging elastic scroll turns one page a trackpad swipe, its inertia eaten", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const pages = page.getByTestId("elastic-pages")
  await pages.scrollIntoViewIfNeeded()
  const frame = await box(page, "elastic-pages")
  const scrolled = () => pages.evaluate((node) => node.scrollLeft)
  await page.mouse.move(frame.left + frame.width / 2, frame.top + frame.height / 2)
  await trackpadSwipe(page, 24)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(200, 0)
  await page.waitForTimeout(700)
  expect(await scrolled()).toBeCloseTo(200, 0)
  // A short slow swipe goes back
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(8, 0)
    await page.waitForTimeout(40)
  }
  await page.waitForTimeout(700)
  expect(await scrolled()).toBeCloseTo(200, 0)
  // A wheel's notch turns a page
  await page.mouse.wheel(100, 0)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(400, 0)
  await page.waitForTimeout(700)
  // Back the other way, one page
  await trackpadSwipe(page, -24)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(200, 0)
  await page.waitForTimeout(700)
  expect(await scrolled()).toBeCloseTo(200, 0)
})

/** A finger's drag through the browser's input: `by` along x in `steps` moves `pause` ms apart, held `hold` before the lift. */
const fingerDrag = async (page: Page, at: { x: number; y: number }, by: { x?: number; y?: number }, steps: number, pause: number, hold = 0) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x, y: at.y }] })
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x - ((by.x ?? 0) * i) / steps, y: at.y - ((by.y ?? 0) * i) / steps }] })
    await page.waitForTimeout(pause)
  }
  if (hold) await page.waitForTimeout(hold)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
  await cdp.detach()
}

/** A finger's fast fling, as the browser's own input makes it: let go moving, so a browser's scroll would glide on. */
const fingerFling = async (page: Page, at: { x: number; y: number }, by: number) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Input.synthesizeScrollGesture", { x: at.x, y: at.y, xDistance: -by, yDistance: 0, gestureSourceType: "touch", speed: 2400, preventFling: false })
  await cdp.detach()
}

/** A pen's drag through the browser's input: `by` along x in `steps` moves `pause` ms apart, held `hold` before the lift. */
const penDrag = async (page: Page, at: { x: number; y: number }, by: number, steps: number, pause: number, hold = 0) => {
  const cdp = await page.context().newCDPSession(page)
  const pen = (type: string, x: number) => cdp.send("Input.dispatchMouseEvent", { type, x, y: at.y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen" })
  await pen("mousePressed", at.x)
  for (let i = 1; i <= steps; i++) {
    await pen("mouseMoved", at.x - (by * i) / steps)
    await page.waitForTimeout(pause)
  }
  if (hold) await page.waitForTimeout(hold)
  await pen("mouseReleased", at.x - by)
  await cdp.detach()
}

/**
 * The same cards and pages under a finger, as on a phone: the finger drags them as the mouse does (the browser's own
 * scroll would glide past the stops), so a slow drag rests on the nearest card, a flick on the next, with no momentum
 * a fling on the next only, and a fling on pages turns one page. A finger across them is the page's, one on a field
 * drags them as anywhere, a drag of a finger or a pen presses nothing however short, and a second finger lets the
 * drag go to the browser's pinch.
 */
test("a snapping elastic scroll rests on a card and a page under a finger", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const cards = page.getByTestId("elastic-cards")
  await cards.scrollIntoViewIfNeeded()
  expect(await cards.evaluate((node) => getComputedStyle(node).touchAction)).toBe("pan-y pinch-zoom")
  const frame = await box(page, "elastic-cards")
  const at = { x: Math.round(frame.left + frame.width / 2), y: Math.round(frame.top + frame.height / 2) }
  const scrolled = () => cards.evaluate((node) => node.scrollLeft)
  await page.evaluate(() => {
    const own = window as unknown as { __clicks: number; __pinch: boolean[] }
    own.__clicks = 0
    own.__pinch = []
    document.addEventListener("click", () => (own.__clicks += 1), true)
    window.addEventListener("touchmove", (event) => {
      if (event.touches.length > 1) own.__pinch.push(event.defaultPrevented)
    })
  })
  const clicks = () => page.evaluate(() => (window as unknown as { __clicks: number }).__clicks)
  // 180 on, held still: the nearest card is the second
  await fingerDrag(page, at, { x: 180 }, 9, 16, 250)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  // 100 on, held still: back to the second
  await fingerDrag(page, at, { x: 100 }, 5, 16, 250)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  // A gentle flick (about 1.2 points a millisecond): the next
  await fingerDrag(page, at, { x: 100 }, 5, 16)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(544, 0)
  // Across the cards the finger is the page's: they stay
  await fingerDrag(page, at, { y: 60 }, 5, 16)
  await page.waitForTimeout(300)
  expect(await scrolled()).toBeCloseTo(544, 0)
  // A short swipe (12, inside a tap's slop) and a pen's drag move the cards and press nothing (the page has moved)
  await cards.scrollIntoViewIfNeeded()
  const moved = await box(page, "elastic-cards")
  const on = { x: Math.round(moved.left + moved.width / 2), y: Math.round(moved.top + moved.height / 2) }
  await fingerDrag(page, on, { x: 12 }, 4, 16)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(816, 0)
  await penDrag(page, on, 80, 5, 16, 250)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(816, 0)
  await page.waitForTimeout(300)
  expect(await clicks()).toBe(0)
  // A finger on the first card's field drags the cards as anywhere
  await cards.evaluate((node) => (node.scrollLeft = 0))
  await page.waitForTimeout(300)
  const field = (await page.getByTestId("elastic-cards-field").boundingBox())!
  await fingerDrag(page, { x: Math.round(field.x + field.width / 2), y: Math.round(field.y + field.height / 2) }, { x: 180 }, 9, 16, 250)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  // No momentum: a fast fling goes on to the next card from where it is let go, not past it. The switch is pressed
  // from the keyboard at once: the drag swallows its own click alone, never a key's
  await page.getByTestId("elastic-cards-momentum").focus()
  await page.keyboard.press("Enter")
  await expect(page.getByTestId("elastic-cards-momentum")).toContainText("Next")
  await cards.scrollIntoViewIfNeeded()
  const again = await box(page, "elastic-cards")
  const from = { x: Math.round(again.left + again.width / 2), y: Math.round(again.top + again.height / 2) }
  await cards.evaluate((node) => (node.scrollLeft = 0))
  await page.waitForTimeout(300)
  await fingerFling(page, from, 160)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  await page.waitForTimeout(300)
  expect(await scrolled()).toBeCloseTo(272, 0)
  // The drags pressed nothing: the one click is the switch's
  expect(await clicks()).toBe(1)
  // Pages: a fling turns one page, never two
  const pages = page.getByTestId("elastic-pages")
  await pages.scrollIntoViewIfNeeded()
  const sheet = await box(page, "elastic-pages")
  const middle = { x: Math.round(sheet.left + sheet.width / 2), y: Math.round(sheet.top + sheet.height / 2) }
  const paged = () => pages.evaluate((node) => node.scrollLeft)
  await fingerFling(page, middle, 120)
  await expect.poll(paged, { timeout: 2500 }).toBeCloseTo(200, 0)
  await page.waitForTimeout(700)
  expect(await paged()).toBeCloseTo(200, 0)
  await fingerDrag(page, middle, { x: 90 }, 3, 8)
  await expect.poll(paged, { timeout: 2500 }).toBeCloseTo(400, 0)
  // Short and slow, back
  await page.waitForTimeout(700)
  await fingerDrag(page, middle, { x: -50 }, 5, 16, 250)
  await page.waitForTimeout(700)
  expect(await paged()).toBeCloseTo(400, 0)
  // A second finger joins a drag: the drag lets go, held still, on the nearest card, and the fingers' moves are the
  // browser's to pinch with
  await cards.scrollIntoViewIfNeeded()
  const last = await box(page, "elastic-cards")
  const x = Math.round(last.left + last.width / 2)
  const y = Math.round(last.top + last.height / 2)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 0 }] })
  for (const by of [10, 20, 30, 40]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - by, y, id: 0 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x - 40, y, id: 0 }, { x: x + 40, y, id: 1 }] })
  for (const by of [10, 20, 30]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 40 - by, y, id: 0 }, { x: x + 40 + by, y, id: 1 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
  await cdp.detach()
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  const pinch = await page.evaluate(() => (window as unknown as { __pinch: boolean[] }).__pinch)
  expect(pinch.length).toBeGreaterThan(0)
  expect(pinch.every((prevented) => !prevented)).toBe(true)
})

/**
 * Cards on a snapToInterval ElasticScrollView (260 wide, 12 apart, on every 272, the fast rate): a trackpad swipe and a
 * gentle mouse flick each rest on the next card; held still, a drag rests on the nearest; centered, the stops put a
 * card in the middle; with no momentum a fast flick goes on to the next card only.
 */
test("a snapping elastic scroll rests on a card under the trackpad and the mouse", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const cards = page.getByTestId("elastic-cards")
  await cards.scrollIntoViewIfNeeded()
  const frame = await box(page, "elastic-cards")
  const scrolled = () => cards.evaluate((node) => node.scrollLeft)
  const x = frame.left + frame.width / 2
  const y = frame.top + frame.height / 2
  await page.mouse.move(x, y)
  // A trackpad swipe shorter than a card rests on the next
  // (The mouse's wheel goes in device pixels: 48 is 24 points a frame, a brisk swipe however busy the machine)
  await trackpadSwipe(page, 48, 6)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  await page.waitForTimeout(500)
  expect(await scrolled()).toBeCloseTo(272, 0)
  // A gentle mouse flick (about 1.2 points a millisecond) rests on the next
  const flick = async (by: number, steps: number, pause: number) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x - (by * i) / steps, y)
      await page.waitForTimeout(pause)
    }
    await page.mouse.up()
  }
  await flick(100, 5, 16)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(544, 0)
  // Held still before the release, the nearest: back to 544 from 544 + 100
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 100, y, { steps: 5 })
  await page.waitForTimeout(250)
  await page.mouse.up()
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(544, 0)
  // A wheel's notch turns a card, back
  await page.mouse.wheel(-100, 0)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
  await page.waitForTimeout(500)
  // Centered: a card's interval in the middle of the view, 34 before its start
  await page.getByTestId("elastic-cards-align").click()
  await page.mouse.move(x, y)
  await trackpadSwipe(page, 48, 6)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(544 - 34, 0)
  await page.waitForTimeout(500)
  // No momentum: a fast flick goes on to the next card from where it is let go, not past it
  await page.getByTestId("elastic-cards-align").click()
  await page.getByTestId("elastic-cards-momentum").click()
  await cards.evaluate((node) => (node.scrollLeft = 0))
  await page.waitForTimeout(300)
  await flick(120, 3, 8)
  await expect.poll(scrolled, { timeout: 2500 }).toBeCloseTo(272, 0)
})

for (const platform of ["ios", "android"] as const) {
  test(`a dialog led by an app's icon: on iOS the message beside it and OK under both, on Android the icon over the text (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("icon-dialog-open").scrollIntoViewIfNeeded()
    await page.getByTestId("icon-dialog-open").click()
    const picture = page.getByTestId("icon-dialog-picture")
    await expect(picture).toBeVisible()
    await page.waitForTimeout(500)
    const icon = await box(page, "icon-dialog-picture")
    const words = await page.getByText("You have changed the icon for the app.", { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
    const ok = await box(page, "icon-dialog-ok")
    // A picture of its own keeps its size and color
    expect(icon.width).toBeCloseTo(60, 1)
    expect(await picture.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 149, 0)")
    if (platform === "ios") {
      // In its rounded square 31 from the alert's side (its padding and the text's inset), the message 12 beside it in
      // its middle, OK across the alert under both
      const square = await picture.evaluate((element) => {
        const parent = element.parentElement!
        return { radius: getComputedStyle(parent).borderTopLeftRadius, overflow: getComputedStyle(parent).overflow }
      })
      expect(square).toEqual({ radius: "13.5px", overflow: "hidden" })
      expect(icon.x - ok.x).toBeCloseTo(15, 0)
      expect(words.x - (icon.x + icon.width)).toBeCloseTo(12, 0)
      expect(words.y + words.height / 2).toBeCloseTo(icon.y + icon.height / 2, 0)
      expect(ok.y).toBeGreaterThan(icon.y + icon.height)
    } else {
      // Over the text, at its start, 16 above it
      expect(icon.x).toBeCloseTo(words.x, 0)
      expect(words.y - (icon.y + icon.height)).toBeCloseTo(16, 0)
    }
    await page.getByTestId("icon-dialog-ok").click()
    await expect(picture).toHaveCount(0)
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`a sheet's blur at its top rounds its own top corners as the sheet's, so a browser paints no rectangle over them (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("sheet-search-open").click()
    // Android's search waits behind its bar's magnifier
    await settledBox(page, platform === "android" ? "sheet-search-bar-open" : "sheet-search-field")
    await page.getByTestId("sheet-search-row-Zurich").evaluate((row) => {
      let node: HTMLElement | null = row
      while (node && !(node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY !== "visible")) node = node.parentElement
      if (node) node.scrollTop = 400
    })
    await page.waitForTimeout(600)
    // Every blur standing at the sheet's top across its width takes the sheet's top corners
    const corners = await page.getByTestId("sheet-search").evaluate((root) => {
      // The sheet: the dialog with a fill (its top meets the gallery's window top, so its corners may be square)
      const panel = Array.from(root.ownerDocument.querySelectorAll<HTMLElement>('[role="dialog"]')).find((element) => getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)")!
      const sheet = panel.getBoundingClientRect()
      const radius = getComputedStyle(panel).borderTopLeftRadius
      const tops = Array.from(panel.querySelectorAll<HTMLElement>("div")).filter((element) => {
        const box = element.getBoundingClientRect()
        return /blur\(/.test(getComputedStyle(element).backdropFilter) && Math.abs(box.top - sheet.top) < 1 && Math.abs(box.width - sheet.width) < 1
      })
      return { radius, found: tops.length, corners: tops.map((element) => [getComputedStyle(element).borderTopLeftRadius, getComputedStyle(element).borderTopRightRadius]) }
    })
    expect(corners.found).toBeGreaterThan(0)
    for (const pair of corners.corners) expect(pair).toEqual([corners.radius, corners.radius])
  })
}

test(`a sheet's search with edge="none" keeps the rows sharp under it, the field's glass and the room over the last row (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("sheet-search-sharp-open").click()
  const field = await settledBox(page, "sheet-search-field")
  // Rows run on under the field, and no edge stands under it
  expect((await box(page, "sheet-search-row-Zurich")).top).toBeGreaterThan(field.bottom)
  await page.waitForTimeout(400)
  expect(await softEdgeLayers(page)).toBe(0)
  // The field keeps its own glass (an unmasked blur)
  const glass = await page.getByTestId("sheet-search-bar").evaluate(
    (bar) =>
      Array.from(bar.querySelectorAll("div")).filter((element) => {
        const style = getComputedStyle(element)
        const mask = style.maskImage || style.getPropertyValue("-webkit-mask-image")
        return /blur\(/.test(style.backdropFilter) && (mask === "" || mask === "none")
      }).length,
  )
  expect(glass).toBeGreaterThan(0)
  // Scrolled to its end, the last row ends 7 over the field
  await page.getByTestId("sheet-search-row-Zurich").evaluate((row) => {
    let node: HTMLElement | null = row
    while (node && !(node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY !== "visible")) node = node.parentElement
    if (node) node.scrollTop = node.scrollHeight
  })
  await expect.poll(async () => field.top - (await box(page, "sheet-search-row-Zurich")).bottom).toBeCloseTo(7, 0)
})

test(`a large sheet stands right under the status bar, and one opened over it 10 lower (ios)`, async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const panelTop = (id: string) =>
    page.evaluate((id) => {
      const root = document.querySelector(`[data-testid="${id}"]`)
      const panel = root && Array.from(root.querySelectorAll<HTMLElement>('[role="dialog"]')).find((element) => getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)")
      return panel ? panel.getBoundingClientRect().top : null
    }, id)
  await page.getByTestId("nested-sheet-open").scrollIntoViewIfNeeded()
  await page.getByTestId("nested-sheet-open").click()
  await expect.poll(() => panelTop("nested-sheet-first")).toBeCloseTo(0, 0)
  await page.getByTestId("nested-sheet-more").click()
  await expect.poll(() => panelTop("nested-sheet-second")).toBeCloseTo(10, 0)
  // The first stays where it stood
  expect(await panelTop("nested-sheet-first")).toBeCloseTo(0, 0)
  // useSheetBounds reads each sheet's top and the most it is tall
  const height = page.viewportSize()!.height
  await expect(page.getByTestId("nested-sheet-first-bounds")).toHaveText(`top 0 max ${height}`)
  await expect(page.getByTestId("nested-sheet-second-bounds")).toHaveText(`top 10 max ${height - 10}`)
  // Both mounted open at once (a restored state, the inner sheet's effects first): the same stack
  await page.goto("about:blank")
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("nested-sheet-both-open").scrollIntoViewIfNeeded()
  await page.getByTestId("nested-sheet-both-open").click()
  await expect.poll(() => panelTop("nested-sheet-second")).toBeCloseTo(10, 0)
  await expect.poll(() => panelTop("nested-sheet-first")).toBeCloseTo(0, 0)
  await expect(page.getByTestId("nested-sheet-second-bounds")).toHaveText(`top 10 max ${height - 10}`)
})

for (const platform of ["ios", "android"] as const) {
  test(`the theme gives the leading pictures' lengths with no fallback, a brand's own winning (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    // --alert-indicator-symbol-size, --alert-indicator-image-size, --tip-icon-symbol-size, --tip-icon-image-gap
    await expect(page.getByTestId("leading-tokens")).toHaveText(platform === "ios" ? "34 64 34 12" : "40 56 40 16")
    await expect(page.getByTestId("leading-tokens-brand")).toHaveText(platform === "ios" ? "30 64 34 12" : "30 56 40 16")
  })
}

/**
 * A control moves only when its state changes: none times its knob, its fill or its tint to where it already stands as
 * it mounts (each would run Animated for 200 to 320ms, on the web a frame's work each, as a pushed screen draws its
 * first frames): the switches, checkboxes and radio buttons of Controls, the tab bar's tabs, the segments (a thumb a
 * layout moves stands there at once), a row's press light, a field's clear button, and the gallery's own buttons over
 * them. A press still moves a switch.
 */
for (const [platform, screen] of [
  ["ios", "controls"],
  ["android", "controls"],
  ["ios", "tab-bar"],
  ["android", "tab-bar"],
  ["ios", "segmented"],
  ["android", "segmented"],
  ["ios", "bars"],
  ["ios", "lists"],
  ["android", "lists"],
  ["ios", "fields-more"],
  ["android", "fields"],
] as const) {
  test(`controls move nothing as they mount, only when they change (${platform}, ${screen})`, async ({ page }) => {
    // Animated's timings and springs ask for each frame by their own onUpdate
    await page.addInitScript(() => {
      const counts = { frames: 0 }
      ;(window as unknown as { animatedFrames: typeof counts }).animatedFrames = counts
      const request = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (callback) => {
        if (callback.name === "bound onUpdate") counts.frames++
        return request(callback)
      }
    })
    await openGallery(page, { platform, scheme: "light", screen })
    const frames = () => page.evaluate(() => (window as unknown as { animatedFrames: { frames: number } }).animatedFrames.frames)
    await page.waitForTimeout(600)
    expect(await frames()).toBe(0)
    if (screen !== "controls") return
    await page.getByRole("switch").first().click()
    await expect.poll(frames).toBeGreaterThan(3)
  })
}

/** The leaf element of `root` that reads `text`, as a box. */
const leafBox = (page: Page, root: string, text: string) =>
  page.getByTestId(root).evaluate((element, wanted) => {
    const leaf = Array.from(element.querySelectorAll("*")).find((each) => each.textContent === wanted && !each.children.length)!
    const box = leaf.getBoundingClientRect().toJSON() as DOMRect
    return { ...box, color: getComputedStyle(leaf).color }
  }, text)

/** The probes added last, mounted on a press so the page every motion test samples stays as it was. */
const showLateProbes = async (page: Page) => {
  const more = page.getByTestId("show-late-probes")
  await more.scrollIntoViewIfNeeded()
  await more.click()
}

for (const platform of ["ios", "android"] as const) {
  test(`an inline link held down on the web draws its press layer behind its words, gone when let go (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await showLateProbes(page)
    const link = page.getByTestId("text-link-press")
    await link.scrollIntoViewIfNeeded()
    const fill = () => link.evaluate((node) => getComputedStyle(node).backgroundColor)
    const clear = await fill()
    const at = (await link.boundingBox())!
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(160)
    const held = await fill()
    expect(held).not.toBe(clear)
    await page.mouse.up()
    await expect.poll(fill).toBe(clear)
    // Held and dragged off the words: the press ends
    await page.mouse.down()
    await expect.poll(fill).not.toBe(clear)
    await page.mouse.move(at.x + at.width / 2, at.y + at.height + 40)
    await expect.poll(fill).toBe(clear)
    await page.mouse.up()
  })

  test(`a count stands at the end of the line under a section, what the section says at its start (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await showLateProbes(page)
    await page.getByTestId("foot-count").scrollIntoViewIfNeeded()
    // iOS 20 in; Android on the rows' line of words, 20 into the card
    const side = 20
    const line = platform === "ios" ? 16 : 18
    const section = await box(page, "foot-count")
    const note = await leafBox(page, "foot-count", "As it shows on your profile, to everyone you match with and to people nearby.")
    const count = await leafBox(page, "foot-count", "5/15")
    // The note wraps before the count, 16 from it, and the count keeps its first line, at the footer's side
    expect(note.height).toBeGreaterThan(line * 1.5)
    expect(count.left - note.right).toBeGreaterThanOrEqual(16 - 0.5)
    expect(count.top).toBeCloseTo(note.top, 0)
    expect(count.height).toBeCloseTo(line, 0)
    expect(section.right - count.right).toBeCloseTo(side, 0)
    expect(note.left - section.left).toBeCloseTo(side, 0)
    // An error takes the note's place in the error color; the count stays as it was
    const error = await leafBox(page, "foot-count-error", "Keep it under 15 characters.")
    const over = await leafBox(page, "foot-count-error", "18/15")
    expect(error.color).not.toBe(over.color)
    expect(over.color).toBe(count.color)
    expect(over.top).toBeCloseTo(error.top, 0)
    // A result (FieldSuccess) at the start, with its check, the count at the end
    const result = await leafBox(page, "foot-count-success", "Looks good")
    const kept = await leafBox(page, "foot-count-success", "5/15")
    expect(await page.getByTestId("foot-count-success").locator("svg").count()).toBeGreaterThan(0)
    expect(kept.left).toBeGreaterThan(result.right)
    expect(section.right - kept.right).toBeCloseTo(side, 0)
  })

  test(`a note under content that is not a list stands as a List footer, a count at its end (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await showLateProbes(page)
    await page.getByTestId("field-note").scrollIntoViewIfNeeded()
    const content = await box(page, "field-note-content")
    const note = await box(page, "field-note")
    const words = await leafBox(page, "field-note", "Work more than one angle – add at least 4 photos.")
    const count = await leafBox(page, "field-note", "2/6")
    expect(words.top - content.bottom).toBeCloseTo(platform === "ios" ? 8 : 11, 0)
    // The count is one line of the footer's type, at the line's end; the words wrap before it
    expect(count.height).toBeCloseTo(platform === "ios" ? 16 : 18, 0)
    expect(count.left - words.right).toBeGreaterThanOrEqual(16 - 0.5)
    expect(note.right - count.right).toBeCloseTo(0, 0)
    expect(words.left - note.left).toBeCloseTo(0, 0)
    expect(count.top).toBeCloseTo(words.top, 0)
    const success = page.getByTestId("field-note-success")
    expect(await success.locator("svg").count()).toBeGreaterThan(0)
    await expect(success).toContainText("4/6 photos added")
    // A result in the note's type and line (iOS 13/16, Android 14/18), its check and color its own: the line keeps
    // its height when the note turns into it; under a list's footer it keeps its own 15/20 on iOS
    const result = await leafBox(page, "field-note-success", "4/6 photos added")
    expect(result.height).toBeCloseTo(platform === "ios" ? 16 : 18, 0)
    const size = (testID: string, words: string) => page.getByTestId(testID).getByText(words, { exact: true }).evaluate((node) => getComputedStyle(node).fontSize)
    expect(await size("field-note-success", "4/6 photos added")).toBe(platform === "ios" ? "13px" : "14px")
    expect(await size("foot-count-success", "Looks good")).toBe(platform === "ios" ? "15px" : "14px")
    expect(await size("field-note-action-success", "Synced")).toBe(platform === "ios" ? "15px" : "14px")
    expect((await box(page, "field-note-success")).height).toBeCloseTo(platform === "ios" ? 8 + 16 : 11 + 18, 0)
  })
}

test("a theme nested after the app starts reads Reduce Motion on its first frame", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await showLateProbes(page)
  await page.getByTestId("mount-nested-theme").scrollIntoViewIfNeeded()
  await page.getByTestId("mount-nested-theme").click()
  await expect(page.getByTestId("nested-theme-motion")).toHaveText("reduce")
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.reload()
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await showLateProbes(page)
  await page.getByTestId("mount-nested-theme").scrollIntoViewIfNeeded()
  await page.getByTestId("mount-nested-theme").click()
  await expect(page.getByTestId("nested-theme-motion")).toHaveText("motion")
})

test("an avatar's initial in a face a page's variable names takes the variable where the avatar stands", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const face = await page.getByTestId("avatar-scoped-face").evaluate((element) => {
    document.documentElement.style.setProperty("--probe-face", "serif")
    ;(element as HTMLElement).style.setProperty("--probe-face", "monospace")
    return getComputedStyle(element.querySelector("text")!).fontFamily
  })
  expect(face).toBe("monospace")
})

for (const scheme of ["light", "dark"] as const) {
  test(`people take their own hues: in order, round the twelve, an id the same each time, a solid fill deep under a white initial (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "ios", scheme, screen: "probes" })
    await page.getByTestId("avatar-person-id").scrollIntoViewIfNeeded()
    const look = (id: string) =>
      page.getByTestId(id).evaluate((avatar) => {
        const parse = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
        return { fill: parse(getComputedStyle(avatar).backgroundColor), ink: parse(getComputedStyle(avatar.querySelector("text")!).fill) }
      })
    const [first, second, eighth, thirteenth, solidFirst, solidEighth, id] = await Promise.all(
      ["avatar-person-soft-0", "avatar-person-soft-1", "avatar-person-soft-7", "avatar-person-soft-12", "avatar-person-solid-0", "avatar-person-solid-7", "avatar-person-id"].map(look),
    )
    // The thirteenth person takes the first one's hue again; the first two stand apart; "user_42" is the third (green)
    expect(thirteenth).toEqual(first)
    expect(second.fill).not.toEqual(first.fill)
    expect(id).toEqual(await look("avatar-person-soft-2"))
    // The first is blue: a soft tint of it, its ink bluer than it is red; solid, the hue deep under a white initial in
    // either scheme (iOS's increased-contrast blue #0040DD, 7.6:1; its yellow #B25000, 5.2:1), the indigo too
    expect(first.fill[2]).toBeGreaterThan(first.fill[0])
    expect(first.ink[2]).toBeGreaterThan(first.ink[0])
    expect(solidFirst).toEqual({ fill: [0, 64, 221], ink: [255, 255, 255] })
    expect((await look("avatar-person-solid-8")).ink).toEqual([255, 255, 255])
    expect(solidEighth).toEqual({ fill: [178, 80, 0], ink: [255, 255, 255] })
    expect(eighth.fill).not.toEqual(solidEighth.fill)
  })
}

test("over a safe area and the keyboard drawn in the browser, a Composer in a sheet's Footer stands Telegram's 9 over the keys (android)", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await showLateProbes(page)
  await page.getByTestId("open-composer-inset-sheet").scrollIntoViewIfNeeded()
  await page.getByTestId("open-composer-inset-sheet").click()
  const composer = page.getByTestId("composer-inset-composer")
  await expect(composer).toBeVisible()
  await page.waitForTimeout(500)
  await composer.getByRole("textbox").click()
  await expect(page.getByTestId("keyboard")).toBeVisible()
  await page.waitForTimeout(800)
  const keys = (await page.getByTestId("keyboard").boundingBox())!
  const content = await composer.evaluate((element) => element.getBoundingClientRect().bottom - parseFloat(getComputedStyle(element).paddingBottom))
  expect(keys.y - content).toBeCloseTo(9, 0)
})

for (const platform of ["ios", "android"] as const) {
  test(`a composer with an attachment alone sends with its field empty, the voice button gone; held while it uploads (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await showLateProbes(page)
    const send = page.getByTestId("composer-attachment-send")
    await send.scrollIntoViewIfNeeded()
    await expect(send).toBeVisible()
    await expect(page.getByTestId("composer-attachment-voice")).toHaveCount(0)
    await send.click()
    await expect(page.getByTestId("composer-attachment-sent")).toHaveText("Sent 1")
    // With text but held: no send in the field on either (Android as Telegram's since 0.178.0); the text keeps the
    // voice button away
    await expect(page.getByTestId("composer-uploading-voice")).toHaveCount(0)
    await expect(page.getByTestId("composer-uploading-send")).toHaveCount(0)
    await page.getByTestId("composer-uploading").getByRole("textbox").press("Enter")
    await expect(page.getByTestId("composer-attachment-sent")).toHaveText("Sent 1")
  })
}

test("mention list over a field with no room over it on the screen stands under it, all of it in reach", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  const field = page.getByTestId("mention-card-field").locator("textarea")
  // The field at the top of what the screen shows: no room over it for the list
  await field.evaluate((node) => node.scrollIntoView({ block: "start" }))
  const before = await box(page, "mention-card-field")
  expect(before.y).toBeLessThan(200)
  await field.focus()
  await field.pressSequentially("@")
  const list = page.getByTestId("mention-card")
  await expect(list).toBeVisible()
  await page.waitForTimeout(200)
  // Under the field, as a popover flips, the field staying where it is
  const [panel, after] = [await box(page, "mention-card"), await box(page, "mention-card-field")]
  expect(after.y).toBeCloseTo(before.y, 0)
  expect(panel.y).toBeGreaterThanOrEqual(after.y + after.height)
})

for (const platform of ["ios", "android"] as const) {
  test(`mention list over a sheet's first row stands under it, in the sheet's room under its bar (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-late-probes").click()
    await page.getByTestId("open-mention-row-sheet").click()
    const sheet = page.getByRole("dialog", { name: "New comment" })
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(500)
    if (platform === "android") {
      // A grouped sheet is Telegram's gray one, by day the gray of a screen of lists
      const fill = await sheet.evaluate((node) => getComputedStyle(node).backgroundColor)
      const card = await page.getByTestId("mention-row-field").evaluate((node) => {
        let at: HTMLElement | null = node
        while (at && getComputedStyle(at).borderTopLeftRadius !== "16px") at = at.parentElement
        return at ? getComputedStyle(at).backgroundColor : null
      })
      expect(fill).not.toBe(card)
      expect(card).toBe("rgb(255, 255, 255)")
    }
    const field = page.getByTestId("mention-row-field").locator("textarea")
    await field.focus()
    await field.pressSequentially("@")
    const list = page.getByTestId("mention-row-list")
    await expect(list).toBeVisible()
    await page.waitForTimeout(300)
    const [panel, input, frame] = [await box(page, "mention-row-list"), await box(page, "mention-row-field"), (await sheet.boundingBox())!]
    // Under the field, never past the sheet's top or over its bar
    expect(panel.y).toBeGreaterThanOrEqual(input.y + input.height)
    expect(panel.y).toBeGreaterThan(frame.y)
    expect(await list.evaluate((node) => getComputedStyle(node).opacity)).toBe("1")
  })
}

test("mention list on a touch screen: no option lit until a key moves through them, ↩ the field's till then", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 })
  const page = await context.newPage()
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  const field = page.getByTestId("mention-card-field").locator("textarea")
  await field.scrollIntoViewIfNeeded()
  await field.click()
  await field.pressSequentially("@")
  const list = page.getByTestId("mention-card")
  await expect(list).toBeVisible()
  await expect(list.locator('[aria-selected="true"]')).toHaveCount(0)
  expect(await field.getAttribute("aria-activedescendant")).toBeNull()
  // ↩ with none lit is the field's: a new line, the list gone
  await field.press("Enter")
  await expect(field).toHaveValue("@\n")
  await expect(list).toHaveCount(0)
  // ↓ lights the first, scrolling the list back to it where a finger took it down, and ↩ takes it
  await field.pressSequentially("@")
  await expect(list).toBeVisible()
  await list.evaluate((node) => {
    const each = [...node.querySelectorAll<HTMLElement>("div")].find((one) => one.scrollHeight > one.clientHeight + 1)!
    each.scrollTop = each.scrollHeight
  })
  await page.waitForTimeout(150)
  await field.press("ArrowDown")
  await expect(page.getByTestId("mention-card-option-0")).toHaveAttribute("aria-selected", "true")
  const seen = await list.evaluate((node) => {
    const each = [...node.querySelectorAll<HTMLElement>("div")].find((one) => one.scrollHeight > one.clientHeight + 1)!
    const option = node.querySelector<HTMLElement>('[data-testid="mention-card-option-0"]')!
    return option.getBoundingClientRect().top - each.getBoundingClientRect().top
  })
  expect(seen).toBeGreaterThanOrEqual(-1)
  await field.press("Enter")
  await expect(field).toHaveValue("@\n@Ada Lovelace ")
  await context.close()
})

for (const platform of ["ios", "android"] as const) {
  test(`a sheet turned grouped and back keeps its content: a field's text stays (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-grouped-toggle").scrollIntoViewIfNeeded()
    await page.getByTestId("open-grouped-toggle").click()
    const field = page.getByRole("textbox", { name: "Search countries" })
    await field.first().fill("Zanzibar")
    await page.getByTestId("grouped-toggle").click()
    await expect(page.getByTestId("grouped-toggle")).toHaveText("Plain")
    await expect(field.first()).toHaveValue("Zanzibar")
    await page.getByTestId("grouped-toggle").click()
    await expect(field.first()).toHaveValue("Zanzibar")
  })
}

test("Android's Roboto is untracked, as Telegram's; the kit's Inter and a brand's own tracking are kept", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("track-roboto").scrollIntoViewIfNeeded()
  const spacing = (id: string) => page.getByTestId(id).evaluate((node) => parseFloat(getComputedStyle(node).letterSpacing) || 0)
  expect(await spacing("track-roboto")).toBe(0)
  expect(await spacing("track-system")).toBe(0)
  expect(await spacing("track-inter")).toBeLessThan(0)
  expect(await spacing("track-own")).toBeLessThan(0)
  // A stack drawn in Inter (Roboto only its fallback) keeps Inter's; a theme made by hand keeps its resolver's own
  expect(await spacing("track-stack")).toBeLessThan(0)
  // A brand that sets the kit's own expression keeps it
  expect(await spacing("track-kit")).toBeLessThan(0)
  await expect(page.getByTestId("track-factory")).toHaveText(String(16 * -0.02))
})

// A ListStack that fills: in a large sheet its last block takes the room under the field, an empty message centered in
// it (iOS's ContentUnavailableView.search, Telegram's empty search)
for (const platform of ["ios", "android"] as const) {
  test(`a filling ListStack centers its empty message in the room under a sheet's search (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-fill-stack").scrollIntoViewIfNeeded()
    await page.getByTestId("open-fill-stack").click()
    await page.waitForTimeout(600)
    const field = (await page.getByTestId("fill-stack-field").boundingBox())!
    const stack = (await page.getByTestId("fill-stack").boundingBox())!
    const sheet = (await page.getByRole("dialog", { name: "Places" }).boundingBox())!
    const words = (await page.getByTestId("fill-stack-empty").getByText("No results").boundingBox())!
    // The stack reaches the sheet's lower part, and the message stands in the middle of the room under the field
    expect(stack.y + stack.height).toBeGreaterThan(sheet.y + sheet.height * 0.75)
    const middle = (field.y + field.height + stack.y + stack.height) / 2
    expect(Math.abs(words.y + words.height / 2 - middle)).toBeLessThan(40)
  })
}

// iOS has no toast of its own: the kit's iOS toast is Telegram iOS's panel at the bottom by default (the owner's)
test("iOS: a toast is Telegram's panel at the bottom: 12 from the sides and the foot, corners 25, words 14 in white, its action Regular 17 in a light accent", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 })
  for (const scheme of ["light", "dark"] as const) {
    await openGallery(page, { platform: "ios", scheme, screen: "overlays" })
    await page.getByTestId("toast-success").click()
    const panel = page.getByTestId("toaster").getByRole("alert")
    await expect(panel).toHaveCount(1)
    await page.waitForTimeout(600)
    const look = await panel.evaluate((node) => {
      const box = node.getBoundingClientRect()
      const style = getComputedStyle(node)
      const words = [...node.querySelectorAll("div")].filter((div) => div.childElementCount === 0 && div.textContent)
      const icon = node.querySelector("svg")!.getBoundingClientRect()
      return {
        left: box.left,
        right: innerWidth - box.right,
        foot: innerHeight - box.bottom,
        height: box.height,
        radius: style.borderRadius,
        fill: style.backgroundColor,
        filter: style.backdropFilter,
        icon: { left: icon.left - box.left, width: icon.width, middle: icon.top + icon.height / 2 - box.top },
        words: words.map((div) => {
          const c = getComputedStyle(div)
          const r = div.getBoundingClientRect()
          return { text: div.textContent, size: c.fontSize, line: c.lineHeight, family: c.fontFamily, color: c.color, left: r.left - box.left, top: r.top - box.top }
        }),
      }
    })
    expect(look.left).toBeCloseTo(12, 0)
    expect(look.right).toBeCloseTo(12, 0)
    expect(look.foot).toBeCloseTo(12, 0)
    expect(look.radius).toBe("25px")
    // A title over a description: 10 over and under two 17 lines, 1 apart
    expect(look.height).toBeCloseTo(55, 0)
    // By day the dark blur (UIBlurEffect(.dark)); at night the tab bar's near-black
    expect(look.fill).toBe(scheme === "light" ? "rgba(28, 28, 28, 0.73)" : "rgb(28, 28, 29)")
    expect(look.filter).toBe(scheme === "light" ? "blur(20px) saturate(1.8)" : "none")
    // The symbol of 24 in the middle of the 50 before the words, in white
    expect(look.icon.width).toBeCloseTo(24, 0)
    expect(look.icon.left).toBeCloseTo(13, 0)
    expect(look.icon.middle).toBeCloseTo(27.5, 0)
    const [title, description] = look.words
    expect(title.family).toMatch(/600|SemiBold/)
    expect(description.family).toMatch(/400|Regular/)
    for (const words of look.words) {
      expect(words.size).toBe("14px")
      expect(words.line).toBe("17px")
      expect(words.color).toBe("rgb(255, 255, 255)")
      expect(words.left).toBeCloseTo(50, 0)
    }
    expect(title.top).toBeCloseTo(10, 0)
    expect(description.top).toBeCloseTo(28, 0)
    // A new toast takes the panel's place: one at a time; without a description one 50 line, its words 16 in
    await page.getByTestId("toast-action").click()
    await page.waitForTimeout(600)
    await expect(panel).toHaveCount(1)
    await expect(panel).toContainText("Message deleted")
    const action = await panel.evaluate((node) => {
      const box = node.getBoundingClientRect()
      const button = node.querySelector("[role=button]")!
      const words = button.querySelector("div")!
      const message = [...node.querySelectorAll("div")].find((div) => div.childElementCount === 0 && div.textContent === "Message deleted")!
      const c = getComputedStyle(words)
      return { height: box.height, size: c.fontSize, family: c.fontFamily, color: c.color, end: box.right - words.getBoundingClientRect().right, message: message.getBoundingClientRect().left - box.left }
    })
    expect(action.height).toBeCloseTo(50, 0)
    expect(action.message).toBeCloseTo(16, 0)
    expect(action.size).toBe("17px")
    expect(action.family).toMatch(/400|Regular/)
    expect(action.end).toBeCloseTo(16, 0)
    // The accent with its hue at 93.3% and its saturation at 61%, as Telegram's undo
    expect(action.color).toBe("rgb(101, 217, 255)")
  }
})

test.describe("a toast on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true })

  test("iOS: a toast panel swiped down goes", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 })
    await openGallery(page, { platform: "ios", scheme: "light", screen: "overlays" })
    await page.getByTestId("toast-plain").evaluate((node: HTMLElement) => node.click())
    const panel = page.getByTestId("toaster").getByRole("alert")
    await expect(panel).toHaveCount(1)
    await page.waitForTimeout(600)
    await panel.evaluate(async (element) => {
      const r = element.getBoundingClientRect()
      const x = r.x + r.width / 2
      const at = (y: number) => new Touch({ identifier: 1, target: element, clientX: x, clientY: y, pageX: x, pageY: y })
      const send = (type: string, touch: Touch, down: boolean) =>
        element.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: down ? [touch] : [], targetTouches: down ? [touch] : [], changedTouches: [touch] }))
      const y = r.y + r.height / 2
      send("touchstart", at(y), true)
      for (let step = 1; step <= 6; step++) {
        await new Promise((resolve) => setTimeout(resolve, 16))
        send("touchmove", at(y + step * 10), true)
      }
      send("touchend", at(y + 60), false)
    })
    await expect(panel).toHaveCount(0, { timeout: 1500 })
  })
})

test("iOS: placement=\"top\" keeps iOS 26's glass banners from the top", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("toast-placement").click()
  await page.getByTestId("toast-probe").click()
  const banner = page.getByTestId("toaster").getByRole("alert")
  await expect(banner).toHaveCount(1)
  await page.waitForTimeout(500)
  const box = (await banner.boundingBox())!
  expect(box.y).toBeCloseTo(16, 0)
  expect(box.height).toBeCloseTo(43, 0)
})

for (const platform of ["ios", "android"] as const) {
  test(`a toast stands over the drawn keyboard, as Telegram's bulletin (${platform})`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 })
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("kbd-mirror-mount").scrollIntoViewIfNeeded()
    await page.getByTestId("kbd-mirror-mount").click()
    await expect.poll(async () => Number(await page.getByTestId("kbd-inset").textContent())).toBeGreaterThan(300)
    await page.waitForTimeout(500)
    await page.getByTestId("kbd-toast").evaluate((node: HTMLElement) => node.click())
    const toast = page.getByTestId("toaster").getByRole("alert")
    await expect(toast).toHaveCount(1)
    await page.waitForTimeout(800)
    const keys = await page.getByTestId("keyboard").evaluate((node) => node.getBoundingClientRect().top)
    const foot = await toast.evaluate((node) => node.getBoundingClientRect().bottom)
    // iOS's panel 12 over the keys, Android's card 8
    expect(keys - foot).toBeCloseTo(platform === "ios" ? 12 : 8, 0)
  })
}

// iOS: a row's menu of actions lifts the row over the dim as iOS's context menu over a row (Phone's recents, Files),
// the menu 16 from it; a picker's menu stays at its chevrons, the row in its place (a teammate's, the owner's)
test("iOS: a row's menu of actions lifts the row on its card over the dim, the menu 16 from it; a picker's does not", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const row = page.getByTestId("actions-row")
  await row.evaluate((node) => node.scrollIntoView({ block: "center" }))
  await page.waitForTimeout(300)
  await row.click()
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  await page.waitForTimeout(800)
  // The row hides under its copy, drawn again over the dim on a card of its own height, its corners half of it
  expect(await row.evaluate((node) => getComputedStyle(node).opacity)).toBe("0")
  const copy = await page.getByText("Album", { exact: true }).nth(1).evaluate((node) => {
    let card = node as HTMLElement
    while (card.parentElement && getComputedStyle(card).borderTopLeftRadius === "0px") card = card.parentElement
    const box = card.getBoundingClientRect()
    return { top: box.top, bottom: box.bottom, height: box.height, radius: getComputedStyle(card).borderTopLeftRadius, presses: node.closest("[inert]") != null }
  })
  // Inert (Codex on 0.190.0). The full-width row scaled in to 16 from the screen's sides, as iOS fits a preview
  expect(copy.height).toBeCloseTo((52 * (393 - 32)) / 393, 0)
  expect(copy.radius).toBe("26px")
  expect(copy.presses).toBe(true)
  // No title over the menu: its one item, 16 over the copy (the row stands in the screen's lower half) or under it
  await expect(menu.getByRole("menuitem")).toHaveCount(1)
  const box = (await menu.boundingBox())!
  const gap = box.y + box.height <= copy.top ? copy.top - (box.y + box.height) : box.y - copy.bottom
  expect(gap).toBeCloseTo(16, 0)
  await page.getByRole("menuitem", { name: "Rename" }).click()
  await expect(menu).toHaveCount(0)
  await expect.poll(() => row.evaluate((node) => getComputedStyle(node).opacity)).toBe("1")
  // A picker's menu opens at its chevrons, the row staying in its place, not drawn again
  const themes = await page.getByText("Theme", { exact: true }).count()
  await page.getByTestId("picker-row").click()
  await expect(page.getByRole("menu")).toBeVisible()
  await page.waitForTimeout(600)
  expect(await page.getByTestId("picker-row").evaluate((node) => getComputedStyle(node).opacity)).toBe("1")
  await expect(page.getByText("Theme", { exact: true })).toHaveCount(themes)
})

// Codex on 0.189.0: a long answer wraps within its stacked pill, and answers that come to fit go back to a row
test("Android: a long answer wraps within its stacked pill; once the answers fit, they stand in a row again", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 })
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-dialog-long").evaluate((node: HTMLElement) => node.click())
  await expect(page.getByRole("alertdialog")).toBeVisible()
  const del = page.getByTestId("long-delete")
  const cancel = page.getByTestId("long-cancel")
  const boxes = async () => [(await del.boundingBox())!, (await cancel.boundingBox())!]
  // Once grown in (Android's dialog scales up from 0.9 as it opens)
  await expect.poll(async () => (await cancel.boundingBox())!.height).toBeCloseTo(40, 0)
  // Stacked: the long answer over the cancel, its words on more than one line within its pill, none cut
  const [pill, under] = await boxes()
  expect(Math.abs(pill.x - under.x)).toBeLessThan(1)
  expect(under.y).toBeGreaterThan(pill.y + pill.height - 1)
  const words = await del.getByText("Delete this account and all associated data permanently").evaluate((node) => {
    const box = node.getBoundingClientRect()
    return { left: box.left, right: box.right, height: box.height, line: parseFloat(getComputedStyle(node).lineHeight), cut: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1 }
  })
  expect(words.cut).toBe(false)
  expect(words.height).toBeGreaterThan(words.line * 1.5)
  expect(words.left).toBeGreaterThanOrEqual(pill.x)
  expect(words.right).toBeLessThanOrEqual(pill.x + pill.width)
  // Its two lines of 20 with about a one-line pill's room over and under them
  expect(pill.height).toBeGreaterThan(words.height + 15)
  // The hidden copies that measure the answers are out of the keyboard's way: Tab reaches the two answers alone
  // (Codex on 0.190.1)
  const copies = await page.getByRole("alertdialog").evaluate((node) =>
    [...node.querySelectorAll("button, [role=button]")].filter((button) => !button.getAttribute("data-testid")).map((button) => button.closest("[inert]") != null),
  )
  expect(copies.length).toBe(2)
  expect(copies.every(Boolean)).toBe(true)
  const reached = new Set<string>()
  for (let step = 0; step < 6; step++) {
    await page.keyboard.press("Tab")
    reached.add(await page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? (document.activeElement?.closest("[role=alertdialog]") ? "a copy" : "")))
  }
  expect(reached.has("a copy")).toBe(false)
  expect(reached.has("long-delete") && reached.has("long-cancel")).toBe(true)
  // The answer turns "OK": the two fit side by side again, on one line, the cancel first
  await expect(del).toHaveText("OK")
  await expect.poll(async () => { const [ok, back] = await boxes(); return Math.abs(ok.y - back.y) < 1 && back.x < ok.x }).toBe(true)
  expect((await del.boundingBox())!.height).toBeCloseTo(40, 0)
})

// Codex on 0.189.0: on a narrow phone a toast's long action gives way, on one line, to its message's least room
test("iOS: a toast's long action gives way on one line to its message, which keeps 8 of its 14s at the least", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto("/#platform=ios&scheme=light&brand=plex&screen=overlays&open=toast-long")
  const panel = page.getByTestId("toaster").getByRole("alert")
  await expect(panel).toBeVisible()
  await page.waitForTimeout(600)
  const box = (await panel.boundingBox())!
  const message = (await panel.getByText("Your notification preferences have been saved").boundingBox())!
  const action = (await panel.getByText("Review notification preferences").boundingBox())!
  expect(message.width).toBeGreaterThanOrEqual(112 - 0.5)
  expect(box.height).toBeLessThan(100)
  expect(action.height).toBeCloseTo(22, 0)
  expect(action.x).toBeGreaterThanOrEqual(message.x + message.width)
  expect(action.x + action.width).toBeLessThanOrEqual(box.x + box.width - 16 + 0.5)
})

// A teammate's: Android's segmented selection in the ink, for a control the accent would stand out on
test("Android: a segmented control's selection in the ink: its label the text color, its pill the text at 12%", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const look = (id: string, word: string) =>
    page.getByTestId(id).evaluate((node, word) => {
      const all = [...node.querySelectorAll<HTMLElement>("*")]
      const label = all.find((element) => element.childElementCount === 0 && element.textContent === word)!
      const pill = all.map((element) => getComputedStyle(element).backgroundColor).find((color) => /, 0\.12\)$/.test(color))
      return { label: getComputedStyle(label).color, pill }
    }, word)
  await page.getByTestId("seg-ink").scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const ink = await look("seg-ink", "All")
  const rgb = ink.label.match(/\d+/g)!.slice(0, 3).join(", ")
  expect(ink.pill).toBe(`rgba(${rgb}, 0.12)`)
  // The text color, dark by day; the accent's selection stays the default
  expect(rgb.split(", ").map(Number).every((value) => value < 60)).toBe(true)
  const accent = await look("rows-segments", "All")
  expect(accent.label).not.toBe(ink.label)
  expect(accent.pill).not.toBe(ink.pill)
})

// A teammate's: a brand's Android divider through `--android-divider`, the web's own name for it
test("Android: a brand's --android-divider colors a list's dividers; the kit's #D9D9D9 otherwise", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const fills = (id: string) =>
    page.getByTestId(id).evaluate((node) =>
      [...node.querySelectorAll<HTMLElement>("*")].map((element) => getComputedStyle(element)).filter((c) => parseFloat(c.height) <= 1.5).map((c) => c.backgroundColor),
    )
  await page.getByTestId("divider-brand").scrollIntoViewIfNeeded()
  expect(await fills("divider-brand")).toContain("rgb(142, 124, 195)")
  expect(await fills("menu-rows")).toContain("rgb(217, 217, 217)")
  expect(await fills("menu-rows")).not.toContain("rgb(142, 124, 195)")
})

// A teammate's: a toast with a picture at its start, as Telegram's bulletin confirms an app's new icon
for (const platform of ["android", "ios"] as const) {
  test(`a toast's picture stands at its start as Telegram's (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("toast-image-probe").evaluate((node: HTMLElement) => node.click())
    const panel = page.getByTestId("toaster").getByRole("alert")
    await expect(panel).toBeVisible()
    await page.waitForTimeout(800)
    const look = await panel.evaluate((node) => {
      const box = node.getBoundingClientRect()
      const image = node.querySelector<HTMLElement>('[data-testid="toast-image"]')!
      const picture = image.getBoundingClientRect()
      const words = [...node.querySelectorAll<HTMLElement>("div")].find((div) => div.childElementCount === 0 && div.textContent === "App icon changed to Plex")!
      return {
        left: picture.left - box.left,
        width: picture.width,
        height: picture.height,
        radius: getComputedStyle(image).borderTopLeftRadius,
        words: words.getBoundingClientRect().left - box.left,
        middle: picture.top + picture.height / 2 - (box.top + box.height / 2),
      }
    })
    // Android: Telegram's app icon bulletin, a circle of 30 at 12, the words at 56; iOS: its undo panel's picture, 32
    // with corners of 4 at 9, the words 9 past it
    const [size, left, radius, words] = platform === "android" ? [30, 12, "15px", 56] : [32, 9, "4px", 50]
    expect(look.width).toBeCloseTo(size, 0)
    expect(look.height).toBeCloseTo(size, 0)
    expect(look.left).toBeCloseTo(left, 0)
    expect(look.radius).toBe(radius)
    expect(look.words).toBeCloseTo(words, 0)
    expect(Math.abs(look.middle)).toBeLessThan(1)
  })
}

// Codex on 0.190.0: a lifted row's copy is inert, and a message's More stays the row's own mark in it, so its lines
// stand as the row's did
test("iOS: a lifted message row's copy stands as the row stood, and is out of the keyboard's way", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  const row = page.getByTestId("msg-row")
  await row.evaluate((node) => node.scrollIntoView({ block: "center" }))
  await page.waitForTimeout(300)
  const lines = (node: HTMLElement) => {
    const texts = [...node.querySelectorAll<HTMLElement>("div[dir], span, div")].filter((text) => text.childElementCount === 0 && text.textContent)
    const top = node.getBoundingClientRect().top
    const at = (words: string) => texts.find((text) => text.textContent!.startsWith(words))!.getBoundingClientRect().top - top
    return { width: node.getBoundingClientRect().width, name: at("Ada Lovelace"), said: at("The title wraps") }
  }
  const before = await row.evaluate(lines)
  await row.getByRole("button", { name: /^Ada Lovelace/ }).evaluate((node: HTMLElement) => node.click())
  await expect(page.getByRole("menu")).toBeVisible()
  await page.waitForTimeout(800)
  const copy = await page.evaluate((source) => {
    const holder = [...document.querySelectorAll<HTMLElement>("[inert]")].find((node) => node.textContent?.includes("Ada Lovelace"))!
    const lines = new Function(`return ${source}`)() as (node: HTMLElement) => { width: number; name: number; said: number }
    const chip = [...holder.querySelectorAll<HTMLElement>("*")].some((node) => node.textContent === "👍")
    return { ...lines(holder), inert: holder.inert, chip }
  }, lines.toString())
  expect(copy.inert).toBe(true)
  expect(copy.chip).toBe(true)
  // The copy scaled in to fit: its lines where the row's stood, at its scale
  const scale = copy.width / before.width
  expect(copy.said / scale - copy.name / scale).toBeCloseTo(before.said - before.name, 0)
})
