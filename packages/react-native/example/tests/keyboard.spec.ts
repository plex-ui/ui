import { expect, test, type Page } from "@playwright/test"
import native from "./keyboard-native.json"
import languageFrames from "./keyboard-languages.json"
import { openGallery } from "./gallery"

// The drawn keyboard against the native ones: every key's frame within 1pt of the iOS 26.2 simulator's (iPhone 17 Pro,
// 402pt) and the Pixel 9 emulator's Gboard (411.43dp), measured from their screenshots; Gboard's mic, a filled circle
// at the end of its row of tools, counts as a key
type Frame = { x: number; y: number; w: number; h: number }
type Native = { device: { width: number; height: number }; layouts: Record<string, { height: number; keys: Frame[] }> }

const CASES = {
  ios: [
    ["Name", "default"],
    ["Email", "email"],
    ["Website", "url"],
    ["Search", "web"],
    ["Code", "number"],
    ["Amount", "decimal"],
    ["Phone", "phone"],
  ],
  android: [
    ["Name", "text"],
    ["Email", "email"],
    ["Website", "url"],
    ["Password", "password"],
    ["Code", "number"],
    ["Amount", "decimal"],
    ["Phone", "phone"],
  ],
} as const

// iOS's phone pad stands 1.67 from the simulator's left edge and 7.33 from its right; the drawn one keeps its keys'
// sizes and gaps and stands in the middle, as far from both edges
const IOS_PADS = new Set(["number", "decimal", "phone"])
function centred(keys: Frame[], width: number): Frame[] {
  const left = Math.min(...keys.map((key) => key.x))
  const right = width - Math.max(...keys.map((key) => key.x + key.w))
  return keys.map((key) => ({ ...key, x: key.x + (right - left) / 2 }))
}

async function drawnKeys(page: Page) {
  return page.getByTestId("keyboard").evaluate((panel) => {
    const box = panel.getBoundingClientRect()
    const keys = Array.from(panel.querySelectorAll<HTMLElement>("[data-testid^='keyboard-']"))
      .filter((key) => {
        const fill = getComputedStyle(key).backgroundColor
        return fill !== "rgba(0, 0, 0, 0)" && fill !== "transparent" && !key.dataset.testid!.startsWith("keyboard-divider")
      })
      .map((key) => {
        const rect = key.getBoundingClientRect()
        return { x: rect.left - box.left, y: rect.top - box.top, w: rect.width, h: rect.height }
      })
    return { height: box.height, bottom: window.innerHeight - box.bottom, keys }
  })
}

for (const platform of ["ios", "android"] as const) {
  const reference = native[platform] as Native
  for (const [label, layout] of CASES[platform]) {
    test(`the drawn keyboard matches the native one: ${platform} ${layout}`, async ({ page }) => {
      await page.setViewportSize({ width: Math.round(reference.device.width), height: Math.round(reference.device.height) })
      await openGallery(page, { platform, scheme: "light", screen: "keyboard" })
      await expect(page.getByTestId("keyboard")).toHaveCount(0)
      await page.getByLabel(label, { exact: true }).focus()
      await expect(page.getByTestId("keyboard")).toBeVisible()
      // Up once it has slid in
      await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
      const drawn = await drawnKeys(page)
      const expected = reference.layouts[layout]
      const keys = platform === "ios" && IOS_PADS.has(layout) ? centred(expected.keys, reference.device.width) : expected.keys
      expect(drawn.bottom).toBe(0)
      expect(Math.abs(drawn.height - expected.height)).toBeLessThanOrEqual(1)
      expect(drawn.keys).toHaveLength(keys.length)
      const off = keys.flatMap((key) => {
        const mine = drawn.keys.reduce((best, k) => (Math.hypot(k.x - key.x, k.y - key.y) < Math.hypot(best.x - key.x, best.y - key.y) ? k : best))
        const distance = Math.max(Math.abs(mine.x - key.x), Math.abs(mine.y - key.y), Math.abs(mine.w - key.w), Math.abs(mine.h - key.h))
        return distance > 1 ? [`native ${JSON.stringify(key)} drawn ${JSON.stringify(mine)}`] : []
      })
      expect(off).toEqual([])
    })
  }
}

