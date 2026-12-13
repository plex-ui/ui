import { createContext, Fragment, isValidElement, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from "react"
import { ActivityIndicator, Animated, Easing, Platform, StyleSheet, View, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { iosRowInset, usePlainRows } from "../../internal/row"
import Svg, { Circle } from "react-native-svg"
import { flattenChildren } from "../../internal/children"
import { Glass, useAndroidClear } from "../../internal/Glass"
import { liquidGlassModule } from "../../internal/optional"
import { useAndroidGlass } from "../../internal/BarBackdrop"
import { useRipple } from "../../internal/ripple"
import { useReduceTransparency } from "../../internal/reduceTransparency"
import { curves } from "../../internal/motion"
import { accentText, androidClearFill, androidClearOverOf, barShadow, controlHighlight, dangerText, stateLayer, withAlpha } from "../../theme/material"
import { useLineGrowth, useTheme, useThemeOverrides } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text, TextColorProvider } from "../Text/Text"

/**
 * `accent` is the brand's accent (`colors.accent`, the tint), with its words in `colors.onAccent` on a fill: a section
 * in a brand of its own sets both on a nested ThemeProvider.
 */
export type ButtonColor = "primary" | "secondary" | "danger" | "success" | "info" | "discovery" | "caution" | "warning" | "accent"
export type ButtonVariant = "solid" | "soft" | "outline" | "ghost"
export type ControlSize = "3xs" | "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl"

export type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  /** @default "primary" */
  color?: ButtonColor
  /**
   * iOS's styles are Filled (`solid`), Tinted or Gray (`soft`) and Plain (`ghost`). `outline` is a line in the
   * button's color round a clear fill on iOS as on Android and the web (iOS has no outlined button of its own); its
   * Gray button is `color="secondary" variant="soft"`. @default "solid"
   */
  variant?: ButtonVariant
  /**
   * Height step of the Plex UI scale. iOS takes the native sizes of the phone layer (small 28, medium 34, large 50);
   * Android our steps around a 48dp button (32 up to sm, 40 at md and lg, the big 48 from xl).
   * @default "md"
   */
  size?: ControlSize
  /** A capsule, as @plexui/ui's: iOS's phone buttons are capsules anyway; on Android it is `shape="round"`. */
  pill?: boolean
  /**
   * The shape on Android: 8dp corners (`square`), Telegram's main button, or a pill (`round`), as its round screens draw
   * it. By default a filled, tinted or outlined button with a label takes ThemeProvider's `buttonShape` (`square`
   * unless the app chooses pills); an icon button (`uniform`), a text button (`ghost`) and a `pill` are round, as
   * Telegram's icon buttons and its dialogs' answers.
   */
  shape?: "round" | "square"
  /**
   * The glass of iOS 26 for a soft or ghost button (a colored one's label in its color, as `.glass` under a tint), or
   * its clear glass over a photo, a video or a color, in a bar or outside it (a
   * light frost and a #f5f5f5 label, in both themes); `clear-light` is the clear glass over a bright color, a white
   * frost and a dark label, as iOS 26 turns its glyph dark over a light background. Android has no glass: a clear button there is a dark circle
   * (black at 50%) with the same label, which reads over a white photo too. On a solid button outside a bar, `glass` is iOS 26's prominent glass (`.glassProminent`):
   * on iOS 26 the system's own Liquid Glass tinted with the button's color; elsewhere the button's color as a tinted
   * glass over a blur, as iOS 27.2 draws it: on the web a tenth of what is under it shows
   * through in light (3% in dark, its near-white fill), with the glass rim and sheen of a bar's prominent action
   * (`--button-prominent-glass-shadow`, `--button-prominent-glass-background` for a fill of a brand's own); disabled,
   * the gray glass of iOS 27.2 (`--button-disabled-glass`), the same element. Android keeps its flat fill.
   */
  mobileMaterial?: "glass" | "flat" | "clear" | "clear-light"
  /**
   * Android, with `mobileMaterial="clear"`: the colour the button stands over (a header or a page of a colour of its
   * own). Its circle is Telegram's profile header button over the header's own colour (`androidClearOver`): white over
   * a light colour, the colour lifted at 35% over a dark one, between them more saturated and darker at 15%, with the
   * glass's lit rim; its glyph white, black over a light colour. In a bar with content scrolled under it, it goes over
   * to the bar's glass and its ink, as Telegram's header buttons go over to its simple screens' glass. Unset (a photo or
   * a video under it), the dark circle. A Toolbar's `overColor` reaches its buttons; in a `Toolbar.Group` the group's capsule
   * stands on the Toolbar's, which its items follow over their own. iOS's clear glass shows what is
   * under it itself.
   */
  overColor?: string
  /** A button as wide and tall: an icon alone. */
  uniform?: boolean
  /** Takes the whole width. */
  block?: boolean
  /**
   * The most lines a text label takes before it ends in an ellipsis: 2 lets a long label ("Get 3 months for €35.99" in a
   * longer language or at a large text size) wrap within the button, which grows from its height. @default 1
   */
  labelLines?: number
  selected?: boolean
  loading?: boolean
  disabled?: boolean
  /** Takes no presses and draws as it is (no disabled look), as @plexui/ui. @default loading */
  inert?: boolean
  /** The size of the icons in the button, from the control scale (`--control-icon-size-*`); defaults to the size's. */
  iconSize?: "sm" | "md" | "lg" | "xl" | "2xl"
  /** The gutter at the button's edges, from the control scale (`--control-gutter-*`); defaults to the size's. */
  gutterSize?: "3xs" | "2xs" | "xs" | "sm" | "md" | "lg" | "xl"
  /** A negative margin of the gutter on one side, so that the label lines up with the content around the button. */
  opticallyAlign?: "start" | "end"
  /** Icons and text; an icon element takes the label's color and the size of the button's icons. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  /** The button's native view: an ActionSheet's `source`, a measure. */
  ref?: Ref<ComponentRef<typeof View>>
}

type Metrics = {
  height: number
  gutter: number
  fontSize: number
  lineHeight: number
  iconSize: number
  gap: number
  radius: number
  pressedRadius: number
  /** A selected (toggle) button's resting corners (the same as at rest on both platforms today). */
  selectedRadius: number
  indicator: number
  weight: "regular" | "medium" | "semibold" | "bold"
}

/**
 * What a bar (Toolbar, the header of a sheet) asks of the buttons in it: on iOS the bar's item size, its label type and
 * icon size, glass for the neutral soft and ghost buttons (the capsule of a Group carries one glass for several) and
 * the accent for a solid primary one, the prominent bar button of iOS 26; on Android the glass circles and capsules
 * of an Android bar.
 */
export type BarItemStyle = {
  height: number
  fontSize: number
  lineHeight: number
  weight: Metrics["weight"]
  prominentWeight: Metrics["weight"]
  iconSize: number
  gutter: number
  /** In the glass capsule of a Toolbar.Group: no glass of its own. */
  inGroup?: boolean
  /** A solid primary button is the bar's prominent one, in the accent. @default true */
  prominent?: boolean
  /** The navigation side of a top bar (its leading items). */
  leading?: boolean
  /** Content stands under the bar (a top bar scrolled, a bottom bar with more below): its glass casts the raised shadow. */
  raised?: boolean
  /** The color of the screen under the bar: Android's see-through glass is solved against it. */
  canvas?: string
  /** Android: the colour a bar's clear controls stand over (Toolbar's `overColor`), which their circles lift. */
  overColor?: string
  /**
   * An opaque Android bar: its icons stand plain in their 48dp targets, with no circle of their own, and its prominent
   * action is the accent's ink, as Android's classic bars draw them.
   */
  plain?: boolean
  /**
   * A bottom bar's item (Android: a confirm there keeps its circle, not a top bar's text pill; iOS: its menu stands 3pt
   * past its side, as UIKit sets a bottom bar's).
   */
  bottom?: boolean
  /**
   * In a Toolbar.Content, between the bar's edges: a button with words gives way to them and cuts a one-line label
   * with an ellipsis, as an iOS bar item does, rather than running under the edges' buttons.
   */
  middle?: boolean
  /**
   * The material of the Toolbar.Group whose capsule the item is in: `clear` is iOS 26's clear glass over a photo, a
   * video or a color, `clear-light` the clear glass over a bright color. A neutral item takes its label (#f5f5f5, dark
   * over a bright color), the capsule being the group's.
   */
  material?: "clear" | "clear-light"
}

