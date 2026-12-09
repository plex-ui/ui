import { createContext, useContext, type ReactNode } from "react"
import { Platform, type GestureResponderEvent } from "react-native"
import type { Theme } from "../theme/types"

/** The end of a List row, as its control sees it. */
export type RowEnd = {
  /**
   * A control that fills the row's end calls it (a field): the end takes the room after the label, the label its own
   * width, as the web's row lays out a field (`[data-row]`: the label's column, then the control's).
   */
  fill: (on: boolean) => void
  /**
   * A control that opens from its row hands the row its press, or `null` to take it back (a select on Android, as
   * an Android value row opens its choice from anywhere on the row). Rows that do not offer it leave it out.
   */
  press?: (open: (() => void) | null) => void
  /**
   * Where a field's text stands: at the row's `end` (a row's value), or at the `start` of its own column (a List with
   * `columns`, the web's `[data-field-columns]`). @default "end"
   */
  align?: "start" | "end"
  /**
   * The field is a line of its own under the row's label, or alone in the row (the web's `Field row` with
   * `orientation="vertical"` or `hideLabel`): no frame on either platform, the text from the row's text start, as
   * tall as its lines.
   */
  stacked?: boolean
  /** The row's value color, which a select at its end takes for its value. @default the platform's */
  valueColor?: "secondary" | "accent"
  /**
   * A row with no `value` of its own takes the chosen labels of a select at its end (`valueDisplay="labels"`) as its
   * value: beside the label while they fit on one line, else under it (`auto`, or the row's own placement), the select
   * keeping only its mark at the row's end. The select hands its text, or `null` to take it back.
   */
  value?: (text: string | null) => void
}

/**
 * Inside the end of a List row. On iOS a control there takes the row's look, as the web's controls in a `[data-row]` do.
 * A pop-up shows its value in the row's type with the menu picker's chevrons and no field of its own; a field is the
 * row's value (no frame, its text at the end, the placeholder in the tertiary label); a checkbox's target reaches past
 * its circle, which keeps the row's edge. On Android a field still fills the room after the label.
 */
export const RowEndContext = createContext<RowEnd | null>(null)

/**
 * A pressable List row's hold, for the control at its end: the control takes its own touches (a switch's drag, a
 * checkbox's toggle) and tells the row while a finger is on it, so the row shows its press. iOS lights a held choice
 * row (a check or a radio), not a switch row; Android's list selector shows for a touch anywhere on the row.
 */
export const RowHoldContext = createContext<((held: boolean, event?: GestureResponderEvent) => void) | null>(null)

/**
 * Inside the start of a List row: a RadioGroup option given as the row's `leading` (a list of choices with the mark
 * first, as a language list). The option draws its mark alone, taking no more room than the mark.
 */
export const RowStartContext = createContext(false)

/**
 * A List row as a menu opened from inside it sees the row: Android dims the screen around the row, which stays lit, and
 * sets the popup under it.
 */
export type RowFrame = {
  /** The row's view, measured as the menu opens. */
  node: { current: unknown }
  /** The radius of the row's top and of its bottom corners: the card's, where the row meets the card's edge. */
  radius: { top: number; bottom: number }
  /**
   * iOS: the row drawn again, for a menu of actions it opens to lift over the dim as iOS's context menu lifts a row
   * (Phone's recents, Files); `setLifted` hides the row under its lifted copy meanwhile.
   */
  preview?: ReactNode
  setLifted?: (lifted: boolean) => void
}

export const RowFrameContext = createContext<RowFrame | null>(null)

/** A control's press handlers that hold its row while a finger is on it (none outside a pressable row). */
export function rowHold(hold: ((held: boolean, event?: GestureResponderEvent) => void) | null) {
  // The touch goes with the hold: Android's row ripples from it
  return hold ? { onPressIn: (event: GestureResponderEvent) => hold(true, event), onPressOut: () => hold(false) } : null
}

/** A List row's touch and hold, for the control at its end, which takes the row's touches and its screen reader focus. */
/** A row's touch and hold (`run`, named by `label`) and its press's hint, for the control that takes the row's focus. */
export type RowAction = { run?: () => void; label?: string; hint?: string; hintId?: string }

/**
 * Set by a row with `onLongPress`: a control at its end that takes its own touches (a checkbox, a switch, a choice)
 * holds for the row, and a screen reader, which reaches the control and never the row, finds the action there.
 */
export const RowActionContext = createContext<RowAction | null>(null)

type AccessibilityActionEvent = { nativeEvent: { actionName: string } }

/**
 * A control's touch and hold: its own `onLongPress`, or its row's. Half a second, as UIKit's and a ContextMenu's;
 * a screen reader's `longpress` action named by `label` (VoiceOver reads it, "Show meaning", not the bare name).
 * Merges the control's own actions (`actions`, handled by `onAction`).
 */
export function holdProps(
  own: { run?: () => void; label?: string },
  row: RowAction | null,
  actions: { name: string; label?: string }[] = [],
  onAction?: (event: AccessibilityActionEvent) => void,
) {
  const run = own.run ?? row?.run
  if (run == null) return actions.length > 0 ? { accessibilityActions: actions, onAccessibilityAction: onAction } : {}
  const label = own.run != null ? own.label : row?.label
  return {
    onLongPress: run,
    delayLongPress: 500,
    accessibilityActions: [...actions, { name: "longpress", ...(label != null ? { label } : null) }],
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === "longpress") run()
      else onAction?.(event)
    },
  }
}

/**
 * The row's hint on the control that takes the row's focus, kept with the control's own description: a phone reads
 * both as one hint; on the web the control is described by its description and the row's unseen hint text.
 */
export function rowHint(row: RowAction | null, described: { id?: string; props: { accessibilityHint?: string } }) {
  if (row?.hint == null) return null
  if (Platform.OS === "web") return row.hintId != null ? { "aria-describedby": [described.id, row.hintId].filter(Boolean).join(" ") } : null
  const own = described.props.accessibilityHint
  return { accessibilityHint: own ? `${own}. ${row.hint}` : row.hint }
}

/**
 * Round a context menu's lifted copy of what was held: a row drawn in it calls this with true as it mounts (false as it
 * goes), and the preview's card takes the copy's own height, not the row's measured one. The copy has no chevron (it
 * takes no press), so its words may take a line fewer; it draws no separator either.
 */
export const LiftedCopyContext = createContext<((row: boolean) => void) | null>(null)

/**
 * A part in a List's row that draws over what stands above it (a MentionList's list over its field): while it is up the
 * list's card draws past its own corners, so the part is not cut at the card's edge. Not part of the API.
 */
export const ListLiftContext = createContext<((up: boolean) => void) | null>(null)

/**
 * Rows in iOS's plain list (`List surface="plain"`): across the screen on its background, no card, as Mail's and
 * Messages' lists stand. Their text starts at the screen's margin and their hairlines run to the screen's edge.
 */
export const PlainRowsContext = createContext(false)

/** Whether the rows stand in iOS's plain list. */
export function usePlainRows(): boolean {
  return useContext(PlainRowsContext)
}

/**
 * Where an iOS row's text starts: 20 into a card (`--list-row-inset`), or at the screen's margin in a plain list
 * (`--mobile-layout-margin`, 16, UIKit's layout margin on a phone).
 */
export function iosRowInset(theme: Theme, plain: boolean): number {
  return plain ? theme.length("--mobile-layout-margin", 16) : theme.length("--list-row-inset", 20)
}
