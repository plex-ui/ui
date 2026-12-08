import { expect, test, type Locator, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

/** A drag from a slider thumb's middle to `x` or `y`, as a finger holds iOS's thumb. */
async function dragThumb(page: Page, thumb: Locator, to: { x?: number; y?: number }) {
  const at = (await thumb.boundingBox())!
  const from = { x: at.x + at.width / 2, y: at.y + at.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x ?? from.x, to.y ?? from.y, { steps: 8 })
  await page.mouse.up()
}

for (const platform of ["ios", "android"] as const) {
  test(`chips toggle and remove, an avatar is a named button (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "content" })
    const open = page.getByRole("checkbox", { name: "Open now" })
    await expect(open).toHaveAttribute("aria-checked", "false")
    await open.click()
    await expect(open).toHaveAttribute("aria-checked", "true")
    await expect(page.getByTestId("chip-value")).toHaveText("Filters: Nearby, Open now")
    await page.getByRole("checkbox", { name: "Nearby" }).click()
    await expect(page.getByTestId("chip-value")).toHaveText("Filters: Open now")
    if (platform === "android") {
      await page.getByRole("button", { name: "Remove Mobile" }).click()
    } else {
      // iOS's token: no cross; a first press selects the chip, a second removes it, and Delete removes a focused one
      const mobile = page.getByRole("button", { name: "Mobile", exact: true })
      const plex = page.getByTestId("screen-content").getByRole("button", { name: "Plex", exact: true })
      await mobile.click()
      await expect(mobile).toHaveAttribute("aria-pressed", "true")
      // Choosing another token lets the first go: its next press chooses it again, not removes it
      await plex.click()
      await expect(mobile).toHaveAttribute("aria-pressed", "false")
      await mobile.click()
      await expect(page.getByText("Mobile", { exact: true })).toHaveCount(1)
      await mobile.click()
      const design = page.getByRole("button", { name: "Design", exact: true })
      await design.focus()
      await page.keyboard.press("Backspace")
      await expect(design).toHaveCount(0)
    }
    await expect(page.getByText("Mobile", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Grace Hopper" })).toBeVisible()
    await expect(page.getByRole("img", { name: "Ada" }).first()).toBeVisible()
  })

  test(`a chip shows the platform's focus ring from the keyboard, none from a press (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "content" })
    // The chip's own ring (a 3 wide border) against the chip's target, and the browser's outline
    const ringOf = (name: string) =>
      page.getByRole("checkbox", { name }).evaluate((chip) => {
        const ring = [...chip.querySelectorAll<HTMLElement>("*")].find((element) => getComputedStyle(element).borderTopWidth === "3px")
        const own = chip.getBoundingClientRect()
        const box = ring?.getBoundingClientRect()
        return {
          outline: getComputedStyle(chip).outlineStyle,
          ring: box ? { top: box.top - own.top, left: box.left - own.left, right: own.right - box.right, height: box.height, color: getComputedStyle(ring!).borderTopColor } : null,
        }
      })
    await page.getByRole("checkbox", { name: "Open now" }).focus()
    await page.keyboard.press("Tab")
    const top = page.getByRole("checkbox", { name: "Top rated" })
    await expect(top).toBeFocused()
    const focused = await ringOf("Top rated")
    expect(focused.outline).toBe("none")
    // iOS: 3 in the accent round the 40 capsule (2 in from the 44 target); Android: Material's indicator, 3dp in the
    // secondary role 2dp outside the 32dp chip (8 in from the 48dp target)
    const out = platform === "ios" ? 3 : 5
    const inset = platform === "ios" ? 2 : 8
    expect(focused.ring).not.toBeNull()
    expect(focused.ring!.top).toBeCloseTo(inset - out, 1)
    expect(focused.ring!.left).toBeCloseTo(-out, 1)
    expect(focused.ring!.right).toBeCloseTo(-out, 1)
    expect(focused.ring!.height).toBeCloseTo((platform === "ios" ? 40 : 32) + out * 2, 1)
    expect(focused.ring!.color).toBe(platform === "ios" ? "rgb(2, 133, 255)" : "rgb(88, 94, 115)")
    // Space chooses it from the keyboard, and the ring stays
    await page.keyboard.press(" ")
    await expect(top).toHaveAttribute("aria-checked", "true")
    expect((await ringOf("Top rated")).ring).not.toBeNull()
    // A press shows none, and takes the last one away
    await page.getByRole("checkbox", { name: "Nearby" }).click()
    await expect(page.getByRole("checkbox", { name: "Nearby" })).toBeFocused()
    expect((await ringOf("Nearby")).ring).toBeNull()
    expect((await ringOf("Nearby")).outline).toBe("none")
    expect((await ringOf("Top rated")).ring).toBeNull()
    // A key on a chip a press focused brings its ring, as the browser's own focus-visible does
    await page.keyboard.press(" ")
    expect((await ringOf("Nearby")).ring).not.toBeNull()
    if (platform === "android") {
      // An input chip's cross has a ring of its own, round its 18dp symbol
      await page.getByRole("button", { name: "Filters" }).focus()
      await page.keyboard.press("Tab")
      const remove = page.getByRole("button", { name: "Remove Design" })
      await expect(remove).toBeFocused()
      const cross = await remove.evaluate((button) => {
        const ring = [...button.querySelectorAll<HTMLElement>("*")].find((element) => getComputedStyle(element).borderTopWidth === "3px")
        const box = ring?.getBoundingClientRect()
        return box ? { width: box.width, height: box.height, outline: getComputedStyle(button).outlineStyle } : null
      })
      expect(cross).toEqual({ width: 28, height: 28, outline: "none" })
    }
  })

  test(`a label: one size, a hairline rim, a chevron when it leads somewhere, glass over a color (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "content" })
    const quiet = page.getByTestId("label-quiet")
    await quiet.scrollIntoViewIfNeeded()
    const geometry = await quiet.evaluate((badge) => {
      const box = badge.getBoundingClientRect()
      const text = [...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "Last seen today")!
      const style = getComputedStyle(text)
      // The rim: a layer of its own over the edge, so the label keeps its 10 from the ends
      const rim = [...badge.children].map((child) => getComputedStyle(child)).find((child) => child.position === "absolute")
      return {
        height: box.height,
        start: text.getBoundingClientRect().left - box.left,
        // Medium: a weight, or the face's Medium family where the fonts come one per weight
        font: `${style.fontSize}/${style.lineHeight} ${style.fontWeight === "510" || /medium/i.test(style.fontFamily) ? "medium" : style.fontWeight}`,
        fill: getComputedStyle(badge).backgroundColor,
        // A 0.5 line; a browser that snaps lines to whole pixels draws it 1 wide (the headless one here)
        rim: rim ? `${rim.borderTopWidth === "1px" ? "0.5px" : rim.borderTopWidth} ${rim.borderTopColor}` : null,
        radius: parseFloat(getComputedStyle(badge).borderTopLeftRadius),
      }
    })
    expect(geometry.height).toBe(24)
    expect(geometry.start).toBe(10)
    expect(geometry.font).toBe("13px/18px medium")
    expect(geometry.fill).toBe("rgba(118, 118, 128, 0.12)")
    expect(geometry.rim).toBe("0.5px rgba(0, 0, 0, 0.08)")
    expect(geometry.radius).toBeGreaterThan(100)

    // A label that leads somewhere is a button named by its label, its chevron after it
    const press = page.getByRole("button", { name: "72% complete" })
    await expect(press).toHaveAttribute("data-testid", "label-press")
    const ends = await press.evaluate((badge) => {
      const box = badge.getBoundingClientRect()
      const svg = badge.querySelector("svg")!.getBoundingClientRect()
      const text = [...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "72% complete")!.getBoundingClientRect()
      // The glyph's ink starts a third into its box: 4 after the label
      return { gap: Math.round((svg.left + svg.width / 3 - text.right) * 10) / 10, height: box.height }
    })
    expect(ends).toEqual({ gap: 4, height: 24 })
    await press.click()
    await expect(page.getByTestId("label-value")).toHaveText("Opened: profile")

    // Over a color: the quiet label on glass (iOS's, or Android's bar-circle glass), its fill see-through
    const glass = page.getByTestId("label-glass")
    const glassLook = await glass.evaluate((badge) => {
      const layer = [...badge.children].map((child) => getComputedStyle(child)).find((child) => child.position === "absolute")
      return { fill: getComputedStyle(badge).backgroundColor, layer: layer != null, text: getComputedStyle([...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "2 km away")!).color }
    })
    expect(glassLook.fill).toBe("rgba(0, 0, 0, 0)")
    expect(glassLook.layer).toBe(true)
    if (platform === "ios") {
      // iOS's glass dense under a quiet label, so it reads over a light picture as Android's: white at 80% in light
      const fills = await glass.evaluate((badge) => [...badge.querySelectorAll<HTMLElement>("*")].map((one) => getComputedStyle(one).backgroundColor))
      expect(fills).toContain("rgba(255, 255, 255, 0.8)")
    }
    // Clear glass: the kit's #f5f5f5 label in both themes
    const clearText = await page.getByTestId("label-clear").evaluate((badge) => getComputedStyle([...badge.querySelectorAll("*")].find((node) => node.childElementCount === 0 && node.textContent === "1/6")!).color)
    expect(clearText).toBe("rgb(245, 245, 245)")
  })

  test(`a list row opens, a slider and a page control move (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "lists" })
    await page.getByRole("button", { name: "Language, English" }).click()
    await expect(page.getByTestId("list-value")).toHaveText("Opened: language")
    // A disabled row does not open
    await page.getByRole("button", { name: "Screen Time" }).click({ force: true })
    await expect(page.getByTestId("list-value")).toHaveText("Opened: language")
    await page.getByRole("button", { name: "Sunset over the hills, Sintra" }).click()
    await expect(page.getByTestId("list-value")).toHaveText("Opened: photo card")

    const volume = page.getByRole("slider", { name: "Volume" })
    await expect(volume).toHaveAttribute("aria-valuenow", "60")
    await volume.focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 62, brightness: 30")
    await page.keyboard.press("End")
    await expect(volume).toHaveAttribute("aria-valuenow", "100")
    // A press on Android's track takes the value under it; the step of 10 rounds it. iOS takes a press only on the
    // thumb, as UISlider: beside it nothing moves, and a drag from the thumb carries it
    const brightness = page.getByTestId("slider-brightness")
    const track = page.getByRole("slider", { name: "Brightness" })
    await track.scrollIntoViewIfNeeded()
    const box = (await track.boundingBox())!
    await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2)
    if (platform === "ios") {
      await expect(page.getByTestId("slider-value")).toHaveText("Volume: 100, brightness: 30")
      await dragThumb(page, brightness.getByTestId("slider-thumb"), { x: box.x + box.width + 40 })
    }
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 100, brightness: 100")
    await expect(brightness).toBeVisible()

    const pages = page.getByTestId("pages-four")
    await pages.scrollIntoViewIfNeeded()
    const dots = (await pages.boundingBox())!
    // A tap on the trailing side of the current (first) dot shows the next page
    await page.mouse.click(dots.x + dots.width - 6, dots.y + dots.height / 2)
    await expect(page.getByTestId("pages-value")).toHaveText("Page 2 of 4")
    await pages.focus()
    await page.keyboard.press("End")
    await expect(page.getByTestId("pages-value")).toHaveText("Page 4 of 4")
    await expect(pages).toHaveAttribute("aria-valuetext", "Page 4 of 4")

    // A fractional position: at 1.5 the second and third marks are each halfway between a dot and the pill, their
    // length together that of a dot and the pill at 1, and the rest stay dots
    const length = async (id: string, index: number) => (await page.getByTestId(`${id}-mark-${index}`).boundingBox())!.width
    const dot = await length("pages-whole", 0)
    const pill = await length("pages-whole", 1)
    expect(pill).toBeGreaterThan(dot * 2)
    const second = await length("pages-half", 1)
    const third = await length("pages-half", 2)
    expect(second).toBeCloseTo((dot + pill) / 2, 1)
    expect(third).toBeCloseTo((dot + pill) / 2, 1)
    expect(second + third).toBeCloseTo(dot + pill, 1)
    expect(await length("pages-half", 0)).toBeCloseTo(dot, 1)
    expect(await length("pages-half", 3)).toBeCloseTo(dot, 1)
    const half = (await page.getByTestId("pages-half").boundingBox())!.width
    const whole = (await page.getByTestId("pages-whole").boundingBox())!.width
    expect(half).toBeCloseTo(whole, 1)
  })

  test(`a range, marks, a reset and a vertical slider (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "lists" })
    const more = page.getByTestId("slider-more-value")
    // Each thumb of a range is a slider of its own, named Minimum and Maximum as Radix names the web's
    const low = page.getByRole("slider", { name: "Price Minimum" })
    const high = page.getByRole("slider", { name: "Price Maximum" })
    await expect(low).toHaveAttribute("aria-valuetext", "$100")
    await low.focus()
    await page.keyboard.press("ArrowRight")
    await expect(more).toContainText("Price: 110–300")
    // A thumb stops minStepsBetweenThumbs (5 x 10) short of the other
    await page.keyboard.press("End")
    await expect(more).toContainText("Price: 250–300")
    await high.focus()
    await page.keyboard.press("Home")
    await expect(more).toContainText("Price: 250–300")
    // A press on Android's track moves the nearest thumb; on iOS a drag from the thumb
    const track = low.locator("..")
    await track.scrollIntoViewIfNeeded()
    const box = (await track.boundingBox())!
    const pull = (index: number, x: number) =>
      platform === "ios" ? dragThumb(page, track.getByTestId("slider-thumb").nth(index), { x }) : page.mouse.click(x, box.y + box.height / 2)
    await pull(1, box.x + box.width - 2)
    await expect(more).toContainText("Price: 250–500")
    // The pressed thumb takes the focus, so the arrows go on moving it
    await expect(high).toBeFocused()
    await pull(0, box.x + 2)
    await expect(more).toContainText("Price: 0–500")
    await expect(low).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await expect(more).toContainText("Price: 10–500")

    // The marks stand over the track
    // On Android a hidden accent copy of each mark blends in as a thumb nears it: the first copy is the one a screen
    // reader reads
    for (const mark of ["Small", "Default", "Large"]) await expect(page.getByText(mark, { exact: true }).first()).toBeVisible()

    // The reset shows once the value leaves it, and brings it back
    const reset = page.getByRole("button", { name: "Reset to default" })
    await expect(reset).toHaveCount(0)
    const volume = page.getByRole("slider", { name: "Volume" })
    await volume.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 59, brightness: 30")
    await reset.click()
    await expect(page.getByTestId("slider-value")).toHaveText("Volume: 60, brightness: 30")
    await expect(reset).toHaveCount(0)

    // A vertical slider runs from the bottom up
    const bass = page.getByRole("slider", { name: "Bass" })
    await expect(bass).toHaveAttribute("aria-orientation", "vertical")
    await expect(low).toHaveAttribute("aria-orientation", "horizontal")
    await bass.scrollIntoViewIfNeeded()
    await bass.focus()
    await page.keyboard.press("ArrowUp")
    await expect(more).toContainText("bass: 41")
    const column = (await bass.boundingBox())!
    if (platform === "ios") await dragThumb(page, bass.getByTestId("slider-thumb"), { y: column.y - 40 })
    else await page.mouse.click(column.x + column.width / 2, column.y + 2)
    await expect(more).toContainText("bass: 100")
    if (platform === "ios") await dragThumb(page, bass.getByTestId("slider-thumb"), { y: column.y + column.height + 40 })
    else await page.mouse.click(column.x + column.width / 2, column.y + column.height - 2)
    await expect(more).toContainText("bass: 0")
  })
}

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true })

  test("a tap on a range slider focuses the thumb it moved", async ({ page }) => {
    await openGallery(page, { platform: "android", scheme: "light", screen: "lists" })
    const more = page.getByTestId("slider-more-value")
    const low = page.getByRole("slider", { name: "Price Minimum" })
    const high = page.getByRole("slider", { name: "Price Maximum" })
    const track = low.locator("..")
    await track.scrollIntoViewIfNeeded()
    const box = (await track.boundingBox())!
    // A tap's emulated mouse events come after the touch ends; the focus the release gave stays
    await page.touchscreen.tap(box.x + box.width - 2, box.y + box.height / 2)
    await expect(more).toContainText("Price: 100–500")
    await expect(high).toBeFocused()
    await page.keyboard.press("ArrowLeft")
    await expect(more).toContainText("Price: 100–490")
  })
})

test("iOS: a held thumb grows into the larger clear lens and comes back; the pointer a hand over a thumb, closed while it holds", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "lists" })
  const thumb = page.getByTestId("slider-brightness").getByTestId("slider-thumb")
  await thumb.scrollIntoViewIfNeeded()
  const rest = (await thumb.boundingBox())!
  expect([rest.width, rest.height].map(Math.round)).toEqual([38, 24])
  const middle = { x: rest.x + rest.width / 2, y: rest.y + rest.height / 2 }
  const cursorAt = (x: number, y: number) => page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, [x, y] as const)
  const look = () =>
    thumb.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const [lens, white] = Array.from(element.children) as HTMLElement[]
      return { width: Math.round(box.width), height: Math.round(box.height), lens: Number(getComputedStyle(lens).opacity), white: Number(getComputedStyle(white).opacity) }
    })
  // At rest the white capsule; the pointer a hand over it and the arrow beside it
  expect(await look()).toMatchObject({ lens: 0, white: 1 })
  await page.mouse.move(middle.x, middle.y)
  await expect.poll(() => cursorAt(middle.x, middle.y)).toBe("grab")
  await page.mouse.move(middle.x + rest.width * 2, middle.y)
  await expect.poll(() => cursorAt(middle.x + rest.width * 2, middle.y)).toBe("auto")
  // Held: the lens of 57 by 38 on the thumb's center, the white gone, the pointer closed
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  await expect.poll(look).toEqual({ width: 57, height: 38, lens: 1, white: 0 })
  const held = (await thumb.boundingBox())!
  expect(held.x + held.width / 2).toBeCloseTo(middle.x, 0)
  expect(held.y + held.height / 2).toBeCloseTo(middle.y, 0)
  await expect.poll(() => cursorAt(middle.x, middle.y)).toBe("grabbing")
  // Let go: the white capsule back at its size
  await page.mouse.up()
  await expect.poll(look).toEqual({ width: 38, height: 24, lens: 0, white: 1 })
  await expect(page.getByTestId("slider-value")).toHaveText("Volume: 60, brightness: 30")
})

for (const platform of ["ios", "android"] as const) {
  for (const rtl of [false, true]) {
    test(`a media mark stands on the center of the corner's arc over the platform's darkening (${platform}${rtl ? ", right to left" : ""})`, async ({ page }) => {
      if (rtl) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => (document.documentElement.dir = "rtl")))
      await openGallery(page, { platform, scheme: "light", screen: "content" })
      await page.getByTestId("media-thumb-heart").scrollIntoViewIfNeeded()
      const read = await page.evaluate(() => {
        const box = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
        // The glyph's middle from the thumbnail's left and top edges
        const middle = (thumb: string, glyph: string) => {
          const t = box(thumb)
          const g = box(glyph)
          return { x: g.left + g.width / 2 - t.left, y: g.top + g.height / 2 - t.top, width: t.width, height: t.height }
        }
        // The darkening under a mark: its box against the thumbnail's and its paint
        const darkening = (mark: string, thumb: string) => {
          const layer = [...document.querySelectorAll(`[data-testid="${mark}"] > div`)].find((element) => getComputedStyle(element).backgroundImage !== "none")
          if (!layer) return null
          const t = box(thumb)
          const r = layer.getBoundingClientRect()
          return { left: r.left - t.left, right: t.right - r.right, top: r.top - t.top, bottom: t.bottom - r.bottom, width: r.width, height: r.height, paint: getComputedStyle(layer).backgroundImage }
        }
        return {
          heart: middle("media-thumb-heart", "media-mark-heart-glyph"),
          play: middle("media-thumb-play", "media-mark-play-glyph"),
          pages: middle("media-thumb-pages", "media-mark-pages-control"),
          round: middle("media-thumb-round", "media-mark-round-glyph"),
          bare: middle("media-thumb-dark", "media-mark-bare-glyph"),
          heartDarkening: darkening("media-mark-heart", "media-thumb-heart"),
          pagesDarkening: darkening("media-mark-pages", "media-thumb-pages"),
          bareDarkening: darkening("media-mark-bare", "media-thumb-dark"),
        }
      })
      // iOS sets a mark 12 in, as Photos' heart; Android 17, as Google Photos' play button
      const r = platform === "ios" ? 12 : 17
      const start = (x: number, width: number) => (rtl ? width - x : x)
      expect(start(read.heart.x, read.heart.width)).toBeCloseTo(r, 0)
      expect(read.heart.height - read.heart.y).toBeCloseTo(r, 0)
      expect(start(read.play.width - read.play.x, read.play.width)).toBeCloseTo(r, 0)
      expect(read.play.y).toBeCloseTo(r, 0)
      expect(read.pages.x).toBeCloseTo(read.pages.width / 2, 0)
      expect(read.pages.height - read.pages.y).toBeCloseTo(r, 0)
      // A media's own radius moves the mark with the arc: 28 in at a corner of 28
      expect(start(read.round.x, read.round.width)).toBeCloseTo(28, 0)
      expect(read.round.y).toBeCloseTo(28, 0)
      expect(start(read.bare.width - read.bare.x, read.bare.width)).toBeCloseTo(r, 0)
      expect(read.bare.height - read.bare.y).toBeCloseTo(r, 0)
      // scrim={false}: no darkening
      expect(read.bareDarkening).toBeNull()
      const heart = read.heartDarkening!
      expect(heart.bottom).toBeCloseTo(0, 0)
      if (platform === "ios") {
        // Photos': radial from the mark's corner, 38% black there, gone 65 along the edge and 41 up it
        expect(heart.paint).toContain("radial-gradient")
        expect(heart.paint).toContain(rtl ? "at 100% 100%" : "at 0% 100%")
        expect(heart.paint).toContain("rgba(0, 0, 0, 0.38)")
        expect(heart.width).toBeCloseTo(65, 0)
        expect(heart.height).toBeCloseTo(41, 0)
        expect(rtl ? heart.right : heart.left).toBeCloseTo(0, 0)
        // An edge's darkening runs across the width with the same falloff
        expect(read.pagesDarkening!.paint).toContain("linear-gradient")
        expect(read.pagesDarkening!.width).toBeCloseTo(read.pages.width, 0)
        expect(read.pagesDarkening!.height).toBeCloseTo(41, 0)
      } else {
        // Google Photos': linear from the edge across the whole width, 26% black there, gone 56 in
        expect(heart.paint).toContain("linear-gradient")
        expect(heart.paint).toContain("rgba(0, 0, 0, 0.26)")
        expect(heart.width).toBeCloseTo(read.heart.width, 0)
        expect(heart.height).toBeCloseTo(56, 0)
      }
    })
  }
}

// Android's current page in the scheme's accent, as its words take it: the lighter accent at night, not the day's
test("Android's current page takes the scheme's accent: the night's lighter one, as the words", async ({ page }) => {
  const current = async (scheme: "light" | "dark") => {
    await openGallery(page, { platform: "android", scheme, screen: "lists" })
    const dots = page.getByTestId("pages-four")
    await dots.scrollIntoViewIfNeeded()
    const gray = scheme === "dark" ? "rgb(85, 85, 85)" : "rgb(187, 187, 187)"
    const fills = await dots.evaluate((node) => [...new Set([...node.querySelectorAll("*")].map((one) => getComputedStyle(one).backgroundColor))])
    const words = await page.evaluate(() => [...new Set([...document.querySelectorAll("div")].map((one) => getComputedStyle(one).color))])
    const on = fills.filter((fill) => fill !== gray && fill !== "rgba(0, 0, 0, 0)")
    expect(on).toHaveLength(1)
    return { on: on[0], inWords: words.includes(on[0]) }
  }
  const day = await current("light")
  const night = await current("dark")
  expect(night.on).not.toBe(day.on)
  expect(night.inWords).toBe(true)
})
