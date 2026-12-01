import { cloneElement, createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, isValidElement, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Easing, I18nManager, Platform, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import SearchLg from "../../icons/plex/SearchLg"
import { BarBackdrop, SoftBottomEdge, TabBarFade, ANDROID_FADE_ALPHA, ANDROID_FADE_STOPS, glassBarBlur, useAndroidGlass } from "../../internal/BarBackdrop"
import { childrenOfType, textOf } from "../../internal/children"
import { isRTL, physicalPadding } from "../../internal/direction"
import { Glass } from "../../internal/Glass"
import { maskedViewModule } from "../../internal/optional"
import { REFRACTION_TOKEN, refractionFilter, refractsBackdrop } from "../../internal/refraction"
import { curves } from "../../internal/motion"
import { useTabKeys } from "../../internal/tabKeys"
import { barSurface, mix, stateLayer, withAlpha } from "../../theme/material"
import { useTheme, useThemeOverrides, ZoomedTheme } from "../../theme/ThemeProvider"
import type { SelectionColor, Theme } from "../../theme/types"
import { IconDefaultsProvider, type IconComponent } from "../Icon/createIcon"
import { Text, textStyle } from "../Text/Text"

export type TabBarBackground = "soft" | "fade" | "glass" | "hard" | "none"
export type TabBarLabels = "visible" | "hidden"

export type TabBarSearch = {
  /** The value of the search tab. */
  value: string
  /** Accessible name of the search tab. @default "Search" */
  label?: string
}

export type TabBarProminent = {
  /** The value of the prominent tab. */
  value: string
  /** Accessible name of the prominent tab: its circle shows the symbol only. */
  label: string
  /** The symbol, a Plex UI icon. */
  icon: ReactNode
}

export type TabBarProps = Omit<ViewProps, "children"> & {
  /** The controlled value of the selected tab. Use with `onValueChange`. */
  value?: string
  /** The selected tab when it is first rendered. */
  defaultValue?: string
  /** Called with the value of the tab a person selects. */
  onValueChange?: (value: string) => void
  /** A search tab in a glass circle of its own at the trailing end, as the iOS 26 separate search tab. */
  search?: TabBarSearch
  /** The one destination lifted out of the capsule, in a glass circle of its own; with `search` it takes the circle and search becomes the last tab of the capsule, as on the web. */
  prominent?: TabBarProminent
  /**
   * The bar shows the selected tab alone, in a 48pt circle (iOS 26 `tabBarMinimizeBehavior`); a tap on it expands the
   * bar. Drive it from the scroll of the screen with `useTabBarMinimize`. Android's bar does not minimize.
   */
  minimized?: boolean
  /** The minimized state when it is first rendered. @default false */
  defaultMinimized?: boolean
  /** Called when the bar minimizes or expands. */
  onMinimizedChange?: (minimized: boolean) => void
  /**
   * How the bar meets content under it: `soft` and `none` let content run under the capsule (on Android `soft` fades
   * the screen's color in under it, as the Android bar does), as native iOS 26 tab bars do; `fade` mutes it, as many
   * apps do on iOS: the rows over the capsule stay clear, and from its top the screen's color comes in over 60pt to
   * 85%, held to the screen's edge, with no blur (on Android as `soft`); `hard` an opaque bar, `glass` a translucent
   * blurred one. The lines and the glass show once `scrolled` says content is under it; the fade stays drawn.
   * @default "soft"
   */
  background?: TabBarBackground
  /** Content is under the bar. */
  scrolled?: boolean
  /**
   * The color of the screen under the bar, which its scroll edge takes (a grouped screen's canvas).
   * @default the theme's background
   */
  canvasColor?: string
  /** Content in a glass capsule above the tabs (iOS 26 bottom accessory); minimized, between the two circles. */
  accessory?: ReactNode
  /**
   * The badges' color: `danger`, the red of iOS's badges, or `accent`, the accent with its on color, as Android's
   * badges are; a tab's own `badgeColor` wins. @default the platform's own: "danger" on iOS, "accent" on Android
   */
  badgeColor?: TabBarBadgeColor
  /** Pads the bar for the home indicator. @default true */
  safeArea?: boolean
  /**
   * `hidden` draws the tabs by their symbols alone, as an app shows its tabs by their symbols (iOS 27.2's UITabBar
   * with no titles, measured: the capsule keeps its 62pt, each symbol stands in its middle, 7 lower than over a
   * label, the badges and the selected pill where they were; on Android the symbol centered in its pill, as Material's
   * bar with no labels, the badge with it, the tabs of one width). Each label stays the tab's accessible name; the
   * search and prominent tabs draw none either. @default "visible"
   */
  labels?: TabBarLabels
  /**
   * iOS: the color of the selected tab, of a minimized one and of what the lifted selection passes over: `"primary"`,
   * the ink (the label color, as iOS 27.2 draws a bar tinted `.primary`: every tab in the label color, the selection
   * shown by its pill), or `"accent"`, the app's tint. Android keeps Material's colors.
   * @default the ThemeProvider's `selectionColor`, `"primary"` unless set
   */
  selectionColor?: SelectionColor
  /** Accessible name of the navigation. @default "Tabs" */
  "aria-label"?: string
  /** `TabBar.Item` elements. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}

export type TabBarItemProps = {
  /** The value of the tab. */
  value: string
  /** The label under the symbol, and the accessible name of the tab (its only name with `labels="hidden"`). */
  label: string
  /** The symbol, a Plex UI icon. */
  icon: ReactNode
  /**
   * A count or a short word in a capsule over the symbol, read after the label: red on iOS, the accent on Android. A
   * count of 0 shows none, as on iOS. `true` draws a small dot on Android and an empty capsule on iOS.
   */
  badge?: ReactNode
  /** The badge's color, over the bar's `badgeColor`. */
  badgeColor?: TabBarBadgeColor
  /** When `true`, the tab cannot be selected. */
  disabled?: boolean
  /** Called when the tab is pressed, before it is selected. */
  onPress?: () => void
  testID?: string
}

export type TabBarBadgeColor = "danger" | "accent"

type TabBarContextValue = {
  value: string | undefined
  /** The tabs show their symbols alone (`labels="hidden"`). */
  labelsHidden: boolean
  badgeColor?: TabBarBadgeColor
  minimized: boolean
  select: (value: string) => void
  expand: () => void
  keys: ReturnType<typeof useTabKeys>
  /** iOS: the capsule draws one selection pill that slides between the tabs; each tab reports its frame for it. */
  onTabLayout?: (value: string, frame: TabFrame) => void
  /** The tab whose pill the capsule draws (its frame is known); until then the selected tab draws its own. */
  slidingPill?: string
  /** iOS: the color of the selected tab and of a minimized one (`selectionColor`: the ink or the accent). */
  selectedColor: string
  minimizedColor: string
  /** iOS: the selection is lifted or on its way: every tab draws in its own color, the lens's copy tints what it covers. */
  engaged: boolean
  /** iOS: a finger came down on a tab of the capsule, or left it. */
  pressIn?: (value: string, event: GestureResponderEvent) => void
  pressOut?: (value: string) => void
  /** iOS: a drag of the lens has just let go, so the click a browser sends after it is no tap. */
  dragged?: () => boolean
}

/** A tab's size and its top in the capsule (its place along the row comes from the tabs' order and widths). */
type TabFrame = { y: number; width: number; height: number }

const TabBarContext = createContext<TabBarContextValue | null>(null)

/** A badge shows unless it is empty: nothing, false, an empty text or a count of 0 (iOS hides `.badge(0)`). */
const hasBadge = (badge: ReactNode) => badge != null && badge !== false && badge !== "" && badge !== 0

/** The accessible name of a tab: "Inbox, 3". */
const tabName = (label: string, badge: ReactNode) => (hasBadge(badge) && (typeof badge === "string" || typeof badge === "number") ? `${label}, ${badge}` : label)

/** One destination of the bar. */
function TabBarItem(props: TabBarItemProps): ReactElement | null {
  const context = useContext(TabBarContext)
  if (!context) throw new Error("TabBar.Item must be inside a TabBar")
  return <Tab {...props} context={context} />
}
TabBarItem.displayName = "TabBar.Item"

type TabProps = TabBarItemProps & { context: TabBarContextValue; kind?: "tab" | "circle"; hideLabel?: boolean }

function Tab(props: TabProps) {
  return <IOSTab {...props} />
}

function press(context: TabBarContextValue, { value, disabled, onPress }: TabBarItemProps, collapsed: boolean) {
  if (disabled) return
  // A minimized bar shows the selected tab only; pressing it brings the other tabs back
  if (collapsed) {
    context.expand()
    return
  }
  onPress?.()
  context.select(value)
}

/**
 * Where an icon's drawing ends on the trailing side, from the middle of its box, when the kit knows its shape: one of
 * the kit's icons, drawn at the bar's size or at its own `size` (centered in the box). Null for any other icon.
 */
function knownInkEnd(icon: ReactNode, iconSize: number): number | null {
  if (!isValidElement(icon)) return null
  const glyph = (icon.type as Partial<IconComponent>).glyph?.()
  if (!glyph) return null
  const size = (icon.props as { size?: number }).size
  const drawn = typeof size === "number" && size > 0 ? size : iconSize
  return -drawn / 2 + Math.max(0, Math.min(1, glyph.right)) * drawn
}

type InkNode = {
  getBoundingClientRect: () => { left: number; right: number; width: number; height: number }
  querySelectorAll: (selector: string) => ArrayLike<InkNode>
  closest?: (selector: string) => unknown
  firstElementChild?: InkNode | null
  offsetWidth?: number
  ownerSVGElement?: { getBoundingClientRect: () => { width: number }; viewBox?: { baseVal?: { width: number } | null } } | null
}

/**
 * Where the drawing of an icon of the app's own ends on the trailing side, from the middle of its box, read in a
 * browser: the shapes of its SVG (their strokes' half width added), else its own box (an image, a glyph of a font). In
 * the box's own points: the page's measure taken back through any scale over the bar (a phone drawn smaller in a page).
 */
function drawnInkEnd(box: InkNode): number | null {
  const frame = box.getBoundingClientRect()
  if (!frame.width) return null
  const scale = box.offsetWidth ? frame.width / box.offsetWidth : 1
  const middle = frame.left + frame.width / 2
  const read = (globalThis as unknown as { getComputedStyle?: (node: InkNode) => { stroke: string; strokeWidth: string } }).getComputedStyle
  let end = -Infinity
  const shapes = box.querySelectorAll("path, circle, ellipse, rect, line, polyline, polygon, text, use, image")
  for (let index = 0; index < shapes.length; index++) {
    const shape = shapes[index]
    if (shape.closest?.("defs, clipPath, mask, symbol, pattern, marker")) continue
    const rect = shape.getBoundingClientRect()
    if (!rect.width && !rect.height) continue
    let pad = 0
    const style = read?.(shape)
    if (style && style.stroke && style.stroke !== "none") {
      const svg = shape.ownerSVGElement
      const units = svg?.viewBox?.baseVal?.width
      const scale = svg && units ? svg.getBoundingClientRect().width / units : 1
      pad = ((parseFloat(style.strokeWidth) || 0) * scale) / 2
    }
    end = Math.max(end, rect.right + pad)
  }
  if (!Number.isFinite(end)) {
    const child = box.firstElementChild
    if (!child) return null
    end = child.getBoundingClientRect().right
  }
  return (end - middle) / scale
}

/**
 * Where a tab's icon's drawing ends on the trailing side, from its box's middle, for the badge: the kit's icons by
 * their shape; any other icon by its drawing read before the frame is drawn in a browser, or by its own box's width
 * (onLayout) on a phone. Read only while the tab shows a badge.
 */
function useIconInkEnd(icon: ReactNode, iconSize: number, wanted: boolean) {
  const known = knownInkEnd(icon, iconSize)
  const box = useRef<ComponentRef<typeof View>>(null)
  const [read, setRead] = useState<number | null>(null)
  const keep = (next: number | null) => setRead((last) => (next == null || (last != null && Math.abs(last - next) < 0.25) ? last : next))
  useLayoutEffect(() => {
    if (!wanted || known != null || Platform.OS !== "web" || !box.current) return
    const next = drawnInkEnd(box.current as unknown as InkNode)
    if (next != null && (read == null || Math.abs(read - next) >= 0.25)) setRead(next)
  }, [wanted, known, read, icon])
  const onLayout =
    wanted && known == null && Platform.OS !== "web" ? (event: LayoutChangeEvent) => keep(event.nativeEvent.layout.width / 2) : undefined
  return [known ?? read ?? iconSize / 2, onLayout, box] as const
}

/** A tab's box: a minimized tab's face, a symbol over its label, or a symbol alone (`zoom` times as large in a lens). */
function tabSize(theme: Theme, { circle, collapsed, showLabel }: { circle: boolean; collapsed: boolean; showLabel: boolean }, zoom = 1): ViewStyle {
  const minimizedSize = theme.length("--tab-bar-minimized-size", 48)
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const tabWidth = theme.length("--tab-bar-item-width", 85)
  const tabHeight = theme.length("--tab-bar-item-height", 54)
  return circle
    ? { width: "100%", height: "100%", justifyContent: "center", paddingVertical: 0 }
    : collapsed
      ? { width: minimizedSize - 2 * capsulePadding, height: minimizedSize - 2 * capsulePadding, justifyContent: "center", paddingVertical: 0 }
      : showLabel
        ? { width: tabWidth, height: tabHeight, paddingTop: 6 * zoom, paddingBottom: 7 * zoom }
        : // A symbol alone stands in the middle of its tab (UITabBar with no titles); the badge stays where it was
          { width: tabWidth, height: tabHeight, justifyContent: "center", paddingVertical: 0 }
}

function IOSTab({ value, label, icon, badge, badgeColor, disabled = false, onPress, testID, context, kind = "tab", hideLabel = false }: TabProps) {
  const theme = useTheme()
  const selected = context.value === value
  const circle = kind === "circle"
  const collapsed = context.minimized && !circle
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  // While the selection is lifted or on its way, the selected tab draws in the others' color and the lens's copy of
  // the tabs tints what it covers
  const color = disabled
    ? theme.colors.textDisabled
    : collapsed
      ? context.minimizedColor
      : selected && (circle || !context.engaged)
        ? context.selectedColor
        : theme.color("--tab-bar-item-color")
  const showLabel = !hideLabel && !collapsed && !circle && !context.labelsHidden
  const pillOutset = theme.length("--tab-bar-pill-outset", 6)
  // The pill reaches 6 past a tab and stands 4 inside a circle; a minimized tab has none
  const pill: ViewStyle = circle ? { top: capsulePadding, bottom: capsulePadding, left: capsulePadding, right: capsulePadding } : { top: 0, bottom: 0, left: -pillOutset, right: -pillOutset }
  // A finger on a tab of the capsule lifts the selection (useSelectionLens); a minimized tab and the circle's do not
  const lifts = !circle && !collapsed && !disabled && context.pressIn != null
  return (
    <Pressable
      {...(collapsed ? null : context.keys({ value, disabled }))}
      accessibilityRole="tab"
      accessibilityLabel={tabName(label, badge)}
      accessibilityState={{ selected, disabled }}
      aria-selected={selected}
      disabled={disabled}
      onPress={() => {
        // A browser clicks where a drag of the lens began, after the drag has chosen its tab
        if (!context.dragged?.()) press(context, { value, label, icon, disabled, onPress }, collapsed)
      }}
      onPressIn={lifts ? (event) => context.pressIn?.(value, event) : undefined}
      onPressOut={lifts ? () => context.pressOut?.(value) : undefined}
      testID={testID}
      // A minimized tab takes the touches of its whole 48pt circle, not only its 40pt face
      hitSlop={collapsed ? capsulePadding : undefined}
      // A tab bar's labels keep their size, as UIKit's: a large text size shows the tab in the large content viewer
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={textOf(label) || undefined}
      onLayout={
        // An expanded tab only: a minimized one's 40pt face is not where the pill goes when the bar expands
        !circle && !collapsed && context.onTabLayout
          ? (event: LayoutChangeEvent) => {
              const { y, width, height } = event.nativeEvent.layout
              context.onTabLayout?.(value, { y, width, height })
            }
          : undefined
      }
      style={[styles.iosItem, tabSize(theme, { circle, collapsed, showLabel }), circle ? null : { flexShrink: 1, minWidth: 0 }]}
    >
      {selected && !collapsed && (circle || context.slidingPill !== value) ? <View pointerEvents="none" style={[styles.pill, pill, { backgroundColor: theme.color("--tab-bar-item-background-selected") }]} /> : null}
      <IOSTabFace icon={icon} label={label} badge={badge} badgeColor={badgeColor ?? context.badgeColor} color={color} showLabel={showLabel} collapsed={collapsed} circle={circle} />
    </Pressable>
  )
}

type TabFaceProps = Pick<TabBarItemProps, "icon" | "label" | "badge" | "badgeColor"> & { color: string; showLabel: boolean; collapsed: boolean; circle: boolean }

/** What a tab shows: its symbol, its label under it and its badge; the lens's tinted copy draws the same. */
function IOSTabFace({ icon, label, badge, badgeColor, color, showLabel, collapsed, circle }: TabFaceProps) {
  const theme = useTheme()
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const badgeTop = collapsed ? theme.length("--tab-bar-minimized-badge-top", 2) - capsulePadding : theme.length("--tab-bar-badge-top", 2.33)
  const iconSize = theme.length("--tab-bar-icon-size", 28)
  // iOS 27.2 sets the badge on the drawn symbol's top trailing corner, its start about 2 inside the symbol's ink
  // (measured: heart 2, message bubble 2.67, person and tray 1.67), its top where it was whatever the symbol's height.
  // The tokens place it for a symbol as wide as its 28 box (2.33 inside that box's edge); a narrower drawing takes it
  // in by the room it leaves on that side: the kit's icons by their shape (at the bar's size or their own), any other
  // icon by its drawing read in a browser, else by its own box
  const [inkEnd, onIconLayout, iconBox] = useIconInkEnd(icon, iconSize, hasBadge(badge) && !circle)
  const badgeStart =
    (collapsed ? theme.length("--tab-bar-minimized-badge-start", 9.67) : theme.length("--tab-bar-badge-start", 11.67)) -
    (iconSize / 2 - inkEnd)
  return (
    <>
      <View ref={iconBox} onLayout={onIconLayout} style={[styles.iosIcon, { height: theme.length("--tab-bar-icon-box", 28) }]}>
        <IconDefaultsProvider size={iconSize} color={color}>
          {icon}
        </IconDefaultsProvider>
      </View>
      {showLabel ? (
        <Text
          numberOfLines={1}
          allowFontScaling={false}
          weight="semibold"
          color={color}
          style={{ fontSize: theme.length("--tab-bar-label-font-size", 10), lineHeight: theme.length("--tab-bar-label-line-height", 12), maxWidth: "100%" }}
        >
          {label}
        </Text>
      ) : null}
      {hasBadge(badge) && !circle ? (
        <View pointerEvents="none" style={[styles.iosBadge, iosBadgeStyle(theme, badgeColor), { top: badgeTop, marginLeft: badgeStart }]}>
          {badge === true ? null : (
            <Text color={badgeColor === "accent" ? theme.color("--color-text-accent-solid", "#FFFFFF") : theme.color("--tab-bar-badge-color")} style={iosBadgeText(theme)} numberOfLines={1} allowFontScaling={false}>
              {badge}
            </Text>
          )}
        </View>
      ) : null}
    </>
  )
}

/** The lens the selection lifts into: the slider's held thumb's look. */
const lensLook = (theme: Theme): ViewStyle => {
  const dark = theme.scheme === "dark"
  return {
    backgroundColor: theme.color("--tab-bar-lens-background", dark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.04)"),
    borderColor: theme.color("--tab-bar-lens-rim", dark ? "rgba(255, 255, 255, 0.29)" : "rgba(0, 0, 0, 0.21)"),
    boxShadow: dark
      ? "0 4px 9px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(255, 255, 255, 0.06)"
      : "0 4px 9px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.7), inset 0 -1px 0 rgba(255, 255, 255, 0.5), inset 0 4px 6px rgba(0, 0, 0, 0.04)",
  } as ViewStyle
}

const iosBadgeStyle = (theme: Theme, color: TabBarBadgeColor | undefined): ViewStyle => {
  const size = theme.length("--tab-bar-badge-size", 18)
  return {
    minWidth: size,
    height: size,
    paddingHorizontal: theme.length("--tab-bar-badge-padding-inline", 5),
    borderRadius: size / 2,
    // iOS's own red, or the accent
    backgroundColor: color === "accent" ? theme.color("--color-background-accent-solid") : theme.color("--tab-bar-badge-background"),
  }
}

const iosBadgeText = (theme: Theme) => ({
  fontSize: theme.length("--tab-bar-badge-font-size", 12),
  lineHeight: theme.length("--tab-bar-badge-size", 18),
  textAlign: "center" as const,
  ...theme.font("regular"),
})

/** The 24dp icon's top in an Android tab over a label: the icon and the 16dp label line, 40 together, in the 48dp tab's middle. */
const ANDROID_ICON_TOP = 4

/** A badge grows from nothing about its point and shrinks back into it: 380ms on an ease-out quint. */
const BADGE_SCALE = { duration: 380, easing: curves.easeOutQuint }
/** A new count: the digits that change slide down 0.3 of the text's size (3dp at 10) and cross-fade, in 320ms. */
const COUNT_CHANGE = { duration: 320, easing: curves.easeOutQuint }
const COUNT_SLIDE = 3

/**
 * Android's counter on a tab: a 16dp capsule in the accent, at least 16 wide and 8 wider than its
 * count, its text 10 Medium in white, on the icon's top end corner as Material 3's BadgedBox sets it (Compose): its start
 * 12 in from the 24dp icon's end (the icon's middle), 14 of its height over the icon (2 above its top); a wider one
 * keeps that start and grows toward the end. `true` draws Material's 6dp dot inside that corner, 6 in from the end and
 * level with the icon's top. Either is cut out of the symbol by a 1.33dp ring (here the ring takes the color behind it),
 * and scales in and out about its own middle, staying drawn as it shrinks away.
 */
function AndroidBadge({ badge, ring, color, lower = 0 }: { badge: ReactNode; ring: string | Animated.AnimatedInterpolation<string>; color?: TabBarBadgeColor; lower?: number }) {
  const theme = useTheme()
  const m = theme.material
  const reduced = theme.reducedMotion
  const visible = hasBadge(badge)
  // The badge last shown, drawn while it shrinks away, and whether it is still drawn
  const [last, setLast] = useState<ReactNode>(visible ? badge : null)
  if (visible && badge !== last) setLast(badge)
  const [drawn, setDrawn] = useState(visible)
  if (visible && !drawn) setDrawn(true)
  const [scale] = useState(() => new Animated.Value(visible ? 1 : 0))
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduced) {
      scale.stopAnimation()
      scale.setValue(visible ? 1 : 0)
      return
    }
    const animation = Animated.timing(scale, { toValue: visible ? 1 : 0, ...BADGE_SCALE, useNativeDriver: false })
    animation.start(({ finished }) => {
      if (finished && !visible) setDrawn(false)
    })
    return () => animation.stop()
  }, [visible, reduced, scale])
  if (!drawn || (!visible && reduced)) return null
  const shown = visible ? badge : last
  const dot = shown === true
  return (
    <Animated.View pointerEvents="none" style={[styles.androidBadgeFrame, lower ? { top: ANDROID_ICON_TOP + lower } : null]}>
      <Animated.View style={[dot ? styles.androidDot : styles.androidBadge, { backgroundColor: color === "danger" ? m.error : m.primary, borderColor: ring, transform: [{ scale }] }]}>
        {dot ? null : <BadgeCount value={shown} color={color === "danger" ? m.onError : m.onPrimary} reduced={reduced} />}
      </Animated.View>
    </Animated.View>
  )
}

