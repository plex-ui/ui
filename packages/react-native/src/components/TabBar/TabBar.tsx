import { cloneElement, createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, isValidElement, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Easing, Platform, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type TextStyle, type ViewProps, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import SearchLg from "../../icons/plex/SearchLg"
import { BarBackdrop, SoftBottomEdge, TabBarFade, TAB_FADE_REACH, ANDROID_FADE_ALPHA, ANDROID_FADE_STOPS, glassBarBlur, useAndroidGlass } from "../../internal/BarBackdrop"
import { childrenOfType, textOf } from "../../internal/children"
import { isRTL, physicalPadding } from "../../internal/direction"
import { Glass } from "../../internal/Glass"
import { maskedViewModule } from "../../internal/optional"
import { copied, inertAs } from "../../internal/copied"
import { sameLook } from "../../internal/sameLook"
import { REFRACTION_TOKEN, refractionFilter, refractsBackdrop } from "../../internal/refraction"
import { COPY, LensHole, LensStrips, lensLook, springOf, useSelectionLens, type LensBox } from "../../internal/selectionLens"
import { curves, stiffSpring } from "../../internal/motion"
import { sameProps } from "../../internal/sameNode"
import { tabStop, useTabKeys, type TabKeyEvent, type TabNode } from "../../internal/tabKeys"

/** What useTabKeys gives a tab on the web (nothing on a phone). */
type TabKeyProps = { ref?: (node: TabNode | null) => void; onKeyDown?: (event: TabKeyEvent) => void }
import { accentText, barSurface, mix, stateLayer, withAlpha } from "../../theme/material"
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
  /** The symbol, a Plex UI icon. @default the kit's magnifier */
  icon?: ReactNode
  /** When `true`, the search tab cannot be selected. */
  disabled?: boolean
  /** Called when the search tab is pressed, before it is selected. */
  onPress?: () => void
  testID?: string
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
   * 85% (minimized, over the row's 48, whole by its foot), held to the screen's edge, with no blur (on Android as `soft`); `hard` an opaque bar, `glass` a translucent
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

/** One destination of the bar: the bar draws its tabs from these items' props, an item is not drawn on its own. */
function TabBarItem(_props: TabBarItemProps): ReactElement | null {
  const context = useContext(TabBarContext)
  if (!context) throw new Error("TabBar.Item must be inside a TabBar")
  return null
}
TabBarItem.displayName = "TabBar.Item"

type TabProps = TabBarItemProps & { context: TabBarContextValue; kind?: "tab" | "circle"; hideLabel?: boolean }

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

/** What the iOS bar's tabs do: the same functions for the bar's life, each reading the bar as it last drew. */
type TabActions = {
  press: (value: string, collapsed: boolean) => void
  pressIn: (value: string, event: GestureResponderEvent) => void
  pressOut: (value: string) => void
  layout: (value: string, frame: TabFrame) => void
  register: (value: string, node: TabNode | null) => void
  keyDown: (value: string, disabled: boolean, event: TabKeyEvent) => void
}

/**
 * An iOS tab as the bar draws it: its item and how it stands now, all a tab shows, so a tab whose look holds is not
 * drawn again however often the bar is (`Tab`): the lens's lift and let go and a new selection draw the two tabs they
 * touch, an app's tabs given again with equal icons and badges none.
 */
type IOSTabProps = {
  value: string
  label: string
  icon: ReactNode
  badge?: ReactNode
  badgeColor?: TabBarBadgeColor
  disabled: boolean
  testID?: string
  circle: boolean
  selected: boolean
  collapsed: boolean
  color: string
  showLabel: boolean
  /** It draws its own pill: selected before the capsule's sliding pill reaches it, or the circle selected. */
  ownPill: boolean
  /** A finger on it lifts the selection (useSelectionLens). */
  lifts: boolean
  /** The web: the tab in the Tab order. */
  tabStop: boolean
  actions: TabActions
}

function IOSTab({ value, label, icon, badge, badgeColor, disabled, testID, circle, selected, collapsed, color, showLabel, ownPill, lifts, tabStop, actions }: IOSTabProps) {
  const theme = useTheme()
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const pillOutset = theme.length("--tab-bar-pill-outset", 6)
  // The pill reaches 6 past a tab and stands 4 inside a circle; a minimized tab has none
  const pill: ViewStyle = circle ? { top: capsulePadding, bottom: capsulePadding, left: capsulePadding, right: capsulePadding } : { top: 0, bottom: 0, left: -pillOutset, right: -pillOutset }
  // The web's keyboard (useTabKeys): a minimized tab is out of it
  const keys: object | null =
    Platform.OS === "web" && !collapsed
      ? { ref: (node: TabNode | null) => actions.register(value, node), tabIndex: tabStop ? 0 : -1, onKeyDown: (event: TabKeyEvent) => actions.keyDown(value, disabled, event) }
      : null
  return (
    <Pressable
      {...keys}
      accessibilityRole="tab"
      accessibilityLabel={tabName(label, badge)}
      accessibilityState={{ selected, disabled }}
      aria-selected={selected}
      disabled={disabled}
      onPress={() => actions.press(value, collapsed)}
      onPressIn={lifts ? (event) => actions.pressIn(value, event) : undefined}
      onPressOut={lifts ? () => actions.pressOut(value) : undefined}
      testID={testID}
      // A minimized tab takes the touches of its whole 48pt circle, not only its 40pt face
      hitSlop={collapsed ? capsulePadding : undefined}
      // A tab bar's labels keep their size, as UIKit's: a large text size shows the tab in the large content viewer
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={textOf(label) || undefined}
      onLayout={
        // An expanded tab only: a minimized one's 40pt face is not where the pill goes when the bar expands
        !circle && !collapsed
          ? (event: LayoutChangeEvent) => {
              const { y, width, height } = event.nativeEvent.layout
              actions.layout(value, { y, width, height })
            }
          : undefined
      }
      style={[styles.iosItem, tabSize(theme, { circle, collapsed, showLabel }), circle ? null : { flexShrink: 1, minWidth: 0 }]}
    >
      {ownPill ? <View pointerEvents="none" {...PILL_MARK} style={[styles.pill, pill, { backgroundColor: theme.color("--tab-bar-item-background-selected") }]} /> : null}
      <TabFace icon={icon} label={label} badge={badge} badgeColor={badgeColor} color={color} showLabel={showLabel} collapsed={collapsed} circle={circle} />
    </Pressable>
  )
}
IOSTab.displayName = "TabBar.Tab"
const Tab = memo(IOSTab, sameProps)

type TabFaceProps = Pick<TabBarItemProps, "icon" | "label" | "badge" | "badgeColor"> & {
  color: string
  showLabel: boolean
  collapsed: boolean
  circle: boolean
  /** A part alone, for a copy cut to a shape (the face) under its badge drawn whole over it (the badge). */
  only?: "face" | "badge"
}

/** What a tab shows: its symbol, its label under it and its badge; the lens's tinted copy draws the same. */
function IOSTabFace({ icon, label, badge, badgeColor, color, showLabel, collapsed, circle, only }: TabFaceProps) {
  const theme = useTheme()
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const badgeTop = collapsed ? theme.length("--tab-bar-minimized-badge-top", 2) - capsulePadding : theme.length("--tab-bar-badge-top", 2.33)
  const iconSize = theme.length("--tab-bar-icon-size", 28)
  // iOS 27.2 sets the badge on the drawn symbol's top trailing corner, its start about 2 inside the symbol's ink
  // (measured: heart 2, message bubble 2.67, person and tray 1.67), its top where it was whatever the symbol's height.
  // The tokens place it for a symbol as wide as its 28 box (2.33 inside that box's edge); a narrower drawing takes it
  // in by the room it leaves on that side: the kit's icons by their shape (at the bar's size or their own), any other
  // icon by its drawing read in a browser, else by its own box
  const badged = hasBadge(badge) && !circle && only !== "face"
  const [inkEnd, onIconLayout, iconBox] = useIconInkEnd(icon, iconSize, badged)
  const badgeStart =
    (collapsed ? theme.length("--tab-bar-minimized-badge-start", 9.67) : theme.length("--tab-bar-badge-start", 11.67)) -
    (iconSize / 2 - inkEnd)
  return (
    <>
      {/* The badge alone keeps its symbol unseen, where it reads the symbol's drawing */}
      <View ref={iconBox} onLayout={onIconLayout} style={[styles.iosIcon, { height: theme.length("--tab-bar-icon-box", 28) }, only === "badge" ? styles.hidden : null]}>
        <IconDefaultsProvider size={iconSize} color={color}>
          {icon}
        </IconDefaultsProvider>
      </View>
      {showLabel && only !== "badge" ? (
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
      {badged ? (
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

IOSTabFace.displayName = "TabBar.TabFace"
/** A tab's face is drawn again only when what it shows changes, its icon and badge read by value. */
const TabFace = memo(IOSTabFace, sameProps)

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
/** The middle of a tab's counter: 10 under the tab's top (6 under the icon's), 11 past its middle, Telegram's. */
const ANDROID_COUNT_MIDDLE = ANDROID_ICON_TOP + 6
const ANDROID_COUNT_PAST = 11
/**
 * The box the counter is centered in, about that middle: room enough for any count, as a box 0 wide would measure the
 * count's text in no room and cut it (Yoga hands a child its parent's room)
 */
const ANDROID_COUNT_BOX = { width: 96, height: 40 }

/** A badge grows from nothing about its point and shrinks back into it: 380ms on an ease-out quint. */
const BADGE_SCALE = { duration: 380, easing: curves.easeOutQuint }
/** A new count: the digits that change slide down 0.3 of the text's size (3dp at 10) and cross-fade, in 320ms. */
const COUNT_CHANGE = { duration: 320, easing: curves.easeOutQuint }
const COUNT_SLIDE = 3

/**
 * Android's counter on a tab: a 16dp capsule in the accent, at least 16 wide and 8 wider than its
 * count, its text 10 Medium in white, on the icon's top end corner as Telegram's tabs set it: its middle 11 past the
 * tab's and 6 under the icon's top (10 under the tab's), a wider one growing both ways. `true` draws Material's 6dp
 * dot inside that corner, 6 in from the end and level with the icon's top. Either is cut out of the symbol by a 1.33dp ring (here the ring takes the color behind it),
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
    <Animated.View pointerEvents="none" style={[dot ? styles.androidBadgeFrame : styles.androidCountFrame, lower ? { top: (dot ? ANDROID_ICON_TOP : ANDROID_COUNT_MIDDLE - ANDROID_COUNT_BOX.height / 2) + lower } : null]}>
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
  // It fills only when the choice changes: never on mount, where it starts at its state
  const filledTarget = useRef(selected)
  useEffect(() => {
    // Less motion asked for snaps it first, a fill it stopped midway included
    if (theme.reducedMotion) {
      filledTarget.current = selected
      filled.stopAnimation()
      filled.setValue(selected ? 1 : 0)
      return
    }
    if (filledTarget.current === selected) return
    filledTarget.current = selected
    const animation = Animated.timing(filled, { toValue: selected ? 1 : 0, duration: ICON_FILL_MS, easing: Easing.linear, useNativeDriver: false })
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
 * A destination of the Android tab bar: its 24dp symbol over its label (Medium 12, ExtraBold (Bold in a face with no
 * ExtraBold of its own)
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
  // It moves only when the choice changes: never on mount, where it starts at its state
  const shownTarget = useRef(selected)
  useEffect(() => {
    if (shownTarget.current === selected) return
    shownTarget.current = selected
    Animated.timing(shown, { toValue: selected ? 1 : 0, duration: theme.reducedMotion ? 0 : 320, easing: DECELERATE, useNativeDriver: false }).start()
  }, [selected, shown, theme.reducedMotion])
  // The selected label is a little darker than its symbol in light (#0D7FCF under #1A91E6), the same in dark mode; a
  // disabled tab keeps the ink at 38%
  const off = withAlpha(m.onSurface, 0.38)
  // The selected symbol and label in the accent's words color (the lighter accent at night, which reads as words on the
  // dark bar, AA), the pill in the fill (a teammate's: the fill at night read under AA)
  const iconTo = disabled ? off : accentText(theme)
  const iconFrom = disabled ? off : m.onSurface
  // The label in the accent's words both ways: by day the darker accent (#026acc on the pill, AA; the fill read 3.2:1,
  // Codex on 0.187.0), at night the lighter one
  const text = disabled ? off : shown.interpolate({ inputRange: [0, 1], outputRange: [m.onSurface, theme.colors.textAccent] })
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
          style={[textStyle(theme, { weight: selected ? "bold" : "medium" }), selected ? extraBold(theme) : null, { fontSize, lineHeight: 16, letterSpacing: theme.tracking(fontSize), maxWidth: "100%", color: text }]}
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
 * Telegram's chosen tab: Roboto ExtraBold. A face drawn by weight (the system's, a variable family) takes 800; a family
 * per weight (Inter_700Bold) has no ExtraBold and keeps its Bold.
 */
function extraBold(theme: Theme): TextStyle | null {
  const bold = theme.font("bold") as TextStyle
  return bold.fontWeight != null ? { fontWeight: "800" } : null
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

/** The room on either side of the Android capsule (Telegram's 8, as under it) and the gap to the circle beside it. */
const ANDROID_SIDE = 8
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
  // The accessory's capsule (48, as iOS's) and its gap over the tabs (8), tokens a screen reads to know how much higher
  // the bar stands: the capsule is that high whatever it holds, as iOS's is, so the bar stands where useTabBarMetrics
  // tells. It is as wide as the row under it (the tabs' capsule and the circle beside it), as iOS's spans its row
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
  // The row's width: the tabs' capsule (their widths and its 4 padding) and the circle beside it
  const rowSpan = layout ? layout.widths.reduce((sum, each) => sum + each, 0) + 8 + (circle ? 56 + ANDROID_GAP : 0) : null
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
      {accessory ? (
        <View style={[styles.androidAccessory, { height: accessoryHeight, borderRadius: accessoryHeight / 2 }, rowSpan != null ? { width: rowSpan, alignSelf: "center" } : null, glass]}>
          {accessory}
        </View>
      ) : null}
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

/**
 * iOS 27.2's tab bar under a finger, measured frame by frame on the simulator (a three-tab bar on a 402pt phone; owner
 * 01.12: «если зажать и перемещать селектор — он становится крупнее и прозрачным», «и эффект переключения табов»):
 * a press on a tab of the capsule lifts the selection into a clear glass lens 19pt wider and 18 taller than its pill
 * (a spring of 0.21s, no bounce) and grows the whole capsule, its tabs with it, by 5%; the lens slides, follows a drag
 * and lets go as useSelectionLens's. What lies under the lens takes the selected color, and shows 13% larger through
 * its glass (the tab's heart 70pt across at rest, 83 lifted: 5% the capsule's growth, 13% the lens), its rim, about
 * 10pt, drawing in what lies just past it, squeezed, and splitting its colors into a thin rainbow (a browser's SVG
 * filter: `bezel`, `thickness`, `dispersion`; a phone's strips).
 */
const LENS = { growX: 19, growY: 18, scale: 0.05, magnify: 1.13, lift: springOf(0.21, 1), bezel: 8, thickness: 12, dispersion: 0.12 }

/** A tab of the capsule laid out: its place from the capsule's start, and its pill's edges (6 past it). */
type TabBox = LensBox & { x: number; width: number }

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
  // A minimize or an expand morphs the bar on one spring, 0 expanded and 1 minimized: the capsule shrinks to the
  // selected tab's circle as the other tabs go, the circle beside it shrinks, and the accessory comes down into the
  // row between them. The capsule and the circle are drawn again while they move (the bar's own stand in the new look,
  // hidden); the accessory moves itself, so the app's content in it keeps its state
  const [fold] = useState(() => new Animated.Value(minimized ? 1 : 0))
  const [barWidth, setBarWidth] = useState<number | null>(null)
  const [morphing, setMorphing] = useState(false)
  // The look the bar last drew and its accessory then: when the look flips, the words the accessory showed fade out
  // over its new ones (an app gives a shorter accessory to the row, as iOS's inline one)
  const [look, setLook] = useState<{ minimized: boolean; accessory: ReactNode; leaving: ReactNode }>({ minimized, accessory, leaving: null })
  if (look.minimized !== minimized || look.accessory !== accessory) {
    const flips = look.minimized !== minimized
    setLook({ minimized, accessory, leaving: flips ? look.accessory : look.leaving })
    // Reduce Motion takes the bar to its new look at once, as does a bar not yet laid out
    if (flips) setMorphing(!theme.reducedMotion && barWidth != null)
  }
  useLayoutEffect(() => {
    const to = minimized ? 1 : 0
    if (!morphing) {
      fold.setValue(to)
      return
    }
    // A flip back while the bar moves turns the same spring round from where it is
    const spring = Animated.spring(fold, { toValue: to, ...MORPH_SPRING, useNativeDriver: false })
    spring.start(({ finished }) => {
      if (finished) setMorphing(false)
    })
    return () => spring.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a spring starts as the bar flips, not as it renders
  }, [minimized])
  const select = (next: string) => {
    if (valueProp === undefined) setOwnValue(next)
    onValueChange?.(next)
  }
  const expand = () => {
    if (minimizedProp === undefined) setOwnMinimized(false)
    onMinimizedChange?.(false)
  }
  const searchTab: TabBarItemProps | undefined = search ? { ...search, label: search.label ?? "Search", icon: search.icon ?? <SearchLg /> } : undefined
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
  // The accent as words: the lighter accent at night, which reads on the dark glass (a teammate's: AA)
  const accentWords = theme.scheme === "dark" ? theme.colors.textAccent : theme.colors.accent
  const selectedColor = tone === "accent" ? accentWords : theme.color("--tab-bar-item-color-selected")
  const minimizedColor = tone === "accent" ? accentWords : theme.color("--tab-bar-item-color-minimized")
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
    look: LENS,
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
  // The iOS tabs' actions, the same for the bar's life: each reads the bar as it last drew, so a tab not drawn again
  // still presses, lifts the lens and moves the keyboard as the bar now stands
  const latest = useRef({ context, tabs: reachable })
  useLayoutEffect(() => {
    latest.current = { context, tabs: reachable }
  })
  const [actions] = useState<TabActions>(() => ({
    press: (tab, collapsed) => {
      const now = latest.current
      // A browser clicks where a drag of the lens began, after the drag has chosen its tab
      if (now.context.dragged?.()) return
      const item = now.tabs.find((each) => each.value === tab)
      if (item) press(now.context, item, collapsed)
    },
    pressIn: (tab, event) => latest.current.context.pressIn?.(tab, event),
    pressOut: (tab) => latest.current.context.pressOut?.(tab),
    layout: (tab, frame) => latest.current.context.onTabLayout?.(tab, frame),
    // The keyboard's nodes are kept by useTabKeys across renders: any render's keys register them
    register: (tab, node) => (latest.current.context.keys({ value: tab }) as TabKeyProps).ref?.(node),
    keyDown: (tab, disabled, event) => (latest.current.context.keys({ value: tab, disabled }) as TabKeyProps).onKeyDown?.(event),
  }))
  const stop = tabStop(reachable, value)
  /** A tab of the capsule, or the circle (`round`), as it stands now. */
  const iosTab = (tab: TabBarItemProps, round: boolean): IOSTabProps => {
    const selected = value === tab.value
    const collapsed = minimized && !round
    const disabled = tab.disabled ?? false
    return {
      value: tab.value,
      label: tab.label,
      icon: tab.icon,
      badge: tab.badge,
      badgeColor: tab.badgeColor ?? badgeColor,
      disabled,
      testID: tab.testID,
      circle: round,
      selected,
      collapsed,
      // While the selection is lifted or on its way, the selected tab draws in the others' color and the lens's copy of
      // the tabs tints what it covers
      color: disabled
        ? theme.colors.textDisabled
        : collapsed
          ? minimizedColor
          : selected && (round || !lens.engaged)
            ? selectedColor
            : theme.color("--tab-bar-item-color"),
      showLabel: !round && !collapsed && labels !== "hidden",
      // The capsule's one pill slides under the selected tab once its frame is known
      ownPill: selected && !collapsed && (round || pillBox == null),
      // A finger on a tab of the capsule lifts the selection; a minimized tab and the circle's do not
      lifts: !round && !collapsed && !disabled && boxes != null,
      tabStop: !collapsed && tab.value === stop,
      actions,
    }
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
              <TabFace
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

  const looks = { expanded: barLook(theme, insets, safeArea, false), minimized: barLook(theme, insets, safeArea, true) }
  const { padTop, paddingBottom, sideLeft, sideRight, circleSize } = minimized ? looks.minimized : looks.expanded
  const accessoryHeight = theme.length("--tab-bar-accessory-height", 48)
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const capsulePad: ViewStyle = minimized ? { padding: capsulePadding } : { paddingVertical: capsulePadding, paddingHorizontal: capsuleInline }
  const accessoryGap = theme.length("--tab-bar-accessory-gap", 8)
  const minimizedGap = theme.length("--tab-bar-minimized-accessory-gap", 13.33)
  const accessoryRoom = accessory ? accessoryHeight + accessoryGap : 0
  // The fade's top: the accessory's over the tabs, and minimized the row's
  const fadeTop = (min: boolean) => looks[min ? "minimized" : "expanded"].padTop + (min ? accessoryRoom : 0)
  const canvas = canvasColor ?? theme.colors.background
  const veil = withAlpha(canvas, parseFloat(String(theme.token("--page-bar-veil-opacity") ?? "55")) / 100)
  // Where the bar's parts stand in either look, from the bar's top and its start: the row of the capsule and the circle
  // under the accessory, the capsule at the row's start (in its middle, alone in an expanded bar), the circle at its
  // end, both down at the row's foot
  const rtl = isRTL()
  const sideStart = (each: BarLook) => (rtl ? each.sideRight : each.sideLeft)
  const sideEnd = (each: BarLook) => (rtl ? each.sideLeft : each.sideRight)
  const capsuleHeight = (min: boolean) => (min ? looks.minimized.circleSize : theme.length("--tab-bar-item-height", 54) + 2 * capsulePadding)
  const rowHeight = (min: boolean) => Math.max(capsuleHeight(min), circle ? looks[min ? "minimized" : "expanded"].circleSize : 0)
  const rowTop = (min: boolean) => looks[min ? "minimized" : "expanded"].padTop + accessoryRoom
  // The fade whole by the glass's foot: its 60 under an expanded capsule (62), the row's 48 minimized
  const fadeReach = (min: boolean) => Math.min(TAB_FADE_REACH, rowTop(min) + rowHeight(min) - fadeTop(min))
  // The accessory keeps one place in the tree, so its state lives through a minimize: above the capsule, or between
  // the two circles as tall as they are. The bar keeps its height either way, as TabBar.module.css
  const accessoryAt = (min: boolean) => {
    const at = looks[min ? "minimized" : "expanded"]
    return min
      ? { top: rowTop(true) + rowHeight(true) - at.circleSize, height: at.circleSize, start: sideStart(at) + at.circleSize + minimizedGap, end: sideEnd(at) + (circle ? at.circleSize + minimizedGap : 0) }
      : { top: at.padTop, height: accessoryHeight, start: sideStart(at), end: sideEnd(at) }
  }
  // The expanded capsule: its tabs at their width, squeezed alike where the row is short of room
  const tabWidth = theme.length("--tab-bar-item-width", 85)
  const rowWidth = barWidth != null ? barWidth - looks.expanded.sideLeft - looks.expanded.sideRight : 0
  const capsuleWidth = Math.min(
    2 * capsuleInline + capsuleTabs.length * tabWidth,
    rowWidth - (circle ? looks.expanded.circleSize + theme.length("--tab-bar-gap", 8) : 0),
  )
  const morph = morphing && barWidth != null && capsuleTabs.length > 0
  const between = (expanded: number, min: number) => fold.interpolate({ inputRange: [0, 1], outputRange: [expanded, min] })
  const accessoryPlace = morph
    ? (() => {
        const [from, to] = [accessoryAt(false), accessoryAt(true)]
        return { top: between(from.top, to.top), height: between(from.height, to.height), start: between(from.start, to.start), end: between(from.end, to.end) }
      })()
    : accessoryAt(minimized)
  // The accessory's words: the look's own, and while the bar moves those of the look it leaves, fading out over them
  const leaving = morph && look.leaving != null && !sameLook(look.leaving, accessory) ? look.leaving : null
  const shownOpacity = (min: boolean) => (min ? fold : fold.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }))
  const backdrop =
    background === "hard" ? (
      <BarBackdrop fill={canvas} line={scrolled ? theme.color("--page-bar-hard-line") : undefined} edge="top" />
    ) : background === "glass" && scrolled ? (
      <BarBackdrop fill={veil} blur={glassBarBlur(theme)} line={theme.color("--page-bar-line")} edge="top" />
    ) : background === "fade" ? (
      // The screen's color coming in from the top of the highest capsule down: the accessory's over the tabs, and
      // minimized the row's, the accessory beside the circles (the bar keeps the height of the accessory over them),
      // whole by the row's foot
      <TabBarFade
        fill={canvas}
        top={morph ? between(fadeTop(false), fadeTop(true)) : fadeTop(minimized)}
        reach={morph ? between(fadeReach(false), fadeReach(true)) : fadeReach(minimized)}
      />
    ) : null
  return (
    <TabBarContext.Provider value={context}>
      <View
        {...rest}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width
          setBarWidth((current) => (current === width ? current : width))
          rest.onLayout?.(event)
        }}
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
          <Animated.View key="accessory" style={[styles.accessory, accessoryPlace]}>
            <Glass radius={accessoryHeight / 2} elevation="raised" refract style={styles.accessoryGlass}>
              <Animated.View style={[styles.accessoryContent, leaving ? { opacity: shownOpacity(minimized) } : null]}>{accessory}</Animated.View>
              {leaving ? (
                // A copy without the refs, which stay with the app's own accessory, out of reach as it fades
                <Animated.View ref={INERT} pointerEvents="none" {...COPY} style={[StyleSheet.absoluteFill, styles.accessoryContent, { opacity: shownOpacity(!minimized) }]}>
                  {copied(leaving)}
                </Animated.View>
              ) : null}
            </Glass>
          </Animated.View>
        ) : null}
        <View style={[styles.iosRow, { gap: theme.length("--tab-bar-gap", 8), justifyContent: circle || minimized ? "space-between" : "center" }, morph ? styles.hidden : null]}
          // Hidden while the bar moves, its tabs stand where they will be: a tap waits for them to come. At rest only its
          // capsule and circle take touches: the row is as wide as the bar, and minimized the accessory stands in it
          pointerEvents={morph ? "none" : "box-none"}
        >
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
              <Animated.View pointerEvents="none" {...PILL_MARK} style={[styles.pill, place, webPill, { opacity: restOpacity }]} />
            ) : null}
            {masking ? (
              // The tabs, hidden while a lens is up (they still take the touches), which draws them again: a mask over the
              // tabs at rest would cost each frame the screen moves
              <View style={[styles.capsuleRow, boxes && lens.engaged ? styles.hidden : null]}>
                {visible.map((tab) => (
                  <Tab key={tab.value} {...iosTab(tab, false)} />
                ))}
              </View>
            ) : (
              visible.map((tab) => <Tab key={tab.value} {...iosTab(tab, false)} />)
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
            <LensStrips lens={lens} place={place}>
              {lensFaces}
            </LensStrips>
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
            <Animated.View pointerEvents="none" style={[styles.pill, lensLook(theme, "--tab-bar-lens"), place, { opacity: lens.lift }]} />
          ) : null}
          </Animated.View>
          {circle ? (
            <Glass radius={circleSize / 2} elevation="raised" refract style={{ width: circleSize, height: circleSize }}>
              <Tab {...iosTab(circle, true)} />
            </Glass>
          ) : null}
        </View>
        {morph ? (
          <BarMorph
            fold={fold}
            tabs={capsuleTabs}
            value={value}
            circle={circle}
            capsule={{
              start: [sideStart(looks.expanded) + (circle ? 0 : (rowWidth - capsuleWidth) / 2), sideStart(looks.minimized)],
              top: [rowTop(false) + rowHeight(false) - capsuleHeight(false), rowTop(true) + rowHeight(true) - capsuleHeight(true)],
              width: [capsuleWidth, capsuleHeight(true)],
              height: [capsuleHeight(false), capsuleHeight(true)],
            }}
            circlePlace={{
              end: [sideEnd(looks.expanded), sideEnd(looks.minimized)],
              top: [rowTop(false) + rowHeight(false) - looks.expanded.circleSize, rowTop(true) + rowHeight(true) - looks.minimized.circleSize],
              size: [looks.expanded.circleSize, looks.minimized.circleSize],
            }}
            inline={capsuleInline}
            pill={webPill}
            labels={showLabels}
            badgeColor={badgeColor}
            selectedColor={selectedColor}
            minimizedColor={minimizedColor}
            testID={rest.testID ? `${rest.testID}-morph` : undefined}
          />
        ) : null}
      </View>
    </TabBarContext.Provider>
  )
}
TabBarRoot.displayName = "TabBar"

export const TabBar = Object.assign(TabBarRoot, { Item: TabBarItem })

/** A copy is out of the keyboard's way on the web. */
const INERT = inertAs(true)

/** The minimize's spring, as iOS 26 runs it: SwiftUI's spring(duration: 0.38, bounce: 0), stiffness (2π / 0.38)². */
const MORPH_SPRING = stiffSpring(((2 * Math.PI) / 0.38) ** 2)

type BarLook = { padTop: number; paddingBottom: number; sideLeft: number; sideRight: number; circleSize: number }

/** An iOS bar's measures in one look, expanded or minimized: its padding, its sides and its circle. */
function barLook(theme: Theme, insets: { bottom: number; left: number; right: number }, safeArea: boolean, minimized: boolean): BarLook {
  const padBottom = minimized ? theme.length("--tab-bar-minimized-padding-bottom", 28) : theme.length("--tab-bar-padding-bottom", 21)
  const gutter = minimized ? theme.length("--tab-bar-minimized-gutter", 28) : theme.length("--tab-bar-gutter", 21)
  return {
    padTop: minimized ? theme.length("--tab-bar-minimized-padding-top", 19) : theme.length("--tab-bar-padding-top", 12),
    // The capsule stands 21 above the bottom of a phone with a home indicator (34), as the kit draws it
    paddingBottom: safeArea ? Math.max(padBottom, insets.bottom - 13) : padBottom,
    sideLeft: gutter + (safeArea ? insets.left : 0),
    sideRight: gutter + (safeArea ? insets.right : 0),
    circleSize: minimized ? theme.length("--tab-bar-minimized-size", 48) : theme.length("--tab-bar-search-size", 62),
  }
}

type Span = [expanded: number, minimized: number]

/**
 * The capsule and the circle drawn again while the bar minimizes or expands (`fold` 0 expanded, 1 minimized): the
 * capsule closes in on the selected tab, the tabs sliding with it so the selected one comes to the circle's middle,
 * all of them fading as the selected tab's minimized face comes up; the circle shrinks or grows at the row's end.
 * Places run from the bar's top and its start.
 */
function BarMorph({
  fold,
  tabs,
  value,
  circle,
  capsule,
  circlePlace,
  inline,
  pill,
  labels,
  badgeColor,
  selectedColor,
  minimizedColor,
  testID,
}: {
  fold: Animated.Value
  tabs: TabBarItemProps[]
  value: string | undefined
  circle: TabBarItemProps | undefined
  capsule: { start: Span; top: Span; width: Span; height: Span }
  circlePlace: { end: Span; top: Span; size: Span }
  inline: number
  pill: ViewStyle
  labels: boolean
  badgeColor: TabBarBadgeColor | undefined
  selectedColor: string
  minimizedColor: string
  testID?: string
}) {
  const theme = useTheme()
  const between = ([expanded, minimized]: Span) => fold.interpolate({ inputRange: [0, 1], outputRange: [expanded, minimized] })
  const fade = (range: [number, number], from: number, to: number) => fold.interpolate({ inputRange: range, outputRange: [from, to], extrapolate: "clamp" })
  const capsulePadding = theme.length("--tab-bar-capsule-padding-block", 4)
  const outset = theme.length("--tab-bar-pill-outset", 6)
  const tabHeight = theme.length("--tab-bar-item-height", 54)
  const tabWidth = (capsule.width[0] - 2 * inline) / tabs.length
  // A minimized bar shows the selected tab, or the first where the circle is selected
  const index = Math.max(0, tabs.findIndex((tab) => tab.value === value))
  const kept = tabs[index]
  const middle = inline + index * tabWidth + tabWidth / 2
  const itemColor = theme.color("--tab-bar-item-color")
  const circleSelected = circle != null && circle.value === value
  const selectedBadge = tabs.some((tab) => tab.value === value && hasBadge(tab.badge))
  const keptBadge = hasBadge(kept.badge)
  // The expanded tabs, the selected one coming to the middle of the circle the capsule closes to: in the capsule's
  // shape the faces (the selected one's badge aside), over it the selected tab's badge alone
  const expanded = (part: "face" | "badge") => (
    <Animated.View
      style={[
        styles.morphRow,
        {
          width: capsule.width[0],
          height: capsule.height[0],
          start: between([0, capsule.width[1] / 2 - middle]),
          top: between([0, (capsule.height[1] - capsule.height[0]) / 2]),
          opacity: fade([0, 0.6], 1, 0),
        },
      ]}
    >
      {tabs.map((tab, at) => {
        const x = inline + at * tabWidth
        const selected = tab.value === value
        if (part === "badge" && !selected) return null
        return (
          <View key={tab.value}>
            {selected && part === "face" ? <View style={[styles.pill, pill, { start: x - outset, width: tabWidth + 2 * outset, top: capsulePadding, height: tabHeight }]} /> : null}
            <View style={[styles.iosItem, tabSize(theme, { circle: false, collapsed: false, showLabel: labels }), styles.tintTab, { start: x, top: capsulePadding, width: tabWidth }]}>
              <TabFace
                icon={tab.icon}
                label={tab.label}
                badge={tab.badge}
                badgeColor={tab.badgeColor ?? badgeColor}
                color={tab.disabled ? theme.colors.textDisabled : selected ? selectedColor : itemColor}
                showLabel={labels}
                collapsed={false}
                circle={false}
                only={selected ? part : undefined}
              />
            </View>
          </View>
        )
      })}
    </Animated.View>
  )
  // The selected tab's minimized face, in the middle of the capsule, and its badge over it
  const collapsedFace = (part: "face" | "badge") => (
    <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: fade([0.4, 1], 0, 1) }]}>
      <View style={[styles.iosItem, tabSize(theme, { circle: false, collapsed: true, showLabel: false })]}>
        <TabFace
          icon={kept.icon}
          label={kept.label}
          badge={kept.badge}
          badgeColor={kept.badgeColor ?? badgeColor}
          color={kept.disabled ? theme.colors.textDisabled : minimizedColor}
          showLabel={false}
          collapsed
          circle={false}
          only={part}
        />
      </View>
    </Animated.View>
  )
  return (
    <View pointerEvents="none" {...COPY} style={StyleSheet.absoluteFill}>
      <Animated.View
        testID={testID}
        style={[styles.morph, { start: between(capsule.start), top: between(capsule.top), width: between(capsule.width), height: between(capsule.height) }]}
      >
        <Glass radius={999} elevation="raised" refract style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.morphClip]}>
          {expanded("face")}
          {collapsedFace("face")}
        </View>
        {/* The selected tab's badge over the capsule, whole, as a tab bar's badge stands over its glass */}
        {selectedBadge ? expanded("badge") : null}
        {keptBadge ? collapsedFace("badge") : null}
      </Animated.View>
      {circle ? (
        <Animated.View style={[styles.morph, { end: between(circlePlace.end), top: between(circlePlace.top), width: between(circlePlace.size), height: between(circlePlace.size) }]}>
          <Glass radius={999} elevation="raised" refract style={[StyleSheet.absoluteFill, styles.center]}>
            {circleSelected ? (
              <View
                style={[
                  styles.pill,
                  { top: capsulePadding, bottom: capsulePadding, left: capsulePadding, right: capsulePadding, backgroundColor: theme.color("--tab-bar-item-background-selected") },
                ]}
              />
            ) : null}
            <TabFace
              icon={circle.icon}
              label={circle.label}
              badge={circle.badge}
              badgeColor={circle.badgeColor ?? badgeColor}
              color={circle.disabled ? theme.colors.textDisabled : circleSelected ? selectedColor : itemColor}
              showLabel={false}
              collapsed={false}
              circle
            />
          </Glass>
        </Animated.View>
      ) : null}
    </View>
  )
}

