"use client"

import clsx from "clsx"
import { createContext, useContext, useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react"
import { Button } from "../Button"
import { FileBlank, FileDocument, ImageSquare, X } from "../Icon"
import { Image } from "../Image"
import s from "@plexui/styles/components/Attachment/Attachment.module.css"

/** How a group lays its attachments out: a row that wraps (a field's) or a sent message's gallery */
export type AttachmentGroupLayout = "row" | "gallery"

const AttachmentGroupContext = createContext(false)

export type AttachmentGroupProps = {
  children: ReactNode
  /**
   * `row` wraps the tiles at their size, as a field shows what is attached to it. `gallery` shows a sent message's:
   * one picture alone at its own shape, more two to a row and square (`--attachment-gallery-columns`).
   * @default "row"
   */
  layout?: AttachmentGroupLayout
  /** What the list is, read out with it (such as "Attached images") */
  "aria-label"?: string
  className?: string
  style?: CSSProperties
}

/** Attachments lined up: a list, each one an item of it */
export const AttachmentGroup = ({ children, layout = "row", "aria-label": ariaLabel, className, style }: AttachmentGroupProps) => (
  <AttachmentGroupContext.Provider value>
    <div role="list" aria-label={ariaLabel} className={clsx(s.Group, className)} style={style} data-layout={layout}>
      {children}
    </div>
  </AttachmentGroupContext.Provider>
)

const isImageFile = (file: File) => file.type.startsWith("image/")

/** A file's size as a person reads it */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** A file's line: its kind from its extension (PDF) and its size */
const fileLine = (file: File) => {
  const dot = file.name.lastIndexOf(".")
  const kind = dot > 0 ? file.name.slice(dot + 1).toUpperCase() : ""
  return [kind, formatFileSize(file.size)].filter(Boolean).join(" · ")
}

const fileSymbol = (name: string | undefined, type: string | undefined) => {
  if (type?.startsWith("image/")) return <ImageSquare />
  if (type === "application/pdf" || (name && /\.(pdf|docx?|txt|rtf|md)$/i.test(name))) return <FileDocument />
  return <FileBlank />
}

export type AttachmentProps = {
  /** The picture: a URL, a data URL or an object URL */
  src?: string
  /**
   * A file attached: an image shows its picture (an object URL made and revoked with it), any other file its symbol,
   * name and line (its kind and size)
   */
  file?: File
  /** What it is called, read out and shown beside a file's symbol; the file's name by default */
  name?: string
  /** A file's line under its name; its kind and size by default */
  description?: ReactNode
  /** The picture's words; its name by default */
  alt?: string
  /** The picture's own size, for its shape before it loads (one alone in a gallery) */
  width?: number
  height?: number
  /** A press opens it (an ImageViewer); the tile is then a button */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** Shows the remove at its corner */
  onRemove?: () => void
  /** The remove's name; "Remove" and its name by default */
  removeLabel?: string
  /** Neither a press nor the remove takes it */
  disabled?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * A file attached to a message: its picture filling a square tile, or a file's symbol, name and line, with a remove at
 * its corner. In an `AttachmentGroup`, a row of them (a field's) or a sent message's gallery.
 */
export const Attachment = ({
  src,
  file,
  name,
  description,
  alt,
  width,
  height,
  onClick,
  onRemove,
  removeLabel,
  disabled,
  className,
  style,
}: AttachmentProps) => {
  const inGroup = useContext(AttachmentGroupContext)
  const [fileUrl, setFileUrl] = useState<{ file: File; url: string } | null>(null)
  const [loadedRatio, setLoadedRatio] = useState<number | null>(null)

  const pictured = file && !src && isImageFile(file)
  useEffect(() => {
    if (!pictured || typeof URL.createObjectURL !== "function") return
    const url = URL.createObjectURL(file)
    // An object URL is made and revoked with its file, a pair only an effect keeps (StrictMode runs it twice)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFileUrl({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [pictured, file])

  const picture = src ?? (pictured && fileUrl?.file === file ? fileUrl.url : undefined)
  const kind = src || pictured ? "picture" : "file"
  const label = name ?? file?.name ?? alt ?? "Attachment"
  const ratio = width && height ? width / height : loadedRatio

  const shown =
    kind === "picture" ? (
      <Image
        src={picture}
        alt={alt ?? label}
        width={width}
        height={height}
        className={s.Picture}
        onLoad={(event) => {
          const image = event.currentTarget
          if (!(width && height) && image.naturalHeight > 0) setLoadedRatio(image.naturalWidth / image.naturalHeight)
        }}
      />
    ) : (
      <>
        <span className={s.Symbol} aria-hidden="true">
          {fileSymbol(name ?? file?.name, file?.type)}
        </span>
        <span className={s.Text}>
          <span className={s.Name}>{label}</span>
          {(description ?? (file ? fileLine(file) : null)) != null ? <span className={s.Line}>{description ?? (file ? fileLine(file) : null)}</span> : null}
        </span>
      </>
    )

  return (
    <div
      role={inGroup ? "listitem" : undefined}
      className={clsx(s.Attachment, className)}
      style={ratio ? ({ "--attachment-ratio": ratio, ...style } as CSSProperties) : style}
      data-kind={kind}
      data-removable={onRemove ? "" : undefined}
    >
      {onClick ? (
        <button type="button" className={s.Media} aria-label={kind === "picture" ? label : undefined} disabled={disabled} onClick={onClick}>
          {shown}
        </button>
      ) : (
        <div className={s.Media}>{shown}</div>
      )}
      {onRemove ? (
        <span className={s.Remove}>
          <Button color="secondary" variant="solid" size="3xs" pill uniform aria-label={removeLabel ?? `Remove ${label}`} disabled={disabled} onClick={onRemove}>
            <X />
          </Button>
        </span>
      ) : null}
    </div>
  )
}
