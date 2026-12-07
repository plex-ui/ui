import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement, type ComponentType } from "react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { h, ref, type VNode } from "vue"
import {
  CommentPin as RCommentPin,
  CommentPinLeader as RCommentPinLeader,
  commentPinCorner as cornerReact,
  commentPinCursor as cursorReact,
} from "../../packages/ui/src/components/CommentPin"
import { CommentPin, CommentPinLeader, commentPinCorner as cornerVue, commentPinCursor as cursorVue } from "../../packages/vue/src/components/CommentPin"
import { flushVue, mountVue } from "./harness"
import { serializeDom } from "./normalize"
import { renderPair } from "./pair"

type Props = Record<string, unknown>
type AnyComponent = ComponentType<Props>

const RPin = RCommentPin as unknown as AnyComponent
const RLeader = RCommentPinLeader as unknown as AnyComponent

// React className → Vue class
const vueProps = ({ className, ...props }: Props) => (className ? { ...props, class: className } : props)
const people = (names: string[]) => names.map((name) => createElement("span", { key: name, "data-person": name }, name[0]))
const vuePeople = (names: string[]) => names.map((name) => h("span", { "data-person": name }, name[0]))
const press = () => {}
const card = { author: "Ada Lovelace", time: "2m", timeTitle: "7 December, 10:02", text: "The title wraps on a small phone.", replies: "3 replies" }

// Vue's invoker skips a listener attached in the same millisecond as the event
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

afterEach(() => {
  cleanup()
})

