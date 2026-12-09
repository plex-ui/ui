import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

// Telegram Android's look, parts 4 to 6: the numbers Plex's Android bar, dialog and buttons took from it

test("Android's buttons are Telegram's main button: 8 corners and 14 words by default, a pill as `pill`", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "buttons" })
  const look = (name: string) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .evaluate((node) => {
        const text = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0) as HTMLElement | undefined
        return { radius: getComputedStyle(node).borderTopLeftRadius, size: text ? getComputedStyle(text).fontSize : null }
      })
  expect(await look("Continue")).toEqual({ radius: "8px", size: "14px" })
  // `pill` is Android's round shape (the empty state's button here)
  await openGallery(page, { platform: "android", scheme: "light", screen: "content" })
  const pill = page.getByRole("button", { name: "Explore" }).first()
  await pill.scrollIntoViewIfNeeded()
  const box = (await pill.boundingBox())!
  expect(await pill.evaluate((node) => parseFloat(getComputedStyle(node).borderTopLeftRadius))).toBeGreaterThanOrEqual(box.height / 2 - 0.5)
})

test("Android's bar: a row under it 7 under the circles' glass", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "bars" })
  const bar = page.getByRole("toolbar").filter({ has: page.getByRole("heading", { name: "Chats" }) }).first()
  await bar.scrollIntoViewIfNeeded()
  const gap = await bar.evaluate((node) => {
    const circle = [...node.querySelectorAll('[role="button"]')].map((one) => one.getBoundingClientRect()).find((rect) => Math.round(rect.height) === 46)!
    const tabs = node.querySelector('[role="tablist"]')!.getBoundingClientRect()
    return tabs.top - circle.bottom
  })
  expect(gap).toBeCloseTo(7, 0)
})

test("Android's dialog has Telegram's 20 corners", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  await page.getByTestId("open-dialog").click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  const radius = await dialog.evaluate((node) => {
    let at: HTMLElement | null = node as HTMLElement
    for (let depth = 0; at && depth < 6; depth++) {
      const value = parseFloat(getComputedStyle(at).borderTopLeftRadius)
      if (value > 0) return value
      at = at.firstElementChild as HTMLElement | null
    }
    return 0
  })
  expect(radius).toBe(20)
})

// Android's selected tab: its label in the accent's words both ways, the darker accent by day (AA on the pill; the
// fill read 3.2:1, Codex on 0.187.0) and the lighter one at night; its pill in the fill
for (const scheme of ["light", "dark"] as const) {
  test(`Android's selected tab's label is in the accent's words (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "tab-bar" })
    const bar = page.getByTestId("tab-bar-interactive")
    await bar.scrollIntoViewIfNeeded()
    const words = await bar.getByRole("tab", { name: "Home" }).evaluate((tab) => getComputedStyle([...tab.querySelectorAll<HTMLElement>("*")].find((node) => node.childElementCount === 0 && node.textContent === "Home")!).color)
    expect(words).toBe(scheme === "light" ? "rgb(2, 106, 204)" : "rgb(103, 182, 255)")
  })
}

test("Android's tab counter is centered 11 past the tab's middle and 10 under its top, as Telegram's", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "tab-bar" })
  const bar = page.getByTestId("tab-bar-interactive")
  await bar.scrollIntoViewIfNeeded()
  const tab = bar.getByRole("tab", { name: "New, 3" })
  const place = await tab.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const count = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === "3")!
    // The capsule: the count's nearest box with a fill
    let capsule = count as HTMLElement
    while (capsule && getComputedStyle(capsule).backgroundColor === "rgba(0, 0, 0, 0)") capsule = capsule.parentElement as HTMLElement
    const rect = capsule.getBoundingClientRect()
    return { x: rect.left + rect.width / 2 - (box.left + box.width / 2), y: rect.top + rect.height / 2 - box.top, height: rect.height }
  })
  expect(place.x).toBeCloseTo(11, 0)
  expect(place.y).toBeCloseTo(10, 0)
  expect(place.height).toBeCloseTo(16 + 2 * 1.33, 0)
})

test("Android's segmented control is Telegram's filled tabs: a 36 capsule, the chosen pill 4 inside it, labels 14 Medium 12 in", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "segmented" })
  const day = page.getByTestId("segmented-day")
  await day.scrollIntoViewIfNeeded()
  const look = await day.evaluate((node) => {
    const capsule = node.parentElement!.getBoundingClientRect()
    const own = node.getBoundingClientRect()
    const leafOf = (segment: Element) => [...segment.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0) as HTMLElement
    // Equal segments take the widest one's width: its label stands 12 in
    const segments = [...node.parentElement!.querySelectorAll('[role="tab"]')]
    const start = Math.min(...segments.map((segment) => leafOf(segment).getBoundingClientRect().left - segment.getBoundingClientRect().left))
    return { capsule: capsule.height, segment: own.height, top: own.top - capsule.top, start, size: getComputedStyle(leafOf(node)).fontSize }
  })
  expect(look.capsule).toBeCloseTo(36, 0)
  expect(look.segment).toBeCloseTo(28, 0)
  expect(look.top).toBeCloseTo(4, 0)
  expect(look.start).toBeCloseTo(12, 0)
  expect(look.size).toBe("14px")
})

test("Android's two-digit tab counter grows both ways about the same middle, its count whole", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const tab = page.getByTestId("tab-own-drawn")
  await tab.scrollIntoViewIfNeeded()
  const place = await tab.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const count = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === "12") as HTMLElement
    let capsule = count as HTMLElement
    while (capsule && getComputedStyle(capsule).backgroundColor === "rgba(0, 0, 0, 0)") capsule = capsule.parentElement as HTMLElement
    const rect = capsule.getBoundingClientRect()
    return { x: rect.left + rect.width / 2 - (box.left + box.width / 2), width: rect.width, text: count.getBoundingClientRect().width }
  })
  expect(place.x).toBeCloseTo(11, 0)
  expect(place.width).toBeGreaterThan(16 + 2 * 1.33)
  expect(place.width).toBeGreaterThanOrEqual(place.text + 8)
})

test("Android's action sheet is Telegram's sheet of choices: its items in cards 12 in, the title on the words' line", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  await page.getByTestId("open-actions").click()
  await page.waitForTimeout(400)
  const sheet = (await page.getByRole("dialog", { name: "Photo" }).boundingBox())!
  // A row's card (its first ancestor with corners), its round icon and its words
  const row = (id: string, label: string) =>
    page.getByTestId(id).evaluate((node, label) => {
      let card = node as HTMLElement
      while (card && getComputedStyle(card).borderTopLeftRadius !== "16px") card = card.parentElement as HTMLElement
      const own = node.getBoundingClientRect()
      const box = card.getBoundingClientRect()
      const circle = [...node.querySelectorAll("*")].map((one) => one.getBoundingClientRect()).find((rect) => Math.round(rect.width) === 42 && Math.round(rect.height) === 42)!
      const words = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === label)!.getBoundingClientRect()
      return { card: { left: box.left, top: box.top, bottom: box.bottom, width: box.width }, height: own.height, circle: circle.left - box.left, words: words.left - box.left }
    }, label)
  const share = await row("action-share", "Share")
  expect(share.card.left - sheet.x).toBeCloseTo(12, 0)
  expect(share.card.width).toBeCloseTo(sheet.width - 24, 0)
  // Telegram's choice with a round icon: a 64 row, the 42 circle on the text line, 20 in (the owner's one vertical),
  // the words 14 past it
  expect(share.height).toBeCloseTo(64, 0)
  expect(share.circle).toBeCloseTo(20, 0)
  expect(share.words).toBeCloseTo(76, 0)
  // The destructive item a card of its own, 12 under the other
  const del = await page.getByRole("dialog", { name: "Photo" }).getByText("Delete", { exact: true }).evaluate((node) => {
    let card = node as HTMLElement
    while (card && getComputedStyle(card).borderTopLeftRadius !== "16px") card = card.parentElement as HTMLElement
    return card.getBoundingClientRect().top
  })
  expect(del - share.card.bottom).toBeCloseTo(12, 0)
  // The big title on the rows' line of words with none: 12 + 20 from the sheet's side
  const title = (await page.getByRole("heading", { name: "Photo" }).boundingBox())!
  expect(title.x - sheet.x).toBeCloseTo(32, 0)
})

test("Android's action sheet with no icons: the words 20 into the card, on the title's line", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("restore-actions-open").scrollIntoViewIfNeeded()
  await page.getByTestId("restore-actions-open").click()
  await page.waitForTimeout(400)
  const words = (await page.getByTestId("restore-actions-redraw").getByText("Español").boundingBox())!
  const title = (await page.getByRole("heading", { name: "Language" }).boundingBox())!
  expect(words.x).toBeCloseTo(title.x, 0)
})

test("Android's buttons take the app's shape: ThemeProvider's buttonShape, a Button's own shape over it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("button-shape-round").scrollIntoViewIfNeeded()
  const look = (id: string) => page.getByTestId(id).evaluate((node) => ({ radius: parseFloat(getComputedStyle(node).borderTopLeftRadius), height: node.getBoundingClientRect().height }))
  const round = await look("button-shape-round")
  expect(round.radius).toBeGreaterThanOrEqual(round.height / 2 - 0.5)
  expect((await look("button-shape-own")).radius).toBeCloseTo(8, 0)
})

test("Android's action sheet: a disabled action with an icon fades whole, its circle with its words", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-actions-disabled").scrollIntoViewIfNeeded()
  await page.getByTestId("open-actions-disabled").click()
  await page.waitForTimeout(400)
  const circle = (id: string) =>
    page.getByTestId(id).evaluate((node) => {
      const one = [...node.querySelectorAll("*")].find((el) => Math.round(el.getBoundingClientRect().width) === 42 && getComputedStyle(el).borderTopLeftRadius === "21px")!
      return getComputedStyle(one).opacity
    })
  expect(await circle("action-disabled")).toBe("0.5")
  expect(await circle("action-enabled")).toBe("1")
})

test("Android's words that start a block stand on one line: a menu's label, a list's footer", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("footer-line").scrollIntoViewIfNeeded()
  // Where the words themselves start (a text's box may hold its padding)
  const left = (locator: ReturnType<typeof page.getByText>) =>
    locator.evaluate((node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      const text = walker.nextNode()!
      const range = document.createRange()
      range.selectNodeContents(text)
      return range.getBoundingClientRect().left
    })
  // A list's footer on its rows' words' line, 20 into the card
  const list = page.getByTestId("footer-line")
  const [row, footer] = await Promise.all([left(list.getByText("Row words", { exact: true })), left(list.getByText("Footer words", { exact: true }))])
  expect(footer).toBeCloseTo(row, 0)
  // A menu's label on its items' words' line, with no icons (18) and with them (61, the overlays' menu)
  await page.getByTestId("open-label-menu").click()
  const menu = page.getByTestId("label-menu")
  await expect(menu).toBeVisible()
  const [label, item] = await Promise.all([left(menu.getByText("Open with", { exact: true })), left(menu.getByText("Gmail", { exact: true }))])
  expect(label).toBeCloseTo(item, 0)
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  // Each label on its own group's words: after a group of icons a group with none (its first icon hidden) keeps 18
  await page.getByTestId("open-mixed-menu").click()
  const mixed = page.getByTestId("mixed-menu")
  await expect(mixed).toBeVisible()
  const [edit, rename, send, gmail] = await Promise.all(["Edit", "Rename", "Send with", "Gmail"].map((words) => left(mixed.getByText(words, { exact: true }))))
  expect(edit).toBeCloseTo(rename, 0)
  expect(send).toBeCloseTo(gmail, 0)
  expect(rename - gmail).toBeCloseTo(43, 0)
  // A group of a submenu's row with an icon: its label on the row's words, after the icon
  const [organize, move] = await Promise.all(["Organize", "Move to"].map((words) => left(mixed.getByText(words, { exact: true }))))
  expect(organize).toBeCloseTo(move, 0)
  expect(move).toBeCloseTo(rename, 0)
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  await page.getByTestId("open-menu").click()
  const icons = page.getByTestId("menu")
  await expect(icons).toBeVisible()
  const [heading, first] = await Promise.all([left(icons.getByText("Document", { exact: true })), left(icons.getByText("Rename", { exact: true }))])
  expect(heading).toBeCloseTo(first, 0)
})

test("Android's card header: Telegram's HeaderCell, its words centered under 7 in a 40 row, their middle 23.5 under the card's top", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const list = page.getByTestId("stack-b")
  await list.scrollIntoViewIfNeeded()
  const place = await list.evaluate((node) => {
    let card = node.querySelector("*") as HTMLElement
    while (card && getComputedStyle(card).borderTopLeftRadius !== "16px") card = card.querySelector("*") as HTMLElement
    const header = [...node.querySelectorAll('[role="heading"]')].find((one) => (one.textContent ?? "").trim() === "Display")!
    // The words' line box: under the header's top padding, its line's middle
    const style = getComputedStyle(header)
    const line = header.getBoundingClientRect().top + parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2
    return { middle: line - card.getBoundingClientRect().top, row: header.getBoundingClientRect().height }
  })
  expect(place.middle).toBeCloseTo(23.5, 0)
  expect(place.row).toBeCloseTo(40, 0)
})

test("Android's glass chip is a capsule of its bar's glass: 46 tall, Medium 15 16 in, a chosen one in the selection color", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("rows-filters").scrollIntoViewIfNeeded()
  const look = (id: string) =>
    page.getByTestId(id).evaluate((node) => {
      const all = [node as HTMLElement, ...node.querySelectorAll<HTMLElement>("*")]
      // The capsule: the layer with the bar's glass shadow
      const glass = all.find((one) => getComputedStyle(one).boxShadow.includes("2.33px 8px"))
      const leaf = all.find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0)!
      const fills = all.map((one) => getComputedStyle(one).backgroundColor)
      const words = leaf.getBoundingClientRect()
      const box = glass?.getBoundingClientRect()
      return {
        height: box?.height ?? 0,
        start: box ? words.left - box.left : 0,
        size: getComputedStyle(leaf).fontSize,
        // Medium: the weight, or a face of its own (a per-weight family, Roboto_500Medium)
        weight: `${getComputedStyle(leaf).fontWeight} ${getComputedStyle(leaf).fontFamily}`,
        fill: glass ? getComputedStyle(glass).backgroundColor : null,
        fills,
      }
    })
  const off = await look("rows-chip-1")
  expect(off.height).toBeCloseTo(46, 0)
  expect(off.start).toBeCloseTo(16, 0)
  expect(off.size).toBe("15px")
  expect(off.weight).toMatch(/^(500|600)|Medium|_500/)
  // The bar circles' white at 80%
  expect(off.fill).toMatch(/, 0\.8\)$/)
  // A chosen one: the selection color (Android's accent, a blue) over the glass, its label white on it
  const on = await look("rows-chip-0")
  const blue = on.fills.some((fill) => {
    const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(fill)
    return match != null && Number(match[3]) > Number(match[1]) + 60
  })
  expect(blue).toBe(true)
  expect(on.height).toBeCloseTo(46, 0)
})

/** The prompt's card (its 28 corners), its icon, its question and its answers' targets and pills. */
async function promptParts(page: Page, answers: string[]) {
  return page.getByRole("alertdialog").evaluate((node, ids) => {
    const card = [...node.querySelectorAll<HTMLElement>("*")].find((one) => getComputedStyle(one).borderTopLeftRadius === "28px")!
    const rect = card.getBoundingClientRect()
    const svg = card.querySelector("svg")!.getBoundingClientRect()
    const title = card.querySelector<HTMLElement>('[role="heading"]')!
    const titleBox = title.getBoundingClientRect()
    const style = getComputedStyle(title)
    return {
      card: { left: rect.left, width: rect.width, top: rect.top, bottom: rect.bottom, fill: getComputedStyle(card).backgroundColor },
      icon: { size: svg.width, middle: svg.left + svg.width / 2 - (rect.left + rect.width / 2), top: svg.top - rect.top, bottom: svg.bottom },
      title: { top: titleBox.top, bottom: titleBox.bottom, align: style.textAlign, size: style.fontSize, line: style.lineHeight, weight: style.fontWeight },
      answers: ids.map((id) => {
        const target = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
        const pill = [...target.querySelectorAll<HTMLElement>("*")].find((one) => getComputedStyle(one).backgroundColor !== "rgba(0, 0, 0, 0)")!
        const box = pill.getBoundingClientRect()
        const words = [...pill.querySelectorAll<HTMLElement>("*")].find((one) => one.textContent && !one.children.length)!
        return { target: target.getBoundingClientRect().height, left: box.left, width: box.width, top: box.top, bottom: box.bottom, height: box.height, radius: getComputedStyle(pill).borderTopLeftRadius, fill: getComputedStyle(pill).backgroundColor, ink: getComputedStyle(words).color, size: getComputedStyle(words).fontSize }
      }),
    }
  }, answers)
}

test("a system prompt on Android is Android 16 and 17's permission prompt: the card 26.7 in, the question in headline small, the answers pills of the primary", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-system-prompt").scrollIntoViewIfNeeded()
  await page.getByTestId("open-system-prompt").click()
  // Once it has grown in (Android's dialog scales up as it opens): 26.7 from the screen's sides
  const width = () => page.getByRole("alertdialog").evaluate((node) => [...node.querySelectorAll<HTMLElement>("*")].find((one) => getComputedStyle(one).borderTopLeftRadius === "28px")?.getBoundingClientRect().width ?? 0)
  await expect.poll(width).toBeCloseTo(393 - 2 * 26.7, 0)
  const { card, icon, title, answers } = await promptParts(page, ["system-allow", "system-once", "system-deny"])
  // The icon 32 in the middle 24 under the top; the question 12 under it, 24 on 32, regular, centered
  expect(icon.size).toBeCloseTo(32, 0)
  expect(icon.middle).toBeCloseTo(0, 0)
  expect(icon.top).toBeCloseTo(24, 0)
  expect(title.top - icon.bottom).toBeCloseTo(12, 0)
  expect(title.align).toBe("center")
  expect([title.size, title.line, title.weight]).toEqual(["24px", "32px", "400"])
  // Top to bottom in the order given, 24 under the question: pills 40 tall in 48 targets, 16 apart, across the card 24
  // in, the primary under white words of 16; 24 over the card's foot
  expect(answers[0].top - title.bottom).toBeCloseTo(24, 0)
  for (const [index, answer] of answers.entries()) {
    expect(answer.target).toBeCloseTo(48, 0)
    expect(answer.height).toBeCloseTo(40, 0)
    expect(answer.radius).toBe("20px")
    expect(answer.width).toBeCloseTo(card.width - 48, 0)
    expect(answer.left).toBeCloseTo(card.left + 24, 0)
    expect(answer.ink).toBe("rgb(255, 255, 255)")
    expect(answer.size).toBe("16px")
    expect(answer.fill).toBe(answers[0].fill)
    if (index > 0) expect(answer.top - answers[index - 1].bottom).toBeCloseTo(16, 0)
  }
  expect(card.bottom - answers[2].bottom).toBeCloseTo(24, 0)
  expect(card.fill).not.toBe("rgb(255, 255, 255)")
  // The dim: black at 60%
  const dim = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("div")].map((one) => getComputedStyle(one).backgroundColor).find((fill) => /^rgba\(0, 0, 0, 0\.6\)$/.test(fill)) ?? null)
  expect(dim).toBe("rgba(0, 0, 0, 0.6)")
  await page.getByTestId("system-deny").click()
  await expect(page.getByTestId("system-deny")).toHaveCount(0)
})

test("Android's location prompt chooses its accuracy on two cards over small maps, Precise first, the answers 24 under them", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-location-prompt").scrollIntoViewIfNeeded()
  await page.getByTestId("open-location-prompt").click()
  const width = () => page.getByRole("alertdialog").evaluate((node) => [...node.querySelectorAll<HTMLElement>("*")].find((one) => getComputedStyle(one).borderTopLeftRadius === "28px")?.getBoundingClientRect().width ?? 0)
  await expect.poll(width).toBeCloseTo(393 - 2 * 26.7, 0)
  const cards = () =>
    Promise.all(["precise", "approximate"].map((kind) =>
      page.getByTestId(`dialog-accuracy-${kind}`).evaluate((node) => {
        const style = getComputedStyle(node)
        const box = node.getBoundingClientRect()
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height, radius: style.borderTopLeftRadius, line: parseFloat(style.borderTopWidth), border: style.borderTopColor, fill: style.backgroundColor, checked: node.getAttribute("aria-checked"), map: node.querySelectorAll("svg").length }
      }),
    ))
  const { card, title, answers } = await promptParts(page, ["location-while", "location-once", "location-deny"])
  const [precise, approximate] = await cards()
  // Side by side across the content, 10 apart, 149 tall, corners 18, 24 under the question; a radio and a map each
  expect(precise.top - title.bottom).toBeCloseTo(24, 0)
  expect(precise.left).toBeCloseTo(card.left + 24, 0)
  expect(approximate.right).toBeCloseTo(card.left + card.width - 24, 0)
  expect(approximate.left - precise.right).toBeCloseTo(10, 0)
  expect(precise.width).toBeCloseTo(approximate.width, 0)
  expect(precise.height).toBeCloseTo(149, 0)
  expect(precise.radius).toBe("18px")
  expect(precise.map).toBe(2)
  // Precise chosen first: in the primary container inside a 3 ring of the primary (the answers' fill); the other on
  // the surface inside a 2 line of the outline
  expect(precise.checked).toBe("true")
  expect(approximate.checked).toBe("false")
  expect(precise.line).toBeCloseTo(3, 1)
  expect(approximate.line).toBeCloseTo(2, 1)
  expect(precise.border).toBe(answers[0].fill)
  expect(approximate.border).not.toBe(precise.border)
  expect(precise.fill).not.toBe(approximate.fill)
  // The answers 24 under the cards
  expect(answers[0].top - precise.bottom).toBeCloseTo(24, 0)
  // A press on the other card chooses it
  await page.getByTestId("dialog-accuracy-approximate").click()
  const [after, chosen] = await cards()
  expect(after.checked).toBe("false")
  expect(chosen.checked).toBe("true")
  expect(chosen.border).toBe(answers[0].fill)
  await expect(page.getByTestId("location-accuracy")).toHaveText("approximate")
})

// The prompt is the system's, not the app's: Material's baseline scheme (the owner's, as a phone draws it), the app's
// name bold in the question, the pin outlined round its dot
for (const scheme of ["light", "dark"] as const) {
  test(`Android's permission prompt is in the system's baseline colors, the app's name bold, the pin outlined (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "probes" })
    await page.getByTestId("open-location-prompt").evaluate((node: HTMLElement) => node.click())
    const width = () => page.getByRole("alertdialog").evaluate((node) => [...node.querySelectorAll<HTMLElement>("*")].find((one) => getComputedStyle(one).borderTopLeftRadius === "28px")?.getBoundingClientRect().width ?? 0)
    await expect.poll(width).toBeCloseTo(393 - 2 * 26.7, 0)
    const { card, answers } = await promptParts(page, ["location-while", "location-once", "location-deny"])
    const want = scheme === "light" ? { card: "rgb(236, 230, 240)", primary: "rgb(103, 80, 164)", ink: "rgb(255, 255, 255)", container: "rgb(234, 221, 255)" } : { card: "rgb(43, 41, 48)", primary: "rgb(208, 188, 255)", ink: "rgb(56, 30, 114)", container: "rgb(79, 55, 139)" }
    expect(card.fill).toBe(want.card)
    for (const answer of answers) {
      expect(answer.fill).toBe(want.primary)
      expect(answer.ink).toBe(want.ink)
    }
    const chosen = await page.getByTestId("dialog-accuracy-precise").evaluate((node) => ({ fill: getComputedStyle(node).backgroundColor, ring: getComputedStyle(node).borderTopColor }))
    expect(chosen).toEqual({ fill: want.container, ring: want.primary })
    // The app's name bold in the regular question
    const name = await page.getByRole("alertdialog").getByRole("heading").evaluate((heading) => {
      const spans = [...heading.querySelectorAll<HTMLElement>("*")].filter((node) => node.textContent === "Plex")
      // A face of each weight (Inter_700Bold) or the weight itself
      const weight = (node: HTMLElement) => (/700|Bold/.test(getComputedStyle(node).fontFamily) ? "700" : getComputedStyle(node).fontWeight)
      return { name: spans.map(weight), question: weight(heading), text: heading.textContent }
    })
    expect(name.text).toBe("Allow Plex to access this device's location?")
    expect(name.question).toBe("400")
    expect(name.name).toEqual(["700"])
    // The pin outlined: a dot inside a ring (even-odd), in the primary
    const pin = page.getByRole("alertdialog").locator('path[d^="M480-480q33"]')
    await expect(pin).toHaveCount(1)
    expect(await pin.evaluate((node) => [getComputedStyle(node).fillRule, getComputedStyle(node).fill])).toEqual(["evenodd", want.primary])
  })
}

