import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

const rect = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!
/** The field: the rounded box the text stands in. */
const field = (page: Page) =>
  page.getByTestId("chat-composer-input").evaluateHandle((input) => {
    let element = input as HTMLElement
    while (element.parentElement && getComputedStyle(element).borderTopLeftRadius === "0px") element = element.parentElement
    return element
  })
const fieldBox = async (page: Page) => {
  const handle = await field(page)
  return (await handle.asElement()!.boundingBox())!
}
const type = (page: Page, text: string) => page.getByTestId("chat-composer-input").fill(text)

/**
 * A messenger's composer measured at 3x: a glass circle of 40 and a glass field of 40, 6 apart, 26 from the screen's
 * sides without the keyboard, the text 12 in; the messenger's send button in the field, a 40×34 capsule 3 in from its
 * end and its foot, there once there is text. Google Messages: a field of 56 with the add inside it and the text at 49.5, the send
 * button a circle of 56 8 after it, 8 from the sides.
 */
test("iOS: a glass plus and field of 40, 6 apart and 26 in, the text 12 in; send 40×34 once there is text", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const root = await rect(page, "chat-composer")
  const add = await rect(page, "chat-composer-add")
  expect([Math.round(add.width), Math.round(add.height)]).toEqual([40, 40])
  expect(Math.abs(add.x - root.x - 26)).toBeLessThan(0.6)
  const box = await fieldBox(page)
  expect(Math.round(box.height)).toBe(40)
  expect(Math.abs(box.x - (add.x + add.width) - 6)).toBeLessThan(0.6)
  expect(Math.abs(root.x + root.width - (box.x + box.width) - 26)).toBeLessThan(0.6)
  const input = await rect(page, "chat-composer-input")
  expect(Math.abs(input.x - box.x - 12)).toBeLessThan(0.6)
  // No send while the field is empty
  await expect(page.getByTestId("chat-composer-send")).toHaveCount(0)
  await type(page, "Sounds good, see you there")
  // The page scrolls to the focused field, so the field is measured again with the send button
  const send = await rect(page, "chat-composer-send")
  const typed = await fieldBox(page)
  expect([Math.round(send.width), Math.round(send.height)]).toEqual([40, 34])
  expect(Math.abs(typed.x + typed.width - (send.x + send.width) - 3)).toBeLessThan(0.6)
  // 3 under it: the send button stays on the field's last line as the text runs on
  expect(Math.abs(typed.y + typed.height - (send.y + send.height) - 3)).toBeLessThan(0.6)
  await page.getByTestId("chat-composer-send").click()
  await expect(page.getByText("Sent: Sounds good, see you there")).toBeVisible()
  await expect(page.getByTestId("chat-composer-input")).toHaveValue("")
  await expect(page.getByTestId("chat-composer-send")).toHaveCount(0)
})

test("the field grows with its text, up to six lines, then scrolls", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await type(page, "one\ntwo")
  // Two lines of 21 and 9.5 over and under, as the messenger's
  await expect.poll(async () => Math.round((await fieldBox(page)).height)).toBe(61)
  await type(page, Array.from({ length: 10 }, (_, index) => `line ${index + 1}`).join("\n"))
  await expect.poll(async () => Math.round((await fieldBox(page)).height)).toBe(6 * 21 + 19)
})

test("a tap on the field reaches it: the copy that measures its lines lets touches through", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  // A click fails if another element takes the pointer at the field's middle
  await page.getByTestId("chat-composer-input").click({ timeout: 3000 })
  await expect(page.getByTestId("chat-composer-input")).toBeFocused()
})

test("the plus opens its menu", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-composer-add").click()
  await expect(page.getByRole("menuitem", { name: "Photos" })).toBeVisible()
  await page.getByRole("menuitem", { name: "Photos" }).click()
  await expect(page.getByText("Sent: Photos")).toBeVisible()
})

test("between its parts touches reach what is under the composer", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  expect(await page.getByTestId("chat-composer").evaluate((element) => getComputedStyle(element).pointerEvents)).toBe("none")
  expect(await page.getByTestId("chat-composer-add").evaluate((element) => getComputedStyle(element).pointerEvents)).not.toBe("none")
})

