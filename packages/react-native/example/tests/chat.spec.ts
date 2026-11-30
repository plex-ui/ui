import { expect, test, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

/** The bubble's own box (the fill and the corners) of a message, by the message's test id. */
const bubble = (page: Page, id: string) => page.getByTestId(`${id}-bubble`).locator(":scope > div").first()
const box = async (page: Page, id: string) => (await bubble(page, id).boundingBox())!
const fill = (page: Page, id: string) => bubble(page, id).evaluate((element) => getComputedStyle(element).backgroundColor)
const corners = (page: Page, id: string) =>
  bubble(page, id).evaluate((element) => {
    const style = getComputedStyle(element)
    return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
  })
const tails = (page: Page, id: string) => page.getByTestId(`${id}-bubble`).locator("svg").count()

test("iOS: Messages' capsule, the tail on the last of a run, 4 within a run and 10 between", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  // One line: 20.33 of text and 10 a side (iOS 27.2's 40.33), radius 20
  const respect = await box(page, "chat-out-2")
  expect(Math.abs(respect.height - 40.33)).toBeLessThan(1)
  expect(await corners(page, "chat-out-2")).toEqual(["20px", "20px", "20px", "20px"])
  // The first of a run has no tail; the last and a single one do
  expect(await tails(page, "chat-out-2")).toBe(0)
  expect(await tails(page, "chat-out-3")).toBe(1)
  expect(await tails(page, "chat-in-1")).toBe(0)
  expect(await tails(page, "chat-in-2")).toBe(1)
  expect(await tails(page, "chat-out-1")).toBe(1)
  // 4 between the bubbles of a run, 10 between runs
  const last = await box(page, "chat-out-3")
  expect(Math.abs(last.y - (respect.y + respect.height) - 4)).toBeLessThan(0.6)
  const out1 = await box(page, "chat-out-1")
  const in1 = await box(page, "chat-in-1")
  expect(Math.abs(in1.y - (out1.y + out1.height) - 10)).toBeLessThan(0.6)
  // Outgoing at the trailing side 16 in, incoming at the leading side 16 in; at most 75.7% of the row between them
  const viewport = page.viewportSize()!.width
  expect(Math.abs(viewport - (out1.x + out1.width) - 16)).toBeLessThan(0.6)
  expect(Math.abs(in1.x - 16)).toBeLessThan(0.6)
  expect(out1.width).toBeLessThanOrEqual((viewport - 32) * 0.757 + 0.5)
  // Messages' gray, the accent and its white words
  expect(await fill(page, "chat-in-1")).toBe("rgb(233, 233, 235)")
  expect(await fill(page, "chat-out-1")).toBe("rgb(2, 133, 255)")
  const words = await page.getByTestId("chat-out-1-bubble").getByText(/Is the lake/).evaluate((element) => getComputedStyle(element).color)
  expect(words).toBe("rgb(255, 255, 255)")
  // The tail hangs 6.78 under the body, in the bubble's color
  const tail = (await page.getByTestId("chat-out-3-bubble").locator("svg").boundingBox())!
  expect(Math.abs(tail.y + tail.height - (last.y + last.height) - 7)).toBeLessThan(0.6)
  expect(await page.getByTestId("chat-out-3-bubble").locator("svg path").evaluate((element) => getComputedStyle(element).fill)).toBe("rgb(2, 133, 255)")
  // The status under the last outgoing, 6 under the body and 21 in from its side
  const seen = (await page.getByTestId("chat-out-3").getByText("Seen", { exact: true }).boundingBox())!
  expect(seen.y).toBeGreaterThan(last.y + last.height + 4)
  expect(Math.abs(last.x + last.width - (seen.x + seen.width) - 21)).toBeLessThan(1.5)
})

test("iOS at night: the incoming gray of Messages' dark scheme", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "dark", screen: "chat" })
  expect(await fill(page, "chat-in-1")).toBe("rgb(38, 38, 41)")
  const words = await page.getByTestId("chat-in-1-bubble").getByText(/Colder/).evaluate((element) => getComputedStyle(element).color)
  expect(words).toBe("rgb(255, 255, 255)")
})

test("Android: Google Messages' corners, no tails, 2 within a run and 16 between", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  // Small corners between the bubbles of a run, on the sender's side
  expect(await corners(page, "chat-in-1")).toEqual(["20px", "20px", "20px", "4px"])
  expect(await corners(page, "chat-in-2")).toEqual(["4px", "20px", "20px", "20px"])
  expect(await corners(page, "chat-out-2")).toEqual(["20px", "20px", "4px", "20px"])
  expect(await corners(page, "chat-out-3")).toEqual(["20px", "4px", "20px", "20px"])
  expect(await tails(page, "chat-out-3")).toBe(0)
  const in1 = await box(page, "chat-in-1")
  const in2 = await box(page, "chat-in-2")
  expect(Math.abs(in2.y - (in1.y + in1.height) - 2)).toBeLessThan(0.6)
  const out2 = await box(page, "chat-out-2")
  expect(Math.abs(out2.y - (in2.y + in2.height) - 16)).toBeLessThan(0.6)
  // 8 from the sides; one line of 24 and 8 a side
  expect(Math.abs(in1.x - 8)).toBeLessThan(0.6)
  expect(Math.abs(in1.height - 40)).toBeLessThan(0.6)
})

test("a failed send retries: the red mark on iOS, a press on the bubble on Android", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const failed = page.getByTestId("chat-failed")
  await expect(failed.getByText("Not Delivered")).toBeVisible()
  const color = await failed.getByText("Not Delivered").evaluate((element) => getComputedStyle(element).color)
  expect(color).not.toBe("rgb(0, 0, 0)")
  await page.getByRole("button", { name: "Try Again" }).click()
  await expect(failed.getByText("Delivered", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Try Again" })).toHaveCount(0)

  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  await page.reload()
  await expect(page.getByTestId("chat-failed").getByText("Not Delivered")).toBeVisible()
  await expect(page.getByRole("button", { name: "Try Again" })).toHaveCount(0)
  // The bubble is the retry, a button (its hint, the retry's name, is a phone's)
  await expect(page.getByTestId("chat-failed-bubble")).toHaveAttribute("role", "button")
  await page.getByTestId("chat-failed-bubble").click()
  await expect(page.getByTestId("chat-failed").getByText("Delivered", { exact: true })).toBeVisible()
})

test("a group chat names the sender over the bubble; a photo fills its bubble with no tail", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const name = (await page.getByTestId("chat-author").getByText("Sam", { exact: true }).boundingBox())!
  const first = await box(page, "chat-author")
  expect(name.y + name.height).toBeLessThanOrEqual(first.y + 0.5)
  expect(Math.abs(name.x - (first.x + 15))).toBeLessThan(1.5)
  const photo = await box(page, "chat-photo")
  expect([Math.round(photo.width), Math.round(photo.height)]).toEqual([240, 180])
  expect(await tails(page, "chat-photo")).toBe(0)
  expect(await bubble(page, "chat-photo").evaluate((element) => getComputedStyle(element).overflow)).toBe("hidden")
  // Named by the app, the photo is one image to a screen reader
  await expect(page.getByRole("img", { name: "Photo" })).toBeVisible()
})

test("a touch and hold lifts the bubble for its menu", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await page.getByTestId("chat-menu-bubble").click({ button: "right" })
  await expect(page.getByRole("menuitem", { name: "Reply" })).toBeVisible()
  await page.getByRole("menuitem", { name: "Reply" }).click()
  await expect(page.getByText("Last: Reply")).toBeVisible()
})
