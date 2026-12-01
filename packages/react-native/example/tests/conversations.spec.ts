import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

/** A box in the list's own coordinates. */
type Box = { x: number; y: number; width: number; height: number }

/**
 * A row's parts measured from the row's top-left: the picture, the title, the time, the message's lines (each line's
 * baseline from its box, the half-leading and Inter's ascent: 0.968 of the size on a line of 1.21), the counter and the
 * hairline under it.
 */
async function row(page: Page, testID: string) {
  return page.getByTestId(testID).evaluate((root) => {
    const origin = root.getBoundingClientRect()
    const at = (element: Element | null | undefined): Box | null => {
      if (!element) return null
      const box = element.getBoundingClientRect()
      return { x: +(box.x - origin.x).toFixed(2), y: +(box.y - origin.y).toFixed(2), width: +box.width.toFixed(2), height: +box.height.toFixed(2) }
    }
    const leaves = Array.from(root.querySelectorAll("div")).filter((element) => element.children.length === 0 && (element.textContent ?? "") !== "")
    const baseline = (element: Element | null) => {
      if (!element) return null
      const box = element.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(element).fontSize)
      const line = parseFloat(getComputedStyle(element).lineHeight)
      return +(box.y - origin.y + (line - size * 1.21) / 2 + size * 0.968).toFixed(2)
    }
    // The weight as the face draws it: a weight's own family (Inter SemiBold) or the number
    const weightOf = (style: CSSStyleDeclaration) => {
      const family = style.fontFamily
      if (/extrabold|black/i.test(family)) return 800
      if (/semibold|semi/i.test(family)) return 600
      if (/bold/i.test(family)) return 700
      if (/medium/i.test(family)) return 500
      return Number(style.fontWeight)
    }
    const font = (element: Element | null) => {
      if (!element) return null
      const style = getComputedStyle(element)
      return { size: style.fontSize, weight: String(Math.max(weightOf(style), Number(style.fontWeight))), color: style.color }
    }
    const square = (size: number) =>
      Array.from(root.querySelectorAll("div")).find((element) => {
        const box = element.getBoundingClientRect()
        return Math.abs(box.width - size) < 0.3 && Math.abs(box.height - size) < 0.3
      }) ?? null
    // The hairline: a wide box 1 tall at most at the row's foot
    const line = Array.from(root.querySelectorAll("div")).find((element) => {
      const box = element.getBoundingClientRect()
      return box.height > 0 && box.height <= 1 && box.width > 100 && Math.abs(box.bottom - origin.bottom) < 0.5
    })
    return {
      width: origin.width,
      height: origin.height,
      background: getComputedStyle(root).backgroundColor,
      label: root.getAttribute("aria-label"),
      role: root.getAttribute("role"),
      leaves: leaves.map((element) => ({ text: element.textContent, box: at(element), baseline: baseline(element), font: font(element) })),
      picture: at(square(60) ?? square(40)),
      line: line ? { ...at(line)!, color: getComputedStyle(line).backgroundColor } : null,
    }
  })
}

const leaf = (measured: Awaited<ReturnType<typeof row>>, content: string) => measured.leaves.find((item) => item.text === content)!

