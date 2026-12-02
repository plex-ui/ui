import { readFileSync } from "node:fs"
import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { Button as RButton } from "../../packages/ui/src/components/Button"
import { ButtonGroup as RButtonGroup } from "../../packages/ui/src/components/ButtonGroup"
import { Home as RHome, Images as RImages } from "../../packages/ui/src/components/Icon"
import { TabBar as RTabBar } from "../../packages/ui/src/components/TabBar"
import { Tabs as RTabs } from "../../packages/ui/src/components/Tabs"
import { Toolbar as RToolbar } from "../../packages/ui/src/components/Toolbar"
import { LENS_CANDIDATES, LENS_MARK, LENS_PROPERTY } from "../../packages/styles/src/glass"

// iOS 27.2 bends what is under the rim of every glass of its bars, buttons of every size, groups, segmented controls,
// a tab bar's circles (ref-app glass-lens). In Chromium the web kit draws that lens on each glass its CSS marks
// (--glass-lens: 1): one watcher for the document finds them (LENS_CANDIDATES), and the CSS puts the lens after the
// glass's frost behind the same gate as the tab bar's capsule (the Android look, a theme's none).

const LENS = "var(--glass-refraction-gate, var(--glass-refraction,))"
const read = (path: string) => readFileSync(`${process.cwd()}/packages/styles/src/${path}`, "utf8")
const FILES = [
  "components/Button/Button.module.css",
  "components/ButtonGroup/ButtonGroup.module.css",
  "components/Page/Page.module.css",
  "components/TabBar/TabBar.module.css",
  "components/Toolbar/Toolbar.module.css",
  "styles/touch.css",
]

