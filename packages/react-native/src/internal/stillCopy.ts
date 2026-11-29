import { createContext, useContext } from "react"

/**
 * True inside a still copy of a part drawn for a move (a stack's bar drawn on the screen it leaves): the copy draws,
 * and tells nothing to the parts around it (a menu its trigger, a row its frame), which the live part tells.
 */
export const StillCopyContext = createContext(false)

/** Whether this part is drawn in a still copy of a moving one, and so registers nothing outside it. */
export function useStillCopy() {
  return useContext(StillCopyContext)
}