test("Android: iOS's structure in Telegram's sizes, a glass add circle of 44 6 before a glass field of 44 with corners of 22, 7 from the sides; the text from 16, a send circle of 36 4 in once there is text", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const root = await rect(page, "chat-composer")
  const box = await fieldBox(page)
  expect(Math.round(box.height)).toBe(44)
  const add = await rect(page, "chat-composer-add")
  expect([Math.round(add.width), Math.round(add.height)]).toEqual([44, 44])
  expect(Math.abs(add.x - root.x - 7)).toBeLessThan(0.6)
  expect(Math.abs(box.x - (add.x + add.width) - 6)).toBeLessThan(0.6)
  expect(Math.abs(root.x + root.width - (box.x + box.width) - 7)).toBeLessThan(0.6)
  const field = await page.getByTestId("chat-composer-input").evaluate((input) => {
    let element = input as HTMLElement
    while (element.parentElement && getComputedStyle(element).borderTopLeftRadius === "0px") element = element.parentElement
    const style = getComputedStyle(element)
    return { radius: style.borderTopLeftRadius, shadow: style.boxShadow, fill: style.backgroundColor }
  })
  const circle = await page.getByTestId("chat-composer-add").evaluate((element) => {
    const style = getComputedStyle(element)
    return { radius: style.borderTopLeftRadius, shadow: style.boxShadow, fill: style.backgroundColor }
  })
  // Both in the bar controls' glass: a see-through card, its rims and its shadow
  for (const glass of [field, circle]) {
    expect(glass.radius).toBe("22px")
    expect(glass.shadow).not.toBe("none")
    expect(glass.fill).toMatch(/^rgba\(.*, 0\.8\)$/)
  }
  // Empty: no send (as iOS's)
  await expect(page.getByTestId("chat-composer-send")).toHaveCount(0)
  const input = await rect(page, "chat-composer-input")
  expect(Math.abs(input.x - box.x - 16)).toBeLessThan(0.6)
  expect(await page.getByTestId("chat-composer-input").evaluate((element) => getComputedStyle(element).fontSize)).toBe("18px")
  // With text the add stays, as iOS's, and the send stands in the field's end
  await type(page, "Ok")
  await expect(page.getByTestId("chat-composer-add")).toBeVisible()
  // Measured again: the page may have moved as the field took the words
  const typed = await fieldBox(page)
  // Its touch a slot of 44 at the field's end (Codex on 0.164.0), the circle of 36 in it
  const slot = await rect(page, "chat-composer-send")
  expect([Math.round(slot.width), Math.round(slot.height)]).toEqual([44, 44])
  expect(Math.abs(typed.x + typed.width - (slot.x + slot.width))).toBeLessThan(0.6)
  const sendCircle = page.getByTestId("chat-composer-send").locator(":scope > div").first()
  const send = (await sendCircle.boundingBox())!
  expect([Math.round(send.width), Math.round(send.height)]).toEqual([36, 36])
  expect(Math.abs(typed.x + typed.width - (send.x + send.width) - 4)).toBeLessThan(0.6)
  expect(Math.abs(typed.y + typed.height - (send.y + send.height) - 4)).toBeLessThan(0.6)
  await expect(page.getByTestId("chat-composer-send")).toBeEnabled()
  // In the primary, its arrow in the on-primary
  const fill = await sendCircle.evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(fill).not.toBe("rgba(0, 0, 0, 0)")
  await page.getByTestId("chat-composer-send").click()
  await expect(page.getByText("Sent: Ok")).toBeVisible()
  // Sent, the field is empty again: no send
  await expect(page.getByTestId("chat-composer-add")).toBeVisible()
  await expect(page.getByTestId("chat-composer-send")).toHaveCount(0)
})

const voiceField = async (page: Page) => {
  const handle = await page.getByTestId("chat-voice-input").evaluateHandle((input) => {
    let element = input as HTMLElement
    while (element.parentElement && getComputedStyle(element).borderTopLeftRadius === "0px") element = element.parentElement
    return element
  })
  return (await handle.asElement()!.boundingBox())!
}

/** Read the painted send capsule beside its arrow, leaving the glyph and every material layer intact. */
async function paintedSend(page: Page) {
  const png = (await page.getByTestId("chat-voice-send").screenshot({ scale: "css", animations: "disabled" })).toString("base64")
  return page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement("canvas")
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const values = context.getImageData(Math.floor(image.width / 5) - 1, Math.floor(image.height / 2) - 1, 3, 3).data
    return [0, 1, 2].map((channel) => {
      let total = 0
      for (let index = channel; index < values.length; index += 4) total += values[index]
      return total / (values.length / 4)
    })
  }, png)
}

/**
 * A messenger's composer on iOS: a paperclip in the glass circle of the "+", a glass microphone circle of 40 after the
 * field while it is empty; with text the microphone goes and the field reaches the end, the send button in it, as the
 * messenger's.
 */
test("iOS: a paperclip and a microphone circle of 40 after the field; with text the field reaches the end, send in it", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-voice").scrollIntoViewIfNeeded()
  const root = await rect(page, "chat-voice")
  const add = page.getByTestId("chat-voice-add")
  await expect(add).toHaveAttribute("aria-label", "Attach")
  await expect(add.locator("svg")).toHaveCount(1)
  // Every icon of the composer at one size and stroke, --composer-icon-size (the kit's 20 on iOS): the paperclip, the
  // microphone and, with text, the arrow
  expect(await add.locator("svg").evaluate((element) => element.getBoundingClientRect().width)).toBe(20)
  expect(await page.getByTestId("chat-voice-voice").locator("svg").evaluate((element) => element.getBoundingClientRect().width)).toBe(20)
  const box = await voiceField(page)
  const voice = await rect(page, "chat-voice-voice")
  await expect(page.getByTestId("chat-voice-voice")).toHaveAttribute("aria-label", "Record Audio")
  expect([Math.round(voice.width), Math.round(voice.height)]).toEqual([40, 40])
  expect(Math.abs(voice.x - (box.x + box.width) - 6)).toBeLessThan(0.6)
  expect(Math.abs(root.x + root.width - (voice.x + voice.width) - 26)).toBeLessThan(0.6)
  await expect(page.getByTestId("chat-voice-send")).toHaveCount(0)
  await page.getByTestId("chat-voice-voice").click()
  await expect(page.getByText(/Voice: 1$/)).toBeVisible()
  // With text the microphone goes, the field reaches the end and the send stands in it: the accent, an arrow
  await page.getByTestId("chat-voice-input").fill("On my way")
  await expect(page.getByTestId("chat-voice-voice")).toHaveCount(0)
  await expect.poll(async () => Math.round(root.x + root.width - ((await voiceField(page)).x + (await voiceField(page)).width))).toBe(26)
  const send = await rect(page, "chat-voice-send")
  const typed = await voiceField(page)
  expect([Math.round(send.width), Math.round(send.height)]).toEqual([40, 34])
  expect(Math.abs(typed.x + typed.width - (send.x + send.width) - 3)).toBeLessThan(0.6)
  const painted = await paintedSend(page)
  // The visible accent may be painted by the button or its glass layers. A missing tint leaves the neutral field here.
  expect(painted[2] - painted[0], `send RGB ${painted}`).toBeGreaterThan(100)
  expect(painted[1] - painted[0], `send RGB ${painted}`).toBeGreaterThan(30)
  expect(await page.getByTestId("chat-voice-send").locator("svg").evaluate((element) => element.getBoundingClientRect().width)).toBe(20)
  await page.getByTestId("chat-voice-send").click()
  await expect(page.getByText(/Sent: On my way\./)).toBeVisible()
  await expect(page.getByTestId("chat-voice-voice")).toHaveCount(1)
})