type CountChange = { from: string; to: string; progress: Animated.Value }

/**
 * The text of an Android badge. When a count changes, the characters it shares with the last one (from either end)
 * stay and the others cross-fade, the old ones sliding down out of the capsule and the new ones down into it.
 */
function BadgeCount({ value, color, reduced }: { value: ReactNode; color: string; reduced: boolean }) {
  const theme = useTheme()
  const text = typeof value === "number" || typeof value === "string" ? String(value) : null
  const [current, setCurrent] = useState(text)
  const [change, setChange] = useState<CountChange | null>(null)
  if (text !== current) {
    setCurrent(text)
    setChange(text != null && current != null && !reduced ? { from: current, to: text, progress: new Animated.Value(0) } : null)
  }
  useEffect(() => {
    if (!change) return
    const animation = Animated.timing(change.progress, { toValue: 1, ...COUNT_CHANGE, useNativeDriver: false })
    animation.start(({ finished }) => {
      if (finished) setChange((now) => (now === change ? null : now))
    })
    return () => animation.stop()
  }, [change])
  const style = [textStyle(theme, { weight: "medium" }), { fontSize: 10, lineHeight: 13, letterSpacing: theme.tracking(10), color }]
  if (!change) {
    return (
      <Text color={color} numberOfLines={1} allowFontScaling={false} style={{ fontSize: 10, lineHeight: 13, ...theme.font("medium") }}>
        {value}
      </Text>
    )
  }
  const { from, to, progress } = change
  const shared = Math.min(from.length, to.length)
  let head = 0
  while (head < shared && from[head] === to[head]) head++
  let tail = 0
  while (tail < shared - head && from[from.length - 1 - tail] === to[to.length - 1 - tail]) tail++
  const leaving = from.slice(head, from.length - tail)
  const coming = to.slice(head, to.length - tail)
  const slide = (fromY: number, toY: number) => ({ transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [fromY, toY] }) }] })
  return (
    <View style={styles.countRow}>
      {head > 0 ? (
        <Animated.Text allowFontScaling={false} style={style}>
          {to.slice(0, head)}
        </Animated.Text>
      ) : null}
      <View>
        <Animated.Text allowFontScaling={false} style={[style, { opacity: progress }, slide(-COUNT_SLIDE, 0)]}>
          {coming}
        </Animated.Text>
        {leaving ? (
          // Centered over the new characters, in a box wide enough that it never wraps
          <View style={styles.countLeaving}>
            <Animated.Text allowFontScaling={false} style={[style, { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }, slide(0, COUNT_SLIDE)]}>
              {leaving}
            </Animated.Text>
          </View>
        ) : null}
      </View>
      {tail > 0 ? (
        <Animated.Text allowFontScaling={false} style={style}>
          {to.slice(to.length - tail)}
        </Animated.Text>
      ) : null}
    </View>
  )
}

