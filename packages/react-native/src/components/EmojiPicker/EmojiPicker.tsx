import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react"
import { Platform, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from "react-native"
import SearchSm from "../../icons/plex/SearchSm"
import { isRTL, previousKey } from "../../internal/direction"
import { FocusRing, useFocusRing } from "../../internal/focusRing"
import { Pressable } from "../../internal/Pressable"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import { BottomSheet } from "../BottomSheet/BottomSheet"
import { SheetViewportContext } from "../BottomSheet/context"
import { Input } from "../Input/Input"
import { NavigationButton } from "../NavigationButton/NavigationButton"
import { Text } from "../Text/Text"
import { Toolbar } from "../Toolbar/Toolbar"

/** An emoji the app gives the picker: its symbol, its name (what a screen reader says and a search finds) and its group. */
export type EmojiPickerEmoji = {
  symbol: string
  name: string
  /** The group it stands in: a `groups` entry's `id`. */
  group: string
  /** More words a search finds it by. */
  keywords?: readonly string[]
}

/** A group's place and heading: the groups stand in the order given, each under its `label`. */
export type EmojiPickerGroup = { id: string; label: string }

/**
 * The grid's measures. iOS: items at least 40pt across, as many a row as the width holds and never under 8, 9 between
 * rows, the emoji 32, each group under a footnote heading (13/18 semibold, secondary). Android: 8 columns over the
 * width, square, the emoji 32 at most, each group under a 14/20 medium heading in onSurfaceVariant.
 */
export const EMOJI_PICKER = {
  ios: { item: 40, minColumns: 8, rowGap: 9, emoji: 32, heading: { height: 27, top: 0 } },
  android: { columns: 8, emoji: 32, heading: { height: 36, top: 8 } },
} as const

export type EmojiPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Every emoji the picker offers, in order: the app's data, each with its symbol, name and group. */
  emojis: readonly EmojiPickerEmoji[]
  /** The groups' order and headings. Unset, the groups stand in the order their first emoji comes, headed by their ids. */
  groups?: readonly EmojiPickerGroup[]
  /** The symbols of emoji used lately, shown first under `recentsLabel`; none, no such group. */
  recents?: readonly string[]
  /** @default "Frequently Used" */
  recentsLabel?: string
  /** An emoji picked. */
  onSelect: (emoji: EmojiPickerEmoji) => void
  /** A pick closes the sheet. @default true */
  closes?: boolean
  /** The sheet's title. @default "Emoji" */
  title?: ReactNode
  /** The search field's hint and name. @default "Search Emoji" */
  searchPlaceholder?: string
  /** Shown when a search finds nothing. @default "No Emoji Found" */
  emptyLabel?: string
  /** The name of the X that ends a search. @default "Cancel" */
  cancelLabel?: string
  testID?: string
}

/**
 * A sheet to pick an emoji from: a search field under the sheet's bar over a grid of the app's emoji in groups, each
 * under its heading, the ones used lately first. On iOS the field stands in the bar's drawer, as iOS 27.2's searchable
 * sheet sets it, the grid scrolling under both; while the search is active the bar goes, the field rises into its row
 * and an X ends the search. On Android the field stands at the top of the content, under the title. The grid draws
 * only the rows near the screen, so thousands of emoji scroll as a short list does. A search finds the emoji every
 * word typed begins a word of (in its name or keywords), in one grid without headings.
 */