describe("CommentPin parity", () => {
  const pinCases: Array<[string, Props]> = [
    ["a mark only: the new comment's spot", { "x": 0.4, "y": 0.5, "tone": "new", "aria-label": "The new comment's spot" }],
    ["read, a press", { "x": 0.4, "y": 0.5, "aria-label": "Comment by Ada", "onClick": press }],
    ["new", { "x": 0.4, "y": 0.5, "tone": "new", "aria-label": "Comment by Ada", "onClick": press }],
    ["resolved", { "x": 0.4, "y": 0.5, "tone": "resolved", "aria-label": "Comment by Ada", "onClick": press }],
    ["selected", { "x": 0.4, "y": 0.5, "selected": true, "aria-label": "Comment by Ada", "onClick": press }],
    ["dimmed", { "x": 0.4, "y": 0.5, "dimmed": true, "aria-label": "Comment by Ada", "onClick": press }],
    ["at the top right edges: its corner turns", { "x": 0.95, "y": 0.02, "aria-label": "Comment by Ada", "onClick": press }],
    ["a corner of the caller's", { "x": 0.4, "y": 0.5, "corner": "top-right", "aria-label": "Comment by Ada", "onClick": press }],
    ["in a box drawn at half its size", { "x": 0.4, "y": 0.5, "scale": 0.5, "aria-label": "Comment by Ada", "onClick": press }],
    ["a card, closed", { "x": 0.4, "y": 0.5, "aria-label": "Comment by Ada", card }],
    ["the caller's class and attributes", { "x": 0.4, "y": 0.5, "aria-label": "Comment by Ada", "onClick": press, "className": "mine", "data-testid": "pin", "id": "pin-1", "style": { zIndex: 2 } }],
  ]

  test.each(pinCases)("pin: %s", async (_name, props) => {
    const { react, vue } = await renderPair(createElement(RPin, props, people(["Ada", "Ben"])), () => h(CommentPin as never, vueProps(props), () => vuePeople(["Ada", "Ben"])))
    expect(vue).toBe(react)
    expect(react).toContain("data-corner")
  })

  test("hovered it opens into its card, focused too, and closes as the pointer leaves; selected it stays closed", async () => {
    const steps = async (flush: () => Promise<void>, pin: () => HTMLElement, select: () => Promise<void>) => {
      const seen: string[] = []
      fireEvent.mouseEnter(pin())
      await flush()
      seen.push(serializeDom())
      fireEvent.mouseLeave(pin())
      await flush()
      seen.push(serializeDom())
      await act(async () => pin().focus())
      await flush()
      seen.push(serializeDom())
      await act(async () => pin().blur())
      await select()
      fireEvent.mouseEnter(pin())
      await flush()
      seen.push(serializeDom())
      return seen
    }
    const pin = () => document.querySelector<HTMLElement>("[data-tone]")!
    const props = { "x": 0.4, "y": 0.5, "tone": "new", "aria-label": "Comment by Ada", card, "onClick": press }

    // React's card takes all the people as a prop, Vue's from its slot
    const reactPin = (selected: boolean) => createElement(RPin, { ...props, card: { ...card, people: people(["Ada", "Ben", "Chloé"]) }, selected }, people(["Ada", "Ben"]))
    const { rerender } = render(reactPin(false))
    const react = await steps(
      async () => {},
      pin,
      async () => {
        await act(async () => rerender(reactPin(true)))
      },
    )
    cleanup()

    let selectVue = () => {}
    const { unmount } = mountVue((): VNode => {
      return h(
        {
          data: () => ({ selected: false }),
          created() {
            selectVue = () => {
              ;(this as unknown as { selected: boolean }).selected = true
            }
          },
          render() {
            const selected = (this as unknown as { selected: boolean }).selected
            return h(CommentPin as never, { ...props, selected }, { "default": () => vuePeople(["Ada", "Ben"]), "card-people": () => vuePeople(["Ada", "Ben", "Chloé"]) })
          },
        } as never,
      )
    })
    await flushVue()
    await settle()
    const vue = await steps(flushVue, pin, async () => {
      selectVue()
      await flushVue()
      await settle()
    })
    unmount()

    expect(vue).toEqual(react)
    expect(react[0]).toContain("data-open")
    // Open, its people stay in it beside the card's (hidden): a press begun on them still ends on the pin
    expect(react[0].match(/data-person="Ada"/g)).toHaveLength(2)
    expect(react[0]).toContain("The title wraps on a small phone.")
    expect(react[0]).toContain("3 replies")
    expect(react[0]).toContain('title="7 December, 10:02"')
    expect(react[1]).not.toContain("data-open")
    expect(react[2]).toContain("data-open")
    expect(react[3]).not.toContain("data-open")
    expect(react[3]).toContain("data-selected")
  })

  test("an open card the clipping box would cut turns to the side with more room, across and down, no wider than the room or its token", async () => {
    // A clipping box 240 by 420 (1000 wide for one), the pin 32 square over its spot and to its right, the card's own size
    // 200 by 90 (jsdom spreads no overflow shorthand, so both axes are set)
    let clipWidth = 240
    const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) })
    const spy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.clip != null) return rect(0, 0, clipWidth, 420) as DOMRect
      if (this.dataset.tone != null) {
        const spotX = (parseFloat(this.style.left) / 100) * clipWidth
        const spotY = (parseFloat(this.style.top) / 100) * 420
        return rect(spotX, spotY - 32, 32, 32) as DOMRect
      }
      if (this.dataset.corner != null) {
        // The card at its own size, or at the cap a fitting gave it
        const cap = /(\d+)px\)$/.exec(this.style.maxWidth)
        return rect(0, 0, cap ? Math.min(200, Number(cap[1])) : 200, 90) as DOMRect
      }
      return rect(0, 0, 0, 0) as DOMRect
    })
    const cases: Array<[number, number, number, string, string | null]> = [
      [240, 0.8, 0.5, "bottom-right", "min(var(--comment-pin-card-max-width), 192px)"],
      [240, 0.3, 0.12, "top-left", "min(var(--comment-pin-card-max-width), 168px)"],
      [1000, 0.85, 0.5, "bottom-right", null],
      [1000, 0.3, 0.5, "bottom-left", null],
    ]
    const read = () => {
      const shown = document.querySelector<HTMLElement>("[data-open] > [data-corner]")
      return shown ? `${shown.dataset.corner} ${shown.style.maxWidth || null}` : "closed"
    }
    try {
      for (const [width, x, y, corner, maxWidth] of cases) {
        clipWidth = width
        const props = { "x": x, "y": y, "aria-label": "Comment by Ada", card }
        // A new card while it is open (its words edited) keeps the fitting: measured again without its cap
        const pinIn = (pinProps: Props) => createElement("div", { "data-clip": "", "style": { overflowX: "hidden", overflowY: "hidden" } }, createElement(RPin, pinProps, people(["Ada"])))
        const { rerender } = render(pinIn(props))
        fireEvent.mouseEnter(document.querySelector("button")!)
        await act(async () => {})
        await act(async () => rerender(pinIn({ ...props, card: { ...card, author: "Ada L." } })))
        const react = read()
        cleanup()
        const shownCard = ref(card)
        const { unmount } = mountVue((): VNode => h("div", { "data-clip": "", "style": { overflowX: "hidden", overflowY: "hidden" } }, [h(CommentPin as never, { ...props, card: shownCard.value }, () => vuePeople(["Ada"]))]))
        await flushVue()
        await settle()
        fireEvent.mouseEnter(document.querySelector("button")!)
        await flushVue()
        await flushVue()
        shownCard.value = { ...card, author: "Ada L." }
        await flushVue()
        await flushVue()
        const vue = read()
        unmount()
        expect([react, vue]).toEqual([`${corner} ${maxWidth}`, `${corner} ${maxWidth}`])
      }
    } finally {
      spy.mockRestore()
    }
  })

  test("a press reaches the caller in both", async () => {
    const onReact = vi.fn()
    render(createElement(RPin, { "x": 0.4, "y": 0.5, "aria-label": "Comment by Ada", "onClick": onReact }))
    fireEvent.click(document.querySelector("button")!)
    cleanup()

    const onVue = vi.fn()
    const { unmount } = mountVue((): VNode => h(CommentPin as never, { "x": 0.4, "y": 0.5, "aria-label": "Comment by Ada", "onClick": onVue }))
    await flushVue()
    await settle()
    fireEvent.click(document.querySelector("button")!)
    unmount()
    expect(onReact).toHaveBeenCalledTimes(1)
    expect(onVue).toHaveBeenCalledTimes(1)
  })

  const leaderCases: Array<[string, Props]> = [
    ["to the right", { x: 0.3, y: 0.2, side: "right" }],
    ["to the left, past the frame", { x: 0.3, y: 0.2, side: "left", overhang: 36 }],
    ["in a box drawn at half its size", { x: 0.3, y: 0.2, side: "right", overhang: 24, scale: 0.5, className: "mine" }],
  ]

  test.each(leaderCases)("leader: %s", async (_name, props) => {
    const { react, vue } = await renderPair(createElement(RLeader, props), () => h(CommentPinLeader as never, vueProps(props)))
    expect(vue).toBe(react)
  })

  test("the corner a spot takes and the pointer's drawing are the same rule on both kits", () => {
    for (const [x, y] of [
      [0.5, 0.5],
      [0.95, 0.5],
      [0.5, 0.02],
      [0.95, 0.02],
    ])
      expect(cornerVue(x, y)).toBe(cornerReact(x, y))
    expect(cornerReact(0.95, 0.02)).toBe("top-right")
    expect(cornerReact(0.5, 0.5)).toBe("bottom-left")
    const look = { size: 24, line: 2, fill: "rgb(255, 255, 255)", stroke: "rgb(13, 13, 13)" }
    const cursor = cursorReact(look)
    expect(cursorVue(look)).toBe(cursor)
    expect(cursor).toMatch(/^url\("data:image\/svg\+xml,.+"\) 1 23, crosshair$/)
    expect(decodeURIComponent(cursor!)).toContain('stroke="rgb(13, 13, 13)"')
    expect(cursorReact({ ...look, size: 0 })).toBeUndefined()
  })
})
