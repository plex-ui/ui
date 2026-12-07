"use client"

import clsx from "clsx"
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import s from "@plexui/styles/components/EmojiPicker/EmojiPicker.module.css"
import { controlLength, toCssVariables } from "../../lib/helpers"
import type { ControlSize } from "../../types"
import { Apple, Clock, ConfettiParty, Flag, Heart, Lightbulb, Paw, Plane, Search, SimpleSmile, User } from "../Icon"
import { Input } from "../Input"
import { Menu } from "../Menu"
import { Tabs } from "../Tabs"

/** An emoji the app gives the picker: its symbol, its name (what a screen reader says and a search finds) and its group. */
export type EmojiPickerEmoji = {
  symbol: string
  name: string
  /** The group it stands in: a `groups` entry's `id` */
  group: string
  /** More words a search finds it by */
  keywords?: readonly string[]
  /** The same emoji in the five skin tones, light to dark, for one that takes them (👋🏻 … 👋🏿) */
  skins?: readonly string[]
}

/** A group's place, heading and tab: the groups stand in the order given. */
export type EmojiPickerGroup = {
  id: string
  label: string
  /** Its tab's symbol. Unset, the kit's for each of Unicode's groups (by id or label: Smileys & Emotion…), else its first emoji */
  icon?: ReactNode
}

/** A skin tone: 0 the default (yellow), 1 to 5 light to dark. */
export type EmojiSkinTone = 0 | 1 | 2 | 3 | 4 | 5

/** The hand the skin tone button shows for each tone. */
export const EMOJI_SKIN_TONE_HANDS = ["✋", "✋🏻", "✋🏼", "✋🏽", "✋🏾", "✋🏿"] as const

const SKIN_TONE_NAMES = ["Default", "Light", "Medium-light", "Medium", "Medium-dark", "Dark"] as const

/** The kit's symbol for each of Unicode's emoji groups, by its name in lower case with "and" for "&". */
const UNICODE_GROUP_ICONS: Record<string, () => ReactNode> = {
  "smileys and emotion": () => <SimpleSmile />,
  "people and body": () => <User />,
  "animals and nature": () => <Paw />,
  "food and drink": () => <Apple />,
  "travel and places": () => <Plane />,
  "activities": () => <ConfettiParty />,
  "objects": () => <Lightbulb />,
  "symbols": () => <Heart />,
  "flags": () => <Flag />,
}

const groupIcon = (group: { id: string; label: string }) => {
  const key = (name: string) => name.replace(/&/g, "and").replace(/\s+/g, " ").trim().toLowerCase()
  return (UNICODE_GROUP_ICONS[key(group.id)] ?? UNICODE_GROUP_ICONS[key(group.label)])?.()
}

/** What splits a name, its keywords and a search into words: spaces, hyphens and punctuation ("T-rex": "t", "rex"). */
const WORD_BREAK = /[\s\-_,.:;()&]+/
const wordsOf = (text: string) => text.toLowerCase().split(WORD_BREAK).filter(Boolean)

/** Whether every word typed begins a word of the emoji's name or keywords (or the search is the emoji itself): React Native's rule. */
const matches = (emoji: EmojiPickerEmoji, words: string[], raw: string) => {
  if (emoji.symbol === raw || emoji.skins?.includes(raw)) return true
  if (words.length === 0) return false
  const own = wordsOf(`${emoji.name} ${(emoji.keywords ?? []).join(" ")}`)
  return words.every((word) => own.some((part) => part.startsWith(word)))
}

type Section = { id: string; label: string | null; icon?: ReactNode; emojis: EmojiPickerEmoji[] }

/**
 * The sections the picker shows: the recent ones first, then each group under its heading; a search's finds in one
 * section with no heading.
 */
