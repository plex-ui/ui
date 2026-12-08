import { memo, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement, type ReactNode } from "react"
import { Platform, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from "react-native"
import Apple from "../../icons/plex/Apple"
import ConfettiParty from "../../icons/plex/ConfettiParty"
import Flag from "../../icons/plex/Flag"
import Heart from "../../icons/plex/Heart"
import Lightbulb from "../../icons/plex/Lightbulb"
import Paw from "../../icons/plex/Paw"
import Plane from "../../icons/plex/Plane"
import SimpleSmile from "../../icons/plex/SimpleSmile"
import User from "../../icons/plex/User"
import X from "../../icons/plex/X"
import { isRTL, previousKey } from "../../internal/direction"
import { FocusRing, useFocusRing } from "../../internal/focusRing"
import { Pressable } from "../../internal/Pressable"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import { SheetViewportContext, type SheetViewport } from "../BottomSheet/context"
import { Text, textColor } from "../Text/Text"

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
export type EmojiPickerGroup = {
  id: string
  label: string
  /**
   * The group's icon in a strip (EmojiKeyboard, ContextMenu.AccessoryEmojiPanel). Unset, the kit's icon for each of
   * Unicode's groups (by its id or its label: Smileys & Emotion, People & Body…), another group's first emoji.
   */
  icon?: ReactNode
}

/** The kit's icon for each of Unicode's emoji groups, by its name in lower case with "and" for "&". */
const UNICODE_GROUP_ICONS: Record<string, () => ReactElement> = {
  "smileys and emotion": () => <SimpleSmile />,
  "people and body": () => <User />,
  "animals and nature": () => <Paw />,
  "food and drink": () => <Apple />,
  "travel and places": () => <Plane />,
  activities: () => <ConfettiParty />,
  objects: () => <Lightbulb />,
  symbols: () => <Heart />,
  flags: () => <Flag />,
}

/** The kit's icon for a group of Unicode's, by the group's id or its heading; none for another group. */
export function unicodeGroupIcon(section: { id: string; label: string }): ReactElement | undefined {
  const key = (name: string) => name.replace(/^group:/, "").replace(/&/g, "and").replace(/\s+/g, " ").trim().toLowerCase()
  return (UNICODE_GROUP_ICONS[key(section.id)] ?? UNICODE_GROUP_ICONS[key(section.label)])?.()
}

/**
 * The sheet's grid. iOS: items at least 40pt across, as many a row as the width holds and never under 8, each in the
 * middle of a row 49 tall, the emoji 32, each group under an uppercase heading centered in its 26, the text 7 in (13/18
 * semibold, secondary), as a messenger's emoji grid measures. Android: 8 columns over the width, square, the emoji 32
 * at most, each group under a 14/20 medium heading in onSurfaceVariant.
 */
export const EMOJI_PICKER = {
  ios: { item: 40, minColumns: 8, rowGap: 9, emoji: 32, heading: { height: 26, top: 7 } },
  android: { columns: 8, emoji: 32, heading: { height: 36, top: 8 } },
} as const

/**
 * The keyboard panel's grid on iOS, as a messenger's emoji panel measures on a 430pt phone: columns of 42 (10 there,
 * never under 8) 5 in from the panel's sides, rows 49 apart, the emoji 32, each group under an uppercase heading
 * centered in its 26 (13/18 semibold, secondary, its text's middle 16 under the row over it). Android keeps the sheet's
 * grid.
 */
export const EMOJI_KEYBOARD_GRID = {
  ios: { column: 42, minColumns: 8, inset: 5, cellHeight: 42, rowHeight: 49, emoji: 32, heading: { height: 26, top: 7 } },
} as const

/**
 * A context menu's emoji sheet (ContextMenu.AccessoryEmojiPanel) on iOS, as WhatsApp's reactions sheet measures on a
 * 430pt phone: 7 columns (more where the width holds 59.33 each) 7.33 in from the sheet's sides, rows 50 apart, the
 * emoji 30, a pressed one on a square of 48 with corners of 10; every group, the recent ones too, under its heading at
 * the start: 15/20 uppercase, secondary, 20 in, in a row of 32 with its text's caps 17 down to their middle. Android
 * keeps the sheet's grid.
 */
export const EMOJI_ACCESSORY_GRID = {
  ios: {
    column: 59.33,
    minColumns: 7,
    inset: 7.33,
    item: 48,
    rowHeight: 50,
    emoji: 30,
    radius: 10,
    heading: { height: 32, top: 7.25 },
    headingInset: 20,
    headingType: { fontSize: 15, lineHeight: 20 },
  },
} as const

export type GridVariant = "sheet" | "panel" | "accessory"

/** A group's place in the grid, for a strip that follows the scroll and a heading that stays at the top. */
export type GridSection = { id: string; label: string; top: number }

type Row =
  | { kind: "heading"; key: string; top: number; height: number; label: string; recents: boolean }
  | { kind: "cells"; key: string; top: number; height: number; line: number; emojis: EmojiPickerEmoji[] }
  | { kind: "empty"; key: string; top: number; height: number }

type Block = { key: string; top: number; rows: Row[] }

export type GridMetrics = {
  columns: number
  cell: number
  cellHeight: number
  rowHeight: number
  emoji: number
  /** The rows' inset from the grid's sides. */
  inset: number
  heading: { height: number; top: number }
  /** Headings centered in uppercase, the cells in the middle of their rows (iOS), or at the start (Android). */
  centered: boolean
  /** A heading's inset from the grid's sides (room for its X in the panel). */
  headingInset: number
  /** A cell's own width in its column, where it is narrower (the context menu's panel: items with room between). */
  item?: number
  /** A pressed cell's corners on iOS. */
  radius?: number
  /** The headings' weight on iOS. */
  headingWeight?: "regular" | "medium" | "semibold"
  /** iOS's headings at the start of their row, not in its middle. */
  headingStart?: boolean
  /** The headings' size and line on iOS, where not 13/18. */
  headingType?: { fontSize: number; lineHeight: number }
}

/** Rows a block holds: the grid mounts and drops whole blocks as it scrolls. */
const BLOCK_ROWS = 6
/** The height of the row that says a search found nothing. */
const EMPTY_HEIGHT = 120
/** A heading's line height (styles.iosHeading, styles.androidHeading). */
const HEADING_LINE = { ios: 18, android: 20 }

/**
 * The grid's measures for its width. The emoji keep their size under a larger system text size, as the system's own
 * emoji grids do; a heading grows by its line's growth (`fontScale`), so the rows under it move with it.
 */
export function gridMetrics(width: number, android: boolean, fontScale: number, variant: GridVariant): GridMetrics {
  const grow = (line: number, heading: { height: number; top: number }) => ({ height: heading.height + Math.ceil(line * (Math.max(1, fontScale) - 1)), top: heading.top })
  if (android) {
    const columns = EMOJI_PICKER.android.columns
    // An accessory's panel sets its outer emoji on the line its search and its headings keep (16), as iOS sets its emoji's
    // edges on its headings' line: the room each side takes what the cells round those emoji leave of it
    const first = Math.min(EMOJI_PICKER.android.emoji, Math.floor((width / columns) * 0.7))
    const line = 16
    const inset = variant === "accessory" ? Math.max(0, ((line + first / 2 - width / (2 * columns)) * columns) / (columns - 1)) : 0
    const cell = (width - inset * 2) / columns
    return { columns, cell, cellHeight: cell, rowHeight: cell, emoji: Math.min(EMOJI_PICKER.android.emoji, Math.floor(cell * 0.7)), inset, heading: grow(HEADING_LINE.android, EMOJI_PICKER.android.heading), centered: false, headingInset: variant === "sheet" ? 0 : 16 }
  }
  if (variant === "accessory") {
    const { column, minColumns, inset, item, rowHeight, emoji, radius, heading, headingInset, headingType } = EMOJI_ACCESSORY_GRID.ios
    const room = Math.max(0, width - inset * 2)
    const columns = Math.max(minColumns, Math.floor(room / column))
    const cell = room / columns
    const drawn = Math.min(item, cell)
    return { columns, cell, cellHeight: drawn, rowHeight, emoji: Math.min(emoji, Math.floor(drawn * 0.8)), inset, heading: grow(headingType.lineHeight, heading), centered: true, headingInset, item: drawn, radius, headingWeight: "regular", headingStart: true, headingType }
  }
  if (variant === "panel") {
    const { column, minColumns, inset, cellHeight, rowHeight, emoji, heading } = EMOJI_KEYBOARD_GRID.ios
    const room = Math.max(0, width - inset * 2)
    const columns = Math.max(minColumns, Math.floor(room / column))
    const cell = room / columns
    return { columns, cell, cellHeight, rowHeight, emoji: Math.min(emoji, Math.floor(cell * 0.8)), inset, heading: grow(HEADING_LINE.ios, heading), centered: true, headingInset: 40 }
  }
  const { item, minColumns, rowGap, emoji, heading } = EMOJI_PICKER.ios
  const columns = Math.max(minColumns, Math.floor(width / item))
  return { columns, cell: width / columns, cellHeight: item, rowHeight: item + rowGap, emoji: Math.min(emoji, Math.floor((width / columns) * 0.8)), inset: 0, heading: grow(HEADING_LINE.ios, heading), centered: true, headingInset: 40 }
}

/** The group at the top of the view: the last whose heading the scroll has reached. */
export function sectionAt(offset: number, places: { sections: GridSection[]; top: number }) {
  let index = 0
  for (let i = 0; i < places.sections.length; i++) if (places.top + places.sections[i].top <= offset + 1) index = i
  return index
}

/** The group at the top of a viewport's view, as it scrolls (a strip's current item). */
export function useCurrentSection(viewport: SheetViewport, places: { sections: GridSection[]; top: number }) {
  return useSyncExternalStore(
    viewport.listen,
    () => sectionAt(viewport.offset, places),
    () => 0,
  )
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

/**
 * The groups, each under its heading, the recent ones first, each once (unknown symbols stand as themselves); a
 * search's finds in one group with no heading, as are the emoji of a feeling chosen (`only`) while nothing is typed,
 * those of them `emojis` holds (a feeling offers no emoji the app left out, as its search finds none).
 */
export function emojiSections(
  emojis: readonly EmojiPickerEmoji[],
  groups: readonly EmojiPickerGroup[] | undefined,
  recents: readonly string[] | undefined,
  recentsLabel: string,
  query: string,
  only?: readonly string[] | null,
) {
  const raw = query.trim()
  if (raw) {
    const words = wordsOf(raw)
    return [{ id: "results", label: null as string | null, emojis: emojis.filter((emoji) => matches(emoji, words, raw)) }]
  }
  const bySymbol = new Map(emojis.map((emoji) => [emoji.symbol, emoji]))
  const known = (list: readonly string[], group: string) => [...new Set(list)].map((symbol) => bySymbol.get(symbol) ?? { symbol, name: symbol, group })
  if (only) return [{ id: "results", label: null as string | null, emojis: [...new Set(only)].flatMap((symbol) => bySymbol.get(symbol) ?? []) }]
  const out: { id: string; label: string | null; emojis: EmojiPickerEmoji[] }[] = []
  const recent = known(recents ?? [], "recents")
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
}

/**
 * The emoji in rows under their groups' headings, drawn only near the screen: it reads the scroll of the view it stands
 * in from a SheetViewportContext (a BottomSheet's, or an EmojiKeyboard's own) and draws blocks of rows from a screen
 * over the view to two under it. Each emoji is a button named by its name; on the web the grid is one Tab stop.
 */
export function EmojiGrid({
  variant,
  emojis,
  groups,
  recents,
  recentsLabel,
  query,
  only,
  emptyLabel,
  emptyHeight = EMPTY_HEIGHT,
  onPick,
  onClearRecents,
  clearRecentsLabel = "Clear",
  onSections,
  testID,
}: {
  variant: GridVariant
  emojis: readonly EmojiPickerEmoji[]
  groups?: readonly EmojiPickerGroup[]
  recents?: readonly string[]
  recentsLabel: string
  query: string
  /** A feeling's emoji, alone in the grid while nothing is typed (a context menu's panel's search categories). */
  only?: readonly string[] | null
  emptyLabel: string
  /** The height the empty message is centered in: the view's, where it shows less than the default 120. */
  emptyHeight?: number
  onPick: (emoji: EmojiPickerEmoji) => void
  /** An X at the recent ones' heading's end clears them. */
  onClearRecents?: () => void
  clearRecentsLabel?: string
  /** The groups' places in the grid as they change, with the grid's height. */
  onSections?: (sections: GridSection[], top: number) => void
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const window = useWindowDimensions()
  const viewport = useContext(SheetViewportContext)
  // The grid's width and where it stands in its scroll's content
  const [box, setBox] = useState({ width: 0, top: 0 })
  // A browser's text does not grow with the system's: its scale counts on iOS and Android only
  const fontScale = Platform.OS === "web" ? 1 : window.fontScale
  const metrics = useMemo(() => gridMetrics(box.width, android, fontScale, variant), [box.width, android, fontScale, variant])
  const sections = useMemo(() => emojiSections(emojis, groups, recents, recentsLabel, query, only), [emojis, groups, recents, recentsLabel, query, only])
  // Every row with its place, in blocks
  const { blocks, height, tops } = useMemo(() => {
    const rows: Row[] = []
    const places: GridSection[] = []
    let top = 0
    let line = 0
    for (const section of sections) {
      if (section.label != null) {
        places.push({ id: section.id, label: section.label, top })
        rows.push({ kind: "heading", key: `${section.id}:heading`, top, height: metrics.heading.height, label: section.label, recents: section.id === "recents" })
        top += metrics.heading.height
      }
      for (let start = 0; start < section.emojis.length; start += metrics.columns) {
        rows.push({ kind: "cells", key: `${section.id}:${start}`, top, height: metrics.rowHeight, line: line++, emojis: section.emojis.slice(start, start + metrics.columns) })
        top += metrics.rowHeight
      }
    }
    if (rows.length === 0) {
      rows.push({ kind: "empty", key: "empty", top, height: emptyHeight })
      top += emptyHeight
    }
    const out: Block[] = []
    for (let start = 0; start < rows.length; start += BLOCK_ROWS) {
      const slice = rows.slice(start, start + BLOCK_ROWS)
      out.push({ key: slice[0].key, top: slice[0].top, rows: slice })
    }
    return { blocks: out, height: top, tops: places }
  }, [sections, metrics, emptyHeight])
  // The groups' places for the one who scrolls (an EmojiKeyboard's strip and its heading at the top)
  const report = useRef(onSections)
  useEffect(() => {
    report.current = onSections
  })
  useEffect(() => {
    if (box.width > 0) report.current?.(tops, box.top)
  }, [tops, box.width, box.top])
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
  // A new search, or a feeling chosen or let go, starts at the top of its finds: the scroll goes back to the grid's top
  const searched = `${query.trim()}\n${only?.join("") ?? ""}`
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
            <EmojiBlock
              key={block.key}
              block={block}
              metrics={metrics}
              emptyLabel={emptyLabel}
              tabStop={tabStop}
              onFocusCell={setCurrent}
              onPick={onPick}
              onClearRecents={onClearRecents}
              clearRecentsLabel={clearRecentsLabel}
              testID={testID}
            />
          ))
        : null}
    </View>
  )
}