export const BarItemContext = createContext<BarItemStyle | null>(null)

/**
 * A Toolbar's search field: a field in a bar's slot or row takes the bar's item height and the look of its buttons,
 * on iOS their glass with the toolbar's search tokens (Toolbar.module.css), on Android the glass of the bar's
 * search field. Null outside a bar.
 */
export const BarFieldContext = createContext<{
  height: number
  raised: boolean
  /** In a Toolbar.Row under the controls, not in the row of the controls (the Android search field under its bar). */
  row?: boolean
  /** The color of the screen under the bar. */
  canvas?: string
  /**
   * The bar's own search, opened from its magnifier (an Android sheet's bar search): the field draws no start adornment
   * (the magnifier stood at the bar's end), and takes the focus as it comes when `focus` is set.
   */
  opened?: { focus: boolean }
} | null>(null)

/**
 * A ghost Button in a List: in its `header` it is the list header's text action, in a `row` (a Button among a List's
 * rows) the row is the button, as the web's ghost Button in a FieldGroup's header or in a `[data-row]`. Null elsewhere.
 */
export type ListAction = "header" | "row"
export const ListActionContext = createContext<ListAction | null>(null)

/**
 * iOS: buttons that stand on a surface of glass, as a popover tip's actions: a gray button there (a soft primary or
 * secondary one) takes the fill of an alert's actions (`--dialog-alert-fill`, about 13% of the label color),
 * see-through over the glass as the Dialog's alert sets it, not a screen's opaque gray. An outline one keeps its line.
 */
export const GlassSurfaceContext = createContext(false)

/**
 * Internal, not in the package's index: an outline Button that a part of the kit draws on iOS as iOS's Gray button,
 * the neutral soft fill with the label in its outline color, as every outline Button was on iOS before 0.200.0. The
 * reaction chips keep that look on iOS, a reaction's gray capsule; Android draws their outline either way.
 */
export const GrayOutlineContext = createContext(false)

/** The control icon size a button size falls back to (Button.module.css). */
const CONTROL_ICON: Record<ControlSize, string> = { "3xs": "xs", "2xs": "sm", xs: "sm", sm: "md", md: "md", lg: "md", xl: "md", "2xl": "lg", "3xl": "lg" }

/**
 * The button steps on Android: a small one (32dp), the common one (40) and the big one of a screen (48). The Android
 * look shows only the big one (48dp, 44 in one empty view): the two under it are ours.
 */
/** A part's own measures for the Buttons it draws (not public): a reaction chip's on Android, under the control scale. */
export const ButtonMetricsContext = createContext<Partial<Metrics> | null>(null)

const ANDROID_SIZE = (size: ControlSize) => (["3xs", "2xs", "xs", "sm"].includes(size) ? "XS" : size === "md" || size === "lg" ? "S" : "M")

export function buttonMetrics(theme: Theme, size: ControlSize, shape: "round" | "square" = "square", uniform = false): Metrics {
  if (theme.isAndroid) {
    // Android's buttons: Telegram's main button, 48dp with a 14 Medium label and 8dp corners (square), or a pill where
    // round (its 24); the steps under it keep the shape and the label. No shape morphs on a press or a selection, as
    // the Android look has none
    const step = ANDROID_SIZE(size)
    const height = step === "XS" ? 32 : step === "S" ? 40 : 48
    const corner = shape === "round" ? height / 2 : step === "XS" ? 6 : 8
    return {
      height,
      gutter: step === "XS" ? 12 : step === "S" ? 16 : 20,
      fontSize: 14,
      lineHeight: 20,
      iconSize: uniform ? (step === "XS" ? 18 : step === "S" ? 20 : 24) : step === "XS" ? 16 : 20,
      gap: step === "XS" ? 4 : 6,
      radius: corner,
      pressedRadius: corner,
      selectedRadius: corner,
      indicator: step === "M" ? 24 : 18,
      weight: "medium",
    }
  }
  const height = theme.length(`--button-size-${size}`, 34)
  const radius = theme.length("--button-touch-radius", 9999)
  return {
    height,
    gutter: theme.length(`--button-gutter-${size}`, 12),
    fontSize: theme.length(`--button-font-size-${size}`, 17),
    lineHeight: theme.length(`--button-line-height-${size}`, 22),
    // Button.module.css: a size's own icon token where it has one (sm, 2xl and 3xl have none), else the control's
    iconSize: theme.length(`--button-icon-size-${size}`, theme.length(`--control-icon-size-${CONTROL_ICON[size]}`, 20)),
    gap: theme.length("--button-touch-gap", 8),
    radius: Math.min(radius, height / 2),
    pressedRadius: Math.min(radius, height / 2),
    selectedRadius: Math.min(radius, height / 2),
    indicator: theme.length(`--button-indicator-size-${size}`, 20),
    weight: theme.length("--button-font-weight", 400) >= 590 ? "semibold" : theme.length("--button-font-weight", 400) >= 500 ? "medium" : "regular",
  }
}

type Colors = {
  background: string
  /** The fill while pressed (iOS). */
  pressed: string
  text: string
  /** The label while pressed (iOS 27.2 lightens it toward white). */
  pressedText?: string
  border?: string
}

/** iOS 27.2's press: a color lightened toward white, 30% in light and 22% in dark (Button.module.css, phone). */
function lighten(theme: Theme, color: string): string {
  if (color === "transparent") return color
  const value = theme.value(`color-mix(in srgb, ${color}, #ffffff ${theme.scheme === "dark" ? 22 : 30}%)`)
  return typeof value === "string" ? value : color
}

/**
 * A button's press on iOS, as the phone CSS ports iOS 27.2: the label lightens; a solid fill lightens with it, a soft
 * or outline fill fades to 70% (an outline's clear fill stays clear, its line kept, as the web's on a phone), and a
 * ghost draws none. A glass button and a bar's keep their own (the caller).
 */
function iosPress(theme: Theme, variant: ButtonVariant, colors: Colors): Colors {
  const pressed = variant === "solid" ? lighten(theme, colors.background) : variant === "ghost" ? colors.background : withAlpha(colors.background, 0.7)
  return { ...colors, pressed, pressedText: lighten(theme, colors.text) }
}

/**
 * iOS: the gray glass of a disabled prominent glass button (`--button-disabled-glass`), measured on iOS 27.2 over
 * black, white, gray and the grouped colors: light gray 209 at 65% (white under it reads 225, black 135), dark gray
 * 106 at 52% (white 178, black 55). It is the same over any screen color: it stands on the content, not on a backing.
 */
export function disabledGlass(theme: Theme) {
  return theme.color("--button-disabled-glass", theme.scheme === "dark" ? "rgba(106, 106, 106, 0.52)" : "rgba(209, 209, 209, 0.65)")
}

/** A box-shadow's inset parts (`inset` true) or its outer ones: commas inside a color's parentheses stay */
function shadowParts(shadow: string, inset: boolean) {
  const parts = shadow.split(/,(?![^(]*\))/).filter((part) => /\binset\b/.test(part) === inset)
  return parts.length ? parts.join(",") : undefined
}

/** The browser's prominent material. Theme tokens can replace each part without changing a button's layout. */
const PROMINENT_GLASS = {
  detailFilter: "blur(1px)",
  backdropBlur: 20,
  light: { backdropOpacity: 0.88, opacity: 0.9, toolbarOpacity: 0.9 },
  lightToolbar: { backdropBlur: 12, backdropOpacity: 0.6 },
  dark: { backdropOpacity: 0.71, opacity: 0.97, toolbarOpacity: 0.97 },
} as const

const unitOpacity = (value: number) => Math.max(0, Math.min(1, value))

function prominentMaterial(theme: Theme, inBar: boolean) {
  const defaults = PROMINENT_GLASS[theme.scheme]
  const backdropDefaults = inBar && theme.scheme === "light" ? PROMINENT_GLASS.lightToolbar : { backdropBlur: PROMINENT_GLASS.backdropBlur, backdropOpacity: defaults.backdropOpacity }
  const backdropFilter = theme.token("--button-prominent-glass-backdrop-filter")
  return {
    detailFilter: theme.token("--button-prominent-glass-detail-filter") ?? PROMINENT_GLASS.detailFilter,
    // Glass's blur prop wins over its filter token, so only supply the fallback when the token is absent.
    backdropBlur: backdropFilter == null ? backdropDefaults.backdropBlur : undefined,
    backdropFilter: backdropFilter ?? `blur(${backdropDefaults.backdropBlur}px)`,
    backdropOpacity: unitOpacity(theme.length("--button-prominent-glass-backdrop-opacity", backdropDefaults.backdropOpacity)),
    tintOpacity: unitOpacity(inBar
      ? theme.length("--toolbar-prominent-glass-opacity", theme.length("--button-prominent-glass-opacity", defaults.toolbarOpacity))
      : theme.length("--button-prominent-glass-opacity", defaults.opacity)),
    sheen: inBar ? theme.token("--toolbar-prominent-sheen") : (theme.token("--button-prominent-glass-sheen") ?? theme.token("--toolbar-prominent-sheen")),
  }
}

