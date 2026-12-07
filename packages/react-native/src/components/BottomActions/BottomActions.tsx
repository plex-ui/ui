import { Children, cloneElement, isValidElement, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { AccessibilityInfo, Animated, Platform, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { ANDROID_FADE_ALPHA, ANDROID_FADE_STOPS, BAR_EDGE_REACH, BAR_EDGE_WHOLE, HardBottomEdge, SoftBarBottomEdge, SoftBottomEdge, TabBarFade } from "../../internal/BarBackdrop"
import { curves } from "../../internal/motion"
import { useTransitionValue } from "../../internal/transition"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Button, type ButtonProps } from "../Button/Button"

/** What stands between floating actions and the content under them */
export type BottomActionsBackground = "soft" | "hard" | "fade" | "none"

export type BottomActionsProps = {
  /**
   * The screen's main action, a Button, and an optional second Button under it ("Not now", "Skip"). A second Button
   * with no `variant` of its own takes the platform's: on iOS 26 a glass capsule of the same size, as Apple's
   * step-by-step sheets set "Skip"; on Android a ghost button.
   */
  children: ReactNode
  /**
   * Puts the actions over the content (a scroll view under them), over the edge `background` sets (iOS 27.2's soft
   * edge by default, as a bottom bar's); on Android the screen's color fading in. Off, they take their room at the end
   * of the screen. @default false
   */
  floating?: boolean
  /**
   * The edge under floating actions, as iOS 27.2 draws a bottom bar's. `soft`: its soft edge, the lowest 118pt of
   * the screen, the content there veiled in the screen's color (to 46% in light, 56% in dark at the edge) and blurred
   * the more the lower it lies, whatever the actions' height. `hard`: its hard edge, from the actions' top (8 above the
   * first) to the screen's edge, the content blurred under the screen's color at 53% (60% in dark) and a hairline on
   * top, as the plan picker of iCloud+ stands its Upgrade and Not Now. `fade`: TabBar's fade, the content running on
   * under the actions, crisp: from the top action's top the screen's color comes in over 60pt to 85% and holds to the
   * screen's edge; no blur. `none`: nothing under the actions, the content running on bare under them, as Health
   * floats its Next. Android draws its soft edge for all but `none`, as TabBar does. @default "soft"
   */
  background?: BottomActionsBackground
  /** The color the floating edge fades into: the screen's (a grouped screen's gray). @default the theme's background */
  canvasColor?: string
  /**
   * No main action: the lone Button takes the second action's look (iOS 26's glass capsule, Android's ghost button),
   * as a step whose rows move on by themselves keeps only its way past ("Skip"). @default false
   */
  secondary?: boolean
  /**
   * Floating actions out of the way: they move down off the screen by their height and fade, and take no presses
   * while away (iOS 300ms ease in and out; Android Material's 175ms out and 225ms back). `useHideOnScroll` sets it
   * from the scroll view under them. With reduced motion they fade at once. @default false
   */
  hidden?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
}

export type HideOnScrollOptions = {
  /** How far down the content scrolls before the actions go. @default 24 */
  threshold?: number
  /**
   * Near the end of the content (within `endDistance`): `show` brings the actions back, as Safari's bar comes back
   * at a page's end; `hide` keeps them away, for a page whose own actions stand at its end. @default "show"
   */
  atEnd?: "show" | "hide"
  /** How near the end counts as the end. @default 24 */
  endDistance?: number
}

/**
 * Floating actions that go as the content scrolls down past `threshold` and come back on the way up, as iOS 26
 * minimizes its bars and Material's bottom app bar hides on scroll. Spread the scroll props on the scroll view and
 * pass `hidden` to BottomActions. A bounce past either end moves nothing, and with a screen reader on (iOS, Android)
 * the actions stay.
 */
export function useHideOnScroll({ threshold = 24, atEnd = "show", endDistance = 24 }: HideOnScrollOptions = {}) {
  const [hidden, setHidden] = useState(false)
  const [reader, setReader] = useState(false)
  const last = useRef(0)
  useEffect(() => {
    // react-native-web cannot tell and answers yes, so the web goes by the scroll alone
    if (Platform.OS === "web") return
    let live = true
    AccessibilityInfo.isScreenReaderEnabled().then((on) => live && setReader(on), () => undefined)
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setReader)
    return () => {
      live = false
      subscription.remove()
    }
  }, [])
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
      const most = Math.max(0, contentSize.height - layoutMeasurement.height)
      const y = Math.min(Math.max(contentOffset.y, 0), most)
      const delta = y - last.current
      last.current = y
      if (y <= threshold) return setHidden(false)
      if (most - y <= endDistance) return setHidden(atEnd === "hide")
      if (delta > 0) setHidden(true)
      else if (delta < 0) setHidden(false)
    },
    [threshold, atEnd, endDistance],
  )
  return { hidden: hidden && !reader, onScroll, scrollEventThrottle: 16 }
}