test("the keyboard follows focus: it goes on blur, stays from field to field, and skips a field that opens none", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "keyboard" })
  const keyboard = page.getByTestId("keyboard")
  await page.getByLabel("Name", { exact: true }).focus()
  await expect(keyboard).toBeVisible()
  // On the page's body, over the app and its modals' layers
  expect(await keyboard.evaluate((panel) => panel.parentElement?.parentElement === document.body)).toBe(true)
  // Capitals at the start of an empty, auto-capitalizing field; lower case once a word is typed
  await expect(page.getByTestId("keyboard-key-q")).toHaveText("Q")
  await page.keyboard.type("hello")
  await expect(page.getByTestId("keyboard-key-q")).toHaveText("q")
  // A press on the keyboard keeps the field's focus
  await page.getByTestId("keyboard-key-w").click()
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused()
  await page.getByLabel("Email", { exact: true }).focus()
  await expect(page.getByTestId("keyboard-key-at")).toBeVisible()
  await expect(page.getByTestId("keyboard-key-q")).toHaveText("q")
  await page.getByLabel("No keyboard", { exact: true }).focus()
  await expect(keyboard).toHaveCount(0)
  await page.getByLabel("Code", { exact: true }).focus()
  await expect(page.getByTestId("keyboard-key-0")).toBeVisible()
  await page.getByLabel("Code", { exact: true }).blur()
  await expect(keyboard).toHaveCount(0)
})

/** How far the keyboard's top stands over the window's bottom, every frame */
async function recordRise(page: Page) {
  await page.evaluate(() => {
    const view = window as unknown as { rise: (number | null)[] }
    view.rise = []
    const tick = () => {
      const panel = document.querySelector("[data-testid='keyboard']")
      view.rise.push(panel ? Math.round((window.innerHeight - panel.getBoundingClientRect().top) * 10) / 10 : null)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  return () => page.evaluate(() => (window as unknown as { rise: (number | null)[] }).rise.filter((value): value is number => value != null))
}

for (const platform of ["ios", "android"] as const) {
  test(`the keyboard slides up from under the window's edge and back down: ${platform}`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "keyboard" })
    const rise = await recordRise(page)
    const keyboard = page.getByTestId("keyboard")
    await page.getByLabel("Name", { exact: true }).focus()
    await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
    const up = await rise()
    const height = up[up.length - 1]
    // Frames on its way, each higher than the one before (iOS's spring, Gboard's 285ms curve)
    const between = up.filter((value) => value > 1 && value < height - 1)
    expect(between.length).toBeGreaterThan(5)
    expect(up.every((value, index) => index === 0 || value >= up[index - 1] - 0.1)).toBe(true)
    // On blur it is still there, going down, and then gone
    await page.getByLabel("Name", { exact: true }).blur()
    await expect(keyboard).toHaveCount(1)
    await expect(keyboard).toHaveCount(0)
    const all = await rise()
    expect(all.slice(up.length).some((value) => value > 1 && value < height - 1)).toBe(true)
  })
}

test("with reduced motion the keyboard stands up at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openGallery(page, { platform: "ios", scheme: "light", screen: "keyboard" })
  const rise = await recordRise(page)
  await page.getByLabel("Name", { exact: true }).focus()
  await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
  const up = await rise()
  const height = up[up.length - 1]
  expect(up.filter((value) => value > 1 && value < height - 1).length).toBeLessThanOrEqual(1)
})

test("the return key follows the field's returnKeyType", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "keyboard" })
  const fill = () => page.getByTestId("keyboard-return").evaluate((key) => getComputedStyle(key).backgroundColor)
  await page.getByLabel("Name", { exact: true }).focus()
  expect(await fill()).toBe("rgb(255, 255, 255)")
  await page.getByLabel("Message", { exact: true }).focus()
  expect(await fill()).toBe("rgb(0, 122, 255)")
  await page.getByLabel("Email", { exact: true }).focus()
  expect(await fill()).toBe("rgb(255, 255, 255)")
})

test("no keyboard is drawn on a touch screen", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 393, height: 852 } })
  const page = await context.newPage()
  await openGallery(page, { platform: "ios", scheme: "light", screen: "keyboard" })
  await page.getByLabel("Name", { exact: true }).focus()
  await page.waitForTimeout(200)
  await expect(page.getByTestId("keyboard")).toHaveCount(0)
  await context.close()
})