/** iOS: a disabled button's label, the tertiary label unless a brand sets its own (`--button-mobile-disabled-color`). */
function disabledLabel(theme: Theme) {
  return theme.color("--button-mobile-disabled-color", theme.colors.labelTertiary)
}

/**
 * A button's colors. `gray` (GrayOutlineContext): an outline button drawn on iOS as iOS's Gray button, as the reaction
 * chips are; other variants and Android do not read it.
 */
export function buttonColors(theme: Theme, color: ButtonColor, variant: ButtonVariant, disabled: boolean, selected: boolean, gray = false): Colors {
  const c = (name: string) => theme.color(`--color-${name}`)
  const grayOutline = gray && theme.isIOS && variant === "outline"
  if (disabled) {
    if (theme.isAndroid) {
      // Material 3's disabled button: the container the on-surface color at 12% (a filled or a tonal one; none for a
      // text button, an outlined one's outline at 12%), the label at 38%, whatever the button's color, so it reads as
      // disabled on a dark surface too
      const onSurface = theme.material.onSurface
      const veil = withAlpha(onSurface, 0.12)
      const flat = variant === "ghost" || variant === "outline"
      return { background: flat ? "transparent" : veil, pressed: flat ? "transparent" : veil, text: withAlpha(onSurface, 0.38), border: variant === "outline" ? veil : undefined }
    }
    // The phone CSS: the tertiary label in every style (iOS 27's disabled content-area button), or a brand's own
    // disabled label (`--button-mobile-disabled-color`); the fill of a gray button behind a solid or soft one, and an
    // outline one its clear fill round the disabled line (`--color-border-disabled`), as the web's on a phone (a gray
    // outline, GrayOutlineContext, the gray fill as the others)
    if (variant === "outline" && !grayOutline) {
      return { background: "transparent", pressed: "transparent", text: disabledLabel(theme), border: theme.color("--color-border-disabled") }
    }
    return {
      background: variant === "ghost" ? "transparent" : theme.color("--button-mobile-disabled-background"),
      pressed: "transparent",
      text: disabledLabel(theme),
    }
  }
  const colors = color === "accent" ? accentColors(theme, variant, selected, grayOutline) : ((): Colors => {
    switch (variant) {
      case "solid":
        return { background: c(`background-${color}-solid`), pressed: c(`background-${color}-solid-active`), text: c(`text-${color}-solid`) }
      case "soft":
        return selected
          ? { background: c(`background-${color}-solid`), pressed: c(`background-${color}-solid-active`), text: c(`text-${color}-solid`) }
          : theme.isIOS
            ? // The web's soft fill: the color at a low alpha, so a soft button reads on any screen (a gray one on the
              // grouped gray darkens it as iOS's Gray fill does), not an opaque tint that nearly matches it
              { background: c(`background-${color}-soft-alpha`), pressed: c(`background-${color}-soft-alpha-active`), text: c(`text-${color}-soft`) }
            : // Material 3's tonal button: an opaque container, as its surfaces are tonal, not translucent
              { background: c(`background-${color}-soft`), pressed: c(`background-${color}-soft-active`), text: c(`text-${color}-soft`) }
      case "outline":
        // A line in the button's color round a clear fill, on iOS as on Android and the web (iOS has no outlined
        // button of its own); a gray outline (GrayOutlineContext) the Gray button, the neutral soft fill with the
        // label in the button's color
        if (grayOutline) {
          return {
            background: selected ? c(`background-${color}-outline-active`) : c("background-secondary-soft-alpha"),
            pressed: c("background-secondary-soft-alpha-active"),
            text: c(`text-${color}-outline`),
          }
        }
        return {
          background: selected ? c(`background-${color}-outline-active`) : "transparent",
          pressed: c(`background-${color}-outline-active`),
          text: c(`text-${color}-outline`),
          border: c(`border-${color}-outline`),
        }
      case "ghost":
        return {
          background: selected ? c(`background-${color}-ghost-active`) : "transparent",
          pressed: c(`background-${color}-ghost-active`),
          text: c(`text-${color}-ghost`),
        }
    }
  })()
  return theme.isIOS ? iosPress(theme, variant, colors) : colors
}

/**
 * The accent's styles: the palette has the accent's solid fill, its soft fill and its text, so the presses and the
 * outline are drawn from them. Solid: the accent, its words `--color-text-accent-solid` (a brand's `onAccent`). Soft:
 * the accent's soft fill. Outline: a line of the accent round a clear fill, the words in the accent (a gray outline,
 * GrayOutlineContext, iOS's Gray button with the words in the accent). Ghost: the words alone. On Android the words
 * take Material's primary text.
 */
function accentColors(theme: Theme, variant: ButtonVariant, selected: boolean, grayOutline: boolean): Colors {
  const accent = theme.color("--color-background-accent-solid", theme.colors.accent)
  const onAccent = theme.color("--color-text-accent-solid", "#FFFFFF")
  const ink = theme.isAndroid ? accentText(theme) : theme.color("--color-text-accent", accent)
  const layer = withAlpha(accent, theme.scheme === "dark" ? 0.16 : 0.12)
  const solid = { background: accent, pressed: theme.color("--color-background-accent-solid-active", accent), text: onAccent }
  switch (variant) {
    case "solid":
      return solid
    case "soft":
      return selected ? solid : { background: theme.color("--color-background-accent-soft"), pressed: layer, text: ink }
    case "outline":
      if (grayOutline) return { background: selected ? layer : theme.color("--color-background-secondary-soft-alpha"), pressed: theme.color("--color-background-secondary-soft-alpha-active"), text: ink }
      return { background: selected ? layer : "transparent", pressed: layer, text: ink, border: accent }
    case "ghost":
      return { background: selected ? layer : "transparent", pressed: layer, text: ink }
  }
}

/** The colors of a button in a bar: glass labels, the prominent accent, the bar's circles on Android. */
function barColors(
  theme: Theme,
  colors: Colors,
  { bar, prominent, neutral, disabled, selected, flat }: { bar: BarItemStyle | null; prominent: boolean; neutral: boolean; disabled: boolean; selected: boolean; flat: boolean },
): Colors {
  if (!bar) return colors
  if (theme.isAndroid && bar.plain) {
    // An opaque bar's items are plain: the glyph or label in the text color, the prominent one in the prominent
    // action's color (the accent, unless the app sets --toolbar-prominent-background)
    const ink = disabled ? withAlpha(theme.material.onSurface, 0.38) : prominent ? theme.color("--toolbar-prominent-background") : theme.material.onSurface
    return neutral || prominent ? { background: "transparent", pressed: "transparent", text: ink } : colors
  }
  if (theme.isAndroid) {
    // The bar's prominent action is in the accent capsule, as iOS sets it, not the neutral ink of a solid primary button
    // elsewhere: the same tokens as iOS's (--toolbar-prominent-background and -color), so an app that sets its actions
    // in its ink sets both. Its press is Material's, a layer of its label's color over the fill
    if (prominent && !disabled) {
      const background = theme.color("--toolbar-prominent-background")
      return { ...colors, background, pressed: background, text: theme.color("--toolbar-prominent-color") }
    }
    // Android's bar buttons: the glyph in the text color on the card of the circle (drawn by Button) or of a group;
    // a disabled prominent action goes back to the card, its glyph dimmed
    if ((neutral && !selected && (bar.inGroup || !flat)) || (prominent && disabled)) {
      return { background: "transparent", pressed: "transparent", text: disabled ? withAlpha(theme.material.onSurface, 0.38) : theme.material.onSurface }
    }
    return colors
  }
  if (prominent) {
    return disabled
      ? { background: theme.color("--toolbar-prominent-disabled-background"), pressed: "transparent", text: theme.color("--toolbar-prominent-disabled-color") }
      : {
          background: theme.color("--toolbar-prominent-background"),
          pressed: theme.color("--toolbar-prominent-background-active"),
          text: theme.color("--toolbar-prominent-color"),
        }
  }
  // A selected button keeps its fill, and so does a flat one standing on its own: only glass and a group's capsule
  // replace the fill
  if (neutral && !selected && (bar.inGroup || !flat)) {
    const pressed = bar.inGroup ? theme.color("--toolbar-group-item-active") : theme.color("--mobile-glass-background-active")
    return { background: "transparent", pressed, text: disabled ? disabledLabel(theme) : colors.text }
  }
  return colors
}