/** A scroll of at least this many points in one direction minimizes or expands the bar, as on the web. */
const MINIMIZE_AFTER = 8

/** Android's bottom accessory: a 48dp capsule 8 over the tabs, as iOS's (Telegram draws none). */
const ANDROID_ACCESSORY = { height: 48, gap: 8 }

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
  /**
   * Between `top` and a control floating over the bar: iOS `--tab-bar-float-gap` (the accessory's gap, 8, as iOS 26
   * stacks its capsules), Android `--tab-bar-float-gap-android` (14, Telegram's floating button over its bottom tabs).
   */
  floatGap: number
}

/** What `useTabBarMetrics` takes: the bar's `safeArea`, `minimized` and whether it shows an `accessory`. */
export type TabBarMetricsOptions = { safeArea?: boolean; minimized?: boolean; accessory?: boolean }

/**
 * Where the tab bar's capsules stand, for what floats over them (a screen's floating buttons a set gap above, a
 * scroll that ends over them): `capsuleHeight`, `bottom` from the screen's bottom edge to the tabs' capsule, and with
 * `accessory` the accessory's capsule over it (`accessoryHeight`, `accessoryGap`); `top` is the highest capsule's top
 * from the screen's bottom. iOS 26: the 54pt tabs in a capsule 4 above and below (62), 21 over the screen's bottom (or
 * over the home indicator), an accessory 48 high 8 over them (beside the minimized tabs, between the two circles);
 * Android: 56dp, 8 over the gesture bar, an accessory 48 high 8 over them. Each length is the bar's token. The bar
 * itself (its soft edge) reaches higher. `floatGap` stands a floating control over `top`. Pass the bar's `safeArea`,
 * `minimized` and whether it shows an `accessory`.
 */
