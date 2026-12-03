import { expect, test, type Locator, type Page } from "@playwright/test"
import { openGallery } from "./gallery"

type Platform = "ios" | "android"
type Scheme = "light" | "dark"

const toolbarButton = (page: Page) => page.getByTestId("glass-buttons-plain-new-chat")
const standaloneButton = (page: Page) => page.getByTestId("glass-buttons-standalone")

async function openGlassButtons(page: Page, platform: Platform, scheme: Scheme) {
  await openGallery(page, { platform, scheme, screen: "bars" })
  await page.goto(`/#platform=${platform}&scheme=${scheme}&brand=plex&screen=bars&open=glass-buttons`)
  // The gallery reads its initial link on mount; a same-path hash change must mount the requested sample.
  await page.reload()
  await expect(page.getByTestId("glass-buttons-sample")).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function material(button: Locator) {
  return button.evaluate((root) => {
    const nodes = [root, ...root.querySelectorAll("*")]
    const styles = nodes.map((node) => getComputedStyle(node))
    return {
      fills: styles.map((style) => style.backgroundColor).filter((color) => color !== "rgba(0, 0, 0, 0)" && color !== "transparent"),
      filters: styles.filter((style) => style.backdropFilter !== "none").map((style) => ({ filter: style.backdropFilter, opacity: Number(style.opacity) })),
      images: styles.map((style) => style.backgroundImage).filter((image) => image !== "none"),
      ink: nodes.filter((node) => node.childElementCount === 0 && node.textContent?.trim()).map((node) => getComputedStyle(node).color),
    }
  })
}

const alpha = (color: string) => {
  const channels = color.match(/[\d.]+/g)!.map(Number)
  return channels[3] ?? 1
}

/** Read the rendered surface, with only its label and icon hidden. Its material and ancestors stay intact. */
async function paintedSurface(page: Page, ground: "black" | "white") {
  const button = toolbarButton(page)
  await page.getByTestId("glass-buttons-plain-stage").evaluate((stage, color) => {
    const element = stage as HTMLElement
    element.style.backgroundImage = "none"
    element.style.backgroundColor = color
    // The sample's first child is the text behind the controls, the second is the bar itself.
    ;(element.firstElementChild as HTMLElement).style.visibility = "hidden"
  }, ground)
  await button.evaluate((element) => {
    for (const node of element.querySelectorAll<HTMLElement | SVGElement>("*")) {
      if (node.tagName.toLowerCase() === "svg" || (node.childElementCount === 0 && node.textContent?.trim())) node.style.visibility = "hidden"
    }
  })
  const png = (await button.screenshot({ scale: "css", animations: "disabled" })).toString("base64")
  return page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement("canvas")
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const sample = (x: number, y: number, width: number, height: number) => {
      const values = context.getImageData(x, y, width, height).data
      return [0, 1, 2].map((channel) => {
        let total = 0
        for (let index = channel; index < values.length; index += 4) total += values[index]
        return total / (values.length / 4)
      })
    }
    const middle = Math.floor(image.width / 2)
    return {
      center: sample(middle - 2, Math.floor(image.height / 2) - 2, 5, 5),
      topRim: sample(middle - 3, 1, 7, 2),
      bottomRim: sample(middle - 3, image.height - 3, 7, 2),
      topInset: sample(middle - 3, 4, 7, 2),
      bottomInset: sample(middle - 3, image.height - 6, 7, 2),
      corner: sample(0, 0, 2, 2),
    }
  }, png)
}

async function paintedCenter(page: Page, ground: "black" | "white") {
  return (await paintedSurface(page, ground)).center
}

const difference = (first: number[], second: number[]) => Math.max(...first.map((channel, index) => Math.abs(channel - second[index])))

function colorIdentity(rgb: number[]) {
  const [red, green, blue] = rgb
  const high = Math.max(...rgb)
  const low = Math.min(...rgb)
  const chroma = high - low
  const sector = chroma === 0 ? 0 : high === red ? (green - blue) / chroma : high === green ? (blue - red) / chroma + 2 : (red - green) / chroma + 4
  return { hue: (sector * 60 + 360) % 360, saturation: high === 0 ? 0 : chroma / high }
}