// Android's dialog answers as Android 16's (the owner's, over Telegram's text buttons): pills 40 tall, 8 apart, the
// preferred filled in `actionColor`, the others outlined, a destructive one red; in a row at the end while they fit,
// 24 from the panel's sides and foot as its text, else stacked across with the preferred first and the cancel last
test("Android's dialog answers are Android 16's pills: in a row at the end while they fit, else stacked with the preferred first", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  const pills = (ids: string[]) =>
    page.getByRole("alertdialog").evaluate((dialog, names) => {
      let panel = dialog as HTMLElement
      while (panel && getComputedStyle(panel).borderTopLeftRadius !== "20px") panel = panel.firstElementChild as HTMLElement
      const box = panel.getBoundingClientRect()
      const words = [...panel.querySelectorAll<HTMLElement>("*")].filter((node) => !node.children.length && (node.textContent ?? "").length > 12)
      const text = words[words.length - 1].getBoundingClientRect()
      return {
        panel: { left: box.left, right: box.right, bottom: box.bottom, width: box.width },
        textBottom: text.bottom,
        pills: names.map((name) => {
          const pill = [...panel.querySelectorAll<HTMLElement>('[role="button"]')].find((node) => node.textContent === name)!
          const at = pill.getBoundingClientRect()
          const style = getComputedStyle(pill)
          const label = [...pill.querySelectorAll<HTMLElement>("*")].find((node) => node.textContent === name && !node.children.length)!
          return { left: at.left, right: at.right, top: at.top, bottom: at.bottom, width: at.width, height: at.height, radius: style.borderTopLeftRadius, fill: style.backgroundColor, line: style.borderTopColor, words: getComputedStyle(label).color, size: getComputedStyle(label).fontSize }
        }),
      }
    }, ids)
  // A row: Don't Save at the start, a space, Cancel and Save at the end
  await page.getByTestId("open-dialog-three").click()
  await expect(page.getByRole("alertdialog")).toBeVisible()
  await expect.poll(async () => (await pills(["Save"])).pills[0].height).toBeCloseTo(40, 0)
  const row = await pills(["Don't Save", "Cancel", "Save"])
  const [dont, cancel, save] = row.pills
  for (const pill of row.pills) {
    expect(pill.height).toBeCloseTo(40, 0)
    expect(pill.radius).toBe("20px")
    expect(pill.size).toBe("14px")
    expect(pill.top).toBeCloseTo(save.top, 0)
    expect(row.panel.bottom - pill.bottom).toBeCloseTo(24, 0)
  }
  expect(dont.left - row.panel.left).toBeCloseTo(24, 0)
  expect(row.panel.right - save.right).toBeCloseTo(24, 0)
  expect(save.left - cancel.right).toBeCloseTo(8, 0)
  expect(cancel.left - dont.right).toBeGreaterThan(8)
  expect(save.top - row.textBottom).toBeCloseTo(24, 0)
  // Save filled in the accent under white words; Cancel outlined in it; Don't Save outlined in red
  expect(save.words).toBe("rgb(255, 255, 255)")
  expect(save.fill).not.toBe("rgba(0, 0, 0, 0)")
  expect(cancel.fill).toBe("rgba(0, 0, 0, 0)")
  expect(cancel.words).toBe(save.fill)
  expect(dont.fill).toBe("rgba(0, 0, 0, 0)")
  expect(dont.words).not.toBe(cancel.words)
  await page.getByRole("button", { name: "Cancel" }).click()
  await expect(page.getByTestId("dialog-three")).toHaveCount(0)

  // A stack: three that do not fit, across the panel 24 in, 8 apart; the preferred first in the ink (`actionColor`
  // "primary"), the destructive next in red, the cancel last
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-dialog-stack").evaluate((node: HTMLElement) => node.click())
  await expect(page.getByRole("alertdialog")).toBeVisible()
  // Once grown in (Android's dialog scales up from 0.9 as it opens)
  await expect.poll(async () => (await pills(["Save changes"])).pills[0].height).toBeCloseTo(40, 0)
  const stack = await pills(["Save changes", "Discard changes", "Keep editing"])
  const [first, second, third] = stack.pills
  for (const [index, pill] of stack.pills.entries()) {
    expect(pill.height).toBeCloseTo(40, 0)
    expect(pill.left - stack.panel.left).toBeCloseTo(24, 0)
    expect(pill.width).toBeCloseTo(stack.panel.width - 48, 0)
    if (index > 0) expect(pill.top - stack.pills[index - 1].bottom).toBeCloseTo(8, 0)
  }
  expect(stack.panel.bottom - third.bottom).toBeCloseTo(24, 0)
  // The solid primary button's fill, the ink's
  expect(first.fill).toBe("rgb(24, 24, 24)")
  expect(first.words).toBe("rgb(255, 255, 255)")
  expect(second.fill).toBe("rgba(0, 0, 0, 0)")
  expect(second.words).not.toBe(third.words)
  expect(third.fill).toBe("rgba(0, 0, 0, 0)")
  expect(third.words).toBe("rgb(13, 13, 13)")
  await page.getByTestId("stack-keep").click()
  await expect(page.getByTestId("stack-keep")).toHaveCount(0)
})

