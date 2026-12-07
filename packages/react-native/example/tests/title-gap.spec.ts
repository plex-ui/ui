import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

/**
 * A title over a description: the description's first line stands at least as far under the title's words as under its
 * own first line's words stands its next, measured face to face on the boxes a text range gives (its content area), as
 * the owner measures it. A larger title over a smaller description has less room under its words than the description
 * between its lines, so a pair whose line boxes touch reads as one block.
 */
const PAIRS = {
  lists: [
    "12 new places this week.",
    "14.2 GB of 15 GB used. Free up space or get more storage.",
    "Sintra, Portugal · June 14",
    "Who can see your profile",
  ],
  content: ["Check the spelling or try a new search.", "Tap the heart on a place to keep it here."],
  messages: ["We'll be offline 2 - 4 AM UTC on July 14 while we upgrade our database.", "Replies and mentions show here."],
  controls: ["Sounds and badges", "Over Wi-Fi only"],
}

/** A pair of a screen: how far the description's first line stands under the title's words, and its own lines apart. */
async function measure(page: Page, screen: string, words: string) {
  return page.evaluate(
    ({ words, screen }) => {
      const root = document.querySelector(`[data-testid="screen-${screen}"]`)!
      const holds = (node: Element) => node.textContent === words
      const description = Array.from(root.querySelectorAll("*")).find((node) => holds(node) && !Array.from(node.children).some(holds))
      const title = description?.previousElementSibling
      if (!description || !title) return null
      // The text's line boxes, top to bottom, one per line
      const lines = (element: Element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const byLine = new Map<number, { top: number; bottom: number }>()
        for (const rect of Array.from(range.getClientRects()).filter((each) => each.width > 0)) {
          const key = Math.round(rect.top)
          const line = byLine.get(key)
          byLine.set(key, line ? { top: Math.min(line.top, rect.top), bottom: Math.max(line.bottom, rect.bottom) } : { top: rect.top, bottom: rect.bottom })
        }
        return [...byLine.values()].sort((a, b) => a.top - b.top)
      }
      const titleLines = lines(title)
      const descriptionLines = lines(description)
      const first = descriptionLines[0]
      const lineHeight = parseFloat(getComputedStyle(description).lineHeight)
      return {
        title: title.textContent,
        apart: first.top - titleLines[titleLines.length - 1].bottom,
        // Between its own lines: its second line's, or what its line leaves over its words
        lineGap: descriptionLines.length > 1 ? descriptionLines[1].top - first.bottom : lineHeight - (first.bottom - first.top),
      }
    },
    { words, screen },
  )
}

// In Chromium, which rounds a face's ascent and descent to whole pixels, and in WebKit, which sets them as they are, as
// an iPhone does (where a pair whose line boxes touch falls short)
for (const engine of ["chromium", "webkit"] as const) {
  for (const platform of ["ios", "android"] as const) {
    for (const [screen, descriptions] of Object.entries(PAIRS)) {
      test(`a title and its description stand apart at least by the description's line gap: ${screen} (${platform}, ${engine})`, async ({ page, playwright, baseURL }) => {
        const browser = engine === "webkit" ? await playwright.webkit.launch() : null
        const tab = browser ? await browser.newPage({ baseURL, viewport: page.viewportSize() }) : page
        try {
          await openGallery(tab, { platform, scheme: "light", screen })
          for (const words of descriptions) {
            const pair = await measure(tab, screen, words)
            expect(pair, words).not.toBeNull()
            expect(pair!.apart, `${pair!.title} / ${words}`).toBeGreaterThanOrEqual(pair!.lineGap - 0.01)
          }
        } finally {
          await browser?.close()
        }
      })
    }
  }
}

/** The probe's pairs: a list row, a checkbox's and a switch's label, a card's header, a tip, an alert and a message's author. */
const STEP_KINDS = ["list", "checkbox", "switch", "card", "tip", "alert", "message"] as const
const STEP_WORDS = "Replies, likes and new matches show up here right away, with a sound and a badge on the app's icon."