for (const scheme of ["light", "dark"] as const) {
  for (const platform of ["ios", "android"] as const) {
    test(`a toolbar's prominent material paints the backdrop only on iOS, and opacity 1 stops it (${platform}, ${scheme})`, async ({ page }) => {
      await openGlassButtons(page, platform, scheme)
      const look = await material(toolbarButton(page))
      if (platform === "ios") {
        expect(look.filters.length).toBeGreaterThan(0)
        expect(look.fills.some((fill) => alpha(fill) > 0 && alpha(fill) < 1)).toBe(true)
      } else {
        expect(look.filters).toEqual([])
        expect(look.fills.every((fill) => alpha(fill) === 1)).toBe(true)
      }
      const black = await paintedCenter(page, "black")
      const white = await paintedCenter(page, "white")
      if (platform === "ios") {
        // Dark prominent glass keeps 97% of its tint, but must still transmit measurable backdrop light.
        expect(difference(black, white), `black ${black}, white ${white}`).toBeGreaterThan(scheme === "dark" ? 3 : 15)
      } else {
        expect(difference(black, white)).toBeLessThanOrEqual(1)
      }

      await page.getByTestId("glass-buttons-material-opaque").click()
      const opaqueBlack = await paintedCenter(page, "black")
      const opaqueWhite = await paintedCenter(page, "white")
      // Negative control: the same painting probe must stop seeing the backdrop behind an opaque tint.
      expect(difference(opaqueBlack, opaqueWhite), `black ${opaqueBlack}, white ${opaqueWhite}`).toBeLessThanOrEqual(1)
    })

    test(`glass keeps button presses, flat and grouped actions, and disabled controls (${platform}, ${scheme})`, async ({ page }) => {
      await openGlassButtons(page, platform, scheme)
      await expect(toolbarButton(page)).toHaveAccessibleName("New chat")
      await toolbarButton(page).click()
      await expect(page.getByTestId("glass-buttons-action")).toHaveText("Last action: glass-buttons-plain-new-chat")
      await standaloneButton(page).click()
      await page.getByTestId("glass-buttons-plain-search").click()
      await page.getByTestId("glass-buttons-toolbar-flat").click()
      await page.getByTestId("glass-buttons-group-solid").click()
      await expect(page.getByTestId("glass-buttons-action")).toHaveText("Last action: group-solid")
      await expect(page.getByTestId("glass-buttons-count")).toHaveText("Presses: 5")

      for (const id of ["glass-buttons-toolbar-flat", "glass-buttons-group-solid"]) {
        expect((await material(page.getByTestId(id))).filters, id).toEqual([])
      }
      const disabledMaterial = await material(page.getByTestId("glass-buttons-toolbar-disabled"))
      // Android's disabled action already uses the bar's single blur, not the new iOS prominent layers.
      expect(disabledMaterial.filters.map((layer) => layer.filter)).toEqual(platform === "ios" ? [] : ["blur(12px)"])
      if (platform === "ios") {
        // The group owns one material; its solid child must not start another blur inside it.
        expect((await material(page.getByTestId("glass-buttons-solid-group"))).filters.length).toBeGreaterThan(0)
      }
      for (const id of ["glass-buttons-toolbar-disabled", "glass-buttons-standalone-disabled"]) {
        const disabled = page.getByTestId(id)
        await expect(disabled).toBeDisabled()
        await disabled.click({ force: true })
      }
      await expect(page.getByTestId("glass-buttons-count")).toHaveText("Presses: 5")

      if (platform === "ios") {
        const button = toolbarButton(page)
        await button.scrollIntoViewIfNeeded()
        const resting = await material(button)
        const box = (await button.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await page.mouse.down()
        await expect.poll(async () => (await material(button)).fills).not.toEqual(resting.fills)
        await page.mouse.up()
        await expect(page.getByTestId("glass-buttons-count")).toHaveText("Presses: 6")
        await expect.poll(async () => (await material(button)).fills).toEqual(resting.fills)
      }
    })
  }

  test(`prominent tokens override each layer, toolbar opacity wins, and Default restores the material (${scheme})`, async ({ page }) => {
    await openGlassButtons(page, "ios", scheme)
    const initialToolbar = await material(toolbarButton(page))
    const initialStandalone = await material(standaloneButton(page))
    // The light toolbar's rim is painted by the shared glass. Only the legacy dark material needs a gradient.
    if (scheme === "dark") expect(initialToolbar.images.length).toBeGreaterThan(0)
    expect(initialStandalone.images.length).toBeGreaterThan(0)
    expect(initialStandalone.fills.some((fill) => alpha(fill) === (scheme === "dark" ? 0.97 : 0.9))).toBe(true)

    await page.getByTestId("glass-buttons-material-custom").click()
    await expect.poll(async () => (await material(toolbarButton(page))).fills).toContain("rgba(18, 52, 86, 0.4)")
    const customToolbar = await material(toolbarButton(page))
    const customStandalone = await material(standaloneButton(page))
    expect(customToolbar.ink).toContain("rgb(254, 220, 186)")
    expect(customStandalone.fills.some((fill) => alpha(fill) === 0.5)).toBe(true)
    for (const look of [customToolbar, customStandalone]) {
      expect(look.filters).toContainEqual({ filter: "blur(2px)", opacity: 1 })
      expect(look.filters).toContainEqual({ filter: "blur(8px)", opacity: 0.6 })
      // An explicit no-sheen profile must not acquire the default glass's extra optical highlights.
      expect(look.filters).toHaveLength(2)
      expect(look.images).toEqual([])
    }

    await page.getByTestId("glass-buttons-material-default").click()
    await expect.poll(() => material(toolbarButton(page))).toEqual(initialToolbar)
    await expect.poll(() => material(standaloneButton(page))).toEqual(initialStandalone)
  })

  test(`a brand's violet prominent action retains its hue and saturation over white (${scheme})`, async ({ page }) => {
    await openGlassButtons(page, "ios", scheme)
    await page.getByTestId("glass-buttons-material-brand").click()
    const painted = await paintedCenter(page, "white")
    const brand = colorIdentity([84, 94, 201]) // The sample's #545ec9 brand, without material overrides.
    const actual = colorIdentity(painted)
    const hueDistance = Math.abs(actual.hue - brand.hue)
    expect(Math.min(hueDistance, 360 - hueDistance), `painted ${painted}`).toBeLessThan(10)
    // Keep the color recognizable on a bright page. The old washed-out tint retained only about 70%.
    expect(actual.saturation, `painted ${painted}`).toBeGreaterThanOrEqual(brand.saturation * 0.8)
  })

  test(`an explicit semantic background keeps its opaque fill instead of the prominent material (${scheme})`, async ({ page }) => {
    await openGlassButtons(page, "ios", scheme)
    const reference = await page.getByTestId("glass-buttons-style-fill-reference").evaluate((element) => getComputedStyle(element).backgroundColor)
    const button = page.getByTestId("glass-buttons-style-fill")
    expect(alpha(reference)).toBe(1)
    await expect(button).toHaveCSS("background-color", reference)
    expect((await material(button)).filters).toEqual([])
  })

  test(`each prominent backdrop layer keeps the caller's individual corner radii (${scheme})`, async ({ page }) => {
    await openGlassButtons(page, "ios", scheme)
    const corners = await page.getByTestId("glass-buttons-style-corners").evaluate((button) => {
      const radii = (style: CSSStyleDeclaration) => [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
      const layers = [...button.querySelectorAll("*")].map((node) => getComputedStyle(node)).filter((style) => (
        style.backdropFilter !== "none" || style.backgroundImage !== "none" ||
        (style.position === "absolute" && style.backgroundColor !== "transparent" && style.backgroundColor !== "rgba(0, 0, 0, 0)")
      ))
      return { outer: radii(getComputedStyle(button)), layers: layers.map(radii) }
    })
    // The sample must exercise unequal corners; a uniform pill would not catch losing the individual overrides.
    expect(new Set(corners.outer).size).toBeGreaterThan(1)
    expect(corners.layers.length).toBeGreaterThanOrEqual(2)
    for (const layer of corners.layers) expect(layer).toEqual(corners.outer)
  })

  test(`Reduce Transparency keeps prominent actions opaque without backdrop layers (${scheme})`, async ({ page }) => {
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window)
      window.matchMedia = (query) => {
        const media = original(query)
        if (query === "(prefers-reduced-transparency: reduce)") Object.defineProperty(media, "matches", { value: true })
        return media
      }
    })
    await openGlassButtons(page, "ios", scheme)
    for (const button of [toolbarButton(page), standaloneButton(page)]) {
      const look = await material(button)
      expect(look.filters).toEqual([])
      expect(look.fills.length).toBeGreaterThan(0)
      expect(look.fills.every((fill) => alpha(fill) === 1)).toBe(true)
    }
    expect(difference(await paintedCenter(page, "black"), await paintedCenter(page, "white"))).toBeLessThanOrEqual(1)
  })
}

test("the light brand glass paints a narrow colored rim and keeps the capsule's corners clear", async ({ page }) => {
  await openGlassButtons(page, "ios", "light")
  await page.getByTestId("glass-buttons-material-brand").click()
  const painted = await paintedSurface(page, "white")
  for (const rim of [painted.topRim, painted.bottomRim]) {
    expect(difference(rim, painted.center), `rim ${rim}, center ${painted.center}`).toBeGreaterThan(8)
    expect(rim.reduce((sum, channel) => sum + channel, 0), `rim should brighten the tint: ${rim}`).toBeGreaterThan(painted.center.reduce((sum, channel) => sum + channel, 0))
    expect(rim[2] - rim[0], `rim must keep the violet tint: ${rim}`).toBeGreaterThan(60)
  }
  for (const inset of [painted.topInset, painted.bottomInset]) {
    expect(difference(inset, painted.center), `light should stay near the edge: ${inset}, center ${painted.center}`).toBeLessThan(7)
  }
  expect(difference(painted.corner, [255, 255, 255]), `outside the capsule: ${painted.corner}`).toBeLessThanOrEqual(2)
})