const blockBottom = (blocks: Block[], index: number, height: number) => (index + 1 < blocks.length ? blocks[index + 1].top : height)

/** A group's heading: in uppercase on iOS, in its row's middle or at its start (Android's always), with an X to clear. */
export function EmojiHeading({
  label,
  metrics,
  onClear,
  clearLabel,
  testID,
}: {
  label: string
  metrics: Pick<GridMetrics, "heading" | "centered" | "headingInset" | "headingWeight" | "headingStart" | "headingType">
  onClear?: () => void
  clearLabel?: string
  testID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const color = android ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  return (
    <View style={{ height: metrics.heading.height, paddingTop: metrics.heading.top, paddingHorizontal: metrics.headingInset }}>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        weight={android ? "medium" : (metrics.headingWeight ?? "semibold")}
        color={android ? theme.material.onSurfaceVariant : "secondary"}
        align={metrics.centered && !metrics.headingStart ? "center" : undefined}
        style={[android ? styles.androidHeading : (metrics.headingType ?? styles.iosHeading), metrics.centered ? styles.upper : null]}
      >
        {label}
      </Text>
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={10}
          onPress={onClear}
          style={[styles.clear, { top: metrics.heading.top - 3 }]}
          testID={testID}
        >
          <X size={18} color={color} />
        </Pressable>
      ) : null}
    </View>
  )
}