test("Android: a glass microphone circle of 44 6 after the field while it is empty; with text it goes, the field reaching the end, the send in it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-voice").scrollIntoViewIfNeeded()
  const root = await rect(page, "chat-voice")
  const box = await voiceField(page)
  const voice = await rect(page, "chat-voice-voice")
  expect([Math.round(voice.width), Math.round(voice.height)]).toEqual([44, 44])
  expect(Math.abs(voice.x - (box.x + box.width) - 6)).toBeLessThan(0.6)
  expect(Math.abs(root.x + root.width - (voice.x + voice.width) - 7)).toBeLessThan(0.6)
  // In the glass, as the add's
  const container = await page.getByTestId("chat-voice-voice").evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(container).toMatch(/^rgba\(.*, 0\.8\)$/)
  // The add a circle of its own before the field
  const add = await rect(page, "chat-voice-add")
  expect([Math.round(box.x - (add.x + add.width)), Math.round(add.width)]).toEqual([6, 44])
  // Every icon at the kit's 24 on Android
  for (const id of ["chat-voice-add", "chat-voice-voice"]) {
    expect(await page.getByTestId(id).locator("svg").evaluate((element) => element.getBoundingClientRect().width)).toBe(24)
  }
  await page.getByTestId("chat-voice-voice").click()
  await expect(page.getByText(/Voice: 1$/)).toBeVisible()
  await page.getByTestId("chat-voice-input").fill("Ok")
  await expect(page.getByTestId("chat-voice-voice")).toHaveCount(0)
  await expect(page.getByTestId("chat-voice-add")).toBeVisible()
  // The field reaches the composer's end, the send in its end
  const typed = await voiceField(page)
  expect(Math.abs(root.x + root.width - (typed.x + typed.width) - 7)).toBeLessThan(0.6)
  const send = await rect(page, "chat-voice-send")
  expect(Math.abs(typed.x + typed.width - (send.x + send.width))).toBeLessThan(0.6)
  const primary = await page.getByTestId("chat-voice-send").locator(":scope > div").first().evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(primary).not.toBe(container)
  await page.getByTestId("chat-voice-send").click()
  await expect(page.getByText(/Sent: Ok\./)).toBeVisible()
})

/**
 * Over the phone's keyboard drawn in the browser (a probe): 8 from the sides and 8 over the keys; a press on its buttons
 * leaves the field its focus and the keys up (it took the focus as it began, the keys went and the composer moved from
 * under the pointer), its menu opens over the keys, and it goes down with them, never stopping over its place at rest
 * (it stood 22 over it for 200ms, then jumped down and 12 out).
 */
test("iOS: over the drawn keyboard a press keeps the keys up, the menu opens over them, the composer goes down with them", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("composer-keys-open").click()
  const input = page.getByTestId("composer-keys-input")
  await input.click()
  await expect(page.getByTestId("keyboard")).toBeVisible()
  await page.waitForTimeout(600)
  const keys = (await page.getByTestId("keyboard").boundingBox())!
  const root = page.getByTestId("composer-keys")
  const add = page.getByTestId("composer-keys-add")
  const at = (await add.boundingBox())!
  expect(await root.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("8px")
  expect(keys.y - (at.y + at.height)).toBeCloseTo(8, 0)
  // A press as a hand makes it, the button down a moment before it lets go
  const press = async (box: { x: number; y: number; width: number; height: number }) => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(120)
    await page.mouse.up()
  }
  await press(at)
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  await page.waitForTimeout(500)
  // The keys stay up under it and the menu stands over them, its foot on the button's
  await expect(page.getByTestId("keyboard")).toBeVisible()
  expect(((await page.getByTestId("keyboard").boundingBox())!).y).toBeCloseTo(keys.y, 0)
  const panel = (await menu.boundingBox())!
  expect(panel.y + panel.height).toBeCloseTo(at.y + at.height, 0)
  await page.getByRole("menuitem", { name: "Photos" }).click()
  await expect(page.getByTestId("composer-keys-said")).toHaveText("Chose: Photos")
  await expect(input).toBeFocused()
  await expect(page.getByTestId("keyboard")).toBeVisible()
  // The closing menu keeps its modal until its exit ends; the next gesture belongs to the composer underneath.
  await expect(menu).toHaveCount(0)
  // The microphone too
  await press((await page.getByTestId("composer-keys-voice").boundingBox())!)
  await expect(page.getByTestId("composer-keys-said")).toHaveText("Chose: Voice")
  await expect(input).toBeFocused()
  // Down with the keys: the button's place each frame, from the keys' going to their end
  const frames = await page.evaluate(async () => {
    const button = document.querySelector('[data-testid="composer-keys-add"]')!
    const field = document.querySelector('[data-testid="composer-keys-input"]') as HTMLElement
    const out: number[] = []
    field.blur()
    await new Promise<void>((done) => {
      const step = () => {
        out.push(button.getBoundingClientRect().y)
        if (out.length < 40) requestAnimationFrame(step)
        else done()
      }
      requestAnimationFrame(step)
    })
    return out
  })
  const rest = frames[frames.length - 1]
  // It reaches its place at rest without standing still over it on the way: from its first move on, never three
  // frames in one place before it is there
  const start = frames.findIndex((y) => y > frames[0] + 0.5)
  const reached = frames.findIndex((y) => Math.abs(y - rest) < 0.5)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(reached).toBeGreaterThan(start)
  for (let index = start + 2; index < reached; index++) expect(frames[index] - frames[index - 2]).toBeGreaterThan(0.1)
  expect(await root.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("26px")
})

