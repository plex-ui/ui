import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { h } from "vue"
import { ButtonLink as RButtonLink } from "../../packages/ui/src/components/Button"
import { ButtonGroup as RButtonGroup } from "../../packages/ui/src/components/ButtonGroup"
import { Input as RInput } from "../../packages/ui/src/components/Input"
import { ButtonLink as VButtonLink } from "../../packages/vue/src/components/Button"
import { ButtonGroup as VButtonGroup } from "../../packages/vue/src/components/ButtonGroup"
import { Input as VInput } from "../../packages/vue/src/components/Input"
import { mountVue } from "./harness"

// A glass that stands alone (a link of glass, a phone's search field, a group of links or fields) starts the
// document's lens watcher itself, so its lens does not wait for a Button, a Toolbar, Tabs or a TabBar to mount.

const { started } = vi.hoisted(() => ({ started: vi.fn() }))
vi.mock("@plexui/styles/glass", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  startGlassLenses: () => {
    started()
    return () => {}
  },
}))

afterEach(() => {
  cleanup()
  started.mockClear()
  document.body.innerHTML = ""
})

describe("a glass alone starts the lenses", () => {
  test("React: a link of glass, a search field, a group of links", () => {
    for (const element of [
      <RButtonLink href="/a" color="secondary" variant="soft" mobileMaterial="glass">A</RButtonLink>,
      <RInput type="search" variant="soft" placeholder="Search" />,
      <RButtonGroup>
        <a href="/b">B</a>
      </RButtonGroup>,
    ]) {
      started.mockClear()
      render(element)
      expect(started).toHaveBeenCalled()
      cleanup()
    }
  })

  test("Vue: a link of glass, a search field, a group of links", () => {
    for (const node of [
      () => h(VButtonLink, { href: "/a", color: "secondary", variant: "soft", mobileMaterial: "glass" }, () => "A"),
      () => h(VInput, { type: "search", variant: "soft", placeholder: "Search" }),
      () => h(VButtonGroup, null, () => h("a", { href: "/b" }, "B")),
    ]) {
      started.mockClear()
      const { unmount } = mountVue(node)
      expect(started).toHaveBeenCalled()
      unmount()
    }
  })
})
