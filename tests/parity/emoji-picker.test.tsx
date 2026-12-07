import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement, type ComponentType } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { h } from "vue"
import { EmojiPicker as REmojiPicker, emojiPickerSections as reactSections } from "../../packages/ui/src/components/EmojiPicker"
import { EmojiPicker, emojiPickerSections as vueSections } from "../../packages/vue/src/components/EmojiPicker"
import { flushVue, mountVue } from "./harness"
import { renderPair } from "./pair"

type Props = Record<string, unknown>
const RPicker = REmojiPicker as unknown as ComponentType<Props>

const WAVE = ["👋🏻", "👋🏼", "👋🏽", "👋🏾", "👋🏿"]
const EMOJIS = [
  { symbol: "😀", name: "Grinning face", group: "Smileys & Emotion" },
  { symbol: "😂", name: "Face with tears of joy", group: "Smileys & Emotion", keywords: ["laugh", "lol"] },
  { symbol: "🙂", name: "Slightly smiling face", group: "Smileys & Emotion" },
  { symbol: "👋", name: "Waving hand", group: "People & Body", skins: WAVE },
  { symbol: "👍", name: "Thumbs up", group: "People & Body", skins: ["👍🏻", "👍🏼", "👍🏽", "👍🏾", "👍🏿"] },
  { symbol: "🐶", name: "Dog face", group: "Animals & Nature", keywords: ["puppy"] },
  { symbol: "🦖", name: "T-rex", group: "Animals & Nature" },
]
const GROUPS = [
  { id: "Smileys & Emotion", label: "Smileys & Emotion" },
  { id: "People & Body", label: "People & Body" },
  { id: "Animals & Nature", label: "Animals & Nature" },
]

afterEach(() => {
  cleanup()
})

