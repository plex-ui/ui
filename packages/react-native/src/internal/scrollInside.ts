/** An element on the way from a wheel's target up to a scroll. */
type WebBox = {
  scrollWidth: number
  clientWidth: number
  scrollLeft: number
  scrollHeight: number
  clientHeight: number
  scrollTop: number
  parentElement: WebBox | null
}
const styleOf = (box: WebBox) =>
  (globalThis as unknown as { getComputedStyle?: (element: WebBox) => { overflowX: string; overflowY: string; direction: string } }).getComputedStyle?.(box) ?? null

/**
 * A scroll along the same way inside another (a row on a pager's page, a scroll in a scroll) between a wheel's target
 * and the outer scroll: "scrolls" where it can still move the wheel's way, "held" at its end, where the wheel moves
 * nothing (as a scroll inside another on a phone takes its own touch, bouncing at its end), or none.
 */
export function scrollInside(target: unknown, outer: unknown, delta: number, horizontal = true): "scrolls" | "held" | null {
  let box = target as WebBox | null
  while (box && box !== outer) {
    const length = horizontal ? box.scrollWidth - box.clientWidth : box.scrollHeight - box.clientHeight
    const style = length > 1 ? styleOf(box) : null
    if (style && /auto|scroll/.test(horizontal ? style.overflowX : style.overflowY)) {
      // Right to left a browser counts the scroll from 0 at the start down to minus its length
      const [low, high] = horizontal && style.direction === "rtl" ? [-length, 0] : [0, length]
      const at = horizontal ? box.scrollLeft : box.scrollTop
      return (delta > 0 ? at < high - 0.5 : at > low + 0.5) ? "scrolls" : "held"
    }
    box = box.parentElement
  }
  return null
}
