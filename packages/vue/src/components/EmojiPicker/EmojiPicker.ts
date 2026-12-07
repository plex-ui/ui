import { computed, defineComponent, h, nextTick, onMounted, ref, watch, type PropType, type VNode } from "vue"
import type { ControlSize } from "@plexui/styles/types"
import s from "@plexui/styles/components/EmojiPicker/EmojiPicker.module.css"
import { controlLength, toCssVariables } from "../../lib/helpers.js"
import { Apple, Clock, ConfettiParty, Flag, Heart, Lightbulb, Paw, Plane, Search, SimpleSmile, User } from "../Icon/index.js"
import { Input } from "../Input/index.js"
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "../Menu/index.js"
import { Tabs, TabsTab } from "../Tabs/index.js"

// Vue port of packages/ui/src/components/EmojiPicker/EmojiPicker.tsx: the same parts, the same keys.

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
  /** Its tab's symbol (a component or a character). Unset, the kit's for each of Unicode's groups, else its first emoji */
  icon?: unknown
}

/** A skin tone: 0 the default (yellow), 1 to 5 light to dark. */
export type EmojiSkinTone = 0 | 1 | 2 | 3 | 4 | 5

/** The hand the skin tone button shows for each tone. */
export const EMOJI_SKIN_TONE_HANDS = ["✋", "✋🏻", "✋🏼", "✋🏽", "✋🏾", "✋🏿"] as const

const SKIN_TONE_NAMES = ["Default", "Light", "Medium-light", "Medium", "Medium-dark", "Dark"] as const

/** The kit's symbol for each of Unicode's emoji groups, by its name in lower case with "and" for "&". */
const UNICODE_GROUP_ICONS: Record<string, unknown> = {
  "smileys and emotion": SimpleSmile,
  "people and body": User,
  "animals and nature": Paw,
  "food and drink": Apple,
  "travel and places": Plane,
  "activities": ConfettiParty,
  "objects": Lightbulb,
  "symbols": Heart,
  "flags": Flag,
}

const groupIcon = (group: { id: string; label: string }) => {
  const key = (name: string) => name.replace(/&/g, "and").replace(/\s+/g, " ").trim().toLowerCase()
  return UNICODE_GROUP_ICONS[key(group.id)] ?? UNICODE_GROUP_ICONS[key(group.label)]
}

const WORD_BREAK = /[\s\-_,.:;()&]+/
const wordsOf = (text: string) => text.toLowerCase().split(WORD_BREAK).filter(Boolean)

const matches = (emoji: EmojiPickerEmoji, words: string[], raw: string) => {
  if (emoji.symbol === raw || emoji.skins?.includes(raw)) return true
  if (words.length === 0) return false
  const own = wordsOf(`${emoji.name} ${(emoji.keywords ?? []).join(" ")}`)
  return words.every((word) => own.some((part) => part.startsWith(word)))
}

type Section = { id: string; label: string | null; icon?: unknown; emojis: EmojiPickerEmoji[] }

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
  if (recent.length) out.push({ id: "recents", label: recentsLabel, icon: Clock, emojis: recent })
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

/** The group whose heading has reached the list's top; at the list's end, the one chosen while in sight, else the last. */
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

const toned = (emoji: EmojiPickerEmoji, tone: number) => (tone > 0 && emoji.skins?.[tone - 1]) || emoji.symbol

/**
 * A panel to pick an emoji from, as a design tool's comment field and a chat's composer open it: the groups as tabs, a
 * search field with a skin tone button, and the app's emoji in rows under their groups' headings, the ones used lately
 * first. Put it in a `Popover`; `select` hands back the emoji, its `symbol` in the skin tone chosen.
 */
