import { cloneElement, createContext, isValidElement, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, I18nManager, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type LayoutRectangle, type StyleProp, type ViewProps, type ViewStyle } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { copied, inertAs } from "../../internal/copied"
import {
  BarBackdrop,
  BarShadow,
  HardBottomEdge,
  MediaProtection,
  SoftBarBottomEdge,
  SoftBottomEdge,
  SoftTopEdge,
  SoftTopFade,
  ANDROID_FADE_ALPHA,
  ANDROID_FADE_STOPS,
  glassBarBlur,
  useAndroidGlass,
} from "../../internal/BarBackdrop"
import { physicalPadding, useRTL } from "../../internal/direction"
import { StillCopyContext } from "../../internal/stillCopy"
import { useElasticScroll } from "../../internal/elasticScroll"
import { sameLook } from "../../internal/sameLook"
import { Glass, useAndroidClear } from "../../internal/Glass"
import { Pressable } from "../../internal/Pressable"
import { TYPING_DOTS, TypingDots } from "../../internal/TypingDots"
import ChevronRightMd from "../../icons/plex/ChevronRightMd"
import { Avatar, type AvatarProps } from "../Avatar/Avatar"
import { curves } from "../../internal/motion"
import { androidClearFill, androidClearOverOf, divider, withAlpha } from "../../theme/material"
import { textOf } from "../../internal/children"
import { FixedTextSize, useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { flattenChildren } from "../../internal/children"
import { BarFieldContext, BarItemContext, type BarItemStyle } from "../Button/Button"
import { SegmentedControlRowContext } from "../SegmentedControl/SegmentedControl"
import { Text, textColor } from "../Text/Text"
import { SheetFloatInsetContext } from "../BottomSheet/context"

export type ToolbarPlacement = "top" | "bottom"
export type ToolbarTitleStyle = "inline" | "large"
export type ToolbarTitleAlign = "center" | "start"
export type ToolbarBackground = "soft" | "glass" | "hard" | "none" | "media"

export type ToolbarProps = ViewProps & {
  /** @default "top" */
  placement?: ToolbarPlacement
  /** A title in the row of the controls, or the large title under them. @default "inline" */
  titleStyle?: ToolbarTitleStyle
  /**
   * Where an inline title stands; a large one starts at the leading edge.
   * @default "center"; "start" in an opaque (`hard`) top bar on Android
   */
  titleAlign?: ToolbarTitleAlign
  /**
   * How the bar meets content under it: `glass` a translucent blurred bar with a line, `hard` an opaque one, `soft` a
   * veil that fades out (on Android the screen's color over a light blur), `none` nothing. Each shows once
   * `scrolled` says content is under the bar; a bottom bar's soft edge stays. On iOS a bottom bar's edges are iOS
   * 27.2's: `soft` the lowest 118pt of the screen veiled and blurred, `hard` the content under the bar blurred under the
   * screen's color at 53% (60% in dark) with a hairline on top. A `hard` top bar on Android is its
   * classic bar, drawn at all times: 56dp in the cards' color with a 3dp shadow under it, its icons plain in 48dp
   * targets with no circles, the title from the start (72dp in after a back button), 18 over a subtitle of 14.
   * `media` is a bar over a photo or a video that runs under it (a viewer, a full-screen dialog over a picture), drawn
   * whatever `scrolled` says: on Android the platform's system bar protection (AndroidX's GradientProtection) over the
   * status bar and the bar, black from the screen's edge at 50% (`--toolbar-media-protection`), eased out on
   * cubic-bezier(0.42, 0, 0.58, 1) to clear 1.2 times the bar's height in; on iOS nothing, as its clear glass adapts.
   * @default "glass" at the top on iOS, "soft" at the bottom and on Android
   */
  background?: ToolbarBackground
  /** Content is under the bar (scrolled under a top bar, running on under a bottom one). */
  scrolled?: boolean
  /**
   * How far the content under a top bar has scrolled (a scroll view's `contentOffset.y`, as a number or an animated
   * value), for a large title on iOS to go with it, as iOS 26's does: the title rides the content up under the bar's
   * controls (down with it past the top), its rows stop 10 under the controls and stay there over the content, and
   * once the title has gone under the bar the bar shows it inline, the two swapping over 300ms (not with the
   * scroll). Until then a `glass` bar draws no background and a `hard` one no line: the large title is the content
   * under the controls. Content is under the bar once it is past 0, whatever `scrolled` says. A floating bar keeps
   * telling its full height, the content's start.
   */
  scrollY?: number | Animated.Value
  /**
   * Whether the bar shows its inline title. `false` keeps it unseen and unread, its room kept so nothing in the bar
   * moves; `true` brings it in as a large title's turn does, over 300ms (at once with reduced motion), and it goes the
   * same way. For a title that stands on the screen itself (a section's heading under the large title) and that the
   * bar takes up once the scroll has carried it under the bar. Unset, the title shows as always; a large title riding
   * the scroll (`scrollY`) keeps its own turn.
   */
  titleShown?: boolean
  /**
   * Android's opaque top bar (`background="hard"`) lifts on scroll, as Material 3's top app bar: at rest it stands in
   * the screen's color (`canvasColor`) with no shadow, and takes the cards' color and its shadow once content is under
   * it (`scrolled`, or `scrollY` past 0). Its title, inset and padding stay the opaque bar's in both. Unset, the opaque
   * bar stands in the cards' color at all times. iOS and Android's other bars draw their backgrounds on scroll anyway.
   */
  liftOnScroll?: boolean
  /**
   * The color of the screen under the bar, which its scroll edge takes (a grouped screen's canvas, a sheet's panel).
   * @default the theme's background
   */
  canvasColor?: string
  /**
   * Android: the colour the bar stands over (a header or a page of a colour of its own). Its clear controls
   * (`mobileMaterial="clear"`, a clear Toolbar.Group) are Telegram's profile header buttons over the header's own
   * colour: white over a light colour, the colour lifted at 35% over a dark one, between them more saturated and darker
   * at 15%, their glyphs white, black over a light colour. With content scrolled under the bar they go over to the bar's
   * glass and its ink, as Telegram's header buttons go over to its simple screens' glass. Unset (a photo or a video
   * under the bar), their dark circle. iOS's clear glass shows what is under it itself.
   */
  overColor?: string
  /** Pads the bar for the status bar or the home indicator. @default true */
  safeArea?: boolean
  /**
   * The room from the screen's sides to the bar's controls and rows, in points, for the product to set: 16, as a
   * messenger keeps on every phone, or 20, UIKit's margin on a wide phone. Without it the platform's: on iOS the layout
   * margin at the top (`--toolbar-gutter`: 16, and 20 on a phone 414 wide or more) and 28 at the bottom; on Android
   * Material's (4 or 6 at the top, 16 at the bottom).
   */
  gutter?: number
  /**
   * The bar lies over the content at its edge, as iOS's bars do: the content runs on under it and starts its scroll
   * below it. Inside a `ToolbarInsetProvider` it tells its height, which `useToolbarInset()` gives the content (a
   * scroll view's top or bottom padding, each page of a Pager).
   */
  floating?: boolean
  /**
   * A move between the screens of a stack that the bar stays over: the bar of the screen it comes from and the move's
   * progress. iOS 27.2's push, measured on the simulator: the glass buttons stand still above the screens, an item
   * both bars have (the same look) as it is, one that changes fading out (40–240ms) as its successor fades in
   * (100–300ms); the title, the large title, the rows and the bar's edge travel with their screens, the incoming ones
   * on the card, the outgoing ones a third as far and covered by it, the incoming title passing under the buttons.
   * Android's bar stays as Material's fade through runs: its parts fade out over the first 35% of the move and the
   * new ones in over the rest; what both bars share (a back button, the same background) stays drawn. With Reduce
   * Motion the parts crossfade in place. Drop it once the move ends. The other bar, and on an iOS back this bar's screen
   * under the leaving card, are drawn as copies: their elements' refs are left out and their fields take no focus, but
   * a component that sets a ref of its own (one from a context, say) sets it in a copy too, and a copy starts from its
   * parts' first state.
   */
  transition?: ToolbarTransition
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

/** A move between the screens of a stack, for `Toolbar transition`. */
export type ToolbarTransition = {
  /** The bar of the screen this one takes over from: the one under it on a push, the one leaving on a back. */
  from: ReactElement<ToolbarProps>
  /**
   * 0 as the move starts, 1 once this bar's screen is in front: the incoming card's progress on a push, 1 less the
   * leaving card's on a back (a gesture's too). The fades are timed for a card that moves as UIKit's (τ ≈ 78ms).
   */
  progress: Animated.Value | Animated.AnimatedInterpolation<number>
  /** `push`: this bar's screen comes in over the other; `back`: the other leaves, uncovering this one. @default "push" */
  direction?: "push" | "back"
}

/** The room the floating bars of a screen take at its top and bottom. */
export type ToolbarInset = { top: number; bottom: number }
type InsetStore = { inset: ToolbarInset; set: (edge: "top" | "bottom", height: number) => void }
const InsetContext = createContext<InsetStore | null>(null)

/**
 * Holds the room of a screen's floating bars (`Toolbar floating`), for its content to start under them: wrap the
 * screen, bars and content together.
 */
export function ToolbarInsetProvider({ children }: { children?: ReactNode }) {
  const [inset, setInset] = useState<ToolbarInset>({ top: 0, bottom: 0 })
  const set = useCallback((edge: "top" | "bottom", height: number) => setInset((old) => (old[edge] === height ? old : { ...old, [edge]: height })), [])
  const store = useMemo<InsetStore>(() => ({ inset, set }), [inset, set])
  return <InsetContext.Provider value={store}>{children}</InsetContext.Provider>
}

/**
 * The room the screen's floating bars take (their full height, the status bar's or the home indicator's room in it):
 * pad a scroll view's content with it, so its content starts under the bar and runs on under it as it scrolls.
 */
export function useToolbarInset(): ToolbarInset {
  return useContext(InsetContext)?.inset ?? NO_INSET
}

/** Sets the room a floating part of the screen's end takes (a composer), as a floating bar does; internal. */
export function useToolbarInsetSetter() {
  return useContext(InsetContext)?.set
}
const NO_INSET: ToolbarInset = { top: 0, bottom: 0 }

type Placement = { placement: ToolbarPlacement; plain?: boolean }
const ToolbarContext = createContext<Placement>({ placement: "top" })

/**
 * Which parts of a bar one layer of its transition draws: its background, its screen's parts (the title, the large
 * title, the middle and the rows) and each side's items. A part left out keeps its room unseen, so every layer of a
 * bar lays out the same.
 */
type BarLayer = { backdrop: boolean; screen: boolean; leading: boolean; trailing: boolean }
const BAR_LAYERS: Record<string, BarLayer> = {}
const barLayer = (backdrop: boolean, screen: boolean, leading: boolean, trailing: boolean) =>
  (BAR_LAYERS[`${+backdrop}${+screen}${+leading}${+trailing}`] ??= { backdrop, screen, leading, trailing })
const EVERY_PART = barLayer(true, true, true, true)
/** A copy of a bar's background alone (one both bars share): it mounts none of the bar's parts */
const BACKDROP_ONLY = barLayer(true, false, false, false)
const BarLayerContext = createContext<BarLayer>(EVERY_PART)

/** The leading items: a back button. */
function ToolbarLeading({ children, style, ...rest }: ViewProps) {
  const theme = useTheme()
  return (
    <View {...rest} style={[styles.slot, { gap: slotGap(theme, useContext(ToolbarContext)) }, style]}>
      {children}
    </View>
  )
}
ToolbarLeading.displayName = "Toolbar.Leading"

/** The trailing items: actions, a confirm button. */
function ToolbarTrailing({ children, style, ...rest }: ViewProps) {
  const theme = useTheme()
  return (
    <View {...rest} style={[styles.slot, styles.trailing, { gap: slotGap(theme, useContext(ToolbarContext)) }, style]}>
      {children}
    </View>
  )
}
ToolbarTrailing.displayName = "Toolbar.Trailing"

export type ToolbarContentProps = ViewProps & {
  /** Stretches between the leading and trailing items, as a search field does. */
  fill?: boolean
}

/** Custom middle content: a segmented control, a single centered action, a search field. */
function ToolbarContent({ fill = false, children, style, ...rest }: ToolbarContentProps) {
  const theme = useTheme()
  const bar = useContext(BarItemContext)
  return (
    <View {...rest} style={[styles.slot, styles.content, { gap: slotGap(theme, useContext(ToolbarContext)) }, fill ? styles.fill : null, style]}>
      {/* Between the edges a button with words gives way to them and cuts its label, as an iOS bar item does */}
      {bar ? <BarItemContext.Provider value={{ ...bar, middle: true }}>{children}</BarItemContext.Provider> : children}
    </View>
  )
}
ToolbarContent.displayName = "Toolbar.Content"

/** The Android capsule's width and its glass coming or going as its buttons change: 320ms on an ease-out quint. */
const GROUP_CHANGE = { duration: 320, easing: curves.easeOutQuint }
/** The capsule's padding on either end: a width of no more than both is a capsule with no buttons. */
const GROUP_PADDING = 4

/**
 * The Android capsule of actions: 46dp of the bar's glass, its icons in 38dp slots
 * 4 from its ends. When its buttons change, its glass follows their width over 320ms (ease-out quint), from the
 * trailing end, never narrower than a circle; with no buttons left it fades out, and back in as they come.
 */
function AndroidGroup({ item, children, style, onLayout, ...rest }: ViewProps & { item: BarItemStyle }) {
  const theme = useTheme()
  const barGlass = useAndroidGlass("bar", item.canvas)
  // Clear, Android has no glass: the clear button's dark fill, black at 50% (over a light blur on the web); over a
  // colour (`overColor`), the colour lifted, as Telegram's header buttons
  // Over a colour with content scrolled under the bar the capsule goes over to the bar's glass, as a clear circle does
  const material = item.raised && item.overColor ? undefined : item.material
  const over = material ? androidClearOverOf(theme, item.overColor ?? "") : undefined
  const clearStyle = useAndroidClear(material != null && !over, material === "clear-light")
  const glass = material ? [{ backgroundColor: over?.fill ?? clearFill(theme, material) }, clearStyle, over ? ({ boxShadow: over.rim } as ViewStyle) : null] : barGlass
  const [width] = useState(() => new Animated.Value(0))
  const [opacity] = useState(() => new Animated.Value(1))
  const filled = useRef<boolean | null>(null)
  const [measured, setMeasured] = useState(false)
  const handleLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width
    const hasItems = next > 2 * GROUP_PADDING + 0.5
    const changed = filled.current !== hasItems
    filled.current = hasItems
    if (!measured || theme.reducedMotion) {
      width.setValue(next)
      opacity.setValue(hasItems ? 1 : 0)
    } else {
      Animated.timing(width, { toValue: next, ...GROUP_CHANGE, useNativeDriver: false }).start()
      if (changed) Animated.timing(opacity, { toValue: hasItems ? 1 : 0, ...GROUP_CHANGE, useNativeDriver: false }).start()
    }
    if (!measured) setMeasured(true)
    onLayout?.(event)
  }
  const radius = item.height / 2
  // The glass keeps at least a circle's width, so an emptied capsule shrinks to a circle as it fades
  const glassWidth = width.interpolate({ inputRange: [item.height, item.height + 1], outputRange: [item.height, item.height + 1], extrapolateLeft: "clamp" })
  return (
    <BarItemContext.Provider value={{ ...item, inGroup: true }}>
      <View accessibilityRole="toolbar" {...rest} onLayout={handleLayout} style={[styles.slot, { height: item.height, paddingHorizontal: GROUP_PADDING }, style]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.groupGlass, { borderRadius: radius, opacity }, measured ? { width: glassWidth } : { start: 0 }, glass]}
        />
        {children}
      </View>
    </BarItemContext.Provider>
  )
}

