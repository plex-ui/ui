import { expect, test } from "@playwright/test"
import { openGallery } from "./gallery"

test("the platform switch draws Material 3 and back", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "buttons" })
  await expect(page.getByText("PRESSABLE")).toBeVisible()
  const solid = page.getByRole("button", { name: "Continue", exact: true }).first()
  const iosHeight = (await solid.boundingBox())!.height
  await page.getByTestId("platform-android").click()
  await expect(page.getByText("Pressable", { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/platform=android/)
  // Material 3: an S button is 40 high; the phone layer's medium button 34
  const androidHeight = (await solid.boundingBox())!.height
  expect([iosHeight, androidHeight]).toEqual([34, 40])
  await page.getByTestId("platform-ios").click()
  await expect(page.getByText("PRESSABLE")).toBeVisible()
})

test("the scheme switch turns the gallery dark", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "theme" })
  const background = () => page.getByTestId("gallery").evaluate((element) => getComputedStyle(element).backgroundColor)
  const light = await background()
  await page.getByTestId("scheme-dark").click()
  await expect.poll(background).not.toBe(light)
  await expect(page.getByTestId("swatch---color-text")).toContainText("#ffffff")
})

test("a brand theme changes the accent, the primary actions and the face", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "theme" })
  await expect(page.getByTestId("swatch---color-accent")).toContainText("#0285ff")
  await page.getByTestId("brand-violet").click()
  await expect(page.getByTestId("swatch---color-accent")).toContainText("#7c3aed")
  await expect(page.getByTestId("swatch-primary")).toContainText(/#7c3aed/)
  const family = await page.getByText("--color-accent", { exact: true }).evaluate((element) => getComputedStyle(element).fontFamily)
  expect(family).toContain("Georgia")
})

test("buttons press, toggle and announce their state", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "buttons" })
  await page.getByTestId("button-count").click()
  await page.getByTestId("button-count").click()
  await expect(page.getByTestId("button-count")).toHaveText("In cart: 2")
  await expect(page.getByTestId("button-toggle")).toHaveAttribute("aria-selected", "true")
  await page.getByTestId("button-toggle").click()
  await expect(page.getByTestId("button-toggle")).toHaveText("Follow")
  await expect(page.getByRole("button", { name: "Send" }).first()).toBeDisabled()
})

test("an icon button has a name and toggles", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "icon-buttons" })
  await page.getByRole("button", { name: "Like" }).click()
  await expect(page.getByRole("button", { name: "Unlike" })).toBeVisible()
  // Material asks for a 48dp target around a 40dp icon button
  const box = (await page.getByRole("button", { name: "Unlike" }).boundingBox())!
  expect(box.height).toBe(40)
})

test("a colored soft button in glass is the glass, its label in its color (ios)", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "buttons" })
  const look = await page.getByTestId("glass-tint").evaluate((button) => {
    const nodes = [button, ...button.querySelectorAll("*")] as HTMLElement[]
    const glass = nodes.find((node) => getComputedStyle(node).backdropFilter !== "none")
    const label = nodes.find((node) => node.textContent === "Preview" && node.children.length === 0)
    return { filter: glass ? getComputedStyle(glass).backdropFilter : "", fill: glass ? getComputedStyle(glass).backgroundColor : "", color: label ? getComputedStyle(label).color : "" }
  })
  // iOS 27.2's glass tone in dark: a gray veil over a contrast, a brightness and a saturation of what is under it
  expect(look.filter).toContain("contrast(0.75)")
  expect(look.fill).toBe("rgba(190, 190, 190, 0.09)")
  // The label in the accent, as .glass draws its label in the tint
  const [r, , b] = look.color.match(/\d+/g)!.map(Number)
  expect(b).toBeGreaterThan(r + 60)
})

test("Android's switch is Telegram's: a 20 thumb travelling 17 along its 31x14 track, a 36 press round it while its row is held", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "lists" })
  const control = page.getByRole("switch", { name: "Dark mode" })
  await control.scrollIntoViewIfNeeded()
  const parts = () =>
    control.evaluate((node) => {
      const frame = node.querySelector<HTMLElement>("div")!.getBoundingClientRect()
      const round = [...node.querySelectorAll<HTMLElement>("div")].map((one) => ({ box: one.getBoundingClientRect(), radius: getComputedStyle(one).borderTopLeftRadius }))
      const thumb = round.find((one) => Math.round(one.box.width) === 20 && Math.round(one.box.height) === 20)
      const press = round.find((one) => Math.round(one.box.width) === 36)
      const track = round.find((one) => Math.round(one.box.width) === 31 && Math.round(one.box.height) === 14)
      return { thumb: thumb && thumb.box.left + 10 - (track ? track.box.left : frame.left), press: press ? Math.round(press.box.left + 18 - (thumb ? thumb.box.left + 10 : 0)) : null }
    })
  const off = await parts()
  expect(off.thumb).toBeCloseTo(7, 0)
  expect(off.press).toBeNull()
  await control.click()
  await expect(control).toBeChecked()
  await page.waitForTimeout(400)
  expect((await parts()).thumb).toBeCloseTo(24, 0)
  // Held, the 36 circle stands round the thumb, and goes as it is let go
  const at = (await control.boundingBox())!
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(150)
  expect((await parts()).press).toBe(0)
  await page.mouse.up()
  await page.waitForTimeout(150)
  expect((await parts()).press).toBeNull()
})