/** The body of each rule (its declarations up to the first nested rule) that writes the lens. */
const lensRules = (css: string) => {
  const bodies: string[] = []
  for (let at = css.indexOf(LENS); at > -1; at = css.indexOf(LENS, at + 1)) {
    const open = css.lastIndexOf("{", at)
    const close = css.indexOf("}", at)
    const nested = css.indexOf("{", at)
    bodies.push(css.slice(open + 1, nested > -1 && nested < close ? nested : close))
  }
  return bodies
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe("the lens of every glass of the bars", () => {
  test("each glass that takes the lens marks itself for it, once in each rule", () => {
    let rules = 0
    for (const file of FILES) {
      for (const body of lensRules(read(file))) {
        rules++
        expect(body, file).toContain(`${LENS_MARK}: 1;`)
      }
    }
    // Buttons (glass, clear), a toolbar's capsule, buttons and fields, a group's capsule, field, select and
    // buttons, a page's header buttons, a tab bar's circles and accessory, small and large segmented controls
    expect(rules).toBeGreaterThanOrEqual(14)
  })

  test("the lens and its mark stay on their glass, and go at once on the Android look or a theme's none", () => {
    const css = read("styles/mobile-materials.css")
    expect(css).toContain('@property --glass-lens {\n  syntax: "*";\n  inherits: false;\n}')
    expect(css).toContain('@property --glass-refraction {\n  syntax: "*";\n  inherits: false;\n}')
    expect(css).toContain('[data-platform="android"] {\n  --glass-refraction-gate: opacity(1);\n}')
    expect(css).toContain("@container style(--mobile-glass-web-refraction: none) {\n  * {\n    --glass-refraction-gate: opacity(1);")
    // A capsule's buttons are of its glass, and the tab bar's capsule keeps a lens of its own
    expect(read("components/Toolbar/Toolbar.module.css")).toContain("--mobile-glass-backdrop-filter: none;\n      /* Of the capsule's glass, whatever the bar's button rules below say of a button's own */\n      --glass-lens: none !important;")
    expect(read("components/TabBar/TabBar.module.css")).toContain(".Tabs {\n    --glass-lens: none;")
    expect(read("components/ButtonGroup/ButtonGroup.module.css")).toContain("/* Of the capsule's glass, whatever a button's own material says */\n      --glass-lens: none !important;")
  })

  test("the watcher finds every glass the kit's bars render", () => {
    const { container } = render(
      <>
        <RToolbar>
          <RToolbar.Leading>
            <RButton color="secondary" variant="soft" uniform>Back</RButton>
          </RToolbar.Leading>
          <RToolbar.Trailing>
            <RToolbar.Group>
              <RButton color="secondary" variant="ghost" uniform>A</RButton>
              <RButton color="secondary" variant="ghost" uniform>B</RButton>
            </RToolbar.Group>
          </RToolbar.Trailing>
        </RToolbar>
        <RButtonGroup>
          <RButton color="secondary" variant="soft">One</RButton>
        </RButtonGroup>
        <RTabs value="a" onChange={() => {}} variant="segmented" aria-label="Look">
          <RTabs.Tab value="a">A</RTabs.Tab>
          <RTabs.Tab value="b">B</RTabs.Tab>
        </RTabs>
        <RTabBar value="home" accessory="Playing" search={{ value: "search" }} prominent={{ value: "new", label: "New", icon: <RImages /> }}>
          <RTabBar.Item value="home" label="Home" icon={<RHome />} />
        </RTabBar>
      </>,
    )
    const found = new Set(Array.from(container.querySelectorAll(LENS_CANDIDATES)))
    const glass = [
      ...Array.from(container.querySelectorAll("button[data-variant]")),
      container.querySelector('[data-toolbar] [role="group"]'),
      container.querySelector('[data-slot="button-group"]'),
      container.querySelector('[data-variant="segmented"][data-orientation]'),
      container.querySelector('[data-value="search"]'),
      container.querySelector('[data-value="new"]'),
      container.querySelector("[data-glass-lens]"),
    ]
    for (const element of glass) {
      expect(element).not.toBeNull()
      expect(found.has(element!)).toBe(true)
    }
  })

  test("in Chromium it draws a lens of each marked glass's size, none on plain ones, and follows them", async () => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36")
    const watched = new Set<Element>()
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private callback: (entries: Array<{ target: Element }>) => void) {}
        observe(target: Element) {
          watched.add(target)
          this.callback([{ target }])
        }
        unobserve(target: Element) {
          watched.delete(target)
        }
        disconnect() {}
      },
    )
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: () => {},
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,")
    vi.stubGlobal("getComputedStyle", (element: HTMLElement) => ({
      getPropertyValue: (name: string) => (name === LENS_MARK ? (element.dataset.mark ?? "") : ""),
      borderTopLeftRadius: element.dataset.radius ?? "22px",
    }))
    const sized = (element: HTMLElement, width: number) => {
      Object.defineProperty(element, "offsetWidth", { configurable: true, get: () => width })
      Object.defineProperty(element, "offsetHeight", { configurable: true, get: () => 44 })
      return element
    }
    document.body.innerHTML = '<div role="group" data-mark="1"></div><button data-variant="soft"></button>'
    const group = sized(document.querySelector<HTMLElement>('[role="group"]')!, 96)
    const plain = sized(document.querySelector<HTMLElement>("button")!, 44)
    const { startGlassLenses } = await import("../../packages/styles/src/glass")
    startGlassLenses()
    startGlassLenses()
    vi.advanceTimersByTime(130)
    expect(group.style.getPropertyValue(LENS_PROPERTY)).toBe("url(#plex-glass-lens-96x44r22)")
    expect(plain.style.getPropertyValue(LENS_PROPERTY)).toBe("")

    // A glass that comes later, and a plain one its bar makes glass, take theirs
    const later = sized(document.createElement("button"), 44)
    later.dataset.variant = "ghost"
    later.dataset.mark = "1"
    document.body.append(later)
    plain.dataset.mark = "1"
    plain.setAttribute("data-color", "secondary")
    await Promise.resolve()
    vi.advanceTimersByTime(130)
    expect(later.style.getPropertyValue(LENS_PROPERTY)).toBe("url(#plex-glass-lens-44x44r22)")
    expect(plain.style.getPropertyValue(LENS_PROPERTY)).toBe("url(#plex-glass-lens-44x44r22)")

    // A button that turns round at the same size (pill) takes a lens of its new corners
    plain.dataset.radius = "11px"
    await Promise.resolve()
    vi.advanceTimersByTime(130)
    expect(plain.style.getPropertyValue(LENS_PROPERTY)).toBe("url(#plex-glass-lens-44x44r22)")
    plain.setAttribute("data-pill", "")
    await Promise.resolve()
    vi.advanceTimersByTime(130)
    expect(plain.style.getPropertyValue(LENS_PROPERTY)).toBe("url(#plex-glass-lens-44x44r11)")

    // One that goes is let go
    later.remove()
    await Promise.resolve()
    expect(watched.has(later)).toBe(false)
    expect(watched.has(group)).toBe(true)
    document.body.innerHTML = ""
  })
})
