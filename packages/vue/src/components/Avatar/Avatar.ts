import { defineComponent, h, onMounted, ref, type Component, type HTMLAttributes, type PropType, type Ref, type VNode } from "vue"
import type { ControlSize, SemanticColors, Variants } from "@plexui/styles/types"
import { controlLength, toCssVariables } from "../../lib/helpers.js"
import s from "@plexui/styles/components/Avatar/Avatar.module.css"

// Vue port of packages/ui/src/components/Avatar/Avatar.tsx. Props, defaults
// and rendered attributes match React 1:1 (checked by the parity tests).
//
// React spreads every prop it does not use (`onClick`, `onPointerDown`, `id`,
// `style`, ...) onto the root after its own attributes. Here those arrive as
// `attrs` and are spread last the same way, so a caller's `role`, `type` or
// `style` wins. A `click` or `pointerdown` listener makes the avatar a button.

type ImageStatus = undefined | "error" | "loaded"

export type AvatarColor = SemanticColors<"primary" | "secondary" | "success" | "info" | "discovery" | "danger">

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
 */
export function avatarGradient({ person, color = "secondary", name = "" }: { person?: number | string; color?: string; name?: string }): AvatarGradient {
  const count = AVATAR_GRADIENTS.length
  if (person != null && person !== "") {
    const index = typeof person === "number" ? Math.trunc(person) : hashOf(person)
    return AVATAR_GRADIENTS[((index % count) + count) % count]
  }
  return AVATAR_GRADIENTS[GRADIENT_OF[color] ?? hashOf(name.trim()) % count]
}

const avatarProps = {
  /** Size of the avatar's width & height: pixels, or a step of the control scale (`"2xs"` … `"3xl"`) */
  size: [Number, String] as PropType<number | ControlSize>,
  /** Display a formatted count of overflow objects. */
  overflowCount: Number,
  /** Name used to display initials from */
  name: String,
  /** Color used for the avatar. @default "secondary" */
  color: { type: String as PropType<AvatarColor>, default: "secondary" },
  /**
   * Style variant of the avatar: `soft`, a light fill under a dark initial, or `solid`, a deep fill under a white one,
   * in the color (or the person's hue). `gradient` is `solid` with `gradient` (a count keeps the soft fill).
   * @default "soft"
   */
  variant: { type: String as PropType<Variants<"soft" | "solid"> | "gradient">, default: "soft" },
  /**
   * The fill as a gradient, the messenger's: one of seven colors from top to bottom, lighter at the top, `solid` under
   * a white initial or `soft` a tint of it under a dark one. It goes by `person`, else by `color` (the nearest one), else
   * by its name. A count keeps its flat fill. @default false
   */
  gradient: { type: Boolean, default: false },
  /** How many letters stand for the name: its first, or the first and the last word's (one for a single word). @default 1 */
  initials: { type: Number as PropType<1 | 2>, default: 1 },
  /**
   * A person's own hue, apart from the semantic colors, in place of `color`: one of twelve, as a design tool gives each
   * person in a file. A number takes them in order (0 the first, going round); a string (an id, a name) the same hue
   * each time. Soft is its tint under it darkened; solid the hue deep under a white initial. With a gradient, one of the
   * seven gradients, in order the same way.
   */
  person: [Number, String] as PropType<number | string>,
  /** URL of the image to display as the avatar */
  imageUrl: String,
  /** Icon component to render in the avatar circle (e.g. `Robot` from `@plexui/vue/components/Icon`) */
  Icon: [Object, Function] as PropType<Component>,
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

const renderImage = (
  url: string,
  status: ImageStatus,
  onLoad: () => void,
  onError: () => void,
  imgRef: Ref<HTMLImageElement | null>,
) =>
  h("span", { class: s.AvatarImageContainer }, [
    h("img", {
      "ref": imgRef,
      "onLoad": onLoad,
      "onError": onError,
      "src": url,
      "class": s.AvatarImage,
      "data-loaded": status === "loaded" ? "" : undefined,
      "alt": "",
      "role": "presentation",
    }),
  ])

/**
 * The name's letters: its first character, past any leading space and whole even when it is an emoji (a surrogate
 * pair), or with two the first and the last word's (one for a single word). The same rule on every kit.
 */
export function avatarInitials(name: string, count: 1 | 2 = 1): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = (word: string | undefined) => (word ? (Array.from(word)[0] ?? "") : "")
  return (count === 2 && words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0])).toUpperCase()
}