/**
 * The keys going while the add's menu is open over them (the screen's focus gone elsewhere): the composer goes down
 * with them and the menu with its button, its foot on the button's again, never left over the keys' place.
 */
test("iOS: the add's menu follows its button down as the drawn keys go", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("composer-keys-open").click()
  const input = page.getByTestId("composer-keys-input")
  await input.click()
  await expect(page.getByTestId("keyboard")).toBeVisible()
  await page.waitForTimeout(600)
  const add = page.getByTestId("composer-keys-add")
  const at = (await add.boundingBox())!
  await add.click()
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  await page.waitForTimeout(500)
  // The focus leaves the menu for no field: the keys go
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await expect(page.getByTestId("keyboard")).toBeHidden()
  await page.waitForTimeout(800)
  const down = (await add.boundingBox())!
  expect(down.y - at.y).toBeGreaterThan(150)
  await expect(menu).toBeVisible()
  const panel = (await menu.boundingBox())!
  expect(panel.y + panel.height).toBeCloseTo(down.y + down.height, 0)
})

/**
 * The keys rising from rest and going: each frame the keys' top and the "+"'s foot. Once the keys reach the composer
 * it rides on them 8 over, in the same frame as they move; below its place at rest it stands, the keys under it.
 */
test("iOS: the composer rises with the drawn keys in the same frame, 8 over them all the way up and down", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("composer-keys-open").click()
  const add = page.getByTestId("composer-keys-add")
  await expect(add).toBeVisible()
  await page.waitForTimeout(300)
  const rest = await add.evaluate((element) => element.getBoundingClientRect().bottom)
  // Read as the composer moves: each time its window's style changes (its room over the keys), where the keys stand
  // then, before the frame is painted. The keys must already be there, not a frame behind
  const ride = (up: boolean) =>
    page.evaluate(async (up) => {
      const window = document.querySelector('[data-testid="composer-keys-window"]')!
      const button = document.querySelector('[data-testid="composer-keys-add"]')!
      const input = document.querySelector('[data-testid="composer-keys-input"]') as HTMLElement
      const out: { keys: number; add: number }[] = []
      const watch = new MutationObserver(() => {
        const keys = document.querySelector('[data-testid="keyboard"]')
        if (keys) out.push({ keys: keys.getBoundingClientRect().y, add: button.getBoundingClientRect().bottom })
      })
      watch.observe(window, { attributes: true, subtree: true, attributeFilter: ["style"] })
      if (up) input.focus()
      else input.blur()
      await new Promise((done) => setTimeout(done, 800))
      watch.disconnect()
      return out
    }, up)
  const height = page.viewportSize()!.height
  for (const up of [true, false]) {
    const frames = (await ride(up)).filter((frame) => frame.keys < height - 1)
    const riding = frames.filter((frame) => frame.add < rest - 0.5)
    expect(riding.length).toBeGreaterThan(5)
    for (const frame of riding) expect(Math.abs(frame.keys - frame.add - 8)).toBeLessThan(1)
    // Never over the keys, nor left behind above them on the way
    for (const frame of frames) expect(frame.keys - frame.add).toBeGreaterThan(7)
    await page.waitForTimeout(300)
  }
})

test("the app holds the \"+\"'s menu: opens it, a choice closes it, and a press on the \"+\" tells it (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "composer" })
  const state = page.getByTestId("composer-menu-state")
  await expect(state).toHaveText("Closed, chose None")
  await page.getByTestId("composer-menu-open").click()
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  await expect(state).toHaveText("Open, chose None")
  await page.getByRole("menuitem", { name: "Photos" }).click()
  await expect(menu).toHaveCount(0)
  await expect(state).toHaveText("Closed, chose Photos")
  await page.getByTestId("composer-menu-add").click()
  await expect(menu).toBeVisible()
  await expect(state).toHaveText("Open, chose Photos")
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await expect(state).toHaveText("Closed, chose Photos")
})

/**
 * The add stays over a draft on Android, as iOS's: the app opens its menu over a draft (Codex on 0.178.0), and a press
 * on it opens it; the menu, opened up from the add, lists its first item nearest it, as iOS's.
 */
test("Android: over a draft the app opens the add's menu, the add staying; opened up, its first item nearest the add", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "composer" })
  const state = page.getByTestId("composer-menu-state")
  const add = page.getByTestId("composer-menu-add")
  await expect(add).toBeVisible()
  await page.getByTestId("composer-menu").getByRole("textbox").fill("A draft")
  await expect(add).toBeVisible()
  await page.getByTestId("composer-menu-open").click()
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  await expect(state).toHaveText("Open, chose None")
  await page.getByRole("menuitem", { name: "Photos" }).click()
  await expect(menu).toHaveCount(0)
  await expect(state).toHaveText("Closed, chose Photos")
  await page.getByTestId("composer-menu").getByRole("textbox").fill("")
  await expect(menu).toHaveCount(0)
  // At the screen's foot the menu opens up from the add: the window ends 24 under it
  const at = (await add.boundingBox())!
  await page.setViewportSize({ width: page.viewportSize()!.width, height: Math.ceil(at.y + at.height + 24) })
  await add.click()
  await expect(menu).toBeVisible()
  await expect(state).toHaveText("Open, chose Photos")
  // Opened up from the add, Camera (the first) stands nearest it, under Photos
  const button = (await add.boundingBox())!
  await expect.poll(async () => (await menu.boundingBox())!.y < button.y).toBe(true)
  const camera = (await page.getByRole("menuitem", { name: "Camera" }).boundingBox())!
  const photos = (await page.getByRole("menuitem", { name: "Photos" }).boundingBox())!
  expect(camera.y).toBeGreaterThan(photos.y)
})

