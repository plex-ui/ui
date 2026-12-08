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
      picture: at(square(60) ?? square(52) ?? square(40)),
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
    // The message 15 in two lines on baselines 42.64 and 61.64: its words stand as far under the name's as under each
    // other's (a third of a point under the messenger's 42.33, where the name's 16 left less room under its words)
    expect(message.font!.size).toBe("15px")
    expect(message.baseline!).toBeCloseTo(42.64, 1)
    expect(message.box!.height).toBeCloseTo(38, 1)
    // The hairline from the words' start to 16 before the end
    expect(long.line!.x).toBeCloseTo(86, 1)
    expect(long.line!.x + long.line!.width).toBeCloseTo(long.width - 16, 1)
  })

  test("a group's author has a line of its own over one line of the message, on baselines 42.64 and 58.64", async ({ page }) => {
    const measured = await row(page, "row-pinned-group")
    const author = leaf(measured, "Anna")
    const message = leaf(measured, "The cabin is booked for Saturday, bring warm socks")
    expect(author.baseline!).toBeCloseTo(42.64, 1)
    expect(author.font!.size).toBe("15px")
    expect(message.baseline!).toBeCloseTo(58.64, 1)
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
    await expect(page.getByTestId("row-pinned-read")).toHaveAttribute("aria-label", "Mia Chen, Online, Read, See you at the station 🚉, 9:12, Pinned")
    await expect(page.getByTestId("row-typing")).toHaveAttribute("aria-label", "Anna Berg, Online, typing, 9:05, 1 unread")
    await page.getByTestId("row-muted").click()
    await expect(page.getByText(/Opened: Climbing club/)).toBeVisible()
    await expect(page.getByTestId("row-unread-count")).toHaveText("12")
    await unread.click({ button: "right" })
    await expect(page.getByRole("menuitem", { name: "Mute" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("menuitem", { name: "Mute" })).toBeHidden()
    // The keyboard's Shift+F10 on the focused row opens it as a right click does
    await unread.focus()
    await page.keyboard.press("Shift+F10")
    await expect(page.getByRole("menuitem", { name: "Mute" })).toBeVisible()
  })

  test("online: the messenger's 14 dot 2 in from the picture's corner, a ring of 2 in the row's ground round its 10 green", async ({ page }) => {
    const dot = await page.getByTestId("row-pinned-read").evaluate((root) => {
      const origin = root.getBoundingClientRect()
      const ring = Array.from(root.querySelectorAll("div")).find((element) => {
        const box = element.getBoundingClientRect()
        return Math.abs(box.width - 14) < 0.1 && Math.abs(box.height - 14) < 0.1 && element.children.length === 1
      })!
      const box = ring.getBoundingClientRect()
      const inner = ring.children[0]!
      return { x: box.x - origin.x, y: box.y - origin.y, ring: getComputedStyle(ring).backgroundColor, dot: inner.getBoundingClientRect().width, color: getComputedStyle(inner).backgroundColor }
    })
    // The picture 60 at 16 and 8: the dot's box ends 2 inside its bottom end
    expect(dot).toMatchObject({ x: 60, y: 52, ring: "rgb(255, 255, 255)", dot: 10, color: "rgb(76, 201, 31)" })
  })

  test("typing takes the message's place: the three dots 3 before the words' start, then typing 15 in the message's gray", async ({ page }) => {
    const measured = await row(page, "row-typing")
    const typing = leaf(measured, "typing")
    expect(typing.font!.size).toBe("15px")
    // The dots' box of 24 from 83, the words after it, 1 lower than the message's first line
    expect(typing.box!.x).toBeCloseTo(86 - 3 + 24, 1)
    expect(typing.baseline!).toBeCloseTo(43.64, 1)
    expect(measured.leaves.some((item) => item.text === "Did you get the photos?")).toBe(false)
    const dots = await page.getByTestId("row-typing").evaluate((root) =>
      Array.from(root.querySelectorAll("div")).filter((element) => Math.abs(element.getBoundingClientRect().width - 24) < 0.1 && Math.abs(element.getBoundingClientRect().height - 16) < 0.1).length,
    )
    expect(dots).toBeGreaterThanOrEqual(1)
  })

  test("a photo in the last message: its thumbnail 18 with corners of 2, 1 in on the message's first line, the words 23 in", async ({ page }) => {
    const photo = await page.getByTestId("row-photo").evaluate((root) => {
      const origin = root.getBoundingClientRect()
      const thumb = Array.from(root.querySelectorAll("img")).map((img) => img.parentElement!).find((element) => Math.abs(element.getBoundingClientRect().width - 18) < 0.1)!
      const box = thumb.getBoundingClientRect()
      const words = Array.from(root.querySelectorAll("div"))
        .flatMap((element) => Array.from(element.childNodes))
        .find((node) => node.nodeType === Node.TEXT_NODE && node.textContent === "Photo")!
      const range = document.createRange()
      range.selectNodeContents(words)
      return { x: box.x - origin.x, y: box.y - origin.y, height: box.height, radius: getComputedStyle(thumb).borderTopLeftRadius, words: range.getBoundingClientRect().x - origin.x }
    })
    // The message's first line from 27.69 (its baseline on 42.64): the thumbnail 1 down on it
    expect(photo).toMatchObject({ height: 18, radius: "2px" })
    expect(photo.x).toBeCloseTo(87, 1)
    expect(Math.abs(photo.y - 28.69)).toBeLessThan(0.1)
    expect(photo.words).toBeCloseTo(109, 0)
  })

  test("the strip as a photo app's stories: items 104.67 edge to edge 9 down, the picture 79.33 in a gradient ring reaching 46.33", async ({ page }) => {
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
          width: +box.width.toFixed(2),
          ring: circle ? { r: Number(circle.getAttribute("r")), width: Number(circle.getAttribute("stroke-width")), color: circle.getAttribute("stroke"), stops } : null,
          label: label ? { size: getComputedStyle(label).fontSize, color: getComputedStyle(label).color, top: label.getBoundingClientRect().top - box.top } : null,
        }
      })
      return { height: origin.height, items }
    })
    const { items } = strip
    // 9 down, the ring's 92.67, the name's line 3.98 under it, and 10 before what follows
    expect(strip.height).toBe(132)
    for (const item of items) expect(item.width).toBeCloseTo(104.67, 1)
    expect(items[0]!.x).toBeCloseTo(0, 1)
    expect(items[0]!.y).toBeCloseTo(9, 1)
    expect(items[1]!.x - items[0]!.x).toBeCloseTo(104.67, 1)
    const anna = items.find((item) => item.name?.startsWith("Anna"))!
    const mia = items.find((item) => item.name?.startsWith("Mia"))!
    const nora = items.find((item) => item.name?.startsWith("Nora"))!
    expect(anna.name).toBe("Anna, New")
    // Unseen: 3.33 wide in the kit's green to accent gradient, its line inside the 46.33 reach; seen: a gray line of 1
    expect(anna.ring!.r).toBeCloseTo(44.67, 2)
    expect(anna.ring!.width).toBeCloseTo(3.33, 2)
    expect(anna.ring!.stops.map((stop) => stop?.toUpperCase())).toEqual(["#04B84C", "#0285FF"])
    expect(anna.ring!.color).toMatch(/^url\(#/)
    expect(mia.ring!.r).toBeCloseTo(45.83, 2)
    expect(mia.ring!.width).toBe(1)
    expect(mia.ring!.color).not.toMatch(/^url/)
    // The name 12 in the text's color, its line 96.64 down the item (its baseline 16.33 under the ring)
    expect(anna.label!.size).toBe("12px")
    expect(anna.label!.top).toBeCloseTo(96.64, 1)
    expect(mia.label!.color).toBe(anna.label!.color)
    // Unavailable: the ring as a seen one's, the name secondary, the picture at half
    expect(nora.name).toBe("Nora, Unavailable")
    expect(nora.ring!.width).toBe(1)
    expect(nora.label!.color).not.toBe(anna.label!.color)
    // The reader's own first: no ring, their photo and a 24 disc in the text's color, centered on the picture's edge
    expect(items[0]!.name).toBe("Your story")
    expect(items[0]!.ring).toBeNull()
    const own = await page.getByTestId("strip-me").evaluate((item) => {
      const picture = Array.from(item.querySelectorAll("div")).find((element) => Math.abs(element.getBoundingClientRect().width - 238 / 3) < 0.1)!.getBoundingClientRect()
      const disc = Array.from(item.querySelectorAll("div")).find((element) => Math.abs(element.getBoundingClientRect().width - 24) < 0.1 && element.querySelector("svg"))!
      const box = disc.getBoundingClientRect()
      return {
        photo: item.querySelector("img") != null,
        x: box.x + 12 - (picture.x + picture.width / 2),
        y: box.y + 12 - (picture.y + picture.height / 2),
        color: getComputedStyle(disc).backgroundColor,
        plus: disc.querySelector("svg")!.getBoundingClientRect().width,
      }
    })
    expect(own.photo).toBe(true)
    expect(own.x).toBeCloseTo(28.33, 0)
    expect(own.y).toBeCloseTo(28.17, 0)
    expect(own.plus).toBeCloseTo(20.57, 1)
    expect(own.color).not.toBe("rgba(0, 0, 0, 0)")
    await page.getByTestId("strip-anna").click()
    await expect(page.getByText(/Strip: Anna/)).toBeVisible()
    await page.getByTestId("strip-nora").click()
    await expect(page.getByText(/Strip: Nora/)).toBeVisible()
  })

  test("the pictures are the kit's Avatar: one initial, half the circle, semibold in the brand's face", async ({ page }) => {
    const letters = (testID: string) =>
      page.getByTestId(testID).evaluate((item) => {
        const text = item.querySelector("svg text")!
        const style = getComputedStyle(text)
        return { text: text.textContent, size: parseFloat(style.fontSize), weight: style.fontWeight, family: style.fontFamily }
      })
    const row = await letters("row-sending")
    expect(row).toMatchObject({ text: "K", size: 30 })
    expect(Number(row.weight) === 600 || /600|semibold/i.test(row.family)).toBe(true)
    expect(row.family).toMatch(/Inter/)
    const strip = await letters("strip-kai")
    expect(strip).toMatchObject({ text: "K", family: row.family })
    expect(strip.size).toBeCloseTo(39.67, 1)
  })

})