export function emojiPickerSections(
  emojis: readonly EmojiPickerEmoji[],
  groups: readonly EmojiPickerGroup[] | undefined,
  recents: readonly string[] | undefined,
  recentsLabel: string,
  query: string,
): Section[] {
  const raw = query.trim()
  if (raw) {
    const words = wordsOf(raw)
    return [{ id: "results", label: null, emojis: emojis.filter((emoji) => matches(emoji, words, raw)) }]
  }
  const bySymbol = new Map(emojis.map((emoji) => [emoji.symbol, emoji]))
  const out: Section[] = []
  const recent = [...new Set(recents ?? [])].map((symbol) => bySymbol.get(symbol) ?? { symbol, name: symbol, group: "recents" })
  if (recent.length) out.push({ id: "recents", label: recentsLabel, icon: <Clock />, emojis: recent })
  const grouped = new Map<string, EmojiPickerEmoji[]>()
  for (const emoji of emojis) {
    const list = grouped.get(emoji.group)
    if (list) list.push(emoji)
    else grouped.set(emoji.group, [emoji])
  }
  for (const group of groups ?? [...grouped.keys()].map((id) => ({ id, label: id }) as EmojiPickerGroup)) {
    const list = grouped.get(group.id)
    if (list?.length) out.push({ id: `group:${group.id}`, label: group.label, icon: group.icon ?? groupIcon(group) ?? list[0].symbol, emojis: list })
  }
  return out
}

/** A section's element in the list, by its id. */
const sectionElement = (list: HTMLElement | null, id: string) =>
  [...(list?.querySelectorAll<HTMLElement>("[data-section]") ?? [])].find((element) => element.dataset.section === id)

/**
 * The group whose heading has reached the list's top. At the list's end, where the last groups' headings can't reach
 * it, the group chosen stays while its heading is in sight, and the last one is taken otherwise.
 */
const followedSection = (list: HTMLElement, was: string) => {
  const elements = [...list.querySelectorAll<HTMLElement>("[data-section]")]
  if (list.scrollTop > 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 1) {
    const kept = elements.find((element) => element.dataset.section === was)
    if (kept && kept.offsetTop >= list.scrollTop) return was
    return elements.at(-1)?.dataset.section ?? was
  }
  let current = elements[0]?.dataset.section ?? was
  for (const element of elements) if (element.offsetTop <= list.scrollTop + 1) current = element.dataset.section ?? current
  return current
}

/** The symbol an emoji is shown and picked as in a skin tone: its toned one where it has them. */
const toned = (emoji: EmojiPickerEmoji, tone: EmojiSkinTone) => (tone > 0 && emoji.skins?.[tone - 1]) || emoji.symbol

export type EmojiPickerProps = {
  /** Every emoji the picker offers, in order: the app's data, each with its symbol, name and group */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order, headings and tabs. Unset, the groups stand in the order their first emoji comes, headed by their ids */
  groups?: readonly EmojiPickerGroup[]
  /** The symbols of emoji used lately, shown first under `recentsLabel`; none, no such group */
  recents?: readonly string[]
  /** @default "Frequently used" */
  recentsLabel?: string
  /** An emoji picked, its `symbol` in the skin tone chosen */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** The skin tone (controlled), with `onSkinToneChange` */
  skinTone?: EmojiSkinTone
  /** @default 0 */
  defaultSkinTone?: EmojiSkinTone
  onSkinToneChange?: (tone: EmojiSkinTone) => void
  /** The skin tones' names, default first, then light to dark */
  skinToneNames?: readonly string[]
  /** The skin tone button's name. @default "Skin tone" */
  skinToneLabel?: string
  /**
   * How the skin tone is chosen. `swatch`: a round swatch in the tone's own color at the end of a foot under the emoji,
   * which opens a menu of the six tones, each a swatch and its name, the chosen one marked, as a design tool's comment
   * picker (`--emoji-picker-skin-tone-0` … `-5`); the search has the picker's width. `hand`: a hand in the tone at the
   * search's end, the tones a row of hands in the search's place. Neither while no emoji has `skins`.
   * @default "swatch"
   */
  skinTonePicker?: "swatch" | "hand"
  /** The search field's size, and the hand's beside it, a step of the control scale. @default "lg" (36px) */
  size?: ControlSize
  /** The group tabs' size, a step of the control scale. @default "2xl" (44px) */
  tabsSize?: ControlSize
  /** The search field's hint and name. @default "Search emoji" */
  searchPlaceholder?: string
  /** Shown when a search finds nothing. @default "No emoji found" */
  emptyLabel?: string
  /** The group tabs' name. @default "Emoji groups" */
  groupsLabel?: string
  /** Emoji to a row. @default 9 */
  columns?: number
  /** The search takes the focus as the picker mounts (opened in a popover). @default true */
  autoFocus?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * A panel to pick an emoji from, as a design tool's comment field and a chat's composer open it: the groups as tabs, a
 * search field, the app's emoji in rows under their groups' headings, the ones used lately first, and a foot with the
 * skin tone's swatch (or a hand at the search's end, `skinTonePicker="hand"`). A tab goes to its group, and follows the list as it scrolls. A search finds the emoji every word typed begins a
 * word of. The arrow keys move through the emoji (from the field, ↓ goes into them, ↩ picks the first found). Put it in
 * a `Popover` that a field's emoji button opens; `onSelect` hands back the symbol to put at the caret.
 */
