"use client"

import clsx from "clsx"
import { createContext, useContext, type ComponentProps, type MouseEvent, type ReactNode } from "react"
import s from "@plexui/styles/components/ReactionChip/ReactionChip.module.css"
import { Button, type ButtonProps } from "../Button"
import { EmojiAdd } from "../Icon"
import { Tooltip } from "../Tooltip"

/** A chip's height, the control scale's: `2xs` is 24px, a design tool's. */
export type ReactionChipSize = "3xs" | "2xs" | "xs" | "sm"

const ReactionChipGroupContext = createContext<{ size?: ReactionChipSize }>({})

/**
 * A reaction's count as messengers print it: as it is to 999, then in thousands with a tenth kept (1K, 1.2K, 12K),
 * millions (1.2M) and billions (1.2T). React Native's `formatReactionCount`.
 */
export function formatReactionCount(count: number): string {
  const value = Math.max(0, Math.floor(count))
  const step = (unit: number, tenth: number, suffix: string) => {
    const decimal = Math.floor((value % unit) / tenth)
    return `${Math.floor(value / unit)}${decimal !== 0 ? `.${decimal}` : ""}${suffix}`
  }
  if (value >= 1e9) return step(1e9, 1e8, "T")
  if (value >= 1e6) return step(1e6, 1e5, "M")
  if (value >= 1e3) return step(1e3, 102, "K")
  return `${value}`
}

export type ReactionChipProps = Omit<ButtonProps, "children" | "color" | "variant" | "selected" | "pill" | "uniform" | "size"> & {
  /** The emoji given: a character, or a picture of the app's own */
  emoji: ReactNode
  /** How many gave it */
  count: number
  /** One's own is among them: the chip in the accent, `aria-pressed` */
  pressed?: boolean
  /** Called on a press with what it asks for: one's own added (`true`) or taken back (`false`) */
  onPressedChange?: (pressed: boolean) => void
  /** Who gave it: shown on hover, and read with the chip's name */
  people?: readonly string[]
  /**
   * Height, on the control scale
   * @default the group's, else "2xs" (24px)
   */
  size?: ReactionChipSize
}

/**
 * An emoji people answered with, once with how many gave it, as a design tool's thread and a messenger draw it under a
 * message: outlined, in the accent where one's own is among them; a press adds one's own or takes it back; who gave it
 * on hover. In a `ReactionChip.Group` with an `Add` at its end.
 */
export const ReactionChip = ({ emoji, count, pressed = false, onPressedChange, people, size, className, onClick, "aria-label": ariaLabel, ...restProps }: ReactionChipProps) => {
  const group = useContext(ReactionChipGroupContext)
  const shown = formatReactionCount(count)
  const names = people?.length ? people.join(", ") : undefined
  const label = ariaLabel ?? (typeof emoji === "string" ? `${emoji} ${shown}${names ? `: ${names}` : ""}` : undefined)
  const chip = (
    <Button
      color={pressed ? "info" : "secondary"}
      variant="outline"
      pill
      selected={pressed}
      size={size ?? group.size ?? "2xs"}
      aria-pressed={pressed}
      aria-label={label}
      className={clsx(s.ReactionChip, className)}
      data-reaction-chip=""
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (!event.defaultPrevented) onPressedChange?.(!pressed)
      }}
      {...restProps}
    >
      <span className={s.Emoji} aria-hidden={label != null ? true : undefined}>
        {emoji}
      </span>
      <span className={s.Count}>{shown}</span>
    </Button>
  )
  // The tooltip stays while no one is named (it opens on nothing then), so the button isn't remade and keeps the focus
  return <Tooltip content={names ?? null}>{chip}</Tooltip>
}

export type ReactionChipGroupProps = ComponentProps<"div"> & {
  /** The height of its chips and its `Add` */
  size?: ReactionChipSize
}

/** A message's reactions: its chips in a row that wraps, named "Reactions" for assistive technologies. */
const Group = ({ size, className, ...restProps }: ReactionChipGroupProps) => {
  return (
    <ReactionChipGroupContext.Provider value={{ size }}>
      <div role="group" aria-label="Reactions" className={clsx(s.Group, className)} {...restProps} />
    </ReactionChipGroupContext.Provider>
  )
}

export type ReactionChipAddProps = Omit<ButtonProps, "children" | "color" | "variant" | "pill" | "uniform" | "size"> & {
  /** Its symbol. @default <EmojiAdd /> */
  children?: ReactNode
  /** @default the group's, else "2xs" */
  size?: ReactionChipSize
}

/**
 * A round outlined button for one's own reaction, at the end of the group: it opens the app's emoji picker (its
 * `onClick`, or as a `Popover.Trigger`). Named "Add reaction" by default.
 */
const Add = ({ size, children, "aria-label": ariaLabel = "Add reaction", ...restProps }: ReactionChipAddProps) => {
  const group = useContext(ReactionChipGroupContext)
  return (
    <Button color="secondary" variant="outline" pill uniform size={size ?? group.size ?? "2xs"} aria-label={ariaLabel} {...restProps}>
      {children ?? <EmojiAdd />}
    </Button>
  )
}

ReactionChip.Group = Group
ReactionChip.Add = Add

export { Add as ReactionChipAdd, Group as ReactionChipGroup }