test.describe("Android", () => {
  test.beforeEach(async ({ page }) => openGallery(page, { platform: "android", scheme: "light", screen: "conversations" }))

  test("Telegram's DialogCell: 70 high, the picture 52 11 in, the words 76 in, a divider from 72 but under the last; unread by its counter alone", async ({ page }) => {
    const unread = await row(page, "row-unread")
    const read = await row(page, "row-sent")
    expect(unread.height).toBeCloseTo(70, 1)
    expect(read.height).toBeCloseTo(70, 1)
    expect(unread.picture!.x).toBeCloseTo(11, 1)
    expect(unread.picture!.width).toBe(52)
    expect(unread.picture!.y + 26).toBeCloseTo(35, 1)
    expect(unread.line!.x).toBeCloseTo(72, 1)
    expect(unread.line!.x + unread.line!.width).toBeCloseTo(unread.width, 1)
    expect((await row(page, "row-empty")).line).toBeNull()
    const title = leaf(unread, "Sam Rivera")
    expect(title.box!.x).toBeCloseTo(76, 1)
    expect(title.font!.size).toBe("16px")
    expect(Number(title.font!.weight)).toBe(500)
    const name = leaf(read, "Ola Nowak")
    expect(Number(name.font!.weight)).toBe(500)
    const message = leaf(read, "Happy birthday! 🎉")
    expect(message.font!.size).toBe("15px")
    expect(Number(message.font!.weight)).toBeLessThan(500)
    expect(message.font!.color).toBe(leaf(read, "Mon").font!.color)
    expect(message.box!.y - (name.box!.y + name.box!.height)).toBeCloseTo(4, 1)
    expect(leaf(read, "Mon").font!.size).toBe("12px")
    // No bold for unread: its time and message keep their weight and gray
    expect(Number(leaf(unread, "8:57").font!.weight)).toBeLessThan(500)
    expect(leaf(unread, "8:57").font!.color).toBe(leaf(read, "Mon").font!.color)
    // The author before the message, on its one line
    const muted = await row(page, "row-muted")
    expect(leaf(muted, "Leo: Who has the long rope?")).toBeTruthy()
    // A photo's thumbnail before its words, on the one line
    await expect(page.getByTestId("row-photo").getByText("Photo", { exact: true })).toBeVisible()
    const thumb = await page.getByTestId("row-photo").evaluate((root) => Array.from(root.querySelectorAll("img")).some((img) => Math.abs(img.getBoundingClientRect().width - 18) < 0.1))
    expect(thumb).toBe(true)
    const badge = await page.getByTestId("row-unread").getByText("12", { exact: true }).evaluate((element) => ({ height: element.parentElement!.getBoundingClientRect().height, size: getComputedStyle(element).fontSize }))
    expect(badge.height).toBeCloseTo(20.67, 1)
    expect(badge.size).toBe("13px")
  })

  test("the strip is the same stories: items 104.67 wide edge to edge, the ring 3.33 wide", async ({ page }) => {
    const items = await page.getByTestId("strip").evaluate((root) =>
      Array.from(root.querySelectorAll('[role="button"]')).map((item) => {
        const circle = item.querySelector(":scope > svg circle")
        return { x: item.getBoundingClientRect().x - root.getBoundingClientRect().x, width: item.getBoundingClientRect().width, ring: circle ? Number(circle.getAttribute("stroke-width")) : null }
      }),
    )
    expect(items[0]!.width).toBeCloseTo(104.67, 1)
    expect(items[0]!.x).toBeCloseTo(0, 1)
    expect(items[1]!.x - items[0]!.x).toBeCloseTo(104.67, 1)
    expect(items.find((item) => item.ring != null)!.ring).toBeCloseTo(3.33, 2)
    // Android keeps the Avatar's own initial, half the 52 picture in semibold
    const letters = await page.getByTestId("row-sending").evaluate((item) => getComputedStyle(item.querySelector("svg text")!).fontSize)
    expect(letters).toBe("26px")
  })
})