test("Android: the field takes a brand's fill from --composer-field-background, Material's surface container without it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "composer" })
  const fill = (id: string) =>
    page.getByTestId(id).evaluate((root) => {
      const input = root.querySelector("textarea, input")!
      let element = input as HTMLElement
      while (element.parentElement && getComputedStyle(element).borderTopLeftRadius === "0px") element = element.parentElement
      return getComputedStyle(element).backgroundColor
    })
  const own = await fill("composer-menu")
  const branded = await fill("composer-filled")
  expect(branded).not.toBe(own)
})

for (const platform of ["ios", "android"] as const) {
  test(`a brand's reactions: the reader's capsule and count from --message-reaction-selected-*, others' from --message-reaction-* (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "composer" })
    // The capsule's fill (the first box with one, from the reaction down) and its count's color
    const colors = (id: string) =>
      page.getByTestId(id).evaluate((root) => {
        let fill = ""
        for (const element of [root, ...root.querySelectorAll("*")] as HTMLElement[]) {
          const color = getComputedStyle(element).backgroundColor
          if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") {
            fill = color
            break
          }
        }
        const count = [...root.querySelectorAll("*")].find((element) => /^\d+$/.test(element.textContent ?? "") && element.children.length === 0) as HTMLElement
        return { fill, ink: getComputedStyle(count).color }
      })
    expect(await colors("reaction-brand-mine")).toEqual({ fill: "rgb(217, 220, 247)", ink: "rgb(27, 35, 102)" })
    expect(await colors("reaction-brand-other")).toEqual({ fill: "rgb(238, 240, 251)", ink: "rgb(57, 74, 203)" })
    // In the reader's own bubble a brand colors (the brand's capsule its bubble's color), the reactions keep to the
    // bubble: the reader's in its words' white, its count cut out to the bubble, the others' white at 10% over it
    expect(await colors("reaction-own-mine")).toEqual({ fill: "rgb(255, 255, 255)", ink: "rgb(57, 74, 203)" })
    expect(await colors("reaction-own-other")).toEqual({ fill: "rgb(77, 92, 208)", ink: "rgb(255, 255, 255)" })
    // Without the tokens, the accent's capsule as before
    const accent = await colors("reaction-default-mine")
    expect(accent.fill).not.toBe("rgb(217, 220, 247)")
    expect(accent.ink).not.toBe("rgb(27, 35, 102)")
  })
}

/** The room's field: the rounded box its text stands in. */
const roomField = async (page: Page) => {
  const handle = await page.getByTestId("room-composer-input").evaluateHandle((input) => {
    let element = input as HTMLElement
    while (element.parentElement && getComputedStyle(element).borderTopLeftRadius === "0px") element = element.parentElement
    return element
  })
  return (await handle.asElement()!.boundingBox())!
}

/** Scrolls the room's transcript up from its end by `by`, as a reader going back would. */
const scrollUp = (page: Page, by: number) =>
  page.getByTestId("room-transcript").evaluate((element, distance) => {
    element.scrollTop = element.scrollHeight - element.clientHeight - distance
    element.dispatchEvent(new Event("scroll"))
  }, by)
const fromEnd = (page: Page) => page.getByTestId("room-transcript").evaluate((element) => Math.round(element.scrollHeight - element.clientHeight - element.scrollTop))

/**
 * Scrolled back from its end, a conversation offers a way back down, as the messenger's: a glass circle of 40 with a
 * chevron down, its end in line with the microphone's and 12 over the composer's row; a press takes the transcript to
 * its end and the button fades away. On Android a tonal circle of 40. The messages come in meanwhile are counted on
 * it, the messenger's unread badge centered over it, its top 7 over the button's (Material's at its top end corner on Android), and read
 * after its name.
 */
for (const platform of ["ios", "android"] as const) {
  test(`${platform}: scrolled back, a round button over the composer takes the transcript to its end and goes`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "room" })
    const button = page.getByTestId("room-composer-scroll")
    // The room opens at its unread messages, scrolled back: the button counts those not yet seen and takes the
    // transcript to its end
    await expect(button).toBeVisible()
    await expect.poll(async () => Number(await page.getByTestId("room-composer-scroll-count").textContent()), { timeout: 3000 }).toBeGreaterThan(3)
    await button.click()
    await expect.poll(() => fromEnd(page), { timeout: 3000 }).toBeLessThan(2)
    await expect(button).toHaveCount(0, { timeout: 3000 })
    await scrollUp(page, 600)
    await expect(button).toBeVisible()
    // It grows in from 0.8 as it fades in
    await expect.poll(async () => Math.round((await button.boundingBox())!.width), { timeout: 3000 }).toBe(40)
    const box = (await button.boundingBox())!
    const voice = await rect(page, "room-composer-voice")
    const row = await roomField(page)
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([40, 40])
    expect(Math.abs(box.x + box.width - (voice.x + voice.width))).toBeLessThan(1)
    if (platform === "ios") expect(Math.abs(row.y - (box.y + box.height) - 12)).toBeLessThan(1)
    else expect(row.y - (box.y + box.height)).toBeGreaterThan(0)
    expect(await button.evaluate((element) => element.textContent?.trim() ?? "")).toBe("")
    // A message comes in every 2 seconds while scrolled back (the Room's)
    const count = page.getByTestId("room-composer-scroll-count")
    await expect(count).toHaveText("1", { timeout: 4000 })
    await expect(button).toHaveAccessibleName("Scroll to the End, 1")
    await expect(count).toHaveAttribute("aria-hidden", "true")
    const badge = (await count.locator("div").first().boundingBox())!
    if (platform === "ios") {
      expect(Math.abs(badge.x + badge.width / 2 - (box.x + box.width / 2))).toBeLessThan(1)
      // The messenger's: its top 7 over the button's
      expect(Math.abs(badge.y - (box.y - 7))).toBeLessThan(1)
    } else {
      expect(Math.abs(badge.y - (box.y - 4))).toBeLessThan(1)
      expect(Math.abs(badge.x + badge.width - (box.x + box.width + 4))).toBeLessThan(1)
    }
    await button.click()
    await expect.poll(() => fromEnd(page), { timeout: 3000 }).toBeLessThan(2)
    await expect(button).toHaveCount(0, { timeout: 3000 })
  })

  test(`${platform}: a long count on the button down is shortened as the messenger's and keeps its digits`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    const button = page.getByTestId("probe-count-scroll")
    await button.scrollIntoViewIfNeeded()
    await expect(button).toHaveAccessibleName("Scroll to the End, 12345")
    const count = page.getByTestId("probe-count-scroll-count")
    await expect(count).toHaveText("12K")
    await expect.poll(async () => Math.round((await button.boundingBox())!.width), { timeout: 3000 }).toBe(40)
    const box = (await button.boundingBox())!
    const badge = (await count.locator("div").first().boundingBox())!
    // Its words whole, not cut to an ellipsis
    const cut = await count.evaluate((element) => [...element.querySelectorAll("div")].some((each) => each.scrollWidth > each.clientWidth + 0.5))
    expect(cut).toBe(false)
    if (platform === "ios") expect(Math.abs(badge.x + badge.width / 2 - (box.x + box.width / 2))).toBeLessThan(1)
    else expect(Math.abs(badge.x + badge.width - (box.x + box.width + 4))).toBeLessThan(1)
  })

  test(`${platform}: the Room keeps its messages in the order they came, the others' after the reader's own`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "room" })
    const input = page.getByTestId("room-composer-input")
    await input.click()
    await input.fill("Mine first")
    await page.getByTestId("room-composer-send").click()
    await input.blur()
    await expect(page.getByTestId("room-transcript")).toContainText("Mine first")
    await expect.poll(() => fromEnd(page), { timeout: 3000 }).toBeLessThan(2)
    await page.waitForTimeout(100)
    await scrollUp(page, 600)
    await expect(page.getByTestId("room-composer-scroll-count")).toHaveText("1", { timeout: 4000 })
    // The one that came after it stands after it, the transcript's last, another's
    const last = await page.getByTestId("room-transcript").evaluate((element) => [...(element.firstElementChild?.children ?? [])].slice(-2).map((each) => each.textContent ?? ""))
    expect(last[0]).toContain("Mine first")
    expect(last[1]).not.toContain("Mine first")
    expect(last[1]).toMatch(/(Mia Chen|Leo Brandt|Nora Kim|Sam Reyes)?.+09:5\d/)
  })
}

