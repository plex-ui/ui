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
  const own = (node: HTMLElement | null) => {
    box.current = node
    if (typeof ref === "function") ref(node)
    else if (ref) ref.current = node
  }
  // An open card the edge of what clips it would cut opens to the side with more room, no wider than that room
  const [fit, setFit] = useState<{ left: boolean; width: number } | null>(null)
  useLayoutEffect(() => {
    const at = box.current?.getBoundingClientRect()
    const parent = box.current ? clipOf(box.current) : null
    if (!opened || !at || !parent || (at.left >= parent.left && at.right <= parent.right)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- measured as it opens, before it paints
      setFit(null)
      return
    }
    const spot = corner.endsWith("right") ? at.right : at.left
    setFit({ left: spot - parent.left > parent.right - spot, width: Math.max(spot - parent.left, parent.right - spot) })
  }, [opened, corner])
  const shown = opened && fit ? (`${corner.split("-")[0]}-${fit.left ? "right" : "left"}` as CommentPinCorner) : corner

  const place: CSSProperties = {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    ...(scale !== 1 ? ({ "--comment-pin-scale": 1 / scale } as CSSProperties) : null),
    ...(opened && fit ? { maxWidth: fit.width } : null),
    ...style,
  }
  const data = {
    "data-tone": tone,
    "data-corner": shown,
    "data-selected": selected ? "" : undefined,
    "data-dimmed": dimmed ? "" : undefined,
    "data-open": opened ? "" : undefined,
  }
  const content = opened ? (
    <span className={s.Card}>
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

/** The edges that would cut an open card: the nearest box that clips what overflows it, else the window's */
function clipOf(node: HTMLElement): { left: number; right: number } {
  const view = node.ownerDocument.defaultView
  let at = node.parentElement
  while (at && view) {
    if (view.getComputedStyle(at).overflowX !== "visible") {
      const { left, right } = at.getBoundingClientRect()
      return { left, right }
    }
    at = at.parentElement
  }
  return { left: 0, right: node.ownerDocument.documentElement.clientWidth }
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
