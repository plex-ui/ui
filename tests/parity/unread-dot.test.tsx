import { cleanup } from "@testing-library/react"
import { createElement, type ComponentType } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { h } from "vue"
import { UnreadDot as RUnreadDot } from "../../packages/ui/src/components/UnreadDot"
import { UnreadDot } from "../../packages/vue/src/components/UnreadDot"
import { renderPair } from "./pair"

type Props = Record<string, unknown>
const RDot = RUnreadDot as unknown as ComponentType<Props>

// React className → Vue class
const vueProps = ({ className, ...props }: Props) => (className ? { ...props, class: className } : props)

afterEach(() => {
  cleanup()
})

describe("UnreadDot parity", () => {
  const cases: Array<[string, Props]> = [
    ["by default: md, hidden from a screen reader", {}],
    ["small", { size: "sm" }],
    ["large", { size: "lg" }],
    ["named: an image a screen reader names", { "aria-label": "Unread" }],
    ["named by another element", { "aria-labelledby": "row-1" }],
    ["the caller's class and attributes", { "className": "mine", "data-testid": "dot", "id": "dot-1", "title": "New" }],
  ]

  test.each(cases)("%s", async (_name, props) => {
    const { react, vue } = await renderPair(createElement(RDot, props), () => h(UnreadDot as never, vueProps(props)))
    expect(vue).toBe(react)
    if (props["aria-label"] != null || props["aria-labelledby"] != null) {
      expect(react).toContain('role="img"')
      expect(react).not.toContain("aria-hidden")
    } else expect(react).toContain('aria-hidden="true"')
  })
})