/** The clear glass's fill: gray 153 at 17%, a white frost over a bright color; on Android (no glass) a dark one. */
const clearFill = (theme: Theme, material: NonNullable<BarItemStyle["material"]>) =>
  material === "clear-light"
    ? theme.color("--mobile-glass-clear-light-background", "rgba(255, 255, 255, 0.42)")
    : theme.isAndroid
      ? androidClearFill(theme)
      : theme.color("--mobile-glass-clear-background", "rgba(153, 153, 153, 0.17)")

export type ToolbarGroupProps = ViewProps & {
  /**
   * The capsule's material. `clear` is iOS 26's clear glass over a photo, a video or a color, as a bar's circle in
   * `mobileMaterial="clear"`: a light frost, its items' labels #f5f5f5 in both themes; `clear-light` the clear glass
   * over a bright color, a white frost and dark labels. Android has no glass: the clear button's dark fill, black at 50%.
   * An opaque Android bar keeps its plain icons. @default "glass"
   */
  mobileMaterial?: "glass" | "clear" | "clear-light"
}

/** Buttons that share one capsule: of glass on iOS, of the glass of a bar's circles on Android (the bar's action group). */
function ToolbarGroup({ mobileMaterial = "glass", children, style, ...rest }: ToolbarGroupProps) {
  const theme = useTheme()
  const bar = useContext(ToolbarContext)
  const { placement } = bar
  const parent = useContext(BarItemContext)
  const material = mobileMaterial === "glass" ? undefined : mobileMaterial
  const item = useMemo(() => (parent && !parent.plain ? { ...parent, material } : parent), [parent, material])
  // An opaque Android bar sets its icons side by side, plain, with no capsule
  if (theme.isAndroid && item?.plain) {
    return (
      <View accessibilityRole="toolbar" {...rest} style={[styles.slot, style]}>
        {children}
      </View>
    )
  }
  if (theme.isAndroid && item) {
    return (
      <AndroidGroup item={item} {...rest} style={style}>
        {children}
      </AndroidGroup>
    )
  }
  if (!item) {
    return (
      <View accessibilityRole="toolbar" {...rest} style={[styles.slot, { gap: slotGap(theme, bar) }, style]}>
        {children}
      </View>
    )
  }
  const bottom = placement === "bottom"
  return (
    <BarItemContext.Provider value={{ ...item, inGroup: true }}>
      <Glass
        accessibilityRole="toolbar"
        {...rest}
        clear={material != null}
        tint={material === "clear-light" ? clearFill(theme, material) : undefined}
        elevation={item.raised ? "raised" : "regular"}
        radius={item.height / 2}
        refract
        style={[
          styles.slot,
          {
            gap: theme.length(bottom ? "--toolbar-bottom-group-gap" : "--toolbar-group-gap", bottom ? 8 : 10),
            paddingHorizontal: theme.length(bottom ? "--toolbar-bottom-group-padding" : "--toolbar-group-padding", bottom ? 2 : 1),
          },
          style,
        ]}
      >
        {children}
      </Glass>
    </BarItemContext.Provider>
  )
}
ToolbarGroup.displayName = "Toolbar.Group"

export type ToolbarLabelProps = ViewProps & {
  /** The text: a step of a flow ("3 of 10"), a count, a status. Its digits keep one width as it changes. */
  children: ReactNode
}

/**
 * A text in the bar that is not a button: a step of a flow, a count, a status. On iOS it stands in a capsule of the
 * bar's glass as a button would, as SwiftUI draws a Text in a toolbar (iOS 27.2 ref-app tb-status: 48pt in a bottom bar,
 * 15pt Semibold, 8pt from its ends); on Android it is the bar's plain text, 14sp Medium. Read as text, not a control.
 */
function ToolbarLabel({ children, style, ...rest }: ToolbarLabelProps) {
  const theme = useTheme()
  const item = useContext(BarItemContext)
  // In a group of clear glass, the clear glass's label
  const material = theme.isAndroid && item?.raised && item.overColor ? undefined : item?.material
  const over = theme.isAndroid && item?.inGroup && material ? androidClearOverOf(theme, item.overColor ?? "") : undefined
  const clearLabel =
    item?.inGroup && material
      ? over
        ? over.label
        : material === "clear-light"
        ? theme.color("--mobile-glass-clear-light-label", "rgba(0, 0, 0, 0.85)")
        : theme.color("--mobile-glass-clear-label", "#f5f5f5")
      : undefined
  const text = (
    <Text
      color={clearLabel}
      weight={theme.isAndroid ? "medium" : "semibold"}
      tabularNums
      numberOfLines={1}
      style={theme.isAndroid ? { fontSize: 14, lineHeight: 20 } : { fontSize: theme.length("--toolbar-status-font-size", 15), lineHeight: theme.length("--toolbar-status-line-height", 20) }}
    >
      {children}
    </Text>
  )
  if (theme.isAndroid || !item || item.inGroup) {
    return (
      <View {...rest} style={[styles.slot, styles.label, item ? { minHeight: item.height, paddingHorizontal: theme.isAndroid ? 8 : 0 } : null, style]}>
        {text}
      </View>
    )
  }
  return (
    <Glass
      {...rest}
      elevation={item.raised ? "raised" : "regular"}
      radius={item.height / 2}
      refract
      style={[
        styles.slot,
        styles.label,
        { height: item.height, minWidth: item.height, paddingHorizontal: theme.length("--toolbar-status-padding", 8) },
        style,
      ]}
    >
      {text}
    </Glass>
  )
}
ToolbarLabel.displayName = "Toolbar.Label"

export type ToolbarTitleProps = {
  /** The title's text. With `image` it may be left out. */
  children?: ReactNode
  subtitle?: ReactNode
  numberOfLines?: number
  /**
   * A picture in the title's place: a logo (an Image, an svg). It stays the bar's header for a screen reader, named by
   * `accessibilityLabel` (or the text in `children`, which is then not drawn).
   */
  image?: ReactNode
  /** The header's name, for an `image` title. */
  accessibilityLabel?: string
  /**
   * A conversation's title: the person's picture beside their name, as a messenger's conversation sets its bar. An
   * Avatar takes the size; any other picture is cut to the circle. See TOOLBAR_CONVERSATION.
   */
  avatar?: ReactNode
  /**
   * Where a conversation's picture stands on iOS: `top`, over the name's capsule, as Messages sets it; `end`, in a
   * glass circle at the bar's end, the name over the `subtitle` (a status: "last seen recently") in a glass capsule in
   * the middle, as a messenger's conversation sets its bar; `start`, after the leading items with the name over the
   * `subtitle` beside it, the bar's title from the start, so the trailing items keep their room (a messenger's bar
   * with a call and More at its end); `capsule`, Android's structure in iOS's glass and type: the picture at the start
   * of one glass capsule with the name over the `subtitle`, the capsule hugging them in the middle of the room between
   * the bar's leading and trailing items, cut short before them (TOOLBAR_CONVERSATION.iosCapsule). Android sets
   * Telegram's chat in a glass bar whatever this says: the picture, the name and the subtitle in one capsule of the bar's
   * glass in the middle of the room between the bar's sides (TOOLBAR_CONVERSATION.androidGlass); an opaque bar keeps
   * Google Messages' picture at the start beside the name. @default "top"
   */
  avatarPlacement?: "top" | "start" | "end" | "capsule"
  /**
   * Someone in the conversation is typing, on iOS with `avatarPlacement="end"`, `"start"` or `"capsule"`: the subtitle's place shows the
   * messenger's three dots before who types, in the accent. `true` writes "typing" (a conversation of two); in a group
   * the name, as the messenger writes it: "Sam", "Sam and Mia", "Sam and 2 others". The status comes back when it is
   * unset; each slides in 4 from above as the other slides 4 down, in 0.2s. Android's Telegram capsule (a glass bar)
   * shows it too, from the start of its line; an opaque bar keeps its subtitle, as Google Messages shows typing in the
   * transcript.
   */
  typing?: ReactNode
  /** A press on a conversation's title: the person's details. On iOS a chevron follows the name (`top`). */
  onPress?: () => void
  /**
   * One control on the title's line, right after it: an IconButton (a filter for the list the title names), in the
   * bar's look as the bar's own items, `--toolbar-title-action-gap` after the words (6 on Android, 10 on iOS), centered
   * on them; with a subtitle after the two lines, centered on the pair. The title is cut short before it. It is a control of its own, read after the header, and it goes with the title: the
   * bar's `titleShown` keeps both unseen and untouched. Not with `avatar`.
   */
  action?: ReactNode
}

/**
 * A conversation's title. iOS 27.2's Messages, measured on the simulator (402pt): the picture 60 in the middle, its
 * top on the bar's row's (the back button's), over a glass capsule 33 tall with the name (17 semibold) 14 in and, for
 * a title that opens the person's details, a chevron in the tertiary gray 6.67 after it; the picture covers the
 * capsule's top 5.33, and the bar's items stand at the top of its row. Google Messages (Android 15): the title from the
 * start, the picture 36 8dp after the back button, the name 12dp after it (18sp regular in an opaque bar).
 */
export const TOOLBAR_CONVERSATION = {
  ios: { avatar: 60, capsule: 33, overlap: 5.33, inset: 14, chevronGap: 6.67, endInset: 11.67, chevron: 12.25 },
  // `avatarPlacement="end"`, a messenger's conversation on iOS, from its code: a glass capsule 44 tall, its text 14 in,
  // at least 150 wide (178 the capsule, less where the bar has no room: its sides keep 16, a circle of 44 and 10 each),
  // the name 17 semibold over a 12pt status (baselines 20.67 and 36 from its top, measured); the picture 38 in a glass
  // circle 44 at the bar's end
  iosEnd: { capsule: 44, inset: 14, minText: 150, sides: 70, avatar: 38, circle: 44 },
  // `avatarPlacement="start"`, a messenger's conversation on iOS 26, measured at 430pt @3x: no glass of its own; the
  // picture 40, 8.67 after Back's circle and centered on its row, the name 8.67 after the picture, 17 semibold, over its
  // status 13 regular in the secondary label, their baselines 14 apart and the pair centered on the picture; alone the
  // name stands in the middle of the row. The name is cut short before the trailing items
  iosStart: { avatar: 40, gap: 8.67, name: 17, nameLine: 20, status: 13, statusLine: 16, baselines: 14 },
  // `avatarPlacement="capsule"`, Telegram's structure in iOS's glass and type: a glass capsule 44 tall (the end
  // capsule's), the picture 36 in its start concentric with its end (4 in), the name 17 semibold 8 after it over a 12
  // status (the end capsule's lines), 14 after the longer line
  iosCapsule: { capsule: 44, avatar: 36, avatarStart: 4, gap: 8, end: 14, name: 17, nameLine: 20, status: 12, statusLine: 16 },
  android: { avatar: 36, start: 8, gap: 12 },
  // Android in a glass bar, as Telegram's chat (ChatAvatarContainer's glass mode in ActionBar's glass): one capsule of
  // the bar's glass 46 tall; the picture 42, 3 from its start and in its middle; the name 17.5 Medium 7.66 after it over
  // its status 13.5, their baselines 19.24 and 37.53 under the capsule's top (the name alone in its middle); 17.33 after
  // the longer line
  androidGlass: { capsule: 46, avatar: 42, avatarStart: 3, gap: 7.66, end: 17.33, name: 17.5, nameLine: 21, nameBaseline: 19.24, status: 13.5, statusLine: 17, statusBaseline: 37.53 },
} as const

/** A capsule's corners at any height (Telegram's title grows with the system's larger text). */
const CAPSULE_RADIUS = 999

/** Where a line of `size` on `lineHeight` puts its baseline under its top, in Roboto (Telegram's face), as React Native centers it */
const robotoBaseline = (lineHeight: number, size: number) => (lineHeight - size * (2400 / 2048)) / 2 + size * (1900 / 2048)

/**
 * The messenger's edge under its conversation's bar, from its code: the canvas at 85% (a wallpaper of one color) from
 * the screen's top to 34 under the bar, solid to 46 over the bar's foot and fading out over the 80 after it, on the
 * curve of its bottom edge (EDGE_IOS in Composer) turned over.
 */
const CONVERSATION_EDGE = { alpha: 0.85, below: 34, tail: 80, stops: [0, 0.072, 0.144, 0.215, 0.287, 0.482, 0.684, 0.838, 0.92, 0.96, 1] }

/** The title of the bar, and an optional subtitle under it. Announced as a header. */
function ToolbarTitle(_: ToolbarTitleProps): ReactElement | null {
  // Drawn by Toolbar, which knows the title style
  return null
}
ToolbarTitle.displayName = "Toolbar.Title"

export type ToolbarRowProps = ViewProps & {
  /**
   * The row scrolls sideways across the screen's width, its first item at the bar's gutter: a row of filter chips, as
   * Maps' under its search, 8 apart.
   */
  scroll?: boolean
}

