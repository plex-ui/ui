"use client"

import clsx from "clsx"
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react"
import { createPortal } from "react-dom"
import s from "@plexui/styles/components/MentionList/MentionList.module.css"
import { Avatar, type AvatarProps } from "../Avatar"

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
  avatar?: { name?: string; imageUrl?: string; person?: number | string; color?: AvatarProps["color"]; variant?: AvatarProps["variant"]; gradient?: boolean; initials?: 1 | 2 }
  /** Its picture of the app's own, in place of `avatar` (an icon for a command) */
  start?: ReactNode
  disabled?: boolean
}

/** Where a trigger typed before the caret starts, and what follows it. */
export type MentionMatch = { start: number; end: number; query: string }

const WORD_BREAK = /[\s\-_.]+/

/** What may stand before a trigger: the field's start, a space or an opening bracket or quote ("mail@host" is no mention). */
const BEFORE_TRIGGER = /[\s([{"'«“‘]/

/**
 * The trigger typed before the caret and the query after it, while the query has no space and is no longer than
 * `maxLength`; null otherwise.
 */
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

/** The field's styles a hidden copy takes, so the caret's place in it is the place in the field. */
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
 * Puts text in the field in place of a range, as typing it would: an input event the field's owner hears (React's
 * onChange, Vue's v-model), and the caret after it. Through the browser's insertText where it has one, so it is undone
 * as typing is.
 *
 * A read-only or disabled field takes nothing; a `maxLength` takes what fits, as typing does. False when nothing went in:
 * the field takes nothing, or none of the text fits. Empty text deletes the range.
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

const sameMatch = (a: MentionMatch | null, b: MentionMatch | null) => a?.start === b?.start && a?.end === b?.end && a?.query === b?.query

/** A field's list names are this list's, or no list's */
const ownsNames = (field: Element, list: string) => {
  const controls = field.getAttribute("aria-controls")
  return controls == null || controls === list
}

export type MentionListProps = {
  /** The field it lists for: a Textarea, an InputGroup with its textarea, an Input */
  children: ReactNode
  /** The options. With `filter`, all of them, the list showing those the query finds; without, those the app found */
  items: readonly MentionListItem[]
  /** What opens it, typed at a word's start. @default "@" */
  trigger?: string
  /** The list shows the options the query finds (`mentionListFilter`); false, the app filters `items` itself. @default true */
  filter?: boolean
  /** The options shown at most. @default 8 */
  limit?: number
  /** The text put in place of the trigger and query. @default `${trigger}${item.label} ` */
  insert?: (item: MentionListItem, trigger: string) => string
  /** An option taken, after its text is put in */
  onSelect?: (item: MentionListItem, match: MentionMatch) => void
  /** The query after the trigger as it is typed; null once there is none (for the app's own search) */
  onQueryChange?: (query: string | null) => void
  /** The list's name. @default "Suggestions" */
  "aria-label"?: string
  className?: string
}

/**
 * A list under the caret for what is typed after a trigger in a field: @ for the people to mention, # or / for the
 * app's own. The field keeps the focus and names the option the keys are on (`aria-activedescendant`): ↑ and ↓ go
 * through the options, ↩ or ⇥ takes one, Esc closes the list and leaves the text as it is. The option's text goes in
 * place of the trigger and query, as typed. Wrap the field (or the InputGroup holding it); nest two for two triggers.
 */
export function MentionList({
  children,
  items,
  trigger = "@",
  filter = true,
  limit = 8,
  insert = (item, typed) => `${typed}${item.label} `,
  onSelect,
  onQueryChange,
  "aria-label": ariaLabel = "Suggestions",
  className,
}: MentionListProps) {
  const id = useId()
  const fieldRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null)
  const listRef = useRef<HTMLUListElement | null>(null)
  const [match, setMatch] = useState<MentionMatch | null>(null)
  const [active, setActive] = useState(0)
  // The trigger Esc closed the list at: it stays closed until another is typed
  const [dismissed, setDismissed] = useState<number | null>(null)

  const shown = useMemo(() => (match ? (filter ? mentionListFilter(items, match.query) : [...items]).slice(0, limit) : []), [match, items, filter, limit])
  const open = match != null && match.start !== dismissed && shown.length > 0
  const current = Math.min(active, Math.max(shown.length - 1, 0))
  const optionId = (index: number) => `${id}-option-${index}`

  const onQuery = useRef(onQueryChange)
  useEffect(() => {
    onQuery.current = onQueryChange
  })
  const query = match?.query ?? null
  useEffect(() => {
    onQuery.current?.(query)
  }, [query])

  // The trigger and query before the field's caret; none in a field that takes no typing
  const matchIn = (field: HTMLTextAreaElement | HTMLInputElement) =>
    field.readOnly || field.disabled || field.selectionStart !== field.selectionEnd ? null : mentionMatch(field.value, field.selectionStart ?? 0, trigger)

  // Read the field after each change
  const read = (event: SyntheticEvent) => {
    if (!isField(event.target)) return
    const field = event.target
    fieldRef.current = field
    const next = matchIn(field)
    setMatch((was) => (sameMatch(was, next) ? was : next))
    if (next?.query !== match?.query || next?.start !== match?.start) setActive(0)
    if (dismissed != null && next?.start !== dismissed) setDismissed(null)
  }

  // Whether the list still stands for the field's text: its owner may have changed it, which no event of its tells
  const stale = (field: HTMLTextAreaElement | HTMLInputElement | null) => {
    const now = field ? matchIn(field) : null
    if (sameMatch(now, match)) return false
    setMatch(now)
    setActive(0)
    return true
  }

  const take = (item: MentionListItem) => {
    const field = fieldRef.current
    if (!field || !match || item.disabled || stale(field)) return
    if (!replaceFieldText(field, match.start, match.end, insert(item, trigger))) return
    onSelect?.(item, match)
    // Its text holds the trigger still: the list stays closed on it until another is typed
    setDismissed(match.start)
    setMatch(null)
  }

  const keys = (event: KeyboardEvent) => {
    if (!open || !match || !isField(event.target) || event.nativeEvent.isComposing || event.keyCode === 229) return
    // A text changed under the list: the key is the field's
    if (LIST_KEYS.includes(event.key) && stale(event.target)) return
    const step = (by: number) => setActive((current + by + shown.length) % shown.length)
    if (event.key === "ArrowDown") step(1)
    else if (event.key === "ArrowUp") step(-1)
    else if ((event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) || (event.key === "Tab" && !event.shiftKey)) take(shown[current])
    else if (event.key === "Escape") setDismissed(match.start)
    else return
    // The field's own keys (a send on ↩, a dialog's Esc) wait while the list has them
    event.preventDefault()
    event.stopPropagation()
  }

  // A text its owner set while the list is open (a reset, a draft swapped), which no event of the field's tells: while
  // it is open, the list reads the field each frame and follows it
  useEffect(() => {
    if (!open) return
    let frame = requestAnimationFrame(function check() {
      const field = fieldRef.current
      const now = field && !field.readOnly && !field.disabled && field.selectionStart === field.selectionEnd ? mentionMatch(field.value, field.selectionStart ?? 0, trigger) : null
      if (!sameMatch(now, match)) setMatch(now)
      else frame = requestAnimationFrame(check)
    })
    return () => cancelAnimationFrame(frame)
  }, [open, match, trigger])

  // The field names the list and the option the keys are on, and nothing of it once the list goes. Of two nested
  // lists, the one open owns the names: one closed leaves another's alone.
  useEffect(() => {
    const field = fieldRef.current
    return () => {
      if (!field || !ownsNames(field, `${id}-list`)) return
      for (const name of ["aria-autocomplete", "aria-expanded", "aria-controls", "aria-activedescendant"]) field.removeAttribute(name)
    }
  }, [id])
  useEffect(() => {
    const field = fieldRef.current
    if (!field) return
    field.setAttribute("aria-autocomplete", "list")
    if (field.tagName === "INPUT") field.setAttribute("role", "combobox")
    if (open) {
      field.setAttribute("aria-expanded", "true")
      field.setAttribute("aria-controls", `${id}-list`)
      field.setAttribute("aria-activedescendant", optionId(current))
    } else if (ownsNames(field, `${id}-list`)) {
      field.setAttribute("aria-expanded", "false")
      field.removeAttribute("aria-controls")
      field.removeAttribute("aria-activedescendant")
    }
  })

  // Under the caret's line at the trigger, over it where there is no room under, in the window
  useLayoutEffect(() => {
    const field = fieldRef.current
    const list = listRef.current
    if (!open || !field || !list || !match) return
    const place = () => {
      const point = fieldCaretPoint(field, match.start)
      const edge = parseFloat(getComputedStyle(list).getPropertyValue("--mention-list-edge")) || 8
      const gap = parseFloat(getComputedStyle(list).getPropertyValue("--mention-list-offset")) || 4
      const { width, height } = list.getBoundingClientRect()
      const below = point.top + point.height + gap
      const top = below + height > window.innerHeight - edge && point.top - gap - height >= edge ? point.top - gap - height : below
      const rtl = getComputedStyle(field).direction === "rtl"
      const left = rtl ? point.left - width : point.left
      list.style.left = `${Math.max(edge, Math.min(left, window.innerWidth - edge - width))}px`
      list.style.top = `${top}px`
    }
    place()
    window.addEventListener("scroll", place, true)
    window.addEventListener("resize", place)
    return () => {
      window.removeEventListener("scroll", place, true)
      window.removeEventListener("resize", place)
    }
  }, [open, match, shown.length])

  // The option the keys reach comes into the list's view
  useLayoutEffect(() => {
    if (open) document.getElementById(optionId(current))?.scrollIntoView?.({ block: "nearest" })
  })

  return (
    <div
      className={clsx(s.MentionList, className)}
      onInput={read}
      onClick={read}
      onKeyUp={(event) => {
        // The caret moved by the keys; those the list took moved nothing
        if (!(open && LIST_KEYS.includes(event.key))) read(event)
      }}
      onKeyDownCapture={keys}
      onBlur={(event: FocusEvent) => {
        if (isField(event.target)) setMatch(null)
      }}
    >
      {children}
      {open && typeof document !== "undefined"
        ? createPortal(
            <ul
              ref={listRef}
              id={`${id}-list`}
              role="listbox"
              aria-label={ariaLabel}
              className={s.List}
              // In the page, outside a dialog's layer, a press in the list is still the dialog's through React's tree: the
              // press goes on to the page, where the dialog's layer counts it as its own and is ready for the next
              style={{ left: -9999, top: 0 }}
            >
              {shown.map((item, index) => (
                <li
                  key={item.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === current}
                  aria-disabled={item.disabled || undefined}
                  className={s.Option}
                  // The field keeps the focus: a press takes the option without leaving it
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => index !== current && setActive(index)}
                  onClick={() => take(item)}
                >
                  {item.start != null || item.avatar ? (
                    <span className={s.Start} aria-hidden="true">{item.start ?? <Avatar size={24} name={item.avatar?.name ?? item.label} imageUrl={item.avatar?.imageUrl} person={item.avatar?.person} color={item.avatar?.color} variant={item.avatar?.variant} gradient={item.avatar?.gradient} initials={item.avatar?.initials} />}</span>
                  ) : null}
                  <span className={s.Text}>
                    <span className={s.Label}>{item.label}</span>
                    {item.description ? <span className={s.Description}>{item.description}</span> : null}
                  </span>
                </li>
              ))}
            </ul>,
            document.body,
          )
        : null}
    </div>
  )
}
