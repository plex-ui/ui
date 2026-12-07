import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement, useState, type ComponentType } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { h, reactive } from "vue"
import { Attachment as RAttachment, AttachmentGroup as RAttachmentGroup, formatFileSize as reactSize } from "../../packages/ui/src/components/Attachment"
import { ImageViewer as RImageViewer } from "../../packages/ui/src/components/ImageViewer"
import { Attachment, AttachmentGroup, formatFileSize as vueSize } from "../../packages/vue/src/components/Attachment"
import { ImageViewer } from "../../packages/vue/src/components/ImageViewer"
import { flushVue, mountVue } from "./harness"
import { renderPair } from "./pair"

type Props = Record<string, unknown>
const RAttach = RAttachment as unknown as ComponentType<Props>
const RGroup = RAttachmentGroup as unknown as ComponentType<Props>

const brief = () => new File(["x".repeat(2048)], "Brief.final.pdf", { type: "application/pdf" })
const IMAGES = [
  { src: "/one.png", width: 1200, height: 800 },
  { src: "/two.png", alt: "The second" },
  { src: "/three.png", width: 400, height: 600 },
]

afterEach(() => {
  cleanup()
})

describe("Attachment parity", () => {
  test("a file's size as a person reads it", () => {
    for (const size of [reactSize, vueSize]) expect([size(512), size(2048), size(1536 * 1024)]).toEqual(["512 B", "2 KB", "1.5 MB"])
  })

  const noop = () => {}
  const cases: Array<[string, Props[], Props?]> = [
    ["a picture with its remove", [{ src: "/a.png", name: "Photo.png", onRemove: noop }]],
    ["a file's symbol, name and line, its remove named", [{ file: brief(), onRemove: noop, removeLabel: "Take it off" }]],
    ["a file named, its own line, disabled", [{ name: "Notes", description: "Shared", disabled: true, onRemove: noop }]],
    ["a row: pictures to open, one disabled", [{ src: "/a.png", alt: "Beach", onClick: noop }, { src: "/b.png", name: "Hill", onClick: noop, disabled: true }], { "aria-label": "Attached images" }],
    ["a gallery: one at its shape", [{ src: "/a.png", width: 400, height: 300, onClick: noop }], { layout: "gallery", className: "mine" }],
  ]

  test.each(cases)("DOM: %s", async (_name, items, group) => {
    const reactItems = items.map((props, index) => createElement(RAttach, { key: index, ...props }))
    const { className, ...groupRest } = group ?? {}
    const { react, vue } = await renderPair(
      group ? createElement(RGroup, group, reactItems) : reactItems[0],
      () => {
        const vueItems = items.map((props) => h(Attachment as never, props))
        return group ? h(AttachmentGroup as never, className ? { ...groupRest, class: className } : groupRest, () => vueItems) : vueItems[0]
      },
    )
    expect(vue).toBe(react)
  })

  test("a press opens it, the remove takes it off, a disabled one does neither", async () => {
    const walk = async (mount: (log: string[]) => Promise<(() => void) | void>) => {
      const log: string[] = []
      const unmount = await mount(log)
      const press = async (label: string) => {
        const button = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
        await act(async () => {
          fireEvent.click(button)
        })
        await flushVue()
      }
      await press("Beach")
      await press("Remove Beach")
      await press("Hill")
      await press("Remove Hill")
      log.push(`items ${document.querySelectorAll('[role="list"] > [role="listitem"]').length}`)
      cleanup()
      unmount?.()
      return log
    }
    const react = await walk(async (log) => {
      render(
        createElement(RGroup, { "aria-label": "Attached" }, [
          createElement(RAttach, { key: "a", src: "/a.png", alt: "Beach", onClick: () => log.push("open Beach"), onRemove: () => log.push("remove Beach") }),
          createElement(RAttach, { key: "b", src: "/b.png", name: "Hill", disabled: true, onClick: () => log.push("open Hill"), onRemove: () => log.push("remove Hill") }),
        ]),
      )
    })
    const vue = await walk(async (log) => {
      const { unmount } = mountVue(() =>
        h(AttachmentGroup, { "aria-label": "Attached" }, () => [
          h(Attachment, { src: "/a.png", alt: "Beach", onClick: () => log.push("open Beach"), onRemove: () => log.push("remove Beach") }),
          h(Attachment, { src: "/b.png", name: "Hill", disabled: true, onClick: () => log.push("open Hill"), onRemove: () => log.push("remove Hill") }),
        ]),
      )
      await flushVue()
      return unmount
    })
    expect(vue).toEqual(react)
    expect(react).toEqual(["open Beach", "remove Beach", "items 2"])
  })
})