/** A row under the controls, part of the bar: a segmented control, a search field, filter chips. Its control fills the row. */
function ToolbarRow({ children, style, scroll = false, ...rest }: ToolbarRowProps) {
  // A row holds ordinary controls: the metrics and glass of bar actions belong to the action slots only. A search
  // field learns it stands in a row (on Android it keeps the capsule of the bar's own search)
  const field = useContext(BarFieldContext)
  const edge = useContext(RowEdgeContext)
  const rowContext = useMemo(() => (edge ? { inRow: true, edge } : ROW), [edge])
  const rowField = field ? (ROW_FIELD[`${field.height}${field.raised ? " raised" : ""} ${field.canvas ?? ""}`] ??= { ...field, row: true }) : null
  return (
    <BarItemContext.Provider value={null}>
      <BarFieldContext.Provider value={rowField}>
        <SegmentedControlRowContext.Provider value={rowContext}>
          <View {...rest} style={[styles.row, style]}>
            {scroll ? <RowScroll edge={edge}>{children}</RowScroll> : children}
          </View>
        </SegmentedControlRowContext.Provider>
      </BarFieldContext.Provider>
    </BarItemContext.Provider>
  )
}
const ROW = { inRow: true }
/**
 * A row that scrolls: past the bar's gutters to the screen's edges, its items starting and ending on them. It reaches
 * 4 over and under its items, so their glass rims and shadows are not cut, and keeps a tap while a keyboard is up (a
 * filter chosen under a search field being typed in takes one tap).
 */
function RowScroll({ edge, children }: { edge?: { left: number; right: number }; children: ReactNode }) {
  // React Native swaps a physical left and right in a right-to-left layout; the web keeps them
  const swapped = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  const left = (swapped ? edge?.right : edge?.left) ?? 0
  const right = (swapped ? edge?.left : edge?.right) ?? 0
  // In a browser the row moves as UIScrollView does: a mouse drags it, it glides, its ends stretch
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  useElasticScroll(scroller, { horizontal: true })
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={[styles.rowScroll, { marginLeft: -left, marginRight: -right }]}
      contentContainerStyle={[styles.rowScrollContent, { paddingLeft: left, paddingRight: right }]}
    >
      {children}
    </ScrollView>
  )
}
/** The bar's side padding, handed to its rows: a row's tabs reach past it to the screen's edges. */
const RowEdgeContext = createContext<{ left: number; right: number } | undefined>(undefined)
ToolbarRow.displayName = "Toolbar.Row"

type BarField = { height: number; raised: boolean; row?: boolean; canvas?: string }
const FIELD_OF_HEIGHT: Record<string, BarField> = {}
const ROW_FIELD: Record<string, BarField> = {}

function slotGap(theme: Theme, { placement, plain }: Placement) {
  // Android sets its circles, capsules and search field 6dp apart, and the 48dp targets of an opaque bar side by side
  if (theme.isAndroid) return plain ? 0 : 6
  return placement === "bottom" ? theme.length("--toolbar-bottom-item-gap", 12) : theme.length("--toolbar-top-item-gap", 10)
}

function barItem(theme: Theme, placement: ToolbarPlacement, plain: boolean): BarItemStyle {
  // Android's opaque bar: 24dp glyphs plain in 48dp targets, a label (Save) Medium 15 12 in from the ends of its press
  if (theme.isAndroid && plain) return { height: 48, fontSize: 15, lineHeight: 20, weight: "medium", prominentWeight: "medium", iconSize: 24, gutter: 12, plain: true }
  // Android: 46dp circles with 24dp glyphs; a label (Save) Medium 15 in a capsule 16 in from its ends
  if (theme.isAndroid) return { height: 46, fontSize: 15, lineHeight: 20, weight: "medium", prominentWeight: "medium", iconSize: 24, gutter: 16, bottom: placement === "bottom" }
  const bottom = placement === "bottom"
  const weight = (name: string, fallback: number) => {
    const value = theme.length(name, fallback)
    return value >= 590 ? "semibold" : value >= 500 ? "medium" : "regular"
  }
  return {
    height: theme.length(bottom ? "--toolbar-bottom-item-size" : "--toolbar-top-item-size", bottom ? 48 : 44),
    fontSize: theme.length("--toolbar-label-font-size", 17),
    lineHeight: theme.length("--toolbar-label-line-height", 22),
    weight: weight("--toolbar-label-font-weight", 510),
    prominentWeight: weight("--toolbar-label-prominent-font-weight", 590),
    iconSize: theme.length("--toolbar-icon-size", 26),
    gutter: theme.length(bottom ? "--toolbar-bottom-label-gutter" : "--toolbar-label-gutter", 16),
    // A menu from a bottom bar's button stands as UIKit sets it
    bottom: bottom || undefined,
  }
}

type Parts = {
  leading?: ReactElement
  title?: ReactElement<ToolbarTitleProps>
  content?: ReactElement<ToolbarContentProps>
  trailing?: ReactElement
  rows: ReactElement[]
}

function parts(children: ReactNode): Parts {
  const out: Parts = { rows: [] }
  for (const child of flattenChildren(children)) {
    if (!isValidElement(child)) continue
    if (child.type === ToolbarLeading) out.leading = child
    else if (child.type === ToolbarTitle) out.title = child as ReactElement<ToolbarTitleProps>
    else if (child.type === ToolbarContent) out.content = child as ReactElement<ToolbarContentProps>
    else if (child.type === ToolbarTrailing) out.trailing = child
    else if (child.type === ToolbarRow) out.rows.push(child)
  }
  return out
}

function BarTitle({
  title,
  large,
  start,
  plain = false,
  afterLeading = false,
  room,
}: {
  title: ToolbarTitleProps
  large: boolean
  start: boolean
  /** The width the bar's middle can take, once laid out: its row less its padding and its sides' items. */
  room?: number
  /** In an opaque Android bar. */
  plain?: boolean
  /** Leading items stand before it. */
  afterLeading?: boolean
}) {
  const theme = useTheme()
  const subtitle = title.subtitle != null && title.subtitle !== false
  const android = theme.isAndroid
  if (title.avatar != null && !large) return <ConversationTitle title={title} plain={plain} afterLeading={afterLeading} room={room} />
  // Android's title: Medium 17, centered in the 46dp row of its circles, a subtitle 14 in the gray of secondary text
  // under it (a glass bar). Set from the start, it stands 76dp in after a back button and 24dp with none:
  // 18 past the bar's gutter and the gap after the back button. In an opaque bar Medium 18 over the subtitle in the
  // lighter gray of a row's description, the pair centered in the bar (baselines 25.6 and 43.9 of its 56dp), from 72dp
  // in after a back button and 18 with none
  const font = plain
    ? { fontSize: 18, lineHeight: 22 }
    : android
      ? { fontSize: 17, lineHeight: subtitle ? 20 : 22 }
      : large
        ? { fontSize: theme.length("--toolbar-large-title-font-size", 34), lineHeight: theme.length("--toolbar-large-title-line-height", 41) }
        : subtitle
          ? { fontSize: theme.length("--toolbar-title-compact-font-size", 15), lineHeight: theme.length("--toolbar-title-compact-line-height", 20) }
          : { fontSize: theme.length("--toolbar-title-font-size", 17), lineHeight: theme.length("--toolbar-title-line-height", 22) }
  const sub = android
    ? { fontSize: 14, lineHeight: 18 }
    : large
      ? { fontSize: theme.length("--toolbar-large-subtitle-font-size", 15), lineHeight: theme.length("--toolbar-large-subtitle-line-height", 20) }
      : { fontSize: theme.length("--toolbar-subtitle-font-size", 12), lineHeight: theme.length("--toolbar-subtitle-line-height", 16), marginTop: -2 }
  const minHeight = large ? 0 : plain ? 48 : android ? 46 : theme.length("--toolbar-top-item-size", 44)
  const inset = android && start && !large ? { marginStart: plain ? (afterLeading ? 20 : 14) : 18 } : null
  const head =
      title.image != null ? (
        // A logo is the header: one element named for a screen reader, the picture itself hidden from it
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={title.accessibilityLabel ?? (textOf(title.children) || undefined)}
          style={styles.titleImage}
        >
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
            {title.image}
          </View>
        </View>
      ) : (
      <Text
        accessibilityRole="header"
        accessibilityLabel={title.accessibilityLabel}
        // A large title grows with the text size, as iOS's does; the bar's own title keeps its size
        allowFontScaling={large ? true : undefined}
        numberOfLines={title.numberOfLines ?? 1}
        weight={android ? "medium" : large ? "bold" : "semibold"}
        align={start || large ? "auto" : "center"}
        style={font}
      >
        {title.children}
      </Text>
      )
  const second = subtitle ? (
    <Text
      numberOfLines={1}
      allowFontScaling={large ? true : undefined}
      weight={android || large ? "regular" : "medium"}
      color={android && !plain ? theme.colors.textSecondary : theme.colors.labelSecondary}
      style={sub}
    >
      {title.subtitle}
    </Text>
  ) : null
  const align = { alignItems: start || large ? ("flex-start" as const) : ("center" as const) }
  if (title.action == null)
    return (
      <View style={[styles.heading, align, { minHeight }, inset]}>
        {head}
        {second}
      </View>
    )
  // The title's action after its words, centered on them, the words cut short before it; with a subtitle after the
  // two lines, centered on the pair, so the action (the bar's controls' height) never covers the subtitle and the bar
  // keeps its height. The pair from the start or in the middle as the title alone stands. Only the action takes a
  // touch: a large title's words let a drag through to the content under them
  return (
    <View pointerEvents="box-none" style={[styles.titleLine, { minHeight, justifyContent: start || large ? "flex-start" : "center" }, inset]}>
      <View pointerEvents="none" style={[styles.heading, styles.shrink, align]}>
        {head}
        {second}
      </View>
      <View style={{ marginStart: theme.length("--toolbar-title-action-gap") }}>{title.action}</View>
    </View>
  )
}

/** The picture of a conversation's title at its size: an Avatar takes it, anything else is cut to the circle. */
function avatarAt(avatar: ReactNode, size: number) {
  if (isValidElement(avatar) && avatar.type === Avatar) return cloneElement(avatar as ReactElement<AvatarProps>, { size })
  return <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}>{avatar}</View>
}

/** A conversation's title: the picture over the name's glass capsule on iOS, beside the name on Android. */
function ConversationTitle({ title, plain, afterLeading, room }: { title: ToolbarTitleProps; plain: boolean; afterLeading: boolean; room?: number }) {
  const theme = useTheme()
  const name = textOf(title.children)
  const subtitle = title.subtitle != null && title.subtitle !== false
  const press = title.onPress
  // A title that opens the details is one button named by the name; one that does not is the bar's header
  const role = press ? { accessibilityRole: "button" as const, accessibilityLabel: title.accessibilityLabel ?? (name || undefined) } : { accessible: true, accessibilityRole: "header" as const, accessibilityLabel: title.accessibilityLabel ?? (name || undefined) }
  if (theme.isAndroid && !plain) return <TelegramTitle title={title} role={role} />
  if (theme.isAndroid) {
    const m = TOOLBAR_CONVERSATION.android
    return (
      <Pressable {...role} onPress={press} disabled={!press} style={[styles.conversationRow, { minHeight: plain ? 48 : 46, marginStart: afterLeading ? m.start : 14 }]}>
        {avatarAt(title.avatar, m.avatar)}
        <View style={[styles.conversationName, { marginStart: m.gap }]}>
          <Text numberOfLines={1} weight={plain ? "regular" : "medium"} style={{ fontSize: plain ? 18 : 17, lineHeight: subtitle ? 20 : 22 }}>
            {title.children}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} color={plain ? theme.colors.labelSecondary : theme.colors.textSecondary} style={{ fontSize: 14, lineHeight: 18 }}>
              {title.subtitle}
            </Text>
          ) : null}
        </View>
      </Pressable>
    )
  }
  if (title.avatarPlacement === "end") {
    // The name over its status in a glass capsule; the picture is the bar's last item (EndAvatar)
    return <EndTitle title={title} role={role} room={room} />
  }
  if (title.avatarPlacement === "start") return <StartTitle title={title} role={role} afterLeading={afterLeading} />
  if (title.avatarPlacement === "capsule") return <CapsuleTitle title={title} role={role} />
  const m = TOOLBAR_CONVERSATION.ios
  // The chevron's glyph is 7 of 21 wide and 12.25 tall, 7.875 in from its box's start and 6.125 from its end
  const box = 21
  return (
    <Pressable {...role} onPress={press} disabled={!press} style={styles.conversation}>
      <View style={styles.conversationAvatar}>{avatarAt(title.avatar, m.avatar)}</View>
      <Glass radius={m.capsule / 2} interactive={!!press} refract style={{ height: m.capsule, marginTop: -m.overlap }}>
        <View style={[styles.conversationCapsule, { paddingStart: m.inset, paddingEnd: press ? m.endInset - (box * 7) / 24 : m.inset }]}>
          <Text numberOfLines={1} weight="semibold" style={[styles.conversationName, { fontSize: theme.length("--toolbar-title-font-size", 17), lineHeight: theme.length("--toolbar-title-line-height", 22) }]}>
            {title.children}
          </Text>
          {press ? <ChevronRightMd size={box} color={textColor(theme, "tertiary")} style={{ marginStart: m.chevronGap - (box * 9) / 24 }} /> : null}
        </View>
      </Glass>
    </Pressable>
  )
}

/**
 * Android's conversation title in a glass bar, as Telegram's chat: the picture, the name and its status (or who is
 * typing, in the accent after the messenger's three dots) in one capsule of the bar's glass, which hugs them and stands
 * in the middle of the room between the bar's leading and trailing items, no wider, the name cut short in it.
 */
