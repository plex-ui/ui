import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react"
import { Platform, ScrollView, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native"
import { MentionFieldContext, type FieldSelection, type KeyModifiers, type MentionFieldHandle, type MentionFieldHooks } from "../../internal/mentionField"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { Avatar, type AvatarColor, type AvatarVariant } from "../Avatar/Avatar"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text } from "../Text/Text"

/** An option of the list: a person, a channel, a command, as @plexui/ui's. */
export type MentionListItem = {
  id: string
  /** Its name: shown, searched and put in the field after the trigger ("@Ada Lovelace") */
  label: string
  /** A line under the name: a handle, a role, what a command does */
  description?: string
  /** More words a search finds it by */
  keywords?: readonly string[]
  /** A person's picture: an Avatar with this name, picture, hue (`person`, `color`), fill (`variant` soft or solid, `gradient`) and letters (`initials`) */
  avatar?: { name?: string; imageUrl?: string; source?: ImageSourcePropType; person?: number | string; color?: AvatarColor; variant?: AvatarVariant; gradient?: boolean; initials?: 1 | 2 }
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
 * `maxLength`; null otherwise. The web's `mentionMatch`.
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

/** The options a query finds: those a word of whose name or keywords it begins, in the order given. The web's `mentionListFilter`. */
export function mentionListFilter(items: readonly MentionListItem[], query: string): MentionListItem[] {
  const typed = query.toLowerCase()
  if (!typed) return [...items]
  return items.filter((item) => `${item.label} ${(item.keywords ?? []).join(" ")}`.toLowerCase().split(WORD_BREAK).some((word) => word.startsWith(typed)) || item.label.toLowerCase().startsWith(typed))
}

export type MentionListProps = {
  /** The field it lists for: a Composer, a Textarea, an Input (in a Field too) */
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
  /** The list's name for assistive technologies. @default "Suggestions" */
  accessibilityLabel?: string
  /** The list's own style */
  style?: StyleProp<ViewStyle>
  /** Test id of the list; its options are testID-option-0, -1, ... */
  testID?: string
}

type Caret = { focus?: () => void; setSelection?: (start: number, end: number) => void; setSelectionRange?: (start: number, end: number) => void }

/**
 * A list over a field for what is typed after a trigger, as @plexui/ui's MentionList: @ for the people to mention, # or
 * / for the app's own. It shows as the trigger is typed at a word's start, the options its query finds; a press puts
 * the option's text in place of the trigger and query, as typed, the caret after it and the keyboard up. Over a
 * Composer it stands within the composer over what it holds (a reply), moving with it over the keyboard; over a
 * Textarea or an Input, over the field. In a browser ↑ and ↓ go through the options, ↩ or ⇥ takes one, Esc closes the
 * list and leaves the text as it is. The field keeps its own value (`value` and `onChangeText`).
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
  accessibilityLabel = "Suggestions",
  style,
  testID,
}: MentionListProps) {
  const theme = useTheme()
  // A MentionList round this one (another trigger): the field reaches both, as two nested web lists hear one field
  const outer = useContext(MentionFieldContext)
  const outerRef = useRef(outer)
  outerRef.current = outer
  const field = useRef<MentionFieldHandle | null>(null)
  const [hosted, setHosted] = useState(false)
  const [text, setText] = useState("")
  const [selection, setSelection] = useState<FieldSelection | null>(null)
  const [active, setActive] = useState(0)
  // The trigger Esc closed the list at, or one taken: it stays closed on it until another is typed
  const [dismissed, setDismissed] = useState<number | null>(null)
  // Where the caret goes once the field holds what an option put in
  const [caretTo, setCaretTo] = useState<{ at: number } | null>(null)
  // An option's height as drawn (one line or two): the list shows four and a half, the half telling it scrolls
  const [rowHeight, setRowHeight] = useState<number | null>(null)
  // The field has the focus and takes text: a list over a field one left, or a disabled one, is gone
  const [focused, setFocused] = useState(false)
  const [editable, setEditable] = useState(true)

  // While the field is left, the query is no one's: none for onQueryChange
  const match = useMemo(() => (focused && selection && selection.start === selection.end ? mentionMatch(text, selection.start, trigger) : null), [focused, text, selection, trigger])
  const shown = useMemo(() => (match ? (filter ? mentionListFilter(items, match.query) : [...items]).slice(0, limit) : []), [match, items, filter, limit])
  const open = match != null && editable && match.start !== dismissed && shown.length > 0
  const current = Math.min(active, Math.max(shown.length - 1, 0))

  const query = match?.query ?? null
  const onQuery = useRef(onQueryChange)
  useEffect(() => {
    onQuery.current = onQueryChange
  })
  useEffect(() => {
    onQuery.current?.(query)
  }, [query])
  // A new query starts at the first option; another trigger opens the list again
  const start = match?.start ?? null
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the list follows the field's text
    setActive(0)
    setDismissed((was) => (was != null && start !== was ? null : was))
  }, [start, query])

  // The caret after what went in, and the focus in the field, once it holds the new text
  useEffect(() => {
    if (!caretTo) return
    const input = field.current?.input() as Caret | null | undefined
    const at = caretTo.at
    // eslint-disable-next-line react-hooks/set-state-in-effect -- done once the field has the text
    setCaretTo(null)
    if (!input) return
    input.focus?.()
    if (typeof input.setSelection === "function") input.setSelection(at, at)
    else input.setSelectionRange?.(at, at)
  }, [caretTo])

  const take = (item: MentionListItem) => {
    const handle = field.current
    if (!handle || !match || item.disabled || !editable) return
    let put = insert(item, trigger)
    // A field with a most it takes gets what fits of the option's text, as a paste does
    const most = handle.maxLength?.()
    if (most != null) {
      const room = most - (text.length - (match.end - match.start))
      if (room < put.length) put = put.slice(0, Math.max(0, room))
    }
    const next = `${text.slice(0, match.start)}${put}${text.slice(match.end)}`
    const at = match.start + put.length
    handle.setText(next)
    setText(next)
    setSelection({ start: at, end: at })
    setDismissed(match.start)
    setCaretTo({ at })
    onSelect?.(item, match)
  }

  // The field's hooks read the list as it is now
  const latest = useRef({ open, shown, current, match, take })
  latest.current = { open, shown, current, match, take }
  const keyDown = (key: string, held: KeyModifiers = {}) => {
    const now = latest.current
    if (!now.open || !now.match) return false
    // ⇧↩ stays a new line and ⇧⇥ goes back; a held ⌥ or ⌘ arrow moves the caret
    const alone = !held.shiftKey && !held.altKey && !held.ctrlKey && !held.metaKey
    if (!alone && key !== "Escape") return false
    if (key === "ArrowDown") step((now.current + 1) % now.shown.length)
    else if (key === "ArrowUp") step((now.current - 1 + now.shown.length) % now.shown.length)
    else if (key === "Enter" || key === "Tab") now.take(now.shown[now.current])
    else if (key === "Escape") setDismissed(now.match.start)
    else return false
    return true
  }

  // The keys' option stays in the list's view: the list scrolls to it as ↑ and ↓ move it past an edge
  const scroll = useRef<ComponentRef<typeof ScrollView> | null>(null)
  const rows = useRef<{ y: number; height: number }[]>([])
  const view = useRef({ top: 0, height: 0 })
  const stepped = useRef(false)
  const step = (index: number) => {
    stepped.current = true
    setActive(index)
  }
  useEffect(() => {
    if (!stepped.current) return
    stepped.current = false
    const row = rows.current[current]
    const { top, height } = view.current
    if (!row || !height) return
    if (row.y < top) scroll.current?.scrollTo({ y: row.y, animated: false })
    else if (row.y + row.height > top + height) scroll.current?.scrollTo({ y: row.y + row.height - height, animated: false })
  }, [current])

  // In a browser the field names the list and the option the keys are on, as the web's does (aria-activedescendant)
  const id = `mention${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const optionId = (index: number) => `${id}-option-${index}`
  useLayoutEffect(() => {
    const node = field.current?.input() as { setAttribute: (name: string, value: string) => void; getAttribute: (name: string) => string | null; removeAttribute: (name: string) => void; tagName?: string } | null | undefined
    if (Platform.OS !== "web" || !open || typeof node?.setAttribute !== "function") return
    node.setAttribute("aria-autocomplete", "list")
    if (node.tagName === "INPUT") node.setAttribute("role", "combobox")
    node.setAttribute("aria-expanded", "true")
    node.setAttribute("aria-controls", `${id}-list`)
    node.setAttribute("aria-activedescendant", optionId(current))
    return () => {
      // Another list round the field may name its own by now
      if (node.getAttribute("aria-controls") !== `${id}-list`) return
      node.setAttribute("aria-expanded", "false")
      node.removeAttribute("aria-controls")
      node.removeAttribute("aria-activedescendant")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current, id])

  // The menu's surface and rows, as the web's list draws its menu
  const gutter = theme.length("--menu-gutter", 6)
  const radius = theme.length("--mention-list-radius", 20)
  const row = theme.isAndroid ? 48 : 44
  const web = Platform.OS === "web"
  const panel = open ? (
    <View
      role={web ? ("listbox" as never) : "list"}
      nativeID={`${id}-list`}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      // A browser's press on the list takes no focus from the field: it stays where the typing is, the list open
      {...((web ? { onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } : null) as object)}
      style={[{ padding: gutter, borderRadius: radius, backgroundColor: theme.colors.surfaceElevated, boxShadow: theme.token("--shadow-300") as string | undefined }, style]}
    >
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="always"
        bounces={false}
        scrollEventThrottle={16}
        onScroll={(event) => {
          view.current.top = event.nativeEvent.contentOffset.y
        }}
        onLayout={(event) => {
          view.current.height = event.nativeEvent.layout.height
        }}
        style={{ maxHeight: (rowHeight ?? row) * 4.5 }}
      >
        {shown.map((item, index) => (
          <Pressable
            key={item.id}
            role={web ? "option" : "button"}
            accessibilityLabel={item.description ? `${item.label}, ${item.description}` : item.label}
            accessibilityState={{ disabled: !!item.disabled, selected: web ? index === current : undefined }}
            aria-selected={web ? index === current : undefined}
            disabled={item.disabled}
            // The field keeps the focus: a press on an option takes none from it
            focusable={false}
            onPress={() => take(item)}
            nativeID={optionId(index)}
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout
              rows.current[index] = { y, height }
              if (index === 0) setRowHeight(height)
            }}
            // A pointer moved over an option makes it the keys' one; a list that comes in under a still pointer does not
            {...((web ? { onMouseMove: () => (index === latest.current.current ? undefined : setActive(index)) } : null) as object)}
            testID={testID ? `${testID}-option-${index}` : undefined}
            style={({ pressed }) => [
              {
                minHeight: row,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: Math.max(0, radius - gutter),
                opacity: item.disabled ? 0.4 : 1,
              },
              pressed || (web && index === current) ? { backgroundColor: theme.color("--color-background-secondary-soft-alpha") } : null,
            ]}
          >
            {item.start != null ? (
              <View aria-hidden style={styles.start}>
                <IconDefaultsProvider size={24} color={theme.colors.textSecondary}>
                  {item.start}
                </IconDefaultsProvider>
              </View>
            ) : item.avatar ? (
              <View aria-hidden style={styles.start}>
                <Avatar size={32} name={item.avatar.name ?? item.label} imageUrl={item.avatar.imageUrl} source={item.avatar.source} person={item.avatar.person} color={item.avatar.color} variant={item.avatar.variant} gradient={item.avatar.gradient} initials={item.avatar.initials} />
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1}>{item.label}</Text>
              {item.description ? (
                <Text size="sm" color="secondary" numberOfLines={1}>
                  {item.description}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  ) : null

  // The field's hooks stay the same while it lives; the list's panel goes with them, drawn anew as it changes
  const keyDownRef = useRef(keyDown)
  keyDownRef.current = keyDown
  const fns = useMemo(
    () => ({
      attach: (handle: MentionFieldHandle | null) => {
        field.current = handle
        setHosted(!!handle?.hostsPanel)
        // A field that has the focus as the list comes round it
        setFocused(!!(handle?.input() as { isFocused?: () => boolean } | null | undefined)?.isFocused?.())
        outerRef.current?.attach(handle)
      },
      state: (next: { focused?: boolean; editable?: boolean }) => {
        if (next.focused != null) setFocused(next.focused)
        if (next.editable != null) setEditable(next.editable)
        outerRef.current?.state(next)
      },
      text: (next: string) => {
        setText(next)
        outerRef.current?.text(next)
      },
      select: (next: FieldSelection) => {
        setSelection((was) => (was && was.start === next.start && was.end === next.end ? was : next))
        outerRef.current?.select(next)
      },
      keyDown: (key: string, held?: KeyModifiers) => keyDownRef.current(key, held) || (outerRef.current?.keyDown(key, held) ?? false),
    }),
    [],
  )
  // A field that draws the list draws this one's, else the outer one's
  const hooks: MentionFieldHooks = { ...fns, panel: hosted ? (panel ?? outer?.panel ?? null) : null }

  return (
    <MentionFieldContext.Provider value={hooks}>
      {hosted ? (
        children
      ) : (
        <View>
          {panel != null ? <View style={{ marginBottom: theme.length("--mention-list-offset", 4) }}>{panel}</View> : null}
          {children}
        </View>
      )}
    </MentionFieldContext.Provider>
  )
}

const styles = StyleSheet.create({
  start: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
})