describe("EmojiPicker parity", () => {
  test("the sections: recents first (one unknown standing as itself), the groups in their order, a search's finds", () => {
    const shape = (sections: ReturnType<typeof reactSections>) => sections.map(({ id, label, emojis }) => [id, label, emojis.map((emoji) => emoji.symbol).join("")])
    for (const sections of [reactSections, vueSections]) {
      expect(shape(sections(EMOJIS, [...GROUPS].reverse(), ["🐶", "🫠", "🐶"], "Frequently used", ""))).toEqual([
        ["recents", "Frequently used", "🐶🫠"],
        ["group:Animals & Nature", "Animals & Nature", "🐶🦖"],
        ["group:People & Body", "People & Body", "👋👍"],
        ["group:Smileys & Emotion", "Smileys & Emotion", "😀😂🙂"],
      ])
      // Every word typed begins a word of the name or the keywords; a toned symbol finds its emoji
      const found = (query: string) => sections(EMOJIS, GROUPS, [], "", query)[0].emojis.map((emoji) => emoji.symbol).join("")
      expect([found("t rex"), found("pup"), found("LAUGH"), found("face"), found("👋🏽"), found("zebra")]).toEqual(["🦖", "🐶", "😂", "😀😂🙂🐶", "👋", ""])
    }
  })

  const cases: Array<[string, Props]> = [
    ["defaults", {}],
    ["recents and a skin tone", { recents: ["👍", "🐶"], defaultSkinTone: 3 }],
    ["four to a row, its own names and style", { columns: 4, searchPlaceholder: "Find", groupsLabel: "Groups", skinToneLabel: "Tone", className: "mine", style: { maxHeight: "20rem" } }],
    ["the hand at the search's end", { skinTonePicker: "hand", defaultSkinTone: 2 }],
    ["its own sizes", { size: "md", tabsSize: "sm" }],
  ]

  test.each(cases)("DOM: %s", async (_name, props) => {
    const all = { emojis: EMOJIS, groups: GROUPS, autoFocus: false, onSelect: () => {}, ...props }
    const { className, ...rest } = all as Props
    const { react, vue } = await renderPair(createElement(RPicker, all), () => h(EmojiPicker as never, className ? { ...rest, class: className } : rest))
    expect(vue).toBe(react)
    expect(react).toContain('aria-label="Waving hand"')
  })

  test("the tone: a swatch at the foot by default, the hand as an option, neither with no emoji taking tones; the sizes", async () => {
    const shape = async (props: Props, emojis = EMOJIS) => {
      const all = { emojis, groups: GROUPS, autoFocus: false, onSelect: () => {}, ...props }
      const { react, vue } = await renderPair(createElement(RPicker, all), () => h(EmojiPicker as never, all))
      expect(vue).toBe(react)
      const box = document.createElement("div")
      box.innerHTML = react
      const tone = box.querySelector('[aria-label^="Skin tone"]')
      return {
        swatch: tone?.querySelector("[data-tone]")?.getAttribute("data-tone") ?? null,
        name: tone?.getAttribute("aria-label") ?? null,
        hand: box.querySelector('[aria-expanded][aria-label="Skin tone"]')?.textContent?.replace(/[\s"]/g, "") ?? null,
        sizes: box.querySelector("[style*=\"emoji-picker-columns\"]")?.getAttribute("style") ?? null,
      }
    }
    expect(await shape({ defaultSkinTone: 4 })).toEqual({ swatch: "4", name: "Skin tone: Medium-dark", hand: null, sizes: "--emoji-picker-columns: 9; --emoji-picker-search-size: var(--control-size-lg)" })
    expect(await shape({ skinTonePicker: "hand", defaultSkinTone: 1 })).toMatchObject({ swatch: null, hand: "✋🏻" })
    expect(await shape({}, EMOJIS.map(({ skins: _skins, ...emoji }) => emoji))).toMatchObject({ swatch: null, name: null, hand: null })
    expect(await shape({ skinTonePicker: "hand" }, EMOJIS.map(({ skins: _skins, ...emoji }) => emoji))).toMatchObject({ swatch: null, name: null, hand: null })
  })

  test("the swatch's menu: the six tones, the chosen one checked, a tone taken by the pointer and by the keys", async () => {
    const run = async (mount: (tones: number[]) => () => void, flush: () => Promise<void>) => {
      const tones: number[] = []
      const unmount = mount(tones)
      await flush()
      const log: string[] = []
      const trigger = () => document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!
      const open = async () => {
        fireEvent.keyDown(trigger(), { key: "Enter" })
        await flush()
        await flush()
      }
      const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
      await open()
      log.push(items().map((item) => `${item.textContent}${item.getAttribute("aria-checked") === "true" ? "✓" : ""}:${item.querySelector("[data-tone]")?.getAttribute("data-tone")}`).join(" "))
      fireEvent.click(items()[4])
      await flush()
      await flush()
      log.push(`${trigger().getAttribute("aria-label")} ${trigger().querySelector("[data-tone]")?.getAttribute("data-tone")} hand ${document.querySelector('button[aria-label="Waving hand"]')?.textContent} open ${items().length > 0}`)
      unmount()
      return { log, tones }
    }
    const react = await run((tones) => {
      const view = render(createElement(RPicker, { emojis: EMOJIS, groups: GROUPS, autoFocus: false, onSelect: () => {}, onSkinToneChange: (tone: number) => tones.push(tone) }))
      return () => view.unmount()
    }, async () => {
      await act(async () => {})
    })
    const vue = await run((tones) => {
      const { unmount } = mountVue(() => h(EmojiPicker as never, { "emojis": EMOJIS, "groups": GROUPS, "autoFocus": false, "onSelect": () => {}, "onUpdate:skinTone": (tone: number) => tones.push(tone) }))
      return unmount
    }, flushVue)
    expect(vue).toEqual(react)
    expect(react.tones).toEqual([4])
    expect(react.log[0]).toBe("Default✓:0 Light:1 Medium-light:2 Medium:3 Medium-dark:4 Dark:5")
    expect(react.log[1]).toBe("Skin tone: Medium-dark 4 hand 👋🏾 open false")
  })

  /** A walk through the picker by pointer and keys, its picks and what holds the focus at each step. */
  const walk = async (flush: () => Promise<void>, picks: string[], tones: number[]) => {
    const log: string[] = []
    const focused = () => (document.activeElement as HTMLElement | null)?.getAttribute("aria-label") ?? document.activeElement?.tagName
    const cell = (name: string) => document.querySelector<HTMLElement>(`button[aria-label="${name}"]`)!
    const key = async (key: string) => {
      fireEvent.keyDown(document.activeElement!, { key })
      await flush()
    }
    const search = () => document.querySelector<HTMLInputElement>('input[aria-label="Search emoji"]')!
    const type = async (value: string) => {
      fireEvent.input(search(), { target: { value } })
      await flush()
    }

    fireEvent.click(cell("Grinning face"))
    // The tones open in the search's place; Medium taken, the hands and thumbs turn to it
    fireEvent.click(document.querySelector<HTMLElement>('button[aria-label="Skin tone"]')!)
    await flush()
    log.push(`tones ${document.querySelectorAll('[role="radiogroup"][aria-label="Skin tone"] [role="radio"]').length} search ${search() ? "shown" : "gone"}`)
    fireEvent.click(document.querySelector<HTMLElement>('[role="radio"][aria-label="Medium"]')!)
    await flush()
    log.push(`search ${search() ? "back" : "gone"} hand ${cell("Waving hand").textContent}`)
    fireEvent.click(cell("Waving hand"))

    // A search keeps its finds alone; ↩ picks the first; nothing found says so
    await type("thumb")
    log.push(`found ${[...document.querySelectorAll("[data-index]")].map((element) => element.textContent).join("")}`)
    // An input method's ↩ commits its text and picks nothing, its ↓ leaves the focus in the search
    search().focus()
    fireEvent.keyDown(search(), { key: "Enter", isComposing: true })
    fireEvent.keyDown(search(), { key: "Enter", keyCode: 229 })
    fireEvent.keyDown(search(), { key: "ArrowDown", isComposing: true })
    log.push(`composing ${picks.length} ${focused()}`)
    fireEvent.keyDown(search(), { key: "Enter" })
    await type("zebra")
    log.push(`empty ${document.body.textContent?.includes("No emoji found")}`)
    await type("")

    // ↓ from the search into the emoji; the arrows across a row, down a group, into the next group, ↑ back up to the search
    search().focus()
    fireEvent.keyDown(search(), { key: "ArrowDown" })
    await flush()
    const steps = [focused()]
    for (const move of ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "End", "Home", "ArrowDown", "ArrowUp", "ArrowUp", "ArrowUp", "ArrowUp"]) {
      await key(move)
      steps.push(focused())
    }
    log.push(steps.join(" → "))
    log.push(`tab stops ${[...document.querySelectorAll("[data-index]")].filter((element) => element.getAttribute("tabindex") === "0").length}`)

    // The tones by the keys: one Tab stop, the arrows moving to a tone and taking it, ↩ taking it and closing them
    fireEvent.click(document.querySelector<HTMLElement>('button[aria-label="Skin tone"]')!)
    await flush()
    const radios = () => [...document.querySelectorAll<HTMLElement>('[role="radiogroup"][aria-label="Skin tone"] [role="radio"]')]
    radios().find((radio) => radio.getAttribute("aria-checked") === "true")!.focus()
    const toneSteps = [`${focused()} stops ${radios().filter((radio) => radio.getAttribute("tabindex") === "0").length}`]
    for (const move of ["ArrowRight", "ArrowLeft", "ArrowLeft", "End", "Home"]) {
      await key(move)
      toneSteps.push(focused()!)
    }
    fireEvent.click(document.activeElement!)
    await flush()
    toneSteps.push(`open ${radios().length > 0}`)
    log.push(toneSteps.join(" → "))
    return { log, picks, tones }
  }

  test("pointer and keys: a tone taken, a pick in it, a search's ↩, the arrows through the rows", async () => {
    const reactPicks: string[] = []
    const reactTones: number[] = []
    render(createElement(RPicker, { emojis: EMOJIS, groups: GROUPS, columns: 2, autoFocus: false, skinTonePicker: "hand", onSelect: (emoji: { symbol: string }) => reactPicks.push(emoji.symbol), onSkinToneChange: (tone: number) => reactTones.push(tone) }))
    const react = await walk(async () => {
      await act(async () => {})
    }, reactPicks, reactTones)
    cleanup()

    const vuePicks: string[] = []
    const vueTones: number[] = []
    const { unmount } = mountVue(() =>
      h(EmojiPicker as never, {
        "emojis": EMOJIS,
        "groups": GROUPS,
        "columns": 2,
        "autoFocus": false,
        "skinTonePicker": "hand",
        "onSelect": (emoji: { symbol: string }) => vuePicks.push(emoji.symbol),
        "onUpdate:skinTone": (tone: number) => vueTones.push(tone),
      }),
    )
    await flushVue()
    const vue = await walk(flushVue, vuePicks, vueTones)
    unmount()

    expect(vue).toEqual(react)
    expect(react.picks).toEqual(["😀", "👋🏽", "👍🏽"])
    expect(react.tones).toEqual([3, 4, 3, 2, 5, 0, 0])
    expect(react.log).toEqual([
      "tones 6 search gone",
      "search back hand 👋🏽",
      "found 👍🏽",
      "composing 2 Search emoji",
      "empty true",
      // Two to a row: 😀😂 / 🙂 | 👋👍 | 🐶🦖
      "Grinning face → Face with tears of joy → Slightly smiling face → Waving hand → Slightly smiling face → Slightly smiling face → Slightly smiling face → Waving hand → Slightly smiling face → Grinning face → Search emoji → Search emoji",
      "tab stops 1",
      "Medium stops 1 → Medium-dark → Medium → Medium-light → Dark → Default → open false",
    ])
  })
})