/**
 * A group as the messenger draws it: a run of one author's messages 2 apart, the author's name in their color over
 * the run's first and their picture by its last only; the days in pills; and the unread band over the first message
 * not yet read, at the top under the bar as the room opens, where it stays while others come in.
 */
test("ios: the Room draws its authors' runs, opens at its unread band and keeps the band where it was", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "room" })
  const message = (text: string) => page.locator('[data-testid^="room-message-"]').filter({ hasText: text }).first()
  const first = message("I'll take one")
  const second = message("Can I bring my sister")
  const [a, b] = [(await first.boundingBox())!, (await second.boundingBox())!]
  expect(Math.abs(b.y - (a.y + a.height) - 2)).toBeLessThan(0.6)
  await expect(first).toContainText("Mia Chen")
  await expect(second).not.toContainText("Mia Chen")
  expect(await first.locator("img").count()).toBe(0)
  expect(await second.locator("img").count()).toBeGreaterThan(0)
  // The name in the author's color, not the text's
  const [name, text] = await first.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const texts: Text[] = []
    while (walker.nextNode()) texts.push(walker.currentNode as Text)
    const color = (words: string) => getComputedStyle(texts.find((each) => each.data.includes(words))!.parentElement!).color
    return [color("Mia Chen"), color("I'll take one")]
  })
  expect(name).not.toBe(text)
  await expect(page.getByRole("heading", { name: "Yesterday" })).toHaveCount(1)
  await expect(page.getByRole("heading", { name: "Today" })).toHaveCount(1)
  // The band at the top, as the messenger scrolls its item to the list's top inset: the item at the bar's foot (the
  // transcript's top padding, less the 8 over its first message) and the band 6 into it
  const band = page.getByTestId("room-unread")
  const top = await page.getByTestId("room-transcript").evaluate((element) => {
    const content = element.firstElementChild as HTMLElement
    return element.getBoundingClientRect().top + parseFloat(getComputedStyle(content).paddingTop) - 8 + 6
  })
  await expect.poll(async () => Math.abs((await band.boundingBox())!.y - top), { timeout: 3000 }).toBeLessThan(0.6)
  // Others come in: counted on the button, and the band stays where it was
  const count = page.getByTestId("room-composer-scroll-count")
  const before = Number(await count.textContent())
  await expect.poll(async () => Number(await count.textContent()), { timeout: 5000 }).toBeGreaterThan(before)
  expect(Math.abs((await band.boundingBox())!.y - top)).toBeLessThan(0.6)
  await expect(page.getByTestId("room-unread")).toHaveCount(1)
})