test("an Android field row's words stand on the rows' text line, as the words under its card", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "fields-more" })
  const card = page.getByTestId("field-rows")
  await card.scrollIntoViewIfNeeded()
  // Where a field's text starts: its box and its own padding
  const textStart = (placeholder: string) =>
    card.getByPlaceholder(placeholder, { exact: true }).evaluate((node) => node.getBoundingClientRect().left + parseFloat(getComputedStyle(node).paddingLeft))
  const wordsStart = (words: string) =>
    page.getByText(words, { exact: true }).first().evaluate((node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      range.selectNodeContents(walker.nextNode()!)
      return range.getBoundingClientRect().left
    })
  const [note, name, footer, frame] = await Promise.all([
    textStart("Note"),
    textStart("Required"),
    wordsStart("We'll never share your email with anyone else."),
    card.evaluate((node) => node.getBoundingClientRect().left),
  ])
  expect(note).toBeCloseTo(name, 0)
  expect(footer).toBeCloseTo(note, 0)
  expect(note - frame).toBeCloseTo(20, 0)
})

for (const scheme of ["light", "dark"] as const) {
  test(`Android's elevated card is lifted by the soft shadow of what floats on its glass bar (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "probes" })
    const shadow = await page.getByTestId("elevated-card").evaluate((node) => getComputedStyle(node).boxShadow)
    // 2.33 down, 8 soft; at night 30% black, as iOS's
    expect(shadow).toBe(scheme === "light" ? "rgba(51, 51, 51, 0.086) 0px 2.33px 8px 0px" : "rgba(0, 0, 0, 0.3) 0px 2px 8px 0px")
  })
}

test("Android's date wheels are Telegram's: five rows of 54 in 18, the middle between two accent lines, the far rows faded and squeezed", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const column = page.getByTestId("wheels-free-day")
  await column.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const look = await column.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const band = box.top + box.height / 2
    const rows = [...node.firstElementChild!.querySelectorAll<HTMLElement>("*")].filter((one) => one.childElementCount === 0 && !!one.textContent)
    const at = (place: number) => {
      const one = rows.find((row) => {
        const rect = row.getBoundingClientRect()
        return Math.abs(rect.top + rect.height / 2 - band - place * 54) < 14
      })!
      const style = getComputedStyle(one)
      return { opacity: parseFloat(style.opacity), scaleY: new DOMMatrix(style.transform).d, size: style.fontSize }
    }
    const lines = [...node.parentElement!.children].map((one) => getComputedStyle(one)).find((style) => style.borderTopWidth === "2px")!
    const lineBox = [...node.parentElement!.children].find((one) => getComputedStyle(one).borderTopWidth === "2px")!.getBoundingClientRect()
    return { height: box.height, middle: at(0), near: at(1), far: at(-2), line: { top: lineBox.top - box.top, height: lineBox.height, color: lines.borderTopColor } }
  })
  expect(look.height).toBeCloseTo(270, 0)
  expect(look.middle).toEqual({ opacity: 1, scaleY: 1, size: "18px" })
  // A row away: 68% and 90% tall; two away: 29% and 56% tall
  expect(look.near.opacity).toBeCloseTo(0.68, 1)
  expect(look.near.scaleY).toBeCloseTo(0.9, 1)
  expect(look.far.opacity).toBeCloseTo(0.29, 1)
  expect(look.far.scaleY).toBeCloseTo(0.56, 1)
  // The middle row between two 2 lines in the accent, not a gray
  expect(look.line.top).toBeCloseTo(108, 0)
  expect(look.line.height).toBeCloseTo(54, 0)
  const [r, g, b] = look.line.color.match(/[\d.]+/g)!.map(Number)
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeGreaterThan(60)
})

for (const scheme of ["light", "dark"] as const) {
  test(`Android's popover tip of words alone is Telegram's hint: #282828 at 90%, no shadow, white 14 words, the arrow one shape with it (${scheme})`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 })
    await openGallery(page, { platform: "android", scheme, screen: "probes" })
    await page.getByTestId("open-hint-words").scrollIntoViewIfNeeded()
    await page.getByTestId("open-hint-words").click()
    const words = "Swipe a chat to the left to pin it at the top of the list, over the others"
    const tip = page.getByTestId("tip-hint-words").getByRole("dialog", { name: words })
    await expect(tip).toBeVisible()
    await page.waitForTimeout(400)
    const look = await tip.evaluate((panel, words) => {
      const rect = panel.getBoundingClientRect()
      const shape = [...panel.querySelectorAll("svg path")].find((path) => (path.getAttribute("fill") ?? "none") !== "none")!
      const svg = shape.closest("svg")!.getBoundingClientRect()
      const shadows = [panel, ...panel.querySelectorAll<HTMLElement>("*")].map((one) => getComputedStyle(one).boxShadow).filter((shadow) => shadow !== "none")
      const title = [...panel.querySelectorAll<HTMLElement>("*")].find((one) => one.childElementCount === 0 && one.textContent === words)!
      const range = document.createRange()
      range.selectNodeContents(title)
      const box = range.getBoundingClientRect()
      const style = getComputedStyle(title)
      return { fill: shape.getAttribute("fill"), shadows, arrow: rect.top - svg.top, start: box.left - rect.left, top: title.getBoundingClientRect().top - rect.top, size: style.fontSize, medium: /Medium|500/.test(style.fontFamily) || style.fontWeight === "500", color: style.color }
    }, words)
    expect(look.fill).toBe("rgba(40, 40, 40, 0.9)")
    expect(look.shadows).toEqual([])
    // The arrow 6 over the hint's top, part of its outline
    expect(look.arrow).toBeCloseTo(6, 0)
    // Words alone: 11 from the side, 6 over the first line, however many lines; regular 14 in white
    expect(look.start).toBeCloseTo(11, 0)
    expect(look.top).toBeCloseTo(6, 0)
    expect(look.size).toBe("14px")
    expect(look.medium).toBe(false)
    expect(look.color).toBe("rgb(255, 255, 255)")
  })

  test(`Android's popover tip with a title and words is the inline tip's card at the control, lifted, its caret in the card's fill (${scheme})`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 })
    await openGallery(page, { platform: "android", scheme, screen: "messages" })
    await page.getByTestId("open-tip-popover").scrollIntoViewIfNeeded()
    await page.getByTestId("open-tip-popover").click()
    const tip = page.getByTestId("tip-popover").getByRole("dialog", { name: "Filter the list" })
    await expect(tip).toBeVisible()
    await page.waitForTimeout(400)
    const look = await tip.evaluate((panel) => {
      const rect = panel.getBoundingClientRect()
      const shape = [...panel.querySelectorAll("svg path")].find((path) => (path.getAttribute("fill") ?? "none") !== "none")!
      const svg = shape.closest("svg")!.getBoundingClientRect()
      const lifted = [panel, ...panel.querySelectorAll<HTMLElement>("*")].some((one) => getComputedStyle(one).filter.includes("drop-shadow"))
      const leaf = (text: string) => [...panel.querySelectorAll<HTMLElement>("*")].find((one) => one.childElementCount === 0 && one.textContent === text)!
      const title = leaf("Filter the list")
      const words = leaf("Show only the items from the last week, month or year.")
      const t = getComputedStyle(title)
      const w = getComputedStyle(words)
      return {
        fill: shape.getAttribute("fill"),
        lifted,
        arrow: rect.top - svg.top,
        width: rect.width,
        start: title.getBoundingClientRect().left - rect.left,
        title: { size: t.fontSize, line: t.lineHeight, medium: /Medium|500/.test(t.fontFamily) || t.fontWeight === "500", color: t.color },
        words: { size: w.fontSize, line: w.lineHeight, color: w.color },
        close: panel.querySelectorAll('[role="button"][aria-label="Close tip"]').length,
      }
    })
    // The card's fill, not the dark hint's; lifted by a shadow that follows the caret; Material's 8 caret over its top
    expect(look.fill).not.toBe("rgba(40, 40, 40, 0.9)")
    expect(look.lifted).toBe(true)
    expect(look.arrow).toBeCloseTo(8, 0)
    expect(look.width).toBeCloseTo(300, 0)
    // The inline tip's words: 20 in, on the rows' text line, the title Medium 16 on 24, the words 14 on 20 in another
    // color, Close on the title's line
    expect(look.start).toBeCloseTo(20, 0)
    expect(look.title).toMatchObject({ size: "16px", line: "24px", medium: true })
    expect(look.words).toMatchObject({ size: "14px", line: "20px" })
    expect(look.words.color).not.toBe(look.title.color)
    expect(look.close).toBe(1)
  })
}

test("on Android what stands at a row's end ends on one line, 20 from the card's edge: a value, a badge, a select's value, a switch's track", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const card = page.getByTestId("row-ends")
  await card.scrollIntoViewIfNeeded()
  const edge = await card.evaluate((node) => node.getBoundingClientRect().right)
  const wordsEnd = (words: string) =>
    card.getByText(words, { exact: true }).first().evaluate((node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      range.selectNodeContents(walker.nextNode()!)
      return range.getBoundingClientRect().right
    })
  const [value, badge, select, track] = await Promise.all([
    wordsEnd("50 km"),
    page.getByTestId("end-badge").evaluate((node) => node.getBoundingClientRect().right),
    wordsEnd("Admin"),
    page.getByTestId("end-switch").evaluate((node) => {
      const track = [...node.querySelectorAll<HTMLElement>("*")].find((one) => {
        const rect = one.getBoundingClientRect()
        return Math.round(rect.width) === 31 && Math.round(rect.height) === 14
      })!
      return track.getBoundingClientRect().right
    }),
  ])
  for (const end of [value, badge, select, track]) expect(edge - end).toBeCloseTo(20, 0)
})

test("Android's popover tip keeps the app's Buttons (a loading one takes no press) and a larger picture in its frame", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-hint-actions").scrollIntoViewIfNeeded()
  await page.getByTestId("open-hint-actions").click()
  const tip = page.getByTestId("tip-hint-actions").getByRole("dialog", { name: "Turn on alerts" })
  await expect(tip).toBeVisible()
  await expect(page.getByTestId("hint-loading")).toHaveAttribute("aria-busy", "true")
  await page.getByTestId("hint-loading").click({ force: true })
  await page.getByTestId("hint-go").click()
  await expect(page.getByTestId("hint-went")).toHaveText("went 1")
  // The symbol in a frame of its own size, not collapsed
  const frame = await tip.evaluate((panel) => {
    // Not the tip's own shape (as wide as the tip), nor a button's glyph: the picture's
    const svg = [...panel.querySelectorAll("svg")].find((one) => one.getBoundingClientRect().width < 60 && !one.closest('[role="button"]'))!
    const rect = svg.parentElement!.getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  })
  expect(frame.width).toBeGreaterThan(20)
  expect(frame.height).toBeGreaterThan(20)
})

test("Android's bar search is Telegram's: its words 18, 18 in from the glass capsule, no glyph of their own", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("swap-toggle").scrollIntoViewIfNeeded()
  await page.getByTestId("swap-toggle").click()
  const input = page.getByTestId("swap-bar").getByRole("textbox", { name: "Search mail" })
  await expect(input).toHaveCount(1)
  await page.waitForTimeout(600)
  const look = await input.evaluate((element) => {
    let box = element as HTMLElement
    while (box.parentElement && getComputedStyle(box).borderTopLeftRadius === "0px") box = box.parentElement
    return { start: element.getBoundingClientRect().x - box.getBoundingClientRect().x, height: box.getBoundingClientRect().height, size: getComputedStyle(element).fontSize, glyphs: box.querySelectorAll("svg").length }
  })
  expect(look).toEqual({ start: 18, height: 46, size: "18px", glyphs: 0 })
})

