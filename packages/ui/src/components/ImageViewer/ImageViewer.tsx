"use client"

import clsx from "clsx"
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { Button } from "../Button"
import { Dialog } from "../Dialog"
import { ChevronLeftLg, ChevronRightLg, X } from "../Icon"
import { Image } from "../Image"
import s from "@plexui/styles/components/ImageViewer/ImageViewer.module.css"

export type ImageViewerImage = {
  src: string
  /** Its words, read out; the count ("2 of 5") by default */
  alt?: string
  /** Its own size: it shows at most at it, keeping its shape before it loads */
  width?: number
  height?: number
}

export type ImageViewerProps = {
  images: readonly ImageViewerImage[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** The picture shown, controlled */
  index?: number
  /** The picture shown first, uncontrolled */
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** The count over the pictures, also the viewer's name */
  countLabel?: (index: number, total: number) => string
  previousLabel?: string
  nextLabel?: string
  closeLabel?: string
  className?: string
}

/** How far a swipe goes before it moves to the next picture */
const SWIPE = 48

const wrap = (index: number, total: number) => (total > 0 ? ((index % total) + total) % total : 0)

/**
 * Pictures at their size over the page, one at a time: a fullscreen `Dialog` in the dark theme, the count and the
 * close on a bar over them, previous and next at the sides. ← and → (the other way round right to left), Home, End,
 * a swipe and the buttons go through them, round from the last to the first; Esc closes it. The ones beside the one
 * shown load ahead.
 */
export const ImageViewer = ({
  images,
  open,
  onOpenChange,
  index,
  defaultIndex = 0,
  onIndexChange,
  countLabel = (at, total) => `${at + 1} of ${total}`,
  previousLabel = "Previous image",
  nextLabel = "Next image",
  closeLabel = "Close",
  className,
}: ImageViewerProps) => {
  const [ownIndex, setOwnIndex] = useState(defaultIndex)
  const total = images.length
  const at = wrap(index ?? ownIndex, total)
  const shown = images[at] as ImageViewerImage | undefined
  const many = total > 1
  const swipe = useRef<{ id: number; x: number } | null>(null)
  // What had the focus as it opened (the picture pressed), which has it back as it closes
  const opener = useRef<HTMLElement | null>(null)
  const viewer = useRef<HTMLDivElement>(null)
  const stepped = useRef(at)

  const go = (next: number) => {
    const target = wrap(next, total)
    if (target === at) return
    if (index === undefined) setOwnIndex(target)
    onIndexChange?.(target)
  }

  // The pictures beside the one shown load ahead, so a step shows the next at once
  useEffect(() => {
    if (!open || !many) return
    for (const step of [-1, 1]) {
      const near = images[wrap(at + step, total)]
      if (near) new window.Image().src = near.src
    }
  }, [open, many, at, total, images])

  // A step keeps the keys: where the focus left the viewer (a browser that focuses no button it presses, a step button
  // redrawn under the press), the viewer has it, so the next arrow still steps
  useEffect(() => {
    if (stepped.current === at) return
    stepped.current = at
    const node = viewer.current
    if (open && node && !node.contains(node.ownerDocument.activeElement)) node.focus({ preventScroll: true })
  }, [open, at])

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!many || event.altKey || event.ctrlKey || event.metaKey) return
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
    let next: number | null = null
    if (event.key === "ArrowRight") next = at + (rtl ? -1 : 1)
    else if (event.key === "ArrowLeft") next = at + (rtl ? 1 : -1)
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = total - 1
    if (next == null) return
    event.preventDefault()
    go(next)
  }

  // A swipe by touch or a pen: across far enough, the next or the previous picture
  const swipeStart = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" && event.isPrimary) swipe.current = { id: event.pointerId, x: event.clientX }
  }
  const swipeEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current
    swipe.current = null
    if (!many || !start || start.id !== event.pointerId) return
    const moved = event.clientX - start.x
    if (Math.abs(moved) < SWIPE) return
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
    go(at + ((moved < 0) !== rtl ? 1 : -1))
  }

  const count = total ? countLabel(at, total) : ""
  const sized = shown?.width && shown.height ? shown : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        placement="fullscreen"
        mobilePlacement="fullscreen"
        showClose={false}
        className={s.Panel}
        onOpenAutoFocus={() => {
          const at = document.activeElement
          opener.current = at instanceof HTMLElement && at !== document.body ? at : null
        }}
        onCloseAutoFocus={(event) => {
          const at = opener.current
          opener.current = null
          if (!at?.isConnected) return
          event.preventDefault()
          at.focus()
        }}
      >
        <div ref={viewer} tabIndex={-1} className={clsx(s.ImageViewer, className)} data-theme="dark" onKeyDown={keys}>
          <div className={s.Bar}>
            <Dialog.Title className={s.Count}>
              <span aria-live="polite">{count}</span>
            </Dialog.Title>
            <Dialog.Close>
              <Button color="secondary" variant="soft" pill uniform aria-label={closeLabel}>
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <div className={s.Stage} onPointerDown={swipeStart} onPointerUp={swipeEnd} onPointerCancel={() => (swipe.current = null)}>
            {shown ? (
              <Image
                key={shown.src}
                src={shown.src}
                alt={shown.alt ?? count}
                width={shown.width}
                height={shown.height}
                className={s.Picture}
                data-sized={sized ? "" : undefined}
                style={sized ? ({ "--image-viewer-ratio": sized.width! / sized.height!, "--image-viewer-width": `${sized.width}px` } as CSSProperties) : undefined}
              />
            ) : null}
            {many ? (
              <>
                <span className={s.Step} data-step="previous">
                  <Button color="secondary" variant="soft" pill uniform size="lg" aria-label={previousLabel} onClick={() => go(at - 1)}>
                    <ChevronLeftLg />
                  </Button>
                </span>
                <span className={s.Step} data-step="next">
                  <Button color="secondary" variant="soft" pill uniform size="lg" aria-label={nextLabel} onClick={() => go(at + 1)}>
                    <ChevronRightLg />
                  </Button>
                </span>
              </>
            ) : null}
          </div>
        </div>
      </Dialog.Content>
    </Dialog>
  )
}