test("dark: the muted counter takes the kit's dark gray, a pinned row the list's own ground", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "conversations" })
  const pinned = await row(page, "row-pinned-group")
  expect(pinned.background).toBe("rgba(0, 0, 0, 0)")
  const gray = await page.getByTestId("row-muted").getByText("1.2K", { exact: true }).evaluate((element) => getComputedStyle(element.parentElement!).backgroundColor)
  expect(gray).toBe("rgb(93, 93, 93)")
})

// A thumbnail stands at the start of its caption's first line, the side the words' own direction starts from, and a long
// author gives way to it (Codex r1 on 0.52.0)
for (const platform of ["ios", "android"] as const) {
  test(`a photo's thumbnail goes with a right to left caption, and a long author leaves it and the caption room (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const rtl = page.getByTestId("probe-photo-rtl")
    await rtl.scrollIntoViewIfNeeded()
    const place = (row: string) =>
      page.getByTestId(row).evaluate((element) => {
        const img = [...element.querySelectorAll("img")].find((image) => image.getBoundingClientRect().width < 24)!
        const box = img.getBoundingClientRect()
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        let words: Range | null = null
        while (walker.nextNode()) {
          const node = walker.currentNode as Text
          if (/תמונה|Photo/.test(node.data) && !/Book club|Dana/.test(node.data)) {
            words = document.createRange()
            words.selectNodeContents(node)
          }
        }
        const text = words!.getBoundingClientRect()
        const row = element.getBoundingClientRect()
        return { img: { left: box.left - row.left, right: box.right - row.left, width: box.width }, text: { left: text.left - row.left, right: text.right - row.left, width: text.width } }
      })
    const hebrew = await place("probe-photo-rtl")
    // The caption starts at the right: the thumbnail right of its words, 4 clear of them, and touching none of them
    expect(hebrew.img.width).toBe(18)
    expect(hebrew.img.left).toBeGreaterThan(hebrew.text.right)
    expect(hebrew.img.left - hebrew.text.right).toBeCloseTo(4, 0)
    const group = await place("probe-photo-author")
    // The caption shows, after its thumbnail, and the thumbnail stays clear of the counter
    expect(group.text.width).toBeGreaterThan(20)
    expect(group.text.left).toBeGreaterThan(group.img.right)
    // A photo with no caption: its thumbnail where a captioned one stands, on the message's first line
    const thumbTop = (row: string) => page.getByTestId(row).evaluate((element) => {
      const img = [...element.querySelectorAll("img")].find((image) => image.getBoundingClientRect().width < 24)!
      return img.getBoundingClientRect().top - element.getBoundingClientRect().top
    })
    expect(Math.abs((await thumbTop("probe-photo-only")) - (await thumbTop("probe-photo-rtl")))).toBeLessThan(0.1)
    const count = await page.getByTestId("probe-photo-author-count").boundingBox()
    const row = await page.getByTestId("probe-photo-author").boundingBox()
    expect(group.img.right + row!.x).toBeLessThan(count!.x)
  })
}

test("the strip's small size scales all but the name, and the keyboard's focus rings the picture, not the item (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  const small = page.getByTestId("probe-strip-sm-anna")
  await small.scrollIntoViewIfNeeded()
  const k = 52 / (238 / 3)
  const item = (await small.boundingBox())!
  expect(item.width).toBeCloseTo((314 / 3) * k, 1)
  const measures = await small.evaluate((element) => {
    const img = element.querySelector("img")!.getBoundingClientRect()
    const ring = element.querySelector("circle")!
    const label = [...element.querySelectorAll("div")].find((node) => node.textContent === "Anna" && node.children.length === 0)!
    return { picture: img.width, radius: Number(ring.getAttribute("r")), font: getComputedStyle(label).fontSize }
  })
  expect(measures.picture).toBeCloseTo(52, 0)
  expect(measures.radius).toBeCloseTo(26 + (10 / 3) * k * 2 - ((10 / 3) * k) / 2, 1)
  expect(measures.font).toBe("12px")

  await openGallery(page, { platform: "ios", scheme: "light", screen: "conversations" })
  const strip = (await page.getByTestId("strip").boundingBox())!
  expect(strip.height).toBeCloseTo(132, 0)
  await page.getByTestId("strip-me").focus()
  await page.keyboard.press("Tab")
  const anna = page.getByTestId("strip-anna")
  await expect(anna).toBeFocused()
  const focus = await anna.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const ring = [...element.querySelectorAll("div")].find((node) => getComputedStyle(node).borderTopWidth === "3px")
    const r = ring?.getBoundingClientRect()
    return { outline: getComputedStyle(element).outlineStyle, ring: r && { x: r.x + r.width / 2 - box.x, y: r.y + r.height / 2 - box.y, width: r.width, height: r.height } }
  })
  // No box round the whole item: a ring 3 wide round the picture's ring, centered on it
  expect(focus.outline).toBe("none")
  expect(focus.ring).toBeTruthy()
  expect(focus.ring!.width).toBeCloseTo(2 * (238 / 6 + 20 / 3) + 6, 0)
  expect(focus.ring!.height).toBeCloseTo(focus.ring!.width, 0)
  expect(focus.ring!.x).toBeCloseTo(314 / 6, 0)
  expect(focus.ring!.y).toBeCloseTo(238 / 6 + 20 / 3, 0)
})

// The browser rounds a font's ascent and descent and gives the odd pixel of leading to the bottom: a counter's digits
// stood 0.23 to 0.37 high until its line was cut to its capitals
for (const platform of ["ios", "android"] as const) {
  test(`a counter's digits stand at its center, in the list and on a strip's tile (${platform})`, async ({ page }) => {
    const centering = (testID: string) =>
      page.getByTestId(testID).evaluate((element) => {
        const digits = [...element.querySelectorAll("div")].concat(element as HTMLDivElement).find((node) => node.children.length === 0 && /^\d+$/.test(node.textContent ?? ""))!
        let capsule: HTMLElement = digits
        while (getComputedStyle(capsule).backgroundColor === "rgba(0, 0, 0, 0)") capsule = capsule.parentElement!
        const style = getComputedStyle(digits)
        const mark = document.createElement("span")
        mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline"
        digits.appendChild(mark)
        const baseline = mark.getBoundingClientRect().top
        mark.remove()
        const context = document.createElement("canvas").getContext("2d")!
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const ink = context.measureText(digits.textContent!)
        const box = capsule.getBoundingClientRect()
        return (baseline - ink.actualBoundingBoxAscent - box.top - (box.bottom - baseline - ink.actualBoundingBoxDescent)) / 2
      })
    await openGallery(page, { platform, scheme: "light", screen: "conversations" })
    await page.evaluate(() => document.fonts.ready)
    expect(Math.abs(await centering("row-unread-count"))).toBeLessThan(0.1)
    // A count too long for its room is still cut short across
    expect(await page.getByTestId("row-unread-count").evaluate((element) => getComputedStyle([...element.querySelectorAll("div")].find((node) => node.children.length === 0)!).overflowX)).toBe("clip")
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("probe-strip-sm-tile").scrollIntoViewIfNeeded()
    await page.evaluate(() => document.fonts.ready)
    expect(Math.abs(await centering("probe-strip-sm-tile"))).toBeLessThan(0.1)
  })
}

// Android: Telegram's three-line chat list (DialogCell, SharedConfig.useThreeLinesLayout)
test("Android's three-line chat list: a 76 row, a 56 picture at 11, the preview in two lines, an author's line of its own", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-three-lines").scrollIntoViewIfNeeded()
  const measure = (id: string, words: string[]) =>
    page.getByTestId(id).evaluate((element, words) => {
      const row = element.getBoundingClientRect()
      const img = [...element.querySelectorAll("img")].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0].getBoundingClientRect()
      const leaf = (text: string) => [...element.querySelectorAll("div")].find((node) => node.textContent === text && node.children.length === 0)!.getBoundingClientRect()
      return {
        height: row.height,
        picture: { left: img.left - row.left, top: img.top - row.top, width: img.width },
        words: words.map((text) => { const box = leaf(text); return { left: box.left - row.left, top: box.top - row.top, height: box.height } }),
      }
    }, words)
  const two = await measure("probe-three-two", ["Lake trip", "The cabin is booked for Saturday, bring warm clothes and the board games please"])
  expect(Math.round(two.height)).toBe(76)
  expect(two.picture).toEqual({ left: 11, top: 11, width: 56 })
  const [name, preview] = two.words
  expect(Math.round(name.left)).toBe(78)
  // The name's 22 box round Telegram's line from 10; the preview from 32 in two lines of 19
  expect(name.top).toBeCloseTo(8.37, 0)
  expect(preview.top).toBeCloseTo(31.29, 0)
  expect(Math.round(preview.height)).toBe(38)
  // The counter's middle in Telegram's 23 box from 42.33
  const count = (await page.getByTestId("probe-three-count").boundingBox())!
  const row = (await page.getByTestId("probe-three-two").boundingBox())!
  expect(Math.abs(count.y + count.height / 2 - row.y - (42.33 + 11.5))).toBeLessThanOrEqual(1)
  // An author's name a line of its own, Medium 14, over one line of the message
  const group = await measure("probe-three-author", ["Anna", "Who has the next book?"])
  expect(Math.round(group.height)).toBe(76)
  const [author, words] = group.words
  expect(author.top).toBeCloseTo(30.7, 0)
  expect(words.top).toBeCloseTo(50.29, 0)
  const authorStyle = await page.getByTestId("probe-three-author").getByText("Anna", { exact: true }).evaluate((node) => ({ size: getComputedStyle(node).fontSize, family: getComputedStyle(node).fontFamily, weight: getComputedStyle(node).fontWeight }))
  expect(authorStyle.size).toBe("14px")
  expect(/Medium|500/.test(authorStyle.family) || authorStyle.weight === "500").toBe(true)
  // A one-line preview keeps the row's 76
  expect(Math.round((await measure("probe-three-one", ["Mia Chen"])).height)).toBe(76)
})

// A brand's step under the title (--title-description-step-android) holds in the three-line layout, the row growing
test("Android's three-line chat row keeps a brand's step under the name", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const row = page.getByTestId("probe-three-step-row")
  await row.scrollIntoViewIfNeeded()
  const placed = await row.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const leaf = (text: string) => [...element.querySelectorAll("div")].find((node) => node.textContent?.startsWith(text) && node.children.length === 0)!.getBoundingClientRect()
    return { height: box.height, name: leaf("Lake trip").bottom - box.top, preview: leaf("The cabin").top - box.top }
  })
  expect(placed.preview - placed.name).toBeGreaterThan(8)
  expect(placed.height).toBeGreaterThan(76 + 7)
})

// A page's gutter: the picture where `--conversation-start-android` sets it, the words and the divider following it
test("Android's chat list starts its picture at --conversation-start-android, its words and divider with it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-start-16").scrollIntoViewIfNeeded()
  const placed = await page.getByTestId("probe-start-16-a").evaluate((element) => {
    const row = element.getBoundingClientRect()
    const img = element.querySelector("img")!.getBoundingClientRect()
    const name = [...element.querySelectorAll("div")].find((node) => node.textContent === "Mia Chen" && node.children.length === 0)!.getBoundingClientRect()
    const line = [...element.querySelectorAll("div")].map((node) => node.getBoundingClientRect()).find((box) => box.height > 0 && box.height <= 1 && box.bottom >= row.bottom - 1)!
    return { picture: img.left - row.left, words: name.left - row.left, divider: line.left - row.left }
  })
  expect(placed.picture).toBe(16)
  expect(Math.round(placed.words)).toBe(16 + 52 + 13)
  expect(Math.round(placed.divider)).toBe(72 + 5)
})

// The strip's first picture on a page's gutter, whatever room the item keeps round it
for (const platform of ["ios", "android"] as const) {
  test(`${platform}: the strip's pictureInset puts its first picture that far in`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("probe-strip-inset").scrollIntoViewIfNeeded()
    const strip = (await page.getByTestId("probe-strip-inset").boundingBox())!
    const left = await page.getByTestId("probe-strip-inset-anna").evaluate((element) => element.querySelector("img")!.getBoundingClientRect().left)
    expect(left - strip.x).toBeCloseTo(16, 0)
  })
}

// iOS keeps its own rows in a list of three lines
test("iOS keeps its own chat rows whatever the list's lines", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("probe-three-lines").scrollIntoViewIfNeeded()
  const width = await page.getByTestId("probe-three-two").evaluate((element) => element.querySelector("img")!.getBoundingClientRect().width)
  expect(width).toBe(60)
})