/** A pair in a probe's part: the title's and the description's boxes, and the face to face gaps (`measure`'s). */
async function pairIn(page: Page, testID: string) {
  return page.evaluate(
    ({ testID, words }) => {
      const root = document.querySelector(`[data-testid="${testID}"]`)!
      // The deepest element that holds the words (a message's keeps the time's room after them)
      const deepest = (words: string) => {
        const holds = (node: Element) => node.textContent?.startsWith(words) === true
        return Array.from(root.querySelectorAll("*")).find((node) => holds(node) && !Array.from(node.children).some(holds))!
      }
      const description = deepest(words)
      const title = deepest("Typography gap")
      const lines = (element: Element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        const byLine = new Map<number, { top: number; bottom: number }>()
        for (const rect of Array.from(range.getClientRects()).filter((each) => each.width > 0)) {
          const key = Math.round(rect.top)
          const line = byLine.get(key)
          byLine.set(key, line ? { top: Math.min(line.top, rect.top), bottom: Math.max(line.bottom, rect.bottom) } : { top: rect.top, bottom: rect.bottom })
        }
        return [...byLine.values()].sort((a, b) => a.top - b.top)
      }
      const titleLines = lines(title)
      const descriptionLines = lines(description)
      const box = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
      }
      return {
        title: box(title),
        description: box(description),
        lines: descriptionLines.length,
        // The title's last line box and the description's, top to bottom, where their ink is looked for
        boxes: [titleLines[titleLines.length - 1], ...descriptionLines],
        apart: descriptionLines[0].top - titleLines[titleLines.length - 1].bottom,
        lineGap: descriptionLines[1].top - descriptionLines[0].bottom,
      }
    },
    { testID, words: STEP_WORDS },
  )
}

/**
 * The painted gaps of a pair, in device pixels: in each line box (the title's last, the description's), the rows of a
 * screenshot where any pixel stands off the background; the title's ink to the description's first line's, and the
 * widest gap between the description's own lines' ink.
 */
async function paintedGaps(page: Page, pair: Awaited<ReturnType<typeof pairIn>>) {
  const left = Math.floor(Math.min(pair.title.left, pair.description.left))
  const top = Math.floor(pair.boxes[0].top)
  const clip = { x: left, y: top, width: Math.ceil(Math.max(pair.title.right, pair.description.right)) - left, height: Math.ceil(pair.description.bottom) - top }
  const shot = (await page.screenshot({ clip })).toString("base64")
  const scale = 2
  const lines = pair.boxes.map((line) => ({ from: Math.round((line.top - top) * scale), to: Math.round((line.bottom - top) * scale) }))
  return page.evaluate(
    async ({ shot, lines }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${shot}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext("2d")!
      context.drawImage(image, 0, 0)
      const { data, width, height } = context.getImageData(0, 0, image.width, image.height)
      // The background: the clip's top left pixel, over the title's words in its line box
      const background = [data[0], data[1], data[2]]
      const inked = (row: number) => {
        for (let x = 0; x < width; x += 1) {
          const at = (row * width + x) * 4
          if (Math.max(...background.map((value, channel) => Math.abs(data[at + channel] - value))) > 40) return true
        }
        return false
      }
      const ink = lines.map(({ from, to }) => {
        const rows = []
        for (let row = Math.max(0, from); row < Math.min(height, to); row += 1) if (inked(row)) rows.push(row)
        return { top: rows[0], bottom: rows[rows.length - 1] + 1 }
      })
      const gaps = ink.slice(1).map((line, index) => line.top - ink[index].bottom)
      return { lines: ink.length, apart: gaps[0], inside: Math.max(...gaps.slice(1)) }
    },
    { shot, lines },
  )
}