test("Android's search field is Telegram's capsule: 40 tall, the card's color with a soft shadow, its own magnifier, its clear button inside", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "fields" })
  const field = page.getByTestId("input-search")
  await field.scrollIntoViewIfNeeded()
  // The pill: the field's box with the rounded corners
  const pill = () =>
    field.locator("input").evaluate((input) => {
      let node: HTMLElement | null = input as HTMLElement
      while (node && getComputedStyle(node).borderTopLeftRadius !== "20px") node = node.parentElement
      const style = getComputedStyle(node!)
      return { height: node!.getBoundingClientRect().height, fill: style.backgroundColor, shadow: style.boxShadow, filter: style.backdropFilter }
    })
  const empty = await pill()
  expect(empty.height).toBeCloseTo(40, 0)
  // Telegram's FragmentSearchField: an opaque white capsule with a soft shadow (2 soft, 0.33 down, black at 6.7%), no glass
  expect(empty.fill).toBe("rgb(255, 255, 255)")
  expect(empty.shadow).toBe("rgba(0, 0, 0, 0.067) 0px 0.33px 2px 0px")
  expect(empty.filter ?? "none").toBe("none")
  // Its own magnifier, given none: Telegram's glyph about 14 drawn in a 24 frame 12 from the start, a 1.5 stroke at 60%,
  // the words 48 in
  const glyph = await field.evaluate((root) => {
    const svg = root.querySelector("svg")!
    const path = svg.querySelector("path")!
    const box = root.getBoundingClientRect()
    const drawn = path.getBoundingClientRect()
    return {
      frame: Math.round(svg.getBoundingClientRect().width),
      start: Math.round(svg.getBoundingClientRect().x - box.x),
      drawn: Math.round(drawn.width),
      stroke: path.getAttribute("stroke-width"),
      color: getComputedStyle(path).stroke,
      words: Math.round(root.querySelector("input")!.getBoundingClientRect().x - box.x),
    }
  })
  expect(glyph).toEqual({ frame: 24, start: 12, drawn: 13, stroke: "1.5", color: "rgba(13, 13, 13, 0.6)", words: 48 })
  await field.locator("input").fill("Lis")
  // The field's own clear button: in the field's box, after its words
  const clear = field.locator('xpath=ancestor::*[.//*[@role="button" and @aria-label="Clear"]][1]//*[@role="button" and @aria-label="Clear"]').first()
  await expect(clear).toBeVisible()
  expect((await pill()).height).toBeCloseTo(40, 0)
  // Its target is 48 square, reaching over and under the 40 (a press has no slop past its box on the web)
  const target = (await clear.boundingBox())!
  expect([Math.round(target.width), Math.round(target.height)]).toEqual([48, 48])
})

test("Android's popover tip opened from a bar's slot keeps its actions in the tip's look, not the bar's", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-hint-bar").scrollIntoViewIfNeeded()
  await page.getByTestId("open-hint-bar").click()
  await expect(page.getByTestId("hint-bar-go")).toBeVisible()
  // A small ghost button, as in a hint opened elsewhere (a bar's item would stand 48 tall)
  const height = await page.getByTestId("hint-bar-go").evaluate((node) => node.getBoundingClientRect().height)
  expect(height).toBeLessThan(40)
})

test("Android's card field is Telegram's EditTextCell even in an app's wrapper: words 17, the row's height kept with its clear button, the footer 14 in #808080", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const card = page.getByTestId("card-field")
  await card.scrollIntoViewIfNeeded()
  const input = card.locator("input").first()
  expect(await input.evaluate((node) => getComputedStyle(node).fontSize)).toBe("17px")
  const card0 = (await card.boundingBox())!.height
  await input.fill("Coffee")
  await expect(card.getByRole("button", { name: "Clear" })).toBeVisible()
  expect((await card.boundingBox())!.height).toBeCloseTo(card0, 0)
  const footer = await page.getByText("Shown on your profile.").evaluate((node) => ({ size: getComputedStyle(node).fontSize, color: getComputedStyle(node).color }))
  expect(footer).toEqual({ size: "14px", color: "rgb(128, 128, 128)" })
})

test("Android's action sheet stands its card 24 under its title and message, as a sheet's first block", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  await page.getByTestId("open-actions").click()
  await page.waitForTimeout(400)
  const message = (await page.getByText("What would you like to do with it?").boundingBox())!
  const first = (await page.getByTestId("action-share").boundingBox())!
  expect(Math.round(first.y - (message.y + message.height))).toBe(24)
})

for (const scheme of ["light", "dark"] as const) {
  test(`Android's page field is Telegram's OutlineTextContainerView: a 52 box 6 under its label's room, the words 16 in, an error in the label's place (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "fields" })
    const read = (name: string) =>
      page.getByRole("textbox", { name, exact: true }).evaluate((input) => {
        // The box: the outlined frame's holder, the input's ancestor 52 tall
        let box: HTMLElement | null = input as HTMLElement
        while (box && Math.round(box.getBoundingClientRect().height) !== 52) box = box.parentElement
        // The outermost of the 52-tall boxes: the field's own
        while (box?.parentElement && Math.round(box.parentElement.getBoundingClientRect().height) === 52) box = box.parentElement
        const rect = box!.getBoundingClientRect()
        const line = [...box!.querySelectorAll("*")].map((node) => getComputedStyle(node)).find((style) => style.borderTopStyle === "solid" && parseFloat(style.borderTopWidth) > 0)
        const field = input.getBoundingClientRect()
        return {
          height: Math.round(rect.height),
          marginTop: getComputedStyle(box!).marginTop,
          line: line?.borderTopColor ?? "",
          wordsIn: Math.round(field.left - rect.left),
          size: getComputedStyle(input).fontSize,
        }
      })
    const name = await read("Name")
    expect(name.height).toBe(52)
    expect(name.marginTop).toBe("6px")
    // Its line and label keep the owner's contrast of 26.11 (forms.spec), not Telegram's lighter grays
    expect(name.line).not.toBe("")
    expect(name.wordsIn).toBe(16)
    expect(name.size).toBe("16px")
    // The label at rest, inside the box (the drawn label, not its hidden copy that measures the line's cut)
    const rest = await page.getByText("Name", { exact: true }).evaluateAll((nodes) => getComputedStyle(nodes.find((node) => !node.closest("[aria-hidden]"))!).color)
    // An error's words stand in the label's place, in the error color, and not again under the box; the help keeps its gray
    // (the drawn words, not the hidden copy that measures the line's cut)
    const drawn = (text: string) =>
      page.getByText(text, { exact: true }).evaluateAll((nodes) =>
        nodes
          .filter((node) => !node.closest("[aria-hidden]"))
          .map((node) => {
            let box: HTMLElement | null = node as HTMLElement
            while (box && Math.round(box.getBoundingClientRect().height) !== 52) box = box.parentElement
            return { color: getComputedStyle(node).color, inBox: box != null }
          }),
      )
    const shown = await drawn("Enter a full address")
    expect(shown).toHaveLength(1)
    expect(shown[0].inBox).toBe(true)
    expect(shown[0].color).not.toBe(rest)
    const field = page.getByRole("textbox", { name: "Email", exact: true })
    await expect(field).toHaveAccessibleDescription("Enter a full address")
    await field.fill("hello@plex.ui")
    await expect.poll(async () => (await drawn("Enter a full address")).length).toBe(0)
    await expect(page.getByText("Email *", { exact: true }).first()).toBeVisible()
  })
}

test("Android's reaction chip is Telegram's: 26 tall with round ends, its count 13 Medium; the Add beside it as tall", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").click()
  const chip = page.getByTestId("reaction-👍")
  await chip.scrollIntoViewIfNeeded()
  const look = await chip.evaluate((node) => {
    const rect = node.getBoundingClientRect()
    const count = [...node.querySelectorAll("*")].find((one) => one.childElementCount === 0 && /^\d/.test(one.textContent ?? "")) as HTMLElement
    const radius = [node, ...node.querySelectorAll("*")].map((one) => parseFloat(getComputedStyle(one).borderTopLeftRadius)).find((value) => value > 0) ?? 0
    return { height: rect.height, radius, size: getComputedStyle(count).fontSize, family: getComputedStyle(count).fontFamily, weight: getComputedStyle(count).fontWeight }
  })
  expect(look.height).toBeCloseTo(26, 0)
  expect(look.radius).toBe(13)
  expect(look.size).toBe("13px")
  expect(look.family.includes("Medium") || look.weight === "500").toBe(true)
  expect((await page.getByTestId("reaction-add").boundingBox())!.height).toBeCloseTo(26, 0)
  // The app's own gutter still widens a chip it does not size, which stays 26 (Codex on 0.160.0)
  const plain = (await page.getByTestId("reaction-plain").boundingBox())!
  const own = (await page.getByTestId("reaction-own-gutter").boundingBox())!
  expect(own.height).toBeCloseTo(26, 0)
  expect(own.width).toBeGreaterThan(plain.width + 4)
})

test("Android's spinner is Telegram's RadialProgressView: 40 by default, a 3 round-capped arc growing from 4 to 270 and back", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "progress" })
  const spinner = page.getByTestId("spinner-default")
  await spinner.scrollIntoViewIfNeeded()
  expect((await spinner.boundingBox())!.width).toBeCloseTo(40, 0)
  const circle = spinner.locator("circle")
  expect(await circle.getAttribute("stroke-width")).toBe("3")
  expect(await circle.getAttribute("stroke-linecap")).toBe("round")
  // The arc's length over a second: as short as 4° and as long as 270°
  const arcs = await circle.evaluate(async (node) => {
    const out: number[] = []
    const length = 2 * Math.PI * Number(node.getAttribute("r"))
    const start = performance.now()
    while (performance.now() - start < 1200) {
      out.push(360 * (1 - Number(node.getAttribute("stroke-dashoffset")) / length))
      await new Promise((done) => requestAnimationFrame(done))
    }
    return out
  })
  expect(Math.min(...arcs)).toBeLessThan(30)
  expect(Math.max(...arcs)).toBeGreaterThan(240)
  expect(Math.max(...arcs)).toBeLessThanOrEqual(270.5)
})

test("Android's page field shows a short error in its label's place and a long one under the field, wrapping; a FloatingLabelInput's too", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  // The drawn copies of some words (not the hidden ones measuring them): whether they stand in the field's 52 box
  const drawn = (text: string) =>
    page.getByText(text, { exact: true }).evaluateAll((nodes) =>
      nodes
        .filter((node) => !node.closest("[aria-hidden]"))
        .map((node) => {
          let box: HTMLElement | null = node as HTMLElement
          while (box && Math.round(box.getBoundingClientRect().height) !== 52) box = box.parentElement
          return { inBox: box != null, lines: Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)) }
        }),
    )
  await page.getByTestId("error-short").scrollIntoViewIfNeeded()
  await expect.poll(() => drawn("Too short")).toEqual([{ inBox: true, lines: 1 }])
  const long = "Use at least 12 characters, with a number, a capital letter and a sign, and no part of your name"
  const under = await drawn(long)
  expect(under).toHaveLength(1)
  expect(under[0].inBox).toBe(false)
  expect(under[0].lines).toBeGreaterThan(1)
  // The long one's field keeps its label, and the error describes it
  await expect(page.getByRole("textbox", { name: "Password", exact: true })).toHaveAccessibleDescription(long)
  await expect.poll(() => drawn("Taken")).toEqual([{ inBox: true, lines: 1 }])
  await expect(page.getByRole("textbox", { name: "Nickname", exact: true })).toHaveAccessibleDescription("Taken")
})

// Android's settings tile runs Telegram's gradient (IconBackgroundColors): lighter at its top than at its foot, the
// icon white over it
test("Android's settings tile runs from a lighter tone at its top down to its color, its icon over the gradient", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "lists" })
  const row = page.getByTestId("row-notifications")
  await row.scrollIntoViewIfNeeded()
  const tile = await row.evaluate((node) => {
    const rect = node.querySelector("rect[fill^='url(']")!
    const box = rect.getBoundingClientRect()
    const stops = [...node.querySelectorAll("stop")].map((stop) => stop.getAttribute("stop-color") ?? stop.getAttribute("stopColor"))
    const icon = [...node.querySelectorAll("path")].find((path) => path.getAttribute("fill") === "#ffffff" || path.getAttribute("stroke") === "#ffffff")!
    const at = icon.getBoundingClientRect()
    const hit = document.elementFromPoint(at.x + at.width / 2, at.y + 2)
    return { width: box.width, height: box.height, radius: rect.getAttribute("rx"), stops, iconOnTop: hit === icon || icon.closest("svg")!.contains(hit) }
  })
  expect(tile.width).toBeCloseTo(28, 0)
  expect(tile.height).toBeCloseTo(28, 0)
  expect(tile.radius).toBe("10")
  expect(tile.stops).toHaveLength(2)
  expect(tile.stops[0]).not.toBe(tile.stops[1])
  expect(tile.iconOnTop).toBe(true)
})

// Telegram's settings menu (SettingsActivity.SettingCell) draws no divider between its tiled rows, and its tile
// (SettingCell.Background) has corners 10 and, in a dark theme, a lit 1dp rim
for (const scheme of ["light", "dark"] as const) {
  test(`Android's rows on tiles have no divider under them, a plain row keeps its own; the tile's rim at night only (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "lists" })
    const row = page.getByTestId("row-notifications")
    await row.scrollIntoViewIfNeeded()
    // The hairlines at a row's foot: an absolute box a pixel or less tall with a fill
    const hairlines = (id: string) =>
      page.getByTestId(id).evaluate((node) =>
        [...node.querySelectorAll<HTMLElement>("div")].filter((one) => {
          const style = getComputedStyle(one)
          return style.position === "absolute" && one.getBoundingClientRect().height > 0 && one.getBoundingClientRect().height <= 1 && style.backgroundColor !== "rgba(0, 0, 0, 0)"
        }).length,
      )
    expect(await hairlines("row-notifications")).toBe(0)
    expect(await hairlines("row-beta")).toBe(1)
    const rim = await row.evaluate((node) => node.querySelectorAll("rect[fill='none'][stroke^='url(']").length)
    expect(rim).toBe(scheme === "dark" ? 1 : 0)
  })
}

// Android's toast card over two lines: 8 from its top and foot beside an icon (Telegram's TwoLineLayout beside its
// picture), the one-line card's 14 with none
test("Android's two-line toast stands its words 14 from the card's top and foot with no icon, 8 beside one", async ({ page }) => {
  const room = async () => {
    const card = page.getByRole("alert").last()
    await expect(card).toBeVisible()
    return card.evaluate((node) => {
      const box = node.getBoundingClientRect()
      const words = [...node.querySelectorAll<HTMLElement>("div[dir='auto']")].map((one) => one.getBoundingClientRect()).filter((one) => one.height > 0)
      return { top: Math.round(words[0].top - box.top), foot: Math.round(box.bottom - words[words.length - 1].bottom) }
    })
  }
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("toast-described-plain").scrollIntoViewIfNeeded()
  await page.getByTestId("toast-described-plain").click()
  await expect.poll(room).toEqual({ top: 14, foot: 14 })
  await openGallery(page, { platform: "android", scheme: "light", screen: "overlays" })
  await page.getByTestId("toast-success").scrollIntoViewIfNeeded()
  await page.getByTestId("toast-success").click()
  await expect.poll(room).toEqual({ top: 8, foot: 8 })
})

