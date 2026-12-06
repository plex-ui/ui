import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement, useEffect, useState } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { defineComponent, h, ref } from "vue"
import { Dialog as ReactDialog } from "../../packages/ui/src/components/Dialog"
import { MentionList as RMentionList, mentionListFilter as reactFilter, mentionMatch as reactMatch, replaceFieldText as reactReplace } from "../../packages/ui/src/components/MentionList"
import { Dialog, DialogContent, DialogTitle } from "../../packages/vue/src/components/Dialog"
import { MentionList, mentionListFilter as vueFilter, mentionMatch as vueMatch, replaceFieldText as vueReplace } from "../../packages/vue/src/components/MentionList"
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

  const CHANNELS = [
    { id: "design", label: "design" },
    { id: "docs", label: "docs" },
  ]

  /**
   * A read-only field, a maxLength, a text its owner swaps under an open list, two nested lists' names, and a press in
   * the list that the page under it never hears (a dialog's outside press).
   */
  const constraints = async (flush: () => Promise<void>, mount: (field: { readOnly?: boolean; maxLength?: number }) => Promise<{ set: (text: string) => Promise<void>; keys: string[]; unmount: () => void }>) => {
    const log: string[] = []
    const field = () => document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Comment"]')!
    const type = async (value: string) => {
      fireEvent.input(field(), { target: { value, selectionStart: value.length, selectionEnd: value.length } })
      await flush()
    }
    const key = async (key: string) => {
      fireEvent.keyDown(field(), { key })
      await flush()
    }
    const lists = () => [...document.querySelectorAll('[role="listbox"]')].map((list) => list.getAttribute("aria-label")).join(",") || "none"

    let mounted = await mount({ readOnly: true })
    field().value = "Hi @a"
    field().setSelectionRange(5, 5)
    fireEvent.click(field())
    await flush()
    await key("Enter")
    log.push(`read-only: ${lists()} "${field().value}"`)
    mounted.unmount()

    mounted = await mount({ maxLength: 8 })
    await type("Hi @a")
    await key("Enter")
    log.push(`maxLength: "${field().value}"`)
    mounted.unmount()

    mounted = await mount({})
    await type("Hi @a")
    log.push(`open: ${lists()}`)
    // Its owner's text, read on the next frame
    await mounted.set("Different draft")
    await new Promise((resolve) => setTimeout(resolve, 50))
    await flush()
    log.push(`swapped: ${lists()} "${field().value}"`)
    // Changed under the keys before a frame: ↩ is the field's, and puts nothing in
    await type("Hi @a")
    field().value = "Different"
    await key("Enter")
    log.push(`swapped under the keys: put in ${field().value.includes("Ada")}, the field heard ${mounted.keys.join(",")}`)

    await type("see #d")
    const channels = document.querySelector('[role="listbox"][aria-label="Channels"]')
    log.push(`nested: ${lists()} controls=${field().getAttribute("aria-controls") === channels?.id} expanded=${field().getAttribute("aria-expanded")} active=${field().getAttribute("aria-activedescendant") === channels?.querySelector('[aria-selected="true"]')?.id}`)
    const option = channels!.querySelector<HTMLElement>('[role="option"]')!
    fireEvent.pointerDown(option)
    fireEvent.mouseDown(option)
    fireEvent.click(option)
    await flush()
    log.push(`pressed: "${field().value}"`)
    mounted.unmount()
    return log
  }

  test("a read-only field, a maxLength, a text swapped under it, nested lists' names, a press the page never hears", async () => {
    const react = await constraints(
      async () => {
        await act(async () => {})
      },
      async (props) => {
        const keys: string[] = []
        const setters: Array<(text: string) => void> = []
        const Field = ({ onReady }: { onReady: (set: (text: string) => void) => void }) => {
          const [value, setValue] = useState("")
          useEffect(() => {
            onReady(setValue)
          }, [onReady])
          return createElement(
            RMentionList,
            { items: PEOPLE },
            createElement(
              RMentionList,
              { "trigger": "#", "items": CHANNELS, "aria-label": "Channels" },
              createElement("textarea", { "aria-label": "Comment", value, ...props, "onChange": (event: { target: HTMLTextAreaElement }) => setValue(event.target.value), "onKeyDown": (event: { key: string }) => keys.push(event.key) }),
            ),
          )
        }
        const { unmount } = render(createElement(Field, { onReady: (set: (text: string) => void) => setters.push(set) }))
        return {
          keys,
          unmount,
          set: async (text: string) => {
            await act(async () => setters[0]?.(text))
          },
        }
      },
    )
    const vue = await constraints(flushVue, async (props) => {
      const keys: string[] = []
      const text = ref("")
      const { unmount } = mountVue(() =>
        h(MentionList, { items: PEOPLE }, () =>
          h(MentionList, { trigger: "#", items: CHANNELS, ariaLabel: "Channels" }, () =>
            h("textarea", { "aria-label": "Comment", "value": text.value, ...props, "onInput": (event: Event) => (text.value = (event.target as HTMLTextAreaElement).value), "onKeydown": (event: KeyboardEvent) => keys.push(event.key) }),
          ),
        ),
      )
      await flushVue()
      // Vue's listeners skip an event dispatched in the very millisecond they were attached (its invoker's timestamp
      // guard), which a test's typing right after mounting can be: a moment between them, as any real typing has
      await new Promise((resolve) => setTimeout(resolve, 5))
      return {
        keys,
        unmount,
        set: async (next: string) => {
          text.value = next
          await flushVue()
        },
      }
    })
    expect(vue).toEqual(react)
    expect(react).toEqual([
      'read-only: none "Hi @a"',
      'maxLength: "Hi @Ada "',
      "open: Suggestions",
      'swapped: none "Different draft"',
      'swapped under the keys: put in false, the field heard Enter',
      "nested: Channels controls=true expanded=true active=true",
      'pressed: "see #design "',
    ])
  })

  test("empty text deletes the range, and an option whose insert is empty is taken", async () => {
    for (const replace of [reactReplace, vueReplace]) {
      const field = document.createElement("textarea")
      document.body.append(field)
      field.value = "Hi @a"
      const took = replace(field, 3, 5, "")
      expect([took, field.value]).toEqual([true, "Hi "])
      field.maxLength = 3
      expect([replace(field, 3, 3, "x"), field.value]).toEqual([false, "Hi "])
      field.remove()
    }
    const run = async (flush: () => Promise<void>, mount: (picked: string[]) => () => void) => {
      const picked: string[] = []
      const unmount = mount(picked)
      await flush()
      await new Promise((resolve) => setTimeout(resolve, 5))
      const field = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Comment"]')!
      field.focus()
      fireEvent.input(field, { target: { value: "Hi /cl", selectionStart: 6, selectionEnd: 6 } })
      await flush()
      fireEvent.keyDown(field, { key: "Enter" })
      await flush()
      const result = `"${field.value}" picked ${picked.join(",")}`
      unmount()
      return result
    }
    const COMMANDS = [{ id: "clear", label: "clear" }]
    const react = await run(
      async () => {
        await act(async () => {})
      },
      (picked) => {
        const Field = () => {
          const [value, setValue] = useState("")
          return createElement(
            RMentionList,
            { "trigger": "/", "items": COMMANDS, "insert": () => "", "onSelect": (item: { id: string }) => picked.push(item.id), "aria-label": "Commands" },
            createElement("textarea", { "aria-label": "Comment", value, "onChange": (event: { target: HTMLTextAreaElement }) => setValue(event.target.value) }),
          )
        }
        return render(createElement(Field)).unmount
      },
    )
    const vue = await run(flushVue, (picked) => {
      const Field = defineComponent(() => {
        const text = ref("")
        return () =>
          h(MentionList as never, { "trigger": "/", "items": COMMANDS, "insert": () => "", "onSelect": (item: { id: string }) => picked.push(item.id), "aria-label": "Commands" }, () =>
            h("textarea", { "aria-label": "Comment", "value": text.value, "onInput": (event: Event) => (text.value = (event.target as HTMLTextAreaElement).value) }),
          )
      })
      return mountVue(() => h(Field)).unmount
    })
    expect(vue).toBe(react)
    expect(react).toBe('"Hi " picked clear')
  })

  test("in a dialog: a press on an option keeps it open, and the next press outside closes it", async () => {
    const dialogOpen = () => !!document.querySelector('[role="dialog"]')
    const press = (target: Element) => {
      fireEvent.pointerDown(target, { pointerType: "mouse" })
      fireEvent.mouseDown(target)
      fireEvent.pointerUp(target, { pointerType: "mouse" })
      fireEvent.mouseUp(target)
      fireEvent.click(target)
    }
    const run = async (flush: () => Promise<void>, mount: () => () => void) => {
      const unmount = mount()
      await flush()
      // Past the dialog's guard against the press that opened it
      await new Promise((resolve) => setTimeout(resolve, 340))
      const field = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Comment"]')!
      field.focus()
      fireEvent.input(field, { target: { value: "Hi @a", selectionStart: 5, selectionEnd: 5 } })
      await flush()
      await act(async () => press(document.querySelector('[role="listbox"] [role="option"]')!))
      await flush()
      const log = [`option: "${field.value}" open ${dialogOpen()}`]
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
      await act(async () => press(document.querySelector('[class~="Overlay"]')!))
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
      await flush()
      log.push(`outside: open ${dialogOpen()}`)
      unmount()
      return log
    }
    const react = await run(
      async () => {
        await act(async () => {})
      },
      () => {
        const Example = () => {
          const [open, setOpen] = useState(true)
          const [value, setValue] = useState("")
          return createElement(
            ReactDialog,
            { open, onOpenChange: setOpen },
            createElement(
              ReactDialog.Content,
              null,
              createElement(ReactDialog.Title, null, "Comment"),
              createElement(
                RMentionList,
                { items: PEOPLE },
                createElement("textarea", { "aria-label": "Comment", value, "onChange": (event: { target: HTMLTextAreaElement }) => setValue(event.target.value) }),
              ),
            ),
          )
        }
        return render(createElement(Example)).unmount
      },
    )
    cleanup()
    const vue = await run(flushVue, () => {
      const open = ref(true)
      const text = ref("")
      return mountVue(() =>
        h(Dialog, { "open": open.value, "onUpdate:open": (next: boolean) => (open.value = next) }, {
          default: () =>
            h(DialogContent, null, {
              default: () => [
                h(DialogTitle, null, { default: () => "Comment" }),
                h(MentionList as never, { items: PEOPLE }, () =>
                  h("textarea", { "aria-label": "Comment", "value": text.value, "onInput": (event: Event) => (text.value = (event.target as HTMLTextAreaElement).value) }),
                ),
              ],
            }),
        }),
      ).unmount
    })
    expect(vue).toEqual(react)
    expect(react).toEqual(['option: "Hi @Ada Lovelace " open true', "outside: open false"])
  })

})