function TelegramTitle({ title, role }: { title: ToolbarTitleProps; role: object }) {
  const theme = useTheme()
  const t = TOOLBAR_CONVERSATION.androidGlass
  const item = useContext(BarItemContext)
  const glass = useAndroidGlass("bar", item?.canvas)
  const press = title.onPress
  const typing = title.typing != null && title.typing !== false
  const subtitle = typing || (title.subtitle != null && title.subtitle !== false)
  const nameLine = { fontSize: t.name, lineHeight: t.nameLine }
  const statusLine = { fontSize: t.status, lineHeight: t.statusLine }
  // The lines' boxes round Telegram's baselines
  const nameTop = t.nameBaseline - robotoBaseline(t.nameLine, t.name)
  const statusTop = t.statusBaseline - robotoBaseline(t.statusLine, t.status) - nameTop - t.nameLine
  // What is left under the status, so a capsule of the system's larger text grows round its lines (Codex on 0.178.0)
  const statusFoot = t.capsule - (nameTop + t.nameLine + statusTop + t.statusLine)
  const dotsIn = TYPING_DOTS.centers[0] - TYPING_DOTS.max / 2
  const status = typing ? (
    <View style={styles.startTyping}>
      <View style={{ width: TYPING_DOTS.width, height: t.statusLine, marginStart: -dotsIn }}>
        <View style={{ position: "absolute", top: (t.statusLine - TYPING_DOTS.height) / 2 }}>
          <TypingDots color={textColor(theme, "accent")} still={theme.reducedMotion} />
        </View>
      </View>
      <Text numberOfLines={1} color="accent" style={[statusLine, styles.conversationName]}>
        {title.typing === true ? "typing" : title.typing}
      </Text>
    </View>
  ) : (
    <Text numberOfLines={1} color={theme.colors.labelSecondary} style={statusLine}>
      {title.subtitle}
    </Text>
  )
  return (
    <Pressable {...role} onPress={press} disabled={!press} style={[styles.telegramTitle, glass, { minHeight: t.capsule, borderRadius: CAPSULE_RADIUS, paddingStart: t.avatarStart, paddingEnd: t.end }]}>
      {({ pressed }: { pressed: boolean }) => (
        <>
          {pressed && press ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: CAPSULE_RADIUS, backgroundColor: withAlpha(theme.material.onSurface, 0.1) }]} /> : null}
          {avatarAt(title.avatar, t.avatar)}
          <View style={[styles.conversationName, styles.startLines, { marginStart: t.gap }, subtitle ? { alignSelf: "flex-start", paddingTop: nameTop, paddingBottom: statusFoot } : null]}>
            <Text numberOfLines={1} weight="medium" style={nameLine}>
              {title.children}
            </Text>
            {subtitle ? (
              <View style={{ marginTop: statusTop }}>
                <SwapLine id={typing ? "typing" : "status"} still={theme.reducedMotion} start>
                  {status}
                </SwapLine>
              </View>
            ) : null}
          </View>
        </>
      )}
    </Pressable>
  )
}

/**
 * iOS's conversation title as Android's (`avatarPlacement="capsule"`): the picture at the start of one glass capsule,
 * the name over its status (or who is typing, in the accent after the messenger's three dots), the capsule hugging them
 * in the middle of the room between the bar's leading and trailing items, no wider, the name cut short in it.
 */
function CapsuleTitle({ title, role }: { title: ToolbarTitleProps; role: object }) {
  const theme = useTheme()
  const c = TOOLBAR_CONVERSATION.iosCapsule
  const press = title.onPress
  const typing = title.typing != null && title.typing !== false
  const subtitle = typing || (title.subtitle != null && title.subtitle !== false)
  const statusLine = { fontSize: c.status, lineHeight: c.statusLine }
  const dotsIn = TYPING_DOTS.centers[0] - TYPING_DOTS.max / 2
  const status = typing ? (
    <View style={styles.startTyping}>
      <View style={{ width: TYPING_DOTS.width, height: c.statusLine, marginStart: -dotsIn }}>
        <View style={{ position: "absolute", top: (c.statusLine - TYPING_DOTS.height) / 2 }}>
          <TypingDots color={textColor(theme, "accent")} still={theme.reducedMotion} />
        </View>
      </View>
      <Text numberOfLines={1} color="accent" style={[statusLine, styles.conversationName]}>
        {title.typing === true ? "typing" : title.typing}
      </Text>
    </View>
  ) : (
    <Text numberOfLines={1} color={theme.colors.labelSecondary} style={statusLine}>
      {title.subtitle}
    </Text>
  )
  return (
    <Pressable {...role} onPress={press} disabled={!press} style={styles.capsuleTitle}>
      <Glass radius={c.capsule / 2} interactive={!!press} refract style={{ minHeight: c.capsule, maxWidth: "100%", alignSelf: "center" }}>
        <View style={[styles.telegramTitle, { minHeight: c.capsule, paddingStart: c.avatarStart, paddingEnd: c.end }]}>
          {avatarAt(title.avatar, c.avatar)}
          <View style={[styles.conversationName, styles.startLines, { marginStart: c.gap }]}>
            <Text numberOfLines={1} weight="semibold" style={{ fontSize: c.name, lineHeight: subtitle ? c.nameLine : 22 }}>
              {title.children}
            </Text>
            {subtitle ? (
              <SwapLine id={typing ? "typing" : "status"} still={theme.reducedMotion} start>
                {status}
              </SwapLine>
            ) : null}
          </View>
        </View>
      </Glass>
    </Pressable>
  )
}

/** A conversation's name over its status, or who is typing, in a glass capsule (`avatarPlacement="end"`, iOS). */
function EndTitle({ title, role, room }: { title: ToolbarTitleProps; role: object; room?: number }) {
  const theme = useTheme()
  const e = TOOLBAR_CONVERSATION.iosEnd
  const press = title.onPress
  const typing = title.typing != null && title.typing !== false
  const subtitle = typing || (title.subtitle != null && title.subtitle !== false)
  const { width } = useWindowDimensions()
  const line = { fontSize: 12, lineHeight: 16 }
  const status = typing ? (
    <View style={styles.typing}>
      <View style={[styles.typingDots, { top: (line.lineHeight - TYPING_DOTS.height) / 2 }]}>
        <TypingDots color={textColor(theme, "accent")} still={theme.reducedMotion} />
      </View>
      <Text numberOfLines={1} align="center" color="accent" style={line}>
        {title.typing === true ? "typing" : title.typing}
      </Text>
    </View>
  ) : subtitle ? (
    <Text numberOfLines={1} align="center" color={theme.colors.labelSecondary} style={line}>
      {title.subtitle}
    </Text>
  ) : null
  return (
    <Pressable {...role} onPress={press} disabled={!press} style={styles.conversation}>
      <Glass radius={e.capsule / 2} interactive={!!press} refract style={{ height: e.capsule, minWidth: Math.max(0, Math.min(e.minText + e.inset * 2, room ?? width - e.sides * 2)) }}>
        <View style={[styles.conversationLines, { paddingHorizontal: e.inset }]}>
          <Text numberOfLines={1} weight="semibold" align="center" style={{ fontSize: 17, lineHeight: subtitle ? 20 : 22 }}>
            {title.children}
          </Text>
          {subtitle ? <SwapLine id={typing ? "typing" : "status"} still={theme.reducedMotion}>{status}</SwapLine> : null}
        </View>
      </Glass>
    </Pressable>
  )
}

/** Where a line of `size` on `lineHeight` puts its baseline under the line's top (the kit's Inter metrics). */
const baselineIn = (lineHeight: number, size: number) => (lineHeight - size * 1.21) / 2 + size * 0.968

/**
 * A conversation's picture and name from the bar's start (`avatarPlacement="start"`, iOS): the picture beside the name
 * over its status or who is typing, one press for the details, the name cut short where the bar's end items begin.
 */
function StartTitle({ title, role, afterLeading }: { title: ToolbarTitleProps; role: object; afterLeading: boolean }) {
  const theme = useTheme()
  const s = TOOLBAR_CONVERSATION.iosStart
  const press = title.onPress
  const typing = title.typing != null && title.typing !== false
  const subtitle = typing || (title.subtitle != null && title.subtitle !== false)
  const nameLine = { fontSize: s.name, lineHeight: s.nameLine }
  const statusLine = { fontSize: s.status, lineHeight: s.statusLine }
  // The status's line under the name's, so their baselines stand 14 apart
  const statusTop = s.baselines - (s.nameLine - baselineIn(s.nameLine, s.name)) - baselineIn(s.statusLine, s.status)
  // The first dot's left edge on the name's start
  const dotsIn = TYPING_DOTS.centers[0] - TYPING_DOTS.max / 2
  const status = typing ? (
    <View style={styles.startTyping}>
      <View style={{ width: TYPING_DOTS.width, height: s.statusLine, marginStart: -dotsIn }}>
        <View style={{ position: "absolute", top: (s.statusLine - TYPING_DOTS.height) / 2 }}>
          <TypingDots color={textColor(theme, "accent")} still={theme.reducedMotion} />
        </View>
      </View>
      <Text numberOfLines={1} color="accent" style={[statusLine, styles.conversationName]}>
        {title.typing === true ? "typing" : title.typing}
      </Text>
    </View>
  ) : (
    <Text numberOfLines={1} color={theme.colors.labelSecondary} style={statusLine}>
      {title.subtitle}
    </Text>
  )
  return (
    <Pressable
      {...role}
      onPress={press}
      disabled={!press}
      // Beside Back the bar's gap of 10 becomes the picture's 8.67; a press dims the pair, as a plain item's
      style={({ pressed }) => [
        styles.conversationRow,
        styles.startTitle,
        { minHeight: theme.length("--toolbar-top-item-size", 44), marginStart: afterLeading ? s.gap - theme.length("--toolbar-top-item-gap", 10) : 0, opacity: pressed && press ? 0.6 : 1 },
      ]}
    >
      {avatarAt(title.avatar, s.avatar)}
      <View style={[styles.conversationName, styles.startLines, { marginStart: s.gap }]}>
        <Text numberOfLines={1} weight="semibold" style={nameLine}>
          {title.children}
        </Text>
        {subtitle ? (
          <View style={{ marginTop: statusTop }}>
            <SwapLine id={typing ? "typing" : "status"} still={theme.reducedMotion} start>
              {status}
            </SwapLine>
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

/**
 * A status line that changes as the messenger's does: the one going slides 4 down as it fades, the one coming 4 from
 * above as it shows, in 0.2s. `start` keeps both lines at the start (a title set from the start) rather than centered.
 */
function SwapLine({ id, still, start = false, children }: { id: string; still: boolean; start?: boolean; children: ReactNode }) {
  // The line shown (its id and its last content, which goes as the next comes) and each change's run of the swap
  const [shown, setShown] = useState({ id, children })
  const [leaving, setLeaving] = useState<ReactNode>(null)
  const [swaps, setSwaps] = useState(0)
  const [progress] = useState(() => new Animated.Value(1))
  if (id !== shown.id) {
    setLeaving(still ? null : shown.children)
    setShown({ id, children })
    if (!still) setSwaps((count) => count + 1)
  } else if (children !== shown.children) setShown({ id, children })
  // Before the frame is drawn, so the coming line never shows at once
  useLayoutEffect(() => {
    if (swaps === 0) return
    progress.setValue(0)
    const swap = Animated.timing(progress, { toValue: 1, duration: 200, easing: curves.easeInOut, useNativeDriver: Platform.OS !== "web" })
    swap.start(({ finished }) => {
      if (finished) setLeaving(null)
    })
    return () => swap.stop()
  }, [swaps, progress])
  return (
    <View style={[styles.swap, start ? styles.swapStart : null]}>
      <Animated.View style={{ maxWidth: "100%", opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-4, 0] }) }] }}>
        {children}
      </Animated.View>
      {leaving != null ? (
        <Animated.View
          pointerEvents="none"
          {...UNSEEN_COPY}
          style={[styles.swapLeaving, start ? styles.swapStart : null, { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }] }]}
        >
          {leaving}
        </Animated.View>
      ) : null}
    </View>
  )
}

/** A copy on its way out, which a screen reader does not read again. */
const UNSEEN_COPY = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
  ...(Platform.OS === "web" ? { "aria-hidden": true } : null),
} as object

/**
 * A conversation's picture at the bar's end (`avatarPlacement="end"`, iOS): 38 in a glass circle 44, a press the same
 * as the title's. The title is the one button a screen reader and the Tab key reach; the picture repeats it for touch.
 */
/**
 * A bar's trailing items as it draws them: iOS sets a conversation's picture with `avatarPlacement="end"` as the bar's
 * last item, after the app's own.
 */
function withEndAvatar(trailing: ReactElement | undefined, title: ReactElement<ToolbarTitleProps> | undefined, android: boolean) {
  if (android || title?.props.avatar == null || title.props.avatarPlacement !== "end") return trailing
  return (
    <ToolbarTrailing {...(trailing?.props as ViewProps | undefined)}>
      {(trailing?.props as ViewProps | undefined)?.children}
      <EndAvatar title={title.props} />
    </ToolbarTrailing>
  )
}

function EndAvatar({ title }: { title: ToolbarTitleProps }) {
  const e = TOOLBAR_CONVERSATION.iosEnd
  return (
    <Pressable
      onPress={title.onPress}
      disabled={!title.onPress}
      focusable={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width: e.circle, height: e.circle }}
    >
      <Glass radius={e.circle / 2} interactive={!!title.onPress} refract style={[styles.endAvatar, { width: e.circle, height: e.circle }]}>
        {avatarAt(title.avatar, e.avatar)}
      </Glass>
    </Pressable>
  )
}

/**
 * A bar of controls at the top or the bottom of a screen. On iOS 26 its items stand in glass on the content (44pt at
 * the top, 48 at the bottom), with an inline or a large title, after the Plex UI phone layer; on Android its items
 * are 46dp circles and capsules of see-through glass over the content, with the title centered between
 * them and a soft edge under them. Parts: `Toolbar.Leading`, `Toolbar.Title`, `Toolbar.Content`, `Toolbar.Group`, `Toolbar.Trailing`,
 * `Toolbar.Row`, as in @plexui/ui.
 */
/**
 * A bar keeps its words' size at any text size, as iOS's bars keep their titles and items (a long press shows them
 * larger) and Telegram's keep theirs; a large title grows, as iOS's does.
 */
function ToolbarRoot(props: ToolbarProps) {
  return (
    <FixedTextSize>
      <ToolbarFrame {...props} />
    </FixedTextSize>
  )
}

