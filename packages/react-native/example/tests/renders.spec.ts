import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

type Render = { name: string; value?: string; mount: boolean }
type Fiber = { type: unknown; flags: number; alternate: Fiber | null; child: Fiber | null; sibling: Fiber | null; memoizedProps?: { value?: unknown } }

/**
 * React DevTools' hook, installed before the app: after each commit it walks the tree as DevTools does (a subtree whose
 * children are the last commit's did not render) and notes each function component with a display name that rendered,
 * mounted or did its work again (React's PerformedWork flag), with its `value` prop and whether it mounted.
 */
function installHook() {
  const renders: Render[] = []
  const page = window as unknown as { __renders: Render[]; __commits: number; __REACT_DEVTOOLS_GLOBAL_HOOK__: object }
  page.__renders = renders
  page.__commits = 0
  const walk = (fiber: Fiber) => {
    const prev = fiber.alternate
    const name = typeof fiber.type === "function" ? (fiber.type as { displayName?: string }).displayName : undefined
    if (name && (!prev || (fiber.flags & 1) === 1)) {
      const value = fiber.memoizedProps?.value
      renders.push({ name, value: typeof value === "string" ? value : undefined, mount: !prev })
    }
    if (prev && fiber.child === prev.child) return
    for (let child = fiber.child; child; child = child.sibling) walk(child)
  }
  page.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    onScheduleFiberRoot: () => {},
    onCommitFiberRoot: (_id: number, root: { current: Fiber }) => {
      page.__commits += 1
      walk(root.current)
    },
    onCommitFiberUnmount: () => {},
    onPostCommitFiberRoot: () => {},
    checkDCE: () => {},
  }
}

const rendersOf = (page: Page) => page.evaluate(() => (window as unknown as { __renders: Render[] }).__renders.slice())
const forget = (page: Page) => page.evaluate(() => void ((window as unknown as { __renders: Render[] }).__renders.length = 0))

/**
 * A tap on a tab of an iOS bar draws again the tab it leaves and the one it selects, however often the bar renders
 * (the lens's lift and let go, the new selection, the app's new tabs with the same icons and badges); the other tabs,
 * and the other bars on the screen, stay as they are.
 */
test("a tap on a tab draws again only the tab it leaves and the one it selects (ios)", async ({ page }) => {
  await page.addInitScript(installHook)
  await openGallery(page, { platform: "ios", scheme: "light", screen: "tab-bar" })
  const bar = page.getByTestId("tab-bar-interactive")
  const radio = bar.getByTestId("tab-radio")
  await radio.scrollIntoViewIfNeeded()
  await page.waitForTimeout(600)
  await forget(page)
  await radio.click()
  await expect(page.getByTestId("tab-bar-value")).toContainText("radio")
  await page.waitForTimeout(800)
  const renders = await rendersOf(page)
  const tabs = renders.filter((render) => render.name === "TabBar.Tab")
  const faces = renders.filter((render) => render.name === "TabBar.TabFace")
  console.log(`tabs ${tabs.length} [${[...new Set(tabs.map((tab) => tab.value))].join(", ")}], faces ${faces.length}`)
  expect(tabs.length).toBeGreaterThan(0)
  expect([...new Set(tabs.map((tab) => tab.value))].sort()).toEqual(["home", "radio"])
  // Each of the two draws again as it changes: the lift, the new selection, the let go
  expect(tabs.length).toBeLessThanOrEqual(8)
  expect(faces.length).toBeLessThanOrEqual(tabs.length)
  // The selection pill carries its mark (data-plex-tab-pill), and it has come under the selected tab
  const pill = bar.locator("[data-plex-tab-pill]")
  await expect(pill).toHaveCount(1)
  const [under, tab] = [(await pill.boundingBox())!, (await radio.boundingBox())!]
  expect(Math.abs(under.x + under.width / 2 - (tab.x + tab.width / 2))).toBeLessThan(2)
})

