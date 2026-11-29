import type { ReactElement } from "react"
import { Button, type ButtonProps } from "../Button/Button"
import type { IconProps } from "../Icon/createIcon"

export type IconButtonProps = Omit<ButtonProps, "children" | "uniform" | "block" | "accessibilityLabel"> & {
  /** The icon, an element of `@plexui/react-native/icons` (or another set): it takes the button's color and size. */
  icon: ReactElement<IconProps>
  /** What the button does, for assistive technologies: an icon alone says nothing to them. */
  accessibilityLabel: string
}

/**
 * A button with an icon alone, as wide as it is tall: a circle on iOS (in glass with `mobileMaterial="glass"`, as
 * the bar buttons of iOS 26, or in clear glass with `mobileMaterial="clear"` over a photo, a video or a color, the
 * Camera's controls; `clear-light` over a bright one), a circle on Android too (clear: the translucent gray, over a
 * light blur on the web), in Android's button colors (the bar's glass circle in a
 * Toolbar), with a 48dp touch target.
 * @default variant "ghost"
 */
export function IconButton({ icon, variant = "ghost", ...rest }: IconButtonProps) {
  return (
    <Button uniform variant={variant} {...rest}>
      {icon}
    </Button>
  )
}
