"use client"

import clsx from "clsx"
import { useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type ReactNode, type Ref } from "react"
import s from "@plexui/styles/components/CommentPin/CommentPin.module.css"

/** A comment's state for its reader: something in it new, all of it read, or its thread resolved */
export type CommentPinTone = "new" | "read" | "resolved"

/** The pin's sharp corner, the one at its spot: corners of the picture, physical, as the spot is */
export type CommentPinCorner = "bottom-left" | "bottom-right" | "top-left" | "top-right"

/** What a pin opens into, hovered or focused */
export type CommentPinCard = {
  /** All the thread's people (an AvatarGroup), over the rest */
  people?: ReactNode
  /** Who left it */
  author: ReactNode
  /** When, short ("2h"); `timeTitle` is the full time, shown on hover */
  time?: ReactNode
  timeTitle?: string
  /** The words, to three lines (`--comment-pin-card-lines`) */
  text: ReactNode
  /** The replies, as you write them ("2 replies") */
  replies?: ReactNode
}

/** Where a pin turns so the box's edge does not cut it, as fractions of the box: past 90% across, above 6% down */
export const COMMENT_PIN_EDGE = { right: 0.9, top: 0.06 } as const

/** The sharp corner a spot takes: over the spot and to its right, turning under it or to its left near the box's edges */
export function commentPinCorner(x: number, y: number): CommentPinCorner {
  return `${y < COMMENT_PIN_EDGE.top ? "top" : "bottom"}-${x > COMMENT_PIN_EDGE.right ? "right" : "left"}`
}

export type CommentPinProps = Omit<HTMLAttributes<HTMLElement>, "children" | "onClick"> & {
  /** The pin's element: a button, or the mark's span */
  ref?: Ref<HTMLElement>
  /** Its spot across the positioned box it stands in, a fraction (0 its left edge, 1 its right) */
  x: number
  /** Its spot down the box, a fraction (0 its top, 1 its bottom) */
  y: number
  /** @default "read" */
  tone?: CommentPinTone
  /** The sharp corner; by default from the spot (`commentPinCorner`) */
  corner?: CommentPinCorner
  /** Its thread is open: the ring round it */
  selected?: boolean
  /** Another thread is open: it fades */
  dimmed?: boolean
  /** What it opens into, hovered or focused (not while it is selected: its thread is open beside it) */
  card?: CommentPinCard
  /** The box's own scale (a phone drawn smaller), which the pin undoes to keep its size on the page */
  scale?: number
  /** Its name: who left it and what it says */
  "aria-label": string
  /** A press opens its thread; with neither this nor `card` it is a mark only (the new comment's spot) */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** The thread's people, two and a count (an AvatarGroup); none for the new comment's spot */
  children?: ReactNode
  className?: string
  style?: CSSProperties
}

/**
 * A comment left on a picture of a screen, as a design tool's: a drop with one sharp corner at the spot, holding the
 * thread's people, in the info fill while something in it is new to the reader, on the surface once read, muted once
 * resolved. A ring while its thread is open, faded while another's is; hovered or focused it opens in place into its
 * card, turning to the side with more room where the edge of what clips it (or the window's) would cut it.
 */
