import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement, useState } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { defineComponent, h, ref } from "vue"
import { MentionList as RMentionList, mentionListFilter as reactFilter, mentionMatch as reactMatch } from "../../packages/ui/src/components/MentionList"
import { MentionList, mentionListFilter as vueFilter, mentionMatch as vueMatch } from "../../packages/vue/src/components/MentionList"
import { flushVue, mountVue } from "./harness"
import { serializeDom } from "./normalize"

const PEOPLE = [
  { id: "ada", label: "Ada Lovelace", avatar: { person: 1 } },
  { id: "ben", label: "Ben Ito", description: "Admin", keywords: ["admin"] },
  { id: "chloe", label: "Chloé Martin" },
  { id: "dev", label: "Dev Patel", disabled: true },
]

afterEach(() => {
  cleanup()
})

describe("MentionList parity", () => {
  test("a trigger at a word's start and the query after it; the options a query finds", () => {
    for (const [match, filter] of [
      [reactMatch, reactFilter],
      [vueMatch, vueFilter],
    ] as const) {
      expect(match("Hi @ad", 6, "@")).toEqual({ start: 3, end: 6, query: "ad" })
      expect(match("@", 1, "@")).toEqual({ start: 0, end: 1, query: "" })
      expect(match("(@ben", 5, "@")).toEqual({ start: 1, end: 5, query: "ben" })
      // An address, a space typed after it, a caret before it: no list
      expect([match("mail@ad", 7, "@"), match("@ada lo", 7, "@"), match("Hi @ad", 2, "@"), match("/sh", 3, "@")]).toEqual([null, null, null, null])
      expect(match("run /sh", 7, "/")).toEqual({ start: 4, end: 7, query: "sh" })
      const ids = (query: string) => filter(PEOPLE, query).map((item) => item.id)
      expect([ids(""), ids("a"), ids("LOVE"), ids("mar"), ids("x")]).toEqual([["ada", "ben", "chloe", "dev"], ["ada", "ben"], ["ada"], ["chloe"], []])
    }
  })

  /** A walk through typing in the field: what the list shows, what the field says of it, what goes in. */
  const walk = async (flush: () => Promise<void>, picks: string[], fieldKeys: string[]) => {
    const log: string[] = []
    const field = () => document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Comment"]')!
    const type = async (value: string) => {
      fireEvent.input(field(), { target: { value, selectionStart: value.length, selectionEnd: value.length } })
      await flush()
    }
    const key = async (key: string) => {
      fireEvent.keyDown(field(), { key })
      fireEvent.keyUp(field(), { key })
      await flush()
    }
    // An option's name and line; its picture is hidden from assistive technologies
    const nameOf = (option: Element) => [...option.querySelectorAll('[class*="Label"], [class*="Description"]')].map((part) => part.textContent).join(" · ") + (option.querySelector('[class*="Start"][aria-hidden="true"]') ? " (picture)" : "")
    const state = () => {
      const list = document.querySelector('[role="listbox"]')
      if (!list) return `closed "${field().value}" expanded=${field().getAttribute("aria-expanded")} active=${field().getAttribute("aria-activedescendant")}`
      const options = [...list.querySelectorAll('[role="option"]')]
      const selected = options.find((option) => option.getAttribute("aria-selected") === "true")
      const named = field().getAttribute("aria-activedescendant") === selected?.id && field().getAttribute("aria-controls") === list.id
      return `${list.getAttribute("aria-label")}: ${options.map((option) => (option === selected ? `[${nameOf(option)}]` : nameOf(option))).join(", ")} expanded=${field().getAttribute("aria-expanded")} named=${named} pictures=${list.querySelectorAll("[class*=Start]").length}`
    }

    field().focus()
    await type("Hi @a")
    log.push(state())
    await key("ArrowDown")
    log.push(state())
    await key("ArrowDown")
    await key("ArrowUp")
    log.push(state())
    await key("Enter")
    log.push(state())
    await type(field().value + "and mail@ad")
    log.push(state())
    // Esc closes it, and it stays closed on that trigger; a new trigger opens it with every option
    await type(field().value + " @c")
    await key("Escape")
    log.push(state())
    await type(field().value + "h")
    log.push(state())
    await type(field().value + " @")
    log.push(state())
    // The whole list, ids aside, as each kit draws it
    log.push(serializeDom(document.querySelector('[role="listbox"]')!).replace(/(id|aria-controls|aria-activedescendant)="[^"]*"/g, ""))
    // A press takes an option, the field keeping the focus; a disabled one takes nothing
    const option = (name: string) => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.startsWith(name))!
    fireEvent.mouseDown(option("Dev"))
    fireEvent.click(option("Dev"))
    await flush()
    fireEvent.mouseMove(option("Chloé"))
    fireEvent.mouseDown(option("Chloé"))
    fireEvent.click(option("Chloé"))
    await flush()
    log.push(state())
    log.push(`focus ${document.activeElement === field()}`)
    return { log, picks, fieldKeys }
  }

  test("typing, the keys and a press: the list under the trigger, the field naming its option, the text put in", async () => {
    const reactPicks: string[] = []
    const reactKeys: string[] = []
    const Field = () => {
      const [value, setValue] = useState("")
      return createElement(
        RMentionList,
        { items: PEOPLE, onSelect: (item: { id: string }, match: { start: number; query: string }) => reactPicks.push(`${item.id}@${match.start}:${match.query}`) },
        createElement("textarea", { "aria-label": "Comment", value, "onChange": (event: { target: HTMLTextAreaElement }) => setValue(event.target.value), "onKeyDown": (event: { key: string }) => reactKeys.push(event.key) }),
      )
    }
    render(createElement(Field))
    const react = await walk(async () => {
      await act(async () => {})
    }, reactPicks, reactKeys)
    cleanup()

    const vuePicks: string[] = []
    const vueKeys: string[] = []
    const VueField = defineComponent({
      setup() {
        const text = ref("")
        return () =>
          h(
            MentionList,
            { items: PEOPLE, onSelect: (item: { id: string }, match: { start: number; query: string }) => vuePicks.push(`${item.id}@${match.start}:${match.query}`) },
            {
              default: () =>
                h("textarea", {
                  "aria-label": "Comment",
                  "value": text.value,
                  "onInput": (event: Event) => (text.value = (event.target as HTMLTextAreaElement).value),
                  "onKeydown": (event: KeyboardEvent) => vueKeys.push(event.key),
                }),
            },
          )
      },
    })
    const { unmount } = mountVue(() => h(VueField))
    await flushVue()
    const vue = await walk(flushVue, vuePicks, vueKeys)
    unmount()

    expect(vue).toEqual(react)
    expect(react.log.find((line) => line.startsWith("<"))?.match(/role="option"/g)).toHaveLength(4)
    expect(react.log.filter((line) => !line.startsWith("<"))).toEqual([
      "Suggestions: [Ada Lovelace (picture)], Ben Ito · Admin expanded=true named=true pictures=1",
      "Suggestions: Ada Lovelace (picture), [Ben Ito · Admin] expanded=true named=true pictures=1",
      "Suggestions: Ada Lovelace (picture), [Ben Ito · Admin] expanded=true named=true pictures=1",
      'closed "Hi @Ben Ito " expanded=false active=null',
      'closed "Hi @Ben Ito and mail@ad" expanded=false active=null',
      'closed "Hi @Ben Ito and mail@ad @c" expanded=false active=null',
      'closed "Hi @Ben Ito and mail@ad @ch" expanded=false active=null',
      "Suggestions: [Ada Lovelace (picture)], Ben Ito · Admin, Chloé Martin, Dev Patel expanded=true named=true pictures=1",
      'closed "Hi @Ben Ito and mail@ad @ch @Chloé Martin " expanded=false active=null',
      "focus true",
    ])
    expect(react.picks).toEqual(["ben@3:a", "chloe@28:"])
    // The keys the list took never reached the field's own handlers; the rest did
    expect(react.fieldKeys).toEqual([])
  })
})