function ToolbarFrame({
  placement = "top",
  titleStyle = "inline",
  titleAlign: titleAlignProp,
  background,
  scrolled: scrolledProp = false,
  scrollY,
  titleShown,
  liftOnScroll = false,
  canvasColor,
  overColor,
  safeArea = true,
  gutter: gutterProp,
  floating = false,
  transition,
  style,
  children,
  ...rest
}: ToolbarProps) {
  const theme = useTheme()
  // The bar's place among its siblings, kept in step, for the layers of a move to lie over it from its first frame
  const [frame, setFrame] = useState<LayoutRectangle | null>(null)
  const outerLayer = useContext(BarLayerContext)
  const insetStore = useContext(InsetContext)
  const setInset = insetStore?.set
  // The bar's height as last laid out: a bar turned floating (or moved) without a new size tells no new layout
  const measuredHeight = useRef(0)
  // A floating bar gone (or no longer floating) gives its room back
  useEffect(() => {
    if (!floating || !setInset) return
    const edge = placement === "top" ? "top" : "bottom"
    if (measuredHeight.current) setInset(edge, measuredHeight.current)
    return () => setInset(edge, 0)
  }, [floating, placement, setInset])
  const insets = useSafeAreaInsets()
  // In a floating sheet, which stands over the screen's bottom: the safe area under the sheet is that much less
  const sheetLift = useContext(SheetFloatInsetContext)
  const { leading, title, content, trailing: trailingPart, rows } = parts(children)
  const trailing = withEndAvatar(trailingPart, title, theme.isAndroid)
  const top = placement === "top"
  const mode = background ?? (top && !theme.isAndroid ? "glass" : "soft")
  // An opaque top bar on Android is its classic bar: plain icons, the title from the start, drawn at all times
  const plain = theme.isAndroid && top && mode === "hard"
  // A conversation's title stands from the start on Android, as Google Messages sets it
  const conversation = title?.props.avatar != null
  // Messages' picture over the name: the bar's items stand at the top of the taller title
  const avatarPlacement = title?.props.avatarPlacement ?? "top"
  const avatarOnTop = conversation && avatarPlacement === "top"
  // A picture from the start sets the title from the start on iOS too
  const titleAlign = titleAlignProp ?? (plain || (conversation && (theme.isAndroid || avatarPlacement === "start" || avatarPlacement === "capsule")) ? "start" : "center")
  const bar = { placement, plain }
  // Android's bars keep their title in the row: no large title
  const large = top && titleStyle === "large" && !theme.isAndroid
  // A large title that goes with the content's scroll. The heights of the controls' row and of the title, measured on
  // every iOS top bar from its first frame (a browser tells a size, not a place, and only of a box it watched from
  // the start), for where the title goes under the bar and where the rows stop
  const collapsing = large && !!title && scrollY != null
  const [spots, setSpots] = useState({ row: 0, title: 0 })
  const spot = (key: keyof typeof spots) => (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height
    setSpots((old) => (old[key] === height ? old : { ...old, [key]: height }))
  }
  // The inline title the large one turns into stands centered, as iOS sets it
  const start = (titleAlign === "start" && !collapsing) || !!content?.props.fill
  // With content under the bar its glass casts the raised shadow, as a scrolled top bar's and a bottom bar's with
  // more below (Toolbar.module.css data-scrolled, data-content-below)
  const canvas = canvasColor ?? theme.colors.background
  // A landscape phone's cutout and rounded corners: the bar's fill reaches the edges, its items stay clear of them
  const sides = (gutter: number) => physicalPadding(gutter + (safeArea ? insets.left : 0), gutter + (safeArea ? insets.right : 0))
  const android = theme.isAndroid
  const { paddingTop, paddingBottom } = barBlock(theme, { top, plain, safeArea }, insets, sheetLift)
  const gutter = barGutter(theme, { placement, background, gutter: gutterProp })
  // The bar without its title: the controls and the padding under them. The title stands its gap under the controls,
  // the first row as far under the title as in the bar
  // The padding the bar stands with: its own, or what its style sets in its place
  const padTop = paddingOf(style, "top", paddingTop)
  const padBottom = paddingOf(style, "bottom", paddingBottom)
  const barEnd = padTop + spots.row + padBottom
  const titleGap = theme.length("--toolbar-large-title-gap", 13.3)
  const laidOut = collapsing && spots.row > 0 && spots.title > 0
  // The title has gone under the bar once its bottom is at the bar's (the web's followLargeTitle); the rows stop 10
  // under the controls, as in a bar with an inline title
  const collapseAt = laidOut ? titleGap + spots.title - padBottom : null
  const pinAt =
    laidOut && rows.length && title
      ? Math.max(0, titleGap + spots.title + rowUnderTitle(theme, title.props.subtitle != null) - theme.length("--toolbar-row-gap", 10))
      : null
  // A large title riding the scroll reads its phases from it, and Android's opaque bar lifting on scroll whether
  // content is under it
  const lifting = plain && liftOnScroll
  const phase = useScrollPhase(collapsing || lifting ? scrollY : undefined, collapseAt, pinAt)
  const scrolled = scrolledProp || phase.scrolled
  // The inline title (and a glass bar's background, a hard one's line) comes as the large one goes under the bar, over
  // 300ms, and goes as it comes back; the bar's first state is drawn as it is
  const titleSwap = useRef(new Animated.Value(0)).current
  const swapSeen = useRef(false)
  const swapDuration = theme.duration("--toolbar-large-title-swap-duration", 300)
  // Drawn as it stands once both where the title goes under and where the scroll is are known
  const swapReady = collapseAt != null && phase.known
  useEffect(() => {
    if (!collapsing || !swapReady) {
      swapSeen.current = false
      return
    }
    const to = phase.collapsed ? 1 : 0
    if (!swapSeen.current) {
      swapSeen.current = true
      titleSwap.setValue(to)
      return
    }
    const animation = Animated.timing(titleSwap, { toValue: to, duration: swapDuration, easing: curves.ease, useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [collapsing, swapReady, phase.collapsed, titleSwap, swapDuration])
  const titleLeave = useMemo(() => titleSwap.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), [titleSwap])
  // An inline title shown and hidden by `titleShown`: the large title's turn, its first state drawn as it is
  const titleShow = useRef(new Animated.Value(titleShown === false ? 0 : 1)).current
  const showSeen = useRef(false)
  useEffect(() => {
    if (titleShown == null) return
    const to = titleShown ? 1 : 0
    if (!showSeen.current || theme.reducedMotion) {
      showSeen.current = true
      titleShow.stopAnimation()
      titleShow.setValue(to)
      return
    }
    const animation = Animated.timing(titleShow, { toValue: to, duration: swapDuration, easing: curves.ease, useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [titleShown, titleShow, swapDuration, theme.reducedMotion])
  // The large title rides the content; the rows ride it as far as where they stop
  const titleRide = useMemo(() => (collapsing && scrollY != null ? rideScroll(scrollY) : undefined), [collapsing, scrollY])
  const rowsRide = useMemo(() => (collapsing && scrollY != null ? rideScroll(scrollY, pinAt ?? 0) : undefined), [collapsing, scrollY, pinAt])
  const item = { ...barItem(theme, placement, plain), raised: scrolled, canvas, overColor }
  // What a row's tabs reach past to stand edge to edge
  const rowEdge = useMemo(() => ({ left: gutter + (safeArea ? insets.left : 0), right: gutter + (safeArea ? insets.right : 0) }), [gutter, safeArea, insets.left, insets.right])
  const veil = withAlpha(canvas, parseFloat(String(theme.token("--page-bar-veil-opacity") ?? "55")) / 100)
  const edge = top ? "bottom" : "top"
  // A bottom bar's soft edge stays drawn (iOS 27.2's, over the lowest 118pt of the screen); the other
  // backgrounds show once content is under the bar. Android's soft edges: under the top bar the screen's color over
  // the blurred content, eased out toward the bar's bottom (SoftTopEdge); under the bottom bar its fade of the tabs,
  // from 8 above the tab bar's line: the screen's color fading in over 60dp in
  // four even steps (0, 0x60, 0xB0, 0xE8 of 285) and staying at 0xE8/285 (81%) down to the edge
  // A conversation's bar on iOS (its picture at the end or the start), floating, draws the messenger's edge over the transcript
  // unless a background is set
  const conversationEdge = background == null && top && !android && floating && conversation && avatarPlacement !== "top"
  const backdrop = conversationEdge ? (
    <SoftTopFade fill={withAlpha(canvas, CONVERSATION_EDGE.alpha)} below={CONVERSATION_EDGE.below} tail={CONVERSATION_EDGE.tail} stops={CONVERSATION_EDGE.stops} />
  ) : plain && liftOnScroll && !scrolled ? (
    // Lifting on scroll, at rest: the screen's color, no shadow
    <BarBackdrop fill={canvas} edge={edge} />
  ) : plain ? (
    // The classic bar stands in the cards' color whether or not content is under it, its shadow over the content
    <>
      <BarBackdrop fill={theme.colors.groupedSurface} edge={edge} />
      <BarShadow />
    </>
  ) : mode === "media" ? (
    // Over a photo or a video: Android protects the status bar and the bar's row at all times, from the screen's edge
    // past the bar; iOS's clear glass adapts to what is under it, so the bar draws nothing there
    android ? <MediaProtection length={frame?.height ?? padTop + item.height + padBottom} edge={top ? "top" : "bottom"} /> : null
  ) : !top && mode === "soft" ? (
    android ? (
      <SoftBottomEdge fill={withAlpha(canvas, ANDROID_FADE_ALPHA)} top={paddingTop - 13 + 60} tail={60} blur={0} stops={ANDROID_FADE_STOPS} />
    ) : (
      // iOS 27.2's soft edge under a bottom bar: the lowest 118pt of the screen veiled and blurred, whatever the bar's height
      <SoftBarBottomEdge fill={canvas} />
    )
  ) : !scrolled || mode === "none" ? null : mode === "hard" && !top && !android ? (
    // iOS 27.2's hard edge under a bottom bar: the content blurred under the screen's color at 53% (60% in dark), a hairline on top
    <HardBottomEdge fill={canvas} line={theme.color("--page-bar-hard-line")} />
  ) : mode === "hard" ? (
    collapsing ? (
      // Under a large title still in sight its line waits for the inline title
      <>
        <BarBackdrop fill={canvas} edge={edge} />
        <Animated.View pointerEvents="none" style={[styles.hardLine, { backgroundColor: theme.color("--page-bar-hard-line"), opacity: titleSwap }]} />
      </>
    ) : (
      // Android's bars draw no line of their own; an opaque bottom bar keeps the light divider of a card's rows, so
      // the content still parts from it
      <BarBackdrop fill={canvas} line={android ? divider(theme) : theme.color("--page-bar-hard-line")} edge={edge} />
    )
  ) : mode === "glass" ? (
    collapsing ? (
      // A large title still in sight is the content under the controls: the glass comes with the inline title
      <BarBackdrop fill={veil} blur={glassBarBlur(theme)} line={theme.color("--page-bar-line")} edge={edge} opacity={titleSwap} />
    ) : (
      // On Android the blur alone parts the bar from what scrolls under it, as its bars do
      <BarBackdrop fill={veil} blur={glassBarBlur(theme)} line={android ? undefined : theme.color("--page-bar-line")} edge={edge} />
    )
  ) : android ? (
    <SoftTopEdge fill={canvas} blur={6} />
  ) : (
    <BarBackdrop fill={veil} blur={theme.length("--page-bar-soft-blur", 10)} edge={edge} />
  )
  const sideStyle = start ? null : styles.side
  // The sides share the row evenly, so the middle stands centered; each keeps at least the width of its items and the
  // bar's gap, so a wider side pushes the middle toward the narrower one (and makes it shrink) rather than spill over
  // it or touch it, as iOS does. A side with nothing beside it (no middle, the other side empty) keeps no gap: a bar
  // of one side's items is as wide as they are, so a tip set at the bar points at their middle
  const [sideWidths, setSideWidths] = useState({ leading: 0, trailing: 0 })
  // The room the middle can take: the bar's row less its padding and its sides' items with their gaps (a side's
  // least width), the most a conversation's capsule may ask for its least width
  // Android's centered title keeps 12 from a side's items, Telegram's 64 of side room beside a back (6 + 46 + 12); its
  // items and a search field 6
  const middleGap = android && top && !plain && !content && title != null && (!large || collapsing) ? 12 : slotGap(theme, bar)
  const titleRoom =
    frame && sideStyle
      ? Math.max(
          0,
          frame.width -
            gutter * 2 -
            (safeArea ? insets.left + insets.right : 0) -
            (sideWidths.leading ? sideWidths.leading + middleGap : 0) -
            (sideWidths.trailing ? sideWidths.trailing + middleGap : 0),
        )
      : undefined
  const sideMin = (width: number, other: number) =>
    sideStyle ? { minWidth: width ? width + (middleKey !== "none" || other > 0 ? middleGap : 0) : 0 } : null
  const measured = (key: keyof typeof sideWidths, element?: ReactElement) =>
    element && sideStyle
      ? cloneElement(element as ReactElement<ViewProps>, {
          onLayout: (event: LayoutChangeEvent) => {
            ;(element as ReactElement<ViewProps>).props.onLayout?.(event)
            const width = event.nativeEvent.layout.width
            setSideWidths((prev) => (prev[key] === width ? prev : { ...prev, [key]: width }))
          },
        })
      : element
  // A search field in the bar or in a row of it: the bar's item height and the look of its buttons (one value to a
  // height, so the context does not change on each render)
  const field = (FIELD_OF_HEIGHT[`${item.height}${scrolled ? " raised" : ""} ${canvas}`] ??= { height: item.height, raised: scrolled, canvas })
  // Android swaps its bar and the search in it over 150ms: the field fades in as the title and the actions fade out
  // where they stood, the title shrinking to 0.95, and the menu (the field and the actions) moves 5dp toward the end;
  // closing runs it back. The parts are keyed, so a part that leaves keeps its state while it fades
  const searching = android && !!content?.props.fill
  const middleKey = content ? (content.props.fill ? "search" : "content") : title && (!large || collapsing) ? "title" : "none"
  const hasLeading = !!(leading || sideStyle)
  const hasTrailing = !!(trailing || sideStyle)
  // Over a move between screens the move fades the parts: the search swaps at once, keeping no old part to fade
  const swap = useSearchSwap({ searching, middle: middleKey, trailing: hasTrailing, start }, android, theme.reducedMotion || transition != null)
  // A move between screens: the bar draws its own parts coming in (keeping their state), the other bar's are drawn
  // over and under it; a copy of the layers of a move draws only what its BarLayer asks
  const plan = transition ? planMove(transition, { placement, titleStyle, background, scrolled, scrollY, liftOnScroll, canvasColor, safeArea, gutter: gutterProp, style, leading, trailing, rows, title, content }, theme) : null
  const progress = transition?.progress as Animated.Value | undefined
  // The bar's own parts follow a copy of the move's progress: a move driven natively would otherwise take the bar's own
  // animated values (Android's search swap on the same views) into the native graph for good
  const mirrored = useMirror(progress)
  const motion = plan && mirrored ? liveMotion(plan, mirrored, frame?.width ?? 0, swap.rtl) : null
  const layer = motion ? motion.layer : outerLayer
  const { open, leaving } = swap
  const shut = open.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  const toEnd = swap.rtl ? -MENU_SHIFT : MENU_SHIFT
  const shift = (from: number, to: number) => [{ translateX: open.interpolate({ inputRange: [0, 1], outputRange: [from * toEnd, to * toEnd] }) }]
  // A part of the search's look or of the bar's own; on iOS nothing moves
  const look = (search: boolean, menu: boolean) =>
    android ? { opacity: search ? open : shut, transform: menu ? shift(search ? -1 : 0, search ? 0 : 1) : [] } : null
  const track = (key: string) => (android ? swap.measure(key) : undefined)
  const titleBox = (alignStart: boolean, hold: boolean) => {
    const drawn = <Held hold={hold}>{title && !hold ? <BarTitle title={title.props} large={false} start={start} plain={plain} afterLeading={!!leading} room={titleRoom} /> : null}</Held>
    // The large title's inline turn, unread until it shows
    if (collapsing) {
      return (
        <Animated.View
          {...unread(!phase.collapsed)}
          pointerEvents={phase.collapsed ? "auto" : "none"}
          ref={inertIf(!phase.collapsed)}
          style={[styles.swapTitle, { opacity: titleSwap }]}
        >
          {drawn}
        </Animated.View>
      )
    }
    // Android scales the title about its own middle, so it hugs its text
    const placed = android ? (
      // Telegram's chat capsule stands in the middle of the room between the bar's sides
      <Animated.View style={[{ alignSelf: alignStart && !(conversation && !plain) ? "flex-start" : "center", maxWidth: "100%" }, { transform: [{ scale: open.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }]}>
        {drawn}
      </Animated.View>
    ) : (
      drawn
    )
    if (titleShown == null) return placed
    // Shown by `titleShown`: in its place all along and, while it is hidden, unread, untouched and out of the keyboard's
    // way; one wrapper whether the title is held or not, so a title a search's turn holds keeps its words
    return (
      <Animated.View {...unread(!titleShown)} pointerEvents={titleShown ? "auto" : "none"} ref={inertIf(!titleShown)} style={[styles.swapTitle, { opacity: titleShow }]}>
        {placed}
      </Animated.View>
    )
  }
  const middle =
    middleKey === "none" ? (
      <View key="none" style={styles.grow} />
    ) : (
      <Animated.View
        key={middleKey}
        onLayout={track(middleKey)}
        {...unseen(layer.screen)}
        ref={inertIf(!layer.screen)}
        style={[(middleKey === "title" ? start : middleKey === "search") ? styles.grow : styles.middle, look(middleKey === "search", middleKey === "search"), motion?.screen, unseenStyle(layer.screen)]}
      >
        {middleKey === "title" ? titleBox(start, false) : <Held hold={false}>{content}</Held>}
      </Animated.View>
    )
  const leavingMiddle = leaving?.middle ? (
    <Animated.View
      key={leaving.middle.key}
      {...LEFT_BEHIND}
      style={[away(leaving.middle.place), styles.awayMiddle, look(leaving.middle.key === "search", leaving.middle.key === "search"), motion?.screen, unseenStyle(layer.screen)]}
    >
      {leaving.middle.key === "title" ? titleBox(leaving.middle.start, true) : <Held hold>{null}</Held>}
    </Animated.View>
  ) : null
  const trailingSide = hasTrailing ? (
    <Animated.View
      key="trailing"
      onLayout={track("trailing")}
      {...unseen(layer.trailing)}
      ref={inertIf(!layer.trailing)}
      style={[sideStyle, styles.sideEnd, sideMin(sideWidths.trailing, sideWidths.leading), look(searching, true), motion?.trailing, unseenStyle(layer.trailing)]}
    >
      <Held hold={false}>{measured("trailing", trailing)}</Held>
    </Animated.View>
  ) : leaving?.trailing ? (
    <Animated.View key="trailing" {...LEFT_BEHIND} style={[away(leaving.trailing), styles.sideEnd, styles.awayTrailing, look(!searching, true), motion?.trailing, unseenStyle(layer.trailing)]}>
      <Held hold>{null}</Held>
    </Animated.View>
  ) : null
  // The bar's own props, for the layers of a move to draw its screen under a leaving card
  const own = { placement, titleStyle, titleAlign: titleAlignProp, background, scrolled: scrolledProp, scrollY, titleShown, liftOnScroll, canvasColor, safeArea, gutter: gutterProp, style, children }
  const layers = (which: "under" | "over") =>
    plan && progress ? <TransitionLayers which={which} plan={plan} to={own} progress={progress} frame={frame} rtl={swap.rtl} floating={floating} testID={rest.testID} /> : null
  // With the title riding the scroll the background ends under the controls, under the rows once they stop there
  const backdropBox: StyleProp<ViewStyle> = collapsing
    ? [styles.backdropBox, laidOut && frame ? { height: phase.pinned && pinAt != null ? frame.height - pinAt : barEnd } : { bottom: 0 }]
    : null
  // One shape with a move or without, so the bar keeps its state (and its told room) as one starts and ends
  return (
    <>
    {layers("under")}
    <ToolbarContext.Provider value={bar}>
      <BarItemContext.Provider value={item}>
        <BarFieldContext.Provider value={field}>
          <View
            accessibilityRole="toolbar"
            {...rest}
            // A large title riding the scroll leaves its room to the content under it: touches there reach the content
            pointerEvents={rest.pointerEvents ?? (collapsing ? "box-none" : undefined)}
            onLayout={(event) => {
              rest.onLayout?.(event)
              const laid = event.nativeEvent.layout
              setFrame((old) => (old && old.x === laid.x && old.y === laid.y && old.width === laid.width && old.height === laid.height ? old : laid))
              measuredHeight.current = event.nativeEvent.layout.height
              if (floating) setInset?.(top ? "top" : "bottom", event.nativeEvent.layout.height)
            }}
            style={[{ paddingTop, paddingBottom }, sides(gutter), floating ? (top ? styles.floatTop : styles.floatBottom) : null, style]}
          >
            {!layer.backdrop ? null : motion?.backdrop ? (
              // The edge moves with its screen: the backdrop over the bar's box, as it lies in the bar
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, motion.backdrop, backdropBox ? styles.overTitle : null]}>
                {backdropBox ? (
                  <View pointerEvents="none" style={backdropBox}>
                    {backdrop}
                  </View>
                ) : (
                  backdrop
                )}
              </Animated.View>
            ) : backdropBox ? (
              <View pointerEvents="none" style={[backdropBox, styles.overTitle]}>
                {backdrop}
              </View>
            ) : (
              backdrop
            )}
            {/* A copy of the background alone is given the bar's height and mounts none of its parts */}
            {layer === BACKDROP_ONLY ? null : (
            <>
            <View
              ref={swap.ref}
              onLayout={android ? swap.onRow : top ? spot("row") : undefined}
              style={[
                styles.iosRow,
                { minHeight: item.height, gap: start || content?.props.fill ? slotGap(theme, bar) : 0 },
                // A conversation's title is taller than the row: the items stand at its top, as the picture's top
                avatarOnTop && !android && !large ? styles.rowTop : null,
                collapsing ? styles.overBackdrop : null,
              ]}
            >
              {/* A row set from the start leaves out an empty side, which would push the rest a gap in */}
              {hasLeading ? (
                <Animated.View
                  key="leading"
                  {...unseen(layer.leading)}
                  ref={inertIf(!layer.leading)}
                  style={[sideStyle, styles.sideStart, sideMin(sideWidths.leading, sideWidths.trailing), motion?.leading, unseenStyle(layer.leading)]}
                >
                  {measured("leading", leading)}
                </Animated.View>
              ) : null}
              {leavingMiddle}
              {middle}
              {trailingSide}
            </View>
            {large && title ? (
              <RideScroll
                ride={titleRide}
                onLayout={spot("title")}
                // The title's action takes a touch while the large title shows; its words and the rest let it through
                pointerEvents={title.props.action != null && !phase.collapsed ? "box-none" : "none"}
                hidden={phase.collapsed}
                style={{ marginTop: theme.length("--toolbar-large-title-gap", 13.3) }}
              >
                <Animated.View
                  {...unseen(layer.screen)}
                  pointerEvents={layer.screen ? "box-none" : "none"}
                  ref={inertIf(!layer.screen || (collapsing && phase.collapsed))}
                  style={[motion?.screen, unseenStyle(layer.screen)]}
                >
                  {/* Gone under the bar it fades as the inline title comes, whatever the bar's background */}
                  <Animated.View pointerEvents="box-none" style={collapsing ? { opacity: titleLeave } : null}>
                    <BarTitle title={title.props} large start />
                  </Animated.View>
                </Animated.View>
              </RideScroll>
            ) : null}
            <RowEdgeContext.Provider value={rowEdge}>
              {rows.map((row, index) => (
                <RideScroll
                  key={row.key}
                  ride={rowsRide}
                  pointerEvents="box-none"
                  over
                  style={[
                    // Android: Telegram's pill under the bar (tabs, a player), 7 under the circles' glass
                    { marginTop: android ? 7 : index === 0 && large && title ? rowUnderTitle(theme, title.props.subtitle != null) : theme.length("--toolbar-row-gap", 10) },
                  ]}
                >
                  <Animated.View {...unseen(layer.screen)} ref={inertIf(!layer.screen)} style={[motion?.screen, unseenStyle(layer.screen)]}>
                    {row}
                  </Animated.View>
                </RideScroll>
              ))}
            </RowEdgeContext.Provider>
            </>
            )}
          </View>
        </BarFieldContext.Provider>
      </BarItemContext.Provider>
    </ToolbarContext.Provider>
    {layers("over")}
    </>
  )
}
ToolbarRoot.displayName = "Toolbar"

/** iOS 27.2's push: the card leaves 0.81 of its way each frame (τ ≈ 78ms), so its progress at a time of the move. */
const pushedAt = (ms: number) => 1 - Math.exp(-ms / 78)
/** An item that changes fades out from 40ms to 240ms, easing out, and blurs as it goes. */
const OLD_ITEM = { inputRange: [0, 40, 80, 120, 160, 200, 240].map(pushedAt), outputRange: [1, 1, 0.64, 0.36, 0.16, 0.04, 0], extrapolate: "clamp" as const }
/** Its successor (a new back button too) fades in from 100ms to 300ms. */
const NEW_ITEM = { inputRange: [0, 100, 300].map(pushedAt), outputRange: [0, 0, 1], extrapolate: "clamp" as const }
/** Material's fade through: the old parts out over the first 35% of the move, the new ones in over the rest. */
const FADE_OUT = { inputRange: [0, 0.35], outputRange: [1, 0], extrapolate: "clamp" as const }
const FADE_IN = { inputRange: [0.35, 1], outputRange: [0, 1], extrapolate: "clamp" as const }
/** How far a layer's clip reaches above and below the bar, for the edges drawn past it and a taller bar. */
const CLIP_ROOM = 400

/** Reduce Motion on iOS: the parts crossfade over the whole move. */
const CROSSFADE_OUT = { inputRange: [0, 1], outputRange: [1, 0] }
const CROSSFADE_IN = { inputRange: [0, 1], outputRange: [0, 1] }

/** What a move asks of a bar: the bar it comes from, how it moves and what the two bars share. */
type MovePlan = {
  from: ToolbarProps
  /** Android's fade through, or Reduce Motion's crossfade: nothing moves */
  fade: boolean
  /** Android's fade through (the old parts out by 35%, the new in from there); Reduce Motion crossfades on both */
  fadeThrough: boolean
  push: boolean
  keepLeading: boolean
  keepTrailing: boolean
  /** The same background under both bars (where nothing moves, it stays drawn) */
  keepBackdrop: boolean
}

type FrameOf = Pick<ToolbarProps, "placement" | "titleStyle" | "safeArea" | "gutter" | "style"> & {
  rows: ReactElement[]
  title?: ReactElement<ToolbarTitleProps>
  content?: ReactElement<ToolbarContentProps>
}

/**
 * Whether two bars stand on one frame: the same middle of the row and the same rows (drawn alike, as they set the bar's
 * height), titles of one shape (large or inline, a subtitle, a picture, its lines), the same safe area and the same
 * height in their styles. A background is shared only between bars of one frame, or the live one would draw it at its
 * own height under the old bar's parts.
 */
function sameFrame(from: FrameOf, now: FrameOf, android: boolean) {
  const top = (now.placement ?? "top") === "top"
  const large = (bar: FrameOf) => top && !android && bar.titleStyle === "large"
  // A title's text is the screen's own; its shape sets the row's height
  const shape = (bar: FrameOf) => (bar.title == null ? null : { large: large(bar), subtitle: bar.title.props.subtitle != null, lines: bar.title.props.numberOfLines, image: bar.title.props.image, avatar: bar.title.props.avatar != null, placement: bar.title.props.avatarPlacement ?? "top" })
  const size = (style: StyleProp<ViewStyle>) => {
    const flat = StyleSheet.flatten(style) ?? {}
    return [flat.height, flat.minHeight, flat.maxHeight, flat.paddingTop, flat.paddingBottom, flat.paddingVertical, flat.padding].join()
  }
  return (
    sameLook(from.content, now.content) &&
    sameLook(from.rows, now.rows) &&
    sameLook(shape(from), shape(now)) &&
    large(from) === large(now) &&
    (from.safeArea ?? true) === (now.safeArea ?? true) &&
    size(from.style) === size(now.style)
  )
}

/**
 * The room from the screen's sides to a bar's items: its `gutter`, or the platform's: on iOS the layout margin at the
 * top (`--toolbar-gutter`) and 28 at the bottom, on Android 4 in its classic bar, 6 in another top bar and 16 at the
 * bottom.
 */
/**
 * The room over and under a bar's row of controls. Android's bars: 46dp circles and capsules 6dp from the screen's
 * sides in a 56dp row under the status bar, and 6dp more under it on a glass screen (62dp); at the bottom on the line
 * of its 56dp tab bar, 8dp over the gesture bar; an opaque bar 48dp targets 4dp from its sides in a 56dp row. iOS 26's
 * bars after the Plex UI phone layer (Toolbar.module.css); the items of a bottom bar 28 above the edge of a phone with
 * a home indicator (the reference of the CSS).
 */
function barBlock(theme: Theme, { top, plain, safeArea }: { top: boolean; plain: boolean; safeArea: boolean }, insets: { top: number; bottom: number }, sheetLift: number) {
  if (theme.isAndroid) {
    return {
      // The glass bar: Telegram's redesigned bar, its 46 circles 5 from the row's top and foot (a row of 56)
      paddingTop: (top && safeArea ? insets.top : 0) + (plain ? 4 : 5),
      paddingBottom: top ? (plain ? 4 : 5) : (safeArea ? insets.bottom : 0) + 13,
    }
  }
  if (top) {
    const pad = theme.length("--toolbar-padding-bottom", 10)
    return { paddingTop: safeArea ? Math.max(pad, insets.top) : pad, paddingBottom: pad }
  }
  const bottomPadding = theme.length("--toolbar-bottom-padding-bottom", 16)
  return {
    paddingTop: theme.length("--toolbar-bottom-padding-top", 4),
    paddingBottom: safeArea ? Math.max(bottomPadding, insets.bottom - sheetLift - 6) : bottomPadding,
  }
}

/** A bar's measures, as `useToolbarMetrics` gives them. */
export type ToolbarMetrics = {
  /** The bar's height: its padding over and under its row of controls, the safe area's with `safeArea`. */
  height: number
  /** The row of its controls: a control's height (Android's opaque bar 48, its circles 46; iOS `--toolbar-top-item-size` 44, `--toolbar-bottom-item-size` 48). */
  rowHeight: number
  paddingTop: number
  paddingBottom: number
  /** The room from the screen's sides to the bar's first and last controls (a landscape phone's cutout comes on top). */
  gutter: number
}

/**
 * A bar's height and padding as the bar draws them, for a header of an app's own that keeps a bar's room from its first
 * frame: Android's opaque top bar (`background="hard"`) 56 = 4 + 48 + 4 under the status bar; its glass and soft bar
 * 56 = 5 + 46 + 5 (Telegram's); iOS 26's top bar `--toolbar-padding-bottom` over and under a row of `--toolbar-top-item-size` (10 + 44 + 10, the
 * safe area's top in place of the first 10 when it is larger). A bar with its title inline and the kit's own padding
 * (one that sets padding in its `style`, or a large title, stands taller).
 */
export function useToolbarMetrics({ placement = "top", background, safeArea = true, gutter }: Pick<ToolbarProps, "placement" | "background" | "safeArea" | "gutter"> = {}): ToolbarMetrics {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const sheetLift = useContext(SheetFloatInsetContext)
  const top = placement === "top"
  const plain = theme.isAndroid && top && (background ?? "soft") === "hard"
  const { paddingTop, paddingBottom } = barBlock(theme, { top, plain, safeArea }, insets, sheetLift)
  const rowHeight = barItem(theme, placement, plain).height
  return { height: paddingTop + rowHeight + paddingBottom, rowHeight, paddingTop, paddingBottom, gutter: barGutter(theme, { placement, background, gutter }) }
}

function barGutter(theme: Theme, { placement = "top", background, gutter }: Pick<ToolbarProps, "placement" | "background" | "gutter">) {
  if (gutter != null) return gutter
  const top = placement === "top"
  const android = theme.isAndroid
  const classic = android && top && (background ?? "soft") === "hard"
  return android ? (top ? (classic ? 4 : 6) : 16) : top ? theme.length("--toolbar-gutter", 16) : theme.length("--toolbar-bottom-gutter", 28)
}

function planMove(
  transition: ToolbarTransition,
  now: Pick<ToolbarProps, "background" | "scrolled" | "scrollY" | "liftOnScroll" | "canvasColor"> & FrameOf & { leading?: ReactElement; trailing?: ReactElement },
  theme: Theme,
): MovePlan {
  const from: ToolbarProps = { ...transition.from.props, floating: false, transition: undefined, testID: undefined, onLayout: undefined }
  const before = parts(from.children)
  const android = theme.isAndroid
  const top = (now.placement ?? "top") === "top"
  const mode = (background?: ToolbarBackground) => background ?? (top && !android ? "glass" : "soft")
  // A bar draws its items by its place, Android's classic bar (plain icons), content under it (a raised glass) and the
  // screen's color: an action is shared only between bars that draw it alike
  const plain = (background?: ToolbarBackground) => android && top && mode(background) === "hard"
  // An opaque Android bar lifting on scroll, and whether it stands at rest (the screen's color, no shadow)
  const lifts = (bar: Pick<ToolbarProps, "background" | "liftOnScroll">) => plain(bar.background) && !!bar.liftOnScroll
  // Content is under the bar it comes from as under this one: told, or past 0 of the scroll its large title rides or
  // its lifting bar reads
  const fromScrolled = !!from.scrolled || ((rides(from, android) || lifts(from)) && offsetOf(from.scrollY) > 0)
  const atRest = (bar: Pick<ToolbarProps, "background" | "liftOnScroll">, scrolled: boolean) => lifts(bar) && !scrolled
  // Actions are shared only where they stand alike: on the same edge, background and gutter, the one each bar draws
  // with (a bar at 16 and one at 20 cross-fade their actions rather than jump them sideways; one that sets the
  // platform's own shares them with one that sets none)
  const sameGutter = barGutter(theme, from) === barGutter(theme, now)
  const alike =
    (from.placement ?? "top") === (now.placement ?? "top") &&
    plain(from.background) === plain(now.background) &&
    fromScrolled === !!now.scrolled &&
    from.canvasColor === now.canvasColor &&
    sameGutter
  return {
    from,
    fade: android || theme.reducedMotion,
    fadeThrough: android && !theme.reducedMotion,
    push: (transition.direction ?? "push") === "push",
    keepLeading: alike && sameLook(before.leading, now.leading),
    // The bar it comes from as it drew its end: with its conversation's picture there, which leaves with it
    keepTrailing: alike && sameLook(withEndAvatar(before.trailing, before.title, android), now.trailing),
    // A large title riding a scroll sets its background by where the title stands, which each bar knows alone (a shared
    // background is drawn by a copy that lays out no title): each bar draws its own
    keepBackdrop:
      !rides(from, android) &&
      !rides(now, android) &&
      mode(from.background) === mode(now.background) &&
      fromScrolled === !!now.scrolled &&
      atRest(from, fromScrolled) === atRest(now, !!now.scrolled) &&
      from.canvasColor === now.canvasColor &&
      (from.placement ?? "top") === (now.placement ?? "top") &&
      sameGutter &&
      sameFrame({ ...from, rows: before.rows, title: before.title, content: before.content }, now, android),
  }
}

/** Where a scroll stands: a number, or an animated value as last read */
const offsetOf = (scrollY?: number | Animated.Value) =>
  typeof scrollY === "number" ? scrollY : scrollY ? ((scrollY as unknown as { __getValue?: () => number }).__getValue?.() ?? 0) : 0

/** A top bar on iOS whose large title rides the scroll (`scrollY`) */
function rides(bar: Pick<ToolbarProps, "placement" | "titleStyle" | "scrollY"> & { children?: ReactNode; title?: ReactElement }, android: boolean) {
  // The live bar hands its parts; the bar it comes from, its children
  const title = "title" in bar ? bar.title : parts(bar.children).title
  return !android && (bar.placement ?? "top") === "top" && bar.titleStyle === "large" && bar.scrollY != null && title != null
}

type PartLook = Animated.WithAnimatedValue<ViewStyle>
type LiveMotion = { layer: BarLayer; screen?: PartLook; backdrop?: PartLook; leading?: PartLook; trailing?: PartLook }

/**
 * How the bar draws its own parts through a move, in place, so they keep their state: on an iOS push its screen's parts
 * and its edge ride the card and the items that change fade in; on a back its screen lies under the leaving card,
 * drawn clipped under the bar (TransitionLayers), and only its items are its own; where nothing moves its new parts
 * fade in. What both bars share stays as it is.
 */
function liveMotion(plan: MovePlan, progress: Animated.Value, width: number, rtl: boolean): LiveMotion {
  if (plan.fade) {
    const comeIn = { opacity: progress.interpolate(plan.fadeThrough ? FADE_IN : CROSSFADE_IN) }
    // A shared background is drawn under the old parts (TransitionLayers), so the bar leaves its own out
    return {
      layer: plan.keepBackdrop ? barLayer(false, true, true, true) : EVERY_PART,
      screen: comeIn,
      backdrop: plan.keepBackdrop ? undefined : comeIn,
      leading: plan.keepLeading ? undefined : comeIn,
      trailing: plan.keepTrailing ? undefined : comeIn,
    }
  }
  const comeIn = { opacity: progress.interpolate(NEW_ITEM) }
  const items = { leading: plan.keepLeading ? undefined : comeIn, trailing: plan.keepTrailing ? undefined : comeIn }
  if (!plan.push) return { layer: barLayer(false, false, true, true), ...items }
  const card = { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [(rtl ? -1 : 1) * width, 0] }) }] }
  return { layer: EVERY_PART, screen: card, backdrop: card, ...items }
}

/**
 * The props of a bar's style that place it among its siblings: a layer of a move already lies on the bar's frame. A
 * size in points stays (a bar of a set height lays out its items in it); one of the bar's parent (a percent, a flex)
 * gives way to the height the bar was laid out at.
 */
const PLACING = new Set(["position", "top", "bottom", "left", "right", "start", "end", "flex", "flexGrow", "flexShrink", "flexBasis", "alignSelf", "zIndex", "transform", "display", "aspectRatio"])
const SIZING = new Set(["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight"])
const innerStyle = (style: StyleProp<ViewStyle>, height: number) => {
  const flat = StyleSheet.flatten(style) ?? {}
  const kept = Object.fromEntries(
    Object.entries(flat).filter(([key, value]) => !PLACING.has(key) && !key.startsWith("margin") && !key.startsWith("inset") && !(SIZING.has(key) && typeof value !== "number")),
  ) as ViewStyle
  // A bar sized by its parent (filling it, or a percent of it) keeps the height it was laid out at, the bar's frame
  const grows = (value: unknown) => typeof value === "number" && value > 0
  const byParent =
    grows(flat.flex) ||
    grows(flat.flexGrow) ||
    (flat.flexBasis != null && flat.flexBasis !== "auto") ||
    [flat.height, flat.minHeight, flat.maxHeight].some((value) => value != null && typeof value !== "number")
  return byParent ? { ...kept, height } : kept
}

const INERT = inertAs(true)
const LIVE = inertAs(false)
const inertIf = (inert: boolean) => (inert ? INERT : LIVE)
const inertOnWeb = INERT

/** A JS-driven copy of a move's progress, kept in step with it from before the first frame. */
function useMirror(progress: Animated.Value | undefined) {
  const [mirror] = useState(() => new Animated.Value(0))
  useLayoutEffect(() => {
    if (!progress) return
    // Animated's own reading of the value as last known to JS
    mirror.setValue((progress as unknown as { __getValue?: () => number }).__getValue?.() ?? 0)
    const id = progress.addListener(({ value }) => mirror.setValue(value))
    return () => progress.removeListener(id)
  }, [progress, mirror])
  return progress ? mirror : undefined
}

/**
 * The other bar's parts through a move (and, on an iOS back, this bar's screen under the leaving card), as copies over
 * the bar's frame that take no touches and stay unread. Under the bar: on iOS the screen under the card, a third as far,
 * its clip moving with the card's edge, and on a back the leaving card's screen; where nothing moves the old parts
 * fading out. Over it, on iOS: the old items that change, fading out over the new ones, the incoming title passing under
 * them.
 */
function TransitionLayers({
  which,
  plan,
  to,
  progress,
  frame,
  rtl,
  floating,
  testID,
}: {
  which: "under" | "over"
  plan: MovePlan
  to: ToolbarProps
  progress: Animated.Value
  frame: LayoutRectangle | null
  rtl: boolean
  floating: boolean
  testID?: string
}) {
  if (!frame) return null
  const { from } = plan
  const sign = rtl ? -1 : 1
  const width = frame.width
  const top = (to.placement ?? "top") === "top"
  const layer = (key: string, props: ToolbarProps, drawn: BarLayer, look: Animated.WithAnimatedValue<StyleProp<ViewStyle>>) => (
    <Animated.View key={key} ref={inertOnWeb} testID={testID ? `${testID}-${key}` : undefined} {...LEFT_BEHIND} style={[top ? styles.layerTop : styles.layerBottom, look]}>
      <BarLayerContext.Provider value={drawn}>
        {/* A copy tells nothing to the parts around the bar (a menu its trigger): the live bar does */}
        <StillCopyContext.Provider value>
          {/* A background alone takes the bar's height, having no parts to lay out */}
          <ToolbarRoot {...props} style={[innerStyle(props.style, frame.height), drawn === BACKDROP_ONLY ? { height: frame.height } : null]} floating={false}>
            {copied(props.children)}
          </ToolbarRoot>
        </StillCopyContext.Provider>
      </BarLayerContext.Provider>
    </Animated.View>
  )
  const layers: ReactElement[] = []
  if (which === "under") {
    if (plan.fade) {
      // The background both bars share stays under the old parts and the new ones (an opaque one would hide the old)
      if (plan.keepBackdrop) layers.push(layer("backdrop", to, BACKDROP_ONLY, null))
      const old = barLayer(!plan.keepBackdrop, true, !plan.keepLeading, !plan.keepTrailing)
      layers.push(layer("from", from, old, { opacity: progress.interpolate(plan.fadeThrough ? FADE_OUT : CROSSFADE_OUT) }))
    } else {
      const screen = barLayer(true, true, false, false)
      // The screen under the card goes a third as far, covered by it: its clip moves with the card's edge
      const clip = progress.interpolate({ inputRange: [0, 1], outputRange: plan.push ? [0, -sign * width] : [-sign * width, 0] })
      const under = progress.interpolate({ inputRange: [0, 1], outputRange: plan.push ? [0, 0.7 * sign * width] : [0.7 * sign * width, 0] })
      layers.push(
        <Animated.View key="under" pointerEvents="none" style={[styles.clip, { transform: [{ translateX: clip }] }]}>
          {layer("under", plan.push ? from : to, screen, [top ? { top: CLIP_ROOM } : { bottom: CLIP_ROOM }, { transform: [{ translateX: under }] }])}
        </Animated.View>,
      )
      // On a back the leaving card carries its screen's parts off
      if (!plan.push) layers.push(layer("card", from, screen, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, sign * width] }) }] }))
    }
  } else if (!plan.fade && (!plan.keepLeading || !plan.keepTrailing)) {
    layers.push(layer("from-items", from, barLayer(false, false, !plan.keepLeading, !plan.keepTrailing), { opacity: progress.interpolate(OLD_ITEM) }))
  }
  if (!layers.length) return null
  // The frame is measured from the parent's left; a phone in a right-to-left layout reads `left` as the start edge
  const horizontal = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL ? { right: frame.x } : { left: frame.x }
  // Under the bar it stands at the bar's own level (its style's zIndex, or a floating bar's), drawn before it; over it,
  // at that level or a raised one, drawn after it
  const level = StyleSheet.flatten(to.style)?.zIndex ?? (floating ? RAISED : undefined)
  const zIndex = which === "over" ? Math.max(level ?? 0, RAISED) : level
  return (
    <View pointerEvents="none" style={[styles.layers, horizontal, { top: frame.y, width: frame.width, height: frame.height, zIndex }]}>
      {layers}
    </View>
  )
}

