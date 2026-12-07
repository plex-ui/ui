import { defineComponent, h, mergeProps, type HTMLAttributes, type PropType } from "vue"
import s from "@plexui/styles/components/UnreadDot/UnreadDot.module.css"

// Vue port of packages/ui/src/components/UnreadDot/UnreadDot.tsx. Attributes fall through to the <span>, as React
// spreads them; an aria-label makes it an image a screen reader names.

const UnreadDotComponent = defineComponent({
  name: "UnreadDot",
  inheritAttrs: false,
  props: {
    /** The dot of a Button of this size: a third of its icon, 18px on a desktop at each size, 20px on a phone for `md` and `lg`. @default "md" */
    size: { type: String as PropType<"sm" | "md" | "lg">, default: "md" },
  },
  setup(props, { attrs }) {
    return () => {
      const named = attrs["aria-label"] != null || attrs["aria-labelledby"] != null
      return h("span", mergeProps({ "class": s.UnreadDot, "data-size": props.size, "role": named ? "img" : undefined, "aria-hidden": named ? undefined : "true" }, attrs))
    }
  },
})

type UnreadDotOwnProps = InstanceType<typeof UnreadDotComponent>["$props"]

/** UnreadDot props plus the native attributes that fall through to the <span>. */
export type UnreadDotProps = UnreadDotOwnProps & Omit<HTMLAttributes, keyof UnreadDotOwnProps>

/**
 * Something new for the reader, standing alone: a list row's unread mark, in the size and the color of a Button's
 * `dot`. With an `aria-label` it is an image a screen reader names; without one it is hidden from it.
 */
export const UnreadDot = UnreadDotComponent as typeof UnreadDotComponent & { new (): { $props: UnreadDotProps } }