export const EmojiPicker = defineComponent({
  name: "EmojiPicker",
  props: {
    /** Every emoji the picker offers, in order: the app's data, each with its symbol, name and group */
    emojis: { type: Array as PropType<readonly EmojiPickerEmoji[]>, required: true },
    /** The groups' order, headings and tabs */
    groups: { type: Array as PropType<readonly EmojiPickerGroup[]>, default: undefined },
    /** The symbols of emoji used lately, shown first under `recentsLabel` */
    recents: { type: Array as PropType<readonly string[]>, default: undefined },
    recentsLabel: { type: String, default: "Frequently used" },
    /** The skin tone (controlled), `v-model:skin-tone` */
    skinTone: { type: Number as PropType<EmojiSkinTone>, default: undefined },
    defaultSkinTone: { type: Number as PropType<EmojiSkinTone>, default: 0 },
    skinToneNames: { type: Array as PropType<readonly string[]>, default: () => SKIN_TONE_NAMES },
    skinToneLabel: { type: String, default: "Skin tone" },
    /**
     * How the skin tone is chosen. `swatch`: a round swatch in the tone's own color at the end of a foot under the
     * emoji, which opens a menu of the six tones, each a swatch and its name, the chosen one marked; the search has the
     * picker's width. `hand`: a hand in the tone at the search's end, the tones a row of hands in the search's place.
     * Neither while no emoji has `skins`.
     */
    skinTonePicker: { type: String as PropType<"swatch" | "hand">, default: "swatch" },
    /** The search field's size, and the hand's beside it, a step of the control scale. @default "lg" (36px) */
    size: { type: String as PropType<ControlSize>, default: "lg" },
    /** The group tabs' size, a step of the control scale. @default "2xl" (44px) */
    tabsSize: { type: String as PropType<ControlSize>, default: "2xl" },
    searchPlaceholder: { type: String, default: "Search emoji" },
    emptyLabel: { type: String, default: "No emoji found" },
    groupsLabel: { type: String, default: "Emoji groups" },
    /** Emoji to a row. @default 9 */
    columns: { type: Number, default: 9 },
    /** The search takes the focus as the picker mounts. @default true */
    autoFocus: { type: Boolean, default: true },
  },
  emits: {
    /** An emoji picked, its `symbol` in the skin tone chosen */
    "select": (emoji: EmojiPickerEmoji) => typeof emoji === "object",
    "update:skinTone": (tone: EmojiSkinTone) => typeof tone === "number",
  },
  setup(props, { emit }) {
    const query = ref("")
    const ownTone = ref<EmojiSkinTone>(props.defaultSkinTone)
    const tone = computed(() => props.skinTone ?? ownTone.value)
    const tonesOpen = ref(false)
    const sections = computed(() => emojiPickerSections(props.emojis, props.groups, props.recents, props.recentsLabel, query.value))
    const tabs = computed(() => emojiPickerSections(props.emojis, props.groups, props.recents, props.recentsLabel, ""))
    // A tone to choose only while some emoji takes one
    const takesTones = computed(() => props.emojis.some((emoji) => (emoji.skins?.length ?? 0) > 0))
    const active = ref(tabs.value[0]?.id ?? "")
    const focusIndex = ref(0)
    const scrollRef = ref<HTMLDivElement | null>(null)
    const searchRef = ref<{ focus: () => void } | null>(null)
    let jumping = false

    const offsets = computed(() => sections.value.reduce<number[]>((list, section, index) => [...list, index === 0 ? 0 : list[index - 1] + sections.value[index - 1].emojis.length], []))
    const total = computed(() => sections.value.reduce((sum, section) => sum + section.emojis.length, 0))

    onMounted(() => {
      if (props.autoFocus) searchRef.value?.focus()
    })

    watch(query, () => {
      if (scrollRef.value) scrollRef.value.scrollTop = 0
      focusIndex.value = 0
    })

    const tonesRef = ref<HTMLDivElement | null>(null)

    const chooseTone = (next: EmojiSkinTone, close = true) => {
      if (props.skinTone === undefined) ownTone.value = next
      emit("update:skinTone", next)
      if (close) tonesOpen.value = false
    }

    // The tones as a radio group: the arrows move to a tone and take it, Home and End to the ends; ↩, the space or a
    // press takes one and closes them (Esc is the popover's, closing the picker)
    const toneKeys = (event: KeyboardEvent, index: number) => {
      const rtl = getComputedStyle(event.currentTarget as Element).direction === "rtl"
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
      const target = next
      void nextTick(() => tonesRef.value?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[target]?.focus())
    }

    const openTones = () => {
      tonesOpen.value = !tonesOpen.value
      requestAnimationFrame(() => tonesRef.value?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus())
    }

    const jumpTo = async (id: string) => {
      jumping = true
      query.value = ""
      await nextTick()
      const list = scrollRef.value
      const section = sectionElement(list, id)
      if (list && section) list.scrollTop = section.offsetTop
      active.value = id
      jumping = false
    }

    const follow = () => {
      const list = scrollRef.value
      if (!list || query.value.trim() || jumping) return
      active.value = followedSection(list, active.value)
    }

    const focusAt = (index: number) => {
      focusIndex.value = index
      scrollRef.value?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus()
    }

    const move = (event: KeyboardEvent, from: number) => {
      const columns = props.columns
      const rtl = getComputedStyle(event.currentTarget as Element).direction === "rtl"
      const key = rtl && event.key === "ArrowLeft" ? "ArrowRight" : rtl && event.key === "ArrowRight" ? "ArrowLeft" : event.key
      const list = sections.value
      const starts = offsets.value
      let sectionIndex = 0
      while (sectionIndex + 1 < starts.length && starts[sectionIndex + 1] <= from) sectionIndex++
      const inSection = from - starts[sectionIndex]
      const row = Math.floor(inSection / columns)
      const column = inSection % columns
      const rowsOf = (index: number) => Math.ceil(list[index].emojis.length / columns)
      const at = (index: number, nextRow: number, nextColumn: number) => starts[index] + Math.min(nextRow * columns + nextColumn, list[index].emojis.length - 1)
      let next: number | null = null
      if (key === "ArrowRight") next = Math.min(from + 1, total.value - 1)
      else if (key === "ArrowLeft") next = Math.max(from - 1, 0)
      else if (key === "ArrowDown") next = row + 1 < rowsOf(sectionIndex) ? at(sectionIndex, row + 1, column) : sectionIndex + 1 < list.length ? at(sectionIndex + 1, 0, column) : from
      else if (key === "ArrowUp") {
        if (row > 0) next = at(sectionIndex, row - 1, column)
        else if (sectionIndex > 0) next = at(sectionIndex - 1, rowsOf(sectionIndex - 1) - 1, column)
        else {
          event.preventDefault()
          searchRef.value?.focus()
          return
        }
      } else if (key === "Home") next = starts[sectionIndex] + row * columns
      else if (key === "End") next = at(sectionIndex, row, columns - 1)
      if (next == null) return
      event.preventDefault()
      focusAt(next)
    }

    const pick = (emoji: EmojiPickerEmoji) => emit("select", { ...emoji, symbol: toned(emoji, tone.value) })

    const tabIcon = (icon: unknown): VNode | undefined => (icon == null ? undefined : typeof icon === "string" ? h("span", { class: s.TabEmoji }, icon) : h(icon as never))

    return () => {
      const list = sections.value
      const starts = offsets.value
      const shownFocus = Math.min(focusIndex.value, Math.max(total.value - 1, 0))
      const searching = query.value.trim() !== ""
      const hand = takesTones.value && props.skinTonePicker === "hand"
      const swatch = takesTones.value && props.skinTonePicker === "swatch"
      return h("div", { class: s.EmojiPicker, style: toCssVariables({ "emoji-picker-columns": `${props.columns}`, "emoji-picker-search-size": controlLength(props.size) }) }, [
        tabs.value.length > 1
          ? h(
              Tabs as never,
              {
                "variant": "underline",
                "block": true,
                "size": props.tabsSize,
                "aria-label": props.groupsLabel,
                "value": searching ? "" : active.value,
                "class": s.Tabs,
                "onUpdate:value": (id: string) => void jumpTo(id),
              },
              { default: () => tabs.value.map((section) => h(TabsTab as never, {
                    "key": section.id,
                    "value": section.id,
                    "icon": tabIcon(section.icon),
                    "aria-label": section.label ?? undefined,
                    // The chosen group's tab pressed again (Tabs keeps its value, telling no change): back to the group's top
                    "onClick": () => {
                      if (!searching && section.id === active.value) void jumpTo(section.id)
                    },
                  })) },
            )
          : null,
        h("div", { class: s.Search }, [
          hand && tonesOpen.value
            ? h(
                "div",
                { "ref": tonesRef, "role": "radiogroup", "aria-label": props.skinToneLabel, "class": s.Tones },
                EMOJI_SKIN_TONE_HANDS.map((hand, index) =>
                  h(
                    "button",
                    {
                      "key": hand,
                      "type": "button",
                      "role": "radio",
                      "aria-checked": index === tone.value ? "true" : "false",
                      "aria-label": props.skinToneNames[index],
                      "tabindex": index === tone.value ? 0 : -1,
                      "class": s.Cell,
                      "onKeydown": (event: KeyboardEvent) => toneKeys(event, index),
                      "onClick": () => {
                        chooseTone(index as EmojiSkinTone)
                        requestAnimationFrame(() => searchRef.value?.focus())
                      },
                    },
                    hand,
                  ),
                ),
              )
            : h(
                Input as never,
                {
                  "ref": searchRef,
                  "variant": "soft",
                  "size": props.size,
                  "class": s.Field,
                  "placeholder": props.searchPlaceholder,
                  "aria-label": props.searchPlaceholder,
                  "value": query.value,
                  "onUpdate:value": (value: string) => (query.value = value),
                  "onKeydown": (event: KeyboardEvent) => {
                    // An input method's keys compose the search's text, not move or pick
                    if (event.isComposing || event.keyCode === 229) return
                    if (event.key === "ArrowDown" && total.value > 0) {
                      event.preventDefault()
                      focusAt(0)
                    } else if (event.key === "Enter" && query.value.trim() && total.value > 0) {
                      event.preventDefault()
                      pick(list[0].emojis[0])
                    }
                  },
                },
                { startAdornment: () => h(Search) },
              ),
          hand
            ? h(
                "button",
                {
                  "type": "button",
                  "class": s.Cell,
                  "aria-label": props.skinToneLabel,
                  "aria-expanded": tonesOpen.value ? "true" : "false",
                  "onClick": openTones,
                },
                EMOJI_SKIN_TONE_HANDS[tone.value],
              )
            : null,
        ]),
        h("div", { ref: scrollRef, class: s.List, onScroll: follow }, [
          ...list.map((section, sectionIndex) =>
            h(
              "div",
              {
                "key": section.id,
                "data-section": section.id,
                "class": s.Section,
                "style": toCssVariables({ "emoji-picker-rows": `${Math.ceil(section.emojis.length / props.columns)}` }),
                "role": "group",
                "aria-label": section.label ?? props.searchPlaceholder,
              },
              [
              section.label ? h("div", { "class": s.Heading, "aria-hidden": "true" }, section.label) : null,
              h(
                "div",
                { class: s.Grid },
                section.emojis.map((emoji, index) => {
                  const flat = starts[sectionIndex] + index
                  return h(
                    "button",
                    {
                      "key": emoji.symbol,
                      "type": "button",
                      "class": s.Cell,
                      "data-index": flat,
                      "tabindex": flat === shownFocus ? 0 : -1,
                      "aria-label": emoji.name,
                      "onFocus": () => (focusIndex.value = flat),
                      "onKeydown": (event: KeyboardEvent) => move(event, flat),
                      "onClick": () => pick(emoji),
                    },
                    toned(emoji, tone.value),
                  )
                }),
              ),
            ]),
          ),
          total.value === 0 ? h("div", { class: s.Empty }, props.emptyLabel) : null,
        ]),
        // The tone's swatch at the foot's end; its menu the six tones, each a swatch and its name, the chosen one checked
        swatch
          ? h("div", { class: s.Foot }, [
              h(Menu as never, null, {
                default: () => [
                  h(MenuTrigger as never, null, {
                    default: () => [
                      h("button", { "type": "button", "class": s.ToneButton, "aria-label": `${props.skinToneLabel}: ${props.skinToneNames[tone.value]}` }, [
                        h("span", { "class": s.Swatch, "data-tone": tone.value }),
                      ]),
                    ],
                  }),
                  h(MenuContent as never, { side: "top", align: "end", minWidth: "auto" }, {
                    default: () => [
                      h(
                        MenuRadioGroup as never,
                        {
                          "value": `${tone.value}`,
                          "indicatorVariant": "check",
                          "onUpdate:value": (value: string) => chooseTone(Number(value) as EmojiSkinTone),
                        },
                        {
                          default: () =>
                            EMOJI_SKIN_TONE_HANDS.map((_, index) =>
                              h(MenuRadioItem as never, { key: index, value: `${index}` }, {
                                default: () => [
                                  h("span", { class: s.ToneOption }, [
                                    h("span", { "class": s.Swatch, "data-tone": index, "aria-hidden": "true" }),
                                    props.skinToneNames[index],
                                  ]),
                                ],
                              }),
                            ),
                        },
                      ),
                    ],
                  }),
                ],
              }),
            ])
          : null,
      ])
    }
  },
})

export type EmojiPickerProps = InstanceType<typeof EmojiPicker>["$props"]
