import { defineComponent, h, mergeProps, ref, watch, type CSSProperties, type PropType, type VNodeChild } from "vue"
import s from "@plexui/styles/components/CommentPin/CommentPin.module.css"

// Vue port of packages/ui/src/components/CommentPin/CommentPin.tsx: a drop with one sharp corner at a spot on a picture
// of a screen, the thread's people in it, opening into its card hovered or focused; its leader and its pointer.

/** A comment's state for its reader: something in it new, all of it read, or its thread resolved */
export type CommentPinTone = "new" | "read" | "resolved"

/** The pin's sharp corner, the one at its spot: corners of the picture, physical, as the spot is */
export type CommentPinCorner = "bottom-left" | "bottom-right" | "top-left" | "top-right"

/** What a pin opens into, hovered or focused; the `card-people` slot puts all the thread's people over it */
export type CommentPinCard = {
  /** Who left it */
  author: string
  /** When, short ("2h"); `timeTitle` is the full time, shown on hover */
  time?: string
  timeTitle?: string
  /** The words, to three lines (`--comment-pin-card-lines`) */
  text: string
  /** The replies, as you write them ("2 replies") */
  replies?: string
}

/** Where a pin turns so the box's edge does not cut it, as fractions of the box: past 90% across, above 6% down */
export const COMMENT_PIN_EDGE = { right: 0.9, top: 0.06 } as const

/** The sharp corner a spot takes: over the spot and to its right, turning under it or to its left near the box's edges */
export function commentPinCorner(x: number, y: number): CommentPinCorner {
  return `${y < COMMENT_PIN_EDGE.top ? "top" : "bottom"}-${x > COMMENT_PIN_EDGE.right ? "right" : "left"}`
}

type Bounds = { left: number; right: number; top: number; bottom: number }
type CardFit = { corner: CommentPinCorner; width?: number }

/** The edges that would cut an open card: the nearest box that clips what overflows it, else the window's */
function clipOf(node: HTMLElement): Bounds {
  const view = node.ownerDocument.defaultView
  let at = node.parentElement
  while (at && view) {
    const look = view.getComputedStyle(at)
    if (look.overflowX !== "visible" || look.overflowY !== "visible") {
      const { left, right, top, bottom } = at.getBoundingClientRect()
      return { left, right, top, bottom }
    }
    at = at.parentElement
  }
  const page = node.ownerDocument.documentElement
  return { left: 0, right: page.clientWidth, top: 0, bottom: page.clientHeight }
}

/** A card's own size, without the cap a last fitting gave it (measured again, it would seem to fit and lose it) */
function ownSize(card: HTMLElement): { width: number; height: number } {
  const cap = card.style.maxWidth
  card.style.maxWidth = ""
  const { width, height } = card.getBoundingClientRect()
  card.style.maxWidth = cap
  return { width, height }
}

/**
 * Where an open card stands: its corner on the pin's spot, reaching across and up or down as the pin does, or to the
 * other side where that has more room and its own would cut it; no wider than the room it reaches into.
 */
function fitCard(corner: CommentPinCorner, pin: Bounds, card: { width: number; height: number }, clip: Bounds): CardFit {
  const spotX = corner.endsWith("left") ? pin.left : pin.right
  const spotY = corner.startsWith("bottom") ? pin.bottom : pin.top
  const room = { right: clip.right - spotX, left: spotX - clip.left, up: spotY - clip.top, down: clip.bottom - spotY }
  let across: "left" | "right" = corner.endsWith("left") ? "right" : "left"
  const otherAcross = across === "right" ? "left" : "right"
  if (card.width > room[across] && room[otherAcross] > room[across]) across = otherAcross
  let upright: "up" | "down" = corner.startsWith("bottom") ? "up" : "down"
  const otherUpright = upright === "up" ? "down" : "up"
  if (card.height > room[upright] && room[otherUpright] > room[upright]) upright = otherUpright
  return {
    corner: `${upright === "up" ? "bottom" : "top"}-${across === "right" ? "left" : "right"}`,
    width: card.width > room[across] ? Math.max(0, Math.floor(room[across])) : undefined,
  }
}