/** Android's decelerate ease, 1 - (1 - t)² (DecelerateInterpolator). */
const DECELERATE = curves.decelerate
/** The symbol turns from its outline to its filled look in about 100ms (six frames). */
const ICON_FILL_MS = 100

/**
 * The symbol of an Android tab in a color between `from` and `to` as `shown` runs, drawn again on each step (an icon
 * takes its color as a string), its filled look fading in over its outline as the tab is selected and out as it is
 * left (the thicker strokes cover the outline, so the selected symbol looks filled alone).
 */
function AndroidTabIcon({ icon, shown, selected, from, to }: { icon: ReactNode; shown: Animated.Value; selected: boolean; from: string; to: string }) {
  const theme = useTheme()
  const [amount, setAmount] = useState(selected ? 1 : 0)
  useEffect(() => {
    const id = shown.addListener(({ value }) => setAmount(value))
    return () => shown.removeListener(id)
  }, [shown])
  const [filled] = useState(() => new Animated.Value(selected ? 1 : 0))
  useEffect(() => {
    const animation = Animated.timing(filled, { toValue: selected ? 1 : 0, duration: theme.reducedMotion ? 0 : ICON_FILL_MS, easing: Easing.linear, useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [selected, theme.reducedMotion, filled])
  const color = from === to || amount <= 0 ? from : amount >= 1 ? to : mix(to, from, amount)
  return (
    <View style={styles.androidIconBox}>
      <IconDefaultsProvider size={24} color={color}>
        {icon}
      </IconDefaultsProvider>
      <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { opacity: filled }]}>
        <IconDefaultsProvider size={24} color={color} weight="semibold">
          {icon}
        </IconDefaultsProvider>
      </Animated.View>
    </View>
  )
}

/**
 * A destination of the Android tab bar: its 24dp symbol over its label (Medium 12, ExtraBold
 * when selected) in a 48dp pill of the width the bar gives it. Selected, the symbol takes the accent and the label its
 * darker text, both blending there with the tab's own pill of the accent at 9%, which fades in and grows from 0.6
 * over 320ms, decelerating. No ripple on a press, as the Android tab bar draws none.
 */
function AndroidTab({
  value,
  label,
  icon,
  badge,
  badgeColor,
  disabled = false,
  onPress,
  testID,
  context,
  width,
  fontSize,
}: TabProps & { width: number | undefined; fontSize: number }) {
  const theme = useTheme()
  const m = theme.material
  const selected = context.value === value
  const [shown] = useState(() => new Animated.Value(selected ? 1 : 0))
  useEffect(() => {
    Animated.timing(shown, { toValue: selected ? 1 : 0, duration: theme.reducedMotion ? 0 : 320, easing: DECELERATE, useNativeDriver: false }).start()
  }, [selected, shown, theme.reducedMotion])
  // The selected label is a little darker than its symbol in light (#0D7FCF under #1A91E6), the same in dark mode; a
  // disabled tab keeps the ink at 38%
  const off = withAlpha(m.onSurface, 0.38)
  const iconTo = disabled ? off : m.primary
  const iconFrom = disabled ? off : m.onSurface
  const text = disabled ? off : shown.interpolate({ inputRange: [0, 1], outputRange: [m.onSurface, theme.scheme === "dark" ? m.primary : theme.colors.textAccent] })
  const card = barSurface(m, theme.scheme)
  const showLabel = !context.labelsHidden
  return (
    <Pressable
      {...context.keys({ value, disabled })}
      accessibilityRole="tab"
      accessibilityLabel={tabName(label, badge)}
      accessibilityState={{ selected, disabled }}
      aria-selected={selected}
      disabled={disabled}
      onPress={() => press(context, { value, label, icon, disabled, onPress }, false)}
      testID={testID}
      // The 48dp pill takes the touches of the capsule's 56dp height
      hitSlop={{ top: 4, bottom: 4 }}
      style={[styles.androidTab, width != null ? { width } : { paddingHorizontal: 16 }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.androidPill,
          {
            backgroundColor: withAlpha(m.primary, 0.09),
            opacity: shown.interpolate({ inputRange: [0, 1], outputRange: [0, 1], easing: DECELERATE }),
            transform: [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
          },
        ]}
      />
      <AndroidTabIcon icon={icon} shown={shown} selected={selected} from={iconFrom} to={iconTo} />
      {/* An Animated text, so its color can blend: the face, size and tracking of the kit's Text */}
      {showLabel ? (
        <Animated.Text
          numberOfLines={1}
          style={[textStyle(theme, { weight: selected ? "bold" : "medium" }), { fontSize, lineHeight: 16, letterSpacing: theme.tracking(fontSize), maxWidth: "100%", color: text }]}
        >
          {label}
        </Animated.Text>
      ) : null}
      {/* The ring takes the pill's color as the pill fades in under it; with no label the badge keeps to the symbol,
          which stands 8 lower, in the pill's middle, as Material's badge stays on its icon */}
      <AndroidBadge badge={badge} color={badgeColor ?? context.badgeColor} lower={showLabel ? 0 : 8} ring={shown.interpolate({ inputRange: [0, 1], outputRange: [card, mix(m.primary, card, 0.09)], easing: DECELERATE })} />
    </Pressable>
  )
}

/**
 * The search or prominent tab of the bar, a 56dp circle of its own beside the capsule (ours: the Android bar has
 * none): in the capsule's glass for search, in the accent for the prominent one.
 */
function AndroidCircle({ value, label, icon, disabled = false, onPress, testID, context, accent, glass }: TabProps & { accent: boolean; glass: ViewStyle }) {
  const theme = useTheme()
  const m = theme.material
  const selected = context.value === value
  const [pressed, setPressed] = useState(false)
  const color = disabled ? withAlpha(m.onSurface, 0.38) : accent ? m.onPrimary : selected ? m.primary : m.onSurface
  return (
    <Pressable
      {...context.keys({ value, disabled })}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      aria-selected={selected}
      disabled={disabled}
      onPress={() => press(context, { value, label, icon, disabled, onPress }, false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      testID={testID}
      style={[styles.androidCircle, accent && !disabled ? { backgroundColor: m.primary, boxShadow: glass.boxShadow } : glass]}
    >
      {pressed && !disabled ? <View pointerEvents="none" style={[styles.androidCircleLayer, { backgroundColor: withAlpha(color, stateLayer.pressed) }]} /> : null}
      <IconDefaultsProvider size={24} color={color} weight={selected ? "semibold" : undefined}>
        {icon}
      </IconDefaultsProvider>
    </Pressable>
  )
}

/**
 * Android's widths of its tabs: each its label and room on either side, 16 a side at 12sp, else 8,
 * else 4 at 10sp, the first that fits the room; then the tabs grow together to fill 320dp (or the room, if less), the
 * tabs wider than an even share keeping their width, or shrink together to fit. `labels` are the widths at 12sp.
 */
function androidTabWidths(labels: number[], room: number): { fontSize: number; widths: number[] } {
  const passes = [
    { fontSize: 12, pad: 16 },
    { fontSize: 12, pad: 8 },
    { fontSize: 10, pad: 4 },
  ]
  const sized = (pass: (typeof passes)[number]) => labels.map((width) => (width * pass.fontSize) / 12 + 2 * pass.pad)
  const pass = passes.find((each) => sized(each).reduce((sum, width) => sum + width, 0) <= room) ?? passes[passes.length - 1]
  const widths = sized(pass)
  const share = room / Math.max(1, labels.length)
  const grows = widths.some((width) => width <= share) ? widths.map((width) => (width > share ? 0 : 1)) : widths.map(() => 1)
  const total = widths.reduce((sum, width) => sum + width, 0)
  const least = Math.min(320, room)
  const weight = grows.reduce((sum, each) => sum + each, 0)
  const out =
    total > room ? widths.map((width) => (width * room) / total) : total < least ? widths.map((width, index) => width + ((least - total) / weight) * grows[index]) : widths
  return { fontSize: pass.fontSize, widths: out.map(Math.round) }
}

/** The room on either side of the Android capsule and the gap to the circle beside it. */
const ANDROID_SIDE = 12
const ANDROID_GAP = 8

/**
 * The Android tab bar: the tabs in a 56dp capsule of see-through glass centered 8dp over
 * the gesture bar, at least 320dp of tabs wide, the selected one on its own pill of the accent at 9%; our search or
 * prominent tab in a 56dp circle beside it, an accessory in a capsule above. Its background as the Toolbar's: `soft`
 * the screen's color fading in over the content under the bar.
 */
function AndroidBar({
  context,
  tabs,
  circle,
  accent,
  accessory,
  background,
  scrolled,
  canvasColor,
  safeArea,
  ariaLabel,
  rest,
  style,
}: {
  context: TabBarContextValue
  tabs: TabBarItemProps[]
  circle: TabBarItemProps | undefined
  accent: boolean
  accessory: ReactNode
  background: TabBarBackground
  scrolled: boolean
  canvasColor: string | undefined
  safeArea: boolean
  ariaLabel: string
  rest: ViewProps
  style: StyleProp<ViewStyle>
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const m = theme.material
  const [width, setWidth] = useState(0)
  // The accessory's capsule (56) and its gap over the tabs (8), tokens a screen reads to know how much higher the bar
  // stands: the capsule is that high whatever it holds, as iOS's is, so the bar stands where useTabBarMetrics tells
  const accessoryHeight = theme.length("--tab-bar-accessory-height-android", ANDROID_ACCESSORY.height)
  const accessoryGap = theme.length("--tab-bar-accessory-gap-android", ANDROID_ACCESSORY.gap)
  const [labels, setLabels] = useState<Record<string, number>>({})
  // The room for the tabs: the bar less its sides, the circle beside the capsule and the capsule's 4dp padding
  const sideInsets = safeArea ? insets.left + insets.right : 0
  const room = width - 2 * ANDROID_SIDE - sideInsets - (circle ? 56 + ANDROID_GAP : 0) - 8
  // Symbols alone: the tabs share the room evenly, as they would with labels of no width
  const hidden = context.labelsHidden
  const measured = width > 0 && (hidden || tabs.every((tab) => labels[tab.value] != null))
  const layout = measured ? androidTabWidths(tabs.map((tab) => (hidden ? 0 : (labels[tab.value] ?? 0))), room) : null
  const onLabel = useCallback((value: string, next: number) => setLabels((prev) => (prev[value] === next ? prev : { ...prev, [value]: next })), [])
  const canvas = canvasColor ?? theme.colors.background
  const glass = useAndroidGlass("tabs", canvas)
  const veil = withAlpha(canvas, parseFloat(String(theme.token("--page-bar-veil-opacity") ?? "55")) / 100)
  // Android's fade under its tabs, from the bar's top (8 above the capsule): the
  // screen's color fading in over 60dp in four even steps, then at 81% down to the edge; the other backgrounds show
  // once content is under the bar
  const backdrop =
    background === "soft" || background === "fade" ? (
      <SoftBottomEdge fill={withAlpha(canvas, ANDROID_FADE_ALPHA)} top={60} tail={60} blur={0} stops={ANDROID_FADE_STOPS} />
    ) : background === "hard" ? (
      <BarBackdrop fill={canvas} line={scrolled ? m.outlineVariant : undefined} edge="top" />
    ) : background === "glass" && scrolled ? (
      <BarBackdrop fill={veil} blur={glassBarBlur(theme)} line={m.outlineVariant} edge="top" />
    ) : null
  return (
    <View
      {...rest}
      // Around the capsule the content shows and takes touches
      pointerEvents="box-none"
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.androidBar,
        { gap: accessoryGap, paddingBottom: 8 + (safeArea ? insets.bottom : 0) },
        physicalPadding(ANDROID_SIDE + (safeArea ? insets.left : 0), ANDROID_SIDE + (safeArea ? insets.right : 0)),
        style,
      ]}
    >
      {backdrop}
      {/* The labels' own widths at 12sp, out of sight, for the widths of the tabs */}
      {hidden ? null : (
        <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.measureBox}>
          <View style={styles.measureRow}>
            {tabs.map((tab) => (
              <View key={tab.value} onLayout={(event: LayoutChangeEvent) => onLabel(tab.value, event.nativeEvent.layout.width)}>
                <Text numberOfLines={1} weight="medium" style={{ fontSize: 12, lineHeight: 16 }}>
                  {tab.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
      {accessory ? <View style={[styles.androidAccessory, { height: accessoryHeight, borderRadius: accessoryHeight / 2 }, glass]}>{accessory}</View> : null}
      <View accessibilityRole="tablist" aria-label={ariaLabel} pointerEvents="box-none" style={styles.androidRow}>
        <View style={[styles.androidCapsule, glass]}>
          {tabs.map((tab, index) => (
            <AndroidTab key={tab.value} {...tab} context={context} width={layout?.widths[index]} fontSize={layout?.fontSize ?? 12} />
          ))}
        </View>
        {circle ? <AndroidCircle {...circle} context={context} accent={accent} glass={glass} /> : null}
      </View>
    </View>
  )
}

/** The tabs of a TabBar, without the circles; fragments opened. */
const items = (children: ReactNode) => childrenOfType<TabBarItemProps>(children, TabBarItem)

/** A spring by its response (seconds) and damping ratio, as SwiftUI and UIKit give theirs. */
const springOf = (response: number, damping: number) => ({ stiffness: ((2 * Math.PI) / response) ** 2, damping: 2 * damping * ((2 * Math.PI) / response), mass: 1 })

/**
 * iOS 27.2's tab bar under a finger, measured frame by frame on the simulator (a three-tab bar on a 402pt phone; owner
 * 01.12: «если зажать и перемещать селектор — он становится крупнее и прозрачным», «и эффект переключения табов»).
 * A press on a tab of the capsule lifts the selection into a clear glass lens 19pt wider and 18 taller than its pill
 * (a spring of 0.21s, no bounce) and grows the whole capsule, its tabs with it, by 5% (0.32s, damping 0.58: a 10%
 * overshoot); let go, the lens is back in about 110ms (0.12s, no bounce) and the capsule in 0.375s (damping 0.6, a
 * slight undershoot).
 * The lens makes for the pressed tab as it lifts, its leading edge ahead (0.30s) and its trailing one behind (0.36s,
 * both damping 0.9; 0.33s for its middle, as a tap's slide measures), so it stretches on its way. A drag past 6pt
 * carries it with the finger from the pressed tab's middle, as far as the finger goes and 6 past the last tabs'
 * middles (0.15s, damping 0.85), flattening it by up to 6pt at speed (4.6 at 166pt/s), which it gives back with a
 * swell as it stops. What lies under the lens takes the selected color, and shows 13% larger through its glass (the
 * tab's heart 70pt across at rest, 83 lifted: 5% the capsule's growth, 13% the lens), its rim, about 10pt, drawing in
 * what lies just past it, squeezed, and splitting its colors into a thin rainbow (a browser's SVG filter: `bezel`,
 * `thickness`, `dispersion`; a phone's strips: LENS_RIM). Let go within 55pt of where it came down, the tab under the
 * lens is selected, and the lens settles on it.
 */
const LENS = { growX: 19, growY: 18, scale: 0.05, magnify: 1.13, bezel: 8, thickness: 12, dispersion: 0.12, slop: 6, past: 6, squashPerSpeed: 0.028, squashMax: 6, near: 55, still: 60 }
/** The lifted lens's glass comes in once it is up, and goes as it lets go (ms). */
const LENS_GLASS_IN = 100
const LENS_GLASS_OUT = 80
const LIFT_SPRING = springOf(0.21, 1)
const DROP_SPRING = springOf(0.12, 1)
const PRESS_SPRING = springOf(0.32, 0.58)
const LET_GO_SPRING = springOf(0.375, 0.6)
const LEAD_SPRING = springOf(0.3, 0.9)
const TRAIL_SPRING = springOf(0.36, 0.9)
const FOLLOW_SPRING = springOf(0.15, 0.85)
const SQUASH_SPRING = springOf(0.25, 0.35)
type LensSpring = ReturnType<typeof springOf>

/**
 * A phone's lens, which reads nothing under it: the tabs it covers drawn again inside it, cut to its shape, while the
 * tabs themselves are hidden and drawn again round it, cut away there (masks: @react-native-masked-view/masked-view).
 * It draws them in upright strips, each its own stretch of them: its middle 13% larger about its middle, and toward
 * each end, over its 10pt rim (iOS 27.2's bezel), ever narrower, down to a third at the edge, so the rim draws in what
 * lies past it, squeezed (4pt of it), and meets the bar round it (a curve through the strips' edges, with no step from
 * one to the next). All draw the tabs at the middle's size, as iOS shows a view scaled up by a transform from a
 * coarser raster.
 */
const LENS_RIM = 10
/** How much of what lies past its edge a lifted lens's rim draws in (pt). */
const LENS_RIM_REACH = 4
/** The strips of each end of a phone's lens. */
const LENS_RIM_STRIPS = 4
/** Each strip reaches this far under the next (pt), past its own stretch, so no hairline of what is under shows between them. */
const LENS_STRIP_OVERLAP = 0.5
/** Past the lens, the mask that cuts it out of the tabs reaches this far (more than any capsule is wide). */
const LENS_HOLE_REACH = 600

/** A tab of the capsule laid out: its place from the capsule's start, and its pill's edges (6 past it). */
type TabBox = { value: string; disabled: boolean; x: number; y: number; width: number; height: number; left: number; right: number }

function placeTabs(tabs: TabBarItemProps[], frames: Record<string, TabFrame>, inline: number, outset: number, block = 0): TabBox[] {
  let x = inline
  return tabs.map((tab) => {
    const { y: top, width, height } = frames[tab.value]
    // A tab in the lens's mask reports its top from the mask, inside the capsule's padding
    const y = top + block
    const box = { value: tab.value, disabled: !!tab.disabled, x, y, width, height, left: x - outset, right: x + width + outset }
    x += width
    return box
  })
}

const middleOf = (box: { left: number; right: number }) => (box.left + box.right) / 2

/** A copy the lens draws of what is under it: seen, never read (the tabs themselves are). */
const COPY = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants", "aria-hidden": true } as const

/**
 * A tab's symbol in a copy `zoom` times as large: a kit icon takes the zoomed theme's size, or its own size `zoom` times;
 * any other drawing is scaled as a whole.
 */
function zoomedIcon(icon: ReactNode, zoom: number): ReactNode {
  if (zoom === 1 || !isValidElement(icon)) return icon
  if (typeof (icon.type as { iconName?: unknown }).iconName === "string") {
    const size = (icon.props as { size?: unknown }).size
    return typeof size === "number" ? cloneElement(icon as ReactElement<{ size?: number }>, { size: size * zoom }) : icon
  }
  return <View style={{ transform: [{ scale: zoom }] }}>{icon}</View>
}

type LensPlace = Omit<ReturnType<typeof useSelectionLens>["place"], "back" | "rest" | "scale">

/** The mask of the tabs round a lifted lens: all of the capsule but where the lens stands. */
function LensHole({ place }: { place: LensPlace }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.hole,
          {
            start: Animated.add(place.start, -LENS_HOLE_REACH),
            top: Animated.add(place.top, -LENS_HOLE_REACH),
            width: Animated.add(place.width, 2 * LENS_HOLE_REACH),
            height: Animated.add(place.height, 2 * LENS_HOLE_REACH),
          },
        ]}
      />
    </View>
  )
}

/** A finger on the capsule: where it came down, the pressed tab's middle and half its pill, how fast it moves. */
type Hold = { value: string; anchor: number; half: number; x: number; y: number; rtl: boolean; dragging: boolean; lastX: number; lastTime: number; speed: number; still?: ReturnType<typeof setTimeout> }

/**
 * The selection of an iOS capsule (LENS): its pill's edges, which slide it between the tabs and stretch it on its way,
 * its lift into a lens, the capsule's growth under a finger and the lens's flattening at speed; the press, the drag
 * and the letting go that drive them.
 */
function useSelectionLens({ boxes, pill, reducedMotion, release }: { boxes?: TabBox[]; pill?: TabBox; reducedMotion: boolean; release: (box: TabBox) => void }) {
  const [left] = useState(() => new Animated.Value(0))
  const [right] = useState(() => new Animated.Value(0))
  const [lift] = useState(() => new Animated.Value(0))
  const [grow] = useState(() => new Animated.Value(0))
  const [squash] = useState(() => new Animated.Value(0))
  const [top] = useState(() => new Animated.Value(0))
  const [height] = useState(() => new Animated.Value(0))
  // The lens's glass (the web's bend and magnification), shown once the lens is up
  const [clear] = useState(() => new Animated.Value(0))
  // The selection's place in the capsule: the pill between its edges, lifted into the lens (growX wider, growY taller,
  // about its middle), flattened at speed; the pill at rest fades as it lifts, the capsule grows
  const [place] = useState(() => {
    const start = Animated.subtract(left, Animated.multiply(lift, LENS.growX / 2))
    const placeTop = Animated.add(Animated.subtract(top, Animated.multiply(lift, LENS.growY / 2)), Animated.multiply(squash, 0.5))
    return {
      start,
      // Never narrower than nothing, whatever the edges do on their springs
      width: Animated.add(Animated.subtract(right, left).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: "clamp" }), Animated.multiply(lift, LENS.growX)),
      top: placeTop,
      height: Animated.subtract(Animated.add(height, Animated.multiply(lift, LENS.growY)), squash),
      /** Back from the lens's place to the capsule's start and top, for what it shows of the capsule. */
      back: { start: Animated.multiply(start, -1), top: Animated.multiply(placeTop, -1) },
      rest: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + LENS.scale] }),
    }
  })
  // A phone's lens in strips (LENS_RIM): where each starts in the lens and the stretch of the capsule it shows, from the
  // lens's start (σ, a curve: the middle's magnification, m, at the rim's inner edge, bending to `reach` past the edge),
  // how much it narrows what it shows, and how much taller it draws it about the lens's middle
  const [strips] = useState(() => {
    const zoom = LENS.magnify
    const m = lift.interpolate({ inputRange: [0, 1], outputRange: [1, zoom] })
    const shrink = Animated.divide(1, m)
    const half = Animated.multiply(place.width, 0.5)
    // How far out the middle pushes what is at the rim's inner edge: the rim takes it back, and `reach` with it
    const pushed = Animated.multiply(half, Animated.subtract(1, shrink))
    const inner = Animated.add(pushed, Animated.multiply(shrink, LENS_RIM))
    const bend = Animated.multiply(Animated.add(Animated.multiply(lift, LENS_RIM_REACH), pushed), -1 / (LENS_RIM * LENS_RIM))
    const at = (x: number) => Animated.add(Animated.add(inner, Animated.multiply(shrink, x - LENS_RIM)), Animated.multiply(bend, (x - LENS_RIM) ** 2))
    const width = LENS_RIM / LENS_RIM_STRIPS
    const rim = Array.from({ length: LENS_RIM_STRIPS }, (_, index) => {
      const from = at(index * width)
      const to = at((index + 1) * width)
      return { inset: index * width, width, from, to, scaleX: Animated.divide(width / zoom, Animated.subtract(to, from)) }
    })
    // Each strip shows the tabs from the capsule's start, its own stretch of them at its start edge
    const faces = (node: Animated.AnimatedNode) => Animated.multiply(Animated.add(place.start, node), -zoom)
    return {
      // Each reaches past its far edge, under the next, its start edge where its stretch begins
      strips: [
        ...rim.map((strip) => ({ place: { start: strip.inset, width: strip.width + LENS_STRIP_OVERLAP }, start: faces(strip.from), scaleX: strip.scaleX })),
        { place: { start: LENS_RIM, end: LENS_RIM - LENS_STRIP_OVERLAP }, start: faces(inner), scaleX: Animated.divide(m, zoom) },
        // The far end mirrors the near one about the lens's middle
        ...rim
          .map((strip) => ({ place: { end: strip.inset - LENS_STRIP_OVERLAP, width: strip.width + LENS_STRIP_OVERLAP }, start: faces(Animated.subtract(place.width, strip.to)), scaleX: strip.scaleX }))
          .reverse(),
      ],
      top: Animated.multiply(Animated.subtract(1, m), Animated.multiply(place.height, 0.5)),
      facesTop: Animated.multiply(place.top, -zoom),
      scaleY: Animated.divide(m, zoom),
    }
  })
  const [engaged, setEngaged] = useState(false)
  // Whether the lens's glass is in, from its fading in till it has faded out: a backdrop's filter costs while it stands
  const [glassy, setGlassy] = useState(false)
  const [settled, setSettled] = useState(0)
  const shown = useRef(false)
  const aim = useRef<number | null>(null)
  const hold = useRef<Hold | null>(null)
  // The pill slides to its place after a hold, and clears the lens's engagement once there
  const sliding = useRef(false)
  // A drag let go: the click a browser sends after it (on the tab where it began) is no tap
  const dropped = useRef(false)
  const latest = useRef({ boxes, release, reducedMotion })
  latest.current = { boxes, release, reducedMotion }
  const spring = (value: Animated.Value, toValue: number, config: LensSpring) => Animated.spring(value, { toValue, ...config, useNativeDriver: false })
  // The edges make for their place, the leading one ahead and the trailing one behind (a drag's follow, together)
  const go = (from: number, to: number, follow: boolean, done?: () => void) => {
    const middle = (from + to) / 2
    const forward = aim.current == null || middle >= aim.current
    aim.current = middle
    if (latest.current.reducedMotion) {
      left.setValue(from)
      right.setValue(to)
      done?.()
      return
    }
    const lead = follow ? FOLLOW_SPRING : LEAD_SPRING
    const trail = follow ? FOLLOW_SPRING : TRAIL_SPRING
    // Each edge on a spring of its own, which takes over the last one's speed: not Animated.parallel, whose stop of an
    // edge stops the other with `stopAnimation`, so that edge would start each move of a finger from rest, lag behind
    // the first and stretch, squeeze or turn the lens inside out
    let moving = 2
    const end = ({ finished }: { finished: boolean }) => {
      moving -= 1
      if (finished && moving === 0) done?.()
    }
    spring(left, from, forward ? trail : lead).start(end)
    spring(right, to, forward ? lead : trail).start(end)
  }
  const pillLeft = pill?.left
  const pillRight = pill?.right
  // The lens's height and top are the tabs' (the circle's selection leaves the capsule no pill, and a press lifts one)
  const row = pill ?? boxes?.[0]
  const pillTop = row?.y
  const pillHeight = row?.height
  useLayoutEffect(() => {
    if (pillTop != null) top.setValue(pillTop)
    if (pillHeight != null) height.setValue(pillHeight)
  }, [pillTop, pillHeight, top, height])
  // The pill goes where the selected tab is: in place the first time, else sliding there, unless a finger holds it
  useLayoutEffect(() => {
    if (pillLeft == null || pillRight == null) {
      shown.current = false
      return
    }
    if (hold.current) return
    if (!shown.current) {
      left.setValue(pillLeft)
      right.setValue(pillRight)
      aim.current = (pillLeft + pillRight) / 2
      shown.current = true
      return
    }
    if (aim.current != null && Math.abs(aim.current - (pillLeft + pillRight) / 2) > 0.5) setEngaged(true)
    sliding.current = true
    go(pillLeft, pillRight, false, () => {
      sliding.current = false
      if (!hold.current) setEngaged(false)
    })
    // `go` reads the latest refs; the effect runs when the place changes or a hold lets go
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillLeft, pillRight, settled])
  useEffect(() => () => clearTimeout(hold.current?.still), [])
  const letGo = () => {
    clearTimeout(hold.current?.still)
    hold.current = null
    Animated.timing(clear, { toValue: 0, duration: LENS_GLASS_OUT, useNativeDriver: false }).start(({ finished }) => {
      if (finished && !hold.current) setGlassy(false)
    })
    // Down again, the lens is done unless the pill slides on (no pill in the capsule, or one placed as it appears)
    spring(lift, 0, DROP_SPRING).start(({ finished }) => {
      if (finished && !hold.current && !sliding.current) setEngaged(false)
    })
    spring(grow, 0, LET_GO_SPRING).start()
    spring(squash, 0, SQUASH_SPRING).start()
    setSettled((count) => count + 1)
  }
  const pressIn = (value: string, event: GestureResponderEvent) => {
    const box = latest.current.boxes?.find((tab) => tab.value === value)
    if (!box || latest.current.reducedMotion) return
    const { pageX, pageY, timestamp } = event.nativeEvent
    const rtl = isRTL(event.currentTarget)
    dropped.current = false
    // With no pill in the capsule (the circle's tab is selected), the lens lifts from the pressed tab
    if (!shown.current) {
      left.setValue(box.left)
      right.setValue(box.right)
      aim.current = middleOf(box)
    }
    const held: Hold = { value, anchor: middleOf(box), half: (box.right - box.left) / 2, x: pageX, y: pageY, rtl, dragging: false, lastX: pageX, lastTime: timestamp || Date.now(), speed: 0 }
    hold.current = held
    setEngaged(true)
    // Its glass is drawn for the lifted size, so it comes in once the lens is up and still held
    spring(lift, 1, LIFT_SPRING).start(({ finished }) => {
      if (!finished || hold.current !== held) return
      setGlassy(true)
      Animated.timing(clear, { toValue: 1, duration: LENS_GLASS_IN, useNativeDriver: false }).start()
    })
    spring(grow, 1, PRESS_SPRING).start()
    go(box.left, box.right, false)
  }
  const pressOut = (value: string) => {
    const held = hold.current
    // A short press's press out comes late (130ms), maybe after another tab's press: that hold is not its own
    if (!held || held.value !== value || held.dragging) return
    // The tab's press comes after its press out (on the web, with the click after it): the tab is selected by then
    setTimeout(() => {
      if (hold.current === held) letGo()
    }, 0)
  }
  // Where the lens's middle is for a finger at pageX: from the pressed tab's middle, as far as the finger has gone
  const middleAt = (held: Hold, pageX: number) => {
    const all = latest.current.boxes ?? []
    const moved = (pageX - held.x) * (held.rtl ? -1 : 1)
    if (!all.length) return held.anchor + moved
    return Math.min(middleOf(all[all.length - 1]) + LENS.past, Math.max(middleOf(all[0]) - LENS.past, held.anchor + moved))
  }
  const follow = (event: GestureResponderEvent) => {
    const held = hold.current
    if (!held) return
    const { pageX, timestamp } = event.nativeEvent
    const middle = middleAt(held, pageX)
    go(middle - held.half, middle + held.half, true)
    const now = timestamp || Date.now()
    const speed = Math.abs(pageX - held.lastX) / (Math.max(1, now - held.lastTime) / 1000)
    held.speed = held.speed * 0.6 + speed * 0.4
    held.lastX = pageX
    held.lastTime = now
    spring(squash, Math.min(LENS.squashMax, held.speed * LENS.squashPerSpeed), SQUASH_SPRING).start()
    // A finger that stops sends nothing: the lens gives its flattening back once none comes
    clearTimeout(held.still)
    held.still = setTimeout(() => {
      held.speed = 0
      spring(squash, 0, SQUASH_SPRING).start()
    }, LENS.still)
  }
  const drop = (event: GestureResponderEvent, released: boolean) => {
    const held = hold.current
    if (!held) return
    const all = latest.current.boxes ?? []
    if (released && all.length && Math.abs(event.nativeEvent.pageY - held.y) <= LENS.near) {
      const middle = middleAt(held, event.nativeEvent.pageX)
      const target = all.filter((box) => !box.disabled).sort((a, b) => Math.abs(middleOf(a) - middle) - Math.abs(middleOf(b) - middle))[0]
      if (target) latest.current.release(target)
    }
    dropped.current = true
    setTimeout(() => {
      dropped.current = false
    }, 0)
    letGo()
  }
  const dragged = () => dropped.current
  // The capsule takes the touch from the tab once the finger has moved past the slop along it
  const responder = {
    onMoveShouldSetResponderCapture: (event: GestureResponderEvent) => {
      const held = hold.current
      if (!held || held.dragging || Math.abs(event.nativeEvent.pageX - held.x) <= LENS.slop) return false
      held.dragging = true
      return true
    },
    onResponderTerminationRequest: () => false,
    onResponderMove: follow,
    onResponderRelease: (event: GestureResponderEvent) => drop(event, true),
    onResponderTerminate: (event: GestureResponderEvent) => drop(event, false),
  }
  return { place, lift, clear, glassy, strips, engaged, pressIn, pressOut, dragged, responder }
}

