import { isValidElement } from "react"

/**
 * Two parts of bars look the same: the same elements with the same props, whatever their handlers (a back button
 * both screens have, its press closing a different screen) and their test IDs (a confirm each screen names its own).
 */
export function sameLook(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true
  if (typeof a === "function" && typeof b === "function") return true
  if (depth > 10 || a == null || b == null || typeof a !== "object" || typeof b !== "object") return false
  if (isValidElement(a) || isValidElement(b)) {
    // A side's own key is its place among the bar's parts, which a bar with a title and one without number apart
    return isValidElement(a) && isValidElement(b) && a.type === b.type && (depth === 0 || a.key === b.key) && sameLook(a.props, b.props, depth + 1)
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => sameLook(value, b[index], depth + 1))
  }
  // An instance of a class (an animated value) is the same only as itself
  if (Object.getPrototypeOf(a) !== Object.prototype || Object.getPrototypeOf(b) !== Object.prototype) return false
  const keys = Object.keys(a).filter((key) => key !== "testID")
  return (
    keys.length === Object.keys(b).filter((key) => key !== "testID").length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && sameLook((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], depth + 1))
  )
}