// Android's code boxes take the screen's plain surface, as iOS's cells: white on a light screen, never a hole
for (const scheme of ["light", "dark"] as const) {
  test(`Android's code boxes are filled with the plain surface (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "fields" })
    const code = page.getByTestId("otp-code")
    await code.scrollIntoViewIfNeeded()
    const fills = await code.evaluate((node) =>
      [...node.querySelectorAll<HTMLElement>("div")].filter((one) => getComputedStyle(one).borderTopLeftRadius === "4px" && parseFloat(getComputedStyle(one).borderTopWidth) > 0).map((one) => getComputedStyle(one).backgroundColor),
    )
    expect(fills.length).toBe(6)
    for (const fill of fills) {
      expect(fill).not.toBe("rgba(0, 0, 0, 0)")
      if (scheme === "light") expect(fill).toBe("rgb(255, 255, 255)")
    }
  })
}

// The spinner's own sizes: small 20 on both (UIActivityIndicatorView's medium, Telegram's small spinner), large 35 on
// iOS and 40 on Android; Android's arc keeps Telegram's 3 at both (RadialProgressView's setSize changes the box only)
for (const platform of ["ios", "android"] as const) {
  test(`the spinner's small and large sizes (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("show-spinner-sizes").scrollIntoViewIfNeeded()
    await page.getByTestId("show-spinner-sizes").click()
    const small = page.getByTestId("spinner-small")
    await small.scrollIntoViewIfNeeded()
    expect((await small.boundingBox())!.width).toBeCloseTo(20, 0)
    expect((await page.getByTestId("spinner-large").boundingBox())!.width).toBeCloseTo(platform === "ios" ? 35 : 40, 0)
    if (platform === "android") {
      for (const id of ["spinner-small", "spinner-large"]) expect(await page.getByTestId(id).locator("circle").getAttribute("stroke-width")).toBe("3")
    }
  })
}

// A system prompt naming its permission draws the group's icon on Android as Android 16 and 17 do (Material Symbols
// Rounded; the pin outlined): 32 in the primary over the question; iOS's own prompts draw none
for (const platform of ["android", "ios"] as const) {
  test(`a system prompt's permission draws its group's Material icon on Android, none on iOS (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const starts = { notifications: "M200-200q-17", location: "M480-480q33", camera: "M480-260q75" } as const
    const inks: string[] = []
    for (const [permission, start] of Object.entries(starts) as [keyof typeof starts, string][]) {
      await page.getByTestId(`open-permission-${permission}`).scrollIntoViewIfNeeded()
      await page.getByTestId(`open-permission-${permission}`).click()
      const dialog = page.getByRole("alertdialog")
      await expect(dialog).toBeVisible()
      const icon = dialog.locator(`path[d^="${start}"]`)
      if (platform === "android") {
        await expect(icon).toHaveCount(1)
        await expect.poll(async () => Math.round((await icon.locator("xpath=ancestor::*[local-name()='svg'][1]").boundingBox())!.width)).toBe(32)
        // In the primary, as each group's icon (Codex on 0.182.0: the camera's drew in SVG's black)
        const ink = await icon.evaluate((node) => getComputedStyle(node).fill)
        expect(ink).not.toBe("rgb(0, 0, 0)")
        inks.push(ink)
        // Nothing else stands for it: no other permission's icon
        for (const [other, its] of Object.entries(starts)) if (other !== permission) await expect(dialog.locator(`path[d^="${its}"]`)).toHaveCount(0)
      } else {
        await expect(icon).toHaveCount(0)
      }
      await page.getByTestId("permission-deny").click()
      await expect(page.getByTestId("permission-deny")).toHaveCount(0)
    }
    expect(new Set(inks).size).toBeLessThanOrEqual(1)
  })
}

// Android's grip only where a sheet asks for it (one that drags between heights, Telegram's attachment sheet): 36x4,
// 12 under the sheet's top, in its middle
test("Android's sheet draws Telegram's grip when asked: 36 by 4, 12 under its top, in its middle", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-grouped-toggle").scrollIntoViewIfNeeded()
  await page.getByTestId("open-grouped-toggle").click()
  await page.waitForTimeout(500)
  const frame = (await page.getByRole("dialog", { name: "Countries" }).boundingBox())!
  const grip = (await page.getByTestId("grouped-toggle-sheet-grip").locator("div").first().boundingBox())!
  expect([Math.round(grip.width), Math.round(grip.height), Math.round(grip.y - frame.y)]).toEqual([36, 4, 12])
  expect(Math.round(grip.x + grip.width / 2)).toBe(Math.round(frame.x + frame.width / 2))
})

// Telegram's header buttons over the header's own colour (ProfileActivity.TopView, ProfileButtonsGlass's flat fill): a
// white circle over a light colour (perceived over 0.8), the colour lifted (adaptHSV +0.02, +0.25) at 35% over a dark one
// (under 0.2), between them the colour adapted (saturation +0.5, brightness -0.28) at 15%; the glyph white, black over
// a light circle; the glass's lit rim (white at 16% and 8% over a darker colour); over a photo the dark tint
test("Android's clear control over a colour is Telegram's header button: white, lifted at 35% or adapted at 15% by the colour's brightness", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("clear-over-purple").scrollIntoViewIfNeeded()
  const look = (id: string) =>
    page.getByTestId(id).evaluate((node) => ({
      fill: getComputedStyle(node).backgroundColor,
      glyph: getComputedStyle(node.querySelector("svg path")!).fill,
      rim: getComputedStyle(node).boxShadow,
    }))
  const purple = await look("clear-over-purple")
  // #5E2B97 (perceived 0.24): saturation +0.5 to 1, brightness 0.59 - 0.28 = 0.31: rgb(38, 0, 80)
  expect(purple.fill).toBe("rgba(38, 0, 80, 0.15)")
  expect(purple.glyph).toBe("rgb(255, 255, 255)")
  expect(purple.rim).toContain("inset")
  expect(purple.rim).toContain("rgba(255, 255, 255, 0.157)")
  // #F05A35, the glow (0.47): between, at 15%
  expect((await look("clear-over-glow")).fill).toMatch(/, 0\.15\)$/)
  // #1B1540 (0.10): lifted, saturation 0.67 + 0.02, brightness 0.25 + 0.25: rgb(52, 39, 128) at 35%
  const dark = await look("clear-over-dark")
  expect(dark.fill).toBe("rgba(52, 39, 128, 0.35)")
  expect(dark.glyph).toBe("rgb(255, 255, 255)")
  // #F4E3A1 (0.89): a white circle, its glyph black
  const light = await look("clear-over-light")
  expect(light.fill).toBe("rgb(255, 255, 255)")
  expect(light.glyph).toBe("rgb(0, 0, 0)")
  expect((await look("clear-over-none")).fill).toBe("rgba(0, 0, 0, 0.5)")
})

// With content scrolled under a bar over a colour, its clear circles go over to the bar's glass and its ink, as Telegram's
// header buttons go over to the glass of its simple screens (ProfileButtonsGlass.setSimpleProgress); the soft edge runs
// 6 past the bar's foot (ActionBar.setExtraHeight on Telegram's simple screens)
// An item in a clear group follows the group's capsule, which stands on the bar's colour: with none, the dark capsule
// and a light glyph, whatever colour the item names (Codex on 0.179.0)
test("Android: an item in a clear group of a scrolled bar keeps the group's light glyph over its own colour", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const item = page.getByTestId("bar-group-own-colour")
  await item.scrollIntoViewIfNeeded()
  const glyph = await item.evaluate((node) => getComputedStyle(node.querySelector("svg path")!).fill)
  const [r, g, b] = glyph.match(/\d+/g)!.map(Number)
  expect((r + g + b) / 3).toBeGreaterThan(200)
})

// The token raising the fill to 1 leaves no deeper tone of the colour for the press: it is the label's at 10%
test("Android: an opaque clear circle over a colour still shows its press", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const button = page.getByTestId("clear-over-opaque")
  await button.scrollIntoViewIfNeeded()
  expect(await button.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe("rgb(38, 0, 80)")
  const box = (await button.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  const layers = () => button.evaluate((node) => [node, ...node.querySelectorAll<HTMLElement>("div")].map((one) => getComputedStyle(one).backgroundColor))
  await expect.poll(async () => (await layers()).includes("rgba(255, 255, 255, 0.1)")).toBe(true)
  await page.mouse.up()
})

test("Android: over a colour with content scrolled under the bar, its clear circles are the bar's glass in its ink", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("show-late-probes").scrollIntoViewIfNeeded()
  await page.getByTestId("show-late-probes").click()
  const back = page.getByTestId("bar-over-purple-back")
  await back.scrollIntoViewIfNeeded()
  const circle = await back.evaluate((node) => ({ fill: getComputedStyle(node).backgroundColor, glyph: getComputedStyle(node.querySelector("svg path")!).fill }))
  // The bar controls' see-through card at 80%, the ink, not the colour's 15% under a white glyph
  expect(circle.fill).toMatch(/, 0\.8\)$/)
  expect(circle.glyph).not.toBe("rgb(255, 255, 255)")
  // The soft edge: the screen's colour eased out to the bar's foot and 6 past it
  const edge = await page.getByTestId("bar-over-purple").evaluate((page) => {
    const bar = page.querySelector('[role="toolbar"]')!
    const masked = Array.from(bar.querySelectorAll("div")).find((element) => (getComputedStyle(element).maskImage || getComputedStyle(element).webkitMaskImage || "none") !== "none")!
    const layer = masked.parentElement!.getBoundingClientRect()
    return { foot: layer.bottom - bar.getBoundingClientRect().bottom, top: layer.top - bar.getBoundingClientRect().top }
  })
  expect(edge.foot).toBeCloseTo(6, 1)
  expect(edge.top).toBeCloseTo(0, 1)
})

// A row's value given as an element takes the row's value color on Android, as iOS's
test("Android's row value given as an element takes valueColor, as words do", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("value-element").scrollIntoViewIfNeeded()
  const color = (id: string, words: string) => page.getByTestId(id).getByText(words, { exact: true }).evaluate((node) => getComputedStyle(node).color)
  const words = await color("value-element-words", "€9.99")
  expect(await color("value-element-node", "€79.99")).toBe(words)
  // "secondary" is the secondary label, as Android's other secondary words (the gallery's own)
  expect(words).toBe(await page.getByText("React Native", { exact: true }).evaluate((node) => getComputedStyle(node).color))
  expect(await color("value-element-node", "Yearly")).not.toBe(words)
})

// A small mark after a row's value stands 6 after it on Android, as Telegram's lock after a cell's words; a switch at
// the end keeps Material's 16 after the mark. iOS keeps the row's 8.
for (const platform of ["android", "ios"] as const) {
  test(`${platform}: a row's value mark stands ${platform === "android" ? 6 : 8} after the value, centered on its line`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("value-mark-row").scrollIntoViewIfNeeded()
    const box = async (id: string) => (await page.getByTestId(id).boundingBox())!
    const words = async (row: string, text: string) => (await page.getByTestId(row).getByText(text, { exact: true }).boundingBox())!
    const value = await words("value-mark-row", "Any")
    const dot = await box("value-mark-dot")
    expect(Math.round(dot.x - value.x - value.width)).toBe(platform === "android" ? 6 : 8)
    expect(Math.abs(dot.y + dot.height / 2 - (value.y + value.height / 2))).toBeLessThanOrEqual(1)
    // The value's line keeps the mark: the row's value still stands at the end, not below
    const label = await words("value-mark-row", "Distance")
    expect(Math.abs(value.y + value.height / 2 - (label.y + label.height / 2))).toBeLessThanOrEqual(1)
    // Before a switch: 6 (8) after the value, the control its own gap after the mark
    const on = await words("value-mark-switch-row", "On")
    const dot2 = await box("value-mark-dot-switch")
    const control = await box("value-mark-switch")
    expect(Math.round(dot2.x - on.x - on.width)).toBe(platform === "android" ? 6 : 8)
    expect(Math.round(control.x - dot2.x - dot2.width)).toBe(platform === "android" ? 16 : 8)
  })
}

