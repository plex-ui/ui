import { cleanup, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

const docs = vi.hoisted(() => ({ pathname: "/components/index-bar", mode: "full", open: false }))
vi.mock("fumadocs-core/framework", () => ({ usePathname: () => docs.pathname }))
vi.mock("fumadocs-ui/components/sidebar/base", () => ({ useSidebar: () => ({ open: docs.open, mode: docs.mode }) }))

const ROW = 40
const HEIGHT = 400
const pages = Array.from({ length: 50 }, (_, index) => `/components/page-${index}`)

// jsdom lays nothing out: a list of 40px rows in a 400px view, moved by its own scrollTop
beforeEach(() => {
  vi.resetModules()
  Object.assign(docs, { mode: "full", open: false })
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const list = this.closest(".overscroll-contain")
    if (!list || this === list) return new DOMRect(0, 0, 200, HEIGHT)
    return new DOMRect(0, [...list.querySelectorAll("a")].indexOf(this as HTMLAnchorElement) * ROW - list.scrollTop, 200, ROW)
  })
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

const load = async () => (await import("../../components/layout/KeepSidebarPosition")).KeepSidebarPosition

function shell(Keep: Awaited<ReturnType<typeof load>>, framework: string, section = "components") {
  return (
    // A framework's layout of its own: another key mounts the sidebar anew
    <div key={framework}>
      <aside id={docs.mode === "drawer" ? "nd-sidebar-mobile" : "nd-sidebar"}>
        <div className="overscroll-contain">
          {pages.map((page) => <a key={page} href={page} data-active={page === docs.pathname}>{page}</a>)}
        </div>
      </aside>
      <Keep section={section} />
    </div>
  )
}
const list = () => document.querySelector<HTMLElement>(".overscroll-contain")!
const scrollTo = (top: number) => { list().scrollTop = top; list().dispatchEvent(new Event("scroll")) }

describe("docs sidebar position", () => {
  test("a link to another framework keeps the list where the reader left it", async () => {
    const Keep = await load()
    docs.pathname = pages[20]
    const view = render(shell(Keep, "react"))
    scrollTo(700)
    const before = list()
    docs.pathname = pages[22]
    view.rerender(shell(Keep, "react-native"))
    expect(list()).not.toBe(before)
    expect(list().scrollTop).toBe(700)
  })

  test("a page opened by its address shows its link in the middle; one near the top leaves the list alone", async () => {
    const Keep = await load()
    docs.pathname = pages[30]
    const view = render(shell(Keep, "react"))
    expect(list().scrollTop).toBe(30 * ROW - (HEIGHT - ROW) / 2)
    view.unmount()
    vi.resetModules()
    docs.pathname = pages[3]
    render(shell(await load(), "react"))
    expect(list().scrollTop).toBe(0)
  })

  test("the arrows and the search reveal a link that is out of sight and never move a visible one", async () => {
    const Keep = await load()
    docs.pathname = pages[5]
    const view = render(shell(Keep, "react"))
    docs.pathname = pages[6]
    view.rerender(shell(Keep, "react"))
    expect(list().scrollTop).toBe(0)
    docs.pathname = pages[40]
    view.rerender(shell(Keep, "react"))
    expect(list().scrollTop).toBe(40 * ROW - (HEIGHT - ROW) / 2)
  })

  test("another section's list has a position of its own", async () => {
    const Keep = await load()
    docs.pathname = pages[20]
    const view = render(shell(Keep, "react"))
    scrollTo(700)
    docs.pathname = pages[1]
    view.rerender(shell(Keep, "docs", "docs"))
    expect(list().scrollTop).toBe(0)
  })

  test("a sidebar hidden on a phone never overwrites the drawer's place", async () => {
    const Keep = await load()
    Object.assign(docs, { mode: "drawer", open: true, pathname: pages[20] })
    const view = render(shell(Keep, "react"))
    scrollTo(700)
    // Another framework's layout comes up as the desktop's first, its sidebar hidden: it has no size and does not scroll
    const drawn = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation()!
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(() => new DOMRect(0, 0, 0, 0))
    Object.assign(docs, { mode: "full", open: false, pathname: pages[22] })
    view.rerender(shell(Keep, "vue"))
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(drawn)
    Object.assign(docs, { mode: "drawer", open: true })
    view.rerender(shell(Keep, "vue drawer"))
    expect(list().scrollTop).toBe(700)
  })

  test("the phone's drawer opens at the current page", async () => {
    const Keep = await load()
    Object.assign(docs, { mode: "drawer", open: true, pathname: pages[30] })
    render(shell(Keep, "react"))
    expect(list().scrollTop).toBe(30 * ROW - (HEIGHT - ROW) / 2)
  })
})
