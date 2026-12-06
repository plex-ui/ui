import { computed, defineComponent, h, inject, onBeforeUnmount, provide, ref, watch, type InjectionKey, type PropType } from "vue"
import s from "@plexui/styles/components/Attachment/Attachment.module.css"
import { Button } from "../Button/index.js"
import { FileBlank, FileDocument, ImageSquare, X } from "../Icon/index.js"
import { Image } from "../Image/index.js"

// Vue port of packages/ui/src/components/Attachment/Attachment.tsx: a file attached to a message, its picture filling a
// square tile or a file's symbol, name and line, with a remove at its corner; AttachmentGroup lines them up.

/** How a group lays its attachments out: a row that wraps (a field's) or a sent message's gallery */
export type AttachmentGroupLayout = "row" | "gallery"

const AttachmentGroupKey: InjectionKey<true> = Symbol("AttachmentGroup")

/** Attachments lined up: a list, each one an item of it */
export const AttachmentGroup = defineComponent({
  name: "AttachmentGroup",
  props: {
    /** `row` wraps the tiles at their size; `gallery` shows a sent message's, one alone at its shape, more square */
    layout: { type: String as PropType<AttachmentGroupLayout>, default: "row" },
  },
  setup(props, { slots }) {
    provide(AttachmentGroupKey, true)
    return () => h("div", { "role": "list", "class": s.Group, "data-layout": props.layout }, slots.default?.())
  },
})

const isImageFile = (file: File) => file.type.startsWith("image/")

/** A file's size as a person reads it */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const fileLine = (file: File) => {
  const dot = file.name.lastIndexOf(".")
  const kind = dot > 0 ? file.name.slice(dot + 1).toUpperCase() : ""
  return [kind, formatFileSize(file.size)].filter(Boolean).join(" · ")
}

const fileSymbol = (name: string | undefined, type: string | undefined) => {
  if (type?.startsWith("image/")) return h(ImageSquare)
  if (type === "application/pdf" || (name && /\.(pdf|docx?|txt|rtf|md)$/i.test(name))) return h(FileDocument)
  return h(FileBlank)
}

/**
 * A file attached to a message: its picture filling a square tile, or a file's symbol, name and line, with a remove at
 * its corner. A press opens it when it has an `onClick` (`@click`), the tile then a button.
 */
export const Attachment = defineComponent({
  name: "Attachment",
  inheritAttrs: false,
  props: {
    /** The picture: a URL, a data URL or an object URL */
    src: String,
    /** A file attached: an image shows its picture, any other file its symbol, name and line */
    file: Object as PropType<File>,
    /** What it is called; the file's name by default */
    name: String,
    /** A file's line under its name; its kind and size by default */
    description: String,
    /** The picture's words; its name by default */
    alt: String,
    /** The picture's own size, for its shape before it loads */
    width: Number,
    height: Number,
    /** The remove's name; "Remove" and its name by default */
    removeLabel: String,
    disabled: { type: Boolean, default: false },
    onClick: Function as PropType<(event: MouseEvent) => void>,
    onRemove: Function as PropType<() => void>,
  },
  setup(props, { attrs, slots }) {
    const inGroup = inject(AttachmentGroupKey, false)
    const fileUrl = ref<{ file: File; url: string } | null>(null)
    const loadedRatio = ref<number | null>(null)
    const pictured = computed(() => !!props.file && !props.src && isImageFile(props.file))

    // An object URL made and revoked with its file
    watch(
      () => (pictured.value ? props.file : null),
      (file, _was, onCleanup) => {
        if (!file || typeof URL.createObjectURL !== "function") return
        const url = URL.createObjectURL(file)
        fileUrl.value = { file, url }
        onCleanup(() => URL.revokeObjectURL(url))
      },
      { immediate: true, flush: "post" },
    )
    onBeforeUnmount(() => (fileUrl.value = null))

    return () => {
      const made = fileUrl.value
      const picture = props.src ?? (pictured.value && made && made.file === props.file ? made.url : undefined)
      const kind = props.src || pictured.value ? "picture" : "file"
      const label = props.name ?? props.file?.name ?? props.alt ?? "Attachment"
      const ratio = props.width && props.height ? props.width / props.height : loadedRatio.value
      const line = props.description ?? (props.file ? fileLine(props.file) : undefined)

      const shown =
        kind === "picture"
          ? [
              h(Image as never, {
                src: picture,
                alt: props.alt ?? label,
                width: props.width,
                height: props.height,
                class: s.Picture,
                onLoad: (event: Event) => {
                  const image = event.currentTarget as HTMLImageElement
                  if (!(props.width && props.height) && image.naturalHeight > 0) loadedRatio.value = image.naturalWidth / image.naturalHeight
                },
              }),
            ]
          : [
              h("span", { "class": s.Symbol, "aria-hidden": "true" }, fileSymbol(props.name ?? props.file?.name, props.file?.type)),
              h("span", { class: s.Text }, [h("span", { class: s.Name }, label), line != null || slots.description ? h("span", { class: s.Line }, slots.description?.() ?? line) : null]),
            ]

      return h(
        "div",
        {
          ...attrs,
          "role": inGroup ? "listitem" : undefined,
          "class": [s.Attachment, attrs.class],
          "style": ratio ? [{ "--attachment-ratio": ratio }, attrs.style] : attrs.style,
          "data-kind": kind,
          "data-removable": props.onRemove ? "" : undefined,
        },
        [
          props.onClick
            ? h("button", { "type": "button", "class": s.Media, "aria-label": kind === "picture" ? label : undefined, "disabled": props.disabled, "onClick": (event: MouseEvent) => !props.disabled && props.onClick?.(event) }, shown)
            : h("div", { class: s.Media }, shown),
          props.onRemove
            ? h("span", { class: s.Remove }, [
                h(
                  Button as never,
                  { "color": "secondary", "variant": "solid", "size": "3xs", "pill": true, "uniform": true, "aria-label": props.removeLabel ?? `Remove ${label}`, "disabled": props.disabled, "onClick": () => props.onRemove?.() },
                  { default: () => h(X) },
                ),
              ])
            : null,
        ],
      )
    }
  },
})