const EmojiBlock = memo(function EmojiBlock({
  block,
  metrics,
  emptyLabel,
  tabStop,
  onFocusCell,
  onPick,
  onClearRecents,
  clearRecentsLabel,
  testID,
}: {
  block: Block
  metrics: GridMetrics
  emptyLabel: string
  tabStop: string | null
  onFocusCell: (key: string) => void
  onPick: (emoji: EmojiPickerEmoji) => void
  onClearRecents?: () => void
  clearRecentsLabel: string
  testID?: string
}) {
  return (
    <View style={[styles.block, { top: block.top }]}>
      {block.rows.map((row) =>
        row.kind === "heading" ? (
          <EmojiHeading
            key={row.key}
            label={row.label}
            metrics={metrics}
            onClear={row.recents ? onClearRecents : undefined}
            clearLabel={clearRecentsLabel}
            testID={testID ? `${testID}-clear-recents` : undefined}
          />
        ) : row.kind === "empty" ? (
          <View key={row.key} style={[styles.empty, { height: row.height }]}>
            <Text color="secondary" align="center">
              {emptyLabel}
            </Text>
          </View>
        ) : (
          <View key={row.key} style={[styles.cells, { height: row.height, paddingHorizontal: metrics.inset }, metrics.centered ? styles.cellsCentered : null]}>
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
  metrics: GridMetrics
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
  const radius = android ? Math.min(metrics.cell, metrics.cellHeight) / 2 : (metrics.radius ?? 10)
  const width = metrics.item ?? metrics.cell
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
      style={({ pressed }: { pressed: boolean }) => [styles.cell, { width, marginHorizontal: (metrics.cell - width) / 2, height: metrics.cellHeight, borderRadius: radius, backgroundColor: pressed ? gray : "transparent" }]}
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
 * focus scrolls the view, which draws the rows coming into view.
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
  cellsCentered: { alignItems: "center" },
  cell: { alignItems: "center", justifyContent: "center" },
  iosHeading: { fontSize: 13, lineHeight: HEADING_LINE.ios },
  androidHeading: { fontSize: 14, lineHeight: HEADING_LINE.android, letterSpacing: 0.1 },
  upper: { textTransform: "uppercase" },
  // Its X 16 from the side, its middle on the heading's
  clear: { position: "absolute", end: 9, width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
})
