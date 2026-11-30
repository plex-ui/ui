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
 * iOS 27.2's Messages composer measured at 3x: a glass "+" of 40 and a glass field of 40, 12 apart, 28 from the
 * screen's sides without the keyboard; the send button a 38×28 capsule 6 in from the field's end, there once there is
 * text. Google Messages: a field of 56 with the add inside it and the text at 49.5, the send button a circle of 56
 * 8 after it, 8 from the sides.
 */
test("iOS: a glass plus and field of 40, 12 apart and 28 in; send 38×28 once there is text", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  const root = await rect(page, "chat-composer")
  const add = await rect(page, "chat-composer-add")
  expect([Math.round(add.width), Math.round(add.height)]).toEqual([40, 40])
  expect(Math.abs(add.x - root.x - 28)).toBeLessThan(0.6)
  const box = await fieldBox(page)
  expect(Math.round(box.height)).toBe(40)
  expect(Math.abs(box.x - (add.x + add.width) - 12)).toBeLessThan(0.6)
  expect(Math.abs(root.x + root.width - (box.x + box.width) - 28)).toBeLessThan(0.6)
  // No send while the field is empty
  await expect(page.getByTestId("chat-composer-send")).toHaveCount(0)
  await type(page, "Sounds good, see you there")
  // The page scrolls to the focused field, so the field is measured again with the send button
  const send = await rect(page, "chat-composer-send")
  const typed = await fieldBox(page)
  expect([Math.round(send.width), Math.round(send.height)]).toEqual([38, 28])
  expect(Math.abs(typed.x + typed.width - (send.x + send.width) - 6)).toBeLessThan(0.6)
  // 6 under it: the send button stays on the field's last line as the text runs on
  expect(Math.abs(typed.y + typed.height - (send.y + send.height) - 6)).toBeLessThan(0.6)
  await page.getByTestId("chat-composer-send").click()
  await expect(page.getByText("Sent: Sounds good, see you there")).toBeVisible()
  await expect(page.getByTestId("chat-composer-input")).toHaveValue("")
  await expect(page.getByTestId("chat-composer-send")).toHaveCount(0)
})

test("the field grows with its text, up to six lines, then scrolls", async ({ page }) => {
  await openGallery(page, { platform: "ios", scheme: "light", screen: "chat" })
  await type(page, "one\ntwo")
  // Two lines of 22 and 9 over and under
  await expect.poll(async () => Math.round((await fieldBox(page)).height)).toBe(62)
  await type(page, Array.from({ length: 10 }, (_, index) => `line ${index + 1}`).join("\n"))
  await expect.poll(async () => Math.round((await fieldBox(page)).height)).toBe(6 * 22 + 18)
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

test("Android: Google Messages' field of 56 with the add inside, a send circle of 56 8 after it", async ({ page }) => {
  await openGallery(page, { platform: "android", scheme: "light", screen: "chat" })
  const root = await rect(page, "chat-composer")
  const box = await fieldBox(page)
  expect(Math.round(box.height)).toBe(56)
  expect(Math.abs(box.x - root.x - 8)).toBeLessThan(0.6)
  const add = await rect(page, "chat-composer-add")
  expect([Math.round(add.x - box.x), Math.round(add.width)]).toEqual([0, 48])
  const input = await rect(page, "chat-composer-input")
  expect(Math.abs(input.x - box.x - 49.5)).toBeLessThan(0.6)
  const send = await rect(page, "chat-composer-send")
  expect([Math.round(send.width), Math.round(send.height)]).toEqual([56, 56])
  expect(Math.abs(send.x - (box.x + box.width) - 8)).toBeLessThan(0.6)
  expect(Math.abs(root.x + root.width - (send.x + send.width) - 8)).toBeLessThan(0.6)
  // Empty, the send button is Material's disabled one; with text, the primary
  await expect(page.getByTestId("chat-composer-send")).toBeDisabled()
  const empty = await page.getByTestId("chat-composer-send").evaluate((element) => getComputedStyle(element).backgroundColor)
  await type(page, "Ok")
  await expect(page.getByTestId("chat-composer-send")).toBeEnabled()
  const ready = await page.getByTestId("chat-composer-send").evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(ready).not.toBe(empty)
  await page.getByTestId("chat-composer-send").click()
  await expect(page.getByText("Sent: Ok")).toBeVisible()
})
