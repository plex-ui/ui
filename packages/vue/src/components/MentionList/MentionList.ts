import { computed, defineComponent, h, nextTick, onBeforeUnmount, onUpdated, ref, Teleport, useId, watch, type PropType, type VNodeChild } from "vue"
import s from "@plexui/styles/components/MentionList/MentionList.module.css"
import { Avatar, type AvatarColor } from "../Avatar/index.js"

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
  /** A person's picture: an Avatar with this name, picture, hue (`person`, `color`), fill (`variant` soft or solid, `gradient`) and letters (`initials`) */
  avatar?: { name?: string; imageUrl?: string; person?: number | string; color?: AvatarColor; variant?: "soft" | "solid" | "gradient"; gradient?: boolean; initials?: 1 | 2 }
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

/**
 * Puts text in the field in place of a range, as typing it would: an input event, the caret after it. A read-only or
 * disabled field takes nothing; a `maxLength` takes what fits, as typing does. False when nothing went in: the field
 * takes nothing, or none of the text fits. Empty text deletes the range.
 */
export function replaceFieldText(field: HTMLTextAreaElement | HTMLInputElement, start: number, end: number, text: string): boolean {
  if (field.readOnly || field.disabled) return false
  const room = field.maxLength >= 0 ? Math.max(0, field.maxLength - (field.value.length - (end - start))) : text.length
  const fits = text.slice(0, room)
  // Text that does not fit at all goes in as none; empty text deletes the range
  if (text && !fits) return false
  field.focus()
  field.setSelectionRange(start, end)
  const before = field.value
  try {
    if (typeof document.execCommand === "function") document.execCommand("insertText", false, fits)
  } catch {
    // No insertText: the range is put in below
  }
  // The browser typed it (its own undo holds it): never again over offsets it has moved
  if (field.value !== before) return true
  field.setRangeText(fits, start, end, "end")
  field.dispatchEvent(new Event("input", { bubbles: true }))
  return true
}

const LIST_KEYS = ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"]

/** A field's list names are this list's, or no list's */
const ownsNames = (field: Element, list: string) => {
  const controls = field.getAttribute("aria-controls")
  return controls == null || controls === list
}

const sameMatch = (a: MentionMatch | null, b: MentionMatch | null) => a?.start === b?.start && a?.end === b?.end && a?.query === b?.query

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

    // The trigger and query before the field's caret; none in a field that takes no typing
    const matchIn = (target: HTMLTextAreaElement | HTMLInputElement) =>
      target.readOnly || target.disabled || target.selectionStart !== target.selectionEnd ? null : mentionMatch(target.value, target.selectionStart ?? 0, props.trigger)

    const read = (event: Event) => {
      if (!isField(event.target)) return
      const target = event.target
      field.value = target
      const next = matchIn(target)
      if (next?.query !== match.value?.query || next?.start !== match.value?.start) active.value = 0
      if (dismissed.value != null && next?.start !== dismissed.value) dismissed.value = null
      match.value = next
    }

    // Whether the list still stands for the field's text: its owner may have changed it, which no event of its tells
    const stale = (target: HTMLTextAreaElement | HTMLInputElement | null) => {
      const now = target ? matchIn(target) : null
      if (sameMatch(now, match.value)) return false
      match.value = now
      active.value = 0
      return true
    }

    const take = (item: MentionListItem) => {
      const target = field.value
      const taken = match.value
      if (!target || !taken || item.disabled || stale(target)) return
      if (!replaceFieldText(target, taken.start, taken.end, props.insert ? props.insert(item, props.trigger) : `${props.trigger}${item.label} `)) return
      emit("select", item, taken)
      dismissed.value = taken.start
      match.value = null
    }

    const keys = (event: KeyboardEvent) => {
      if (!open.value || !match.value || !isField(event.target) || event.isComposing || event.keyCode === 229) return
      // A text changed under the list: the key is the field's
      if (LIST_KEYS.includes(event.key) && stale(event.target)) return
      const count = shown.value.length
      if (event.key === "ArrowDown") active.value = (current.value + 1) % count
      else if (event.key === "ArrowUp") active.value = (current.value - 1 + count) % count
      else if ((event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) || (event.key === "Tab" && !event.shiftKey)) take(shown.value[current.value])
      else if (event.key === "Escape") dismissed.value = match.value.start
      else return
      event.preventDefault()
      event.stopPropagation()
    }

    // The field names the list and the option the keys are on. Of two nested lists, the one open owns the names: one
    // closed leaves another's alone.
    const name = () => {
      const target = field.value
      if (!target) return
      target.setAttribute("aria-autocomplete", "list")
      if (target.tagName === "INPUT") target.setAttribute("role", "combobox")
      if (open.value) {
        target.setAttribute("aria-expanded", "true")
        target.setAttribute("aria-controls", `${id}-list`)
        target.setAttribute("aria-activedescendant", optionId(current.value))
      } else if (ownsNames(target, `${id}-list`)) {
        target.setAttribute("aria-expanded", "false")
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
    // A text its owner set while the list is open (a reset, a draft swapped), which no event of the field's tells: while
    // it is open, the list reads the field each frame and follows it
    let frame = 0
    const check = () => {
      const now = field.value ? matchIn(field.value) : null
      if (!sameMatch(now, match.value)) match.value = now
      else frame = requestAnimationFrame(check)
    }
    watch(open, (isOpen) => {
      cancelAnimationFrame(frame)
      if (isOpen) frame = requestAnimationFrame(check)
    })
    onUpdated(() => {
      name()
      if (open.value) document.getElementById(optionId(current.value))?.scrollIntoView?.({ block: "nearest" })
    })
    onBeforeUnmount(() => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", place, true)
      window.removeEventListener("resize", place)
      const target = field.value
      if (target && ownsNames(target, `${id}-list`)) for (const attribute of ["aria-autocomplete", "aria-expanded", "aria-controls", "aria-activedescendant"]) target.removeAttribute(attribute)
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
                  {
                    "ref": listRef,
                    "id": `${id}-list`,
                    "role": "listbox",
                    "aria-label": props.ariaLabel,
                    "class": s.List,
                    "style": { left: "-9999px", top: "0px" },
                    // Outside a dialog's layer in the page, a press in the list is still the dialog's: it closes nothing
                    "onPointerdown": (event: PointerEvent) => event.stopPropagation(),
                    "onClick": (event: MouseEvent) => event.stopPropagation(),
                  },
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
                            ? h("span", { "class": s.Start, "aria-hidden": "true" }, h(Avatar, { size: 24, name: item.avatar.name ?? item.label, imageUrl: item.avatar.imageUrl, person: item.avatar.person, color: item.avatar.color, variant: item.avatar.variant, gradient: item.avatar.gradient, initials: item.avatar.initials }))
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