test.describe("iOS", () => {
  test.beforeEach(async ({ page }) => openGallery(page, { platform: "ios", scheme: "light", screen: "conversations" }))

  test("a row is 76 high whatever its message: the picture 60 at 16 and 8, the words from 86 on the messenger's baselines", async ({ page }) => {
    const long = await row(page, "row-unread")
    const short = await row(page, "row-sent")
    const empty = await row(page, "row-empty")
    // Two lines of the message always kept: one line, two lines and none make rows of one height
    for (const measured of [long, short, empty]) expect(measured.height).toBeCloseTo(76, 1)
    expect(long.picture).toEqual({ x: 16, y: 8, width: 60, height: 60 })
    const title = leaf(long, "Sam Rivera")
    const time = leaf(long, "8:57")
    const message = leaf(long, "Did you see the photos from the lake? The water was so still in the morning that the hills stood twice")
    expect(title.box!.x).toBeCloseTo(86, 1)
    expect(title.font).toMatchObject({ size: "16px" })
    expect(Number(title.font!.weight)).toBeGreaterThanOrEqual(590)
    expect(title.baseline!).toBeCloseTo(23.33, 1)
    expect(time.font!.size).toBe("14px")
    expect(time.baseline!).toBeCloseTo(23, 1)
    expect(time.box!.x + time.box!.width).toBeCloseTo(long.width - 16, 0)
    // The message 15 in two lines on baselines 41 and 60
    expect(message.font!.size).toBe("15px")
    expect(message.baseline!).toBeCloseTo(41, 1)
    expect(message.box!.height).toBeCloseTo(38, 1)
    // The hairline from the words' start to 16 before the end
    expect(long.line!.x).toBeCloseTo(86, 1)
    expect(long.line!.x + long.line!.width).toBeCloseTo(long.width - 16, 1)
  })

  test("a group's author has a line of its own over one line of the message, on baselines 41 and 57", async ({ page }) => {
    const measured = await row(page, "row-pinned-group")
    const author = leaf(measured, "Anna")
    const message = leaf(measured, "The cabin is booked for Saturday, bring warm socks")
    expect(author.baseline!).toBeCloseTo(41, 1)
    expect(author.font!.size).toBe("15px")
    expect(message.baseline!).toBeCloseTo(57, 1)
    expect(message.box!.height).toBeCloseTo(19, 1)
  })

  test("the counter is 20 high from 39 down, the accent's, gray when muted; the pin stands in its place when nothing is unread", async ({ page }) => {
    const unread = await row(page, "row-unread")
    const muted = await row(page, "row-muted")
    const counter = leaf(unread, "12")
    const big = leaf(muted, "1.2K")
    expect(counter.font!.size).toBe("12px")
    expect(Number(counter.font!.weight)).toBeGreaterThanOrEqual(590)
    const plate = await page.getByTestId("row-unread").getByText("12", { exact: true }).evaluate((element) => {
      const box = element.parentElement!.getBoundingClientRect()
      const top = element.closest('[data-testid="row-unread"]')!.getBoundingClientRect().top
      return { y: box.y - top, height: box.height, width: box.width, color: getComputedStyle(element.parentElement!).backgroundColor }
    })
    expect(plate.y).toBeCloseTo(39, 1)
    expect(plate.height).toBeCloseTo(20, 1)
    expect(plate.width).toBeGreaterThanOrEqual(20)
    expect(plate.color).toBe("rgb(2, 133, 255)")
    const gray = await page.getByTestId("row-muted").getByText("1.2K", { exact: true }).evaluate((element) => getComputedStyle(element.parentElement!).backgroundColor)
    expect(gray).toBe("rgb(185, 185, 185)")
    expect(big).toBeTruthy()
    // The pinned row with nothing unread: the pin, on the list's own ground, its hairline from the words as every row's
    const pinned = await row(page, "row-pinned-read")
    expect(pinned.background).toBe("rgba(0, 0, 0, 0)")
    expect(pinned.line!.x).toBeCloseTo(86, 1)
    const pin = await page.getByTestId("row-pinned-read").locator("svg").last().evaluate((svg) => {
      const box = svg.getBoundingClientRect()
      const top = svg.closest('[data-testid="row-pinned-read"]')!.getBoundingClientRect().top
      return { y: box.y - top, size: box.width }
    })
    expect(pin.size).toBeCloseTo(18, 1)
    expect(pin.y).toBeCloseTo(40, 0)
  })

  test("the reader's own message: a clock while sending, one check sent, two read, a red mark when it failed, all before the time", async ({ page }) => {
    const marks = async (testID: string) =>
      page.getByTestId(testID).evaluate((root) => {
        const svgs = Array.from(root.querySelectorAll("svg")).filter((svg) => Math.abs(svg.getBoundingClientRect().width - 24) < 0.3)
        return svgs.map((svg) => ({ paths: svg.querySelectorAll("path").length, stroke: svg.querySelector("path")?.getAttribute("stroke") ?? null }))
      })
    expect(await marks("row-sent")).toEqual([{ paths: 1, stroke: expect.any(String) }])
    expect((await marks("row-pinned-read"))[0]!.paths).toBe(2)
    // The clock: a circle of 11 with its hands
    const clock = await page.getByTestId("row-sending").evaluate((root) => Array.from(root.querySelectorAll("svg")).some((svg) => Math.abs(svg.getBoundingClientRect().width - 11) < 0.3))
    expect(clock).toBe(true)
    const failed = await page.getByTestId("row-failed").getByText("!", { exact: true }).evaluate((element) => {
      const plate = element.parentElement!
      return { width: plate.getBoundingClientRect().width, color: getComputedStyle(plate).backgroundColor }
    })
    expect(failed.width).toBeCloseTo(14, 1)
    expect(failed.color).not.toBe("rgba(0, 0, 0, 0)")
    // Each before its time, the checks' box ending at the time's start
    const sent = await row(page, "row-sent")
    const time = leaf(sent, "Mon")
    const box = await page.getByTestId("row-sent").evaluate((root) => {
      const svg = Array.from(root.querySelectorAll("svg")).find((item) => Math.abs(item.getBoundingClientRect().width - 24) < 0.3)!
      return svg.getBoundingClientRect().right - root.getBoundingClientRect().left
    })
    expect(box).toBeCloseTo(time.box!.x, 0)
  })

  test("a long title is cut short and gives way to its muted mark, its state and the whole time", async ({ page }) => {
    const row = page.getByTestId("row-failed")
    const time = await row.getByText("12.05.26", { exact: true }).evaluate((element) => ({ cut: element.scrollWidth > element.clientWidth + 0.5, right: element.getBoundingClientRect().right - element.closest('[data-testid="row-failed"]')!.getBoundingClientRect().right }))
    expect(time.cut).toBe(false)
    expect(time.right).toBeCloseTo(-16, 0)
    const title = await row.getByText("Weekend plans with everyone from the old flat", { exact: true }).evaluate((element) => element.scrollWidth > element.clientWidth)
    expect(title).toBe(true)
  })

  test("a row is one button named by what it shows; a press opens it, a right click its menu", async ({ page }) => {
    const unread = page.getByTestId("row-unread")
    await expect(unread).toHaveAttribute("aria-label", "Sam Rivera, Did you see the photos from the lake? The water was so still in the morning that the hills stood twice, 8:57, 12 unread")
    await expect(page.getByTestId("row-muted")).toHaveAttribute("aria-label", "Climbing club, Leo: Who has the long rope?, 8:30, 1280 unread, Muted")
    await expect(page.getByTestId("row-pinned-read")).toHaveAttribute("aria-label", "Mia Chen, Read, See you at the station 🚉, 9:12, Pinned")
    await page.getByTestId("row-muted").click()
    await expect(page.getByText(/Opened: Climbing club/)).toBeVisible()
    await unread.click({ button: "right" })
    await expect(page.getByRole("menuitem", { name: "Mute" })).toBeVisible()
  })

  test("the strip as the messenger's stories: items 60 wide and 14 apart 16 down, the picture 52 in a ring reaching 30.66", async ({ page }) => {
    const strip = await page.getByTestId("strip").evaluate((root) => {
      const origin = root.getBoundingClientRect()
      const items = Array.from(root.querySelectorAll('[role="button"]')).map((item) => {
        const box = item.getBoundingClientRect()
        // The ring's circle, drawn straight in the item (a symbol's circles are deeper)
        const circle = item.querySelector(":scope > svg circle")
        const stops = Array.from(item.querySelectorAll(":scope > svg stop")).map((stop) => stop.getAttribute("stop-color"))
        const label = Array.from(item.querySelectorAll("div")).find((element) => element.children.length === 0 && element.textContent && element.textContent.length > 1 && !/^\d+$/.test(element.textContent))
        return {
          name: item.getAttribute("aria-label"),
          x: +(box.x - origin.x).toFixed(2),
          y: +(box.y - origin.y).toFixed(2),
          width: box.width,
          ring: circle ? { r: Number(circle.getAttribute("r")), width: Number(circle.getAttribute("stroke-width")), color: circle.getAttribute("stroke"), stops } : null,
          label: label ? { size: getComputedStyle(label).fontSize, color: getComputedStyle(label).color, top: label.getBoundingClientRect().top - box.top } : null,
        }
      })
      return { height: origin.height, items }
    })
    const { items } = strip
    // The messenger's 96, and 11 more before what follows
    expect(strip.height).toBe(107)
    expect(items.map((item) => item.width)).toEqual(items.map(() => 60))
    expect(items[0]!.x).toBeCloseTo(12, 1)
    expect(items[0]!.y).toBeCloseTo(16, 1)
    expect(items[1]!.x - items[0]!.x).toBeCloseTo(74, 1)
    const anna = items.find((item) => item.name?.startsWith("Anna"))!
    const mia = items.find((item) => item.name?.startsWith("Mia"))!
    expect(anna.name).toBe("Anna, New")
    // Unseen: 2.33 in the messenger's green to blue; seen: 1.33 in its light gray; both lines on 30.66 less 1.165
    expect(anna.ring).toMatchObject({ r: 29.495, width: 2.33, stops: ["#34C76F", "#3DA1FD"] })
    expect(anna.ring!.color).toMatch(/^url\(#/)
    expect(mia.ring).toMatchObject({ r: 29.495, width: 1.33, color: "#D8D8E1" })
    // The name 11, 10 under the picture (66 down the item); seen, at half its color
    expect(anna.label!.size).toBe("11px")
    expect(anna.label!.top).toBeCloseTo(66, 1)
    expect(mia.label!.color).toMatch(/, 0\.5\)$/)
    // The reader's own first: no ring, their initial (not the label's) and a 16 "+" 1 in and 2 up from the corner
    expect(items[0]!.name).toBe("My story")
    expect(items[0]!.ring).toBeNull()
    const own = await page.getByTestId("strip-me").evaluate((item) => {
      const [picture, , plus] = Array.from(item.querySelectorAll("svg")).map((svg) => svg.getBoundingClientRect())
      return { letters: item.querySelector("svg text")!.textContent, plus: { x: plus!.x - picture!.x, y: plus!.y - picture!.y, size: plus!.width } }
    })
    expect(own.letters).toBe("A")
    expect(own.plus.size).toBe(16)
    expect(own.plus.x).toBeCloseTo(35, 0)
    expect(own.plus.y).toBeCloseTo(34, 0)
    await page.getByTestId("strip-anna").click()
    await expect(page.getByText(/Strip: Anna/)).toBeVisible()
  })

  test("the pictures are the kit's Avatar: one initial, half the circle, semibold in the brand's face", async ({ page }) => {
    const letters = (testID: string) =>
      page.getByTestId(testID).evaluate((item) => {
        const text = item.querySelector("svg text")!
        const style = getComputedStyle(text)
        return { text: text.textContent, size: style.fontSize, weight: style.fontWeight, family: style.fontFamily }
      })
    const row = await letters("row-unread")
    expect(row).toMatchObject({ text: "S", size: "30px" })
    expect(Number(row.weight) === 600 || /600|semibold/i.test(row.family)).toBe(true)
    expect(row.family).toMatch(/Inter/)
    expect(await letters("strip-anna")).toMatchObject({ text: "A", size: "26px", family: row.family })
  })

})

test.describe("Android", () => {
  test.beforeEach(async ({ page }) => openGallery(page, { platform: "android", scheme: "light", screen: "conversations" }))

  test("Material's two-line item: 72 high, the picture 40 16 in, no hairlines; unread in bold with Material's badge", async ({ page }) => {
    const unread = await row(page, "row-unread")
    const read = await row(page, "row-sent")
    expect(unread.height).toBeCloseTo(72, 1)
    expect(read.height).toBeCloseTo(72, 1)
    expect(unread.picture!.x).toBeCloseTo(16, 1)
    expect(unread.picture!.width).toBe(40)
    expect(unread.picture!.y + 20).toBeCloseTo(36, 1)
    expect(unread.line).toBeNull()
    const title = leaf(unread, "Sam Rivera")
    expect(title.box!.x).toBeCloseTo(72, 1)
    expect(title.font!.size).toBe("16px")
    expect(Number(title.font!.weight)).toBeGreaterThanOrEqual(700)
    expect(Number(leaf(read, "Ola").font!.weight)).toBeLessThan(500)
    expect(leaf(read, "On my way").font!.size).toBe("14px")
    expect(leaf(read, "Mon").font!.size).toBe("11px")
    // The author before the message, on its one line
    const muted = await row(page, "row-muted")
    expect(leaf(muted, "Leo: Who has the long rope?")).toBeTruthy()
    // An element for a message (a photo's mark) keeps its author before it
    await expect(page.getByTestId("row-photo").getByText("Nora:", { exact: false })).toBeVisible()
    await expect(page.getByTestId("row-photo").getByText("Photo", { exact: true })).toBeVisible()
    const badge = await page.getByTestId("row-unread").getByText("12", { exact: true }).evaluate((element) => element.parentElement!.getBoundingClientRect().height)
    expect(badge).toBeCloseTo(16, 1)
  })

  test("the strip takes Material's sizes: items 64 wide and 8 apart, the picture 56 in a ring of 2", async ({ page }) => {
    const items = await page.getByTestId("strip").evaluate((root) =>
      Array.from(root.querySelectorAll('[role="button"]')).map((item) => {
        const circle = item.querySelector(":scope > svg circle")
        return { x: item.getBoundingClientRect().x - root.getBoundingClientRect().x, width: item.getBoundingClientRect().width, ring: circle ? Number(circle.getAttribute("stroke-width")) : null }
      }),
    )
    expect(items[0]!.width).toBe(64)
    expect(items[0]!.x).toBeCloseTo(16, 1)
    expect(items[1]!.x - items[0]!.x).toBeCloseTo(72, 1)
    expect(items.find((item) => item.ring != null)!.ring).toBe(2)
    // Android keeps the Avatar's own initials, half the picture in semibold
    const letters = await page.getByTestId("row-unread").evaluate((item) => getComputedStyle(item.querySelector("svg text")!).fontSize)
    expect(letters).toBe("20px")
  })
})

test("dark: the muted counter takes the kit's dark gray, a pinned row the list's own ground", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "conversations" })
  const pinned = await row(page, "row-pinned-group")
  expect(pinned.background).toBe("rgba(0, 0, 0, 0)")
  const gray = await page.getByTestId("row-muted").getByText("1.2K", { exact: true }).evaluate((element) => getComputedStyle(element.parentElement!).backgroundColor)
  expect(gray).toBe("rgb(93, 93, 93)")
})