export function EmojiPicker({
  emojis,
  groups,
  recents,
  recentsLabel = "Frequently used",
  onSelect,
  skinTone,
  defaultSkinTone = 0,
  onSkinToneChange,
  skinToneNames = SKIN_TONE_NAMES,
  skinToneLabel = "Skin tone",
  skinTonePicker = "swatch",
  size = "lg",
  tabsSize = "2xl",
  searchPlaceholder = "Search emoji",
  emptyLabel = "No emoji found",
  groupsLabel = "Emoji groups",
  columns = 9,
  autoFocus = true,
  className,
  style,
}: EmojiPickerProps) {
  const [query, setQuery] = useState("")
  const [ownTone, setOwnTone] = useState<EmojiSkinTone>(defaultSkinTone)
  const tone = skinTone ?? ownTone
  const [tonesOpen, setTonesOpen] = useState(false)
  const sections = useMemo(() => emojiPickerSections(emojis, groups, recents, recentsLabel, query), [emojis, groups, recents, recentsLabel, query])
  // A tone to choose only while some emoji takes one
  const takesTones = useMemo(() => emojis.some((emoji) => (emoji.skins?.length ?? 0) > 0), [emojis])
  const hand = takesTones && skinTonePicker === "hand"
  const swatch = takesTones && skinTonePicker === "swatch"
  // The groups' tabs stay while a search shows its finds: a press ends the search and goes to the group
  const tabs = useMemo(() => emojiPickerSections(emojis, groups, recents, recentsLabel, ""), [emojis, groups, recents, recentsLabel])
  const [active, setActive] = useState(tabs[0]?.id ?? "")
  // The group a tab asked for, gone to once the list is drawn without the search
  const jump = useRef<string | null>(null)
  const [focusIndex, setFocusIndex] = useState(0)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)

  // Each emoji's place: its section, row and column, for the arrow keys
  const offsets = useMemo(() => sections.reduce<number[]>((list, section, index) => [...list, index === 0 ? 0 : list[index - 1] + sections[index - 1].emojis.length], []), [sections])
  const total = sections.reduce((sum, section) => sum + section.emojis.length, 0)
  const shownFocus = Math.min(focusIndex, Math.max(total - 1, 0))

  const tonesRef = useRef<HTMLDivElement | null>(null)
  // A tab press that changed no group: the chosen group's tab pressed again
  const tabChanged = useRef(false)

  const chooseTone = (next: EmojiSkinTone, close = true) => {
    if (skinTone === undefined) setOwnTone(next)
    onSkinToneChange?.(next)
    if (close) setTonesOpen(false)
  }

  // The tones as a radio group: the arrows move to a tone and take it, Home and End to the ends; ↩, the space or a
  // press takes one and closes them (Esc is the popover's, closing the picker)
  const toneKeys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
    const forward = rtl ? "ArrowLeft" : "ArrowRight"
    const back = rtl ? "ArrowRight" : "ArrowLeft"
    const last = EMOJI_SKIN_TONE_HANDS.length - 1
    let next: number | null = null
    if (event.key === forward || event.key === "ArrowDown") next = index === last ? 0 : index + 1
    else if (event.key === back || event.key === "ArrowUp") next = index === 0 ? last : index - 1
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = last
    if (next == null) return
    event.preventDefault()
    chooseTone(next as EmojiSkinTone, false)
    tonesRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
  }

  const openTones = () => {
    setTonesOpen((open) => !open)
    // The tone chosen takes the focus, for the arrows
    requestAnimationFrame(() => tonesRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus())
  }

  const goTo = (id: string) => {
    const list = scrollRef.current
    const section = sectionElement(list, id)
    if (list && section) list.scrollTop = section.offsetTop
  }

  // A tab pressed during a search: the search ends and the list goes to its group, once drawn
  useLayoutEffect(() => {
    if (!jump.current) return
    goTo(jump.current)
    jump.current = null
  })

  // A new search starts at the top, its first find the one ↩ picks
  const search = (value: string) => {
    setQuery(value)
    setFocusIndex(0)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }

  // The tab follows the list: the group whose heading has reached the top
  const follow = () => {
    const list = scrollRef.current
    if (!list || query.trim() || jump.current) return
    setActive((was) => followedSection(list, was))
  }

  const focusAt = (index: number) => {
    setFocusIndex(index)
    scrollRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus()
  }

  // The arrow keys through the rows: across a row, to the next row's same column (the next group's first row past a
  // group's last), Home and End to a row's ends; ↑ from the first row back to the search
  const move = (event: KeyboardEvent<HTMLButtonElement>, from: number) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
    const key = rtl && event.key === "ArrowLeft" ? "ArrowRight" : rtl && event.key === "ArrowRight" ? "ArrowLeft" : event.key
    let sectionIndex = 0
    while (sectionIndex + 1 < offsets.length && offsets[sectionIndex + 1] <= from) sectionIndex++
    const inSection = from - offsets[sectionIndex]
    const row = Math.floor(inSection / columns)
    const column = inSection % columns
    const rowsOf = (index: number) => Math.ceil(sections[index].emojis.length / columns)
    const at = (index: number, nextRow: number, nextColumn: number) => offsets[index] + Math.min(nextRow * columns + nextColumn, sections[index].emojis.length - 1)
    let next: number | null = null
    if (key === "ArrowRight") next = Math.min(from + 1, total - 1)
    else if (key === "ArrowLeft") next = Math.max(from - 1, 0)
    else if (key === "ArrowDown") next = row + 1 < rowsOf(sectionIndex) ? at(sectionIndex, row + 1, column) : sectionIndex + 1 < sections.length ? at(sectionIndex + 1, 0, column) : from
    else if (key === "ArrowUp") {
      if (row > 0) next = at(sectionIndex, row - 1, column)
      else if (sectionIndex > 0) next = at(sectionIndex - 1, rowsOf(sectionIndex - 1) - 1, column)
      else {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
    } else if (key === "Home") next = offsets[sectionIndex] + row * columns
    else if (key === "End") next = at(sectionIndex, row, columns - 1)
    if (next == null) return
    event.preventDefault()
    focusAt(next)
  }

  const pick = (emoji: EmojiPickerEmoji) => onSelect({ ...emoji, symbol: toned(emoji, tone) })

  return (
    <div
      className={clsx(s.EmojiPicker, className)}
      style={{ ...toCssVariables({ "emoji-picker-columns": `${columns}`, "emoji-picker-search-size": controlLength(size) }), ...style }}
    >
      {tabs.length > 1 ? (
        <Tabs
          variant="underline"
          block
          size={tabsSize}
          aria-label={groupsLabel}
          value={query.trim() ? "" : active}
          onChange={(id) => {
            tabChanged.current = true
            setActive(id)
            if (!query.trim()) goTo(id)
            else {
              jump.current = id
              setQuery("")
            }
          }}
          // The chosen group's tab pressed again (Tabs keeps its value, telling no change): back to the group's top
          onClick={() => {
            if (!tabChanged.current && !query.trim()) goTo(active)
            tabChanged.current = false
          }}
          className={s.Tabs}
        >
          {tabs.map((section) => (
            <Tabs.Tab key={section.id} value={section.id} icon={typeof section.icon === "string" ? <span className={s.TabEmoji}>{section.icon}</span> : section.icon} aria-label={section.label ?? undefined} />
          ))}
        </Tabs>
      ) : null}
      <div className={s.Search}>
        {hand && tonesOpen ? (
          <div ref={tonesRef} role="radiogroup" aria-label={skinToneLabel} className={s.Tones}>
            {EMOJI_SKIN_TONE_HANDS.map((hand, index) => (
              <button
                key={hand}
                type="button"
                role="radio"
                aria-checked={index === tone}
                aria-label={skinToneNames[index]}
                tabIndex={index === tone ? 0 : -1}
                className={s.Cell}
                onKeyDown={(event) => toneKeys(event, index)}
                // Taken as it is pressed, the focus going back to the field
                onClick={() => {
                  chooseTone(index as EmojiSkinTone)
                  requestAnimationFrame(() => searchRef.current?.focus())
                }}
              >
                {hand}
              </button>
            ))}
          </div>
        ) : (
          <Input
            ref={searchRef}
            variant="soft"
            size={size}
            className={s.Field}
            startAdornment={<Search />}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            value={query}
            autoFocus={autoFocus}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              // An input method's keys compose the search's text, not move or pick
              if (event.nativeEvent.isComposing || event.keyCode === 229) return
              if (event.key === "ArrowDown" && total > 0) {
                event.preventDefault()
                focusAt(0)
              } else if (event.key === "Enter" && query.trim() && total > 0) {
                event.preventDefault()
                pick(sections[0].emojis[0])
              }
            }}
          />
        )}
        {hand ? (
          <button type="button" className={s.Cell} aria-label={skinToneLabel} aria-expanded={tonesOpen} onClick={openTones}>
            {EMOJI_SKIN_TONE_HANDS[tone]}
          </button>
        ) : null}
      </div>
      <div ref={scrollRef} className={s.List} onScroll={follow}>
        {sections.map((section, sectionIndex) => (
          <div
            key={section.id}
            data-section={section.id}
            className={s.Section}
            style={toCssVariables({ "emoji-picker-rows": `${Math.ceil(section.emojis.length / columns)}` })}
            role="group"
            aria-label={section.label ?? searchPlaceholder}
          >
            {section.label ? (
              <div className={s.Heading} aria-hidden="true">
                {section.label}
              </div>
            ) : null}
            <div className={s.Grid}>
              {section.emojis.map((emoji, index) => {
                const flat = offsets[sectionIndex] + index
                return (
                  <button
                    key={emoji.symbol}
                    type="button"
                    className={s.Cell}
                    data-index={flat}
                    tabIndex={flat === shownFocus ? 0 : -1}
                    aria-label={emoji.name}
                    onFocus={() => setFocusIndex(flat)}
                    onKeyDown={(event) => move(event, flat)}
                    onClick={() => pick(emoji)}
                  >
                    {toned(emoji, tone)}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {total === 0 ? <div className={s.Empty}>{emptyLabel}</div> : null}
      </div>
      {swatch ? (
        // The tone's swatch at the foot's end; its menu the six tones, each a swatch and its name, the chosen one checked
        <div className={s.Foot}>
          <Menu>
            <Menu.Trigger>
              <button type="button" className={s.ToneButton} aria-label={`${skinToneLabel}: ${skinToneNames[tone]}`}>
                <span className={s.Swatch} data-tone={tone} />
              </button>
            </Menu.Trigger>
            <Menu.Content side="top" align="end" minWidth="auto">
              <Menu.RadioGroup value={`${tone}`} onChange={(value) => chooseTone(Number(value) as EmojiSkinTone)} indicatorVariant="check">
                {EMOJI_SKIN_TONE_HANDS.map((_, index) => (
                  <Menu.RadioItem key={index} value={`${index}`}>
                    <span className={s.ToneOption}>
                      <span className={s.Swatch} data-tone={index} aria-hidden="true" />
                      {skinToneNames[index]}
                    </span>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Content>
          </Menu>
        </div>
      ) : null}
    </div>
  )
}