export function useTabBarMetrics({ safeArea = true, minimized = false, accessory = false }: TabBarMetricsOptions = {}): TabBarMetrics {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const above = (capsuleHeight: number, bottom: number, accessoryHeight: number, accessoryGap: number) => ({
    capsuleHeight,
    bottom,
    accessoryHeight,
    accessoryGap,
    top: bottom + capsuleHeight + (accessoryHeight > 0 ? accessoryGap + accessoryHeight : 0),
    floatGap: theme.isAndroid ? theme.length("--tab-bar-float-gap-android", 14) : theme.length("--tab-bar-float-gap", theme.length("--tab-bar-accessory-gap", 8)),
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
  const minimizedNow = useRef(false)
  const anchor = useRef(0)
  const setMinimized = useCallback((next: boolean) => {
    minimizedNow.current = next
    setMinimizedState(next)
  }, [])
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = minimizeStep(anchor, minimizedNow.current, event)
      if (next != null) setMinimized(next)
    },
    [setMinimized],
  )
  return { minimized, onMinimizedChange: setMinimized, onScroll, scrollEventThrottle: 16 }
}

/**
 * One scroll event's turn of the bar, as the web hook: the anchor follows the scroll while it runs the current way
 * (down while minimized, up while expanded), so a turn back of MINIMIZE_AFTER points from its farthest point flips the
 * bar; the top expands it. The offset is held within the content, so a bounce past its end is no turn (a list flung to
 * its end keeps the bar minimized). The bar's next state, or null to keep it.
 */
