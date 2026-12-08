import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react"
import { TextInput } from "react-native"
import SearchSm from "../../icons/plex/SearchSm"
import { BottomSheet } from "../BottomSheet/BottomSheet"
import { Input } from "../Input/Input"
import { NavigationButton } from "../NavigationButton/NavigationButton"
import { Toolbar } from "../Toolbar/Toolbar"
import { EmojiGrid, type EmojiPickerEmoji, type EmojiPickerGroup } from "./grid"

export { EMOJI_PICKER, type EmojiPickerEmoji, type EmojiPickerGroup } from "./grid"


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
 * and an X ends the search. On Android the search opens from a magnifier at the bar's end, the bar's row turning into
 * the field after the X. The grid draws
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
      <EmojiGrid variant="sheet" emojis={emojis} groups={groups} recents={recents} recentsLabel={recentsLabel} query={query} emptyLabel={emptyLabel} onPick={pick} testID={testID} />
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
