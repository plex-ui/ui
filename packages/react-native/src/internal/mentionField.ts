import { createContext, type ReactNode } from "react"

/** A field's caret or selection, as a TextInput reports it */
export type FieldSelection = { start: number; end: number }

/** What a field in a MentionList gives it: its text's setter (as typing would set it) and its TextInput */
export type MentionFieldHandle = {
  /** Puts the text in the field as typing would: its owner hears it (onChangeText) */
  setText: (text: string) => void
  /** The field's TextInput, to put the caret after what went in and keep the focus */
  input: () => unknown
  /** The field draws the list itself, over what it holds (a Composer, over its reply); else the MentionList does */
  hostsPanel: boolean
  /** The most the field takes (`maxLength`): an option's text is cut to the room left, as a paste is */
  maxLength?: () => number | undefined
}

/** The keys held with one typed: ↩ and ⇥ take an option only alone (⇧↩ is a new line, ⇧⇥ goes back) */
export type KeyModifiers = { shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }

/**
 * A MentionList round a field: the field (a Composer, an Input, a Textarea) tells it its text, its caret and the keys
 * typed, and draws its list where the field has room for one (`panel`).
 */
export type MentionFieldHooks = {
  /** The field mounts (its handle) or goes (null) */
  attach: (handle: MentionFieldHandle | null) => void
  /** The field's text, as it is now */
  text: (text: string) => void
  /** The field's caret or selection, after each change */
  select: (selection: FieldSelection) => void
  /** A key typed in the field (a browser's): true when the list took it (↑ ↓ ↩ ⇥ Esc while it is open) */
  keyDown: (key: string, modifiers?: KeyModifiers) => boolean
  /** The field took or lost the focus, or can be edited or not (disabled): the list shows only while both */
  state: (state: { focused?: boolean; editable?: boolean }) => void
  /** The list, for a field that draws it (`hostsPanel`); null while it is closed */
  panel: ReactNode
}

export const MentionFieldContext = createContext<MentionFieldHooks | null>(null)
