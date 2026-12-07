"use client"

import clsx from "clsx"
import { useMemo, useState } from "react"
import { controlLength, toCssVariables } from "../../lib/helpers"
import { type ControlSize, type SemanticColors, type Variants } from "../../types"
import s from "@plexui/styles/components/Avatar/Avatar.module.css"

type ImageStatus = undefined | "error" | "loaded"

export type AvatarProps = {
  /** Class name applied to the avatar */
  className?: string
  /**
   * Size of the avatar's width & height: pixels, or a step of the control scale (`"2xs"` … `"3xl"`, as a Button's or
   * an Input's), the initial at its own scale
   */
  size?: number | ControlSize
  /** Display a formatted count of overflow objects. */
  overflowCount?: number
  /** Name used to display initials from */
  name?: string
  /**
   * Color used for the avatar
   * @default secondary
   */
  color?: SemanticColors<"primary" | "secondary" | "success" | "info" | "discovery" | "danger">
  /**
   * Style variant of the avatar: `soft`, a light fill under a dark initial, or `solid`, a deep fill under a white one,
   * in the color (or the person's hue). `gradient` is `solid` with `gradient` (a count keeps the soft fill)
   * @default soft
   */
  variant?: Variants<"soft" | "solid"> | "gradient"
  /**
   * The fill as a gradient, the messenger's: one of seven colors from top to bottom, lighter at the top, `solid` under
   * a white initial or `soft` a tint of it under a dark one. It goes by `person`, else by `color` (the nearest one), else
   * by its name, the same each time. A count keeps its flat fill.
   * @default false
   */
  gradient?: boolean
  /**
   * How many letters stand for the name: one, its first, or two, the first and the last word's (one for a single word)
   * @default 1
   */
  initials?: 1 | 2
  /**
   * A person's own hue, apart from the semantic colors, in place of `color`: one of twelve, as a design tool gives each
   * person in a file. A number takes them in order (0 the first, going round); a string (an id, a name) the same hue
   * each time. Soft is its tint under it darkened; solid the hue deep under a white initial. With a gradient, one of the
   * seven gradients, in order the same way.
   */
  person?: number | string
  /** URL of the image to display as the avatar */
  imageUrl?: string
  /** Icon to render in the avatar circle */
  Icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
  /** Optional click handler, which also enables semantic interactions */
  onClick?: () => void
  /** Optional pointer handler, which also enables semantic interactions */
  onPointerDown?: () => void
}

/** The person hues an Avatar takes (`person`), apart from the semantic colors. */
export const AVATAR_PERSON_HUES = 12

/**
 * Which of the twelve person hues (1 to 12) a person takes: a number in order (0 the first, going round), or a string (an
 * id, a name) as the same hue each time.
 */