/**
 * Where the actions stand: `side` from the screen's sides, `height` each, `gap` apart, `paddingTop` over the first and
 * `bottom` from the screen's bottom edge under the last. iOS: 36 from the sides (`--bottom-actions-side`), 52 tall, 2
 * over the safe area (34 on a Face ID iPhone; a phone with a home button has none, so 16 there). Android: on the page's
 * gutter (`--bottom-actions-side-android`, else `--page-gutter-android`, 16, Material's compact margin), 48 tall, 16 over
 * the gesture bar.
 */
function actionsBox(theme: Theme, safeBottom: number) {
  const android = theme.isAndroid
  return {
    // An app that keeps the actions on its words' line at every width sets the token to that line:
    // `calc(var(--page-gutter) + var(--list-row-inset))`, 36 under 414pt and 40 from it
    side: android ? theme.length("--bottom-actions-side-android", theme.length("--page-gutter-android", 16)) : theme.length("--bottom-actions-side", 36),
    bottom: android ? Math.max(safeBottom, 0) + 16 : safeBottom > 0 ? safeBottom + 2 : 16,
    height: android ? 48 : 52,
    paddingTop: 8,
    gap: 8,
  }
}

/** Where a screen's bottom actions stand, as `useBottomActionsMetrics` gives it. */
export type BottomActionsMetrics = {
  /** From the screen's sides to the actions' (iOS 36, `--bottom-actions-side`; Android 16): an edge a screen's own words line up on. */
  side: number
  /** An action's height (iOS 52, Android 48; a brand's accent Button keeps its `--button-accent-height`). */
  height: number
  /** Between two actions. */
  gap: number
  /** Over the first action, inside the actions' box. */
  paddingTop: number
  /** From the screen's bottom edge to the last action's bottom: iOS 2 over the safe area (16 with none), Android 16 over it. */
  bottom: number
  /** The actions' whole box from the screen's bottom edge, for `count` actions: what a scroll keeps clear under its end. */
  top: number
  /**
   * The soft edge floating actions stand on, as BottomActions draws it by default: `top` from the screen's bottom edge
   * to where it starts, `fade` how far the screen's color eases in from there (it holds from there to the bottom). iOS:
   * iOS 27.2's veil, 118 and 114 (its peak 4 over the screen's edge) for any count; Android: 13 over the first action's
   * top, easing in over 60, for an app that draws an edge of its own under them.
   */
  edge: { top: number; fade: number }
}

/** Android's edge under floating actions: from 13 over the first action's top, the screen's color easing in over 60. */
const ANDROID_EDGE_OVER = 13
const ANDROID_EDGE_FADE = 60

/**
 * Where BottomActions stands its actions, without drawing them: for a screen of an app's own that lines its words up on
 * the actions' edge, or keeps their room. Pass how many actions stand (`count`, 1 by default).
 */
export function useBottomActionsMetrics({ count = 1 }: { count?: number } = {}): BottomActionsMetrics {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const box = actionsBox(theme, insets.bottom)
  const many = Math.max(1, count)
  const top = box.paddingTop + many * box.height + (many - 1) * box.gap + box.bottom
  const edge = theme.isAndroid
    ? { top: top - box.paddingTop + ANDROID_EDGE_OVER, fade: ANDROID_EDGE_FADE }
    : { top: BAR_EDGE_REACH, fade: BAR_EDGE_REACH - BAR_EDGE_WHOLE }
  return { ...box, top, edge }
}

/**
 * The main action at the bottom of a phone screen: an onboarding's "Continue", a form's "Create account". iOS 26: a
 * capsule across the screen, 36pt from its sides, 52pt tall, its bottom just over the home indicator (2pt above the
 * safe area, about 36pt from the screen's edge on a Face ID iPhone), as iOS 26's own setup screens set it; a second
 * action stands under it, 8 apart. Android: the Plex Android look's 48dp full-width button, 16dp from the sides and
 * 16 above the gesture bar. Each Button inside is a block of the size `3xl` unless it sets its own.
 */
