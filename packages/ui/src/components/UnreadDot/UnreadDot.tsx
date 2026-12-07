import clsx from "clsx"
import type { ComponentProps } from "react"
import s from "@plexui/styles/components/UnreadDot/UnreadDot.module.css"

export type UnreadDotProps = ComponentProps<"span"> & {
  /**
   * The dot of a Button of this size: a third of its icon, 18px on a desktop at each size (6px), 20px on a phone for
   * `md` and `lg` (6.67px)
   * @default md
   */
  size?: "sm" | "md" | "lg"
}

/**
 * Something new for the reader, standing alone: a list row's unread mark, in the size and the color of a Button's
 * `dot`. With an `aria-label` it is an image a screen reader names ("Unread"); without one it is hidden from it, the
 * row saying so in its words.
 */
export const UnreadDot = ({ size = "md", className, ...restProps }: UnreadDotProps) => {
  const named = restProps["aria-label"] != null || restProps["aria-labelledby"] != null
  return <span className={clsx(s.UnreadDot, className)} data-size={size} role={named ? "img" : undefined} aria-hidden={named ? undefined : true} {...restProps} />
}
