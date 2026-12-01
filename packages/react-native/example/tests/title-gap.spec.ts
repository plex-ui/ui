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
