import { createContext } from "react"

/** What a section tells the ListStack it stands in, for the space around it: a header block over it, a footer under it. */
export type SectionShape = { header: boolean; footer: boolean; prominent: boolean }

/** A block's first and last sections, as it tells its ListStack slot: null where it starts or ends with no section. */
export type SlotEnds = { first: SectionShape | null; last: SectionShape | null }

/** A host view as React Native 0.74+ and the web give it: its place among the others and what it holds. */
export type SlotNode = { compareDocumentPosition?: (other: never) => number; contains?: (other: never) => boolean }

/** A ListStack's place for one child: each List or ListStack inside it tells it its ends and its view, null when gone. */
export type StackSlot = (id: number, ends: SlotEnds | null, node: SlotNode | null) => void

/**
 * The ListStack slot a section stands in. An overlay (a sheet, a dialog, a menu) sets it to null for what it holds:
 * a list in a sheet opened from a row of the stack is no section of the stack's.
 */
export const StackSlotContext = createContext<StackSlot | null>(null)