/** A floating bar's level over its screen, and the least a move's layers over a bar stand at. */
const RAISED = 2

/** Android's swap of its bar and its search: 150ms, accelerating then decelerating. */
const SEARCH_SWAP = { duration: 150, easing: curves.accelerateDecelerate }
/** How far the menu (the search field and the actions) moves toward the end as the search opens. */
const MENU_SHIFT = 5

/**
 * Its children as last drawn while `hold` is set: a part of the bar that has left keeps its look and its state (a
 * search field its text) while it fades out.
 */
const Held = memo(
  function Held({ children }: { hold: boolean; children?: ReactNode }) {
    return <>{children}</>
  },
  (_, next) => next.hold,
)

const LEFT_BEHIND = { pointerEvents: "none", "aria-hidden": true, accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const
/** A part a layer of a transition leaves out keeps its room, unseen, untouchable and unread. */
const unseen = (drawn: boolean) => (drawn ? null : LEFT_BEHIND)
const unseenStyle = (drawn: boolean) => (drawn ? null : styles.unseen)

/** A part of the row from its start edge, so it reads the same in a right-to-left row. */
type Place = { start: number; width: number }
/** A part that has left stays where it stood while it fades out. */
const away = (place: Place): ViewStyle => ({ position: "absolute", top: 0, bottom: 0, start: place.start, width: place.width })

/** The parts of the row: which middle (`search`, `content`, `title` or `none`), a trailing side, the title's side. */
type RowParts = { searching: boolean; middle: string; trailing: boolean; start: boolean }
type Leaving = { middle: { key: string; place: Place; start: boolean } | null; trailing: Place | null }

/**
 * The swap of an Android bar and its search: `open` runs to 1 as the search opens and back to 0 as it closes, from
 * where it stands, over 150ms (at once with reduced motion); `leaving` holds the parts of the other look, where they
 * were laid out, until it lands. The parts report their frames through `measure`, the row its width through `onRow`.
 */
function useSearchSwap(parts: RowParts, enabled: boolean, reduced: boolean) {
  const { searching } = parts
  const [open] = useState(() => new Animated.Value(searching ? 1 : 0))
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({})
  const [rowWidth, setRowWidth] = useState(0)
  const [shown, setShown] = useState(parts)
  const [leaving, setLeaving] = useState<Leaving | null>(null)
  if (shown.searching !== searching || shown.middle !== parts.middle || shown.trailing !== parts.trailing || shown.start !== parts.start) {
    setShown(parts)
    if (shown.searching !== searching) {
      // The frames are still those of the parts that leave (x from the left, as a layout reports it)
      const place = (key: string): Place | null => {
        const frame = frames[key]
        return frame ? { start: rtl ? rowWidth - frame.x - frame.width : frame.x, width: frame.width } : null
      }
      const middle = shown.middle !== "none" ? place(shown.middle) : null
      const trailing = shown.trailing && !parts.trailing ? place("trailing") : null
      setLeaving(enabled && !reduced && (middle || trailing) ? { middle: middle && { key: shown.middle, place: middle, start: shown.start }, trailing } : null)
    }
  }
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduced) {
      open.stopAnimation()
      open.setValue(searching ? 1 : 0)
      return
    }
    const animation = Animated.timing(open, { toValue: searching ? 1 : 0, ...SEARCH_SWAP, useNativeDriver: false })
    animation.start(({ finished }) => {
      if (finished) setLeaving(null)
    })
    return () => animation.stop()
  }, [searching, reduced, open])
  const measure = (key: string) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout
    setFrames((prev) => (prev[key]?.x === x && prev[key]?.width === width ? prev : { ...prev, [key]: { x, width } }))
  }
  const onRow = (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width)
  return { open, leaving, ref, rtl, measure, onRow }
}