export function avatarPersonHue(person: number | string): number {
  let index: number
  if (typeof person === "number") index = Math.trunc(person)
  else {
    index = 0
    for (const char of person) index = (index * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  }
  return (((index % AVATAR_PERSON_HUES) + AVATAR_PERSON_HUES) % AVATAR_PERSON_HUES) + 1
}

/** The messenger's seven gradients (`variant="gradient"`), in the order `person` takes them. */
export const AVATAR_GRADIENTS = ["red", "orange", "violet", "green", "cyan", "blue", "pink"] as const
export type AvatarGradient = (typeof AVATAR_GRADIENTS)[number]

/** A color the avatar was given, as the nearest gradient; the secondary default goes by the name. */
const GRADIENT_OF: Partial<Record<string, number>> = { danger: 0, discovery: 2, success: 3, info: 5, primary: 5 }

const hashOf = (text: string) => {
  let hash = 0
  for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return hash
}

/**
 * Which of the seven gradients a `gradient` avatar takes: a person's by their place (a number, 0 the first, going
 * round) or the same one each time for an id; else the nearest to its color; else the same one each time for its name.
 * The same rule as @plexui/react-native's.
 */
export function avatarGradient({ person, color = "secondary", name = "" }: { person?: number | string; color?: string; name?: string }): AvatarGradient {
  const count = AVATAR_GRADIENTS.length
  if (person != null && person !== "") {
    const index = typeof person === "number" ? Math.trunc(person) : hashOf(person)
    return AVATAR_GRADIENTS[((index % count) + count) % count]
  }
  return AVATAR_GRADIENTS[GRADIENT_OF[color] ?? hashOf(name.trim()) % count]
}

export const Avatar = (props: AvatarProps) => {
  // Validate the image url before sending to the component
  const validImageUrl = validateImageUrl(props.imageUrl)

  // Keying off of imageUrl allows us to refresh imageStatus automatically through React rendering
  return <AvatarInner {...props} imageUrl={validImageUrl} key={validImageUrl} />
}

export const AvatarInner = (props: AvatarProps) => {
  const {
    className,
    size,
    overflowCount,
    name,
    color = "secondary",
    variant = "soft",
    gradient = false,
    initials = 1,
    person,
    imageUrl,
    Icon,
    // asChild support
    ...restProps
  } = props
  const [imageStatus, setImageStatus] = useState<ImageStatus>()
  const isInteractive = !!(restProps.onPointerDown || restProps.onClick)
  const TagName = isInteractive ? "button" : "span"
  // `gradient` is a solid gradient. A count keeps a flat fill, the soft one for `gradient`: it is no one's picture
  const shownVariant = variant === "gradient" ? (overflowCount ? "soft" : "solid") : variant
  const graded = (variant === "gradient" || gradient) && !overflowCount

  return (
    <TagName
      className={clsx(s.Avatar, className)}
      style={toCssVariables({
        "avatar-size": controlLength(size),
      })}
      role={isInteractive ? undefined : "presentation"}
      // An interactive avatar is a button; name it by the full name, not the initial
      aria-label={isInteractive ? name : undefined}
      data-color={color}
      data-variant={shownVariant}
      data-person={person == null || person === "" || graded ? undefined : avatarPersonHue(person)}
      data-gradient={graded ? avatarGradient({ person, color, name }) : undefined}
      // A count of the rest: in a group it stands over the picture before it, so it reads whole
      data-overflow={overflowCount ? "" : undefined}
      type={isInteractive ? "button" : undefined}
      {...restProps}
    >
      {(() => {
        // Render a placeholder layer (initials / overflow / icon) behind the
        // image so slow networks never leave the avatar visually empty while
        // the image is loading. The image overlays it once loaded and hides
        // it when it fails — either way the avatar is never blank.
        const placeholder = overflowCount ? (
          <AvatarOverflowCount count={overflowCount} />
        ) : Icon ? (
          <Icon className={s.AvatarIcon} />
        ) : (
          <AvatarInitial name={name} count={initials} />
        )

        if (imageUrl && imageStatus !== "error") {
          return (
            <>
              {placeholder}
              <AvatarImage
                status={imageStatus}
                url={imageUrl}
                onError={() => setImageStatus("error")}
                onLoad={() => setImageStatus("loaded")}
              />
            </>
          )
        }
        return placeholder
      })()}
    </TagName>
  )
}

const validateImageUrl = (imageUrl?: string): string | undefined => {
  if (!imageUrl) {
    return
  }

  // Avoid specific pattern of images from gravatar.com, which use a pair of initials, instead of a single initial.
  if (imageUrl.includes("gravatar.com") && imageUrl.includes("cdn.auth0.com")) {
    return
  }

  return imageUrl
}

const AvatarImage = ({
  url,
  status,
  onLoad,
  onError,
}: {
  url: string
  status: ImageStatus
  onLoad: () => void
  onError: () => void
}) => {
  return (
    <span className={s.AvatarImageContainer}>
      <img
        // An image that loaded before hydration fired its load event before
        // React listened for it, and React does not replay it: read the
        // element instead
        ref={(img) => {
          if (img && status !== "loaded" && img.complete && img.naturalWidth > 0) onLoad()
        }}
        src={url}
        className={s.AvatarImage}
        data-loaded={status === "loaded" ? "" : undefined}
        onLoad={onLoad}
        onError={onError}
        alt=""
        role="presentation"
      />
    </span>
  )
}

/**
 * The name's letters: its first character, past any leading space and whole even when it is an emoji (a surrogate
 * pair), or with two the first and the last word's (one for a single word). The same rule on every kit.
 */
export function avatarInitials(name: string, count: 1 | 2 = 1): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = (word: string | undefined) => (word ? (Array.from(word)[0] ?? "") : "")
  return (count === 2 && words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0])).toUpperCase()
}

const AvatarInitial = ({ name = "", count }: { name?: string; count: 1 | 2 }) => {
  const letters = useMemo(() => avatarInitials(name, count), [name, count])

  // Two letters stand smaller
  return (
    <span className={s.AvatarInitial} data-initials={Array.from(letters).length > 1 ? 2 : undefined}>
      {letters}
    </span>
  )
}

const AvatarOverflowCount = ({ count }: { count: number }) => {
  const formattedCount = useMemo<string>(() => {
    return new Intl.NumberFormat("en", {
      notation: "compact",
      compactDisplay: "short",
      maximumFractionDigits: 0,
    })
      .format(count)
      .toLocaleLowerCase()
  }, [count])

  return (
    <span className={s.AvatarOverflowCount} data-letter-count={formattedCount.length}>
      <span className={s.AvatarOverflowCountSymbol}>+</span>
      {formattedCount}
    </span>
  )
}