export function EmojiPicker({
  open,
  onOpenChange,
  emojis,
  groups,
  recents,
  recentsLabel = "Frequently Used",
  onSelect,
  closes = true,
  title = "Emoji",
  searchPlaceholder = "Search Emoji",
  emptyLabel = "No Emoji Found",
  cancelLabel = "Cancel",
  testID,
}: EmojiPickerProps) {
  const [query, setQuery] = useState("")
  const [focused, setFocused] = useState(false)
  // The X that ends the search keeps it while it holds the focus: Tab from the field reaches it
  const [cancelFocused, setCancelFocused] = useState(false)
  const field = useRef<ComponentRef<typeof TextInput>>(null)
  const active = focused || cancelFocused || query.length > 0
  // The X ends the search: the query goes and the field lets the keyboard go
  const end = () => {
    setQuery("")
    setFocused(false)
    setCancelFocused(false)
    field.current?.blur()
  }
  // A sheet opened again starts with no search
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) {
      setQuery("")
      setFocused(false)
      setCancelFocused(false)
    }
  }
  // The app's latest handlers, for a pick handler that stays the same, so the drawn cells need not draw again
  const latest = useRef({ onSelect, onOpenChange, closes })
  useEffect(() => {
    latest.current = { onSelect, onOpenChange, closes }
  })
  const pick = useCallback((emoji: EmojiPickerEmoji) => {
    latest.current.onSelect(emoji)
    if (latest.current.closes) latest.current.onOpenChange(false)
  }, [])
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} detent="large" title={title} testID={testID}>
      <EmojiGrid emojis={emojis} groups={groups} recents={recents} recentsLabel={recentsLabel} query={query} emptyLabel={emptyLabel} onPick={pick} testID={testID} />
      <BottomSheet.Toolbar placement="top" active={active} testID={testID ? `${testID}-search` : undefined}>
        <Toolbar.Content fill>
          <Input
            ref={field}
            variant="soft"
            pill
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={(event) => {
              // The focus moving on to the X (Tab, or a click on it in a browser) keeps the search, the X holding it
              // from now: in the same update, so the X stays for the focus to reach it
              if (movesToX(field.current, event)) setCancelFocused(true)
              setFocused(false)
            }}
            placeholder={searchPlaceholder}
            accessibilityLabel={searchPlaceholder}
            startAdornment={<SearchSm />}
            returnKeyType="search"
            autoCorrect={false}
            testID={testID ? `${testID}-field` : undefined}
          />
        </Toolbar.Content>
        {active ? (
          <Toolbar.Trailing>
            <NavigationButton
              action="close"
              accessibilityLabel={cancelLabel}
              onPress={end}
              onFocus={() => setCancelFocused(true)}
              onBlur={() => setCancelFocused(false)}
              testID={testID ? `${testID}-end-search` : undefined} />
          </Toolbar.Trailing>
        ) : null}
      </BottomSheet.Toolbar>
    </BottomSheet>
  )
}

/** Whether a field's blur hands the focus to another part of its search bar (the web; the X, the one other part). */
function movesToX(field: unknown, event: unknown) {
  const next = (event as { nativeEvent?: { relatedTarget?: unknown } } | null)?.nativeEvent?.relatedTarget
  const bar = (field as { closest?: (selector: string) => { contains: (node: unknown) => boolean } | null } | null)?.closest?.('[role="toolbar"]')
  return next != null && next !== field && bar?.contains(next) === true
}

type Row =
  | { kind: "heading"; key: string; top: number; height: number; label: string }
  | { kind: "cells"; key: string; top: number; height: number; line: number; emojis: EmojiPickerEmoji[] }
  | { kind: "empty"; key: string; top: number; height: number }

type Block = { key: string; top: number; rows: Row[] }

type Metrics = { columns: number; cell: number; cellHeight: number; rowHeight: number; emoji: number; heading: { height: number; top: number } }

/** Rows a block holds: the grid mounts and drops whole blocks as the sheet scrolls. */
const BLOCK_ROWS = 6
/** The height of the row that says a search found nothing. */
const EMPTY_HEIGHT = 120
/** A heading's line height (styles.iosHeading, styles.androidHeading). */
const HEADING_LINE = { ios: 18, android: 20 }

/**
 * The grid's measures for its width. The emoji keep their size under a larger system text size, as the system's own
 * emoji grids do; a heading grows by its line's growth (`fontScale`), so the rows under it move with it.
 */
function metricsFor(width: number, android: boolean, fontScale: number): Metrics {
  const grow = (line: number, heading: { height: number; top: number }) => ({ height: heading.height + Math.ceil(line * (Math.max(1, fontScale) - 1)), top: heading.top })
  if (android) {
    const cell = width / EMOJI_PICKER.android.columns
    return { columns: EMOJI_PICKER.android.columns, cell, cellHeight: cell, rowHeight: cell, emoji: Math.min(EMOJI_PICKER.android.emoji, Math.floor(cell * 0.7)), heading: grow(HEADING_LINE.android, EMOJI_PICKER.android.heading) }
  }
  const { item, minColumns, rowGap, emoji, heading } = EMOJI_PICKER.ios
  const columns = Math.max(minColumns, Math.floor(width / item))
  return { columns, cell: width / columns, cellHeight: item, rowHeight: item + rowGap, emoji: Math.min(emoji, Math.floor((width / columns) * 0.8)), heading: grow(HEADING_LINE.ios, heading) }
}