/**
 * The tab bar of a phone screen: on iOS 26 two to five tabs, each a symbol over a label, in a floating glass capsule,
 * the selected one on a pill, with an optional search or prominent tab in a circle of its own and a bottom accessory,
 * after the Plex UI phone layer (`--tab-bar-*`). On Android the tabs stand in a capsule of see-through glass,
 * each a symbol over a label, the selected one on its own pill of the accent, the search or prominent tab in a circle
 * beside it.
 * Props follow @plexui/ui.
 */
function TabBarRoot({
  value: valueProp,
  defaultValue,
  onValueChange,
  search,
  prominent,
  minimized: minimizedProp,
  defaultMinimized = false,
  onMinimizedChange,
  background = "soft",
  scrolled = false,
  canvasColor,
  accessory,
  safeArea = true,
  badgeColor,
  labels = "visible",
  selectionColor,
  "aria-label": ariaLabel = "Tabs",
  children,
  style,
  ...rest
}: TabBarProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const tabs = items(children)
  const [ownValue, setOwnValue] = useState(defaultValue ?? tabs[0]?.props.value)
  const value = valueProp ?? ownValue
  const [ownMinimized, setOwnMinimized] = useState(defaultMinimized)
  // The Android bar has no minimized state
  const minimized = theme.isIOS && (minimizedProp ?? ownMinimized)
  const select = (next: string) => {
    if (valueProp === undefined) setOwnValue(next)
    onValueChange?.(next)
  }
  const expand = () => {
    if (minimizedProp === undefined) setOwnMinimized(false)
    onMinimizedChange?.(false)
  }
  const searchTab: TabBarItemProps | undefined = search ? { value: search.value, label: search.label ?? "Search", icon: <SearchLg /> } : undefined
  const prominentTab: TabBarItemProps | undefined = prominent ? { value: prominent.value, label: prominent.label, icon: prominent.icon } : undefined
  // The prominent tab takes the circle of the search tab, and search joins the capsule as its last tab
  const circle = prominentTab ?? searchTab
  const capsuleTabs: TabBarItemProps[] = [...tabs.map((tab) => tab.props), ...(prominentTab && searchTab ? [searchTab] : [])]
  const shown = minimized ? capsuleTabs.filter((tab) => tab.value === value).slice(0, 1) : capsuleTabs
  const visible = shown.length ? shown : capsuleTabs.slice(0, 1)
  const reachable = [...visible, ...(circle ? [circle] : [])]
  const keys = useTabKeys(reachable, value, select)
  // iOS 26 slides the selection to the new tab: one pill in the capsule, under the tabs, moving from tab to tab
  const [frames, setFrames] = useState<Record<string, TabFrame>>({})
  const onTabLayout = useCallback((tab: string, next: TabFrame) => {
    setFrames((current) => {
      const prev = current[tab]
      return prev && prev.y === next.y && prev.width === next.width && prev.height === next.height ? current : { ...current, [tab]: next }
    })
  }, [])
  // The tabs' places from the start of the capsule: its padding and the widths of the tabs before each, in their order
  // (a reorder moves them with no resize to report; the start edge, so a right-to-left bar mirrors them as its tabs)
  const capsuleInline = theme.length("--tab-bar-capsule-padding-inline", 10)
  // A phone's lens hides the tabs while it is up and draws them again round it (a mask), so they stand in a row of
  // their own inside the capsule's padding
  const masking = theme.isIOS && !minimized ? maskedViewModule() : null
  const maskTop = masking ? theme.length("--tab-bar-capsule-padding-block", 4) : 0
  const pillOutset = theme.length("--tab-bar-pill-outset", 6)
  const boxes =
    theme.isIOS && !minimized && visible.length && visible.every((tab) => frames[tab.value] != null)
      ? placeTabs(visible, frames, capsuleInline, pillOutset, maskTop)
      : undefined
  const pillBox = value != null ? boxes?.find((box) => box.value === value) : undefined
  // The selected tab's color: the ink by default (a bar tinted `.primary`), or the accent
  const tone = selectionColor ?? theme.selectionColor
  const selectedColor = tone === "accent" ? theme.colors.accent : theme.color("--tab-bar-item-color-selected")
  const minimizedColor = tone === "accent" ? theme.colors.accent : theme.color("--tab-bar-item-color-minimized")
  // The lens tints what it passes over only when the selected tab's color is not the others'
  const tinted = selectedColor !== theme.color("--tab-bar-item-color")
  const lens = useSelectionLens({
    boxes,
    pill: pillBox,
    reducedMotion: theme.reducedMotion,
    // A drag let go over a tab selects it, as a tap on it does
    release: (box) => {
      const tab = visible.find((each) => each.value === box.value)
      if (tab) press(context, tab, false)
    },
  })
  const context: TabBarContextValue = {
    value,
    labelsHidden: labels === "hidden",
    badgeColor,
    minimized,
    select,
    expand,
    keys,
    onTabLayout: theme.isIOS ? onTabLayout : undefined,
    slidingPill: pillBox ? value : undefined,
    selectedColor,
    minimizedColor,
    engaged: lens.engaged,
    pressIn: boxes ? lens.pressIn : undefined,
    pressOut: boxes ? lens.pressOut : undefined,
    dragged: boxes ? lens.dragged : undefined,
  }
  // The web's selected pill in the dark is a shade of the glass, deeper at its top and lifting toward its bottom, as
  // iOS 26 draws it; a brand that sets the pill's token keeps its color
  const overrides = useThemeOverrides()
  const webPill: ViewStyle =
    Platform.OS === "web" && theme.scheme === "dark" && overrides?.["--tab-bar-item-background-selected"] == null
      ? ({ backgroundColor: "transparent", backgroundImage: "linear-gradient(to bottom, rgb(0 0 0 / 22%), rgb(255 255 255 / 8%))" } as ViewStyle)
      : { backgroundColor: theme.color("--tab-bar-item-background-selected") }
  const { back: lensBack, rest: restOpacity, scale: capsuleScale, ...place } = lens.place
  // The web's lens bends and magnifies what is under it where the browser takes an SVG filter as a backdrop's (the
  // capsule's own refraction token turns it off)
  const lensBox = pillBox ?? boxes?.[0]
  const lensGlass =
    Platform.OS === "web" && lensBox && refractsBackdrop() && theme.token(REFRACTION_TOKEN) !== "none"
      ? refractionFilter(lensBox.right - lensBox.left + LENS.growX, lensBox.height + LENS.growY, (lensBox.height + LENS.growY) / 2, { magnify: LENS.magnify, bezel: LENS.bezel, thickness: LENS.thickness, dispersion: LENS.dispersion })
      : null
  // A phone's lens shows the tabs it covers again, larger, cut to its shape, and cuts them away under it
  const showLabels = labels !== "hidden"
  // The tabs' faces again where they stand, for a lifted lens: in the selected color under it, or in their own round it,
  // `zoom` times as large from the capsule's start
  const tabFaces = (under: boolean, zoom = 1) =>
    boxes && lens.engaged ? (
      <ZoomedTheme zoom={zoom}>
        {boxes.map((box) => {
          const tab = visible.find((each) => each.value === box.value)
          if (!tab || (box.disabled && !masking)) return null
          const color = box.disabled ? theme.colors.textDisabled : under && tinted ? selectedColor : theme.color("--tab-bar-item-color")
          return (
            <View
              key={box.value}
              style={[
                styles.iosItem,
                tabSize(theme, { circle: false, collapsed: false, showLabel: showLabels }, zoom),
                styles.tintTab,
                { gap: zoom, start: box.x * zoom, top: box.y * zoom, width: box.width * zoom, height: box.height * zoom },
              ]}
            >
              <IOSTabFace
                icon={zoomedIcon(tab.icon, zoom)}
                label={tab.label}
                badge={masking ? tab.badge : undefined}
                badgeColor={tab.badgeColor ?? badgeColor}
                color={color}
                showLabel={showLabels}
                collapsed={false}
                circle={false}
              />
            </View>
          )
        })}
      </ZoomedTheme>
    ) : null
  // A phone's lens draws the tabs at its middle's size; elsewhere a tinting lens draws them as they are
  const lensFaces = masking ? tabFaces(true, LENS.magnify) : tinted ? tabFaces(true) : null

  if (theme.isAndroid) {
    return (
      <TabBarContext.Provider value={context}>
        <AndroidBar
          context={context}
          tabs={capsuleTabs}
          circle={circle}
          accent={!!prominentTab}
          accessory={accessory}
          background={background}
          scrolled={scrolled}
          canvasColor={canvasColor}
          safeArea={safeArea}
          ariaLabel={ariaLabel}
          rest={rest}
          style={style}
        />
      </TabBarContext.Provider>
    )
  }

  const padTop = minimized ? theme.length("--tab-bar-minimized-padding-top", 19) : theme.length("--tab-bar-padding-top", 12)
  const padBottom = minimized ? theme.length("--tab-bar-minimized-padding-bottom", 28) : theme.length("--tab-bar-padding-bottom", 21)
  // The capsule stands 21 above the bottom of a phone with a home indicator (34), as the kit draws it
  const paddingBottom = safeArea ? Math.max(padBottom, insets.bottom - 13) : padBottom
  const gutter = minimized ? theme.length("--tab-bar-minimized-gutter", 28) : theme.length("--tab-bar-gutter", 21)
  const accessoryHeight = theme.length("--tab-bar-accessory-height", 48)
  const circleSize = minimized ? theme.length("--tab-bar-minimized-size", 48) : theme.length("--tab-bar-search-size", 62)
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const capsulePad: ViewStyle = minimized ? { padding: capsulePadding } : { paddingVertical: capsulePadding, paddingHorizontal: capsuleInline }
  const accessoryGap = theme.length("--tab-bar-accessory-gap", 8)
  const minimizedGap = theme.length("--tab-bar-minimized-accessory-gap", 13.33)
  const canvas = canvasColor ?? theme.colors.background
  const veil = withAlpha(canvas, parseFloat(String(theme.token("--page-bar-veil-opacity") ?? "55")) / 100)
  const backdrop =
    background === "hard" ? (
      <BarBackdrop fill={canvas} line={scrolled ? theme.color("--page-bar-hard-line") : undefined} edge="top" />
    ) : background === "glass" && scrolled ? (
      <BarBackdrop fill={veil} blur={glassBarBlur(theme)} line={theme.color("--page-bar-line")} edge="top" />
    ) : background === "fade" ? (
      // The screen's color coming in from the capsule's top (or the accessory's) down
      <TabBarFade fill={canvas} top={padTop} />
    ) : null
  // The accessory keeps one place in the tree, so its state lives through a minimize: above the capsule, or between
  // the two circles as tall as they are. The bar keeps its height either way, as TabBar.module.css
  const sideLeft = gutter + (safeArea ? insets.left : 0)
  const sideRight = gutter + (safeArea ? insets.right : 0)
  const accessoryPlace: ViewStyle = minimized
    ? { bottom: paddingBottom, height: circleSize, left: sideLeft + circleSize + minimizedGap, right: sideRight + (circle ? circleSize + minimizedGap : 0) }
    : { top: padTop, height: accessoryHeight, left: sideLeft, right: sideRight }
  return (
    <TabBarContext.Provider value={context}>
      <View
        {...rest}
        accessibilityRole="tablist"
        aria-label={ariaLabel}
        style={[
          { paddingTop: padTop + (accessory ? accessoryHeight + accessoryGap : 0), paddingBottom },
          physicalPadding(sideLeft, sideRight),
          style,
        ]}
      >
        {backdrop}
        {accessory ? (
          <Glass key="accessory" radius={accessoryHeight / 2} elevation="raised" style={[styles.accessory, accessoryPlace]}>
            {accessory}
          </Glass>
        ) : null}
        <View style={[styles.iosRow, { gap: theme.length("--tab-bar-gap", 8), justifyContent: circle || minimized ? "space-between" : "center" }]}>
          {/* The capsule grows under a finger, its tabs with it; a drag along it carries the lens */}
          <Animated.View {...(boxes ? lens.responder : null)} style={[styles.capsuleBox, { transform: [{ scale: capsuleScale }] }]}>
          <Glass
            radius={999}
            elevation="raised"
            refract
            style={[styles.capsule, capsulePad]}
          >
            {pillBox ? (
              // The pill at rest; lifted, it gives way to the lens
              <Animated.View pointerEvents="none" style={[styles.pill, place, webPill, { opacity: restOpacity }]} />
            ) : null}
            {masking ? (
              // The tabs, hidden while a lens is up (they still take the touches), which draws them again: a mask over the
              // tabs at rest would cost each frame the screen moves
              <View style={[styles.capsuleRow, boxes && lens.engaged ? styles.hidden : null]}>
                {visible.map((tab) => (
                  <Tab key={tab.value} {...tab} context={context} />
                ))}
              </View>
            ) : (
              visible.map((tab) => <Tab key={tab.value} {...tab} context={context} />)
            )}
          </Glass>
          {masking && boxes && lens.engaged ? (
            // The tabs round a lifted lens, cut away where it stands
            <masking.MaskedView pointerEvents="none" {...COPY} style={StyleSheet.absoluteFill} maskElement={<LensHole place={place} />}>
              <View style={styles.tintRow}>{tabFaces(false)}</View>
            </masking.MaskedView>
          ) : null}
          {masking && lensFaces ? (
            // A phone's lens: its strips, each its own stretch of the tabs, larger in the middle and squeezed toward the ends
            <Animated.View pointerEvents="none" {...COPY} style={[styles.pill, styles.tint, place]}>
              {lens.strips.strips.map((strip, index) => (
                <View key={index} style={[styles.lensStrip, strip.place]}>
                  <Animated.View
                    style={[
                      styles.lensFrame,
                      // Scaled from its start edge, which the strip's stretch of the tabs begins at
                      { top: lens.strips.top, transformOrigin: I18nManager.isRTL ? "right top" : "left top", transform: [{ scaleX: strip.scaleX }, { scaleY: lens.strips.scaleY }] },
                    ]}
                  >
                    <Animated.View style={[styles.tintRow, { start: strip.start, top: lens.strips.facesTop }]}>{lensFaces}</Animated.View>
                  </Animated.View>
                </View>
              ))}
            </Animated.View>
          ) : lensFaces ? (
            // What the lens covers, in the selected color: the tabs' faces again, seen through it (a browser's lens bends
            // and magnifies them with what is under them)
            <Animated.View pointerEvents="none" {...COPY} style={[styles.pill, styles.tint, place]}>
              <Animated.View style={[styles.tintRow, lensBack]}>{lensFaces}</Animated.View>
            </Animated.View>
          ) : null}
          {lensGlass && lens.glassy ? (
            // The lens's glass on the web (Chromium): its rim bends what is under it and its middle shows it larger
            <Animated.View pointerEvents="none" style={[styles.pill, place, { opacity: lens.clear }, { backdropFilter: lensGlass, WebkitBackdropFilter: lensGlass } as ViewStyle]} />
          ) : null}
          {boxes ? (
            // The lens: a hairline rim, a faint fill, light at its edges and a shadow under it, as the slider's. On a
            // phone it stays drawn: iOS 26's clear glass over the capsule's (expo-glass-effect) frosts what is under it
            // and mirrors it at its edges, where the tab bar's own lens shows it sharp (simulator, iOS 27.2, 01.12)
            <Animated.View pointerEvents="none" style={[styles.pill, styles.lens, lensLook(theme), place, { opacity: lens.lift }]} />
          ) : null}
          </Animated.View>
          {circle ? (
            <Glass radius={circleSize / 2} elevation="raised" style={{ width: circleSize, height: circleSize }}>
              <Tab {...circle} context={{ ...context, minimized: false }} kind="circle" hideLabel />
            </Glass>
          ) : null}
        </View>
      </View>
    </TabBarContext.Provider>
  )
}
TabBarRoot.displayName = "TabBar"

