import { isValidElement } from "react"

const own = Object.prototype.hasOwnProperty

/**
 * Whether two props hold the same: equal values, or React elements of one type and key whose props hold the same, or
 * arrays and plain objects (a style) whose items do, a few levels down. An app draws a tab's icon and badge anew each
 * time it renders, equal to the last: a part kept by these (a memo's) is not drawn again for them.
 */
export function sameNode(a: unknown, b: unknown, depth = 4): boolean {
  if (Object.is(a, b)) return true
  if (depth === 0 || typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false
  if (isValidElement(a) || isValidElement(b)) {
    if (!isValidElement(a) || !isValidElement(b)) return false
    return a.type === b.type && a.key === b.key && sameProps(a.props as object, b.props as object, depth - 1)
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, index) => sameNode(item, b[index], depth - 1))
  }
  if (Object.getPrototypeOf(a) !== Object.prototype || Object.getPrototypeOf(b) !== Object.prototype) return false
  return sameProps(a, b, depth - 1)
}

/** Whether two sets of props hold the same, each as `sameNode` reads it. */
export function sameProps(a: object, b: object, depth = 4): boolean {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => own.call(b, key) && sameNode((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], depth))
}