/** On Android a pressed button shows a layer of its label color at 10% (the native ripple on a device). */
export function useMaterialPress(theme: Theme) {
  return theme.isAndroid && Platform.OS === "android"
}

/** Android's list selector, the press of a filled button: black at 0x0F of 255, white at 0x0D at night. */
const listSelector = (scheme: Theme["scheme"]) => (scheme === "dark" ? "rgba(255, 255, 255, 0.051)" : "rgba(0, 0, 0, 0.059)")

/** Material's standard curve, on which the spinner's arc surges. */
const standard = Easing.bezier(0.4, 0, 0.2, 1)
/**
 * Android's spinner over one 5400ms cycle: the arc's head turns 1520° and makes four surges of 250°, 667ms each,
 * 1350ms apart; its tail turns 20° behind the head's steady turn and makes the same surges 667ms later.
 */
const SPIN = { cycle: 5400, turn: 1520, lag: 20, surge: 250, surgeTime: 667, surgeEvery: 1350, surges: 4 }
/** The spinner's 2.25dp stroke runs on a circle 18dp across plus half the stroke, as Android lays its drawable out. */
const SPINNER_STROKE = 2.25
const SPINNER_RING = 18 + SPINNER_STROKE / 2
const SPINNER_BOX = SPINNER_RING + SPINNER_STROKE
const SPINNER_LENGTH = Math.PI * SPINNER_RING

/** The spinner at `t` ms into its cycle: how far its tail has turned and how long its arc is, in degrees. */
function spinnerAt(t: number) {
  const surges = (delay: number) => {
    let total = 0
    for (let index = 0; index < SPIN.surges; index++) {
      const from = delay + index * SPIN.surgeEvery
      total += standard(Math.min(1, Math.max(0, (t - from) / SPIN.surgeTime))) * SPIN.surge
    }
    return total
  }
  const head = (t / SPIN.cycle) * SPIN.turn + surges(0)
  // The tail stands still until the head is 20° on
  const lagTime = (SPIN.lag * SPIN.cycle) / SPIN.turn
  const tail = Math.max(0, (t - lagTime) / (SPIN.cycle - lagTime)) * (SPIN.turn - SPIN.lag) + surges(SPIN.surgeTime)
  return { tail, arc: head - tail }
}

/**
 * Android's loading spinner: the arc's start and its length run on one clock that loops every 5.4s. The arc is redrawn
 * from the clock on each frame (an animated SVG prop does not reach the element on the web).
 */
function Spinner({ color }: { color: string }) {
  const [t, setT] = useState(0)
  useEffect(() => {
    const time = new Animated.Value(0)
    const id = time.addListener(({ value }) => setT(value))
    const loop = Animated.loop(Animated.timing(time, { toValue: SPIN.cycle, duration: SPIN.cycle, easing: Easing.linear, useNativeDriver: false }))
    loop.start()
    return () => {
      loop.stop()
      time.removeListener(id)
    }
  }, [])
  const { tail, arc } = spinnerAt(t)
  return (
    // The circle's stroke starts at 3 o'clock and runs clockwise, as Android's arcs
    <View style={{ width: SPINNER_BOX, height: SPINNER_BOX, transform: [{ rotate: `${tail}deg` }] }}>
      <Svg width={SPINNER_BOX} height={SPINNER_BOX}>
        <Circle
          cx={SPINNER_BOX / 2}
          cy={SPINNER_BOX / 2}
          r={SPINNER_RING / 2}
          fill="none"
          stroke={color}
          strokeWidth={SPINNER_STROKE}
          strokeLinecap="round"
          // One dash as long as the arc, the rest of the circle a gap
          strokeDasharray={[SPINNER_LENGTH, SPINNER_LENGTH]}
          strokeDashoffset={SPINNER_LENGTH * (1 - arc / 360)}
        />
      </Svg>
    </View>
  )
}

/** Strings and numbers in a row make one label ("Pressed {count}"); an element (an icon) stands on its own. */
function renderChildren(children: ReactNode, metrics: Metrics, lines = 1, yields = false) {
  const out: ReactNode[] = []
  let label: (string | number)[] = []
  const flush = () => {
    if (!label.length) return
    out.push(
      <Text
        key={`label-${out.length}`}
        numberOfLines={lines}
        weight={metrics.weight}
        // A label on more lines than one shrinks to the button and centers its lines
        // A label that gives way to the bar's edges cuts its line
        style={[{ fontSize: metrics.fontSize, lineHeight: metrics.lineHeight }, lines > 1 ? styles.wraps : yields ? styles.cuts : null]}
      >
        {label.join("")}
      </Text>,
    )
    label = []
  }
  flattenChildren(children).forEach((child, index) => {
    if (typeof child === "string" || typeof child === "number") {
      label.push(child)
    } else if (isValidElement(child)) {
      flush()
      // A child of a fragment keeps the key it had there; one without gets its place
      out.push(child.key == null ? <Fragment key={`child-${index}`}>{child}</Fragment> : child)
    }
  })
  flush()
  return out
}

/**
 * A button after the platform: an iOS 26 capsule (the native sizes of the Plex UI phone layer, its colors and glass)
 * or the Android button (Telegram's main button: 8dp corners, or a pill with `shape="round"`, 14 Medium, the Plex
 * colors; a disabled one keeps its fill and dims its label to half). Props follow @plexui/ui. A ghost Button in a List's header or among its rows is drawn as the list's text action
 * (`ListActionContext`).
 */
export function Button(props: ButtonProps) {
  const list = useContext(ListActionContext)
  const bar = useContext(BarItemContext)
  if (list != null && bar == null && props.variant === "ghost") return <ListActionButton {...props} place={list} />
  return <ButtonBody {...props} />
}

/**
 * A ghost Button as a List draws an action. In a row (iOS 27.2's button cell): the row's 17/22 Regular words where a
 * row's label starts, tinted (the accent for `primary`, `secondary` and `info`, red for `danger`), an icon after them at
 * the row's trailing edge, the row's press fill, no chevron; on Android a 50dp row with the 16sp words 20 in, in the
 * accent or the error color, pressed in the list selector. In a header: iOS's list header action, tinted 17/22 text on
 * the title's line with a 44pt target; Android's 14sp Medium in the accent on the header's line. `style` reaches the
 * row (`justifyContent: "center"` centres the words, as the web's `data-align="center"`).
 */