// Each language's letters against the native keyboards with that language (iOS 26.2 simulator, Gboard on the Pixel 9
// emulator): the three rows of letters, shift and delete, every frame within 1pt; iOS names the language on its space bar
const languages = languageFrames as unknown as Record<"ios" | "android", { device: Native["device"]; layouts: Record<string, Frame[]> }>
const CODES: Record<string, string> = { fr: "FR", de: "DE", es: "ES", pt: "PT", "fr-CA": "FR", "fr-CH": "FR" }
for (const platform of ["ios", "android"] as const) {
  const reference = languages[platform]
  for (const [tag, expected] of Object.entries(reference.layouts) as [string, Frame[]][]) {
    test(`the keyboard lays out the phone's language: ${platform} ${tag}`, async ({ page }) => {
      await page.setViewportSize({ width: Math.round(reference.device.width), height: Math.round(reference.device.height) })
      await openGallery(page, { platform, scheme: "light", screen: "keyboard" })
      await page.getByTestId(`keyboard-language-${tag}`).click()
      await page.getByLabel("Name", { exact: true }).focus()
      await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
      const drawn = (await drawnKeys(page)).keys.filter((key) => key.y < 200 && key.h > 40)
      expect(drawn).toHaveLength(expected.length)
      const off = expected.flatMap((key) => {
        const mine = drawn.reduce((best, k) => (Math.hypot(k.x - key.x, k.y - key.y) < Math.hypot(best.x - key.x, best.y - key.y) ? k : best))
        const distance = Math.max(Math.abs(mine.x - key.x), Math.abs(mine.y - key.y), Math.abs(mine.w - key.w), Math.abs(mine.h - key.h))
        return distance > 1 ? [`native ${JSON.stringify(key)} drawn ${JSON.stringify(mine)}`] : []
      })
      expect(off).toEqual([])
      const corner = page.getByTestId("keyboard-space").getByText(CODES[tag], { exact: true })
      if (platform === "ios") await expect(corner).toBeVisible()
      else await expect(corner).toHaveCount(0)
    })
  }
}

// A field that asks for a one-time code is offered the code the app gives, as a phone offers one from its messages:
// iOS's QuickType bar ("From Messages" over the code) over the pad, Gboard's strip with the code over its pad, each a
// bar over the pad's own keys. A press types the whole code in: every cell of the OTPInput filled, the field complete,
// its focus kept
for (const platform of ["ios", "android"] as const) {
  test(`the keyboard offers the app's code to a field that asks for one, and a press types it in: ${platform}`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("kbd-code-open").scrollIntoViewIfNeeded()
    await page.getByTestId("kbd-code-open").click()
    const cells = page.getByTestId("kbd-otp").locator("input")
    // A code there already: the offered one replaces it whole, even from a cell whose digit ends it (the third, 3)
    await cells.nth(0).fill("123456")
    await expect(page.getByTestId("kbd-done")).toHaveText("123456")
    await cells.nth(2).click()
    const code = page.getByTestId("keyboard-code")
    await expect(code).toContainText("482913")
    if (platform === "ios") await expect(code).toContainText("From Messages")
    await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
    // The pad under a bar: iOS's 308 and its 44, Gboard's 292.19 and its 44.19
    expect((await drawnKeys(page)).height).toBeCloseTo(platform === "ios" ? 352 : 336.38, 0)
    await code.click()
    await expect(page.getByTestId("kbd-done")).toHaveText("482913")
    expect(await cells.evaluateAll((inputs) => (inputs as HTMLInputElement[]).map((input) => input.value).join(""))).toBe("482913")
    await expect.poll(() => cells.evaluateAll((inputs) => inputs.includes(document.activeElement as Element))).toBe(true)
    // A paste beside a cell's digit is not a whole code, though it makes as many digits: 78901 pasted after the second
    // cell's 8 is written from that cell on
    await cells.nth(1).evaluate((input: HTMLInputElement) => {
      input.focus()
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
      setter.call(input, `${input.value}78901`)
      input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: "78901" }))
    })
    await expect(page.getByTestId("kbd-done")).toHaveText("478901")
  })
}