// Two letters stand smaller
const renderInitial = (name = "", count: 1 | 2 = 1) => {
  const letters = avatarInitials(name, count)
  return h("span", { "class": s.AvatarInitial, "data-initials": Array.from(letters).length > 1 ? 2 : undefined }, letters)
}

const renderOverflowCount = (count: number) => {
  const formattedCount = new Intl.NumberFormat("en", {
    notation: "compact",
    compactDisplay: "short",
    maximumFractionDigits: 0,
  })
    .format(count)
    .toLocaleLowerCase()

  return h("span", { "class": s.AvatarOverflowCount, "data-letter-count": formattedCount.length }, [
    h("span", { class: s.AvatarOverflowCountSymbol }, "+"),
    formattedCount,
  ])
}

const AvatarInner = defineComponent({
  name: "AvatarInner",
  inheritAttrs: false,
  props: avatarProps,
  setup(props, { attrs }) {
    const imageStatus = ref<ImageStatus>()
    const img = ref<HTMLImageElement | null>(null)

    // An image that loaded before hydration fired its load event before Vue
    // listened for it: read the element instead, as React does
    onMounted(() => {
      if (img.value && imageStatus.value !== "loaded" && img.value.complete && img.value.naturalWidth > 0) {
        imageStatus.value = "loaded"
      }
    })

    return () => {
      const { class: className, ...restAttrs } = attrs
      const isInteractive = !!(attrs.onPointerdown || attrs.onClick)
      const { imageUrl, overflowCount, Icon } = props
      // `gradient` is a solid gradient. A count keeps a flat fill, the soft one for `gradient`: it is no one's picture
      const shownVariant = props.variant === "gradient" ? (overflowCount ? "soft" : "solid") : props.variant
      const graded = (props.variant === "gradient" || props.gradient) && !overflowCount

      // Render a placeholder layer (initials / overflow / icon) behind the
      // image so slow networks never leave the avatar visually empty while
      // the image is loading. The image overlays it once loaded and hides
      // it when it fails, so the avatar is never blank.
      const placeholder = overflowCount
        ? renderOverflowCount(overflowCount)
        : Icon
          ? h(Icon, { class: s.AvatarIcon })
          : renderInitial(props.name, props.initials)

      const children: VNode[] =
        imageUrl && imageStatus.value !== "error"
          ? [
              placeholder,
              renderImage(
                imageUrl,
                imageStatus.value,
                () => (imageStatus.value = "loaded"),
                () => (imageStatus.value = "error"),
                img,
              ),
            ]
          : [placeholder]

      return h(
        isInteractive ? "button" : "span",
        {
          "class": [s.Avatar, className],
          "style": toCssVariables({ "avatar-size": controlLength(props.size) }),
          "role": isInteractive ? undefined : "presentation",
          // An interactive avatar is a button; name it by the full name, not the initial
          "aria-label": isInteractive ? props.name : undefined,
          "data-color": props.color,
          "data-variant": shownVariant,
          "data-person": props.person == null || props.person === "" || graded ? undefined : avatarPersonHue(props.person),
          "data-gradient": graded ? avatarGradient({ person: props.person, color: props.color, name: props.name }) : undefined,
          // A count of the rest: in a group it stands over the picture before it, so it reads whole
          "data-overflow": overflowCount ? "" : undefined,
          "type": isInteractive ? "button" : undefined,
          ...restAttrs,
        },
        children,
      )
    }
  },
})

const AvatarComponent = defineComponent({
  name: "Avatar",
  inheritAttrs: false,
  props: avatarProps,
  setup(props, { attrs }) {
    // Keying off of imageUrl remounts the avatar when it changes, which
    // resets the image status, as React's `key={validImageUrl}` does
    return () => {
      const validImageUrl = validateImageUrl(props.imageUrl)
      return h(AvatarInner, { ...attrs, ...props, imageUrl: validImageUrl, key: validImageUrl })
    }
  },
})

type AvatarOwnProps = InstanceType<typeof AvatarComponent>["$props"]

/**
 * Avatar props plus the attributes and listeners that fall through to the root,
 * as React's rest props do. `onClick` / `onPointerdown` make the avatar interactive.
 */
export type AvatarProps = AvatarOwnProps & Omit<HTMLAttributes, keyof AvatarOwnProps>

export const Avatar = AvatarComponent as typeof AvatarComponent & { new (): { $props: AvatarProps } }