export function minimizeStep(anchor: { current: number }, minimized: boolean, event: NativeSyntheticEvent<NativeScrollEvent>): boolean | null {
  const { contentOffset, contentSize, layoutMeasurement, contentInset } = event.nativeEvent
  const end = Math.max(0, contentSize.height + (contentInset?.bottom ?? 0) - layoutMeasurement.height)
  const y = Math.min(contentOffset.y, end)
  if (y <= 0) {
    anchor.current = 0
    return minimized ? false : null
  }
  const delta = y - anchor.current
  if (minimized ? delta < 0 : delta > 0) {
    if (Math.abs(delta) < MINIMIZE_AFTER) return null
    anchor.current = y
    return !minimized
  }
  anchor.current = y
  return null
}

/** The selection pill's mark in a browser (data-plex-tab-pill), the one a page's tests find it by. */
const PILL_MARK = Platform.OS === "web" ? ({ dataSet: { plexTabPill: "" } } as object) : null

const styles = StyleSheet.create({
  iosRow: { flexDirection: "row", alignItems: "flex-end" },
  capsule: { flexDirection: "row", flexShrink: 1, minWidth: 0 },
  capsuleBox: { flexShrink: 1, minWidth: 0 },
  tint: { overflow: "hidden" },
  capsuleRow: { flexDirection: "row", flexShrink: 1, minWidth: 0 },
  hidden: { opacity: 0 },
  tintRow: { position: "absolute" },
  tintTab: { position: "absolute" },
  accessory: { position: "absolute" },
  accessoryGlass: { flex: 1, flexDirection: "row", alignItems: "center", minWidth: 0, overflow: "hidden" },
  accessoryContent: { flex: 1, alignSelf: "stretch", flexDirection: "row", alignItems: "center", minWidth: 0 },
  morph: { position: "absolute" },
  morphClip: { overflow: "hidden", borderRadius: 999 },
  morphRow: { position: "absolute" },
  center: { alignItems: "center", justifyContent: "center" },
  iosItem: { alignItems: "center", gap: 1, borderRadius: 999 },
  pill: { position: "absolute", borderRadius: 999 },
  iosIcon: { alignItems: "center", justifyContent: "center" },
  iosBadge: { position: "absolute", left: "50%", alignItems: "center", justifyContent: "center" },
  androidIconBox: { width: 24, height: 24 },
  // A frame 0 wide at the 24dp icon's middle and top (4 under the tab's top over a label): the badge stands from it as
  // Material 3's BadgedBox sets one on its anchor
  androidBadgeFrame: { position: "absolute", top: ANDROID_ICON_TOP, start: "50%", width: 0, height: 0, overflow: "visible" },
  // A box about the counter's middle, which it is centered in whatever its width
  androidCountFrame: {
    position: "absolute",
    top: ANDROID_COUNT_MIDDLE - ANDROID_COUNT_BOX.height / 2,
    start: "50%",
    marginStart: ANDROID_COUNT_PAST - ANDROID_COUNT_BOX.width / 2,
    width: ANDROID_COUNT_BOX.width,
    height: ANDROID_COUNT_BOX.height,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  androidBadge: {
    // The ring outside the 16dp capsule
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