/**
 * Dialogs, sheets, action sheets and menus never opened render none of their overlay: a screen holding several mounts
 * no Overlay until one opens, and the one that opens keeps its own for its way out and its next opening.
 */
test("closed overlays mount no Overlay until one opens (ios)", async ({ page }) => {
  await page.addInitScript(installHook)
  await openGallery(page, { platform: "ios", scheme: "light", screen: "overlays" })
  await expect(page.getByTestId("open-dialog")).toBeVisible()
  await page.waitForTimeout(500)
  const overlays = async () => (await rendersOf(page)).filter((render) => render.name === "Overlay" || render.name === "OverlayLayer")
  expect(await overlays()).toEqual([])
  const mounts = async () => (await overlays()).filter((render) => render.mount).map((render) => render.name)
  // One opens: its own Overlay mounts, and no other
  await page.getByTestId("open-dialog").click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  expect((await mounts()).sort()).toEqual(["Overlay", "OverlayLayer"])
  // Closed and opened again, it keeps them
  await dialog.getByRole("button").first().click()
  await expect(dialog).toHaveCount(0)
  await page.getByTestId("open-dialog").click()
  await expect(dialog).toBeVisible()
  expect((await mounts()).sort()).toEqual(["Overlay", "OverlayLayer"])
})

/**
 * A badge's glint moves with no work of React's: a browser runs it as CSS animations of its drawing (a sweep, a light
 * going round, a spectrum's dashes), so a screen of glinting badges standing still commits nothing.
 */
test("glinting badges commit nothing while they glint (web)", async ({ page }) => {
  await page.addInitScript(installHook)
  await openGallery(page, { platform: "ios", scheme: "light", screen: "probes" })
  await page.getByTestId("badge-glint").scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  const commits = () => page.evaluate(() => (window as unknown as { __commits: number }).__commits)
  const before = await commits()
  await page.waitForTimeout(1500)
  expect((await commits()) - before).toBe(0)
  // The light moves meanwhile: a CSS animation on it
  const animations = await page.getByTestId("badge-glint").evaluate((badge) => badge.getAnimations({ subtree: true }).length)
  expect(animations).toBeGreaterThan(0)
})

/**
 * A compact picker hands its opening to the row it ends, so a press on the row opens it. Handed anew on each render, it
 * drew the row again, the row the picker, and so on without end (Android: "Maximum update depth exceeded").
 */
test("a time's field at the end of a row lets its row rest (android)", async ({ page }) => {
  const loops: string[] = []
  page.on("console", (message) => {
    if (message.text().includes("Maximum update depth")) loops.push(message.text())
  })
  await page.addInitScript(installHook)
  await openGallery(page, { platform: "android", scheme: "light", screen: "probes" })
  await page.getByTestId("time-row").scrollIntoViewIfNeeded()
  await page.waitForTimeout(600)
  const commits = () => page.evaluate(() => (window as unknown as { __commits: number }).__commits)
  const before = await commits()
  await page.waitForTimeout(500)
  expect((await commits()) - before).toBeLessThan(10)
  expect(loops).toEqual([])
})

/** The content is the children as they came: a list left once the footer was taken out had other keys and mounted anew. */
for (const platform of ["ios", "android"] as const)
  test(`a sheet's footer that comes later leaves its content mounted (${platform})`, async ({ page }) => {
    await openGallery(page, { platform, scheme: "light", screen: "probes" })
    await page.getByTestId("open-late-footer").scrollIntoViewIfNeeded()
    await page.getByTestId("open-late-footer").click()
    const field = page.getByTestId("late-footer-input").locator("input")
    await field.click()
    await page.keyboard.type("coffee", { delay: 30 })
    await expect(page.getByTestId("late-footer-clear")).toBeVisible()
    await expect(field).toHaveValue("coffee")
    await expect(field).toBeFocused()
    await page.keyboard.press("Backspace")
    await expect(field).toHaveValue("coffe")
  })
