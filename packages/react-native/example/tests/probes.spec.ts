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

  test(`a floating bar of one side is as wide as its items, so a tip at it points at their middle (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const [rateBar, down, up, sendBar, send] = await Promise.all(["rate-bar", "thumb-down", "thumb-up", "send-bar", "send"].map((id) => box(page, id)))
    expect(rateBar.left).toBeCloseTo(down.left, 0)
    expect(rateBar.right).toBeCloseTo(up.right, 0)
    expect(sendBar.left).toBeCloseTo(send.left, 0)
    expect(sendBar.right).toBeCloseTo(send.right, 0)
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

/** The popover tip's outline in a browser (its glass's clip-path): its arrow's point and its corners' radii, on the page. */
async function tipShape(page: Page) {
  const glass = page.getByTestId("tip-popover-glass")
  await expect(glass).toBeVisible()
  return glass.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const path = getComputedStyle(element).clipPath
    const tokens = path.replace(/^path\(["']?|["']?\)$/g, "").match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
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
  for (let channel = 0; channel < 3; channel++) {
    expect(Math.abs(inArrow[channel] - overArrow[channel])).toBeLessThanOrEqual(3)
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
      // Nothing of the old bar stands over the new button: a press there reaches it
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
    const item = await rect(page.getByTestId("move-menu-pin"))
    expect(Math.abs(item.top - trigger.bottom)).toBeLessThan(120)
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
