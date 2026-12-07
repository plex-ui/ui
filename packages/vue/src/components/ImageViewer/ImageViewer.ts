import { defineComponent, h, ref, watch, watchEffect, type PropType } from "vue"
import s from "@plexui/styles/components/ImageViewer/ImageViewer.module.css"
import { Button } from "../Button/index.js"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "../Dialog/index.js"
import { ChevronLeftLg, ChevronRightLg, X } from "../Icon/index.js"
import { Image } from "../Image/index.js"

// Vue port of packages/ui/src/components/ImageViewer/ImageViewer.tsx: pictures at their size over the page, one at a
// time, in a fullscreen Dialog in the dark theme.

export type ImageViewerImage = {
  src: string
  /** Its words, read out; the count ("2 of 5") by default */
  alt?: string
  /** Its own size: it shows at most at it, keeping its shape before it loads */
  width?: number
  height?: number
}

/** How far a swipe goes before it moves to the next picture */
const SWIPE = 48

const wrap = (index: number, total: number) => (total > 0 ? ((index % total) + total) % total : 0)

/**
 * Pictures at their size over the page, one at a time: the count and the close on a bar over them, previous and next
 * at the sides. ← and → (the other way round right to left), Home, End, a swipe and the buttons go through them, round
 * from the last to the first; Esc closes it. `v-model:open` and `v-model:index`.
 */
export const ImageViewer = defineComponent({
  name: "ImageViewer",
  inheritAttrs: false,
  props: {
    images: { type: Array as PropType<readonly ImageViewerImage[]>, required: true },
    open: { type: Boolean, default: undefined },
    /** The picture shown, controlled (`v-model:index`) */
    index: { type: Number, default: undefined },
    /** The picture shown first, uncontrolled */
    defaultIndex: { type: Number, default: 0 },
    /** The count over the pictures, also the viewer's name */
    countLabel: { type: Function as PropType<(index: number, total: number) => string>, default: (at: number, total: number) => `${at + 1} of ${total}` },
    previousLabel: { type: String, default: "Previous image" },
    nextLabel: { type: String, default: "Next image" },
    closeLabel: { type: String, default: "Close" },
  },
  emits: {
    "update:open": (open: boolean) => typeof open === "boolean",
    "update:index": (index: number) => typeof index === "number",
  },
  setup(props, { emit, attrs }) {
    const ownIndex = ref(props.defaultIndex)
    let swipe: { id: number; x: number } | null = null
    const total = () => props.images.length
    const at = () => wrap(props.index ?? ownIndex.value, total())

    const go = (next: number) => {
      const target = wrap(next, total())
      if (target === at()) return
      if (props.index === undefined) ownIndex.value = target
      emit("update:index", target)
    }

    // The pictures beside the one shown load ahead, so a step shows the next at once
    watchEffect(() => {
      if (!props.open || total() < 2 || typeof window === "undefined") return
      for (const step of [-1, 1]) {
        const near = props.images[wrap(at() + step, total())]
        if (near) new window.Image().src = near.src
      }
    })

    // A step keeps the keys: where the focus left the viewer (a browser that focuses no button it presses, a step
    // button redrawn under the press), the viewer has it, so the next arrow still steps
    const viewer = ref<HTMLElement | null>(null)
    watch(
      at,
      () => {
        const node = viewer.value
        if (props.open && node && !node.contains(node.ownerDocument.activeElement)) node.focus({ preventScroll: true })
      },
      { flush: "post" },
    )

    const keys = (event: KeyboardEvent) => {
      if (total() < 2 || event.altKey || event.ctrlKey || event.metaKey) return
      const rtl = getComputedStyle(event.currentTarget as Element).direction === "rtl"
      let next: number | null = null
      if (event.key === "ArrowRight") next = at() + (rtl ? -1 : 1)
      else if (event.key === "ArrowLeft") next = at() + (rtl ? 1 : -1)
      else if (event.key === "Home") next = 0
      else if (event.key === "End") next = total() - 1
      if (next == null) return
      event.preventDefault()
      go(next)
    }

    const swipeStart = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.isPrimary) swipe = { id: event.pointerId, x: event.clientX }
    }
    const swipeEnd = (event: PointerEvent) => {
      const start = swipe
      swipe = null
      if (total() < 2 || !start || start.id !== event.pointerId) return
      const moved = event.clientX - start.x
      if (Math.abs(moved) < SWIPE) return
      const rtl = getComputedStyle(event.currentTarget as Element).direction === "rtl"
      go(at() + ((moved < 0) !== rtl ? 1 : -1))
    }

    return () => {
      const index = at()
      const shown = props.images[index] as ImageViewerImage | undefined
      const many = total() > 1
      const count = total() ? props.countLabel(index, total()) : ""
      const sized = shown?.width && shown.height ? shown : null
      const step = (which: "previous" | "next") =>
        h("span", { "class": s.Step, "data-step": which }, [
          h(
            Button as never,
            { "color": "secondary", "variant": "soft", "pill": true, "uniform": true, "size": "lg", "aria-label": which === "previous" ? props.previousLabel : props.nextLabel, "onClick": () => go(index + (which === "previous" ? -1 : 1)) },
            { default: () => h(which === "previous" ? ChevronLeftLg : ChevronRightLg) },
          ),
        ])

      return h(
        Dialog as never,
        { "open": props.open, "onUpdate:open": (open: boolean) => emit("update:open", open) },
        {
          default: () =>
            h(
              DialogContent as never,
              { placement: "fullscreen", mobilePlacement: "fullscreen", showClose: false, class: s.Panel },
              {
                default: () =>
                  h("div", { "ref": viewer, "tabindex": -1, "class": [s.ImageViewer, attrs.class], "data-theme": "dark", "onKeydown": keys }, [
                    h("div", { class: s.Bar }, [
                      h(DialogTitle as never, { class: s.Count }, { default: () => h("span", { "aria-live": "polite" }, count) }),
                      h(DialogClose as never, null, {
                        default: () => h(Button as never, { "color": "secondary", "variant": "soft", "pill": true, "uniform": true, "aria-label": props.closeLabel }, { default: () => h(X) }),
                      }),
                    ]),
                    h("div", { class: s.Stage, onPointerdown: swipeStart, onPointerup: swipeEnd, onPointercancel: () => (swipe = null) }, [
                      shown
                        ? h(Image as never, {
                            "key": shown.src,
                            "src": shown.src,
                            "alt": shown.alt ?? count,
                            "width": shown.width,
                            "height": shown.height,
                            "class": s.Picture,
                            "data-sized": sized ? "" : undefined,
                            "style": sized ? { "--image-viewer-ratio": sized.width! / sized.height!, "--image-viewer-width": `${sized.width}px` } : undefined,
                          })
                        : null,
                      many ? step("previous") : null,
                      many ? step("next") : null,
                    ]),
                  ]),
              },
            ),
        },
      )
    }
  },
})
