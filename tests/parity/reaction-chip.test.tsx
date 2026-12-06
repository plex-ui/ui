import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement, type ComponentType, type ReactElement } from "react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { h, ref, type VNode } from "vue"
import { formatReactionCount as formatReact, ReactionChip as RReactionChip } from "../../packages/ui/src/components/ReactionChip"
import { formatReactionCount as formatVue, ReactionChip, ReactionChipAdd, ReactionChipGroup } from "../../packages/vue/src/components/ReactionChip"
import { formatReactionCount as formatNative } from "../../packages/react-native/src/components/Message/reactions"
import { flushVue, mountVue } from "./harness"
import { serializeDom } from "./normalize"
import { renderPair } from "./pair"

type Props = Record<string, unknown>
type AnyComponent = ComponentType<Props>

const RChip = RReactionChip as unknown as AnyComponent
const RGroup = RReactionChip.Group as unknown as AnyComponent
const RAdd = RReactionChip.Add as unknown as AnyComponent

// React className → Vue class
const vueProps = ({ className, ...props }: Props) => (className ? { ...props, class: className } : props)

afterEach(() => {
  cleanup()
})

describe("ReactionChip parity", () => {
  const chipCases: Array<[string, Props]> = [
    ["defaults", { emoji: "🔥", count: 1 }],
    ["pressed", { emoji: "🔥", count: 2, pressed: true }],
    ["people, a tooltip's trigger", { emoji: "👍", count: 3, people: ["Ada", "Ben", "You"] }],
    ["a count in thousands", { emoji: "❤️", count: 1234 }],
    ["size xs", { emoji: "🎉", count: 4, size: "xs" }],
    ["disabled", { emoji: "🎉", count: 4, disabled: true }],
    ["the caller's name, class and attributes", { "emoji": "😂", "count": 7, "aria-label": "Laughing, 7", "className": "mine", "data-testid": "chip", "id": "laugh" }],
  ]

  test.each(chipCases)("chip: %s", async (_name, props) => {
    const { react, vue } = await renderPair(createElement(RChip, props), () => h(ReactionChip as never, vueProps(props)))
    expect(vue).toBe(react)
  })

  test("an emoji of the app's own, a picture: no name of its own", async () => {
    const picture = { src: "/party.png", alt: "" }
    const { react, vue } = await renderPair(createElement(RChip, { emoji: createElement("img", picture), count: 2 }), () => h(ReactionChip as never, { count: 2 }, { emoji: () => h("img", picture) }))
    expect(vue).toBe(react)
    expect(react).not.toContain("aria-label")
  })

  const groupCases: Array<[string, Props, Props]> = [
    ["defaults", {}, {}],
    ["size sm for all", { size: "sm" }, {}],
    ["its own name and class, the add's name", { "aria-label": "Reactions to Ada's comment", "className": "row" }, { "aria-label": "React" }],
  ]

  test.each(groupCases)("group: %s", async (_name, groupProps, addProps) => {
    const react = createElement(RGroup, groupProps, createElement(RChip, { emoji: "🔥", count: 1, pressed: true }), createElement(RChip, { emoji: "👀", count: 2 }), createElement(RAdd, addProps))
    const vue = () =>
      h(ReactionChipGroup as never, vueProps(groupProps), {
        default: () => [h(ReactionChip as never, { emoji: "🔥", count: 1, pressed: true }), h(ReactionChip as never, { emoji: "👀", count: 2 }), h(ReactionChipAdd as never, vueProps(addProps))],
      })
    const pair = await renderPair(react, vue)
    expect(pair.vue).toBe(pair.react)
    expect(pair.react).toContain('role="group"')
  })

  test("a count reads as the messenger prints it, on every kit", () => {
    for (const count of [0, 7, 999, 1000, 1049, 1234, 12_345, 999_999, 1_250_000, 3_400_000_000, -2, 4.7]) {
      expect(formatVue(count)).toBe(formatReact(count))
      expect(formatNative(count)).toBe(formatReact(count))
    }
    expect([1000, 1234, 12_345, 1_250_000].map(formatReact)).toEqual(["1K", "1.2K", "12.3K", "1.2M"])
  })
})

describe("ReactionChip behaviour parity", () => {
  // A press asks for the other state; a caller's click that prevents it asks for none
  const presses = async (mount: (onPressedChange: (pressed: boolean) => void, prevent: boolean) => Promise<() => void>) => {
    const asked: boolean[] = []
    for (const prevent of [false, true]) {
      const unmount = await mount((pressed) => asked.push(pressed), prevent)
      await act(async () => {
        fireEvent.click(document.querySelector("[data-reaction-chip]")!)
      })
      await flushVue()
      unmount()
    }
    return asked
  }

  test("a press asks to add one's own or take it back, unless the caller's click prevents it", async () => {
    const react = await presses(async (onPressedChange, prevent) => {
      const element: ReactElement = createElement(RChip, { emoji: "🔥", count: 2, pressed: true, onPressedChange, onClick: prevent ? (event: Event) => event.preventDefault() : undefined })
      await act(async () => {
        render(element)
      })
      return cleanup
    })
    const vue = await presses(async (onPressedChange, prevent) => {
      const { unmount } = mountVue((): VNode => h(ReactionChip as never, { "emoji": "🔥", "count": 2, "pressed": true, "onUpdate:pressed": onPressedChange, "onClick": prevent ? (event: Event) => event.preventDefault() : undefined }))
      await flushVue()
      return unmount
    })
    expect(react).toEqual([false])
    expect(vue).toEqual(react)
  })

  test("a disabled chip asks for nothing", async () => {
    const onPressedChange = vi.fn()
    await act(async () => {
      render(createElement(RChip, { emoji: "🔥", count: 2, disabled: true, onPressedChange }))
    })
    await act(async () => {
      fireEvent.click(document.querySelector("[data-reaction-chip]")!)
    })
    cleanup()
    const { unmount } = mountVue(() => h(ReactionChip as never, { "emoji": "🔥", "count": 2, "disabled": true, "onUpdate:pressed": onPressedChange }))
    await flushVue()
    fireEvent.click(document.querySelector("[data-reaction-chip]")!)
    await flushVue()
    unmount()
    expect(onPressedChange).not.toHaveBeenCalled()
    expect(serializeDom()).toBe("")
  })

  test("the first person named or the last gone keeps the chip, and the focus on it", async () => {
    const focusKept = async (rerender: (people: string[]) => Promise<void>) => {
      const kept: boolean[] = []
      for (const people of [["Ada"], ["Ada", "You"], []]) {
        const chip = document.querySelector<HTMLElement>("[data-reaction-chip]")!
        chip.focus()
        await rerender(people)
        kept.push(document.activeElement === chip && document.querySelector("[data-reaction-chip]") === chip)
      }
      return kept
    }
    const { rerender } = render(createElement(RChip, { emoji: "🔥", count: 0 }))
    const react = await focusKept(async (people) => {
      await act(async () => rerender(createElement(RChip, { emoji: "🔥", count: people.length, people })))
    })
    cleanup()
    const people = ref<string[]>([])
    const { unmount } = mountVue(() => h(ReactionChip as never, { emoji: "🔥", count: people.value.length, people: people.value }))
    await flushVue()
    const vue = await focusKept(async (next) => {
      people.value = next
      await flushVue()
    })
    unmount()
    expect(react).toEqual([true, true, true])
    expect(vue).toEqual(react)
  })
})