export const TabBar = Object.assign(TabBarRoot, { Item: TabBarItem })

/** A scroll of at least this many points in one direction minimizes or expands the bar, as on the web. */
const MINIMIZE_AFTER = 8

/** Android's bottom accessory: a 56dp capsule 8 over the tabs. */
const ANDROID_ACCESSORY = { height: 56, gap: 8 }

/** Where a tab bar's capsules stand: `useTabBarMetrics`. */
export type TabBarMetrics = {
  /** The tabs' capsule's height. */
  capsuleHeight: number
  /** From the screen's bottom edge to the tabs' capsule's. */
  bottom: number
  /** The accessory's capsule's height and its gap over the tabs (0 when the bar shows none, or shows it beside the minimized tabs). */
  accessoryHeight: number
  accessoryGap: number
  /** From the screen's bottom edge to the top of the bar's highest capsule: the accessory's, or the tabs'. */
  top: number
}

/**
 * Where the tab bar's capsules stand, for what floats over them (a screen's floating buttons a set gap above, a
 * scroll that ends over them): `capsuleHeight`, `bottom` from the screen's bottom edge to the tabs' capsule, and with
 * `accessory` the accessory's capsule over it (`accessoryHeight`, `accessoryGap`); `top` is the highest capsule's top
 * from the screen's bottom. iOS 26: the 54pt tabs in a capsule 4 above and below (62), 21 over the screen's bottom (or
 * over the home indicator), an accessory 48 high 8 over them (beside the minimized tabs, between the two circles);
 * Android: 56dp, 8 over the gesture bar, an accessory 56 high 8 over them. Each length is the bar's token. The bar
 * itself (its soft edge) reaches higher. Pass the bar's `safeArea`, `minimized` and whether it shows an `accessory`.
 */