// The caret in the focus accent where Telegram tints it (the outlined field, the search field), the text's color in a
// card's field, and a code box's caret in its line's accent, at night too
for (const scheme of ["light", "dark"] as const) {
  test(`Android's caret takes the focus accent in an outlined and a search field, the text's color in a card's field (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "fields" })
    const caret = (node: Element) => getComputedStyle(node).caretColor
    const search = page.getByTestId("input-search").locator("input")
    await search.scrollIntoViewIfNeeded()
    await search.focus()
    const searchCaret = await search.evaluate(caret)
    const outlined = page.getByRole("textbox", { name: "Full name" })
    await outlined.focus()
    const line = await outlined.evaluate((input) => {
      let node: HTMLElement | null = input as HTMLElement
      while (node && !(parseFloat(getComputedStyle(node).borderTopWidth) > 1)) node = node.parentElement
      return node ? getComputedStyle(node).borderTopColor : null
    })
    const outlinedCaret = await outlined.evaluate(caret)
    expect(outlinedCaret).toBe(searchCaret)
    if (line) expect(outlinedCaret).toBe(line)
    expect(outlinedCaret).not.toBe(await outlined.evaluate((node) => getComputedStyle(node).color))
    // A code box's caret in its line's accent
    const code = page.getByTestId("otp-code").locator("input").nth(4)
    await code.scrollIntoViewIfNeeded()
    await code.focus()
    expect(await code.evaluate(caret)).toBe(outlinedCaret)
  })
}

// A grouped sheet's cards keep their color under a nested ThemeProvider (a part's own brand), at night on Android too,
// where the cards are surfaceContainerHigh on the sheet's surfaceContainer
test("Android at night: a list under a nested ThemeProvider in a grouped sheet keeps the sheet's cards", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "dark", screen: "probes" })
  await page.getByTestId("open-grouped-toggle").scrollIntoViewIfNeeded()
  await page.getByTestId("open-grouped-toggle").click()
  await page.getByTestId("grouped-toggle").click()
  await page.waitForTimeout(300)
  const fill = (id: string) =>
    page.getByTestId(id).evaluate((root) => {
      const nodes = [root, ...Array.from(root.querySelectorAll("*"))] as HTMLElement[]
      const card = nodes.find((node) => !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(node).backgroundColor))
      return card ? getComputedStyle(card).backgroundColor : null
    })
  const own = await fill("grouped-toggle-list")
  expect(own).not.toBeNull()
  expect(await fill("grouped-toggle-branded")).toBe(own)
})

// Telegram's titled sheet (its birthday picker, AlertsCreator.createBirthdayPickerDialog): no bar, no Close, no grip; the
// title at the start 22 in and 12 down, 20 Medium; the actions at the foot 16 from the sides, a filled 48 pill, a text
// button 48 tall 4 under it, 16 over the foot
test("Android's titled sheet is Telegram's birthday picker: the title at the start, no Close, a filled pill and a text button at its foot", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("open-titled-sheet").scrollIntoViewIfNeeded()
  await page.getByTestId("open-titled-sheet").click()
  await page.waitForTimeout(600)
  const sheet = page.getByRole("dialog", { name: "Your birthday" })
  const frame = (await sheet.boundingBox())!
  await expect(sheet.getByRole("button", { name: "Close" })).toHaveCount(0)
  await expect(page.getByTestId("titled-sheet-grip")).toHaveCount(0)
  const title = sheet.getByRole("heading", { name: "Your birthday" })
  const type = await title.evaluate((node) => ({ size: getComputedStyle(node).fontSize, medium: /Medium|500/.test(getComputedStyle(node).fontFamily) || getComputedStyle(node).fontWeight === "500" }))
  expect(type).toEqual({ size: "20px", medium: true })
  const head = (await title.boundingBox())!
  expect([Math.round(head.x - frame.x), Math.round(head.y - frame.y)]).toEqual([22, 12])
  const save = (await page.getByTestId("titled-save").boundingBox())!
  const remove = (await page.getByTestId("titled-delete").boundingBox())!
  // The first action 15 under the content
  const wheels = (await page.getByTestId("titled-wheels").boundingBox())!
  expect(Math.round(save.y - wheels.y - wheels.height)).toBe(15)
  expect([Math.round(save.x - frame.x), Math.round(frame.x + frame.width - save.x - save.width), Math.round(save.height)]).toEqual([16, 16, 48])
  expect(await page.getByTestId("titled-save").evaluate((node) => getComputedStyle(node).borderTopLeftRadius)).toBe("24px")
  expect([Math.round(remove.y - save.y - save.height), Math.round(remove.height)]).toEqual([4, 48])
  expect(Math.round(frame.y + frame.height - remove.y - remove.height)).toBe(16)
  // The dim closes it
  await page.keyboard.press("Escape")
  await expect(sheet).toHaveCount(0)
})

// A popup's heading a step quieter than its items: Telegram's popup gray (dialogTextGray2, #757575), the secondary label
// at night
for (const scheme of ["light", "dark"] as const) {
  test(`Android's menu label is a step quieter than its items (${scheme})`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "overlays" })
    await page.getByTestId("open-menu").scrollIntoViewIfNeeded()
    await page.getByTestId("open-menu").click()
    const label = await page.getByTestId("menu").getByText("Document", { exact: true }).evaluate((node) => getComputedStyle(node).color)
    const item = await page.getByTestId("menu-rename").getByText("Rename", { exact: true }).evaluate((node) => getComputedStyle(node).color)
    expect(label).not.toBe(item)
    if (scheme === "light") expect(label).toBe("rgb(117, 117, 117)")
  })
}

// The chat list's preview and time in the secondary label, as Android's other secondary words and iOS's
test("Android's chat list draws its preview and time in the secondary label", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "conversations" })
  const secondary = await page.getByText("React Native", { exact: true }).evaluate((node) => getComputedStyle(node).color)
  const row = page.getByTestId("row-pinned-read")
  expect(await row.getByText("See you at the station 🚉").evaluate((node) => getComputedStyle(node).color)).toBe(secondary)
  expect(await row.getByText("9:12", { exact: true }).evaluate((node) => getComputedStyle(node).color)).toBe(secondary)
})

// A brand's own tip fill (`--tip-mobile-background`) holds on Android too
test("Android's inline tip takes a brand's own fill", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("tip-brand-fill").scrollIntoViewIfNeeded()
  const fill = await page.getByTestId("tip-brand-fill").evaluate((root) => {
    const nodes = [root, ...Array.from(root.querySelectorAll("*"))] as HTMLElement[]
    const card = nodes.find((node) => !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(node).backgroundColor))
    return card ? getComputedStyle(card).backgroundColor : null
  })
  expect(fill).toBe("rgb(238, 240, 243)")
})

// An incoming bubble's time and the composer's hint in the secondary label, as Android's other secondary words and
// Telegram's light in-bubble time and hint (Material's darker on-surface-variant before)
for (const scheme of ["light", "dark"] as const) {
  test(`Android ${scheme}: a bubble's time and the composer's hint are the secondary label, its icons the ink`, async ({ page }) => {
    await openGallery(page, { platform: "android", scheme, screen: "probes" })
    const secondary = await page.getByText("React Native", { exact: true }).evaluate((node) => getComputedStyle(node).color)
    const bubble = page.getByTestId("probe-mixed-message")
    await bubble.scrollIntoViewIfNeeded()
    const time = await bubble.evaluate((element) =>
      [...element.querySelectorAll("div")].filter((node) => node.textContent === "09:41" && node.children.length === 0).map((node) => getComputedStyle(node).color).find((color) => color !== "rgba(0, 0, 0, 0)"),
    )
    expect(time).toBe(secondary)
    await openGallery(page, { platform: "android", scheme, screen: "chat" })
    const hint = await page.locator("textarea[placeholder], input[placeholder]").first().evaluate((node) => getComputedStyle(node, "::placeholder").color)
    expect(hint).toBe(secondary)
    // Its icons in the ink, as iOS's glass circles (the owner's: Android as iOS; they were Telegram's light gray)
    const words = await page.locator("textarea[placeholder], input[placeholder]").first().evaluate((node) => getComputedStyle(node).color)
    await page.getByTestId("chat-voice").scrollIntoViewIfNeeded()
    for (const id of ["chat-voice-add", "chat-voice-voice"]) {
      const ink = await page.getByTestId(id).locator("svg path").first().evaluate((path) => getComputedStyle(path).fill)
      expect(ink, id).toBe(words)
      expect(ink, id).not.toBe(secondary)
    }
  })
}

// A tour's popover tip with a spotlight: a tour's dim over the screen (40% by day, 50% at night, both platforms) with a
// hole round each control it explains, following them; a tap on the dim or in a hole closes it, or with `reach` a tap
// in a hole runs its control; the tip's shadow faint over the dim
for (const platform of ["ios", "android"] as const) {
  test(`a popover tip's spotlight dims the screen round its controls, follows them and closes on the dim (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-spotlight").scrollIntoViewIfNeeded()
    const dim = page.getByTestId("spotlight-tip-spotlight").locator("path").first()
    const holes = async () => {
      const d = (await dim.getAttribute("d"))!
      return d.split("M").slice(1).map((part) => part.match(/^([\d.-]+) ([\d.-]+)/)!.slice(1).map(Number))
    }
    // A circle's path starts at its top: its middle across, its middle up by the radius (half the control and 6)
    const expectHoles = async () => {
      const found = await holes()
      expect(found).toHaveLength(3)
      for (const [index, id] of ["spotlight-pass", "spotlight-like"].entries()) {
        const box = (await page.getByTestId(id).boundingBox())!
        const r = Math.max(box.width, box.height) / 2 + 6
        expect(found[index + 1][0]).toBeCloseTo(box.x + box.width / 2, 0)
        expect(found[index + 1][1]).toBeCloseTo(box.y + box.height / 2 - r, 0)
      }
    }
    const shut = async () => {
      await expect(page.getByTestId("spotlight-tip-spotlight")).toHaveCount(0)
    }
    await page.getByTestId("open-spotlight").click()
    await expect(dim).toHaveCount(1)
    // A tour's own dim, one strength on both platforms: 40% by day
    expect(await dim.getAttribute("fill")).toBe("rgba(0, 0, 0, 0.4)")
    expect((await dim.getAttribute("fill-rule")) ?? (await dim.getAttribute("fillRule"))).toBe("evenodd")
    await expect(expectHoles).toPass({ timeout: 3000 })
    // Each hole's room a ring of the tip's own surface round its control (the owner's), an opaque color
    const rings = page.getByTestId("spotlight-tip-spotlight").locator("path")
    await expect(rings).toHaveCount(3)
    for (const index of [1, 2]) {
      const ring = await rings.nth(index).getAttribute("fill")
      expect(ring).not.toBe("rgba(0, 0, 0, 0.4)")
      expect(ring).toMatch(/^(#[0-9a-fA-F]{6}|rgb\()/)
    }
    // The tip's shadow faint over the dim
    const tip = page.getByTestId("spotlight-tip").getByRole("dialog")
    const shadows = await tip.evaluate((node) => [node, ...node.querySelectorAll<HTMLElement>("*")].map((one) => `${getComputedStyle(one).filter} ${getComputedStyle(one).boxShadow}`).join(" "))
    if (platform === "ios") expect(shadows).toContain("0.12")
    else expect(shadows).not.toContain("6px")
    // The holes follow their controls as the window narrows
    await page.setViewportSize({ width: 360, height: 852 })
    await expect(expectHoles).toPass({ timeout: 3000 })
    // A tap on the dim closes it, the control under it untouched
    await page.mouse.click(6, 846)
    await shut()
    // A tap in a hole closes it too, without reaching the control
    await page.getByTestId("open-spotlight").click()
    await expect(dim).toHaveCount(1)
    const like = (await page.getByTestId("spotlight-like").boundingBox())!
    await page.mouse.click(like.x + like.width / 2, like.y + like.height / 2)
    await shut()
    await expect(page.getByTestId("spotlight-last")).toHaveText("none")
    // With `reach` a tap in a hole runs its control and the tip stays: Like's own press, then the tip's own control's
    await page.getByTestId("open-spotlight-reach").click()
    await expect(dim).toHaveCount(1)
    // Once both holes are measured for this opening and take a tap
    await expect(page.getByTestId("spotlight-tip-spotlight-hole-1")).toHaveCount(1)
    // A hole is a touch target out of the tab order (its control is the one to reach)
    expect(await page.getByTestId("spotlight-tip-spotlight-hole-1").getAttribute("tabindex")).toBeNull()
    // A press dragged out of the hole and let go there is taken back, as a Pressable's
    await page.mouse.move(like.x + like.width / 2, like.y + like.height / 2)
    await page.mouse.down()
    await page.mouse.move(like.x + like.width / 2, like.y - 80, { steps: 4 })
    await page.mouse.up()
    await expect(page.getByTestId("spotlight-last")).toHaveText("none")
    await page.mouse.click(like.x + like.width / 2, like.y + like.height / 2)
    await expect(page.getByTestId("spotlight-last")).toHaveText("like")
    const pass = (await page.getByTestId("spotlight-pass").boundingBox())!
    await page.mouse.click(pass.x + pass.width / 2, pass.y + pass.height / 2)
    await expect(page.getByTestId("spotlight-last")).toHaveText("pass")
    await expect(dim).toHaveCount(1)
  })

  // At night a tour's dim is 70%, the tip a level up on the elevated surface and its rings of it, so the page steps
  // back and the tip and the lit controls read (the owner's)
  test(`at night a tour's dim is 70% and its tip stands on the elevated surface, the rings with it (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "dark", screen: "probes" })
    await page.getByTestId("open-spotlight").scrollIntoViewIfNeeded()
    await page.getByTestId("open-spotlight").click()
    const paths = page.getByTestId("spotlight-tip-spotlight").locator("path")
    await expect(paths).toHaveCount(3)
    expect(await paths.first().getAttribute("fill")).toBe("rgba(0, 0, 0, 0.7)")
    const ring = await paths.nth(1).getAttribute("fill")
    const look = await page.getByTestId("spotlight-tip").getByRole("dialog").evaluate((node, ring) => {
      const probe = document.createElement("div")
      document.body.appendChild(probe)
      const css = (value: string) => {
        probe.style.color = ""
        probe.style.color = value
        return getComputedStyle(probe).color
      }
      const fills = [node, ...node.querySelectorAll<HTMLElement | SVGElement>("*")].flatMap((one) => [getComputedStyle(one).backgroundColor, one.getAttribute("fill") ?? ""]).filter((one) => one && one !== "none" && one !== "rgba(0, 0, 0, 0)").map(css)
      const out = { ring: css(ring!), fills }
      probe.remove()
      return out
    }, ring)
    // The rings are the tip's own surface, the elevated one, opaque
    expect(look.ring).toMatch(/^rgb\(/)
    if (platform === "android") expect(look.fills).toContain(look.ring)
    // Lighter than the grouped card it stood on before, so it reads on the dimmed page
    const light = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number).reduce((sum, one) => sum + one, 0)
    expect(light(look.ring)).toBeGreaterThan(3 * 40)
  })
}