describe("ImageViewer parity", () => {
  /** A walk through the pictures by the keys and the buttons, and Esc; the count, the picture and its size each step */
  const walk = async (flush: () => Promise<void>, changes: string[]) => {
    const log: string[] = []
    const viewer = () => document.querySelector<HTMLElement>('[data-theme="dark"]')
    const state = () => {
      const picture = viewer()?.querySelector("img")
      if (!viewer()) return "closed"
      const steps = viewer()!.querySelectorAll("[data-step]").length
      return `${viewer()!.querySelector("h2")?.textContent} ${picture?.getAttribute("src")} "${picture?.getAttribute("alt")}" sized=${picture?.hasAttribute("data-sized")} steps=${steps}`
    }
    const key = async (key: string) => {
      await act(async () => {
        fireEvent.keyDown(document.activeElement ?? viewer()!, { key })
      })
      await flush()
    }
    const press = async (label: string) => {
      await act(async () => {
        fireEvent.click(document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!)
      })
      await flush()
    }
    log.push(state())
    log.push(`focus in ${viewer()?.contains(document.activeElement)} name ${document.querySelector('[role="dialog"]')?.getAttribute("aria-labelledby") ? "titled" : "untitled"}`)
    for (const move of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "End", "Home"]) {
      await key(move)
      log.push(`${move}: ${state()}`)
    }
    await press("Next image")
    log.push(`next: ${state()}`)
    await press("Previous image")
    await press("Previous image")
    log.push(`previous twice: ${state()}`)
    // A press that leaves the focus on the page (a browser that focuses no button it presses): the viewer takes it, so
    // the next arrow still steps
    ;(document.activeElement as HTMLElement | null)?.blur()
    await press("Next image")
    log.push(`next, the focus lost: ${state()} focus in ${viewer()?.contains(document.activeElement)}`)
    await key("ArrowRight")
    log.push(`then ArrowRight: ${state()}`)
    await key("Escape")
    log.push(state())
    return { log, changes }
  }

  test("the keys, the buttons and Esc: the count, the picture at its size, round from the last to the first", async () => {
    const reactChanges: string[] = []
    const Viewer = () => {
      const [open, setOpen] = useState(true)
      const [index, setIndex] = useState(1)
      return createElement(RImageViewer, {
        images: IMAGES,
        open,
        index,
        onOpenChange: (next: boolean) => {
          reactChanges.push(`open ${next}`)
          setOpen(next)
        },
        onIndexChange: (next: number) => {
          reactChanges.push(`index ${next}`)
          setIndex(next)
        },
      })
    }
    await act(async () => {
      render(createElement(Viewer))
    })
    const react = await walk(async () => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    }, reactChanges)
    cleanup()

    const vueChanges: string[] = []
    const state = reactive({ open: true, index: 1 })
    const { unmount } = mountVue(() =>
      h(ImageViewer, {
        "images": IMAGES,
        "open": state.open,
        "index": state.index,
        "onUpdate:open": (next: boolean) => {
          vueChanges.push(`open ${next}`)
          state.open = next
        },
        "onUpdate:index": (next: number) => {
          vueChanges.push(`index ${next}`)
          state.index = next
        },
      }),
    )
    await flushVue()
    // Vue's listeners skip an event dispatched in the very millisecond they were attached: a moment, as real keys have
    await new Promise((resolve) => setTimeout(resolve, 5))
    const vue = await walk(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
      await flushVue()
    }, vueChanges)
    unmount()

    expect(vue).toEqual(react)
    expect(react.log).toEqual([
      '2 of 3 /two.png "The second" sized=false steps=2',
      "focus in true name titled",
      'ArrowRight: 3 of 3 /three.png "3 of 3" sized=true steps=2',
      'ArrowRight: 1 of 3 /one.png "1 of 3" sized=true steps=2',
      'ArrowRight: 2 of 3 /two.png "The second" sized=false steps=2',
      'ArrowLeft: 1 of 3 /one.png "1 of 3" sized=true steps=2',
      'End: 3 of 3 /three.png "3 of 3" sized=true steps=2',
      'Home: 1 of 3 /one.png "1 of 3" sized=true steps=2',
      'next: 2 of 3 /two.png "The second" sized=false steps=2',
      'previous twice: 3 of 3 /three.png "3 of 3" sized=true steps=2',
      'next, the focus lost: 1 of 3 /one.png "1 of 3" sized=true steps=2 focus in true',
      'then ArrowRight: 2 of 3 /two.png "The second" sized=false steps=2',
      "closed",
    ])
    expect(react.changes).toEqual(["index 2", "index 0", "index 1", "index 0", "index 2", "index 0", "index 1", "index 0", "index 2", "index 0", "index 1", "open false"])
  })

  test("one picture: no steps, and the keys keep it", async () => {
    const { react, vue } = await renderPair(
      createElement(RImageViewer, { images: [IMAGES[0]], open: true, countLabel: (at: number, total: number) => `Picture ${at + 1}/${total}` }),
      () => h(ImageViewer, { images: [IMAGES[0]], open: true, countLabel: (at: number, total: number) => `Picture ${at + 1}/${total}` }),
    )
    expect(vue).toBe(react)
    expect(react).toContain("Picture 1/1")
    expect(react).not.toContain("data-step")
  })
})