// A field focused in a linked view (`mirror`): the keyboard stands up for it while the page's own fields have none,
// up from the first frame when it is there at mount, rising as for a focus when it comes later, going when it goes;
// a field of the page's own takes over while it has focus
test("a mirrored field given at mount has the keyboard up from its first frame, its inset published", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("kbd-mirror-mount").scrollIntoViewIfNeeded()
  const rise = await recordRise(page)
  await page.getByTestId("kbd-mirror-mount").click()
  await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
  const frames = await rise()
  const height = frames[frames.length - 1]
  expect(frames[0]).toBeCloseTo(height, 0)
  await expect.poll(async () => Number(await page.getByTestId("kbd-inset").textContent())).toBeGreaterThan(300)
})

test("a mirror set later rises as a focus does and goes when it is cleared; the page's own focus keeps the keys up", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("kbd-mirror-later").scrollIntoViewIfNeeded()
  await page.getByTestId("kbd-mirror-later").click()
  const keyboard = page.getByTestId("keyboard")
  await expect(keyboard).toHaveCount(0)
  const rise = await recordRise(page)
  await page.getByTestId("kbd-mirror-on").click()
  await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
  const up = await rise()
  const height = up[up.length - 1]
  expect(up.filter((value) => value > 1 && value < height - 1).length).toBeGreaterThan(3)
  await expect.poll(async () => Number(await page.getByTestId("kbd-inset").textContent())).toBeGreaterThan(200)
  // The page's own field over the mirror, and its blur: up all along, never dipping, the mirror holding the keys
  const hold = await recordRise(page)
  await page.getByLabel("Own field", { exact: true }).focus()
  await page.getByLabel("Own field", { exact: true }).blur()
  await page.waitForTimeout(400)
  expect((await drawnKeys(page)).bottom).toBe(0)
  expect((await hold()).every((value) => Math.abs(value - height) < 1)).toBe(true)
  // The mirror cleared: the keys go (the press sent to the button, which the keys may stand over)
  await page.getByTestId("kbd-mirror-off").dispatchEvent("click")
  await expect(keyboard).toHaveCount(0)
})

// A screen shown as it stands (`rise={false}`): keys asked for stand up at once, in the frame the field takes focus,
// their inset published standing; going down keeps its motion
test("keys that do not rise stand up in the frame the field takes focus, their inset standing, and still slide down", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("kbd-standing").scrollIntoViewIfNeeded()
  await page.getByTestId("kbd-standing").click()
  const rise = await recordRise(page)
  // The field focused and the inset read in the same frame as the keys' place
  await page.evaluate(() => {
    const view = window as unknown as { first?: { rise: number; inset: string | null } }
    const field = document.querySelector<HTMLInputElement>("[aria-label='Own field']")!
    field.addEventListener("focus", () => {
      requestAnimationFrame(() => {
        const panel = document.querySelector("[data-testid='keyboard']")
        view.first = { rise: panel ? window.innerHeight - panel.getBoundingClientRect().top : 0, inset: document.querySelector("[data-testid='kbd-inset']")?.textContent ?? null }
      })
    }, { once: true })
  })
  await page.getByLabel("Own field", { exact: true }).focus()
  await expect.poll(async () => (await drawnKeys(page)).bottom).toBe(0)
  const up = await rise()
  const height = up[up.length - 1]
  expect(up.filter((value) => value > 1 && value < height - 1)).toEqual([])
  const first = await page.evaluate(() => (window as unknown as { first?: { rise: number; inset: string | null } }).first)
  expect(first?.rise).toBeCloseTo(height, 0)
  expect(Number(first?.inset)).toBeGreaterThan(200)
  // Down it slides, as ever
  await page.getByLabel("Own field", { exact: true }).blur()
  await expect(page.getByTestId("keyboard")).toHaveCount(0)
  const all = await rise()
  expect(all.slice(up.length).filter((value) => value > 1 && value < height - 1).length).toBeGreaterThan(3)
})

// A hidden keyboard mounted with a mirrored one holds the page: the mirror's hold before its claim gives way to it, no
// keys drawn and no inset
test("a mirrored keyboard mounted with a hidden one draws no keys and publishes no inset", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("kbd-mirror-hidden").scrollIntoViewIfNeeded()
  await page.getByTestId("kbd-mirror-hidden").click()
  await expect(page.getByTestId("kbd-probe")).toBeVisible()
  await expect.poll(async () => page.getByTestId("keyboard").count()).toBe(0)
  await expect(page.getByTestId("kbd-inset")).toHaveText("0")
})