function ListActionButton({
  place,
  color = "primary",
  disabled = false,
  loading = false,
  inert: inertProp = loading,
  labelLines,
  children,
  style,
  onPressIn,
  onPressOut,
  accessibilityState,
  ...rest
}: ButtonProps & { place: ListAction }) {
  const theme = useTheme()
  const android = theme.isAndroid
  // In iOS's plain list a row's words stand at the screen's margin, as its other rows' do
  const plain = usePlainRows()
  const [pressed, setPressed] = useState(false)
  const inert = disabled || inertProp
  const row = place === "row"
  const tinted = color === "primary" || color === "secondary" || color === "info"
  const base =
    color === "danger"
      ? android
        ? dangerText(theme)
        : theme.color("--color-text-danger")
      : tinted
        ? android
          ? accentText(theme)
          : // The web's phone rows tint an action with the info text (#0169cc, blue-200 in the dark)
            theme.color("--color-text-info", theme.colors.accent)
        : buttonColors(theme, color, "ghost", false, false).text
  const ink = disabled ? (android ? withAlpha(base, 0.5) : disabledLabel(theme)) : !row && pressed && !android ? lighten(theme, base) : base
  // Android: a row's words 16/20, a header's 13/20 Medium (the second text at the end of Telegram's HeaderCell)
  const type = android
    ? row
      ? { fontSize: 16, lineHeight: 20 }
      : { fontSize: 13, lineHeight: 20 }
    : row
      ? { fontSize: theme.length("--field-row-label-font-size", 17), lineHeight: theme.length("--field-row-label-line-height", 22) }
      : { fontSize: theme.length("--field-group-title-font-size", 17), lineHeight: theme.length("--field-group-title-line-height", 22) }
  const parts = flattenChildren(children)
  // Words and then an icon: the words take the room, so the icon ends the row
  const trailingIcon = row && parts.length > 1 && isValidElement(parts[parts.length - 1])
  const content = parts.map((part, index) =>
    typeof part === "string" || typeof part === "number" ? (
      <Text key={`label-${index}`} weight={android && !row ? "medium" : "regular"} numberOfLines={labelLines ?? (row ? undefined : 1)} style={[type, trailingIcon && index < parts.length - 1 ? styles.grow : null, labelLines != null && labelLines > 1 && !row ? styles.shrinks : null]}>
        {part}
      </Text>
    ) : (
      <Fragment key={`part-${index}`}>{part}</Fragment>
    ),
  )
  const fill = row && pressed && !inert ? (android ? controlHighlight(theme.scheme) : theme.color("--field-row-press-background")) : undefined
  // The header's words stand on the title's line: their target reaches over and under it to 44 (48 on Android)
  const reach = row ? 0 : Math.max(0, ((android ? 48 : 44) - type.lineHeight) / 2)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading, ...accessibilityState }}
      aria-busy={loading}
      disabled={inert}
      hitSlop={row ? undefined : { top: reach, bottom: reach, left: 8, right: 8 }}
      onPressIn={(event) => {
        setPressed(true)
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        setPressed(false)
        onPressOut?.(event)
      }}
      {...rest}
      style={[
        styles.row,
        row
          ? { alignSelf: "stretch", justifyContent: "flex-start", minHeight: android ? 50 : theme.length("--field-row-min-height", 52), paddingHorizontal: android ? 20 : iosRowInset(theme, plain), gap: 8 }
          : { flexShrink: 0, gap: 4 },
        fill ? { backgroundColor: fill } : null,
        !row && android && pressed && !inert ? { opacity: 0.6 } : null,
        style,
      ]}
    >
      <TextColorProvider value={ink}>
        {/* A row's symbol is 24 (`--field-row-icon-symbol-size`), as the arrow of a link that leaves the app */}
        <IconDefaultsProvider size={android ? 24 : row ? theme.length("--field-row-icon-symbol-size", 24) : theme.length("--control-icon-size-md", 20)} color={ink}>
          {loading ? <ActivityIndicator color={ink} size="small" /> : content}
        </IconDefaultsProvider>
      </TextColorProvider>
    </Pressable>
  )
}