/** What splits a name, its keywords and a search into words: spaces, hyphens and punctuation ("T-rex": "t", "rex"). */
const WORD_BREAK = /[\s\-_,.:;()&]+/

/** The words of a name or a search, in lower case. */
const wordsOf = (text: string) => text.toLowerCase().split(WORD_BREAK).filter(Boolean)

/** Whether every word typed begins a word of the emoji's name or keywords (or the search is the emoji itself). */
function matches(emoji: EmojiPickerEmoji, words: string[], raw: string) {
  if (emoji.symbol === raw) return true
  if (words.length === 0) return false
  const own = wordsOf(`${emoji.name} ${(emoji.keywords ?? []).join(" ")}`)
  return words.every((word) => own.some((part) => part.startsWith(word)))
}

function EmojiGrid({
  emojis,
  groups,
  recents,
  recentsLabel,
  query,
  emptyLabel,
  onPick,
  testID,
}: {
  emojis: readonly EmojiPickerEmoji[]
  groups?: readonly EmojiPickerGroup[]
  recents?: readonly string[]
  recentsLabel: string
  query: string
  emptyLabel: string
  onPick: (emoji: EmojiPickerEmoji) => void
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const window = useWindowDimensions()
  const viewport = useContext(SheetViewportContext)
  // The grid's width and where it stands in the sheet's content
  const [box, setBox] = useState({ width: 0, top: 0 })
  // A browser's text does not grow with the system's: its scale counts on iOS and Android only
  const fontScale = Platform.OS === "web" ? 1 : window.fontScale
  const metrics = useMemo(() => metricsFor(box.width, android, fontScale), [box.width, android, fontScale])
  // The groups, each under its heading, the recent ones first; a search's finds in one group with no heading
  const sections = useMemo(() => {
    const raw = query.trim()
    if (raw) {
      const words = wordsOf(raw)
      return [{ id: "results", label: null as string | null, emojis: emojis.filter((emoji) => matches(emoji, words, raw)) }]
    }
    const bySymbol = new Map(emojis.map((emoji) => [emoji.symbol, emoji]))
    const out: { id: string; label: string | null; emojis: EmojiPickerEmoji[] }[] = []
    const recent = (recents ?? []).map((symbol) => bySymbol.get(symbol) ?? { symbol, name: symbol, group: "recents" })
    if (recent.length) out.push({ id: "recents", label: recentsLabel, emojis: recent })
    const grouped = new Map<string, EmojiPickerEmoji[]>()
    for (const emoji of emojis) {
      const list = grouped.get(emoji.group)
      if (list) list.push(emoji)
      else grouped.set(emoji.group, [emoji])
    }
    for (const group of groups ?? [...grouped.keys()].map((id) => ({ id, label: id }))) {
      const list = grouped.get(group.id)
      if (list?.length) out.push({ id: `group:${group.id}`, label: group.label, emojis: list })
    }
    return out
  }, [emojis, groups, recents, recentsLabel, query])
  // Every row with its place, in blocks
  const { blocks, height } = useMemo(() => {
    const rows: Row[] = []
    let top = 0
    let line = 0
    for (const section of sections) {
      if (section.label != null) {
        rows.push({ kind: "heading", key: `${section.id}:heading`, top, height: metrics.heading.height, label: section.label })
        top += metrics.heading.height
      }
      for (let start = 0; start < section.emojis.length; start += metrics.columns) {
        rows.push({ kind: "cells", key: `${section.id}:${start}`, top, height: metrics.rowHeight, line: line++, emojis: section.emojis.slice(start, start + metrics.columns) })
        top += metrics.rowHeight
      }
    }
    if (rows.length === 0) {
      rows.push({ kind: "empty", key: "empty", top, height: EMPTY_HEIGHT })
      top += EMPTY_HEIGHT
    }
    const out: Block[] = []
    for (let start = 0; start < rows.length; start += BLOCK_ROWS) {
      const slice = rows.slice(start, start + BLOCK_ROWS)
      out.push({ key: slice[0].key, top: slice[0].top, rows: slice })
    }
    return { blocks: out, height: top }
  }, [sections, metrics])
  // The blocks drawn: from a screen over the one in view to two under it
  const [range, setRange] = useState<[number, number]>([0, 2])
  useEffect(() => {
    const update = () => {
      if (!viewport) return setRange([0, blocks.length - 1])
      const view = viewport.height || window.height
      const from = viewport.offset - box.top - view
      const to = viewport.offset - box.top + view * 2
      let first = 0
      while (first < blocks.length - 1 && blockBottom(blocks, first, height) <= from) first++
      let last = first
      while (last < blocks.length - 1 && blocks[last + 1].top < to) last++
      setRange((was) => (was[0] === first && was[1] === last ? was : [first, last]))
    }
    update()
    return viewport?.listen(update)
  }, [viewport, blocks, height, box.top, window.height])
  // A new search starts at the top of its finds: the sheet's scroll goes back to the grid's top
  const searched = query.trim()
  const lastSearch = useRef(searched)
  useEffect(() => {
    if (lastSearch.current === searched) return
    lastSearch.current = searched
    viewport?.scrollTo(0)
  }, [searched, viewport])
  // The one cell the Tab key reaches (the web): the last one focused while it is drawn, else the first drawn (a
  // search or a scroll may have taken the last one away)
  const [current, setCurrent] = useState<string | null>(null)
  const tabStop = useMemo(() => {
    let first: string | null = null
    for (const block of blocks.slice(range[0], range[1] + 1)) {
      for (const row of block.rows) {
        if (row.kind !== "cells") continue
        first ??= `${row.line}:0`
        const [line, column] = current?.split(":").map(Number) ?? [-1, -1]
        if (line === row.line && column < row.emojis.length) return current
      }
    }
    return first
  }, [blocks, range, current])
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, y } = event.nativeEvent.layout
    setBox((was) => (was.width === width && was.top === y ? was : { width, top: y }))
  }
  return (
    <View
      onLayout={onLayout}
      style={{ height }}
      testID={testID ? `${testID}-grid` : undefined}
      {...(Platform.OS === "web" ? ({ onKeyDown: gridKeyDown } as object) : null)}
    >
      {box.width > 0
        ? blocks.slice(range[0], range[1] + 1).map((block) => (
            <EmojiBlock key={block.key} block={block} metrics={metrics} emptyLabel={emptyLabel} tabStop={tabStop} onFocusCell={setCurrent} onPick={onPick} testID={testID} />
          ))
        : null}
    </View>
  )
}