/** By night the Room's wallpaper darkens and the others' bubbles keep the kit's dark color, their words light on it. */
test("ios: the Room by night keeps others' words readable on their bubbles", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "room" })
  const colors = await page.locator('[data-testid^="room-message-"]').filter({ hasText: "I'll take one" }).first().evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let words: Element | null = null
    while (walker.nextNode()) if ((walker.currentNode as Text).data.includes("I'll take one")) words = walker.currentNode.parentElement
    let fill: Element | null = words
    while (fill && getComputedStyle(fill).backgroundColor === "rgba(0, 0, 0, 0)") fill = fill.parentElement
    return [getComputedStyle(words!).color, fill ? getComputedStyle(fill).backgroundColor : ""]
  })
  const light = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number).reduce((a, b) => a + b, 0) / 3
  expect(light(colors[0]) - light(colors[1])).toBeGreaterThan(120)
})

/**
 * The messenger's pinned message under the bar, in a row of it: a glass capsule 50 tall, 10 under the bar's
 * controls, the stripe a segment for each pinned message (the one shown solid), the title over the words, the list
 * button a box of 24 at 18 from the end. A press shows the one pinned before it, and the bar's room takes it in.
 */
test("ios: the Room's pinned message stands under its bar, and a press shows the one pinned before it", async ({ page }) => {
  // A wide phone, where the bar's own margin would be 20: the Room's bar keeps the messenger's 16
  await page.setViewportSize({ width: 430, height: 932 })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "room" })
  const pinned = page.getByTestId("room-pinned")
  const box = (await pinned.boundingBox())!
  const back = (await page.getByTestId("room-back").boundingBox())!
  expect(box.height).toBeCloseTo(50, 0)
  expect(box.y - (back.y + back.height)).toBeCloseTo(10, 0)
  expect([Math.round(back.x), Math.round(box.x), Math.round(box.width)]).toEqual([16, 16, 430 - 32])
  const list = (await page.getByTestId("room-pinned-list").boundingBox())!
  expect([Math.round(list.width), Math.round(box.x + box.width - (list.x + list.width)), Math.round(list.y - box.y)]).toEqual([24, 18, 13])
  await expect(page.getByTestId("room-pinned-list")).toHaveAccessibleName("All Pinned Messages")
  // Three segments, the last (the latest pinned) solid
  const segments = () => pinned.evaluate((element) => [...element.querySelectorAll("rect")].map((rect) => `${Math.round(Number(rect.getAttribute("y")))}:${rect.getAttribute("fill")?.endsWith("shown)") ? "shown" : "other"}`))
  expect(await segments()).toEqual(["7:other", "20:other", "32:shown"])
  await expect(page.getByTestId("room-pinned-message")).toHaveAccessibleName("Pinned Message, Leaving at 8 from the station")
  await page.getByTestId("room-pinned-message").click()
  await expect(page.getByTestId("room-pinned-message")).toHaveAccessibleName(/^Pinned Message #2, Bring cash/)
  expect(await segments()).toEqual(["7:other", "20:shown", "32:other"])
  // The bar's room takes the capsule in: the transcript's content starts under it
  const pad = await page.getByTestId("room-transcript").evaluate((element) => parseFloat(getComputedStyle(element.firstElementChild as HTMLElement).paddingTop))
  expect(pad - 8).toBeCloseTo(box.y + box.height + 10, 0)
})

test("android: a floating composer's circles and field stand over the transcript, no fill of the screen under its row", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "room" })
  const fill = await page.getByTestId("room-composer").evaluate((root) => {
    const box = root.getBoundingClientRect()
    const layer = Array.from(root.children).find((child) => {
      const style = getComputedStyle(child)
      const own = child.getBoundingClientRect()
      return style.position === "absolute" && Math.abs(own.top - box.top) < 1 && Math.abs(own.height - box.height) < 1 && style.backgroundColor !== "rgba(0, 0, 0, 0)"
    })
    return layer ? getComputedStyle(layer).backgroundColor : null
  })
  expect(fill).toBeNull()
})

/**
 * In a phone's browser the keys shrink the visual viewport and Safari pans the page up to the field. A floating
 * composer stands over the keys itself: on the visible foot, 8 in and 8 over it as over a phone's own keyboard, the
 * page put back where it was, and the canvas filling the page on under the browser's own bars, nothing of the
 * transcript under it. Chromium's viewport is a stand-in here, its height set as Safari's keys set it.
 */