for (const platform of ["ios", "android"] as const) {
  for (const engine of ["chromium", "webkit"] as const) {
    test(`a brand's step keeps every pair's description further under its title's words than its own lines, painted too (${platform}, ${engine})`, async ({ page, playwright, baseURL }) => {
      // Twenty-one pairs, each looked at and screenshot, in a browser of its own for WebKit
      test.slow()
      const browser = engine === "webkit" ? await playwright.webkit.launch() : null
      const tab = browser ? await browser.newPage({ baseURL, viewport: page.viewportSize(), deviceScaleFactor: 2 }) : page
      try {
        await openGallery(tab, { platform, scheme: "light", screen: "probes" })
        await tab.getByTestId("open-title-step").click()
        for (const kind of STEP_KINDS) {
          const look = async (testID: string) => {
            await tab.getByTestId(testID).scrollIntoViewIfNeeded()
            const pair = await pairIn(tab, testID)
            return { ...pair, painted: await paintedGaps(tab, pair) }
          }
          const off = await look(`step-off-${kind}`)
          const on = await look(`step-on-${kind}`)
          const face = await look(`step-face-${kind}`)
          expect(on.lines, kind).toBeGreaterThan(1)
          // Never closer than the kit's own gap
          expect(on.apart, kind).toBeGreaterThanOrEqual(off.apart - 0.01)
          // Face to face 2 further than the description's lines, as an iPhone sets a face's ascent and descent
          // (Chromium rounds them to whole pixels)
          if (engine === "webkit") expect(on.apart, kind).toBeGreaterThanOrEqual(on.lineGap + 2 - 0.01)
          // Painted, in Inter and in Arial: the title's words to the description's first line further than any of its
          // lines to the next
          for (const [name, pair] of [["inter", on], ["arial", face]] as const) {
            expect(pair.painted.lines, `${kind} ${name}`).toBe(pair.lines + 1)
            expect(pair.painted.apart, `${kind} ${name}: ${pair.painted.apart} over ${pair.painted.inside}`).toBeGreaterThan(pair.painted.inside)
          }
        }
      } finally {
        await browser?.close()
      }
    })
  }

  test(`a brand's row gap stands a list row's description under its label, the row taller by it (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-title-step").click()
    await page.getByTestId("row-gap-on-row").scrollIntoViewIfNeeded()
    const measureRow = (testID: string) =>
      page.getByTestId(testID).evaluate((row) => {
        const texts = Array.from(row.querySelectorAll("*")).filter((node) => node.children.length === 0 && (node.textContent === "Row gap" || node.textContent === "One line"))
        const label = texts.find((node) => node.textContent === "Row gap")!.getBoundingClientRect()
        const description = texts.find((node) => node.textContent === "One line")!.getBoundingClientRect()
        const box = row.getBoundingClientRect()
        return { height: box.height, above: label.top - box.top, below: box.bottom - description.bottom, gap: description.top - label.bottom }
      })
    // The kit's own: 1/3 on iOS (17/22 over 15/20, face to face), 4 on Android
    const settled = platform === "ios" ? 1 / 3 : 4
    for (const row of ["row", "row-switch"]) {
      const off = await measureRow(`row-gap-off-${row}`)
      const on = await measureRow(`row-gap-on-${row}`)
      expect(off.gap, row).toBeCloseTo(settled, 1)
      expect(on.gap, row).toBeCloseTo(6, 1)
      // The text keeps its padding: the row grows by what the gap adds
      expect(on.above, row).toBeCloseTo(off.above, 1)
      expect(on.below, row).toBeCloseTo(off.below, 1)
      expect(on.height - off.height, row).toBeCloseTo(6 - settled, 1)
    }
  })
}

for (const platform of ["ios", "android"] as const) {
  test(`a brand's step reaches a section's header and a chat's name too (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-title-step").click()
    const gap = (testID: string, words: string) =>
      page.getByTestId(testID).evaluate((root, words) => {
        const deepest = (text: string) => Array.from(root.querySelectorAll("*")).find((node) => node.textContent === text && !Array.from(node.children).some((child) => child.textContent === text))!
        const range = (element: Element) => {
          const each = document.createRange()
          each.selectNodeContents(element)
          return each.getBoundingClientRect()
        }
        return range(deepest(words)).top - range(deepest("Typography gap")).bottom
      }, words)
    for (const [part, words] of [["section", "Who can see your profile"], ["conversation", "On my way"]] as const) {
      await page.getByTestId(`reach-on-${part}`).scrollIntoViewIfNeeded()
      const off = await gap(`reach-off-${part}`, words)
      const on = await gap(`reach-on-${part}`, words)
      // 10 past face to face: the words' content areas further apart than the kit's own gap leaves them
      expect(on - off, `${part}: ${off} → ${on}`).toBeGreaterThan(2)
    }
    // A gap already wider than the step keeps it (a plain list's band header over its description); a chat with no
    // message has no pair, so its title stays where it was
    const plain = async (prefix: string) => {
      await page.getByTestId(`${prefix}-plain`).scrollIntoViewIfNeeded()
      return page.getByTestId(`${prefix}-plain`).evaluate((root) => {
        const deepest = (text: string) => Array.from(root.querySelectorAll("*")).find((node) => node.textContent === text && !Array.from(node.children).some((child) => child.textContent === text))!
        return deepest("Who can see your profile").getBoundingClientRect().top - deepest("Plain band").getBoundingClientRect().bottom
      })
    }
    // (on iOS a plain list's header touches its description, and the step stands it further, as a grouped one's)
    if (platform === "android") expect(await plain("reach-on")).toBeCloseTo(await plain("reach-off"), 1)
    const alone = async (prefix: string) => {
      const row = page.getByTestId(`${prefix}-title-alone`)
      await row.scrollIntoViewIfNeeded()
      return row.evaluate((root) => {
        const title = Array.from(root.querySelectorAll("*")).find((node) => node.textContent === "Title alone" && node.children.length === 0)!
        return title.getBoundingClientRect().top - root.getBoundingClientRect().top
      })
    }
    expect(await alone("reach-on")).toBeCloseTo(await alone("reach-off"), 1)
  })
}