export const CommentPin = ({
  x,
  y,
  tone = "read",
  corner: cornerProp,
  selected,
  dimmed,
  card,
  scale = 1,
  "aria-label": ariaLabel,
  onClick,
  children,
  className,
  style,
  ref,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...rest
}: CommentPinProps) => {
  const [hovered, setHovered] = useState(false)
  const opened = !!card && !selected && hovered
  const corner = cornerProp ?? commentPinCorner(x, y)
  const box = useRef<HTMLElement | null>(null)
  const cardBox = useRef<HTMLSpanElement | null>(null)
  const own = (node: HTMLElement | null) => {
    box.current = node
    if (typeof ref === "function") ref(node)
    else if (ref) ref.current = node
  }
  // The open card stands on the spot too, turned to the side with more room (across and up or down) where the edge of
  // what clips it would cut it, no wider than that room. The pin stays where it is under the pointer, empty
  const [fit, setFit] = useState<CardFit | null>(null)
  useLayoutEffect(() => {
    const pin = box.current?.getBoundingClientRect()
    const shown = cardBox.current ? ownSize(cardBox.current) : null
    // eslint-disable-next-line react-hooks/set-state-in-effect -- measured as it opens, before it paints
    setFit(opened && pin && shown && box.current ? fitCard(corner, pin, shown, clipOf(box.current)) : null)
  }, [opened, corner])

  const place: CSSProperties = {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    ...(scale !== 1 ? ({ "--comment-pin-scale": 1 / scale } as CSSProperties) : null),
    ...style,
  }
  const data = {
    "data-tone": tone,
    "data-corner": corner,
    "data-selected": selected ? "" : undefined,
    "data-dimmed": dimmed ? "" : undefined,
    "data-open": opened ? "" : undefined,
  }
  const cardCorner = fit?.corner ?? corner
  // Open, the people stay, hidden under the card: a press that began on them as the card opened under the pointer (a
  // tap's mouseenter) still ends on the pin
  const content = opened ? (
    <>
      {children}
      <span ref={cardBox} className={s.Card} data-corner={cardCorner} style={cardPlace(corner, cardCorner, fit?.width)}>
        {card.people}
        <span>
          <span className={s.Author}>{card.author}</span>
          {card.time != null ? (
            <>
              {" "}
              <span className={s.Time} title={card.timeTitle}>
                {card.time}
              </span>
            </>
          ) : null}
        </span>
        <span className={s.Text}>{card.text}</span>
        {card.replies != null ? <span className={s.Replies}>{card.replies}</span> : null}
      </span>
    </>
  ) : (
    children
  )

  if (!onClick && !card)
    return (
      <span {...rest} ref={own} role="img" aria-label={ariaLabel} className={clsx(s.CommentPin, className)} style={place} {...data}>
        {children}
      </span>
    )
  return (
    <button
      {...rest}
      ref={own}
      type="button"
      aria-label={ariaLabel}
      className={clsx(s.CommentPin, className)}
      style={place}
      {...data}
      onMouseEnter={(event) => {
        onMouseEnter?.(event)
        setHovered(true)
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event)
        setHovered(false)
      }}
      onFocus={(event) => {
        onFocus?.(event)
        setHovered(true)
      }}
      onBlur={(event) => {
        onBlur?.(event)
        setHovered(false)
      }}
      onClick={onClick}
    >
      {content}
    </button>
  )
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

export type CommentPinLeaderProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  /** The pin's spot, as the pin's own `x` and `y` */
  x: number
  y: number
  /** The edge of the box the thread stands beyond */
  side: "left" | "right"
  /** How far past the box's edge the line runs, in the box's own pixels (its frame and the gap to the thread) */
  overhang?: number
  /** The box's own scale, as the pin's: the line stays as thin on the page */
  scale?: number
  className?: string
  style?: CSSProperties
}

/**
 * The leader from a pin to its thread beside the box, as a design tool's annotation: a dashed line in the ring's color
 * from the spot to the box's edge and past it.
 */
export const CommentPinLeader = ({ x, y, side, overhang = 0, scale = 1, className, style, ...rest }: CommentPinLeaderProps) => {
  const right = side === "right"
  return (
    <span
      {...rest}
      aria-hidden="true"
      className={clsx(s.Leader, className)}
      data-side={side}
      style={{
        top: `${y * 100}%`,
        ...(right ? { left: `${x * 100}%` } : { right: `${(1 - x) * 100}%` }),
        width: `calc(${(right ? 1 - x : x) * 100}% + ${overhang}px)`,
        ...(scale !== 1 ? ({ "--comment-pin-scale": 1 / scale } as CSSProperties) : null),
        ...style,
      }}
    />
  )
}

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
  // The outline drawn inside the image: its edges half a line in, a three-quarter circle and a pointed corner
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