/** A row's own boxes from its top and start: each line of words (its box), the first square picture */
const rowParts = (page: Page, testID: string) =>
  page.getByTestId(testID).evaluate((row) => {
    const at = row.getBoundingClientRect()
    const words = [...row.querySelectorAll<HTMLElement>("div, span")]
      .filter((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0)
      .map((one) => {
        const box = one.getBoundingClientRect()
        return { text: one.textContent!, start: box.left - at.left, top: box.top - at.top, height: box.height, size: getComputedStyle(one).fontSize, line: getComputedStyle(one).lineHeight, face: getComputedStyle(one).fontFamily }
      })
    const square = [...row.querySelectorAll<HTMLElement>("*")].map((one) => one.getBoundingClientRect()).find((box) => box.width >= 30 && Math.abs(box.width - box.height) < 0.5)
    return { height: at.height, words, picture: square ? { size: square.width, start: square.left - at.left, top: square.top - at.top } : null }
  })

for (const platform of ["android", "ios"] as const) {
  test(`a person's row takes the platform's picture: Telegram's UserCell and ManageChatUserCell on Android, 40 on iOS (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("person-rows").scrollIntoViewIfNeeded()
    await expect(page.getByTestId("person-picture")).toHaveText(platform === "android" ? "46" : "40")
    // The row's description and a person row's status type, for parts set in their words' flow
    await expect(page.getByTestId("list-types")).toHaveText(platform === "android" ? "13/15.2 15/20 14/20" : "15/20 15/20 15/20")
    await expect(page.getByTestId("person-frame")).toHaveText(platform === "android" ? "20 11" : "20 12")
    const person = await rowParts(page, "row-person")
    const member = await rowParts(page, "row-member")
    if (platform === "ios") {
      // The 40 picture on the row's inset, 20, where the header and the footer stand (the owner's one vertical; Settings'
      // Family list stands it 16 in), 16 over and under it as Family's, the name 12 past it (72), the hairline from the
      // name; a one-line row as tall as a two-line one, 72 (the owner's)
      const one = await rowParts(page, "row-member-one")
      for (const row of [person, member, one]) {
        expect(row.picture).toEqual({ size: 40, start: 20, top: 16 })
        expect(row.height).toBeCloseTo(72, 0)
        expect(row.words[0].start).toBeCloseTo(72, 0)
      }
      const hairline = await page.getByTestId("row-member").evaluate((row) => {
        const at = row.getBoundingClientRect()
        const line = [...row.querySelectorAll<HTMLElement>("*")].map((one) => one.getBoundingClientRect()).find((box) => box.height > 0 && box.height < 1.1 && box.width > 100)
        return line ? line.left - at.left : null
      })
      expect(hairline).toBeCloseTo(72, 0)
      return
    }
    // UserCell: 58, the 46 picture 6 down on the text line, 20 in (the owner's one vertical), the name 16 11 after it
    // (77) and 10 down, the status 15 at 32; the name in the rows' Regular, as iOS's (the owner's; Telegram's is Medium)
    expect(person.height).toBeCloseTo(58, 0)
    expect(person.picture).toEqual({ size: 46, start: 20, top: 6 })
    expect(person.words.map(({ start, top, size, line }) => ({ start, top, size, line }))).toEqual([
      { start: 77, top: 10, size: "16px", line: "20px" },
      { start: 77, top: 32, size: "15px", line: "20px" },
    ])
    expect(person.words[0].face).not.toMatch(/Medium|SemiBold|Bold/)
    // ManageChatUserCell: 64, the picture 8 down, the name 17 at 11.5, the status 14 at 34.5
    expect(member.height).toBeCloseTo(64, 0)
    expect(member.picture).toEqual({ size: 46, start: 20, top: 8 })
    expect(member.words.map(({ top, size }) => ({ top, size }))).toEqual([
      { top: 11.5, size: "17px" },
      { top: 34.5, size: "14px" },
    ])
  })

  test(`small page dots are the same on both platforms: 5, 4 apart (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "content" })
    const control = page.getByTestId("media-mark-pages-control")
    await control.scrollIntoViewIfNeeded()
    const dots = await control.evaluate((node) =>
      [...node.querySelectorAll<HTMLElement>("*")]
        .map((one) => one.getBoundingClientRect())
        .filter((box) => box.height > 2 && box.height < 8 && box.width < 20)
        .map((box) => ({ left: box.left, width: box.width, height: box.height })),
    )
    const seen = [...new Map(dots.map((dot) => [Math.round(dot.left * 10), dot])).values()].sort((a, b) => a.left - b.left)
    expect(seen.length).toBe(4)
    for (const dot of seen) expect([dot.width, dot.height]).toEqual([5, 5])
    for (let i = 1; i < seen.length; i++) expect(seen[i].left - seen[i - 1].left).toBeCloseTo(9, 1)
  })

  test(`a sheet's dim, a recording's red and a floating control's side come from Plex UI (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "dark", screen: "probes" })
    await page.getByTestId("person-rows").scrollIntoViewIfNeeded()
    await expect(page.getByTestId("sheet-scrim")).toHaveText(platform === "android" ? "rgba(0, 0, 0, 0.2)" : "rgba(0, 0, 0, 0.5)")
    // The platform's record red, the same at night
    expect(await page.getByTestId("badge-record").evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(platform === "android" ? "rgb(247, 49, 49)" : "rgb(255, 59, 48)")
    // Telegram's floating button: 20 from the end, 14 over the bottom tabs; iOS at the gutter, 8 over them
    await expect(page.getByTestId("page-metrics-side")).toHaveText(platform === "android" ? "20" : "16")
    const under = (await page.getByTestId("page-metrics-under").textContent())!.split(" ").map(Number)
    expect(under[1]).toBe(platform === "android" ? 14 : 8)
  })
}

test("Android's row description stands as Telegram's value line: 15.2 apart, its box 0.7 taller over its first line, 64 and 79 tall", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("person-rows").scrollIntoViewIfNeeded()
  const one = await rowParts(page, "row-described-one")
  const two = await rowParts(page, "row-described-two")
  expect(one.height).toBeCloseTo(63.9, 1)
  // 4 under the label's box, as before; its first line 0.7 into its box, as a TextView's font padding
  expect(one.words[1].top).toBeCloseTo(36, 1)
  expect(one.words[1].height).toBeCloseTo(15.9, 1)
  expect(one.words[1].line).toBe("15.2px")
  expect(two.words[1].height).toBeCloseTo(31.1, 1)
  expect(two.height).toBeCloseTo(79.1, 1)
})

// The box on the text line, 20 in, the words 19 past it, as Telegram's CheckBoxCell's gap
test("Android's lone checkbox leading a row stands its words 59 in, its box on the text line", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("person-rows").scrollIntoViewIfNeeded()
  const row = await rowParts(page, "row-check-leads")
  expect(row.words[0].start).toBeCloseTo(59, 0)
})

test("Android's popup checks a chosen item with no icon at its start, the words 34 past the check, beside an icon at its end", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const place = (item: string) =>
    page.getByTestId(item).evaluate((node) => {
      const at = node.getBoundingClientRect()
      const marks = [...node.querySelectorAll("svg")].map((one) => one.getBoundingClientRect().left - at.left)
      const words = [...node.querySelectorAll<HTMLElement>("div, span")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim().length > 0)!
      return { marks, words: words.getBoundingClientRect().left - at.left, width: at.width }
    })
  await page.getByTestId("checks-plain-row").scrollIntoViewIfNeeded()
  await page.getByTestId("checks-plain-row").click()
  await expect(page.getByTestId("checks-plain-newest")).toBeVisible()
  // Once the popup has unrolled to its size
  await expect.poll(async () => Math.round((await place("checks-plain-newest")).width)).toBe(196)
  const plain = await place("checks-plain-newest")
  expect(plain.marks.length).toBe(1)
  expect(plain.marks[0]).toBeCloseTo(18, 0)
  expect(plain.words).toBeCloseTo(52, 0)
  // An unchosen one keeps its words where the chosen one's are
  expect((await place("checks-plain-nearest")).words).toBeCloseTo(52, 0)
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("checks-plain-newest")).toHaveCount(0)
  await page.getByTestId("checks-icon-row").click()
  await expect(page.getByTestId("checks-icon-cards")).toBeVisible()
  await expect.poll(async () => Math.round((await place("checks-icon-cards")).width)).toBe(196)
  const icon = await place("checks-icon-cards")
  // The icon at 18, the check at the end
  expect(icon.marks[0]).toBeCloseTo(18, 0)
  expect(icon.marks[icon.marks.length - 1]).toBeGreaterThan(icon.width - 50)
})

test("Android's tab bar accessory is 48 tall and as wide as the tabs' row, as iOS's", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "tab-bar" })
  for (const id of ["tab-bar-accessory", "tab-bar-accessory-minimized"]) {
    const spans = await page.getByTestId(id).evaluate((bar) => {
      const list = bar.querySelector('[role="tablist"]')!
      const accessory = list.previousElementSibling!.getBoundingClientRect()
      const row = [...list.children].map((one) => one.getBoundingClientRect())
      return { accessory: [accessory.left, accessory.right, accessory.height], row: [Math.min(...row.map((box) => box.left)), Math.max(...row.map((box) => box.right))] }
    })
    expect(spans.accessory[2]).toBeCloseTo(48, 0)
    expect(spans.accessory[0]).toBeCloseTo(spans.row[0], 0)
    expect(spans.accessory[1]).toBeCloseTo(spans.row[1], 0)
  }
})

// iOS's conversation title as Android's (`avatarPlacement="capsule"`): one glass capsule of 44 hugging the picture 36
// 4 in and the name 17 semibold over its 12 status, in the middle of the room between Back and More
test("iOS's capsule title: one glass capsule of 44 between Back and More, the picture 36 4 in, 17 semibold over 12", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const bar = page.getByTestId("chat-bar-capsule")
  await bar.scrollIntoViewIfNeeded()
  const look = await bar.evaluate((root) => {
    const name = [...root.querySelectorAll<HTMLElement>("div, span")].find((node) => node.textContent === "Lake trip" && node.children.length === 0)!
    const status = [...root.querySelectorAll<HTMLElement>("div, span")].find((node) => node.textContent === "3 members" && node.children.length === 0)!
    let capsule = name.parentElement as HTMLElement
    while (capsule && getComputedStyle(capsule).borderTopLeftRadius !== "22px") capsule = capsule.parentElement as HTMLElement
    const buttons = [...root.querySelectorAll<HTMLElement>('[role="button"]')].map((button) => button.getBoundingClientRect())
    const box = capsule.getBoundingClientRect()
    const picture = [...capsule.querySelectorAll<HTMLElement>("div")].map((node) => node.getBoundingClientRect()).find((r) => Math.round(r.width) === 36 && Math.round(r.height) === 36)
    return {
      box: { x: box.x, width: box.width, height: box.height },
      back: buttons[0].right,
      more: buttons[buttons.length - 1].left,
      picture: picture ? picture.x - box.x : null,
      name: { size: getComputedStyle(name).fontSize, semibold: getComputedStyle(name).fontWeight === "600" || getComputedStyle(name).fontFamily.includes("SemiBold"), right: name.getBoundingClientRect().right },
      status: getComputedStyle(status).fontSize,
    }
  })
  expect(Math.round(look.box.height)).toBe(44)
  expect(look.picture).toBeCloseTo(4, 0)
  expect(look.name.size).toBe("17px")
  expect(look.name.semibold).toBe(true)
  expect(look.status).toBe("12px")
  // Hugging its lines (14 after the name), in the middle of the room between the items
  expect(look.box.x + look.box.width - look.name.right).toBeCloseTo(14, 0)
  expect(look.box.width).toBeLessThan(look.more - look.back - 20)
  expect(look.box.x + look.box.width / 2).toBeCloseTo((look.back + look.more) / 2, 0)
})

// Android's stepped slider as Telegram's SlideChooseView in its cell: 74 tall, a 6 dot at each step on a 2 line 48 under
// the cell's top, the first and last 25 in (22 and the dot's half), the words 22 in, the chosen one in the accent's words
test("Android's stepped slider is Telegram's: a cell of 74, 6 dots on a 2 line 48 under its top, 25 in, the chosen word in the accent", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const cell = page.getByTestId("timer")
  await cell.scrollIntoViewIfNeeded()
  const look = await cell.evaluate((root) => {
    const box = root.getBoundingClientRect()
    const dots = [...root.querySelectorAll<HTMLElement>('[data-testid="slider-step-dot"]')].map((dot) => dot.getBoundingClientRect())
    const lines = [...root.querySelectorAll<HTMLElement>('[data-testid="slider-step-line"]')].map((line) => line.getBoundingClientRect())
    const thumb = root.querySelector<HTMLElement>('[data-testid="slider-thumb"]')!.getBoundingClientRect()
    const word = (text: string) => {
      const nodes = [...root.querySelectorAll<HTMLElement>("div, span")].filter((node) => node.textContent === text && node.children.length === 0)
      return nodes.map((node) => ({ box: node.getBoundingClientRect(), color: getComputedStyle(node).color, opacity: getComputedStyle(node.parentElement as Element).opacity }))
    }
    return { box: { x: box.x, y: box.y, width: box.width, height: box.height }, dots, lines, thumb, off: word("Off"), last: word("1m"), chosen: word("3s") }
  })
  expect(look.box.height).toBeCloseTo(74, 0)
  expect(look.dots).toHaveLength(5)
  expect(look.lines).toHaveLength(4)
  for (const dot of look.dots) {
    expect(dot.width).toBeCloseTo(6, 0)
    expect(dot.y + dot.height / 2 - look.box.y).toBeCloseTo(48, 0)
  }
  for (const line of look.lines) expect(line.height).toBeCloseTo(2, 0)
  expect(look.dots[0].x + 3 - look.box.x).toBeCloseTo(25, 0)
  expect(look.box.x + look.box.width - (look.dots[4].x + 3)).toBeCloseTo(25, 0)
  // Broken 2 either side of a dot (3 more beside the chosen one's thumb)
  expect(look.lines[2].x - (look.dots[2].x + 6)).toBeCloseTo(2, 0)
  // The thumb 12 on the chosen step (1)
  expect(look.thumb.width).toBeCloseTo(12, 0)
  expect(look.thumb.x + 6).toBeCloseTo(look.dots[1].x + 3, 0)
  // The end words 22 in from the cell's sides
  expect(look.off[0].box.x - look.box.x).toBeCloseTo(22, 0)
  expect(look.box.x + look.box.width - (look.last[0].box.x + look.last[0].box.width)).toBeCloseTo(22, 0)
  // The chosen word's accent copy shows, the others' not
  const shown = (copies: typeof look.chosen) => copies.filter((copy) => copy.opacity !== "0").map((copy) => copy.color)
  expect(new Set(shown(look.chosen)).size).toBe(2)
  // A List's footer stands under the cell
  const footer = (await page.getByTestId("timer-list").getByText("The photo goes once it has been seen this long").boundingBox())!
  expect(footer.y).toBeGreaterThanOrEqual(look.box.y + look.box.height - 0.5)
})

// Steps too dense for a dot each (10,000 of them) keep Android's plain track, not a view per step (Codex on 0.182.0)
test("Android's stepped slider keeps the plain track when its steps are too many for a dot each", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const dense = page.getByTestId("dense-ticks")
  await dense.scrollIntoViewIfNeeded()
  await expect(dense).toBeVisible()
  await expect(dense.getByTestId("slider-step-dot")).toHaveCount(0)
  await expect(dense.getByTestId("slider-step-line")).toHaveCount(0)
  await expect(page.getByTestId("timer").getByTestId("slider-step-dot")).toHaveCount(5)
})

// Android's bottom bar's long menu, opened up and listed from its button, starts at its foot: Note 1 by the button, as
// iOS's (Codex on 0.182.0: it opened on the templates)
test("Android's long menu opened up starts at its foot, its first item by the button", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("bar-menus-open").click()
  await page.getByTestId("bar-menu-br").click()
  const menu = page.getByRole("menu", { name: "Compose" })
  await expect(menu).toBeVisible()
  await page.waitForTimeout(700)
  const panel = await menu.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
  const first = await menu.getByText("Note 1", { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
  expect(first.bottom).toBeLessThan(panel.bottom + 1)
  expect(first.top).toBeGreaterThan(panel.bottom - 80)
  await expect(menu.getByText("Note 1", { exact: true })).toBeInViewport()
  // Opened from the keyboard the focus goes to that first item, in view, not to the far end (Codex on 0.182.1)
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await page.keyboard.press("Shift")
  await page.getByTestId("bar-menu-br").focus()
  await page.keyboard.press("Enter")
  await expect(menu).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent ?? "")).toBe("Note 1")
  await expect(page.locator(":focus")).toBeInViewport()
})

// One vertical in every Android block (the owner's): a row's first thing on the text line, 20 in, its last thing and
// the dividers on the mirror line, 20 short of the card's end; an alert's words on the line too, and a dismissible
// card's close ending there, on its title's line or in the middle of a card of words alone
test("Android: one vertical in every block, its first things 20 in and its last things 20 short of the end", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "lists" })
  const card = (await page.getByTestId("list-general").boundingBox())!
  const general = await page.getByTestId("list-general").evaluate((root) => {
    const rect = root.getBoundingClientRect()
    const all = [...root.querySelectorAll<HTMLElement>("*")]
    // The tiles: 28 squares; the dividers: a hairline's height
    const tiles = all.filter((node) => Math.round(node.getBoundingClientRect().width) === 28 && Math.round(node.getBoundingClientRect().height) === 28).map((node) => node.getBoundingClientRect().left - rect.left)
    const dividers = all.filter((node) => node.getBoundingClientRect().height > 0 && node.getBoundingClientRect().height < 1.1 && node.getBoundingClientRect().width > 100).map((node) => rect.right - node.getBoundingClientRect().right)
    const value = [...root.querySelectorAll<HTMLElement>("*")].find((node) => node.textContent === "English" && !node.children.length)!.getBoundingClientRect()
    return { tiles, dividers, valueEnd: rect.right - value.right }
  })
  expect(general.tiles.length).toBeGreaterThan(2)
  for (const at of general.tiles) expect(at).toBeCloseTo(20, 0)
  // A divider under a row with no tile (Beta), and under the people to pick
  expect(general.dividers.length).toBeGreaterThan(0)
  for (const at of general.dividers) expect(at).toBeCloseTo(20, 0)
  const picked = await page.getByTestId("list-select").evaluate((root) => {
    const rect = root.getBoundingClientRect()
    return [...root.querySelectorAll<HTMLElement>("*")].filter((node) => node.getBoundingClientRect().height > 0 && node.getBoundingClientRect().height < 1.1 && node.getBoundingClientRect().width > 100).map((node) => rect.right - node.getBoundingClientRect().right)
  })
  expect(picked.length).toBeGreaterThan(2)
  for (const at of picked) expect(at).toBeCloseTo(20, 0)
  expect(general.valueEnd).toBeCloseTo(20, 0)
  const toggle = (await page.getByRole("switch").first().boundingBox())!
  expect(card.x + card.width - (toggle.x + toggle.width)).toBeCloseTo(20, 0)
  // A picture 20 in, the words 14 after it
  const photo = await page.getByTestId("row-photo").evaluate((row) => {
    const image = row.querySelector("img")!.getBoundingClientRect()
    return { start: image.left - row.getBoundingClientRect().left, width: image.width }
  })
  expect(photo.start).toBeCloseTo(20, 0)
  // An alert's words on the line, its close ending 20 short of the end: in the middle of a card of words alone, on the
  // title's line over a title
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  for (const id of ["alert-words-close", "lead-alert-symbol"]) {
    const alert = page.getByTestId(id)
    await alert.scrollIntoViewIfNeeded()
    const look = await alert.evaluate((root) => {
      const rect = root.getBoundingClientRect()
      const close = root.querySelector<HTMLElement>('[aria-label="Close"], [aria-label="Dismiss"], [role="button"]')!
      // Telegram's cross (msg_close), its lines' box
      const circle = close.querySelector("svg path")!.getBoundingClientRect()
      const words = [...root.querySelectorAll<HTMLElement>("*")].filter((node) => !node.children.length && (node.textContent ?? "").length > 8 && !node.closest("svg"))
      const first = words[0].getBoundingClientRect()
      return { wordsStart: first.left - rect.left, firstMiddle: first.top + Math.min(first.height, 24) / 2 - rect.top, closeEnd: rect.right - circle.right, closeMiddle: circle.top + circle.height / 2 - rect.top, middle: rect.height / 2 }
    })
    expect(look.closeEnd, id).toBeCloseTo(20, 0)
    if (id === "alert-words-close") {
      expect(look.wordsStart).toBeCloseTo(20, 0)
      expect(look.closeMiddle).toBeCloseTo(look.middle, 0)
    } else {
      // Its symbol 20 in is the lead pictures' test's (probes)
      expect(Math.abs(look.closeMiddle - look.firstMiddle)).toBeLessThan(2)
    }
  }
  // Every kind of row's divider ends there too: message rows beside plain ones (Codex on 0.183.0)
  await page.getByTestId("show-late-probes").click()
  await page.getByTestId("unread-later").scrollIntoViewIfNeeded()
  const mixed = await page.getByTestId("unread-later").evaluate((row) => {
    let card = row as HTMLElement
    while (card && getComputedStyle(card).borderTopLeftRadius !== "16px") card = card.parentElement as HTMLElement
    const rect = card.getBoundingClientRect()
    return [...card.querySelectorAll<HTMLElement>("*")].filter((node) => node.getBoundingClientRect().height > 0 && node.getBoundingClientRect().height < 1.1 && node.getBoundingClientRect().width > 100).map((node) => rect.right - node.getBoundingClientRect().right)
  })
  expect(mixed.length).toBeGreaterThan(3)
  for (const at of mixed) expect(at).toBeCloseTo(20, 0)
})

// Android's glass chip's menu arrow: Material's arrow_drop_down at 24 (10 by 5), about 0.9 of the Medium 15 label's
// capitals, as a maps app's filter chips; 8 after the label and 12 before the capsule's end (the owner's)
test("Android's glass chip draws its menu arrow at 24, its triangle 10 by 5, 8 after the label and 12 before the capsule's end", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  const chip = page.getByTestId("glass-lift")
  await chip.scrollIntoViewIfNeeded()
  const look = await chip.evaluate((node) => {
    const path = node.querySelector("svg path")!.getBoundingClientRect()
    // The capsule: the tallest layer inside the chip's touch target
    const capsule = [...node.querySelectorAll<HTMLElement>("*")].map((one) => one.getBoundingClientRect()).reduce((a, b) => (b.height > a.height ? b : a))
    const words = [...node.querySelectorAll<HTMLElement>("div, span")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === "All Cuisines")!.getBoundingClientRect()
    return { width: path.width, height: path.height, end: capsule.right - path.right, after: path.left - words.right, start: words.left - capsule.left, capsule: capsule.height, target: node.getBoundingClientRect().height }
  })
  // The larger arrow adds no height: the capsule stays the bar's 46 in its 48 target (Codex on 0.184.0)
  expect(look.capsule).toBeCloseTo(46, 0)
  expect(look.target).toBeCloseTo(48, 0)
  expect(look.width).toBeCloseTo(10, 0)
  expect(look.height).toBeCloseTo(5, 0)
  // 8 after the label and 12 before the end, no more than the label's 16 from the start (the owner's), as iOS's 6.7 and 11.7
  expect(look.after).toBeCloseTo(8, 0)
  expect(look.end).toBeCloseTo(12, 0)
  expect(look.start).toBeCloseTo(16, 0)
})

// A group off dims its addons with its value, each at 0.5: a button of the reader's own before a row's number (a
// phone's country) and a prefix or a unit, in a form's row and in a framed field alike (a teammate's)
for (const platform of ["android", "ios"] as const) {
  test(`a group off dims its addons with its value, at its 0.5 (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const seen = (testID: string) =>
      page.getByTestId(testID).evaluate((group) => {
        const opacity = (node: Element | null) => {
          let all = 1
          for (let at = node; at && at !== group.parentElement; at = at.parentElement) all *= Number(getComputedStyle(at).opacity)
          return Math.round(all * 100) / 100
        }
        const field = group.querySelector("input, textarea")
        const words = [...group.querySelectorAll<HTMLElement>("div, span")].filter((one) => one.childElementCount === 0 && /^(\+1|mobile|\$|@)$/.test((one.textContent ?? "").trim()))
        const call = group.querySelector('[aria-label="Call"]')
        return { field: opacity(field), words: words.map((one) => [one.textContent!.trim(), opacity(one)]), call: call ? opacity(call) : null }
      })
    await page.getByTestId("addon-off-row").scrollIntoViewIfNeeded()
    const row = await seen("addon-off-row")
    expect(row.field).toBe(0.5)
    expect(row.words).toEqual([["+1", 0.5], ["mobile", 0.5]])
    // The group's own button dims once, not again in its dimmed addon (Codex on 0.185.1)
    expect(row.call).toBe(0.5)
    const frame = await seen("addon-off-frame")
    expect(frame.field).toBe(0.5)
    expect(frame.words).toEqual([["$", 0.5]])
    // Android's soft field dims its words by their color, not its box: the prefix dims itself (Codex on 0.185.1)
    const soft = await seen("addon-off-soft")
    expect(soft.words).toEqual([["@", 0.5]])
  })
}