export function useTabBarMetrics({ safeArea = true, minimized = false, accessory = false }: { safeArea?: boolean; minimized?: boolean; accessory?: boolean } = {}): TabBarMetrics {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const above = (capsuleHeight: number, bottom: number, accessoryHeight: number, accessoryGap: number) => ({
    capsuleHeight,
    bottom,
    accessoryHeight,
    accessoryGap,
    top: bottom + capsuleHeight + (accessoryHeight > 0 ? accessoryGap + accessoryHeight : 0),
  })
  // Android's bar does not minimize: its accessory stands over the tabs
  if (theme.isAndroid) {
    const shown = accessory
    return above(
      56,
      8 + (safeArea ? insets.bottom : 0),
      shown ? theme.length("--tab-bar-accessory-height-android", ANDROID_ACCESSORY.height) : 0,
      shown ? theme.length("--tab-bar-accessory-gap-android", ANDROID_ACCESSORY.gap) : 0,
    )
  }
  const padBottom = minimized ? theme.length("--tab-bar-minimized-padding-bottom", 28) : theme.length("--tab-bar-padding-bottom", 21)
  const capsuleHeight = minimized ? theme.length("--tab-bar-minimized-size", 48) : theme.length("--tab-bar-item-height", 54) + 2 * theme.length("--tab-bar-capsule-padding-block", 4)
  // Minimized, the accessory stands beside the tabs, not over them
  const shown = accessory && !minimized
  return above(
    capsuleHeight,
    safeArea ? Math.max(padBottom, insets.bottom - 13) : padBottom,
    shown ? theme.length("--tab-bar-accessory-height", 48) : 0,
    shown ? theme.length("--tab-bar-accessory-gap", 8) : 0,
  )
}

