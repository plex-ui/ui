import { cloneElement, createElement, isValidElement, type ReactNode } from "react"
import { Platform } from "react-native"

/** What a copy's elements leave off: a field taking the focus, a menu or a popover open over the screen. */
const QUIET: Record<string, false> = { autoFocus: false, open: false, defaultOpen: false, visible: false }

/**
 * A bar's parts for a copy of it: the same elements without their refs, which stay with the bar's own children (a
 * copy that attached one would clear it as it goes), in their children and in the props that hold elements (a title's
 * image, a subtitle), with no field taking the focus and no menu, popover or tip open (its overlay would stand outside
 * the copy, over the screen).
 */
export function copied(node: ReactNode): ReactNode {
  if (Array.isArray(node)) {
    // Recreating static JSX siblings loses React's validation that they need no keys. The copy's array supplies
    // positional keys only where the caller supplied none; explicit keys and ordinary data arrays stay intact.
    const keys = new Set<string>()
    for (const child of node) if (isValidElement(child) && child.key != null) keys.add(child.key)
    return node.map((child, index) => {
      const copy = copied(child)
      if (!isValidElement(copy) || copy.key != null) return copy
      let key = `__plex_copy_${index}`
      while (keys.has(key)) key = `_${key}`
      keys.add(key)
      return cloneElement(copy, { key })
    })
  }
  if (!isValidElement(node)) return node
  const { ref: _ref, ...props } = node.props as Record<string, unknown>
  for (const [key, value] of Object.entries(props)) {
    if (key in QUIET && value) props[key] = QUIET[key]
    // A single child stays single and a render function stays as it is
    else if (isValidElement(value) || Array.isArray(value)) props[key] = copied(value as ReactNode)
  }
  // An element with no key keeps none (a key of null would read as the key "null")
  return createElement(node.type, node.key == null ? props : { ...props, key: node.key })
}

/**
 * On the web a copy, and a part of the bar a move hides, is inert: out of the keyboard's way as well as the pointer's
 * and the screen reader's. A part shown again is not (one callback for each, so a part's ref changes only with it).
 */
export const inertAs = (inert: boolean) => (node: unknown) => {
  if (Platform.OS === "web" && node) (node as { inert?: boolean }).inert = inert
}
