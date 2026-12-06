import { defineComponent, h, inject, provide, type ButtonHTMLAttributes, type HTMLAttributes, type InjectionKey, type PropType } from "vue"
import s from "@plexui/styles/components/ReactionChip/ReactionChip.module.css"
import { Button } from "../Button/index.js"
import { EmojiAdd } from "../Icon/index.js"
import { Tooltip } from "../Tooltip/index.js"

// Vue port of packages/ui/src/components/ReactionChip/ReactionChip.tsx: an outlined Button, in the info color with its
// selected fill where one's own is among them, in a Tooltip with the people who gave it.

/** A chip's height, the control scale's: `2xs` is 24px, a design tool's. */
export type ReactionChipSize = "3xs" | "2xs" | "xs" | "sm"

const ReactionChipGroupKey: InjectionKey<{ size: () => ReactionChipSize | undefined }> = Symbol("ReactionChipGroup")

/**
 * A reaction's count as messengers print it: as it is to 999, then in thousands with a tenth kept (1K, 1.2K, 12K),
 * millions (1.2M) and billions (1.2T). React Native's `formatReactionCount`.
 */
export function formatReactionCount(count: number): string {
  const value = Math.max(0, Math.floor(count))
  const step = (unit: number, tenth: number, suffix: string) => {
    const decimal = Math.floor((value % unit) / tenth)
    return `${Math.floor(value / unit)}${decimal !== 0 ? `.${decimal}` : ""}${suffix}`
  }
  if (value >= 1e9) return step(1e9, 1e8, "T")
  if (value >= 1e6) return step(1e6, 1e5, "M")
  if (value >= 1e3) return step(1e3, 102, "K")
  return `${value}`
}

const ReactionChipComponent = defineComponent({
  name: "ReactionChip",
  inheritAttrs: false,
  props: {
    /** The emoji given, a character; the `emoji` slot takes a picture of the app's own */
    emoji: { type: String, default: undefined },
    /** How many gave it */
    count: { type: Number, required: true },
    /** One's own is among them: the chip in the accent, `aria-pressed`. `v-model:pressed` */
    pressed: { type: Boolean, default: false },
    /** Who gave it: shown on hover, and read with the chip's name */
    people: { type: Array as PropType<readonly string[]>, default: undefined },
    /** Height, on the control scale. @default the group's, else "2xs" (24px) */
    size: String as PropType<ReactionChipSize>,
    disabled: { type: Boolean, default: undefined },
  },
  emits: {
    /** A press, with what it asks for: one's own added (`true`) or taken back (`false`) */
    "update:pressed": (pressed: boolean) => typeof pressed === "boolean",
    "click": (event: MouseEvent) => {
      void event
      return true
    },
  },
  setup(props, { attrs, slots, emit }) {
    const group = inject(ReactionChipGroupKey, null)
    return () => {
      const shown = formatReactionCount(props.count)
      const names = props.people?.length ? props.people.join(", ") : undefined
      const ariaLabel = (attrs["aria-label"] as string | undefined) ?? (props.emoji != null && !slots.emoji ? `${props.emoji} ${shown}${names ? `: ${names}` : ""}` : undefined)
      const chip = h(
        Button,
        {
          ...attrs,
          "color": props.pressed ? "info" : "secondary",
          "variant": "outline",
          "pill": true,
          "selected": props.pressed,
          "size": props.size ?? group?.size() ?? "2xs",
          "disabled": props.disabled,
          "aria-pressed": props.pressed ? "true" : "false",
          "aria-label": ariaLabel,
          "class": [s.ReactionChip, attrs.class],
          "data-reaction-chip": "",
          "onClick": (event: MouseEvent) => {
            emit("click", event)
            if (!event.defaultPrevented) emit("update:pressed", !props.pressed)
          },
        },
        {
          default: () => [
            h("span", { "class": s.Emoji, "aria-hidden": ariaLabel != null ? "true" : undefined }, slots.emoji?.() ?? props.emoji),
            h("span", { class: s.Count }, shown),
          ],
        },
      )
      // The tooltip stays while no one is named (it opens on nothing then), so the button isn't remade and keeps the focus
      return h(Tooltip, { content: names ?? null }, { default: () => chip })
    }
  },
})

type ReactionChipOwnProps = InstanceType<typeof ReactionChipComponent>["$props"]

/** ReactionChip props plus the native attributes that fall through to its button. */
export type ReactionChipProps = ReactionChipOwnProps & Omit<ButtonHTMLAttributes, keyof ReactionChipOwnProps>

/**
 * An emoji people answered with, once with how many gave it, as a design tool's thread and a messenger draw it under a
 * message: outlined, in the accent where one's own is among them; a press adds one's own or takes it back; who gave it
 * on hover. In a `ReactionChipGroup` with a `ReactionChipAdd` at its end.
 */
export const ReactionChip = ReactionChipComponent as typeof ReactionChipComponent & { new (): { $props: ReactionChipProps } }

const ReactionChipGroupComponent = defineComponent({
  name: "ReactionChipGroup",
  props: {
    /** The height of its chips and its add */
    size: String as PropType<ReactionChipSize>,
  },
  setup(props, { slots }) {
    provide(ReactionChipGroupKey, { size: () => props.size })
    return () => h("div", { "role": "group", "aria-label": "Reactions", "class": s.Group }, slots.default?.())
  },
})

/** The group's size plus the attributes that fall through to its row. */
export type ReactionChipGroupProps = Omit<HTMLAttributes, "size"> & { size?: ReactionChipSize }

/** A message's reactions: its chips in a row that wraps, named "Reactions" for assistive technologies (React `ReactionChip.Group`). */
export const ReactionChipGroup = ReactionChipGroupComponent as typeof ReactionChipGroupComponent & { new (): { $props: ReactionChipGroupProps } }

const ReactionChipAddComponent = defineComponent({
  name: "ReactionChipAdd",
  inheritAttrs: false,
  props: {
    /** @default the group's, else "2xs" */
    size: String as PropType<ReactionChipSize>,
  },
  setup(props, { attrs, slots }) {
    const group = inject(ReactionChipGroupKey, null)
    return () =>
      h(
        Button,
        { "color": "secondary", "variant": "outline", "pill": true, "uniform": true, "size": props.size ?? group?.size() ?? "2xs", "aria-label": "Add reaction", ...attrs },
        { default: () => slots.default?.() ?? h(EmojiAdd) },
      )
  },
})

/** The add's size plus the button attributes that fall through to it. */
export type ReactionChipAddProps = Omit<ButtonHTMLAttributes, "size"> & { size?: ReactionChipSize }

/**
 * A round outlined button for one's own reaction, at the end of the group: it opens the app's emoji picker (its click,
 * or as a `PopoverTrigger`). Named "Add reaction" by default (React `ReactionChip.Add`).
 */
export const ReactionChipAdd = ReactionChipAddComponent as typeof ReactionChipAddComponent & { new (): { $props: ReactionChipAddProps } }