/**
 * Minimizes a TabBar while the screen scrolls down and expands it when it scrolls back up, as iOS 26
 * `tabBarMinimizeBehavior(.onScrollDown)`: pass `onScroll` to the ScrollView and `minimized` and
 * `onMinimizedChange` to the TabBar.
 */
export function useTabBarMinimize() {
  const [minimized, setMinimizedState] = useState(false)
  const state = useRef({ anchor: 0, minimized: false })
  const setMinimized = useCallback((next: boolean) => {
    state.current.minimized = next
    setMinimizedState(next)
  }, [])
  // As the web hook: the anchor follows the scroll while it runs the current way (down while minimized, up while
  // expanded), so a turn back of MINIMIZE_AFTER points from its farthest point flips the bar; the top expands it
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y
      const current = state.current
      if (y <= 0) {
        current.anchor = 0
        if (current.minimized) setMinimized(false)
        return
      }
      const delta = y - current.anchor
      if (current.minimized ? delta < 0 : delta > 0) {
        if (Math.abs(delta) >= MINIMIZE_AFTER) {
          current.anchor = y
          setMinimized(!current.minimized)
        }
        return
      }
      current.anchor = y
    },
    [setMinimized],
  )
  return { minimized, onMinimizedChange: setMinimized, onScroll, scrollEventThrottle: 16 }
}