function ButtonBody({
  color = "primary",
  variant = "solid",
  size = "md",
  shape: shapeProp,
  pill = false,
  mobileMaterial,
  overColor,
  uniform = false,
  block = false,
  labelLines = 1,
  selected = false,
  loading = false,
  disabled = false,
  inert: inertProp = loading,
  iconSize,
  gutterSize,
  opticallyAlign,
  children,
  style,
  onPressIn,
  onPressOut,
  accessibilityState,
  ...rest
}: ButtonProps) {
  const theme = useTheme()
  const overrides = useThemeOverrides()
  const bar = useContext(BarItemContext)
  const onGlass = useContext(GlassSurfaceContext)
  // A gray outline, the reaction chips' on iOS (GrayOutlineContext)
  const grayOutline = useContext(GrayOutlineContext)
  const lineGrowth = useLineGrowth()
  // A pill, an icon button and a text button are round on Android; a button with a label and a fill square
  // Unset, an icon, a ghost or a pill is round and one with words takes the app's choice (ThemeProvider's `buttonShape`)
  const shape = shapeProp ?? (pill || uniform || variant === "ghost" ? "round" : theme.buttonShape)
  // A part's own measures (a reaction chip's) stand for the size's, and the button's own iconSize and gutterSize still
  // win over them (Codex on 0.160.0)
  const ownMetrics = useContext(ButtonMetricsContext)
  const sized = { ...buttonMetrics(theme, size, shape, uniform), ...ownMetrics }
  const base: Metrics = {
    ...sized,
    // Android draws a bar's icons at 24dp whatever size the iOS glyph asks for
    iconSize: iconSize && !(theme.isAndroid && bar) ? theme.length(`--control-icon-size-${iconSize}`, sized.iconSize) : sized.iconSize,
    gutter: gutterSize ? theme.length(`--control-gutter-${gutterSize}`, sized.gutter) : sized.gutter,
  }
  const neutral = (color === "primary" || color === "secondary") && (variant === "soft" || variant === "ghost")
  // A solid primary button is a bar's prominent action, in the accent on both platforms; iOS also sets its label
  // weight, shadow and capsule
  const accentAction = !!bar && bar.prominent !== false && variant === "solid" && (color === "primary" || color === "info")
  const prominent = accentAction && theme.isIOS
  // A bar sets its buttons' size on both platforms: iOS 26's glass items, the bar circles on Android
  const metrics: Metrics =
    bar
      ? {
          ...base,
          height: bar.height,
          gutter: gutterSize ? base.gutter : bar.gutter,
          fontSize: bar.fontSize,
          lineHeight: bar.lineHeight,
          weight: prominent ? bar.prominentWeight : bar.weight,
          // A bar draws its glyphs at the toolbar's size, a small one (`iconSize="sm"`, a plus) at its own (Toolbar.module.css)
          iconSize: iconSize === "sm" && theme.isIOS ? theme.length("--toolbar-icon-size-sm", 23.56) : bar.iconSize,
          radius: bar.height / 2,
          pressedRadius: bar.height / 2,
          selectedRadius: bar.height / 2,
        }
      : {
          ...base,
          // touch.css sets a filled, tinted or outlined label Medium (510) and a plain one Regular, as iOS 27.2 sets
          // its buttons on glass and its plain ones; the token alone gives the Regular of the plain button
          weight: theme.isIOS && variant !== "ghost" ? "medium" : base.weight,
        }
  // A brand's accent button (its own call to action): `--button-accent-height`, `-font-size`, `-line-height`,
  // `-font-weight` and `-radius`, set round it; unset, the size's own
  if (color === "accent" && !bar) {
    const tall = theme.token("--button-accent-height") != null ? theme.length("--button-accent-height") : null
    // A capsule stays a capsule at the new height; a square (rounded) shape keeps its corners
    const capsule = metrics.radius >= metrics.height / 2
    if (tall) metrics.height = tall
    if (theme.token("--button-accent-font-size") != null) metrics.fontSize = theme.length("--button-accent-font-size")
    if (theme.token("--button-accent-line-height") != null) metrics.lineHeight = theme.length("--button-accent-line-height")
    const accentWeight = theme.token("--button-accent-font-weight")
    if (accentWeight != null) {
      const w = theme.length("--button-accent-font-weight", 500)
      metrics.weight = w >= 700 ? "bold" : w >= 590 ? "semibold" : w >= 500 ? "medium" : "regular"
    }
    if (theme.token("--button-accent-radius") != null || (tall && capsule)) {
      const corner = Math.min(theme.length("--button-accent-radius", 9999), metrics.height / 2)
      metrics.radius = corner
      metrics.pressedRadius = corner
      metrics.selectedRadius = corner
    }
  }
  // At a larger text size a button with words grows by its line's growth, so the label keeps its room, as iOS's and
  // Android's buttons grow with their text; a capsule stays a capsule. A bar's items and an icon alone keep their size
  const growth = bar || uniform ? 0 : lineGrowth(metrics.lineHeight)
  if (growth > 0) {
    const was = metrics.height
    metrics.height = was + growth
    const round = (corner: number) => (corner >= was / 2 ? metrics.height / 2 : corner)
    metrics.radius = round(metrics.radius)
    metrics.pressedRadius = round(metrics.pressedRadius)
    metrics.selectedRadius = round(metrics.selectedRadius)
  }
  // iOS buttons show no selected state: a soft or ghost button in glass outside a bar keeps its label's color, and its
  // surface stays the same element as it is selected (a focused one keeps the focus)
  const inGlass = theme.isIOS && !bar && mobileMaterial === "glass" && (variant === "soft" || variant === "ghost")
  const barred = barColors(theme, buttonColors(theme, color, variant, disabled, selected && !inGlass, grayOutline), { bar, prominent: accentAction, neutral, disabled, selected, flat: mobileMaterial === "flat" })
  // Clear glass over a photo, a video or a color: the kit's #f5f5f5 label in both themes, on iOS clear glass and on
  // Android (no glass) a dark circle, black at 50% (60% pressed). A bar's circle or capsule takes it too (a close
  // over a glow, as the Camera's controls stand in clear glass), not an item in a group's capsule, which is the glass
  // Android over a colour with content scrolled under the bar: Telegram's header buttons go over to the glass of the
  // simple screens (ProfileButtonsGlass's simple progress, the header become a bar), so they read over what passes
  // under them: the bar's glass circle and its ink
  // In a group the capsule is the group's, drawn over the bar's own colour: its items' fill, ink and crossing to the
  // glass follow that colour, not one of their own
  const overColour = bar?.inGroup ? bar.overColor : (overColor ?? bar?.overColor)
  const simple = theme.isAndroid && !!bar?.raised && !!overColour
  const clear = (mobileMaterial === "clear" || mobileMaterial === "clear-light") && neutral && !bar?.inGroup && !simple
  // In a group's capsule of clear glass (Toolbar.Group's `mobileMaterial`) a neutral item takes the clear label, its
  // press the label at 8% as a group's item does, and selected its fill the label at 16% (a ghost's active fill), so
  // it reads over what is under the glass; the glass is the group's
  const groupClear = bar?.inGroup && neutral && !simple ? (bar.material ?? null) : null
  // Over a bright color (a glow, a light gradient) iOS 26's clear glass turns light and its glyph dark: a white frost
  // (`--mobile-glass-clear-light-background`) and a dark label (`--mobile-glass-clear-light-label`)
  const bright = clear ? mobileMaterial === "clear-light" : groupClear === "clear-light"
  // Android over a colour (`overColor`, a bar's): Telegram's header button, the colour lifted under its own glyph
  const over = theme.isAndroid && (clear || groupClear != null) ? androidClearOverOf(theme, overColour ?? "") : undefined
  const clearLabel = !clear && !groupClear ? "" : over ? over.label : bright ? theme.color("--mobile-glass-clear-light-label", "rgba(0, 0, 0, 0.85)") : theme.color("--mobile-glass-clear-label", "#f5f5f5")
  // `.glass` under a tint draws its label in the tint itself, not the lighter label a soft button takes in dark (iOS
  // 27.2 Fitness: Plan Preview is #BAFD4F on its glass, the fill of its Done circle)
  const glassTint =
    inGlass && !neutral && !disabled
      ? color === "accent"
        ? theme.color("--color-background-accent-solid", theme.colors.accent)
        : theme.color(`--color-background-${color}-solid`)
      : null
  // A gray button on a surface of glass (GlassSurfaceContext): the alert's fill, its press the fill at 70% as a soft one's.
  // An outline one keeps its line, unless it is a gray outline (GrayOutlineContext)
  const alertFill =
    onGlass && theme.isIOS && !bar && !disabled && mobileMaterial == null && ((variant === "outline" && grayOutline) || (variant === "soft" && !selected && (color === "primary" || color === "secondary")))
      ? theme.color("--dialog-alert-fill", theme.scheme === "dark" ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.15)")
      : null
  const colors: typeof barred = alertFill
    ? { ...barred, background: alertFill, pressed: withAlpha(alertFill, 0.7) }
    : glassTint
    ? { ...barred, text: glassTint }
    : groupClear
    ? {
        ...barred,
        text: disabled ? withAlpha(clearLabel, 0.4) : clearLabel,
        pressedText: undefined,
        background: selected ? withAlpha(clearLabel, 0.16) : barred.background,
        pressed: theme.isAndroid ? barred.pressed : withAlpha(clearLabel, selected ? 0.16 : 0.08),
        border: undefined,
      }
    : clear
    ? {
        ...barred,
        text: disabled ? withAlpha(clearLabel, 0.4) : clearLabel,
        pressedText: undefined,
        // Android has no glass: over a photo its circle is dark, so the label reads on a white frame too; over a colour
        // it is the colour lifted
        background: over
          ? over.fill
          : bright
          ? theme.color("--mobile-glass-clear-light-background", "rgba(255, 255, 255, 0.42)")
          : theme.isAndroid
            ? androidClearFill(theme)
            : theme.color("--mobile-glass-clear-background", "rgba(153, 153, 153, 0.17)"),
        // Over a colour the fill stays and the press layer deepens it (pressLayer)
        pressed: over
          ? over.fill
          : bright
          ? theme.color("--mobile-glass-clear-light-background-active", "rgba(255, 255, 255, 0.6)")
          : theme.isAndroid
            ? androidClearFill(theme, true)
            : theme.color("--mobile-glass-clear-background-active", "rgba(153, 153, 153, 0.28)"),
        border: undefined,
      }
    : barred
  // In a bar every neutral soft or ghost button is glass, as on iOS 26, unless it asks to stay flat or is selected.
  // A disabled glass button keeps its glass, as the phone CSS's. Outside a bar a soft or ghost button of a color (the
  // accent, a status) is glass too, its label in that color, as iOS 27.2 draws `.glass` under a tint (Fitness's Plan
  // Preview over its card)
  const wantsGlass = bar ? mobileMaterial !== "flat" && neutral && !selected && !bar.inGroup : inGlass
  const glass = theme.isIOS && (wantsGlass || clear)
  // iOS 26's prominent glass outside a bar: a solid button in its color, the rim and sheen of the bar's prominent action
  const prominentGlass = theme.isIOS && !bar && mobileMaterial === "glass" && variant === "solid"
  // On iOS 26 that glass is the system's own Liquid Glass tinted with the button's color, as `.glassProminent` is: its
  // rim, its light, what shows through it and its give under a finger are iOS's. Disabled, the same glass holds the
  // color faintly, as a disabled `.glassProminent` does
  // A bar's prominent action is the same glass in the bar's color (`--toolbar-prominent-background`); disabled, it keeps
  // the bar's own gray
  const barProminentGlass = prominent && !disabled && !bar?.inGroup && mobileMaterial !== "flat"
  const nativeProminent = (prominentGlass || (prominent && !disabled && !bar?.inGroup)) && liquidGlassModule() != null
  // A disabled `.glassProminent` on iOS 27.2 (read beside SwiftUI's own on the simulator, over white, black and a
  // rainbow): its color at 45% in light and 33% in dark, its label black at 50% or white at 34%
  const dark = theme.scheme === "dark"
  // On Android the same button stands on a glass of its own, as the Android bar circles: a see-through card with a
  // rim and a soft shadow (the glass of a plain bar)
  const card = theme.isAndroid && !!bar && !bar.plain && !clear && (wantsGlass || (accentAction && disabled && !bar.inGroup))
  const androidGlass = useAndroidGlass("bar", bar?.canvas)
  // Android's clear gray, over a light blur on the web
  const androidClear = useAndroidClear(clear && !over, bright)
  if (glass && !bar) {
    // The Liquid Glass text button of the iOS 27 kit: Medium (`--button-glass-font-weight`), 17/22 at md and lg, 12 a side
    const glassWeight = theme.length("--button-glass-font-weight", 510)
    metrics.weight = glassWeight >= 590 ? "semibold" : glassWeight >= 500 ? "medium" : "regular"
    if (size === "md" || size === "lg") {
      metrics.fontSize = theme.length("--button-glass-font-size", metrics.fontSize)
      metrics.lineHeight = theme.length("--button-glass-line-height", metrics.lineHeight)
      // 12 each side, where a bordered medium button's Subheadline label takes 14
      if (!gutterSize) metrics.gutter = theme.length("--button-glass-gutter", metrics.gutter)
    }
  }
  const nativeRipple = useMaterialPress(theme)
  const android = theme.isAndroid
  const still = theme.reducedMotion
  const [pressed, setPressed] = useState(false)
  // The corners: a selected Android button keeps its checked shape. The radii at rest, pressed and selected are the
  // same on both platforms, so the corners never morph
  const corners = android && selected ? metrics.selectedRadius : metrics.radius
  // An icon in a group's capsule takes the group's 38dp slot, a circle of its own the bar's height
  const width = uniform ? (android && bar?.inGroup ? 38 : metrics.height) : undefined
  // Android's press on a bar's icon: its borderless ripple, a 40dp circle (20dp radius) centered on the icon, inside
  // a 46dp glass circle and a little wider than a group's slot (the reference's selector of mask 1, radius 20); a label
  // in a bar ripples in its own pill
  const dot = android && bar && uniform && width ? 40 : 0
  // Android's press of a button standing on its own (a bar's have none): it shrinks to 0.98 in 80ms on the default
  // curve and comes back on release in 350ms on an overshoot of 1.2, just past its size and back
  const scales = android && !bar
  const [scale] = useState(() => new Animated.Value(1))
  const scaleTo = (down: boolean) => {
    if (!scales) return
    scale.stopAnimation()
    if (still) return scale.setValue(down ? 0.98 : 1)
    Animated.timing(
      scale,
      down
        ? { toValue: 0.98, duration: 80, easing: curves.accelerateDecelerate, useNativeDriver: false }
        : { toValue: 1, duration: 350, easing: curves.overshoot(1.2), useNativeDriver: false },
    ).start()
  }
  // Android's press in a bar: the list selector on its glass circles and pills, the content color at 20% on an accent
  // one, the ink at 7% (#121A1D21) in a plain bar; a filled button's is the list selector; any other's Material's
  // pressed state layer of its label
  // Over a colour the press deepens the colour's own circle (15% to 25%), not a white or a gray layer
  const pressLayer = over
    ? over.pressed
    : android && bar
      ? bar.plain
        ? withAlpha(colors.text, 0.07)
        : accentAction
          ? withAlpha(colors.text, 0.2)
          : listSelector(theme.scheme)
      : android && variant === "solid"
        ? listSelector(theme.scheme)
        : withAlpha(colors.text, stateLayer.pressed)
  // Android's press: the ripple from the touch point, the platform's on a device and drawn here on the web, in the
  // button's shape (its corners clip it) or a bar's bare icon's 40dp circle
  const ripple = useRipple(
    pressLayer,
    android && !nativeRipple,
    still,
    dot && width ? { width: dot, height: dot, borderRadius: dot / 2, top: (metrics.height - dot) / 2, start: (width - dot) / 2 } : undefined,
  )
  const handleIn = (event: GestureResponderEvent) => {
    setPressed(true)
    scaleTo(true)
    if (android && !nativeRipple && !(disabled || inertProp)) ripple.start(event)
    onPressIn?.(event)
  }
  const handleOut = (event: GestureResponderEvent) => {
    setPressed(false)
    scaleTo(false)
    ripple.end()
    onPressOut?.(event)
  }
  const inert = disabled || inertProp
  const reduceTransparency = useReduceTransparency()
  // Disabled, the prominent glass turns gray glass, as native iOS 27.2 draws a disabled `.glassProminent`: see-through,
  // its label darker than the tertiary. Native mixes what is under it two ways: most of it blurred away and the rest
  // barely softened, so a plain area shows through in full (black under it reads 135 in light) while a row's text
  // stays faint but legible (12 levels under the glass in light, 26 over it in dark). The web lays a 1px blur, a 20px
  // one at 88% (71% in dark) over it, then the fill; elsewhere, with no blur behind a view, the fill is near opaque
  // (its alpha × 1.7: solid in light, 88% in dark).
  // Enabled, it is tinted glass the same way, near opaque: native's #181818 glass reads 44 over white and 6 over black,
  // a row's text under it faint (5 levels), and a near-white one in dark barely shows what is under it. The web lays
  // the same blurs under the color at 90% (97% in dark); elsewhere the color stays solid.
  // With Reduce Transparency on, both are opaque, as the Glass is: the color solid, the gray near opaque.
  const grayGlass = prominentGlass && disabled
  const ownStyle = StyleSheet.flatten(style)
  // Toolbar actions and standalone prominent buttons share the tint/filter tokens. The light toolbar keeps a
  // denser accent and the clear glass's colored edge. An explicit background in style remains the caller's surface:
  // no tinted child may cover that override.
  const glassLayers = (prominentGlass || barProminentGlass) && Platform.OS === "web" && !reduceTransparency && ownStyle?.backgroundColor == null
  const material = glassLayers ? prominentMaterial(theme, barProminentGlass) : null
  const materialRadius = ownStyle?.borderRadius ?? corners
  // Clear glass's colored edge needs one numeric radius. A caller's optics keep the existing renderer.
  const clearProminent = material && barProminentGlass && theme.scheme === "light" && typeof materialRadius === "number"
    && typeof material.detailFilter === "string" && material.detailFilter.trim().toLowerCase() !== "none"
    && typeof material.backdropFilter === "string" && material.backdropFilter.trim().toLowerCase() !== "none"
    && overrides?.["--toolbar-prominent-shadow"] == null && overrides?.["--toolbar-prominent-sheen"] == null
    && ownStyle?.boxShadow == null
    && !Object.entries(ownStyle ?? {}).some(([key, value]) => key !== "borderRadius" && /^border.*Radius$/.test(key) && value != null)
  const background = prominentGlass
    ? disabled
      ? disabledGlass(theme)
      : pressed && !inert
        ? theme.color("--button-prominent-glass-background-active", colors.pressed)
        : theme.color("--button-prominent-glass-background", colors.background)
    : pressed && theme.isIOS
      ? colors.pressed
      : colors.background
  // A glass button keeps its own press: only its glass changes
  const text = grayGlass && nativeProminent
    ? theme.color("--button-prominent-glass-disabled-color", dark ? "rgba(255, 255, 255, 0.34)" : "rgba(0, 0, 0, 0.5)")
    : grayGlass
    ? theme.color("--button-mobile-disabled-color", dark ? "rgba(255, 255, 255, 0.26)" : "rgba(0, 0, 0, 0.34)")
    : pressed && !inert && theme.isIOS && !glass && colors.pressedText
      ? colors.pressedText
      : colors.text
  // Material 3's disabled label is the on-surface color at 38% (buttonColors), drawn as it is
  const ink = text
  // Android's loading, both ways in 320ms on an ease-out quint: the label rises 24dp, flattens to 60% toward the
  // button's top and fades out, as the spinner rises 24dp into its place and fades in
  const [swap] = useState(() => new Animated.Value(loading ? 1 : 0))
  // The spinner stays while it leaves
  const [leaving, setLeaving] = useState(false)
  const [wasLoading, setWasLoading] = useState(loading)
  if (wasLoading !== loading) {
    setWasLoading(loading)
    setLeaving(!loading && android && !still)
  }
  // Where it last went: it moves only when `loading` changes, never on mount (each of a screen's buttons would run 320ms)
  const swapTarget = useRef(loading ? 1 : 0)
  useEffect(() => {
    const to = loading ? 1 : 0
    if (!android || still) {
      swapTarget.current = to
      swap.stopAnimation()
      swap.setValue(to)
      return
    }
    if (swapTarget.current === to) return
    swapTarget.current = to
    const animation = Animated.timing(swap, { toValue: to, duration: 320, easing: curves.easeOutQuint, useNativeDriver: false })
    animation.start(({ finished }) => {
      if (finished && !loading) setLeaving(false)
    })
    return () => animation.stop()
  }, [android, loading, still, swap])
  const shadow =
    clearProminent
      ? undefined
      : prominent && !disabled
      ? theme.token("--toolbar-prominent-shadow")
      : prominentGlass
        ? (theme.token("--button-prominent-glass-shadow") ?? theme.token("--toolbar-prominent-shadow"))
      : theme.isAndroid && bar && !bar.plain && accentAction && !disabled
        ? barShadow(theme.scheme)
        : undefined
  const minTarget = theme.isAndroid ? 48 : 44
  const hitSlop = Math.max(0, (minTarget - metrics.height) / 2)
  // Button.module.css: the gutter, or for an icon alone the space beside its icon
  const inset = uniform ? (metrics.height - metrics.iconSize) / 2 : metrics.gutter
  // A labeled button between a bar's edges gives way to them (BarItemStyle.middle)
  const yields = !!bar?.middle && !uniform && !block
  const body: ViewStyle = {
    ...(yields ? styles.shrinks : null),
    // A least height, not a fixed one: a label at a large text size grows the button rather than being cut
    minHeight: metrics.height,
    minWidth: width,
    width,
    paddingHorizontal: uniform ? 0 : metrics.gutter,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: metrics.gap,
    alignSelf: block ? "stretch" : "flex-start",
    // The glass draws its own fill: a background here would cover it
    // An Android bar's glass (with its blur on the web) is laid over this style
    ...(glass || nativeProminent ? null : { backgroundColor: glassLayers ? "transparent" : grayGlass ? withAlpha(background, 1.7) : background }),
    ...(opticallyAlign === "start" ? { marginStart: -inset } : opticallyAlign === "end" ? { marginEnd: -inset } : null),
    borderWidth: colors.border ? StyleSheet.hairlineWidth * 2 : 0,
    borderColor: colors.border,
    // The press circle of a group's icon reaches past its slot
    overflow: prominent || (dot && bar?.inGroup) ? "visible" : "hidden",
    borderCurve: "continuous",
    // The gray glass's inner highlights go on its fill, over the blur, so the blur does not smear them
    boxShadow: typeof shadow === "string" && !nativeProminent ? (glassLayers ? shadowParts(shadow, false) : shadow) : undefined,
  }
  // Each layer takes the button's corners: a parent's rounded clip does not reach a child's backdrop blur, which would
  // stand square past the corners
  const layerShape: ViewStyle | undefined = material ? {
    borderRadius: corners,
    borderCurve: ownStyle?.borderCurve ?? "continuous",
    overflow: "hidden",
    // Include physical and logical corner overrides, not just the common radius. Toolbar buttons let their shadows
    // overflow, so each filtering layer must clip itself to the same shape as its pressable.
    ...Object.fromEntries(Object.entries(ownStyle ?? {}).filter(([key, value]) => /^border.*Radius$/.test(key) && value != null)),
  } : undefined
  const glassBody = material ? (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, layerShape, { backdropFilter: material.detailFilter, WebkitBackdropFilter: material.detailFilter } as ViewStyle]} />
      {clearProminent ? (
        <Glass
          pointerEvents="none"
          aria-hidden
          clear
          tint={withAlpha(background, material.tintOpacity)}
          filterToken="--button-prominent-glass-backdrop-filter"
          blur={material.backdropBlur}
          filterOpacity={material.backdropOpacity}
          radius={typeof materialRadius === "number" ? materialRadius : corners}
          style={[StyleSheet.absoluteFill, layerShape]}
        />
      ) : (
        <>
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, layerShape, { backdropFilter: material.backdropFilter, WebkitBackdropFilter: material.backdropFilter, opacity: material.backdropOpacity } as ViewStyle]}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              layerShape,
              {
                backgroundColor: grayGlass ? background : withAlpha(background, material.tintOpacity),
                backgroundImage: typeof material.sheen === "string" && !grayGlass ? material.sheen : undefined,
                boxShadow: typeof shadow === "string" ? shadowParts(shadow, true) : undefined,
              } as ViewStyle,
            ]}
          />
        </>
      )}
    </>
  ) : null
  // The label scales from the button's top edge: on Android its row spans the button's height
  const labelMotion = android
    ? {
        opacity: swap.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        transform: [{ translateY: swap.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) }, { scaleY: swap.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }],
      }
    : { opacity: loading ? 0 : 1 }
  const spinner = android ? (
    loading || leaving ? (
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.row, { opacity: swap, transform: [{ translateY: swap.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
        <Spinner color={ink} />
      </Animated.View>
    ) : null
  ) : loading ? (
    <ActivityIndicator style={StyleSheet.absoluteFill} color={text} size={metrics.indicator > 20 ? "large" : "small"} />
  ) : null
  const content = (
    <TextColorProvider value={ink}>
      <IconDefaultsProvider size={metrics.iconSize} color={ink}>
        <Animated.View style={[styles.row, android ? styles.fromTop : null, labelLines > 1 || yields ? styles.shrinks : null, { gap: metrics.gap }, labelMotion]}>{renderChildren(children, metrics, labelLines, yields)}</Animated.View>
        {spinner}
      </IconDefaultsProvider>
    </TextColorProvider>
  )
  const layer = ripple.layer
  const pressable = {
    accessibilityRole: "button" as const,
    accessibilityState: { disabled: inert, selected, busy: loading, ...accessibilityState },
    // react-native-web reads the ARIA props, not accessibilityState
    "aria-selected": selected,
    "aria-busy": loading,
    disabled: inert,
    hitSlop,
    onPressIn: handleIn,
    onPressOut: handleOut,
    ...rest,
  }
  // A glass button's `style`: what places it among its siblings goes on its pressable, what shapes it (its size, its
  // corners, its padding) on its glass, the surface one sees (BottomActions sets its height and corners so)
  const { outer, surface } = glass || nativeProminent ? splitStyle(style) : { outer: style, surface: null }
  const glassRadius = typeof surface?.borderRadius === "number" ? surface.borderRadius : metrics.radius
  if (nativeProminent) {
    const fill = bar
      ? theme.color("--toolbar-prominent-background")
      : theme.color("--button-prominent-glass-background", buttonColors(theme, color, variant, false, selected).background)
    const tint = disabled ? withAlpha(fill, dark ? 0.33 : 0.45) : fill
    return (
      <Pressable {...pressable} style={[{ alignSelf: block ? "stretch" : "flex-start" }, yields ? styles.shrinks : null, outer]}>
        <Glass interactive={!inert} tint={tint} radius={glassRadius} style={[body, { borderRadius: metrics.radius }, surface]}>
          {content}
        </Glass>
      </Pressable>
    )
  }
  if (glass) {
    return (
      <Pressable {...pressable} style={[{ alignSelf: block ? "stretch" : "flex-start" }, yields ? styles.shrinks : null, outer]}>
        <Glass interactive={!inert} clear={clear} tint={bright ? (pressed && !inert ? colors.pressed : colors.background) : undefined} elevation={bar?.raised ? "raised" : "regular"} radius={glassRadius} fillToken={pressed && !inert ? (clear ? "--mobile-glass-clear-background-active" : "--mobile-glass-background-active") : undefined} refract style={[body, { borderRadius: metrics.radius }, surface]}>
          {content}
        </Glass>
      </Pressable>
    )
  }
  // The pressable is the body: the native ripple is drawn and clipped by the view that has the (animated) corners
  return (
    <AnimatedPressable
      {...pressable}
      android_ripple={
        nativeRipple ? { color: pressLayer, foreground: true, ...(dot ? { borderless: true, radius: dot / 2 } : null) } : undefined
      }
      style={[body, card ? androidGlass : androidClear, over && clear ? ({ boxShadow: over.rim } as ViewStyle) : null, { borderRadius: corners }, scales ? { transform: [{ scale }] } : null, style]}
    >
      {glassBody}
      {layer}
      {content}
    </AnimatedPressable>
  )
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/** The style keys that place a view among its siblings: a glass button's pressable takes them. */
const OUTER_KEYS = new Set([
  "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "marginStart", "marginEnd", "marginHorizontal", "marginVertical",
  "marginBlock", "marginBlockStart", "marginBlockEnd", "marginInline", "marginInlineStart", "marginInlineEnd",
  "position", "top", "bottom", "left", "right", "start", "end", "inset", "insetBlock", "insetBlockStart", "insetBlockEnd", "insetInline", "insetInlineStart", "insetInlineEnd",
  "flex", "flexGrow", "flexShrink", "flexBasis", "alignSelf", "zIndex", "transform", "transformOrigin", "opacity", "display",
])
/** The size keys both take: the pressable is as large as its glass. */
const SIZE_KEYS = new Set(["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "aspectRatio"])

/** A glass button's style, split into its pressable's (its place, its size) and its glass's (its size, its shape). */
function splitStyle(style: StyleProp<ViewStyle>): { outer: ViewStyle; surface: ViewStyle } {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>
  const outer: Record<string, unknown> = {}
  const surface: Record<string, unknown> = {}
  for (const key of Object.keys(flat)) {
    if (OUTER_KEYS.has(key)) outer[key] = flat[key]
    else if (SIZE_KEYS.has(key)) {
      outer[key] = flat[key]
      surface[key] = flat[key]
    } else surface[key] = flat[key]
  }
  // A pressable that grows (flex) takes its glass with it
  if (outer.flex != null || outer.flexGrow != null) surface.flexGrow = 1
  return { outer: outer as ViewStyle, surface: surface as ViewStyle }
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  fromTop: { alignSelf: "stretch", transformOrigin: "top" },
  grow: { flexGrow: 1, flexShrink: 1 },
  wraps: { flexShrink: 1, minWidth: 0, textAlign: "center" },
  shrinks: { flexShrink: 1, minWidth: 0, maxWidth: "100%" },
  cuts: { flexShrink: 1, minWidth: 0 },
})