/**
 * The first row under a large title: 16 under the title's last baseline, as the web's content starts under a large
 * title (iOS 27.2: 16 under the baseline; 16.6 under a subtitle's), less the descent of that line.
 */
function rowUnderTitle(theme: Theme, subtitle: boolean) {
  return subtitle
    ? 16.6 - theme.length("--toolbar-large-subtitle-descent", 4.6)
    : 16 - theme.length("--toolbar-large-title-descent", 8.3)
}

/** Where a large title's bar stands over the scroll it rides: content under it, the title gone under it, the rows stopped */
type ScrollPhase = { scrolled: boolean; collapsed: boolean; pinned: boolean }
const STILL: ScrollPhase = { scrolled: false, collapsed: false, pinned: false }

/**
 * The phase of a scroll at a number read as the bar renders, or of an animated value through a listener; `known` once
 * the value's phase has been read (a value driven natively is read from the native side, after the first frame)
 */
function useScrollPhase(scrollY: number | Animated.Value | undefined, collapseAt: number | null, pinAt: number | null): ScrollPhase & { known: boolean } {
  const phaseOf = useCallback(
    (y: number): ScrollPhase => ({ scrolled: y > 0, collapsed: collapseAt != null && y >= collapseAt, pinned: pinAt != null && y >= pinAt }),
    [collapseAt, pinAt],
  )
  const animated = scrollY != null && typeof scrollY !== "number" ? scrollY : null
  // The phase read last, with the value and the thresholds it was read with
  const [read, setRead] = useState<{ of: Animated.Value | null; at: PhasePoints | null; phase: ScrollPhase }>({ of: null, at: null, phase: STILL })
  useEffect(() => {
    if (!animated) return
    const at = { collapseAt, pinAt }
    const update = (y: number) => {
      const next = phaseOf(y)
      setRead((old) =>
        old.of === animated &&
        old.at === at &&
        old.phase.scrolled === next.scrolled &&
        old.phase.collapsed === next.collapsed &&
        old.phase.pinned === next.pinned
          ? old
          : { of: animated, at, phase: next },
      )
    }
    const id = animated.addListener(({ value }) => update(value))
    // A listener hears only what changes: read the value as it stands, from the native side for a value driven there
    // (`stopAnimation` reads it there; it stops nothing on a value no animation runs, as a scroll's offset)
    const running = (animated as unknown as { _animation?: unknown })._animation != null
    if (running) update((animated as unknown as { __getValue?: () => number }).__getValue?.() ?? 0)
    else animated.stopAnimation(update)
    return () => animated.removeListener(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animated, phaseOf])
  if (typeof scrollY === "number") return { ...phaseOf(scrollY), known: true }
  if (!animated) return { ...STILL, known: true }
  // Read with other thresholds (the bar laid out since), it waits for the read with these
  return { ...read.phase, known: read.of === animated && read.at?.collapseAt === collapseAt && read.at?.pinAt === pinAt }
}

type PhasePoints = { collapseAt: number | null; pinAt: number | null }

type Ride = [{ translateY: number | Animated.AnimatedInterpolation<number> }]

/** A part that rides the scroll: up with the content (as far as `limit`, held there after), down with it past the top */
function rideScroll(scrollY: number | Animated.Value, limit?: number): Ride {
  if (typeof scrollY === "number") return [{ translateY: -(limit == null ? scrollY : Math.min(scrollY, limit)) }]
  if (limit == null) return [{ translateY: scrollY.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }]
  const reach = Math.max(limit, 0.001)
  return [{ translateY: scrollY.interpolate({ inputRange: [0, reach], outputRange: [0, -reach], extrapolateRight: "clamp" }) }]
}

/**
 * The padding the bar stands with at an edge: its own, which its root sets edge by edge, or a number its style sets for
 * that edge in its place (a style's `padding` or `paddingVertical` gives way to the root's own, as in the root)
 */
function paddingOf(style: StyleProp<ViewStyle>, edge: "top" | "bottom", own: number) {
  const flat = StyleSheet.flatten([edge === "top" ? { paddingTop: own } : { paddingBottom: own }, style]) ?? {}
  const value = edge === "top" ? flat.paddingTop : flat.paddingBottom
  return typeof value === "number" ? value : own
}

/** A part a screen reader skips while it is out of sight */
const unread = (hidden: boolean) =>
  hidden ? { importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true, "aria-hidden": true } : null

/**
 * The box of a part of a bar under its controls (the large title, a row): it takes the part's place in the bar and,
 * with a large title riding the scroll (`Toolbar scrollY`), moves it and tells where it lies (over the background, for
 * the rows). One shape whether it rides or not, so a part keeps its state as the bar turns from one title to the other.
 */
function RideScroll({
  ride,
  onLayout,
  pointerEvents,
  hidden = false,
  over = false,
  style,
  children,
}: {
  ride?: Ride
  onLayout?: (event: LayoutChangeEvent) => void
  pointerEvents?: "none" | "box-none"
  hidden?: boolean
  over?: boolean
  style: StyleProp<ViewStyle>
  children: ReactNode
}) {
  return (
    <Animated.View
      onLayout={onLayout}
      pointerEvents={ride ? pointerEvents : undefined}
      {...unread(!!ride && hidden)}
      style={[style, ride && over ? styles.overBackdrop : null, ride ? { transform: ride } : null]}
    >
      {children}
    </Animated.View>
  )
}

export const Toolbar = Object.assign(ToolbarRoot, {
  Leading: ToolbarLeading,
  Title: ToolbarTitle,
  Content: ToolbarContent,
  Group: ToolbarGroup,
  Trailing: ToolbarTrailing,
  Row: ToolbarRow,
  Label: ToolbarLabel,
})

const styles = StyleSheet.create({
  titleImage: { flexDirection: "row", alignItems: "center" },
  slot: { flexDirection: "row", alignItems: "center" },
  trailing: { justifyContent: "flex-end" },
  label: { justifyContent: "center" },
  // No wider than the middle it stands in: on the web a one-line text's min-content (nowrap) would otherwise push it
  // under the bar's buttons; held to the middle, a child that shrinks cuts its line, as UIKit fits a title view
  // between the bar items (Yoga's AT_MOST measuring does the same on a device)
  content: { justifyContent: "center", maxWidth: "100%" },
  // A filling content stretches its control across (a search field, a block button), as a column would
  fill: { flex: 1, flexDirection: "column", alignItems: "stretch" },
  // A row's control fills it when it is a block control, and stands at the leading edge otherwise
  row: { flexDirection: "column", alignItems: "stretch" },
  rowScroll: { flexGrow: 0, marginVertical: -4 },
  rowScrollContent: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  heading: { justifyContent: "center", minWidth: 0 },
  // No wider than the bar's middle, where the words are cut short before the action
  titleLine: { flexDirection: "row", alignItems: "center", minWidth: 0, maxWidth: "100%" },
  shrink: { flexShrink: 1, minWidth: 0 },
  iosRow: { flexDirection: "row", alignItems: "center" },
  rowTop: { alignItems: "flex-start" },
  conversation: { alignItems: "center", maxWidth: "100%" },
  // Over the capsule's top
  conversationAvatar: { zIndex: 1 },
  conversationCapsule: { flexDirection: "row", alignItems: "center", height: "100%" },
  conversationLines: { height: "100%", justifyContent: "center", alignItems: "center" },
  // Who types stays in the middle, the dots before it
  typing: { alignSelf: "center", maxWidth: "100%" },
  typingDots: { position: "absolute", end: "100%" },
  swap: { alignSelf: "stretch", alignItems: "center" },
  swapStart: { alignItems: "flex-start" },
  startTyping: { flexDirection: "row", alignItems: "center", maxWidth: "100%" },
  // The pair hugs its words, so the press is theirs and not the bar's whole middle; the name cuts its line in the room
  startTitle: { alignSelf: "flex-start", maxWidth: "100%" },
  startLines: { minWidth: 0 },
  // Android's Telegram capsule: no wider than the bar's middle, its words cut short in it
  telegramTitle: { flexDirection: "row", alignItems: "center", maxWidth: "100%", overflow: "hidden" },
  // The capsule hugs the picture and the lines, in the middle of the room the title takes
  capsuleTitle: { maxWidth: "100%", alignSelf: "center", alignItems: "center" },
  swapLeaving: { position: "absolute", top: 0, start: 0, end: 0, alignItems: "center" },
  endAvatar: { alignItems: "center", justifyContent: "center" },
  conversationRow: { flexDirection: "row", alignItems: "center", minWidth: 0 },
  conversationName: { flexShrink: 1 },
  side: { flex: 1, flexBasis: 0 },
  sideStart: { flexDirection: "row", justifyContent: "flex-start" },
  sideEnd: { flexDirection: "row", justifyContent: "flex-end" },
  middle: { flexShrink: 1, alignItems: "center", minWidth: 0 },
  grow: { flex: 1, minWidth: 0 },
  groupGlass: { position: "absolute", top: 0, bottom: 0, end: 0 },
  floatTop: { position: "absolute", top: 0, left: 0, right: 0, zIndex: RAISED },
  floatBottom: { position: "absolute", bottom: 0, left: 0, right: 0, zIndex: RAISED },
  unseen: { opacity: 0 },
  layers: { position: "absolute" },
  layerTop: { position: "absolute", top: 0, left: 0, right: 0 },
  layerBottom: { position: "absolute", bottom: 0, left: 0, right: 0 },
  clip: { position: "absolute", left: 0, right: 0, top: -CLIP_ROOM, bottom: -CLIP_ROOM, overflow: "hidden" },
  awayMiddle: { justifyContent: "center" },
  awayTrailing: { alignItems: "center" },
  // A large title riding the scroll passes under the bar's background, the controls and the rows over it
  backdropBox: { position: "absolute", top: 0, left: 0, right: 0 },
  overTitle: { zIndex: 1 },
  overBackdrop: { zIndex: 2 },
  hardLine: { position: "absolute", left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  swapTitle: { maxWidth: "100%", minWidth: 0 },
})