const blockBottom = (blocks: Block[], index: number, height: number) => (index + 1 < blocks.length ? blocks[index + 1].top : height)

const EmojiBlock = memo(function EmojiBlock({
  block,
  metrics,
  emptyLabel,
  tabStop,
  onFocusCell,
  onPick,
  testID,
}: {
  block: Block
  metrics: Metrics
  emptyLabel: string
  tabStop: string | null
  onFocusCell: (key: string) => void
  onPick: (emoji: EmojiPickerEmoji) => void
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  return (
    <View style={[styles.block, { top: block.top }]}>
      {block.rows.map((row) =>
        row.kind === "heading" ? (
          <View key={row.key} style={{ height: row.height, paddingTop: metrics.heading.top }}>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              weight={android ? "medium" : "semibold"}
              color={android ? theme.material.onSurfaceVariant : "secondary"}
              style={android ? styles.androidHeading : styles.iosHeading}
            >
              {row.label}
            </Text>
          </View>
        ) : row.kind === "empty" ? (
          <View key={row.key} style={[styles.empty, { height: row.height }]}>
            <Text color="secondary" align="center">
              {emptyLabel}
            </Text>
          </View>
        ) : (
          <View key={row.key} style={[styles.cells, { height: row.height }]}>
            {row.emojis.map((emoji, column) => {
              const key = `${row.line}:${column}`
              return (
                <EmojiCell
                  key={key}
                  emoji={emoji}
                  at={key}
                  metrics={metrics}
                  tabbable={tabStop === key}
                  onFocusCell={onFocusCell}
                  onPick={onPick}
                  testID={testID ? `${testID}-emoji-${emoji.name}` : undefined}
                />
              )
            })}
          </View>
        ),
      )}
    </View>
  )
})

const EmojiCell = memo(function EmojiCell({
  emoji,
  at,
  metrics,
  tabbable,
  onFocusCell,
  onPick,
  testID,
}: {
  emoji: EmojiPickerEmoji
  at: string
  metrics: Metrics
  tabbable: boolean
  onFocusCell: (key: string) => void
  onPick: (emoji: EmojiPickerEmoji) => void
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const focus = useFocusRing()
  const gray = android ? withAlpha(theme.material.onSurface, 0.1) : theme.color("--color-background-secondary-soft-alpha")
  // iOS highlights a rounded square, Android a circle
  const radius = android ? Math.min(metrics.cell, metrics.cellHeight) / 2 : 10
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={emoji.name}
      // One tab stop in the grid (the web): the arrows move from it
      {...(Platform.OS === "web" ? ({ dataSet: { emoji: at }, tabIndex: tabbable ? 0 : -1 } as object) : null)}
      onFocus={(event) => {
        focus.onFocus(event)
        onFocusCell(at)
      }}
      onBlur={focus.onBlur}
      onPressIn={focus.pressIn}
      onPress={() => onPick(emoji)}
      testID={testID}
      style={({ pressed }: { pressed: boolean }) => [styles.cell, { width: metrics.cell, height: metrics.cellHeight, borderRadius: radius, backgroundColor: pressed ? gray : "transparent" }]}
    >
      <Text accessible={false} allowFontScaling={false} style={{ fontSize: metrics.emoji, lineHeight: Math.round(metrics.emoji * 1.2), textAlign: "center" }}>
        {emoji.symbol}
      </Text>
      {focus.shown ? <FocusRing theme={theme} radius={radius} /> : null}
    </Pressable>
  )
})

/**
 * The web's keys in the grid: the arrows move to the next emoji (Left and Right along the reading order, mirrored
 * right to left; Up and Down to the nearest column of the row over or under), Home and End to a row's ends. Moving
 * focus scrolls the sheet, which draws the rows coming into view.
 */
function gridKeyDown(raw: unknown) {
  const event = raw as { key: string; target?: unknown; currentTarget?: unknown; preventDefault: () => void }
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return
  type Cell = { dataset: { emoji?: string }; focus: () => void; closest: (selector: string) => unknown }
  const host = event.currentTarget as { querySelectorAll: (selector: string) => ArrayLike<Cell> } | null
  const here = (event.target as Cell | null)?.closest?.("[data-emoji]") as Cell | null
  if (!host || !here?.dataset.emoji) return
  const cells = Array.from(host.querySelectorAll("[data-emoji]"))
  const at = (cell: Cell) => cell.dataset.emoji!.split(":").map(Number) as [number, number]
  const [line, column] = at(here)
  const key = previousKey(isRTL(event.currentTarget)) === event.key ? "back" : event.key === "ArrowLeft" || event.key === "ArrowRight" ? "on" : event.key
  let next: Cell | undefined
  const index = cells.indexOf(here)
  if (key === "back") next = cells[index - 1]
  else if (key === "on") next = cells[index + 1]
  else if (key === "Home" || key === "End") {
    const inLine = cells.filter((cell) => at(cell)[0] === line)
    next = key === "Home" ? inLine[0] : inLine[inLine.length - 1]
  } else {
    const lines = [...new Set(cells.map((cell) => at(cell)[0]))]
    const target = key === "ArrowDown" ? lines.find((other) => other > line) : [...lines].reverse().find((other) => other < line)
    if (target == null) return
    const inLine = cells.filter((cell) => at(cell)[0] === target)
    next = inLine[Math.min(column, inLine.length - 1)]
  }
  if (!next) return
  event.preventDefault()
  next.focus()
}

const styles = StyleSheet.create({
  block: { position: "absolute", left: 0, right: 0 },
  cells: { flexDirection: "row", alignItems: "flex-start" },
  cell: { alignItems: "center", justifyContent: "center" },
  iosHeading: { fontSize: 13, lineHeight: HEADING_LINE.ios },
  androidHeading: { fontSize: 14, lineHeight: HEADING_LINE.android, letterSpacing: 0.1 },
  empty: { alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
})