/** The card's place in the pin, its corner on the pin's (the spot): over the pin, or reaching out past it the other way */
function cardPlace(pin: CommentPinCorner, card: CommentPinCorner, width: number | undefined): CSSProperties {
  const [pinDown, pinAcross] = pin.split("-")
  const [cardDown, cardAcross] = card.split("-")
  return {
    ...(cardAcross === "left" ? { left: pinAcross === "left" ? 0 : "100%" } : { right: pinAcross === "right" ? 0 : "100%" }),
    ...(cardDown === "top" ? { top: pinDown === "top" ? 0 : "100%" } : { bottom: pinDown === "bottom" ? 0 : "100%" }),
    ...(width != null ? { maxWidth: `min(var(--comment-pin-card-max-width), ${width}px)` } : null),
  }
}

const CommentPinComponent = defineComponent({
  name: "CommentPin",
  inheritAttrs: false,
  props: {
    /** Its spot across the positioned box it stands in, a fraction (0 its left edge, 1 its right) */
    x: { type: Number, required: true },
    /** Its spot down the box, a fraction (0 its top, 1 its bottom) */
    y: { type: Number, required: true },
    tone: { type: String as PropType<CommentPinTone>, default: "read" },
    /** The sharp corner; by default from the spot (`commentPinCorner`) */
    corner: { type: String as PropType<CommentPinCorner>, default: undefined },
    /** Its thread is open: the ring round it */
    selected: { type: Boolean, default: false },
    /** Another thread is open: it fades */
    dimmed: { type: Boolean, default: false },
    /** What it opens into, hovered or focused (not while it is selected) */
    card: { type: Object as PropType<CommentPinCard>, default: undefined },
    /** The box's own scale (a phone drawn smaller), which the pin undoes to keep its size on the page */
    scale: { type: Number, default: 1 },
    /** A press opens its thread; with neither this nor `card` it is a mark only (the new comment's spot) */
    onClick: { type: Function as PropType<(event: MouseEvent) => void>, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const hovered = ref(false)
    const box = ref<HTMLElement | null>(null)
    const cardBox = ref<HTMLElement | null>(null)
    const fit = ref<CardFit | null>(null)
    const opened = () => !!props.card && !props.selected && hovered.value
    const cornerOf = () => props.corner ?? commentPinCorner(props.x, props.y)
    // The open card stands on the spot too, turned to the side with more room (across and up or down) where the edge
    // of what clips it would cut it, no wider than that room. The pin stays where it is under the pointer, empty
    watch(
      () => [opened(), cornerOf()] as const,
      ([open, corner]) => {
        const pin = box.value?.getBoundingClientRect()
        const shown = cardBox.value ? ownSize(cardBox.value) : null
        fit.value = open && pin && shown && box.value ? fitCard(corner, pin, shown, clipOf(box.value)) : null
      },
      { flush: "post" },
    )
    return () => {
      const open = opened()
      const corner = cornerOf()
      const place: CSSProperties = {
        left: `${props.x * 100}%`,
        top: `${props.y * 100}%`,
        ...(props.scale !== 1 ? ({ "--comment-pin-scale": 1 / props.scale } as CSSProperties) : null),
      }
      const data = {
        "data-tone": props.tone,
        "data-corner": corner,
        "data-selected": props.selected ? "" : undefined,
        "data-dimmed": props.dimmed ? "" : undefined,
        "data-open": open ? "" : undefined,
      }
      const base = { class: s.CommentPin, style: place, ...data }
      if (!props.onClick && !props.card) return h("span", mergeProps(base, attrs, { role: "img" }), slots.default?.())
      const card = props.card
      const cardCorner = fit.value?.corner ?? corner
      // Open, the people stay, hidden under the card: a press that began on them as the card opened under the pointer
      // (a tap's mouseenter) still ends on the pin
      const content: VNodeChild =
        open && card
          ? [
              slots.default?.(),
              h("span", { "ref": cardBox, "class": s.Card, "data-corner": cardCorner, "style": cardPlace(corner, cardCorner, fit.value?.width) }, [
                slots["card-people"]?.(),
                h("span", null, [
                  h("span", { class: s.Author }, card.author),
                  card.time != null ? [" ", h("span", { class: s.Time, title: card.timeTitle }, card.time)] : null,
                ]),
                h("span", { class: s.Text }, card.text),
                card.replies != null ? h("span", { class: s.Replies }, card.replies) : null,
              ]),
            ]
          : slots.default?.()
      return h(
        "button",
        mergeProps(base, attrs, {
          ref: box,
          type: "button",
          onMouseenter: () => (hovered.value = true),
          onMouseleave: () => (hovered.value = false),
          onFocus: () => (hovered.value = true),
          onBlur: () => (hovered.value = false),
          onClick: (event: MouseEvent) => props.onClick?.(event),
        }),
        [content],
      )
    }
  },
})

/**
 * A comment left on a picture of a screen, as a design tool's: a drop with one sharp corner at the spot, holding the
 * thread's people (the default slot), in the info fill while something in it is new to the reader, on the surface once
 * read, muted once resolved. A ring while its thread is open, faded while another's is; hovered or focused it opens in
 * place into its card. Its name is its `aria-label`.
 */
export const CommentPin = CommentPinComponent
export type CommentPinProps = InstanceType<typeof CommentPinComponent>["$props"]

const CommentPinLeaderComponent = defineComponent({
  name: "CommentPinLeader",
  inheritAttrs: false,
  props: {
    /** The pin's spot, as the pin's own `x` and `y` */
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    /** The edge of the box the thread stands beyond */
    side: { type: String as PropType<"left" | "right">, required: true },
    /** How far past the box's edge the line runs, in the box's own pixels (its frame and the gap to the thread) */
    overhang: { type: Number, default: 0 },
    /** The box's own scale, as the pin's: the line stays as thin on the page */
    scale: { type: Number, default: 1 },
  },
  setup(props, { attrs }) {
    return () => {
      const right = props.side === "right"
      return h(
        "span",
        mergeProps(
          {
            "class": s.Leader,
            "data-side": props.side,
            "style": {
              top: `${props.y * 100}%`,
              ...(right ? { left: `${props.x * 100}%` } : { right: `${(1 - props.x) * 100}%` }),
              width: `calc(${(right ? 1 - props.x : props.x) * 100}% + ${props.overhang}px)`,
              ...(props.scale !== 1 ? { "--comment-pin-scale": 1 / props.scale } : null),
            },
          },
          attrs,
          { "aria-hidden": "true" },
        ),
      )
    }
  },
})

/**
 * The leader from a pin to its thread beside the box, as a design tool's annotation: a dashed line in the ring's color
 * from the spot to the box's edge and past it.
 */
export const CommentPinLeader = CommentPinLeaderComponent
export type CommentPinLeaderProps = InstanceType<typeof CommentPinLeaderComponent>["$props"]

/** The pointer's look: its size, its line and its colors */
export type CommentPinCursorLook = { size: number; line: number; fill: string; stroke: string }

/**
 * The CSS cursor that leaves a pin, as a design tool's comment mode: an empty pin (round, its sharp corner at the bottom
 * left, where the press lands), the crosshair where an image cursor is not drawn. From a look, or read in an element's
 * scheme from the pin's tokens (`--comment-pin-cursor-*` and the read tone); undefined where nothing is laid out.
 */
export function commentPinCursor(from: Element | CommentPinCursorLook): string | undefined {
  const look = "size" in from ? from : readCursorLook(from)
  if (!look || !look.size || !look.line) return undefined
  const { size, line } = look
  const near = line / 2
  const far = size - near
  const radius = (far - near) / 2
  const middle = near + radius
  const shape = `M${near} ${far}V${middle}A${radius} ${radius} 0 0 1 ${middle} ${near}A${radius} ${radius} 0 0 1 ${far} ${middle}A${radius} ${radius} 0 0 1 ${middle} ${far}Z`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path d="${shape}" fill="${look.fill}" stroke="${look.stroke}" stroke-width="${line}" stroke-linejoin="round"/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(near)} ${Math.round(far)}, crosshair`
}

function readCursorLook(within: Element): CommentPinCursorLook | null {
  const page = within.ownerDocument
  const view = page.defaultView
  if (!view) return null
  const probe = page.createElement("span")
  probe.className = s.CursorProbe
  within.append(probe)
  const computed = view.getComputedStyle(probe)
  const look = { size: probe.offsetWidth, line: parseFloat(computed.borderTopWidth), fill: computed.backgroundColor, stroke: computed.color }
  probe.remove()
  return look
}