// Android: a lone checkbox a row keeps at its end (`controlPlacement="end"`) stands there as a radio does, the words at
// the text line 20 in; without it the checkbox leads the row (the owner's)
test("Android: a row's lone checkbox kept at the end stands on the end line, its words at the text line", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("person-rows").scrollIntoViewIfNeeded()
  const look = await page.getByTestId("row-check-end").evaluate((row) => {
    const at = row.getBoundingClientRect()
    const box = row.querySelector('[role="checkbox"]')!.getBoundingClientRect()
    const words = [...row.querySelectorAll<HTMLElement>("div, span")].find((one) => one.childElementCount === 0 && (one.textContent ?? "").trim() === "Pinned")!.getBoundingClientRect()
    return { boxStart: box.left - at.left, words: words.left - at.left, rowWidth: at.width }
  })
  expect(look.words).toBeCloseTo(20, 0)
  expect(look.boxStart).toBeGreaterThan(look.rowWidth / 2)
  const leads = await page.getByTestId("row-check-leads").evaluate((row) => row.querySelector('[role="checkbox"]')!.getBoundingClientRect().left - row.getBoundingClientRect().left)
  expect(leads).toBeLessThan(40)
})

// Android: a row led by a plain symbol sets its words 20 past the symbol's 24, at 64 as Telegram's Power saving cells
// (the owner's, over TextCell's 70), the divider starting with them; the symbol at the text line, 20 in
test("Android: a row's words stand 20 past its symbol, at 64, the divider with them", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("symbol-rows").scrollIntoViewIfNeeded()
  const look = await page.getByTestId("symbol-rows").evaluate((card) => {
    const start = card.getBoundingClientRect().left
    const row = card.querySelector<HTMLElement>('[data-testid="symbol-row"]')!
    const symbol = row.querySelector("svg")!.getBoundingClientRect()
    const words = [...row.querySelectorAll<HTMLElement>("*")].find((node) => node.childElementCount === 0 && node.textContent === "Notifications")!.getBoundingClientRect()
    const line = [...card.querySelectorAll<HTMLElement>("*")].find((node) => { const at = node.getBoundingClientRect(); return at.height > 0 && at.height < 1.1 && at.width > 100 })!.getBoundingClientRect()
    return { symbol: symbol.left - start, size: symbol.width, words: words.left - start, divider: line.left - start }
  })
  expect(look.symbol).toBeCloseTo(20, 0)
  expect(look.size).toBeCloseTo(24, 0)
  expect(look.words).toBeCloseTo(64, 0)
  expect(look.divider).toBeCloseTo(64, 0)
})

// Android: a radio at a row's end and a checkbox kept there share one middle, 30 short of the card's end (each 20
// across, ending on the end line 20 in), as every mark at a card's end (the owner's: one vertical; the ring stood 2
// further in)
test("Android: a row's radio and a checkbox at its end share one middle", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("mark-column").scrollIntoViewIfNeeded()
  const middles = await page.getByTestId("mark-column").evaluate((card) => {
    const end = card.getBoundingClientRect().right
    const ring = (id: string, role: string) => {
      const target = card.querySelector(`[data-testid="${id}"]`)!.querySelector<HTMLElement>(`[role="${role}"]`)!
      // The mark: the 20 box inside its 48 target
      const box = [...target.querySelectorAll<HTMLElement>("*")].find((node) => Math.round(node.getBoundingClientRect().width) === 20)!.getBoundingClientRect()
      return end - (box.left + box.width / 2)
    }
    return { radio: ring("mark-radio", "radio"), check: ring("mark-check", "checkbox") }
  })
  expect(middles.check).toBeCloseTo(30, 0)
  expect(middles.radio).toBeCloseTo(middles.check, 1)
})