const styles = StyleSheet.create({
  iosRow: { flexDirection: "row", alignItems: "flex-end" },
  capsule: { flexDirection: "row", flexShrink: 1, minWidth: 0 },
  capsuleBox: { flexShrink: 1, minWidth: 0 },
  tint: { overflow: "hidden" },
  capsuleRow: { flexDirection: "row", flexShrink: 1, minWidth: 0 },
  lensStrip: { position: "absolute", top: 0, bottom: 0, overflow: "hidden" },
  lensFrame: { position: "absolute", start: 0 },
  // The mask's hole clips to its bounds: an opaque border iOS then draws as the layer's own (on the GPU), where one
  // standing past its bounds is painted into an image, the hole's some 1300pt across, each frame the lens moves
  hole: { position: "absolute", borderRadius: 999, borderColor: "#000000", borderWidth: LENS_HOLE_REACH, overflow: "hidden" },
  hidden: { opacity: 0 },
  tintRow: { position: "absolute" },
  tintTab: { position: "absolute" },
  lens: { borderWidth: 0.5 },
  accessory: { position: "absolute", flexDirection: "row", alignItems: "center", minWidth: 0, overflow: "hidden" },
  iosItem: { alignItems: "center", gap: 1, borderRadius: 999 },
  pill: { position: "absolute", borderRadius: 999 },
  iosIcon: { alignItems: "center", justifyContent: "center" },
  iosBadge: { position: "absolute", left: "50%", alignItems: "center", justifyContent: "center" },
  androidIconBox: { width: 24, height: 24 },
  // A frame 0 wide at the 24dp icon's middle and top (4 under the tab's top over a label): the badge stands from it as
  // Material 3's BadgedBox sets one on its anchor
  androidBadgeFrame: { position: "absolute", top: ANDROID_ICON_TOP, start: "50%", width: 0, height: 0, overflow: "visible" },
  androidBadge: {
    position: "absolute",
    // Its start at the icon's middle (12 in from its 24dp end), 14 of its 16 over the icon: its top 2 above the icon's,
    // the ring outside both
    start: -1.33,
    top: -2 - 1.33,
    minWidth: 16 + 2 * 1.33,
    height: 16 + 2 * 1.33,
    paddingHorizontal: 4 + 1.33,
    borderRadius: 8 + 1.33,
    borderWidth: 1.33,
    alignItems: "center",
    justifyContent: "center",
  },
  // Material's 6dp dot inside the icon's top end corner: 6 in from its end, level with its top
  androidDot: { position: "absolute", start: 6 - 1.33, top: -1.33, width: 6 + 2 * 1.33, height: 6 + 2 * 1.33, borderRadius: 3 + 1.33, borderWidth: 1.33 },
  countRow: { flexDirection: "row" },
  countLeaving: { position: "absolute", top: 0, bottom: 0, start: -20, end: -20, alignItems: "center" },
  measureBox: { position: "absolute", top: 0, left: 0, width: 0, height: 0, overflow: "hidden", opacity: 0 },
  measureRow: { position: "absolute", top: 0, left: 0, width: 2000, flexDirection: "row", alignItems: "flex-start" },
  androidBar: { paddingTop: 8 },
  androidRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: ANDROID_GAP },
  androidCapsule: { height: 56, borderRadius: 28, padding: 4, flexDirection: "row", alignItems: "center" },
  androidPill: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, borderRadius: 24 },
  androidTab: { height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", gap: 0 },
  androidCircle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  androidCircleLayer: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 },
  androidAccessory: { paddingStart: 8, paddingEnd: 4, flexDirection: "row", alignItems: "center" },
})