export function BottomActions({ children, floating = false, background = "soft", canvasColor, secondary = false, hidden = false, testID, style }: BottomActionsProps) {
  const theme = useTheme()
  const away = floating && hidden
  // The web: away, the actions leave the Tab order too (pointerEvents and aria-hidden keep them focusable there)
  const bar = useRef<ComponentRef<typeof View>>(null)
  useEffect(() => {
    if (Platform.OS !== "web") return
    const node = bar.current as unknown as HTMLElement | null
    if (node && "inert" in node) node.inert = away
  }, [away])
  const [own, setOwn] = useState(0)
  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height
    setOwn((old) => (old === next ? old : next))
  }
  const shift = useTransitionValue(away ? 1 : 0, {
    duration: theme.isAndroid ? (away ? 175 : 225) : 300,
    easing: theme.isAndroid ? (away ? curves.accelerate : curves.decelerate) : curves.easeInOut,
    native: true,
    reducedMotion: theme.reducedMotion,
  })
  const insets = useSafeAreaInsets()
  const android = theme.isAndroid
  const { side, bottom, height, paddingTop, gap } = actionsBox(theme, insets.bottom)
  const canvas = canvasColor ?? theme.colors.background
  const actions = Children.toArray(children).map((child, index) => {
    if (!isValidElement(child) || child.type !== Button) return child
    const props = child.props as ButtonProps
    // The second action: iOS 26's glass capsule of the main one's size, Android's ghost button
    const second =
      (index > 0 || secondary) && props.variant === undefined
        ? android
          ? { variant: "ghost" as const, color: props.color ?? ("secondary" as const) }
          : { variant: "soft" as const, color: props.color ?? ("secondary" as const), mobileMaterial: props.mobileMaterial ?? ("glass" as const) }
        : null
    // A floating main action that cannot be pressed (Health's Next before a choice) is Button's own gray glass, iOS
    // 27.2's disabled `.glassProminent`
    // A brand's accent button keeps its own height and corners (`--button-accent-height`, `--button-accent-radius`)
    const own = props.color === "accent" && theme.token("--button-accent-height") != null ? theme.length("--button-accent-height") : height
    // iOS: a capsule. Android: the Button's own shape, Telegram's main button at a screen's foot (its 8dp corners), or
    // a pill where the Button is round (`pill`, `shape="round"`, a ghost, the app's `buttonShape`), a pill of the
    // actions' height whatever the Button's size. A brand's accent radius stands over both
    const round = props.shape != null ? props.shape === "round" : !!props.pill || !!props.uniform || (second?.variant ?? props.variant) === "ghost" || theme.buttonShape === "round"
    const corner =
      props.color === "accent" && theme.token("--button-accent-radius") != null ? Math.min(theme.length("--button-accent-radius"), own / 2) : !android || round ? own / 2 : null
    // The main floating action on iOS 26 is prominent glass (`.glassProminent`): its color with the glass rim
    const main = !second && floating && !android && (props.variant ?? "solid") === "solid" ? { mobileMaterial: props.mobileMaterial ?? ("glass" as const) } : null
    const button = cloneElement(child as ReactElement<ButtonProps>, {
      ...second,
      ...main,
      block: props.block ?? true,
      size: props.size ?? "3xl",
      style: [corner == null ? { minHeight: own } : { minHeight: own, borderRadius: corner }, props.style],
    })
    // A disabled one is see-through gray glass: the rows under it show through, softened, as native's do
    return button
  })
  const motion = floating
    ? {
        opacity: shift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        // With reduced motion the actions fade where they stand
        transform: [{ translateY: theme.reducedMotion ? 0 : shift.interpolate({ inputRange: [0, 1], outputRange: [0, own] }) }],
      }
    : null
  return (
    <Animated.View
      ref={bar}
      testID={testID}
      pointerEvents={away ? "none" : "box-none"}
      accessibilityElementsHidden={away}
      aria-hidden={away || undefined}
      importantForAccessibility={away ? "no-hide-descendants" : "auto"}
      onLayout={floating ? onLayout : undefined}
      style={[styles.bar, { paddingHorizontal: side, paddingTop, paddingBottom: bottom, gap }, floating ? styles.floating : null, motion, style]}
    >
      {floating && background !== "none" ? (
        android ? (
          <SoftBottomEdge
            fill={withAlpha(canvas, ANDROID_FADE_ALPHA)}
            top={paddingTop - ANDROID_EDGE_OVER + ANDROID_EDGE_FADE}
            tail={ANDROID_EDGE_FADE}
            blur={0}
            stops={ANDROID_FADE_STOPS}
          />
        ) : background === "fade" ? (
          <TabBarFade fill={canvas} top={paddingTop} />
        ) : background === "hard" ? (
          <HardBottomEdge fill={canvas} line={theme.color("--page-bar-hard-line")} />
        ) : (
          <SoftBarBottomEdge fill={canvas} />
        )
      ) : null}
      {actions}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  bar: { alignSelf: "stretch" },
  floating: { position: "absolute", left: 0, right: 0, bottom: 0 },
})