test("iOS in a phone's browser: the floating composer stands 8 over the keys, 8 in, the canvas under it to the page's foot", async ({ page }) => {
  await page.addInitScript(() => {
    const target = new EventTarget()
    const state = { height: 0, offsetTop: 0 }
    const view = Object.assign(target, { scale: 1, width: 0, offsetLeft: 0, pageLeft: 0, pageTop: 0 })
    Object.defineProperty(view, "height", { get: () => state.height || document.documentElement.clientHeight })
    Object.defineProperty(view, "offsetTop", { get: () => state.offsetTop })
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => view })
    ;(window as unknown as { keys: (height: number) => void }).keys = (height: number) => {
      state.height = height
      view.dispatchEvent(new Event("resize"))
    }
  })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "room" })
  const page_ = await page.evaluate(() => document.documentElement.clientHeight)
  const input = page.getByTestId("room-composer-input")
  const resting = await roomField(page)
  // Its gap over the screen's foot without the keys
  const rest = page_ - Math.round(resting.y + resting.height)
  await input.focus()
  const visible = page_ - 330
  await page.evaluate((height) => (window as unknown as { keys: (height: number) => void }).keys(height), visible)
  const field = () => roomField(page)
  await expect.poll(async () => Math.round((await field()).y + (await field()).height), { timeout: 3000 }).toBe(visible - 8)
  const add = await rect(page, "room-composer-add")
  expect(Math.abs(add.x - 8)).toBeLessThan(0.6)
  // The canvas from the composer's foot down to the page's
  const under = await page.getByTestId("room-composer").evaluate((root) => {
    const box = root.getBoundingClientRect()
    const layer = Array.from(root.children).find((child) => Math.abs(child.getBoundingClientRect().top - box.bottom) < 1 && getComputedStyle(child).position === "absolute")
    if (!layer) return null
    const own = layer.getBoundingClientRect()
    return { top: Math.round(own.top), bottom: Math.round(own.bottom), color: getComputedStyle(layer).backgroundColor }
  })
  const canvas = await page.getByTestId("room").evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(under).toEqual({ top: visible, bottom: page_, color: canvas })
  // A container that ends above the page's foot (a docs stage, a screen sized to the visible window): the keys reach
  // over it by less, and the composer still stands 8 over them; one that ends over them leaves it where it is
  const end = async (short: number) => {
    await page.getByTestId("screen-room").evaluate((element, height) => {
      ;(element as HTMLElement).style.flex = "none"
      ;(element as HTMLElement).style.height = `${height}px`
    }, page_ - short)
    await page.evaluate((height) => (window as unknown as { keys: (height: number) => void }).keys(height), visible)
  }
  await end(200)
  await expect.poll(async () => Math.round((await field()).y + (await field()).height), { timeout: 3000 }).toBe(visible - 8)
  await end(400)
  await expect.poll(async () => Math.round((await field()).y + (await field()).height), { timeout: 3000 }).toBe(page_ - 400 - 8)
  // One taller than the window, in a page that scrolls: scrolled with the keys up, it stays 8 over them
  await end(-300)
  await expect.poll(async () => Math.round((await field()).y + (await field()).height), { timeout: 3000 }).toBe(visible - 8)
  await page.evaluate(() => window.scrollTo(0, 200))
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 3000 }).toBe(200)
  await expect.poll(async () => Math.round((await field()).y + (await field()).height), { timeout: 3000 }).toBe(visible - 8)
  await page.evaluate(() => window.scrollTo(0, 0))
  await end(400)
  // The keys go: the composer goes back down with no lift
  await input.blur()
  await page.evaluate(() => (window as unknown as { keys: (height: number) => void }).keys(0))
  await expect.poll(async () => Math.round((await field()).y + (await field()).height), { timeout: 3000 }).toBe(page_ - 400 - rest)
})

test("the room fills the window, and its back button returns to the gallery's screen it came from", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("screen-tab-room").click()
  await expect(page.getByTestId("screen-room")).toBeVisible()
  await expect(page.getByTestId("gallery")).toHaveCount(0)
  await page.getByTestId("room-back").click()
  await expect(page.getByTestId("screen-chat")).toBeVisible()
})

/**
 * A message held while the field types (or with no field taking the keys): the menu leaves the keys up; its bar's plus
 * brings the sheet of every emoji up in the keys' place (the field lets the focus go and the keys go down, as iOS's
 * emoji keys take the text keys' place), and the sheet stands where it will stand over the keys its search brings up:
 * they rise under it, the sheet and the bar staying, the search and the first rows over them.
 */
for (const platform of ["ios", "android"] as const) {
  for (const typing of [true, false]) {
    test(`a held message's sheet of emoji takes the keys' place, and stands still as its search brings them up (${platform}${typing ? ", typing" : ""})`, async ({ page }) => {
      await openGallery(page, { platform, scheme: "light", screen: "probes" })
      await page.getByTestId("composer-keys-open").click()
      const input = page.getByTestId("composer-keys-input")
      if (typing) {
        await input.click()
        await expect(page.getByTestId("keyboard")).toBeVisible()
        await page.waitForTimeout(600)
      }
      await page.getByTestId("composer-keys-message-bubble").click({ button: "right" })
      const bar = page.getByTestId("composer-keys-message-reactions")
      await expect(bar).toBeVisible()
      await page.waitForTimeout(500)
      // The keys stay up under the menu, the field keeping its focus
      if (typing) {
        await expect(page.getByTestId("keyboard")).toBeVisible()
        await expect(input).toBeFocused()
      }
      await page.getByTestId("composer-keys-more").click()
      const sheet = page.getByTestId("composer-keys-message-reactions-sheet")
      await expect(sheet).toBeVisible()
      // The field lets the focus go: the keys go down
      await expect(input).not.toBeFocused()
      await expect(page.getByTestId("keyboard")).toBeHidden()
      await page.waitForTimeout(800)
      const before = { sheet: (await sheet.boundingBox())!, bar: (await bar.boundingBox())! }
      // Its search brings the keys up under it: the sheet and the bar stay where they stood
      const search = page.getByTestId("composer-keys-emoji-field")
      await search.click()
      await expect(page.getByTestId("keyboard")).toBeVisible()
      await page.waitForTimeout(800)
      const after = { sheet: (await sheet.boundingBox())!, bar: (await bar.boundingBox())! }
      expect(after.sheet.y).toBeCloseTo(before.sheet.y, 0)
      expect(after.bar.y).toBeCloseTo(before.bar.y, 0)
      // The keys cover the grid's foot alone: the search and a heading and its first row over them
      const keys = (await page.getByTestId("keyboard").boundingBox())!
      const field = (await search.boundingBox())!
      const first = (await page.getByTestId("composer-keys-emoji-grid").getByRole("button").first().boundingBox())!
      expect(keys.y).toBeGreaterThan(field.y + field.height)
      expect(keys.y).toBeGreaterThan(first.y + first.height)
      // A pick reacts and closes, the keys going with the sheet
      await page.getByTestId("composer-keys-emoji-grid").getByRole("button").first().click()
      await expect(page.getByTestId("composer-keys-said")).not.toHaveText("Chose: None")
      await expect(sheet).toHaveCount(0)
    })
  }
}
