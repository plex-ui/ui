import { computed, defineComponent, h, nextTick, onBeforeUnmount, onUpdated, ref, Teleport, useId, watch, type PropType, type VNodeChild } from "vue"
import s from "@plexui/styles/components/MentionList/MentionList.module.css"
import { Avatar } from "../Avatar/index.js"

// Vue port of packages/ui/src/components/MentionList/MentionList.tsx: the same list, keys and placing.

/** An option of the list: a person, a channel, a command. */
export type MentionListItem = {
  id: string
  /** Its name: shown, searched and put in the field after the trigger ("@Ada Lovelace") */
  label: string
  /** A line under the name: a handle, a role, what a command does */
  description?: string
  /** More words a search finds it by */
  keywords?: readonly string[]
  /** A person's picture: an Avatar with this name, picture and hue */
  avatar?: { name?: string; imageUrl?: string; person?: number | string }
  disabled?: boolean
}

/** Where a trigger typed before the caret starts, and what follows it. */
export type MentionMatch = { start: number; end: number; query: string }

const WORD_BREAK = /[\s\-_.]+/
const BEFORE_TRIGGER = /[\s([{"'«“‘]/

/** The trigger typed before the caret and the query after it, while the query has no space; null otherwise. */
export function mentionMatch(value: string, caret: number, trigger: string, maxLength = 40): MentionMatch | null {
  const before = value.slice(0, caret)
  const start = before.lastIndexOf(trigger)
  if (start < 0) return null
  if (start > 0 && !BEFORE_TRIGGER.test(before[start - 1])) return null
  const query = before.slice(start + trigger.length)
  if (/\s/.test(query) || query.length > maxLength) return null
  return { start, end: caret, query }
}

/** The options a query finds: those a word of whose name or keywords it begins, in the order given. */
export function mentionListFilter(items: readonly MentionListItem[], query: string): MentionListItem[] {
  const typed = query.toLowerCase()
  if (!typed) return [...items]
  return items.filter((item) => `${item.label} ${(item.keywords ?? []).join(" ")}`.toLowerCase().split(WORD_BREAK).some((word) => word.startsWith(typed)) || item.label.toLowerCase().startsWith(typed))
}

const MIRRORED = [
  "boxSizing",
  "width",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderStyle",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "fontStretch",
  "fontSize",
  "fontFamily",
  "lineHeight",
  "letterSpacing",
  "wordSpacing",
  "textTransform",
  "textIndent",
  "tabSize",
  "direction",
] as const

/** The place of a character of the field in the window: its left, the top of its line and the line's height. */
export function fieldCaretPoint(field: HTMLTextAreaElement | HTMLInputElement, index: number) {
  const style = getComputedStyle(field)
  const mirror = document.createElement("div")
  for (const name of MIRRORED) mirror.style[name] = style[name]
  Object.assign(mirror.style, {
    position: "absolute",
    top: "0",
    left: "-9999px",
    visibility: "hidden",
    overflow: "hidden",
    whiteSpace: field.tagName === "TEXTAREA" ? "pre-wrap" : "pre",
    overflowWrap: field.tagName === "TEXTAREA" ? "break-word" : "normal",
  })
  mirror.textContent = field.value.slice(0, index)
  const mark = document.createElement("span")
  mark.textContent = field.value.slice(index, index + 1) || "​"
  mirror.appendChild(mark)
  document.body.appendChild(mirror)
  const rect = field.getBoundingClientRect()
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.25
  const point = {
    left: rect.left + parseFloat(style.borderLeftWidth) + mark.offsetLeft - field.scrollLeft,
    top: rect.top + parseFloat(style.borderTopWidth) + mark.offsetTop - field.scrollTop,
    height: lineHeight,
  }
  mirror.remove()
  return point
}

const isField = (target: EventTarget | null): target is HTMLTextAreaElement | HTMLInputElement =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && /^(text|search|url|email|)$/.test(target.type))

/** Puts text in the field in place of a range, as typing it would: an input event, the caret after it. */
export function replaceFieldText(field: HTMLTextAreaElement | HTMLInputElement, start: number, end: number, text: string) {
  field.focus()
  field.setSelectionRange(start, end)
  let typed = false
  try {
    typed = typeof document.execCommand === "function" && document.execCommand("insertText", false, text)
  } catch {
    typed = false
  }
  if (typed && field.value.slice(start, start + text.length) === text) return
  field.setRangeText(text, start, end, "end")
  field.dispatchEvent(new Event("input", { bubbles: true }))
}

const LIST_KEYS = ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"]

/**
 * A list under the caret for what is typed after a trigger in a field: @ for the people to mention, # or / for the
 * app's own. The field keeps the focus and names the option the keys are on; ↑ and ↓ go through the options, ↩ or ⇥
 * takes one, Esc closes it. Wrap the field (or the InputGroup holding it). Slot `start` ({ item }) draws an option's
 * own picture.
 */
export const MentionList = defineComponent({
  name: "MentionList",
  props: {
    /** The options. With `filter`, all of them; without, those the app found */
    items: { type: Array as PropType<readonly MentionListItem[]>, required: true },
    /** What opens it, typed at a word's start. @default "@" */
    trigger: { type: String, default: "@" },
    /** The list shows the options the query finds; false, the app filters `items` itself. @default true */
    filter: { type: Boolean, default: true },
    /** The options shown at most. @default 8 */
    limit: { type: Number, default: 8 },
    /** The text put in place of the trigger and query. @default `${trigger}${item.label} ` */
    insert: { type: Function as PropType<(item: MentionListItem, trigger: string) => string>, default: undefined },
    /** The list's name. @default "Suggestions" */
    ariaLabel: { type: String, default: "Suggestions" },
  },
  emits: {
    /** An option taken, after its text is put in */
    "select": (item: MentionListItem, match: MentionMatch) => typeof item === "object" && typeof match === "object",
    /** The query after the trigger as it is typed; null once there is none */
    "update:query": (query: string | null) => query === null || typeof query === "string",
  },
  setup(props, { emit, slots }) {
    const id = useId()
    const field = ref<HTMLTextAreaElement | HTMLInputElement | null>(null)
    const listRef = ref<HTMLUListElement | null>(null)
    const match = ref<MentionMatch | null>(null)
    const active = ref(0)
    const dismissed = ref<number | null>(null)

    const shown = computed(() => (match.value ? (props.filter ? mentionListFilter(props.items, match.value.query) : [...props.items]).slice(0, props.limit) : []))
    const open = computed(() => match.value != null && match.value.start !== dismissed.value && shown.value.length > 0)
    const current = computed(() => Math.min(active.value, Math.max(shown.value.length - 1, 0)))
    const optionId = (index: number) => `${id}-option-${index}`

    watch(
      () => match.value?.query ?? null,
      (query) => emit("update:query", query),
    )

    const read = (event: Event) => {
      if (!isField(event.target)) return
      const target = event.target
      field.value = target
      const next = target.selectionStart === target.selectionEnd ? mentionMatch(target.value, target.selectionStart ?? 0, props.trigger) : null
      if (next?.query !== match.value?.query || next?.start !== match.value?.start) active.value = 0
      if (dismissed.value != null && next?.start !== dismissed.value) dismissed.value = null
      match.value = next
    }

    const take = (item: MentionListItem) => {
      const target = field.value
      const taken = match.value
      if (!target || !taken || item.disabled) return
      replaceFieldText(target, taken.start, taken.end, props.insert ? props.insert(item, props.trigger) : `${props.trigger}${item.label} `)
      emit("select", item, taken)
      dismissed.value = taken.start
      match.value = null
    }

    const keys = (event: KeyboardEvent) => {
      if (!open.value || !match.value || !isField(event.target) || event.isComposing || event.keyCode === 229) return
      const count = shown.value.length
      if (event.key === "ArrowDown") active.value = (current.value + 1) % count
      else if (event.key === "ArrowUp") active.value = (current.value - 1 + count) % count
      else if ((event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) || (event.key === "Tab" && !event.shiftKey)) take(shown.value[current.value])
      else if (event.key === "Escape") dismissed.value = match.value.start
      else return
      event.preventDefault()
      event.stopPropagation()
    }

    // The field names the list and the option the keys are on
    const name = () => {
      const target = field.value
      if (!target) return
      target.setAttribute("aria-autocomplete", "list")
      if (target.tagName === "INPUT") target.setAttribute("role", "combobox")
      target.setAttribute("aria-expanded", open.value ? "true" : "false")
      if (open.value) {
        target.setAttribute("aria-controls", `${id}-list`)
        target.setAttribute("aria-activedescendant", optionId(current.value))
      } else {
        target.removeAttribute("aria-controls")
        target.removeAttribute("aria-activedescendant")
      }
    }

    const place = () => {
      const target = field.value
      const list = listRef.value
      if (!open.value || !target || !list || !match.value) return
      const point = fieldCaretPoint(target, match.value.start)
      const edge = parseFloat(getComputedStyle(list).getPropertyValue("--mention-list-edge")) || 8
      const gap = parseFloat(getComputedStyle(list).getPropertyValue("--mention-list-offset")) || 4
      const { width, height } = list.getBoundingClientRect()
      const below = point.top + point.height + gap
      const top = below + height > window.innerHeight - edge && point.top - gap - height >= edge ? point.top - gap - height : below
      const left = getComputedStyle(target).direction === "rtl" ? point.left - width : point.left
      list.style.left = `${Math.max(edge, Math.min(left, window.innerWidth - edge - width))}px`
      list.style.top = `${top}px`
    }

    watch(
      open,
      (isOpen) => {
        if (isOpen) {
          window.addEventListener("scroll", place, true)
          window.addEventListener("resize", place)
        } else {
          window.removeEventListener("scroll", place, true)
          window.removeEventListener("resize", place)
        }
      },
      { flush: "post" },
    )
    watch([open, match, () => shown.value.length], () => nextTick(place), { flush: "post" })
    watch([open, current], name, { flush: "post" })
    onUpdated(() => {
      name()
      if (open.value) document.getElementById(optionId(current.value))?.scrollIntoView?.({ block: "nearest" })
    })
    onBeforeUnmount(() => {
      window.removeEventListener("scroll", place, true)
      window.removeEventListener("resize", place)
      for (const attribute of ["aria-autocomplete", "aria-expanded", "aria-controls", "aria-activedescendant"]) field.value?.removeAttribute(attribute)
    })

    return () =>
      h(
        "div",
        {
          class: s.MentionList,
          onInput: read,
          onClick: read,
          onKeyup: (event: KeyboardEvent) => {
            if (!(open.value && LIST_KEYS.includes(event.key))) read(event)
          },
          onKeydownCapture: keys,
          onFocusout: (event: FocusEvent) => {
            if (isField(event.target)) match.value = null
          },
        },
        [
          slots.default?.(),
          open.value
            ? h(Teleport, { to: "body" }, [
                h(
                  "ul",
                  { "ref": listRef, "id": `${id}-list`, "role": "listbox", "aria-label": props.ariaLabel, "class": s.List, "style": { left: "-9999px", top: "0px" } },
                  shown.value.map((item, index) => {
                    const own: VNodeChild = slots.start?.({ item })
                    return h(
                      "li",
                      {
                        "key": item.id,
                        "id": optionId(index),
                        "role": "option",
                        "aria-selected": index === current.value ? "true" : "false",
                        "aria-disabled": item.disabled ? "true" : undefined,
                        "class": s.Option,
                        "onMousedown": (event: MouseEvent) => event.preventDefault(),
                        "onMousemove": () => {
                          if (index !== current.value) active.value = index
                        },
                        "onClick": () => take(item),
                      },
                      [
                        own != null && !(Array.isArray(own) && own.length === 0)
                          ? h("span", { "class": s.Start, "aria-hidden": "true" }, own)
                          : item.avatar
                            ? h("span", { "class": s.Start, "aria-hidden": "true" }, h(Avatar, { size: 24, name: item.avatar.name ?? item.label, imageUrl: item.avatar.imageUrl, person: item.avatar.person }))
                            : null,
                        h("span", { class: s.Text }, [h("span", { class: s.Label }, item.label), item.description ? h("span", { class: s.Description }, item.description) : null]),
                      ],
                    )
                  }),
                ),
              ])
            : null,
        ],
      )
  },
})

export type MentionListProps = InstanceType<typeof MentionList>["$props"]
