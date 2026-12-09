import { Children, cloneElement, createContext, Fragment, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Easing, I18nManager, Keyboard, PanResponder, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { useDrawnSearchKeys, useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { keyboardTiming } from "../SystemKeyboard/SystemKeyboard"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Svg, { Path } from "react-native-svg"
import ArrowLeftLg from "../../icons/plex/ArrowLeftLg"
import CheckMd from "../../icons/plex/CheckMd"
import ChevronRightMd from "../../icons/plex/ChevronRightMd"
import EmojiAdd from "../../icons/plex/EmojiAdd"
import PlusLg from "../../icons/plex/PlusLg"
import { focusVisible, lastInputKeyboard, spaceToggles } from "../../internal/a11y"
import { flattenChildren, textOf } from "../../internal/children"
import { isRTL, mirrored, previousKey } from "../../internal/direction"
import { curves, springEasing, springKickEasing, type Spring } from "../../internal/motion"
import { useRipple } from "../../internal/ripple"
import { LiftedCopyContext, RowFrameContext, type RowFrame } from "../../internal/row"
import { useStillCopy } from "../../internal/stillCopy"
import { Glass } from "../../internal/Glass"
import { ACCELERATE_DECELERATE, canTransformGlass, glassOpacity, OpenedOnce, Overlay, useRestored } from "../../internal/Overlay"
import { androidGray, androidSelector, barSurface, withAlpha, dangerText } from "../../theme/material"
import { useAndroidGlass } from "../../internal/BarBackdrop"
import { BarItemContext } from "../Button/Button"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text } from "../Text/Text"

export type MenuAnchor = { x: number; y: number; width: number; height: number }

/** The List row a menu opens from, measured with its trigger, and the radius of its top and bottom corners. */
export type MenuRow = { box: MenuAnchor; radius: RowFrame["radius"]; outline?: string; preview?: ReactNode; setLifted?: (lifted: boolean) => void }

/** A context menu's accessory (ContextMenu.Accessory): its items, its name for assistive technologies and a test id. */
export type MenuAccessory = { children: ReactNode; accessibilityLabel?: string; tail?: boolean; testID?: string }

/**
 * A context menu's accessory bar, a capsule of items over the lifted element (a reactions row, as Messages' Tapback
 * and a messenger's reactions): on iOS a glass capsule 46 tall, its items 36 across at 8 apart and 6 from its ends
 * (5 from its top and foot), More 30 in the middle of the last item's room (the messenger's bar: 7 reactions and More
 * make it 356), its foot 7 over the element; on Android Telegram's glass pill 48dp (the bar controls' glass), items 40
 * at 4 apart, More 32, 8 over the element.
 */
export const ACCESSORY = {
  ios: { height: 46, item: 36, more: 30, gap: 8, pad: 6, off: 7, emoji: 28 },
  android: { height: 48, item: 40, more: 32, gap: 4, pad: 4, off: 8, emoji: 28 },
} as const
type AccessoryLook = (typeof ACCESSORY)["ios"] | (typeof ACCESSORY)["android"]
/**
 * A messenger's reactions bar on iOS (ContextMenu.Accessory `tail`), from its open-source code and measured on its
 * conversations at 430pt @3x: a tail of two drops of the bar's glass toward the element, 16 across with its middle on
 * the bar's foot and 8 across, 2 under it and 3 in from its outer side; the bar's foot 8 over the element; the bar on
 * the side of the element with more room past it, reaching 28 past the element's far edge or starting 27 before its
 * near one, at least 18 from the screen's sides; the large drop 2 past the element's edge on the side it reaches past,
 * 1.5 before it on the other, and no nearer than 23 to the bar's end.
 */
export const ACCESSORY_TAIL = { large: 16, small: 8, gap: 2, inset: 3, off: 8, past: 28, before: 27, edge: 18, end: 23, outside: 2, inside: 1.5 } as const
/**
 * The sheet an accessory bar opens (an accessory with a panel, as ContextMenu.AccessoryEmojiPanel, opened by its More),
 * as WhatsApp's reactions sheet on a 430pt phone at 3x: it comes up from the screen's foot to the bar's, edge to edge,
 * at least half the screen tall (over the bar where the bar stands lower), the bar and the element staying where they
 * stood under a dimming of 30% black that comes with it; top corners of 38, the kit's sheet's; a grabber 40×5 in its
 * middle 5 under its top, in the secondary label's gray, on the grouped background. A drag down from its top or a press
 * on the dimming closes the menu. The menu fades out as it comes. iOS: up on a spring with no bounce to speak of (ζ 0.86
 * at ω 20 rad/s, 420ms). Android: Material's bottom sheet, its top corners 28, its handle 32×4 22 under its top in
 * onSurfaceVariant at 40%, on the low surface container, up on the emphasized decelerate curve over 400ms.
 * Over the keyboard drawn on the web it opens where it will stand once its search brings the keys up, `overKeys` of it
 * over them (--context-menu-sheet-over-keys): its search and the first group's heading and a row and a half of emoji
 * (iOS: 26 + 44 + 5.5 + 26 + 1.5 × 49; Android: 48 + 56 + 8 + 32 + 1.5 × 50).
 */
export const ACCESSORY_PANEL = {
  ios: { radius: 38, grabber: { width: 40, height: 5, top: 5 }, room: 20, minShare: 0.5, dim: 0.3, overKeys: 175 },
  android: { radius: 28, grabber: { width: 32, height: 4, top: 22 }, room: 48, minShare: 0.5, dim: 0.32, overKeys: 219 },
} as const
const ACCESSORY_PANEL_MOTION = {
  ios: { duration: 420, easing: springEasing({ zeta: 0.86, omega: 20 }, 420) },
  android: { duration: 400, easing: Easing.bezier(0.05, 0.7, 0.1, 1) },
}
type AccessoryPanelLook = (typeof ACCESSORY_PANEL)["ios"] | (typeof ACCESSORY_PANEL)["android"]

/** How long a keyboard takes to come or go (iOS's 250ms, Android's a little longer), the trigger measured again after. */
const KEYBOARD_SETTLE = 320

/** The panel an accessory bar opened into: its size and the menu's close. A panel's content draws only inside it. */
export const AccessoryPanelContext = createContext<{
  width: number
  height: number
  /** The room its foot keeps clear: the safe area, none over a keyboard. */
  bottom: number
  close: () => void
} | null>(null)
/** The bar's More opens its panel through this, where the accessory has one. */
const AccessoryExpandContext = createContext<(() => void) | null>(null)

/** A part of an accessory that is its panel (ContextMenu.AccessoryEmojiPanel): its type marked `accessoryPanel`. */
function isAccessoryPanel(node: ReactNode): node is ReactElement {
  return isValidElement(node) && (node.type as { accessoryPanel?: boolean }).accessoryPanel === true
}

/** Where an accessory's sheet stands: its top and height on the screen, edge to edge. */
type PanelFrame = { y: number; height: number }

/**
 * The sheet's frame: its top at the bar's foot, no lower than leaves it `minShare` of the screen, nor than leaves it
 * `overKeys` over the keys its search brings up (`keys`, their height, the web's drawn ones), no higher than the top edge.
 */
function accessoryPanelFrame({ bar, screen, topEdge, look, keys = 0, overKeys = 0 }: { bar: { top: number; height: number }; screen: { height: number }; topEdge: number; look: AccessoryPanelLook; keys?: number; overKeys?: number }): PanelFrame {
  const y = Math.max(topEdge, Math.min(bar.top + bar.height, screen.height * (1 - look.minShare), keys > 0 ? screen.height - keys - overKeys : Infinity))
  return { y, height: screen.height - y }
}

/**
 * A value held as it was while `held`: the menu's keyboard while its sheet is open, so the keys a field outside lets go
 * (the sheet takes their place) and the keys its search brings up move nothing over them.
 */
function useHeldWhile<T>(held: boolean, value: T): T {
  const [kept, setKept] = useState<{ value: T } | null>(null)
  if (held && kept == null) setKept({ value })
  if (!held && kept != null) setKept(null)
  return held && kept != null ? kept.value : value
}

/**
 * The bar's panel coming up as a sheet, on `grow` (0 to 1): the surface's state, reset as the menu opens again. The menu
 * fades out over the first 0.4 of the way and takes no touches once it has begun.
 */
function useAccessoryExpansion(open: boolean, motion: { duration: number; easing: (t: number) => number }, reducedMotion: boolean) {
  const [expanded, setExpanded] = useState(false)
  const [grow] = useState(() => new Animated.Value(0))
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) {
      setExpanded(false)
      grow.stopAnimation()
      grow.setValue(0)
    }
  }
  const expand = useCallback(() => {
    // The sheet takes the keys' place, as iOS's emoji keys take the text keys': a field outside lets them go (on the
    // web the focus coming into the sheet does it)
    if (Platform.OS !== "web") Keyboard.dismiss()
    setExpanded(true)
    grow.stopAnimation()
    if (reducedMotion) return grow.setValue(1)
    Animated.timing(grow, { toValue: 1, duration: motion.duration, easing: motion.easing, useNativeDriver: false }).start()
  }, [grow, motion, reducedMotion])
  const menuFade = useMemo(() => grow.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: "clamp" }), [grow])
  return { expanded, grow, expand, menuFade }
}

/** On the web a part that has gone is inert: out of the keyboard's way as well as the pointer's and the screen reader's. */
const inertAs = (inert: boolean) => (node: unknown) => {
  if (Platform.OS === "web" && node) (node as { inert?: boolean }).inert = inert
}
const INERT = inertAs(true)
const LIVE = inertAs(false)

/**
 * The menu beside an accessory: once the bar opens its panel's sheet the menu fades out, takes no touches and is hidden
 * from assistive technologies (inert on the web, so Tab from the panel never reaches its items). A menu with no
 * accessory is drawn as it is.
 */
function AccessoryMenuShade({ on, expanded, fade, children }: { on: boolean; expanded: boolean; fade: Animated.AnimatedInterpolation<number>; children: ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <Animated.View
      ref={expanded ? INERT : LIVE}
      pointerEvents={expanded ? "none" : "box-none"}
      accessibilityElementsHidden={expanded}
      importantForAccessibility={expanded ? "no-hide-descendants" : "auto"}
      {...(Platform.OS === "web" && expanded ? ({ "aria-hidden": true } as object) : null)}
      style={[StyleSheet.absoluteFill, { opacity: fade }]}
    >
      {children}
    </Animated.View>
  )
}

/** The least height of a menu beside an accessory's element where the screen leaves it less: a row, the rest scrolling. */
const ACCESSORY_MENU_MIN = 48
const AccessoryLookContext = createContext<AccessoryLook | null>(null)

export type Measurable = {
  measureInWindow?: (callback: (x: number, y: number, width: number, height: number) => void) => void
  measure?: (callback: (x: number, y: number, width: number, height: number, pageX: number, pageY: number) => void) => void
}

type MenuContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  anchor: MenuAnchor | null
  /** The List row the trigger stands in. */
  row: MenuRow | null
  /** The trigger stands in a bar (Android's header menu: the bar's glass). */
  header: boolean
  setHeader: (header: boolean) => void
  /** The trigger stands in a bottom bar (iOS: the menu stands as UIKit sets a bottom bar's). */
  bottomBar: boolean
  setBottomBar: (bottom: boolean) => void
  setTrigger: (node: Measurable | null) => void
  setRowFrame: (frame: RowFrame | null) => void
  /** Measures the trigger again, as it moves while the menu is open. */
  place: () => void
  /** The panel stands on the trigger (iOS): the trigger is not drawn until the menu has gone back into it. */
  covered: boolean
  setCovered: (covered: boolean) => void
}
const MenuContext = createContext<MenuContextValue | null>(null)

/** Closes the menu once an item is chosen; also used by Select. */
const SurfaceContext = createContext<{ close: () => void; check: boolean; multiple?: boolean; radio?: boolean; openSub?: (sub: OpenSub) => void; refreshSub?: (owner: object, items: ReactNode) => void; subOpen?: boolean; header?: boolean }>({ close: () => {}, check: false })

export type MenuProps = {
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/** Measures an element where the overlay lays the menu out. */
export function measure(node: Measurable | null, done: (anchor: MenuAnchor) => void) {
  // Android's window measure starts under the status bar, while the overlay's Modal draws under it
  // (statusBarTranslucent): the place in the root view, which draws from the screen's top edge to edge, is the Modal's
  if (Platform.OS === "android" && node?.measure) {
    node.measure((_x, _y, width, height, pageX, pageY) => done({ x: pageX, y: pageY, width, height }))
    return
  }
  if (!node?.measureInWindow) return done({ x: 0, y: 0, width: 0, height: 0 })
  node.measureInWindow((x, y, width, height) => done({ x, y, width, height }))
}

/**
 * Where a menu's trigger stands, and the List row it stands in: measured as the menu opens (`place`, then `then`), and
 * again while it is open when the window turns or resizes. A measure that comes back after a newer one, or after the
 * menu closed, is dropped.
 */
export function useMenuAnchor(open: boolean) {
  const trigger = useRef<Measurable | null>(null)
  const rowFrame = useRef<RowFrame | null>(null)
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null)
  const [row, setRow] = useState<MenuRow | null>(null)
  const generation = useRef(0)
  const { width, height } = useWindowDimensions()
  const place = useCallback((then?: () => void) => {
    const own = ++generation.current
    measure(trigger.current, (box) => {
      if (own !== generation.current) return
      const frame = rowFrame.current
      if (!frame) {
        setAnchor(box)
        setRow(null)
        then?.()
        return
      }
      measure(frame.node.current as Measurable | null, (rowBox) => {
        if (own !== generation.current) return
        setAnchor(box)
        setRow({ box: rowBox, radius: frame.radius, preview: frame.preview, setLifted: frame.setLifted })
        then?.()
      })
    })
  }, [])
  useEffect(() => {
    if (open) place()
    else generation.current++
  }, [open, width, height, place])
  const setTrigger = useCallback((node: Measurable | null) => {
    trigger.current = node
  }, [])
  const setRowFrame = useCallback((frame: RowFrame | null) => {
    rowFrame.current = frame
  }, [])
  return { anchor, row, place, setTrigger, setRowFrame }
}

/**
 * A menu of actions from a trigger: iOS 26's pop-up menu (glass, radius 34, 250 wide, 17/20 rows of 42 with the
 * symbol at the leading edge, `--menu-*` of the phone layer), Android's popup (white, 12dp corners, 48dp
 * items in Regular 16, groups parted by an 8dp band, a chosen option checked at the start (at the end beside an icon), unrolling from its
 * trigger). Opened from a List row (a row's ⋮), Android dims the screen to black at 40% around the row, which stays
 * lit, and sets the popup 8 under the row at its end edge. Parts as @plexui/ui: `Menu.Trigger`, `Menu.Content`,
 * `Menu.Item`, `Menu.Separator`, `Menu.Label`.
 */
function MenuRoot({ children, open: openProp, onOpenChange }: MenuProps) {
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  // A menu opened from outside (the controlled `open`) is placed at its trigger too
  const { anchor, row, place, setTrigger, setRowFrame } = useMenuAnchor(open)
  // A keyboard coming or going under an open menu moves what opened it (a chat composer's add rides the keyboard): the
  // menu follows its trigger, measured again as the keyboard moves and once it has settled, never left where it was
  const keyboardHeight = useKeyboardHeight(open)
  const drawnKeyboard = useKeyboardInset()
  const keyboardTop = Platform.OS === "web" ? drawnKeyboard : keyboardHeight
  const placedOver = useRef(keyboardTop)
  useEffect(() => {
    if (placedOver.current === keyboardTop) return
    placedOver.current = keyboardTop
    if (!open) return
    place()
    const settled = setTimeout(() => place(), KEYBOARD_SETTLE)
    return () => clearTimeout(settled)
  }, [keyboardTop, open, place])
  const [header, setHeader] = useState(false)
  const [bottomBar, setBottomBar] = useState(false)
  const [covered, setCovered] = useState(false)
  // Listens for the input from the start, so a menu opened from the keyboard knows it (the web)
  useEffect(() => {
    lastInputKeyboard()
  }, [])
  const setOpen = (next: boolean) => {
    const apply = () => {
      if (openProp === undefined) setOwn(next)
      onOpenChange?.(next)
    }
    if (next) place(apply)
    else apply()
  }
  return <MenuContext.Provider value={{ open, setOpen, anchor, row, header, setHeader, bottomBar, setBottomBar, setTrigger, setRowFrame, place: () => place(), covered, setCovered }}>{children}</MenuContext.Provider>
}
MenuRoot.displayName = "Menu"

function useMenu(part: string) {
  const context = useContext(MenuContext)
  if (!context) throw new Error(`${part} must be inside a Menu`)
  return context
}

/**
 * The menu's place: a trigger or an anchor in a List row tells the menu its row, one in a bar that it is the bar's. A
 * still copy of one (a stack's bar drawn on the screen it leaves) tells the menu nothing: the live one stands for it.
 */
function useMenuPlace(part: string) {
  const menu = useMenu(part)
  const { setRowFrame, setHeader, setBottomBar } = menu
  const copy = useStillCopy()
  // A trigger in a List row tells the menu its row; one in a bar that it is the bar's (Android's header menu), and
  // whether the bar is a bottom one
  const frame = useContext(RowFrameContext)
  const bar = useContext(BarItemContext)
  const inBar = bar != null
  const inBottomBar = bar?.bottom === true
  useLayoutEffect(() => {
    if (copy) return
    setRowFrame(frame)
    return () => setRowFrame(null)
  }, [copy, frame, setRowFrame])
  useLayoutEffect(() => {
    if (copy) return
    setHeader(inBar)
    setBottomBar(inBottomBar)
    return () => {
      setHeader(false)
      setBottomBar(false)
    }
  }, [copy, inBar, inBottomBar, setHeader, setBottomBar])
  return copy ? { ...menu, setTrigger: undefined, place: undefined } : menu
}

type MenuTriggerProps = { children: ReactElement<{ onPress?: (event: GestureResponderEvent) => void }>; style?: StyleProp<ViewStyle> }

/** Whether this part stands in a still copy of a moving bar without its menu (set round the old screen's bar). */
function useUnwired() {
  const copy = useStillCopy()
  const context = useContext(MenuContext)
  return copy && context == null
}

/** The element that opens the menu: a Button or anything with `onPress`. */
function MenuTrigger(props: MenuTriggerProps) {
  // A still copy of a moving bar holding the trigger without its menu (set round the old screen's bar) draws the element
  return useUnwired() ? <View style={[styles.trigger, props.style]}>{props.children}</View> : <WiredMenuTrigger {...props} />
}

/**
 * A trigger the menu stands on (iOS) goes as the drop shows: it squeezes to 0.6 of its width and fades in 50ms, as
 * UIKit's button turns into its menu (iOS 27.2, the simulator at 60fps); it shows again at once as the menu has gone.
 */
export function useCoveredStyle(covered: boolean) {
  const theme = useTheme()
  const [gone] = useState(() => new Animated.Value(covered ? 1 : 0))
  useEffect(() => {
    gone.stopAnimation()
    if (!covered || theme.reducedMotion) {
      gone.setValue(covered ? 1 : 0)
      return
    }
    gone.setValue(0)
    const run = Animated.timing(gone, { toValue: 1, duration: 50, easing: Easing.out(Easing.quad), useNativeDriver: false })
    run.start()
    return () => run.stop()
  }, [covered, gone, theme.reducedMotion])
  // Only while covered: a transform over a glass button would stop its blur on the web. Gone, the trigger takes its
  // size again, unseen, so a menu that measures it again (on a scroll, a turn of the screen) stands where it did
  return covered
    ? {
        opacity: gone.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        transform: [
          { scaleX: gone.interpolate({ inputRange: [0, 0.999, 1], outputRange: [1, 0.6, 1] }) },
          { scaleY: gone.interpolate({ inputRange: [0, 0.999, 1], outputRange: [1, 0.9, 1] }) },
        ],
      }
    : null
}

function WiredMenuTrigger({ children, style }: MenuTriggerProps) {
  const { open, setOpen, setTrigger, place, covered } = useMenuPlace("Menu.Trigger")
  const coveredStyle = useCoveredStyle(covered)
  const onPress = isValidElement(children) ? children.props.onPress : undefined
  const child = isValidElement(children)
    ? cloneElement(children, {
        onPress: (event: GestureResponderEvent) => {
          onPress?.(event)
          setOpen(!open)
        },
        "aria-haspopup": "menu",
        "aria-expanded": open,
      } as Record<string, unknown>)
    : children
  return (
    // A trigger that moves while its menu is open takes the menu with it
    // A trigger the panel stands on is not drawn while it does (iOS), as UIKit turns a button into its menu: the end of
    // a capsule would show past the panel's rounder corner, and a wide button's ends on both sides of it
    <Animated.View ref={setTrigger as never} collapsable={false} onLayout={open && place ? place : undefined} style={[styles.trigger, style, coveredStyle]}>
      {child}
    </Animated.View>
  )
}
MenuTrigger.displayName = "Menu.Trigger"

/**
 * Where the menu stands when something else opens it through `open`: a List row whose press opens the menu, its More
 * drawn at the end as a mark, not a button (a button inside the row's button would be a second control). The menu
 * stands at the anchor as at a trigger.
 */
function MenuAnchorPoint(props: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return useUnwired() ? <View style={[styles.trigger, props.style]}>{props.children}</View> : <WiredMenuAnchor {...props} />
}

function WiredMenuAnchor({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { open, setTrigger, place } = useMenuPlace("Menu.Anchor")
  return (
    <View ref={setTrigger as never} collapsable={false} onLayout={open && place ? place : undefined} style={[styles.trigger, style]}>
      {children}
    </View>
  )
}
MenuAnchorPoint.displayName = "Menu.Anchor"

export type MenuContentProps = {
  children: ReactNode
  /**
   * The menu's edge that lines up with the trigger's (`start` is the right edge in a right-to-left layout), or
   * `center` for the menu centred on the trigger. By default iOS places it as UIKit does, by where the trigger
   * stands: in the screen's leading third at its leading edge, in the trailing third at its trailing edge, else
   * centred on it; Android at its start edge, as its popup menu.
   */
  align?: "start" | "center" | "end"
  /** @default 250 on iOS; on Android the popup fits its items, 196 to 288 */
  width?: number
  /**
   * Several options to pick: a press on an item with `checked` checks or unchecks it and the menu stays open; its items
   * read as checkboxes. @default false
   */
  multiple?: boolean
  /**
   * The menu opens over its trigger, as Android's popup and the web's phone menu; `false` opens it under the trigger,
   * its top at the trigger's bottom edge, as Material's dropdown menu under a chip. @default true
   */
  cover?: boolean
  "aria-label"?: string
  testID?: string
}

function MenuContent(props: MenuContentProps) {
  // A still copy opens nothing: without its menu it draws nothing either
  return useUnwired() ? null : <WiredMenuContent {...props} />
}

function WiredMenuContent(props: MenuContentProps) {
  const menu = useMenu("Menu.Content")
  const theme = useTheme()
  // A menu whose items say `checked` (true or false) is a set of options: it keeps the checkmark's column, as Select's
  const check = hasCheckedItems(props.children)
  // iOS: a List row's menu of actions lifts the row over the dim, as iOS's context menu over a row (Phone's recents,
  // Files' rows; a teammate's, the owner's): the row drawn again on its card, hidden under it, the menu 16 under it or
  // over it near the screen's end, in its own order and with no title. A picker's menu stays at its chevrons
  const lift = theme.isIOS && !check && menu.row?.preview != null ? menu.row : null
  const { setCovered } = menu
  const setLifted = lift?.setLifted
  const cover = useCallback(
    (covered: boolean) => {
      setCovered(covered)
      setLifted?.(covered)
    },
    [setCovered, setLifted],
  )
  if (lift) {
    const radius = Math.min(theme.length("--context-menu-preview-radius", 30), lift.box.height / 2)
    return <MenuSurface {...props} check={false} open={menu.open} anchor={lift.box} context={{ preview: lift.preview, radius, hides: true }} onClose={() => menu.setOpen(false)} onCover={cover} />
  }
  return <MenuSurface {...props} check={check} open={menu.open} anchor={menu.anchor} row={menu.row} header={menu.header} bottomBar={menu.bottomBar} nearFirst onClose={() => menu.setOpen(false)} onCover={menu.setCovered} />
}

export function hasCheckedItems(children: ReactNode): boolean {
  return Children.toArray(children).some((child) =>
    isValidElement<{ checked?: boolean; children?: ReactNode }>(child) ? child.props.checked !== undefined || ((child.type === Fragment || child.type === MenuRadioItems) && hasCheckedItems(child.props.children)) : false,
  )
}
MenuContent.displayName = "Menu.Content"

/** Some item draws an icon (a row draws one only when its `icon` is truthy): its words then start after it (61 in). */
function hasIconItems(children: ReactNode): boolean {
  return Children.toArray(children).some((child) =>
    isValidElement<{ icon?: ReactNode; children?: ReactNode }>(child)
      ? !!child.props.icon ||
        ((child.type === Fragment || child.type === MenuRadioItems) && hasIconItems(child.props.children)) ||
        // A submenu's row is its trigger; its content opens apart
        (child.type === MenuSub && hasIconItems(Children.toArray(child.props.children).filter((part) => !isValidElement(part) || part.type !== MenuSubContent)))
      : false,
  )
}

/** Whether the items of an Android label's group draw icons, so the label stands on their words' line. */
const LabelIconsContext = createContext(false)

/**
 * The items with each Menu.Label told whether its own group, the items up to the next label or separator, draws icons:
 * on Android a label stands on its items' line of words, 18 in, or 61 after their icons.
 */
function groupLabels(children: ReactNode): ReactNode {
  const items = flattenChildren(children)
  return items.map((item, index) => {
    if (!isValidElement(item) || item.type !== MenuLabel) return item
    let icons = false
    for (let next = index + 1; next < items.length; next++) {
      const one = items[next]
      if (isValidElement(one) && (one.type === MenuLabel || one.type === MenuSeparator)) break
      if (hasIconItems(one)) {
        icons = true
        break
      }
    }
    return (
      <LabelIconsContext.Provider key={item.key ?? `label-${index}`} value={icons}>
        {item}
      </LabelIconsContext.Provider>
    )
  })
}

type SurfaceProps = MenuContentProps & {
  open: boolean
  anchor: MenuAnchor | null
  onClose: () => void
  check?: boolean
  /** The List row the menu opens from: on Android the screen dims around it and the popup stands under it. */
  row?: MenuRow | null
  /** Opened from a bar's button: on Android the header menu, in the bar's glass. */
  header?: boolean
  /**
   * A context menu's touch and hold (ContextMenu) on Android: Telegram's, the screen dimmed by its chat's 20% black
   * around the element, the popup 200 wide at the least.
   */
  hold?: boolean
  /**
   * Opened from a bottom bar's button: on iOS it stands 3pt past the button's side, as UIKit sets a bottom bar's menu
   * (iOS 27.2, ref-app menus-bar4: 24.33 from the screen's side under a button 27.33 from it).
   */
  bottomBar?: boolean
  /**
   * A button's menu (Menu.Content): opened up from its button, its first item stands nearest the button, as UIKit's
   * automatic order lists a menu from where it is touched, on Android too, so a menu reads in one order on both. A
   * context menu over its element and a field's list keep their order.
   */
  nearFirst?: boolean
  /**
   * A context menu's touch and hold (ContextMenu): on iOS the screen dims and blurs but the element, drawn again
   * over the dimming as its lifted `preview`, and the menu stands 16 from it, by the third of the screen it is in. On
   * Android (with `row`, an element that draws its own shape) the same dim and blur and the copy, Android's bar over it
   * and its popup under it, the three moved together to fit.
   */
  context?: { preview: ReactNode; radius: number; bare?: boolean; hides?: boolean }
  /** A context menu's accessory (ContextMenu.Accessory): a bar of items over the lifted element, the menu under it. */
  accessory?: MenuAccessory | null
  /**
   * Told on iOS whether the panel stands on its trigger once it is placed, and false once the menu has gone back into
   * it: the trigger is hidden meanwhile, whatever its size, as UIKit turns a menu's source into the menu. A field whose
   * list opens under it and a context menu's element stay.
   */
  onCover?: (covered: boolean) => void
}

/** How far past a bottom bar's button its menu's side stands (iOS 27.2). */
const BAR_MENU_OUT = 3

/**
 * A button's menu opened up from it, listed from the button: its groups (each begun by a separator or a label) in the
 * other order, the items of each the other way round under its label, as UIKit's automatic order puts the first item
 * nearest where the menu is touched (iOS 27.2, ref-app menus-bar4 and menu-wide-bottom: Select, View as Gallery, then
 * Delete All after a separator, read from the foot up). A label keeps its own items under it, a separator stays
 * between the groups it stood between. Keys are made again from each item's place in the nesting, so fragments keep
 * their items apart.
 */
function nearestFirst(children: ReactNode, path = ""): ReactNode[] {
  const flat: ReactNode[] = []
  const flatten = (nodes: ReactNode, at: string) =>
    Children.toArray(nodes).forEach((child, index) => {
      if (!isValidElement<{ children?: ReactNode }>(child)) return flat.push(child)
      const key = `${at}${child.key ?? index}`
      if (child.type === Fragment) return flatten(child.props.children, `${key}/`)
      flat.push(child.type === MenuRadioItems ? cloneElement(child, { key }, nearestFirst(child.props.children, `${key}/`)) : cloneElement(child, { key }))
    })
  flatten(children, path)
  const isA = (child: ReactNode, type: unknown) => isValidElement(child) && child.type === type
  // Each group with what stood before it: a separator, or nothing where a label began it
  const groups: { before: ReactNode; items: ReactNode[] }[] = [{ before: null, items: [] }]
  for (const child of flat) {
    const last = groups[groups.length - 1]
    if (isA(child, MenuSeparator)) groups.push({ before: child, items: [] })
    else if (isA(child, MenuLabel) && last.items.length > 0) groups.push({ before: null, items: [child] })
    else last.items.push(child)
  }
  return groups.flatMap((_, index) => {
    const at = groups.length - 1 - index
    const { items } = groups[at]
    const between = index > 0 ? groups[at + 1].before : null
    return [
      ...(between != null ? [between] : []),
      ...items.filter((child) => isA(child, MenuLabel)),
      ...items.filter((child) => !isA(child, MenuLabel)).reverse(),
    ]
  })
}

/**
 * A long menu scrolls inside the screen. One listed from its button (opened up) starts at its foot, its first item
 * nearest the button, as UIKit shows a long menu's first items wherever they stand.
 */
function MenuScroll({ fromFoot, children, style, onLayout }: { fromFoot: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; onLayout?: (event: LayoutChangeEvent) => void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  // Its own height and its content's, as they come: it goes to its foot once, when it first runs past the screen or
  // learns it opened up (its place is known once it is measured, after both heights came)
  const heights = useRef({ own: 0, content: 0, placed: false })
  const place = useCallback(
    (next: Partial<{ own: number; content: number }>) => {
      const at = Object.assign(heights.current, next)
      if (!fromFoot || at.placed || at.own <= 0 || at.content <= at.own + 1) return
      at.placed = true
      scroll.current?.scrollToEnd({ animated: false })
    },
    [fromFoot],
  )
  useLayoutEffect(() => place({}), [place])
  return (
    <ScrollView
      ref={scroll}
      style={style ?? styles.scroll}
      bounces={false}
      onLayout={(event) => {
        place({ own: event.nativeEvent.layout.height })
        onLayout?.(event)
      }}
      onContentSizeChange={(_, height) => place({ content: height })}
    >
      {children}
    </ScrollView>
  )
}

/** The floating panel of a menu, placed under its anchor (over it when the screen ends first). */
export function MenuSurface(props: SurfaceProps) {
  const theme = useTheme()
  return theme.isAndroid ? <AndroidMenuSurface {...props} /> : <IOSMenuSurface {...props} />
}

/** iOS 26's pop-up menu: glass, a submenu over the menu at its row while the menu steps back. */
function IOSMenuSurface({ open, anchor, onClose, align, width, check = false, multiple = false, cover, context, accessory: accessoryProp, onCover, bottomBar = false, nearFirst = false, children, "aria-label": ariaLabel, testID }: SurfaceProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  // The keyboard's top from the screen's bottom edge: iOS keeps a field's keyboard up over a menu's window, and the web
  // keeps the drawn one up under a menu opened over a field
  const keyboardHeight = useKeyboardHeight(open)
  const drawnKeyboard = useKeyboardInset()
  const keyboardTop = Platform.OS === "web" ? drawnKeyboard : keyboardHeight
  // Unknown until the panel's first layout, which stands off the screen: a guess would show it flip
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [barSize, setBarSize] = useState<Size | null>(null)
  const { expanded, grow, expand, menuFade } = useAccessoryExpansion(open, ACCESSORY_PANEL_MOTION.ios, theme.reducedMotion)
  // While its sheet is open the menu stands where it stood, whatever the keys do under it
  const keysUnder = useHeldWhile(expanded, keyboardTop)
  const searchKeys = useDrawnSearchKeys()
  const overKeys = theme.length("--context-menu-sheet-over-keys", ACCESSORY_PANEL.ios.overKeys)
  const [sub, setSub] = useState<OpenSub | null>(null)
  // The submenu's height, measured off the screen before it shows; the menu's step (0 to 1) back behind it
  const [subHeight, setSubHeight] = useState<number | null>(null)
  const [step] = useState(() => new Animated.Value(0))
  // The submenu's clocks (SUB), each 0 to 1 at an even pace: its unrolling from its row, and its going back into the
  // row from where it stood (`leaving`)
  const [subClock] = useState(() => new Animated.Value(0))
  const [subBack] = useState(() => new Animated.Value(0))
  const [leaving, setLeaving] = useState<SubFrom | null>(null)
  // The morph's clocks (MORPH), each 0 to 1 at an even pace: the opening's, and the closing's, which starts from where
  // the menu stood as it closed (mid-opening as well)
  const [clock] = useState(() => new Animated.Value(0))
  const [back] = useState(() => new Animated.Value(0))
  const [closing, setClosing] = useState<MorphFrom | null>(null)
  // A row lifted as the preview: its card is the copy's own height (drawn without the row's chevron, its words may take
  // a line fewer), standing from the row's top, so the copy's words stand where the row's were
  const [copyRows, setCopyRows] = useState(0)
  const [copyHeight, setCopyHeight] = useState<number | null>(null)
  const liftRow = useCallback((row: boolean) => setCopyRows((count) => count + (row ? 1 : -1)), [])
  const fitsCopy = context != null && !context.bare && copyRows > 0
  const [wasOpen, setWasOpen] = useState(open)
  // Each opening lays the panel out anew: a menu opened again while it still leaves keeps its view, whose size does
  // not change, so it would report no layout and stay where it is measured, off the screen
  const [openings, setOpenings] = useState(0)
  if (wasOpen !== open) {
    setWasOpen(open)
    // Each opening measures again: its items may have changed, and it opens at the menu, not at a submenu
    if (open) {
      setOpenings((count) => count + 1)
      setSize(null)
      setBarSize(null)
      setSub(null)
      setLeaving(null)
      // A menu closed over its submenu comes back whole
      step.setValue(0)
      subClock.setValue(0)
      clock.setValue(0)
      setClosing(null)
    }
  }
  const box = anchor ?? { x: window.width / 2, y: window.height / 2, width: 0, height: 0 }
  const panelWidth = width ?? theme.length("--menu-default-width", 250)
  const measured = panelWidth
  const height = size?.height ?? 0
  // A menu opens over its trigger, its top on the trigger's top (or its bottom on the trigger's bottom when it does
  // not fit under it): the web's phone menu (its top and end edge on the trigger's). A dropdown field's list opens 8
  // from the field's edge
  const over = cover !== false
  const gap = 8
  // At least 30 from the top and the bottom and 12 from the sides, as the web's phone menu keeps (its collision padding)
  const margin = 12
  const topEdge = Math.max(insets.top + 8, 30)
  // A keyboard up under the menu (one opened over a field, a chat composer's add) ends the room as the screen's edge
  const bottomEdge = Math.max(insets.bottom + 8, 30, keysUnder > 0 ? keysUnder + 8 : 0)
  const rtl = isRTL()
  // UIKit lines a button's menu up by where the button stands, as it places a context menu (ref-app menus-context):
  // in the left third at the button's left edge, in the right third at its right edge, else centred on it; `align`
  // sets the edge
  const centre = box.x + box.width / 2
  const edge =
    align === "center" ? "centre"
    : align != null ? ((align === "start") !== rtl ? "left" : "right")
    : centre < window.width / 3 ? "left"
    : centre > (window.width * 2) / 3 ? "right"
    : "centre"
  // A bottom bar's button: its menu's side 3pt past the button's, as UIKit sets it (iOS 27.2, ref-app menus-bar4: 24.33
  // from the screen's side under a button 27.33 from it)
  const out = bottomBar && context == null ? BAR_MENU_OUT : 0
  let left = edge === "left" ? box.x - out : edge === "right" ? box.x + box.width + out - measured : centre - measured / 2
  left = Math.max(margin, Math.min(left, window.width - measured - margin))
  const below = over ? box.y : box.y + box.height + gap
  const fitsBelow = below + height <= window.height - bottomEdge
  // Opened up over its trigger, its foot on the trigger's but no lower than the safe area's: a bottom bar's button
  // reaches 6 under it, the menu's foot at the safe area's (iOS 27.2, menus-bar4: 840 over a button down to 846)
  const above = over ? Math.min(box.y + box.height, window.height - Math.max(insets.bottom, keysUnder)) - height : box.y - gap - height
  let top = size == null ? -window.height - 1000 : fitsBelow ? below : Math.max(topEdge, above)
  // It grows from the middle of the edge it is tied to: its top as it opens down, its bottom as it opens up
  let opensUp = size != null && !fitsBelow
  // A preview wider than the screen less 16 a side is scaled down about its middle to fit, as iOS 27.2 shrinks a
  // lifted cell or card, and one partly off the screen is moved in to 16 from its side; one on the screen and no wider
  // stays where it is, as Messages keeps a bubble whose tail reaches nearer the side than 16: `seen` is where it shows
  const fit = 16
  const fitScale = context && box.width > window.width - fit * 2 ? (window.width - fit * 2) / box.width : 1
  const seenWidth = box.width * fitScale
  // The card's own height: the row's, or a lifted row copy's once it is drawn
  const cardHeight = fitsCopy && copyHeight != null ? copyHeight : box.height
  const seenHeight = cardHeight * fitScale
  const staysPut = fitScale === 1 && box.x >= 0 && box.x + box.width <= window.width
  const seen = {
    x: context && box.width > 0 && !staysPut ? Math.max(fit, Math.min(box.x + (box.width - seenWidth) / 2, window.width - fit - seenWidth)) : box.x,
    // At the row's top as it is seen: a row copy's card shorter than the row keeps its words where the row's were
    y: box.y + (box.height - box.height * fitScale) / 2,
    width: seenWidth,
    height: seenHeight,
  }
  let previewTop = seen.y
  // The accessory's bar over the element, measured off the screen as the panel is
  const accessory = context ? (accessoryProp ?? null) : null
  const barHeight = accessory ? (barSize?.height ?? ACCESSORY.ios.height) : 0
  const tailed = accessory?.tail === true
  const barOff = tailed ? ACCESSORY_TAIL.off : ACCESSORY.ios.off
  const barRoom = accessory ? barHeight + barOff : 0
  if (context) {
    // iOS 27.2 places a context menu by where the element stands (ref-app menus-context): in the left third at its
    // left edge, in the right third at its right edge, else at its centre; 16 under it, or over it when the element
    // is in the lower half and the menu fits there (the web's ContextMenu, contextMenuPreview)
    const centre = seen.x + seen.width / 2
    left = centre < window.width / 3 ? seen.x : centre > (window.width * 2) / 3 ? seen.x + seen.width - measured : centre - measured / 2
    left = Math.max(margin, Math.min(left, window.width - measured - margin))
    const lift = 16
    const overIt = seen.y - lift - height
    const lower = seen.y + seen.height / 2 > window.height / 2
    if (size != null) {
      // With an accessory the menu stands under the element and the bar over it, as Messages lifts a message between
      // its Tapback and its menu
      opensUp = accessory == null && lower && overIt >= topEdge
      if (opensUp) top = overIt
      else {
        // Where the menu does not fit under the element it lifts the element up with it, as iOS moves the preview, so
        // the menu never covers it; an element too near the top comes down to leave the bar its room
        const floor = topEdge + barRoom
        const from = accessory ? Math.max(seen.y, floor) : seen.y
        const overflow = from + seen.height + lift + height - (window.height - bottomEdge)
        previewTop = overflow > 0 ? Math.max(floor, from - overflow) : from
        top = Math.max(topEdge, Math.min(previewTop + seen.height + lift, window.height - bottomEdge - height))
      }
    }
  }
  // The bar by the third of the screen the element is in, as the menu: at its left edge, its right edge or its middle,
  // 16 from the screen's sides; its foot 7 over the element. A bar with a tail stands as a messenger's (ACCESSORY_TAIL):
  // reaching past the element on its roomier side, its tail at the element's edge there or at its near one
  const barWidth = barSize?.width ?? 0
  const barCentre = seen.x + seen.width / 2
  const roomPast = seen.x < window.width - (seen.x + seen.width)
  const barStart = tailed
    ? roomPast
      ? seen.x + seen.width + ACCESSORY_TAIL.past - barWidth
      : seen.x - ACCESSORY_TAIL.before
    : barCentre < window.width / 3
      ? seen.x
      : barCentre > (window.width * 2) / 3
        ? seen.x + seen.width - barWidth
        : barCentre - barWidth / 2
  const barEdge = tailed ? ACCESSORY_TAIL.edge : fit
  const barLeft = Math.max(barEdge, Math.min(barStart, window.width - barEdge - barWidth))
  const barTop = size == null || barSize == null ? -window.height - 1000 : previewTop - barOff - barHeight
  const barTail = tailed
    ? {
        x: (roomPast ? Math.min(barLeft + barWidth - ACCESSORY_TAIL.end, seen.x + seen.width + ACCESSORY_TAIL.outside) : Math.max(barLeft + ACCESSORY_TAIL.end, seen.x - ACCESSORY_TAIL.inside)) - barLeft,
        out: (roomPast ? 1 : -1) as 1 | -1,
      }
    : undefined
  // The sheet the bar opens, once the bar is placed
  const barPanel = accessory && size != null && barSize != null ? accessoryPanelFrame({ bar: { top: barTop, height: barHeight }, screen: window, topEdge, look: ACCESSORY_PANEL.ios, keys: searchKeys, overKeys }) : null
  // A bar lower than the sheet's top goes up onto it with the element as it comes, as WhatsApp's
  const barLift = barPanel != null ? Math.min(0, barPanel.y - (barTop + barHeight)) : 0
  // The measures are from the screen's left; a phone in a right-to-left layout reads `left` as the start edge
  const swap = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  const horizontal = swap ? { right: left } : { left }
  // With an accessory the menu stands under the element, which stands under the bar: the menu takes at most the room
  // under the element at its highest, so it never covers it (its rows scroll)
  const maxHeight = accessory ? Math.max(ACCESSORY_MENU_MIN, window.height - bottomEdge - (topEdge + barRoom + seen.height + 16)) : window.height - topEdge - bottomEdge
  // The menu steps back behind its submenu and forward again (SUB)
  const stepTo = (to: number) => {
    step.stopAnimation()
    if (theme.reducedMotion) return step.setValue(to)
    Animated.timing(step, { toValue: to, duration: to ? SUB.step.in : SUB.step.out, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
  }
  const openSub = (next: OpenSub) => {
    setSubHeight(null)
    setLeaving(null)
    subBack.stopAnimation()
    subClock.stopAnimation()
    subClock.setValue(0)
    setSub(next)
    stepTo(1)
  }
  // The submenu goes back into its row from where it stands (mid-unrolling as well), and the menu comes forward
  const collapse = () => {
    if (sub == null || leaving != null) return
    stepTo(0)
    if (theme.reducedMotion || subTarget == null) return setSub(null)
    const row = sub
    const target = subTarget
    subClock.stopAnimation((at) =>
      setLeaving({ ...subFrameAt(SUB.open.edges, SUB.open.end, row, target, at), glass: Math.min(1, SUB.open.glass(at)), turn: Math.min(1, at / SUB.open.turn) }),
    )
  }
  // A multiple choice keeps the submenu open: its items follow the app's state while it shows
  const refreshSub = (owner: object, items: ReactNode) => setSub((current) => (current == null || current.owner !== owner || current.items === items ? current : { ...current, items }))
  const surface = { close: onClose, check, multiple, openSub, refreshSub, subOpen: sub != null }
  // A button's menu opened up from it lists its first item nearest the button (UIKit's automatic order)
  const fromFoot = nearFirst && opensUp && context == null
  const items = fromFoot ? nearestFirst(children) : children
  const content = <SurfaceContext.Provider value={surface}>{items}</SurfaceContext.Provider>
  const subItems = sub != null ? <SurfaceContext.Provider value={{ close: onClose, check: hasCheckedItems(sub.items), multiple }}>{sub.items}</SurfaceContext.Provider> : null
  const scale = !theme.reducedMotion && canTransformGlass
  // A menu grows out of its trigger and goes back into it (MORPH), a context menu out of the edge of its element that
  // faces it; with reduced motion a menu fades in place
  const morph = !theme.reducedMotion
  // The drop it grows from: on the trigger's middle, or on the middle of the lifted element's edge toward the menu
  const seedMiddle = context ? { x: seen.x + seen.width / 2, y: opensUp ? previewTop : previewTop + seen.height } : { x: centre, y: box.y + box.height / 2 }
  const seedSize = Math.min(MORPH.seed, panelWidth, height > 0 ? height : MORPH.seed)
  const seed: Frame = { x: seedMiddle.x - seedSize / 2, y: seedMiddle.y - seedSize / 2, width: seedSize, height: seedSize }
  const final: Frame = { x: left, y: top, width: panelWidth, height }
  // The element the menu stands on is hidden while it does, whatever its size, as UIKit turns a menu's source into the
  // menu (ref-app menu-wide, menu-wide-row, menu-tile, 30.11: a full-width button, a row's label and a 300pt tile are
  // all gone under the panel). A menu opened under its trigger and a context menu's element stay
  // A lifted List row (`hides`) is hidden under its copy
  const covers =
    context != null
      ? context.hides === true && size != null
      : anchor != null && size != null && anchor.width > 0 && anchor.x < left + panelWidth && anchor.x + anchor.width > left && anchor.y < top + height && anchor.y + anchor.height > top
  useEffect(() => {
    if (open && size != null) onCover?.(covers)
  }, [open, size, covers, onCover])
  // A surface taken away before it has gone back (Menu.Content unmounted while open, a theme turned to Android's) gives
  // the trigger back
  useEffect(() => () => onCover?.(false), [onCover])
  // The web's keyboard, as the WAI-ARIA menu pattern: focus starts at the chosen item (else the first), the arrows
  // move to the next one and stop at the ends, Home and End go to the first and the last
  const panel = useRef<unknown>(null)
  const subPanel = useRef<unknown>(null)
  const web = Platform.OS === "web"
  const placed = size != null
  // The opening runs as soon as the panel is placed, from the drop on the trigger: a first frame slow to lay out the
  // glass and its rows lands later on the clock rather than holding the menu back. Settled, the glass takes its own
  // corners again. The opening and the closing start before the frame is drawn (layout effects): started after it, a
  // page slow to render (a development build) held the menu still for 50ms or more
  const [settled, setSettled] = useState(false)
  // A menu restored as it stood (OverlayRestore) stands grown at once
  const restored = useRestored(open)
  useLayoutEffect(() => {
    setSettled(false)
    if (!morph || !open || !placed) return
    if (restored) {
      clock.setValue(1)
      setSettled(true)
      return
    }
    clock.setValue(0)
    const run = Animated.timing(clock, { toValue: 1, duration: MORPH.open.duration, easing: Easing.linear, useNativeDriver: false })
    run.start(({ finished }) => finished && setSettled(true))
    return () => run.stop()
  }, [morph, open, placed, clock, restored])
  // The closing starts from where the opening has got to
  useLayoutEffect(() => {
    if (!morph || open || !placed) return
    clock.stopAnimation((at) => {
      back.setValue(0)
      const done = Math.min(at, 1)
      setClosing({
        ...morphAt(MORPH.open, seed, final, done),
        corner: MORPH.open.corner(done),
        glass: MORPH.open.glass(done),
        rows: MORPH.open.rows(done),
        scale: MORPH.rowsStart + (1 - MORPH.rowsStart) * MORPH.open.scale(done),
        blur: MORPH.blur * (1 - MORPH.open.blur(done)),
      })
    })
    // Only as it closes: the frames are the ones it closes from
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useLayoutEffect(() => {
    if (closing == null) return
    const run = Animated.timing(back, { toValue: 1, duration: MORPH.close.duration, easing: Easing.linear, useNativeDriver: false })
    run.start()
    return () => run.stop()
  }, [closing, back])
  useEffect(() => {
    if (!web || !open || !placed) return
    // Opened from the keyboard (a key was the last input and the trigger's focus is visible) the focus goes to the
    // chosen item, else the first; opened by a pointer, or open as the page loads, it goes to the panel, so no item
    // looks focused and the arrows still move into the items
    const keyboard = lastInputKeyboard() && focusVisible((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement ?? null)
    const frame = requestAnimationFrame(() => {
      const items = menuItems(panel.current)
      const target = keyboard ? (items.find((item) => item.getAttribute("aria-checked") === "true") ?? items[0]) : (panel.current as DomItem | null)
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [web, open, placed])
  // A submenu takes the focus as it opens, on its first item from the keyboard; back at the menu, its row has it
  const subShown = sub != null && subHeight != null
  // The web measures the submenu before the browser draws it, so it unrolls from the first frame: React Native Web's
  // onLayout comes a frame later, after a frame of nothing and a second render
  useLayoutEffect(() => {
    if (!web || sub == null || subHeight != null) return
    const height = (subPanel.current as { offsetHeight?: number } | null)?.offsetHeight
    if (height) setSubHeight(height)
  }, [web, sub, subHeight])
  // It unrolls once it is measured, and goes back into its row from where it stood
  useLayoutEffect(() => {
    if (!subShown) return
    if (theme.reducedMotion) return subClock.setValue(1)
    subClock.setValue(0)
    const run = Animated.timing(subClock, { toValue: 1, duration: SUB.open.duration, easing: Easing.linear, useNativeDriver: false })
    run.start()
    return () => run.stop()
  }, [subShown, subClock, theme.reducedMotion])
  useLayoutEffect(() => {
    if (leaving == null) return
    subBack.setValue(0)
    const run = Animated.timing(subBack, { toValue: 1, duration: SUB.close.duration, easing: Easing.linear, useNativeDriver: false })
    run.start(({ finished }) => {
      if (!finished) return
      setSub(null)
      setLeaving(null)
    })
    return () => run.stop()
  }, [leaving, subBack])
  useEffect(() => {
    if (!web || !open || !placed) return
    const keyboard = lastInputKeyboard()
    const frame = requestAnimationFrame(() => {
      const host = (subShown ? subPanel.current : panel.current) as { querySelector?: (selector: string) => DomItem | null } | null
      const items = menuItems(subShown ? host : panel.current)
      const trigger = host?.querySelector?.('[aria-haspopup="menu"]') ?? null
      const target = subShown ? (keyboard ? items[0] : (host as DomItem | null)) : keyboard ? trigger : (panel.current as DomItem | null)
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
    // Only as a submenu shows or goes: the opening's own focus is above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subShown])
  const keysOf = (host: { current: unknown }) => (web ? { onKeyDown: (raw: unknown) => menuKeyDown(raw, host.current) } : null)
  const gutter = theme.length("--menu-gutter", 10)
  const stepBack = { transformOrigin: "50% 0", transform: [{ scale: step.interpolate({ inputRange: [0, 1], outputRange: [1, 0.968] }) }] }
  const glass = { radius: theme.length("--menu-radius", 34), elevation: "raised" as const, fillToken: "--menu-mobile-background" }
  // Off the screen until the panel is measured; then the opening's frames, or the closing's from where it stood
  const side = swap ? "right" : "left"
  const morphing = morph && placed ? (closing ? morphStyle(back, MORPH.close, closing, seed) : morphStyle(clock, MORPH.open, seed, final)) : null
  const morphFrame = morphing ? { [side]: morphing.x, top: morphing.y, width: morphing.width, height: morphing.height } : { [side]: 0, top: -window.height - 1000, width: panelWidth, height: 1 }
  // The drop's corners (half its shorter side) give way to the panel's
  const corner = closing
    ? back.interpolate({ inputRange: [0, 1], outputRange: [closing.corner, 0], easing: MORPH.close.corner })
    : clock.interpolate({ inputRange: [0, 1], outputRange: [0, 1], easing: MORPH.open.corner })
  const short = morphing == null ? null : final.height <= final.width ? morphing.height : morphing.width
  // In a browser the drop is an ellipse, as iOS's is: each corner in shares of the width and the height (RN-web gives
  // every corner the value, where "x% y%" is a corner's two radii), from half of each to the panel's radius
  const radius =
    short == null || (settled && closing == null)
      ? glass.radius
      : web && height > 0
        ? corner.interpolate({ inputRange: [0, 1], outputRange: ["50% 50%", `${(100 * glass.radius) / panelWidth}% ${(100 * glass.radius) / height}%`] })
        : Animated.add(Animated.multiply(Animated.multiply(short, 0.5), Animated.subtract(1, corner)), Animated.multiply(corner, glass.radius))
  // The glass comes up in about 35ms; closing, it fades as it shrinks, from a fifth of the way to four fifths (from
  // where its fade had got to, when it closes as it opens): held whole until it ended on the drop, as iOS's is, the
  // shrinking glass stood out in a browser, a solid blob for 250ms
  const glassFade = closing ? back.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [closing.glass, closing.glass, 0, 0] }) : morphing ? clock.interpolate({ inputRange: [0, 1], outputRange: [0, 1], easing: MORPH.open.glass }) : 1
  // The rows sit in the glass's middle, faint, small and blurred, and swell past their size as they clear; closing, they
  // go down to a fifth as they fade and blur
  const rowsOpacity = closing ? back.interpolate({ inputRange: [0, 1], outputRange: [closing.rows, 0], easing: MORPH.close.rows }) : clock.interpolate({ inputRange: [0, 1], outputRange: [0, 1], easing: MORPH.open.rows })
  const rowsScale = closing
    ? back.interpolate({ inputRange: [0, 1], outputRange: [closing.scale, MORPH.rowsEnd], easing: MORPH.close.scale })
    : clock.interpolate({ inputRange: [0, 1], outputRange: [MORPH.rowsStart, 1], easing: MORPH.open.scale })
  const rowsBlur = closing
    ? back.interpolate({ inputRange: [0, 1], outputRange: [`blur(${closing.blur}px)`, `blur(${MORPH.blur}px)`], easing: MORPH.close.blur })
    : clock.interpolate({ inputRange: [0, 1], outputRange: [`blur(${MORPH.blur}px)`, "blur(0px)"], easing: MORPH.open.blur })
  const morphRows =
    morphing == null
      ? { [side]: 0, top: 0 }
      : {
          [side]: Animated.multiply(Animated.subtract(morphing.width, panelWidth), 0.5),
          top: Animated.multiply(Animated.subtract(morphing.height, height), 0.5),
          opacity: rowsOpacity,
          transform: [{ scale: rowsScale }],
          // A browser blurs them; a phone's view has no blur of its own
          ...(web ? { filter: rowsBlur } : null),
        }
  // The submenu's heading row covers the row that opened it (its top a gutter above), inside the screen
  const subTop =
    sub == null || subHeight == null
      ? -window.height - 1000
      : Math.max(topEdge, Math.min(sub.y - gutter, window.height - bottomEdge - subHeight))
  const subTarget: Frame | null = sub != null && subHeight != null ? { x: left, y: subTop, width: panelWidth, height: subHeight } : null
  // Its glass unrolls from the row's frame to its own (SUB), or goes back into the row; off the screen until measured
  const subFrame =
    sub == null ? null
    : leaving != null ? subFrameStyle(subBack, SUB.close.edges, SUB.close.edges, leaving, sub)
    : subTarget != null ? subFrameStyle(subClock, SUB.open.edges, SUB.open.end, sub, subTarget)
    : null
  const subFrameView = subFrame ? { [side]: subFrame.x, top: subFrame.y, width: subFrame.width, height: subFrame.height } : { [side]: 0, top: -window.height - 1000, width: panelWidth, height: 1 }
  // Its rows stand at their places as the glass goes over them
  const subRows = subFrame && subTarget ? { [side]: Animated.subtract(subTarget.x, subFrame.x), top: Animated.subtract(subTarget.y, subFrame.y) } : { [side]: 0, top: 0 }
  // The glass comes up in about 35ms, and fades as it reaches the row going back; its rows with it
  const subGlass = leaving
    ? subBack.interpolate({ inputRange: [0, SUB.close.fade[0], SUB.close.fade[1], 1], outputRange: [leaving.glass, leaving.glass, 0, 0] })
    : subClock.interpolate({ inputRange: [0, 1], outputRange: [0, 1], easing: SUB.open.glass })
  // The heading's chevron turns down as the submenu opens and forward as it goes (mirrored, it turns the other way)
  const turned = rtl ? -90 : 90
  const subTurn = leaving
    ? subBack.interpolate({ inputRange: SUB.close.turn, outputRange: [`${turned * leaving.turn}deg`, "0deg"], extrapolate: "clamp" })
    : subClock.interpolate({ inputRange: [0, SUB.open.turn], outputRange: ["0deg", `${turned}deg`], extrapolate: "clamp" })
  return (
    <OpenedOnce open={open}>
      <Overlay open={open} onDismiss={onClose} motion="menu" enter={morph ? MORPH.open.duration : undefined} exit={morph ? MORPH.close.duration + 30 : undefined} onExited={() => onCover?.(false)} testID={testID}>
        {(progress, opening) => (
          <>
            {context ? (
              <>
                {/* The page dims (black at 20%, 50% at night) over a 30px blur on the web; the element stays clear */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: theme.color("--context-menu-dimming-background", theme.scheme === "dark" ? "rgba(0, 0, 0, 0.5)" : "rgba(0, 0, 0, 0.2)"), opacity: progress },
                    web ? ({ backdropFilter: "blur(30px)", WebkitBackdropFilter: "blur(30px)" } as ViewStyle) : null,
                  ]}
                />
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.preview,
                    // Drawn at its own size and scaled about its middle onto where it is seen
                    swap ? { right: seen.x + (seen.width - box.width) / 2 } : { left: seen.x + (seen.width - box.width) / 2 },
                    {
                      top:
                        expanded && barLift < 0
                          ? grow.interpolate({ inputRange: [0, 1], outputRange: [previewTop + (seen.height - cardHeight) / 2, previewTop + (seen.height - cardHeight) / 2 + barLift] })
                          : previewTop + (seen.height - cardHeight) / 2,
                      width: box.width,
                      // A row copy's card wraps the copy, from its first frame
                      height: fitsCopy ? undefined : box.height,
                      transform: fitScale < 1 ? [{ scale: fitScale }] : undefined,
                      borderRadius: context.radius,
                      // An element that draws its own shape lifts as it is, as the messenger lifts a message: no card behind
                      // it, no clip and no shadow of its box (its box is not its shape: a photo's reactions under it leave
                      // room at their side, which a shadow drew as a plate)
                      ...(context.bare
                        ? { overflow: "visible" as const }
                        : {
                            backgroundColor: theme.colors.groupedSurface,
                            boxShadow: String(theme.token("--context-menu-preview-shadow") ?? "0 0 32px rgba(0, 0, 0, 0.2)"),
                          }),
                    },
                  ]}
                >
                  <LiftedCopyContext.Provider value={liftRow}>
                    <View onLayout={(event) => setCopyHeight(event.nativeEvent.layout.height)}>{context.preview}</View>
                  </LiftedCopyContext.Provider>
                </Animated.View>
                {accessory ? (
                  <AccessoryBar
                    // Opened again while it still leaves, the bar measures anew, as the panel does
                    key={openings}
                    accessory={accessory}
                    look={ACCESSORY.ios}
                    glass={glass}
                    progress={progress}
                    side={swap ? "right" : "left"}
                    at={{ x: barLeft, y: barTop }}
                    tail={barTail}
                    sheet={ACCESSORY_PANEL.ios}
                    panel={barPanel}
                    lift={barLift}
                    top={topEdge}
                    keyboard={Platform.OS === "web" ? 0 : keyboardHeight}
                    expanded={expanded}
                    grow={grow}
                    onExpand={expand}
                    onSize={(next) => setBarSize(sameSize(next))}
                    room={window.width - 2 * barEdge}
                    close={onClose}
                  />
                ) : null}
              </>
            ) : null}
            <AccessoryMenuShade on={accessory != null} expanded={expanded} fade={menuFade}>
            {morph ? (
              // The glass grows from the drop to the panel, its rows in its middle, clipped to it
              <Animated.View key={openings} style={[styles.surface, morphFrame, scale ? stepBack : null]}>
                {web ? (
                  // On the web the glass and the clip step back by themselves: a transform above the glass would stop its blur
                  <Glass {...glass} style={[StyleSheet.absoluteFill, { opacity: glassFade, borderRadius: radius } as unknown as ViewStyle, !scale ? (stepBack as ViewStyle) : null]} />
                ) : (
                  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: glassFade }]}>
                    <Glass {...glass} style={[StyleSheet.absoluteFill, { borderRadius: radius } as unknown as ViewStyle]} />
                  </Animated.View>
                )}
                <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: radius }, web && !scale ? stepBack : null]}>
                  <Animated.View
                    ref={panel as never}
                    {...(web ? { tabIndex: -1 as const } : null)}
                    {...shownMark(web && !subShown)}
                    accessibilityRole="menu"
                    aria-label={ariaLabel}
                    {...keysOf(panel)}
                    // The rows move as the glass grows, which a phone reports as layouts: only a new size measures again
                    onLayout={(event) => setSize(sameSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height }))}
                    style={[styles.surface, morphRows, { width: panelWidth, maxHeight, padding: gutter }]}
                  >
                    <MenuScroll fromFoot={fromFoot}>
                      <Animated.View pointerEvents={sub ? "none" : "auto"} style={{ opacity: step.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) }}>
                        {content}
                      </Animated.View>
                    </MenuScroll>
                  </Animated.View>
                </Animated.View>
                {sub ? <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onResponderRelease={collapse} /> : null}
              </Animated.View>
            ) : (
              <Animated.View
                key={openings}
                ref={panel as never}
                // The panel takes the focus of a menu opened by a pointer (the web), with no ring of its own
                {...(web ? { tabIndex: -1 as const } : null)}
                {...shownMark(web && !subShown)}
                accessibilityRole="menu"
                aria-label={ariaLabel}
                {...keysOf(panel)}
                onLayout={(event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
                style={[
                  styles.surface,
                  horizontal,
                  {
                    top,
                    width: panelWidth,
                    maxHeight,
                    opacity: glassOpacity(progress, opening),
                    // With reduced motion it fades in place
                    transformOrigin: opensUp ? "50% 100%" : "50% 0",
                    transform: scale ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] : undefined,
                  },
                ]}
              >
                {/* While a submenu stands over it the menu steps back from its top: 0.968 of its size, its rows at half
                    strength, and a press on it goes back */}
                <Animated.View style={[styles.shrink, scale ? stepBack : null]}>
                  {/* On the web the glass scales itself: a transform above it would stop its blur */}
                  <Glass {...glass} style={[styles.shrink, { padding: gutter }, !scale && web && !theme.reducedMotion ? (stepBack as ViewStyle) : null]}>
                    {/* A long menu scrolls inside the screen */}
                    <MenuScroll fromFoot={fromFoot}>
                      <Animated.View pointerEvents={sub ? "none" : "auto"} style={{ opacity: step.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) }}>
                        {content}
                      </Animated.View>
                    </MenuScroll>
                  </Glass>
                  {sub ? <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onResponderRelease={collapse} /> : null}
                </Animated.View>
              </Animated.View>
            )}
            {sub ? (
              // The submenu's glass unrolls from its row over its rows, which stand at their places under a clip
              <Animated.View pointerEvents="box-none" style={[styles.surface, subFrameView]}>
                {web ? (
                  // On the web the glass fades itself: Chromium kept the blur of a panel faded from above unblurred
                  <Glass {...glass} style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(glassOpacity(progress, opening), subGlass) } as unknown as ViewStyle]} />
                ) : (
                  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(glassOpacity(progress, opening), subGlass) }]}>
                    <Glass {...glass} style={StyleSheet.absoluteFill} />
                  </Animated.View>
                )}
                <Animated.View
                  pointerEvents={leaving ? "none" : "box-none"}
                  style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: glass.radius, opacity: Animated.multiply(glassOpacity(progress, opening), subGlass) }]}
                >
                  <Animated.View
                    ref={subPanel as never}
                    {...(web ? { tabIndex: -1 as const } : null)}
                    {...shownMark(web && subShown)}
                    accessibilityRole="menu"
                    aria-label={textOf(sub.label) || undefined}
                    {...keysOf(subPanel)}
                    onLayout={(event) => setSubHeight(event.nativeEvent.layout.height)}
                    style={[styles.surface, subRows, { width: panelWidth, maxHeight, padding: gutter }]}
                  >
                    <SurfaceContext.Provider value={{ close: onClose, check: false }}>
                      <MenuRow heading turn={subTurn} stay={collapse}>
                        {sub.label}
                      </MenuRow>
                      <MenuSeparator />
                    </SurfaceContext.Provider>
                    {/* The heading stays in reach and the items scroll under it */}
                    <ScrollView style={styles.scroll} bounces={false}>
                      {subItems}
                    </ScrollView>
                  </Animated.View>
                </Animated.View>
              </Animated.View>
            ) : null}
            </AccessoryMenuShade>
          </>
        )}
      </Overlay>
    </OpenedOnce>
  )
}

type Size = { width: number; height: number }
type Frame = { x: number; y: number; width: number; height: number }
/**
 * Where a closing menu starts from: its frame, how far its corners had gone from the blob's to the panel's (0 to 1), and
 * its rows' opacity, scale and blur as it closed.
 */
type MorphFrom = Frame & { corner: number; glass: number; rows: number; scale: number; blur: number }

/** A spring with a push: `kick` times its way a second, toward where it goes (a negative one pushes it away first). */
type Kicked = Spring & { kick?: number }
/** A kicked spring as easings over `duration` ms of an even clock. */
const kickedWay = (spring: Kicked, duration: number) => ({ step: springEasing(spring, duration), push: springKickEasing(spring, duration), kick: spring.kick ?? 0 })
type MorphPhase = ReturnType<typeof morphPhase>
const morphPhase = (
  duration: number,
  springs: { x: Kicked; y: Kicked; width: Kicked; height: Kicked; corner: Spring; glass: Spring; rows: Spring; scale: Spring; blur: Spring },
) => {
  const way = (spring: Kicked) => kickedWay(spring, duration)
  return {
    duration,
    x: way(springs.x),
    y: way(springs.y),
    width: way(springs.width),
    height: way(springs.height),
    corner: springEasing(springs.corner, duration),
    glass: springEasing(springs.glass, duration),
    rows: springEasing(springs.rows, duration),
    scale: springEasing(springs.scale, duration),
    blur: springEasing(springs.blur, duration),
  }
}

/**
 * iOS 27.2's menu grows out of its trigger as a drop of glass (UIKit's morph of a button into its menu, read frame by
 * frame from 60fps recordings of the simulator with a frame clock drawn by the app, over a checkerboard the glass blurs:
 * a button in the middle, at the leading and the trailing edge, low on the screen, a full-width one, a bar's button).
 * The trigger squeezes and fades as a round drop 52pt across shows on its middle (a context menu's at the edge of its
 * element that faces the menu), the glass coming up in about 70ms; the drop's middle and size spring to the panel's at
 * once, its middle pushed on toward the panel so it runs past its place and comes back (down ζ 0.62 at ω 17.2, 24
 * times its way a second; across ζ 0.83 at ω 16, 12; the width ζ 0.74 at ω 17.5, the height ζ 0.82 at ω 18), an
 * ellipse (in a browser; a capsule natively) for about 130ms, when the panel's corners (34) come in over about 0.1s
 * (no bounce, ω 28). The rows sit in the drop's middle, blurred (10px, the web),
 * faint and at 0.4 of their size, and swell past it (ζ 0.48 at ω 19, about 1.1 at 190ms) as they clear, settling in
 * about 0.3s. Closing, the glass goes back to the drop (ζ 0.8 at ω 12.9 across, ζ 0.78 at ω 12.2 down), its middle
 * pushed away from the trigger first (ζ 0.85 at ω 17.1, at 26.1 times its way a second), the rows going down to a fifth
 * as they fade and blur (ζ 0.85 at ω 18.2). No dim.
 *
 * The opening here runs on stiffer springs than the recording: a phone's menu opens on the touch and draws its first
 * frame at once, where this one opens as the press ends and shows once its panel is laid out, and on the recording's
 * springs it read slow, its drop of glass long in view. In 420ms: the glass up in about 35ms (ω 75), the corners in from
 * 20ms over about 0.1s (ω 40), the drop's middle and size across on springs about 1.35 times as quick (ζ 0.83 at ω 22,
 * 12 times its way a second; the width ζ 0.78 at ω 23); down they run past their place as far as the recording's,
 * fitted to the menus of a bar's four buttons (menus-bar4, 30.11): the drop leaves its button toward the screen's
 * middle, the edge that ends on the button's corner running away from it and back, the far one past its place (16 of a
 * 167 menu's height from a bottom bar) and back, so each menu grows from its own corner (ζ 0.65 at ω 19, 28 times its
 * way a second; the height ζ 0.8 at ω 24). The rows clear by about 0.1s (ω 30), swelling less (ζ 0.62 at ω 26). The closing runs the
 * recording's springs 1.35 times as quick, in 260ms (350 at the recording's pace), its push away from the trigger the
 * same 26.1 ways a second, so a shorter run.
 */
const MORPH = {
  seed: 52,
  /** The rows' blur at the start, in px (the web) */
  blur: 10,
  rowsStart: 0.4,
  rowsEnd: 0.2,
  open: morphPhase(420, {
    x: { zeta: 0.83, omega: 22, kick: 12 },
    y: { zeta: 0.65, omega: 19, kick: 28 },
    width: { zeta: 0.78, omega: 23, kick: 3 },
    height: { zeta: 0.8, omega: 24, kick: 6 },
    corner: { zeta: 1, omega: 40, delay: 20 },
    glass: { zeta: 1, omega: 75 },
    rows: { zeta: 1, omega: 30 },
    scale: { zeta: 0.62, omega: 26 },
    blur: { zeta: 1, omega: 34 },
  }),
  close: morphPhase(260, {
    x: { zeta: 0.801, omega: 17.4 },
    y: { zeta: 0.845, omega: 23.1, delay: 11, kick: -26.1 },
    width: { zeta: 0.801, omega: 17.4 },
    height: { zeta: 0.777, omega: 16.4 },
    corner: { zeta: 1, omega: 24.3 },
    glass: { zeta: 1, omega: 24.3 },
    rows: { zeta: 0.85, omega: 24.6 },
    scale: { zeta: 0.85, omega: 24.6 },
    blur: { zeta: 0.85, omega: 24.6 },
  }),
}

/** A quantity's way from `a` to `b` on a phase's spring and push, at a point of its clock (0 to 1). */
const wayAt = (way: MorphPhase["x"], a: number, b: number, at: number) => a + (b - a) * (way.step(at) + way.kick * way.push(at))

/** The same as an Animated node on the clock. */
function wayOn(clock: Animated.Value, way: MorphPhase["x"], a: number, b: number) {
  return clock.interpolate({ inputRange: [0, 1], outputRange: [a, b], easing: (x) => way.step(x) + way.kick * way.push(x) })
}

/** The morph's frame at its clock, from one frame to another, by its middle and its size. */
function morphStyle(clock: Animated.Value, phase: MorphPhase, from: Frame, to: Frame) {
  const width = wayOn(clock, phase.width, from.width, to.width)
  const height = wayOn(clock, phase.height, from.height, to.height)
  const middleX = wayOn(clock, phase.x, from.x + from.width / 2, to.x + to.width / 2)
  const middleY = wayOn(clock, phase.y, from.y + from.height / 2, to.y + to.height / 2)
  return { x: Animated.subtract(middleX, Animated.multiply(width, 0.5)), y: Animated.subtract(middleY, Animated.multiply(height, 0.5)), width, height }
}

/** The same frame as numbers, at a point of the clock. */
function morphAt(phase: MorphPhase, from: Frame, to: Frame, at: number): Frame {
  const width = wayAt(phase.width, from.width, to.width, at)
  const height = wayAt(phase.height, from.height, to.height, at)
  const middleX = wayAt(phase.x, from.x + from.width / 2, to.x + to.width / 2, at)
  const middleY = wayAt(phase.y, from.y + from.height / 2, to.y + to.height / 2, at)
  return { x: middleX - width / 2, y: middleY - height / 2, width, height }
}
const sameSize = (next: Size) => (current: Size | null) => (current && current.width === next.width && current.height === next.height ? current : next)

/**
 * iOS 27.2's submenu unrolls from the row that opens it (UIKit's, read frame by frame from a 60fps recording of the
 * simulator over a checkerboard): the row turns into the submenu's heading, Semibold, its chevron turning down in about
 * 67ms, and the glass grows from the row's frame to the submenu's, its top on the row, its sides out to the menu's and
 * its end down over the rows, which stand at their places under it (a spring of ζ 0.84 at ω 16, its end pushed on at
 * twice its way a second, settled by about 320ms); the menu steps back to 0.968 of its size over about 135ms, its rows
 * at half strength. Going back, the glass goes back toward the row (ζ 0.82 at ω 14.5) and fades from 140ms to 185ms,
 * short of it, the chevron turning forward from about 55ms to 140ms, as the menu comes forward.
 */
const SUB = {
  open: { duration: 420, edges: kickedWay({ zeta: 0.84, omega: 16 }, 420), end: kickedWay({ zeta: 0.84, omega: 16, kick: 2 }, 420), glass: springEasing({ zeta: 1, omega: 75 }, 420), turn: 67 / 420 },
  close: { duration: 280, edges: kickedWay({ zeta: 0.82, omega: 14.5 }, 280), fade: [0.5, 0.66], turn: [0.2, 0.5] },
  /** The menu's step back and forward, in ms */
  step: { in: 135, out: 200 },
}
type SubWay = ReturnType<typeof kickedWay>
/** Where a submenu going back starts from: its frame, its glass's opacity and its chevron's turn (0 to 1). */
type SubFrom = Frame & { glass: number; turn: number }

/** The submenu's frame on its clock, from one frame to another by its edges, its height on a way of its own. */
function subFrameStyle(clock: Animated.Value, edges: SubWay, end: SubWay, from: Frame, to: Frame) {
  return { x: wayOn(clock, edges, from.x, to.x), y: wayOn(clock, edges, from.y, to.y), width: wayOn(clock, edges, from.width, to.width), height: wayOn(clock, end, from.height, to.height) }
}

/** The same frame as numbers, at a point of the clock. */
function subFrameAt(edges: SubWay, end: SubWay, from: Frame, to: Frame, at: number): Frame {
  return { x: wayAt(edges, from.x, to.x, at), y: wayAt(edges, from.y, to.y, at), width: wayAt(edges, from.width, to.width, at), height: wayAt(end, from.height, to.height, at) }
}

/**
 * The rows of an Android popup coming in as it unrolls: as the popup's edge passes 24 short of
 * a row's far side, the row fades in and slides 6dp from the side the popup unrolls from, over 180ms, decelerating.
 */
type Cascade = {
  clock: Animated.Value
  /** The unroll's share of the clock. */
  unroll: number
  /** A row's 180ms as a share of the clock. */
  rowIn: number
  /** The popup's height, which the unroll crosses. */
  height: number
  /** The popup unrolls from its bottom: it stands above its trigger. */
  fromBottom: boolean
}
const CascadeContext = createContext<Cascade | null>(null)

/** How long a row takes to come in, and its slide (the popup's cascade). */
const ROW_IN = 180
const ROW_SLIDE = 6
/** Android's DecelerateInterpolator. */
const DECELERATE = curves.decelerate

/** The rows of a menu, through fragments: the unroll takes 16ms more for each. */
function countRows(children: ReactNode): number {
  return Children.toArray(children).reduce<number>(
    (sum, child) => sum + (isValidElement<{ children?: ReactNode }>(child) ? (child.type === Fragment ? countRows(child.props.children) : 1) : 0),
    0,
  )
}

/** A row of an Android popup's menu, which comes in with the cascade (as it is elsewhere). */
function CascadeRow({ children }: { children: ReactNode }) {
  const cascade = useContext(CascadeContext)
  const [box, setBox] = useState<{ y: number; height: number } | null>(null)
  if (!cascade) return <>{children}</>
  const { clock, unroll, rowIn, height, fromBottom } = cascade
  let start = 0
  if (box && height > 0) {
    // The unroll's edge passes 24 short of the row's far side (32 short of its top as the popup unrolls upward) at
    // this share of its run: the inverse of its curve, (1 − cos πt) / 2
    const reach = fromBottom ? height - box.y - 32 : box.y + box.height - 24
    const share = Math.min(1, Math.max(0, reach / height))
    start = (unroll * Math.acos(1 - 2 * share)) / Math.PI
  }
  const range = { inputRange: [start, start + rowIn], easing: DECELERATE, extrapolate: "clamp" as const }
  return (
    <Animated.View
      onLayout={(event) => {
        const { y, height: rowHeight } = event.nativeEvent.layout
        setBox((current) => (current && current.y === y && current.height === rowHeight ? current : { y, height: rowHeight }))
      }}
      style={{
        opacity: clock.interpolate({ ...range, outputRange: [0, 1] }),
        transform: [{ translateY: clock.interpolate({ ...range, outputRange: [fromBottom ? ROW_SLIDE : -ROW_SLIDE, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  )
}

/** Android's move between a popup's pages: 300ms on the default ease curve. */
const SWIPE_BACK = 300
const SWIPE_EASING = curves.ease
/** A flick back to the menu: Android's 600 px/s, about 0.23dp per ms on a 420dpi phone. */
const SWIPE_FLING = 0.23

type SwipeState = { ready: boolean; span: number; rtl: boolean; grab: () => void; release: (velocity: number) => void }

/**
 * The drag that takes an Android submenu back (a swipe back): towards the end edge, at least 1.5 times as far
 * sideways as down, after 8dp. One responder for the popup's life, told the latest state after each render.
 */
function swipeBackGesture(swipe: Animated.Value) {
  let state: SwipeState = { ready: false, span: 1, rtl: false, grab: () => {}, release: () => {} }
  const along = (dx: number) => (state.rtl ? -dx : dx)
  const responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => state.ready && along(gesture.dx) > 8 && Math.abs(gesture.dx) >= Math.abs(gesture.dy) * 1.5,
    onPanResponderGrant: () => state.grab(),
    onPanResponderMove: (_, gesture) => swipe.setValue(1 - Math.min(1, Math.max(0, along(gesture.dx) / state.span))),
    onPanResponderRelease: (_, gesture) => state.release(along(gesture.vx)),
    onPanResponderTerminate: () => state.release(0),
    onPanResponderTerminationRequest: () => false,
  })
  return {
    responder,
    update: (next: SwipeState) => {
      state = next
    },
  }
}

type PageProps = { children: ReactNode; width?: number; minWidth: number; maxWidth: number; maxHeight: number; onSize: (size: Size) => void; style?: StyleProp<ViewStyle>; fromFoot?: boolean }

/**
 * A page of an Android popup: its rows in a plain View, measured (a ScrollView does not tell its parent its width),
 * and in a ScrollView at the width they took when they are taller than the screen. It reports its size.
 */
function AndroidPage({ children, width, minWidth, maxWidth, maxHeight, onSize, style, fromFoot = false }: PageProps) {
  const [natural, setNatural] = useState<Size | null>(null)
  if (natural != null && natural.height > maxHeight) {
    // Listed from its button (opened up, its first item nearest the button), a long page starts at its foot
    return (
      <MenuScroll
        fromFoot={fromFoot}
        style={[styles.androidPage, { width: natural.width, height: maxHeight }, style]}
        onLayout={(event) => onSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      >
        {children}
      </MenuScroll>
    )
  }
  return (
    <View
      style={[styles.androidPage, { minWidth, maxWidth, width }, style]}
      onLayout={(event) => {
        const next = { width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height }
        setNatural(sameSize(next))
        // A page taller than the screen scrolls at the screen's height: that is its size
        onSize({ width: next.width, height: Math.min(next.height, maxHeight) })
      }}
    >
      {children}
    </View>
  )
}

/**
 * The Android popup: 12dp corners, as wide as its items (196 to 288). It unrolls from its trigger's side over 150ms
 * and 16 more for each row (accelerate-decelerate) while each row fades in and slides 6dp; it leaves fading as it
 * lifts 5dp, over 150ms. A submenu swipes in: it slides in from the end over 300ms while the menu moves half its
 * width back, shrinks to 0.95 under a dim of up to 25% black, and the popup's size turns into the submenu's; Back, a
 * drag towards the end or a flick takes it back.
 */
function AndroidMenuSurface({ open, anchor, row: given, header = false, hold = false, onClose, align = "start", width, check = false, multiple = false, cover, context, accessory, nearFirst = false, children, "aria-label": ariaLabel, testID }: SurfaceProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const drawnKeyboard = useKeyboardInset()
  const m = theme.material
  const reduced = theme.reducedMotion
  const rtl = isRTL()
  const web = Platform.OS === "web"
  // The menu's size, measured as it first lays out off the screen; then the submenu's
  const [size, setSize] = useState<Size | null>(null)
  const [sub, setSub] = useState<OpenSub | null>(null)
  const [subSize, setSubSize] = useState<Size | null>(null)
  const [barSize, setBarSize] = useState<Size | null>(null)
  const { expanded, grow, expand, menuFade } = useAccessoryExpansion(open, ACCESSORY_PANEL_MOTION.android, reduced)
  // While its sheet is open the menu stands where it stood, whatever the drawn keys do under it
  const keysUnder = useHeldWhile(expanded, drawnKeyboard)
  const searchKeys = useDrawnSearchKeys()
  const overKeys = theme.length("--context-menu-sheet-over-keys", ACCESSORY_PANEL.android.overKeys)
  // The panel's search brings the keyboard up: on a phone the panel stands over it, as the overlay's Modal does not
  // resize around it (Android reports its height over the navigation bar); the web's drawn one is in bottomEdge
  const keyboard = useKeyboardHeight(open && accessory != null && Platform.OS !== "web")
  // 0 at the menu, 1 at the submenu (the swipe's progress)
  const [swipe] = useState(() => new Animated.Value(0))
  const swipeAt = useRef(0)
  // The menu stays drawn behind a submenu while it moves; a settled submenu hides it
  const [behind, setBehind] = useState(true)
  const [moving, setMoving] = useState(false)
  // The entrance runs on its own clock, evenly from 0 to 1, from the moment the popup is placed
  const [clock] = useState(() => new Animated.Value(0))
  const [revealed, setRevealed] = useState(false)
  const pending = useRef(false)
  const [openings, setOpenings] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    // Each opening measures again and opens at the menu, its page laid out anew (a page kept from a menu that still
    // leaves would report no layout)
    if (open) {
      setOpenings((count) => count + 1)
      setSize(null)
      setBarSize(null)
      setSub(null)
      setSubSize(null)
      setBehind(true)
      setMoving(false)
      setRevealed(false)
      swipe.setValue(0)
      clock.setValue(0)
    }
  }
  useEffect(() => {
    const id = swipe.addListener(({ value }) => {
      swipeAt.current = value
    })
    return () => swipe.removeListener(id)
  }, [swipe])
  const box = anchor ?? { x: window.width / 2, y: window.height / 2, width: 0, height: 0 }
  // The popup opens over its trigger (its top on the trigger's top, or its bottom on the trigger's bottom when it does
  // not fit under it); a dropdown field's list opens right at the field's edge. Inside the safe areas and 8 from them
  const over = cover !== false
  const margin = 8
  const topEdge = insets.top + margin
  // The keyboard drawn on the web stays up under a menu opened over a field: the room ends over it
  const bottomEdge = Math.max(insets.bottom + margin, web && keysUnder > 0 ? keysUnder + margin : 0)
  // The start edges line up (Compose's MenuPosition follows the layout direction)
  const alignsLeft = (align === "start") !== rtl
  // A context menu's element that draws its own shape (a message) lifts as on iOS: its copy over the blurred dim, the
  // bar over it and the popup under it, the three moved together so they fit between the safe areas, 8 from them; the
  // popup's rows scroll in what the element and the bar leave. An element too tall for that is not moved, the popup
  // covering it as below
  const lifting = context != null && given != null
  const liftBar = lifting && accessory != null ? ACCESSORY.android.off + (barSize?.height ?? ACCESSORY.android.height) : 0
  const liftRoom = lifting ? window.height - topEdge - bottomEdge - liftBar - given.box.height - ROW_MENU_GAP : 0
  const lifts = lifting && liftRoom >= ACCESSORY_MENU_MIN
  const liftBy = (() => {
    if (!lifts) return 0
    const stackTop = given.box.y - liftBar
    const stackFoot = given.box.y + given.box.height + ROW_MENU_GAP + (size?.height ?? 0)
    const up = window.height - bottomEdge - stackFoot
    return up < 0 ? Math.max(up, topEdge - stackTop) : Math.max(0, topEdge - stackTop)
  })()
  const row = lifts ? { ...given, box: { ...given.box, y: given.box.y + liftBy } } : given
  // A context menu's accessory bar: 8 over the element when it fits there, else 8 under it; by the third of the
  // screen the element is in, as iOS sets it, 16 from the screen's sides
  const bar = accessory != null && row != null
  const barHeight = bar ? (barSize?.height ?? ACCESSORY.android.height) : 0
  const barOver = bar ? row.box.y - ACCESSORY.android.off - barHeight >= topEdge : true
  const barTopAt = bar ? (barOver ? row.box.y - ACCESSORY.android.off - barHeight : row.box.y + row.box.height + ACCESSORY.android.off) : 0
  // From a List row the popup stands 8 under the row, or 8 over it; with an accessory's bar it keeps clear of the bar
  // (under the bar when the bar stands under the row, over it when over)
  const rowUnder = row ? (bar && !barOver ? barTopAt + barHeight : row.box.y + row.box.height) + ROW_MENU_GAP : 0
  const rowOverFoot = row ? (bar && barOver ? barTopAt : row.box.y) - ROW_MENU_GAP : 0
  // With a bar the popup takes at most the larger room, under or over, so it never covers the bar (its rows scroll).
  // An element too tall for the window to leave either room (a long message in a short window) is covered instead:
  // the popup stands 8 from the bar on the element's side, as a popup stands over its anchor when it fits nowhere else
  const roomUnder = window.height - bottomEdge - rowUnder
  const roomOver = rowOverFoot - topEdge
  const cramped = !lifts && bar && Math.max(roomUnder, roomOver) < ACCESSORY_MENU_MIN
  const onElement = !cramped ? 0 : barOver ? barTopAt + barHeight + ROW_MENU_GAP : barTopAt - ROW_MENU_GAP
  const maxHeight = lifts
    ? liftRoom
    : !bar
    ? window.height - topEdge - bottomEdge
    : cramped
      ? Math.max(0, barOver ? window.height - bottomEdge - onElement : onElement - topEdge)
      : Math.max(roomUnder, roomOver)
  // A lifted element's submenu takes the room under it, as its menu does: taller, it would cover the element and its bar
  // (Codex on 0.182.0)
  const subMaxHeight = lifts ? Math.max(0, window.height - bottomEdge - rowUnder) : maxHeight
  const barWidth = barSize?.width ?? 0
  const barCentre = bar ? row.box.x + row.box.width / 2 : 0
  const barStart = !bar ? 0 : barCentre < window.width / 3 ? row.box.x : barCentre > (window.width * 2) / 3 ? row.box.x + row.box.width - barWidth : barCentre - barWidth / 2
  // The bar 16 from the screen's sides, as iOS's and a page's gutter (the popup keeps Material's 8)
  const barEdge = 16
  const barLeft = Math.max(barEdge, Math.min(barStart, window.width - barEdge - barWidth))
  // The sheet the bar opens, once the bar is placed
  const barPanel = bar && row && barSize != null ? accessoryPanelFrame({ bar: { top: barTopAt, height: barHeight }, screen: window, topEdge, look: ACCESSORY_PANEL.android, keys: searchKeys, overKeys }) : null
  // A bar lower than the sheet's top goes up onto it as it comes (the row stays in its list)
  const barLift = barPanel != null ? Math.min(0, barPanel.y - (barTopAt + barHeight)) : 0
  const placeFor = (panel: Size) => {
    if (row) {
      // From a List row: at the row's end edge, 8 under the row, or 8 over it when it does not fit under
      const { box: lit } = row
      const left = Math.max(margin, Math.min(rtl ? lit.x : lit.x + lit.width - panel.width, window.width - panel.width - margin))
      if (cramped) return { left, top: barOver ? onElement : Math.max(topEdge, onElement - panel.height), fromBottom: !barOver }
      const fitsUnder = rowUnder + panel.height <= window.height - bottomEdge
      return { left, top: fitsUnder ? rowUnder : Math.max(topEdge, rowOverFoot - panel.height), fromBottom: !fitsUnder }
    }
    const start = align === "center" ? box.x + (box.width - panel.width) / 2 : alignsLeft ? box.x : box.x + box.width - panel.width
    const left = Math.max(margin, Math.min(start, window.width - panel.width - margin))
    const below = over ? box.y : box.y + box.height
    const fitsBelow = below + panel.height <= window.height - bottomEdge
    const top = fitsBelow ? below : Math.max(topEdge, over ? box.y + box.height - panel.height : box.y - panel.height)
    return { left, top, fromBottom: !fitsBelow }
  }
  const main = size ? placeFor(size) : null
  // While a submenu moves, the popup's place and size go from the menu's to the submenu's
  const morphing = size != null && sub != null && subSize != null
  const next = morphing ? placeFor(subSize) : null
  const morph = (from: number, to: number) => swipe.interpolate({ inputRange: [0, 1], outputRange: [from, to] })
  const top = main == null ? -window.height - 1000 : next ? morph(main.top, next.top) : main.top
  const left = main == null ? 0 : next ? morph(main.left, next.left) : main.left
  // The measures are from the screen's left; a phone in a right-to-left layout reads `left` as the start edge
  const swapped = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  const horizontal = swapped ? { right: left } : { left }
  const fromBottom = main?.fromBottom ?? false
  // A button's menu opened up from it lists its first item nearest the button, as iOS's (one order on both)
  const items = nearFirst && fromBottom && given == null ? nearestFirst(children) : children
  const placed = size != null
  // The entrance: the unroll's 150ms and 16 a row, and the last row's 180 after it. From a List row the popup does not
  // unroll: it fades in whole over 150ms as it grows from 0.95 with a slight overshoot over 200
  const unroll = 150 + 16 * countRows(children)
  const total = unroll + ROW_IN
  const popping = row != null
  // A popup restored as it stood (OverlayRestore) stands unrolled at once
  const restored = useRestored(open)
  useEffect(() => {
    if (!open || !placed || reduced) return
    if (restored) {
      clock.setValue(1)
      setRevealed(true)
      return
    }
    clock.setValue(0)
    const animation = Animated.timing(clock, { toValue: 1, duration: popping ? ROW_POP.scale : total, easing: Easing.linear, useNativeDriver: false })
    animation.start(({ finished }) => {
      if (finished) setRevealed(true)
    })
    return () => animation.stop()
    // Once for each opening, as the popup is placed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, placed])
  const height = size?.height ?? 0
  const unrollShare = unroll / total
  const cascade = useMemo<Cascade | null>(
    () => (reduced || popping ? null : { clock, unroll: unrollShare, rowIn: ROW_IN / total, height, fromBottom }),
    [reduced, popping, clock, unrollShare, total, height, fromBottom],
  )
  // The unroll: the popup's height from 0 to its own, from its trigger's side; from the bottom the popup and its rows
  // move together, so its bottom edge stays. The panel's fill and shadow fade in as it unrolls
  const unrolling = placed && !revealed && !reduced && !popping
  const reveal = (outputRange: number[]) => clock.interpolate({ inputRange: [0, unrollShare], outputRange, easing: ACCELERATE_DECELERATE, extrapolate: "clamp" })
  const panelWidth = morphing ? morph(size.width, subSize.width) : undefined
  const panelHeight = morphing ? morph(size.height, subSize.height) : unrolling ? reveal([0, height]) : undefined
  const drop = unrolling && fromBottom ? reveal([height, 0]) : null
  // The pages move across the wider of the two
  const span = Math.max(size?.width ?? 0, subSize?.width ?? 0) * (rtl ? -1 : 1)
  // Telegram's popup under a context menu's element is 200 at the least (ActionBarPopupWindow), Material's 196
  const minWidth = Math.max(hold ? 200 : 196, width ?? 0)
  const maxWidth = Math.max(288, width ?? 0)
  const run = (to: 0 | 1, fling = 0) => {
    swipe.stopAnimation()
    setBehind(true)
    setMoving(true)
    const finish = () => {
      setMoving(false)
      if (to === 1) setBehind(false)
      else {
        setSub(null)
        setSubSize(null)
      }
    }
    if (reduced) {
      swipe.setValue(to)
      finish()
      return
    }
    // A shorter way, or a flick, takes less of the 300ms, half at least
    const duration = SWIPE_BACK * Math.max(0.5, Math.abs(swipeAt.current - to) - Math.min(0.2, fling))
    Animated.timing(swipe, { toValue: to, duration, easing: SWIPE_EASING, useNativeDriver: false }).start(({ finished }) => {
      if (finished) finish()
    })
  }
  const openSub = (opened: OpenSub) => {
    // A submenu opened while the popup unrolls finds it whole
    if (!revealed) {
      clock.stopAnimation()
      clock.setValue(1)
      setRevealed(true)
    }
    swipe.stopAnimation()
    swipe.setValue(0)
    setSub(opened)
    setSubSize(null)
    setBehind(true)
    setMoving(true)
    // It slides in once it has laid out, off at the end
    pending.current = true
  }
  const onSubSize = (measured: Size) => {
    setSubSize(sameSize(measured))
    if (!pending.current) return
    pending.current = false
    run(1)
  }
  const collapse = () => run(0)
  const [swipeBack] = useState(() => swipeBackGesture(swipe))
  useLayoutEffect(() => {
    swipeBack.update({
      // Only a settled submenu follows the finger
      ready: sub != null && !moving && !behind,
      span: Math.abs(span) || 1,
      rtl,
      grab: () => {
        swipe.stopAnimation()
        setBehind(true)
      },
      // Past half way, or on a flick towards the end, it goes back
      release: (velocity) => {
        if (velocity >= SWIPE_FLING) run(0, (velocity / SWIPE_FLING) * 0.1)
        else run(swipeAt.current >= 0.5 ? 1 : 0)
      },
    })
  })
  const refreshSub = (owner: object, items: ReactNode) => setSub((current) => (current == null || current.owner !== owner || current.items === items ? current : { ...current, items }))
  const surface = { close: onClose, check, multiple, openSub, refreshSub, subOpen: sub != null, header }
  // The submenu's page: Back, the 8dp band, the items
  const subItems =
    sub != null ? (
      <SurfaceContext.Provider value={{ close: onClose, check: hasCheckedItems(sub.items), multiple, header }}>
        <MenuRow icon={<ArrowLeftLg />} stay={collapse}>
          {sub.backLabel}
        </MenuRow>
        <MenuSeparator />
        {groupLabels(sub.items)}
      </SurfaceContext.Provider>
    ) : null
  // The web's keyboard, as the WAI-ARIA menu pattern, over the page in front
  const panel = useRef<unknown>(null)
  const mainPage = useRef<unknown>(null)
  const subPage = useRef<unknown>(null)
  // Listed from its button (opened up), the first item stands last, by the button, where a long menu starts scrolled
  const listedUp = items !== children
  useEffect(() => {
    if (!web || !open || !placed) return
    // Opened from the keyboard the focus goes to the chosen item, else the first (by the button, where the menu is
    // listed from it: in view, Codex on 0.182.1); opened by a pointer, to the panel
    const keyboard = lastInputKeyboard() && focusVisible((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement ?? null)
    const frame = requestAnimationFrame(() => {
      const items = menuItems(mainPage.current)
      const target = keyboard ? (items.find((item) => item.getAttribute("aria-checked") === "true") ?? (listedUp ? items[items.length - 1] : items[0])) : (panel.current as DomItem | null)
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [web, open, placed, listedUp])
  // A submenu takes the focus as it opens, on its first item from the keyboard; back at the menu, its row has it
  const subOpen = sub != null
  useEffect(() => {
    if (!web || !open || !placed) return
    const keyboard = lastInputKeyboard()
    const frame = requestAnimationFrame(() => {
      const host = (subOpen ? subPage.current : mainPage.current) as { querySelector?: (selector: string) => DomItem | null } | null
      const trigger = host?.querySelector?.('[aria-haspopup="menu"]') ?? null
      const target = subOpen ? (keyboard ? menuItems(host)[0] : (panel.current as DomItem | null)) : keyboard ? trigger : (panel.current as DomItem | null)
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
    // Only as a submenu opens or goes: the opening's own focus is above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subOpen])
  // A screen reader skips the menu behind a submenu
  const hidden = sub != null && !web ? { importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true } : null
  // The submenu stands at the popup's start edge
  const startEdge = rtl && !swapped ? { right: 0 } : { left: 0 }
  // A row's menu (and any other) is the popup's card: white, a raised gray at night (the web's --android-card); a
  // header menu the bar's glass, blurred 36 under it on the web
  const glass = useAndroidGlass("bar")
  const card = theme.scheme === "dark" ? theme.color("--gray-300", barSurface(m, theme.scheme)) : barSurface(m, theme.scheme)
  const background = header ? (glass.backgroundColor as string) : card
  const fillLook: ViewStyle = header
    ? ({ ...glass, borderRadius: 22, ...(web ? { backdropFilter: "blur(36px)", WebkitBackdropFilter: "blur(36px)" } : null) } as ViewStyle)
    : { backgroundColor: card, borderRadius: 12, boxShadow: theme.scheme === "dark" ? "0 3px 8px rgba(0, 0, 0, 0.4)" : "0 3px 8px rgba(0, 0, 0, 0.14), 0 0 1px rgba(0, 0, 0, 0.12)" }
  // The screen behind it dims: Telegram's 20% black around a context menu's element (its chat's scrim), else black at
  // 40% (20% at night) around a row's menu and any other, 10% behind a header menu
  const dimAlpha = header ? 0.1 : hold || theme.scheme === "dark" ? 0.2 : 0.4
  // From a List row: the popup's fade (and the dim's) over the first 150ms of its 200, and its growth from 0.95
  const popFade = clock.interpolate({ inputRange: [0, ROW_POP.fade / ROW_POP.scale], outputRange: [0, 1], easing: ACCELERATE_DECELERATE, extrapolate: "clamp" })
  const popScale = clock.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1], easing: ROW_POP.easing })
  return (
    <OpenedOnce open={open}>
      <Overlay open={open} onDismiss={onClose} motion="menu" testID={testID}>
        {(progress, opening) => {
          // It leaves fading as it lifts 5dp, towards the side it unrolled from; with reduced motion it only fades
          const lift = progress.interpolate({ inputRange: [0, 1], outputRange: [fromBottom ? 5 : -5, 0] })
          const shift = reduced ? null : opening ? drop : drop ? Animated.add(drop, lift) : lift
          const popIn = popping && opening && !reduced
          const opacity = reduced || !opening ? progress : popping ? popFade : 1
          // The lifted copy goes from the element's place to where it stands lifted, and up with the bar onto its sheet
          const liftMotion = progress.interpolate({ inputRange: [0, 1], outputRange: [0, liftBy] })
          const copyShift = expanded && barLift < 0 ? Animated.add(liftMotion, grow.interpolate({ inputRange: [0, 1], outputRange: [0, barLift] })) : liftMotion
          return (
            <>
              {lifting && given ? (
                <>
                  {/* The screen dims as iOS's (black at 20%, 50% at night) over a 30px blur on the web */}
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: theme.color("--context-menu-dimming-background", theme.scheme === "dark" ? "rgba(0, 0, 0, 0.5)" : "rgba(0, 0, 0, 0.2)"), opacity: popIn ? popFade : progress },
                      web ? ({ backdropFilter: "blur(30px)", WebkitBackdropFilter: "blur(30px)" } as ViewStyle) : null,
                    ]}
                  />
                  <Animated.View
                    pointerEvents="none"
                    testID={testID ? `${testID}-lifted` : undefined}
                    style={[styles.lifted, swapped ? { right: given.box.x } : { left: given.box.x }, { top: given.box.y, width: given.box.width, height: given.box.height, transform: [{ translateY: copyShift }] }]}
                  >
                    {context.preview}
                  </Animated.View>
                </>
              ) : row ? (
                <RowDim row={row} fade={popIn ? popFade : progress} alpha={dimAlpha} width={window.width} height={window.height} />
              ) : (
                <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0, 0, 0, ${dimAlpha})`, opacity: progress }]} />
              )}
              {bar ? (
                <AccessoryBar
                  key={openings}
                  accessory={accessory}
                  look={ACCESSORY.android}
                  progress={popIn ? popFade : progress}
                  side={swapped ? "right" : "left"}
                  at={{ x: barLeft, y: barSize == null || !placed ? -window.height - 1000 : barTopAt }}
                  sheet={ACCESSORY_PANEL.android}
                  panel={placed ? barPanel : null}
                  lift={barLift}
                  top={topEdge}
                  // Measured over the navigation bar
                  keyboard={keyboard > 0 ? keyboard + insets.bottom : 0}
                  expanded={expanded}
                  grow={grow}
                  onExpand={expand}
                  onSize={(next) => setBarSize(sameSize(next))}
                  room={window.width - 2 * barEdge}
                  close={onClose}
                />
              ) : null}
              <AccessoryMenuShade on={bar} expanded={expanded} fade={menuFade}>
              <Animated.View
                ref={panel as never}
                // The panel takes the focus of a menu opened by a pointer (the web), with no ring of its own
                {...(web ? { tabIndex: -1 as const, onKeyDown: (raw: unknown) => menuKeyDown(raw, sub ? subPage.current : mainPage.current) } : null)}
                accessibilityRole="menu"
                aria-label={ariaLabel}
                style={[
                  styles.surface,
                  horizontal,
                  {
                    top,
                    opacity,
                    // From a row it grows from its bottom end corner
                    transformOrigin: popIn ? (rtl ? "0% 100%" : "100% 100%") : undefined,
                    transform: popIn ? [{ scale: popScale }] : shift ? [{ translateY: shift }] : undefined,
                  },
                ]}
              >
                {/* The panel's fill and shadow, which fade in as it unrolls; the rows fade in on their own */}
                <Animated.View pointerEvents="none" style={[styles.androidFill, fillLook, { opacity: unrolling ? reveal([0, 1]) : 1 }]} />
                <Animated.View pointerEvents={moving ? "none" : "auto"} style={[styles.android, header ? styles.androidHeaderPanel : null, { width: panelWidth, height: panelHeight }]}>
                  <Animated.View
                    ref={mainPage as never}
                    {...hidden}
                    pointerEvents={sub ? "none" : "auto"}
                    style={[
                      styles.androidPageBox,
                      behind ? null : styles.gone,
                      {
                        transformOrigin: rtl ? "100% 0" : "0 0",
                        transform:
                          sub != null
                            ? [{ translateX: swipe.interpolate({ inputRange: [0, 1], outputRange: [0, -span / 2] }) }, { scale: swipe.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }]
                            : drop
                              ? [{ translateY: Animated.multiply(drop, -1) }]
                              : undefined,
                      },
                    ]}
                  >
                    <CascadeContext.Provider value={cascade}>
                      <AndroidPage key={openings} width={morphing ? size.width : width} minWidth={minWidth} maxWidth={maxWidth} maxHeight={maxHeight} fromFoot={items !== children} onSize={(measured) => setSize(sameSize(measured))} style={header ? styles.androidHeaderPage : undefined}>
                        <SurfaceContext.Provider value={surface}>{groupLabels(items)}</SurfaceContext.Provider>
                      </AndroidPage>
                    </CascadeContext.Provider>
                    {/* The menu darkens behind the submenu, up to 25% black */}
                    {sub ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#000000", opacity: swipe.interpolate({ inputRange: [0, 1], outputRange: [0, 0.25] }) }]} /> : null}
                  </Animated.View>
                  {sub ? (
                    // As wide as the widest page may be, so the submenu takes its own width, not the menu's
                    <Animated.View
                      ref={subPage as never}
                      {...swipeBack.responder.panHandlers}
                      pointerEvents="box-none"
                      style={[styles.androidSubPage, startEdge, { width: maxWidth, transform: [{ translateX: swipe.interpolate({ inputRange: [0, 1], outputRange: [span || window.width, 0] }) }] }]}
                    >
                      <AndroidPage width={width} minWidth={minWidth} maxWidth={maxWidth} maxHeight={subMaxHeight} onSize={onSubSize} style={[{ backgroundColor: background }, header ? styles.androidHeaderPage : null]}>
                        {subItems}
                      </AndroidPage>
                    </Animated.View>
                  ) : null}
                </Animated.View>
              </Animated.View>
              </AccessoryMenuShade>
            </>
          )
        }}
      </Overlay>
    </OpenedOnce>
  )
}

/** The space between a List row and the popup opened from it. */
const ROW_MENU_GAP = 8

/**
 * The entrance of a popup from a List row: a fade over 150ms (accelerate-decelerate) and a scale from 0.95 over 200ms
 * on an overshoot of tension 2 (Android's OvershootInterpolator(2), which peaks near 1.007).
 */
const ROW_POP = { fade: 150, scale: 200, easing: curves.overshoot(2) } as const

/**
 * Android's dim around the List row a menu opens from: black at 40% over a light screen and 20% over a dark one
 * (Telegram's 20% around a context menu's element), the row left lit to its corners (the card's, where the row meets the card's edge). It fades in with the popup over
 * 150ms and out with it.
 */
function RowDim({ row, fade, alpha, width, height }: { row: MenuRow; fade: Animated.Value | Animated.AnimatedInterpolation<number>; alpha: number; width: number; height: number }) {
  const { x, y, width: w, height: h } = row.box
  const t = Math.min(row.radius.top, h / 2, w / 2)
  const b = Math.min(row.radius.bottom, h / 2, w / 2)
  // The screen, and the row cut out of it (even-odd): its own outline where it gives one (a bubble's tail)
  const hole = row.outline ?? `M${x + t} ${y}H${x + w - t}A${t} ${t} 0 0 1 ${x + w} ${y + t}V${y + h - b}A${b} ${b} 0 0 1 ${x + w - b} ${y + h}H${x + b}A${b} ${b} 0 0 1 ${x} ${y + h - b}V${y + t}A${t} ${t} 0 0 1 ${x + t} ${y}Z`
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
      <Svg width={width} height={height}>
        <Path d={`M0 0H${width}V${height}H0Z${hole}`} fill="#000000" fillOpacity={alpha} fillRule="evenodd" />
      </Svg>
    </Animated.View>
  )
}

type DomItem = { getAttribute: (name: string) => string | null; focus: (options?: { preventScroll?: boolean }) => void }

/** The enabled items of a menu's panel on the web, in their order. */
/**
 * The web's mark on the menu shown (a submenu over its parent, which stays behind it): the keys a menu takes over
 * from a text field that kept the focus (Overlay) go to it.
 */
function shownMark(shown: boolean) {
  return shown ? ({ dataSet: { menuActive: "" } } as object) : null
}

function menuItems(node: unknown): DomItem[] {
  const found = (node as { querySelectorAll?: (selector: string) => ArrayLike<DomItem> } | null)?.querySelectorAll?.('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]')
  return found ? Array.from(found).filter((item) => item.getAttribute("aria-disabled") !== "true") : []
}

/**
 * The web's keys in a menu (the WAI-ARIA menu pattern): the arrows move to the next item and stop at the ends, Home
 * and End go to the first and the last. `host` holds the items, else the element that has the handler. Select's
 * Android dialog takes it too.
 */
export function menuKeyDown(raw: unknown, host?: unknown) {
  const event = raw as { key: string; target?: unknown; currentTarget?: unknown; preventDefault: () => void }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return
  const items = menuItems(host ?? event.currentTarget)
  if (!items.length) return
  event.preventDefault()
  const index = items.indexOf(event.target as DomItem)
  const last = items.length - 1
  const next = event.key === "Home" ? 0 : event.key === "End" ? last : event.key === "ArrowDown" ? Math.min(last, index + 1) : Math.max(0, index - 1)
  items[next].focus()
}

/** A CSS box token of one to four lengths (`10px 8px`) as its four sides. */
function cssBox(theme: Theme, name: string, fallback: [number, number, number, number]) {
  const value = theme.token(name)
  const parts = typeof value === "number" ? [value] : typeof value === "string" ? value.trim().split(/\s+/).map((part) => parseFloat(part)) : []
  const [top, right = top, bottom = top, left = right] = parts.length && !parts.some(Number.isNaN) ? parts : fallback
  return { top, right, bottom, left }
}

/**
 * Android's check of a chosen popup item (a checkbox's check drawn bare): a 1.9dp stroke with round ends in the
 * item's text color, in a 26dp box.
 */
function PopupCheck({ color }: { color: string }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 26 26">
      <Path d="M7.54 13.04 L11.5 17 L20.41 8.09" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
}

export type MenuItemProps = {
  children: ReactNode
  /** A symbol at the leading edge. */
  icon?: ReactNode
  description?: ReactNode
  danger?: boolean
  disabled?: boolean
  /** Shows the checkmark of a chosen option (Select, a radio item). A menu with such items keeps the checkmark's column. */
  checked?: boolean
  /**
   * An element at the row's end, after its label: as a messenger's row of a message's reactions shows the pictures of
   * who reacted (an `AvatarGroup` of 24 with `cutoutColor="transparent"`, so the menu's glass shows between them).
   */
  trailing?: ReactNode
  onSelect?: () => void
  testID?: string
}

/** What a submenu's rows add to an item: the trigger's chevron, the heading row of an open submenu, Android's Back. */
type RowExtras = {
  /** Pressed, the row does this and the menu stays open (a submenu's trigger, its heading, Back). */
  stay?: () => void
  /** The row opens a submenu: a chevron at its end. */
  opens?: boolean
  /** The row heads an open submenu (iOS): Semibold, with no checkmark column, a chevron down at its end. */
  heading?: boolean
  /** The heading's chevron's turn from forward (iOS: it turns down as the submenu opens). @default down */
  turn?: Animated.AnimatedInterpolation<string>
  expanded?: boolean
  rowRef?: { current: unknown }
}

export function MenuItem(props: MenuItemProps) {
  return <MenuRow {...props} />
}
MenuItem.displayName = "Menu.Item"

function MenuRow({ children, icon, description, danger = false, disabled = false, checked, trailing, onSelect, testID, stay, opens = false, heading = false, turn, expanded, rowRef }: MenuItemProps & RowExtras) {
  const theme = useTheme()
  const surface = useContext(SurfaceContext)
  const own = useRef<unknown>(null)
  const node = rowRef ?? own
  // An item that says `checked` in a menu of options is a radio item (a checkbox item when several can be chosen): the
  // web names it so, and a phone reads its state
  const option = surface.check && checked !== undefined && !stay
  const select = () => {
    if (disabled) return
    if (stay) return stay()
    onSelect?.()
    // An option of a multiple choice checks or unchecks itself (one of a group takes its group's place) and the menu
    // stays open
    if (!(surface.multiple && option)) surface.close()
  }
  const semantics = {
    ...(Platform.OS === "web"
      ? { role: (option ? (surface.multiple && !surface.radio ? "menuitemcheckbox" : "menuitemradio") : "menuitem") as "menuitem", "aria-checked": option ? !!checked : undefined }
      : { accessibilityRole: "menuitem" as const }),
    accessibilityState: { disabled, checked: option ? !!checked : undefined, expanded: opens ? !!expanded : undefined },
    ...(opens ? { "aria-haspopup": "menu" as const, "aria-expanded": !!expanded } : null),
    // React Native Web's Pressable takes Space only for a button
    ...spaceToggles(select),
  }
  const rtl = isRTL()
  // Android's press: the item's ripple from the touch point in the dialog button selector, clipped to the item and the
  // popup's corners at the first and the last; the platform's on a device, drawn here on the web
  const nativeRipple = theme.isAndroid && Platform.OS === "android"
  const ripple = useRipple(androidSelector(theme.scheme), theme.isAndroid && !nativeRipple, theme.reducedMotion)
  if (theme.isAndroid) {
    // Android's popup item: 48dp, 18 in, Regular 16 in the text color, a 24dp icon at 18 with the text 20 past it (62
    // in), a 13 gray description; red for a destructive item. A chosen option shows the bare check, as Telegram's
    // ItemOptions.addChecked: at the start of an item with no icon, in a 26 column with the words 34 in from it (52
    // in), and at the end of one with an icon, 18 after the text; a row that opens a submenu shows its arrow 8 after
    // the text. Keyboard focus shows as the text color at 12%
    const m = theme.material
    const chosen = surface.check && !!checked && !stay
    const color = danger ? dangerText(theme) : m.onSurface
    const checkSlot = surface.check && !opens && !stay
    const leadCheck = checkSlot && !icon
    const trailCheck = checkSlot && !leadCheck
    return (
      <CascadeRow>
        <Pressable
          {...semantics}
          ref={node as never}
          disabled={disabled}
          onPress={select}
          onPressIn={nativeRipple ? undefined : ripple.start}
          onPressOut={nativeRipple ? undefined : ripple.end}
          android_ripple={nativeRipple ? { color: androidSelector(theme.scheme), foreground: true } : undefined}
          testID={testID}
          // The web's keyboard focus shows as a layer (React Native Web passes `focused`), in place of the browser's
          // square ring, which the popup's round corners would cut
          style={(state) => [
            styles.androidItem,
            { opacity: disabled ? 0.5 : 1 },
            (state as { focused?: boolean }).focused && focusVisible(node.current) ? { backgroundColor: withAlpha(color, 0.12) } : null,
          ]}
        >
          {ripple.layer}
          {leadCheck ? (
            <View style={styles.androidLeadCheck}>{chosen ? <PopupCheck color={color} /> : null}</View>
          ) : icon ? (
            <View style={[styles.androidIcon, mirrored(rtl && stay != null && !opens)]}>
              <IconDefaultsProvider size={24} color={color}>
                {icon}
              </IconDefaultsProvider>
            </View>
          ) : null}
          <View style={styles.text}>
            <Text color={color} numberOfLines={1} style={{ fontSize: 16, lineHeight: 20 }}>
              {children}
            </Text>
            {description != null ? (
              // The secondary text gray of the Android look
              <Text color={theme.colors.labelSecondary} style={{ fontSize: 13, lineHeight: 16 }}>
                {description}
              </Text>
            ) : null}
          </View>
          {trailing != null ? <View style={[styles.trailing, { marginStart: 12 }]}>{trailing}</View> : null}
          {opens ? (
            <View style={[styles.androidArrow, mirrored(rtl)]}>
              <ChevronRightMd size={24} color={color} />
            </View>
          ) : trailCheck ? (
            <View style={styles.androidTrailCheck}>{chosen ? <PopupCheck color={color} /> : null}</View>
          ) : null}
        </Pressable>
      </CascadeRow>
    )
  }
  const color = disabled ? theme.color("--menu-disabled-label-color") : danger ? theme.color("--color-text-danger") : theme.colors.text
  const inner = theme.length("--menu-radius", 34) - theme.length("--menu-gutter", 10)
  const padding = cssBox(theme, "--menu-item-padding", [10, 8, 10, 6])
  const gap = theme.length("--menu-item-gap", 6)
  // The row's content keeps the panel's inline padding, its press the gutter (the web's capsule reaches 6 past the row)
  const inline = inlineExtra(theme)
  const checkColumn = surface.check && !heading
  const iconSize = theme.length("--menu-leading-icon-size", 20)
  const chevron = theme.length("--menu-check-size", 18)
  return (
    <Pressable
      {...semantics}
      ref={node as never}
      disabled={disabled}
      onPress={select}
      testID={testID}
      style={({ pressed }) => [
        styles.iosItem,
        {
          minHeight: theme.length("--menu-row-min-height", 42),
          borderRadius: inner,
          gap,
          paddingTop: padding.top,
          paddingBottom: padding.bottom,
          paddingStart: padding.left + inline,
          paddingEnd: padding.right + inline,
        },
        pressed ? { backgroundColor: theme.color("--menu-press-background") } : null,
      ]}
    >
      {checkColumn ? (
        <View style={[styles.check, { width: theme.length("--menu-check-column", 13), marginEnd: theme.length("--menu-check-gap", 8.5) - gap }]}>
          {checked && !stay ? <CheckMd size={chevron} color={color} /> : null}
        </View>
      ) : null}
      {icon ? (
        // In a menu with a selection the symbol stands 2 past the label line and its label 14 after it; in one
        // without, it is centred in a 36 column and its label 8 after it (touch.css)
        <View
          style={
            checkColumn
              ? { width: iconSize, alignItems: "center", marginStart: theme.length("--menu-check-icon-offset", 2), marginEnd: theme.length("--menu-check-icon-gap", 14) - gap }
              : { width: theme.length("--menu-leading-icon-slot", 36), alignItems: "center", marginEnd: theme.length("--menu-leading-icon-gap", 8) - gap }
          }
        >
          <IconDefaultsProvider size={iconSize} color={color}>
            {icon}
          </IconDefaultsProvider>
        </View>
      ) : null}
      {/* The label and its description 2 apart (the web's ItemLeading) */}
      <View style={[styles.text, { gap: 2 }]}>
        <Text color={color} weight={heading ? "semibold" : undefined} style={{ fontSize: theme.length("--menu-font-size", 17), lineHeight: theme.length("--menu-line-height", 20) }}>
          {children}
        </Text>
        {description != null ? (
          <Text
            color={disabled ? theme.color("--menu-disabled-description-color") : theme.color("--menu-description-color")}
            style={{ fontSize: theme.length("--menu-description-font-size", 13), lineHeight: theme.length("--menu-description-line-height", 18) }}
          >
            {description}
          </Text>
        ) : null}
      </View>
      {trailing != null ? <View style={[styles.trailing, { marginStart: 4 }]}>{trailing}</View> : null}
      {opens || heading ? (
        // The chevron of a submenu in the label's color, 18 across and 2 past the row's end: forward on its trigger,
        // turning down on the heading of the open one (iOS 27.2's turns in about 67ms)
        <Animated.View style={[styles.chevron, { width: chevron, height: chevron }, heading ? { transform: [{ rotate: turn ?? (rtl ? "-90deg" : "90deg") }] } : null]}>
          <View style={mirrored(rtl)}>
            <ChevronRightMd size={chevron} color={color} />
          </View>
        </Animated.View>
      ) : null}
    </Pressable>
  )
}

/** How far a phone menu's rows stand in from its gutter: `--menu-padding-inline` (16) less `--menu-gutter` (10). */
const inlineExtra = (theme: Theme) => theme.length("--menu-padding-inline", 16) - theme.length("--menu-gutter", 10)

/** The heading of a submenu stays and its items scroll; the menu's own items are a submenu's `items`. */
/** An open submenu, by the frame of the row that opened it; `owner` is that row, the only one whose items it follows. */
type OpenSub = Frame & { label: ReactNode; items: ReactNode; backLabel: string; owner?: object }

export type MenuSubContentProps = {
  /** The submenu's items: Menu.Item, Menu.Separator, Menu.Label. */
  children: ReactNode
  /** The row that goes back to the menu on Android, as the popup heads a submenu there. @default "Back" */
  backLabel?: string
}

const SubContext = createContext<MenuSubContentProps | null>(null)

/**
 * A submenu: a `Menu.SubTrigger` row and its `Menu.SubContent`. On iOS, as iOS 27.2 opens one, the submenu unrolls
 * over the menu from its row (SUB), headed by that row in Semibold, its chevron turning down (a press on it, or on the
 * menu behind, goes back), while the menu steps back (0.968 of its size, its rows at half strength). On Android, as a
 * page of its popup, the submenu slides in from the end over 300ms, headed by Back and an 8dp band, while the menu
 * moves back under a dim and the popup takes the submenu's size; Back, a drag towards the end or a flick goes back.
 * Choosing an item closes the whole menu.
 */
function MenuSub({ children }: { children: ReactNode }) {
  const parts = Children.toArray(children)
  const found = parts.find((child): child is ReactElement<MenuSubContentProps> => isValidElement(child) && child.type === MenuSubContent)
  return <SubContext.Provider value={found ? found.props : null}>{parts.filter((child) => child !== found)}</SubContext.Provider>
}
MenuSub.displayName = "Menu.Sub"

export type MenuSubTriggerProps = Pick<MenuItemProps, "children" | "icon" | "description" | "disabled" | "testID">

/**
 * The row that opens a submenu: the item's look with a chevron at its end. A `description` under its label can name
 * the submenu's choice, as UIKit writes a single-selection submenu's chosen item under its title.
 */
function MenuSubTrigger({ children, icon, description, disabled, testID }: MenuSubTriggerProps) {
  const sub = useContext(SubContext)
  const surface = useContext(SurfaceContext)
  const row = useRef<unknown>(null)
  const open = () => {
    if (!sub) return
    measure(row.current as Measurable | null, (box) => surface.openSub?.({ ...box, label: children, items: sub.children, backLabel: sub.backLabel ?? "Back", owner: row }))
  }
  // The submenu this row opened follows the app's state while it shows (a multiple choice keeps it open)
  const items = sub?.children
  const { subOpen, refreshSub } = surface
  useEffect(() => {
    if (subOpen) refreshSub?.(row, items)
  }, [items, subOpen, refreshSub])
  return (
    <MenuRow icon={icon} description={description} disabled={disabled} testID={testID} rowRef={row} stay={open} opens expanded={surface.subOpen}>
      {children}
    </MenuRow>
  )
}
MenuSubTrigger.displayName = "Menu.SubTrigger"

/** The items of a submenu; they show in the menu's panel once its trigger is pressed. */
const MenuSubContent: ((props: MenuSubContentProps) => null) & { displayName?: string } = () => null
MenuSubContent.displayName = "Menu.SubContent"

/**
 * Options of a multiple choice of which one is chosen (Select's `group`): radio items, read as such, in a menu that
 * stays open. Not on `Menu`: Select draws it.
 */
export function MenuRadioItems({ children }: { children: ReactNode }) {
  const surface = useContext(SurfaceContext)
  return <SurfaceContext.Provider value={{ ...surface, radio: true }}>{children}</SurfaceContext.Provider>
}

export function MenuSeparator() {
  const theme = useTheme()
  const surface = useContext(SurfaceContext)
  // Android parts a popup's groups with an 8dp band: a light gray (#F5F5F5, #262626 at night) in a row's menu, the text
  // at 6% in a header menu
  if (theme.isAndroid)
    return (
      <CascadeRow>
        <View style={[styles.androidSeparator, { backgroundColor: androidGray(theme, surface.header ? "menuBand" : "popupGap") }]} />
      </CascadeRow>
    )
  // The phone layer's separator: 1 tall in `--menu-separator-background-color`, `--menu-separator-gutter` around it
  const gutter = cssBox(theme, "--menu-separator-gutter", [10, 8, 10, 8])
  return (
    <View
      style={{
        height: 1,
        marginTop: gutter.top,
        marginBottom: gutter.bottom,
        marginStart: gutter.left + inlineExtra(theme),
        marginEnd: gutter.right + inlineExtra(theme),
        backgroundColor: theme.color("--menu-separator-background-color"),
      }}
    />
  )
}
MenuSeparator.displayName = "Menu.Separator"

/** A heading over a group of items. */
export function MenuLabel({ children }: { children: ReactNode }) {
  const theme = useTheme()
  const surface = useContext(SurfaceContext)
  const icons = useContext(LabelIconsContext)
  if (theme.isAndroid) {
    // Android's heading in a popup: a step quieter than the items' ink, Telegram's popup gray (dialogTextGray2, a
    // profile's subtitle in its ItemOptions, 13), 8 above and under it, on the items' words' line (18 in, or 61 after
    // their icons)
    return (
      <CascadeRow>
        <View style={[styles.androidLabel, icons ? styles.androidLabelIcons : null]}>
          <Text color={androidGray(theme, "popupText")} style={{ fontSize: 13, lineHeight: 16 }}>
            {children}
          </Text>
        </View>
      </CascadeRow>
    )
  }
  const padding = cssBox(theme, "--menu-label-padding", [4, 8, 10, 8])
  // In a menu with a checkmark column the title starts at the labels' column, as the web's (`--menu-check-label-inset`)
  const start = surface.check ? theme.length("--menu-check-label-inset", 27.5) : padding.left
  return (
    <Text
      // The web's MenuLabel: the tertiary text color
      color={theme.colors.textTertiary}
      weight="medium"
      style={{
        fontSize: theme.length("--menu-label-font-size", 13),
        lineHeight: theme.length("--menu-label-line-height", 15),
        paddingTop: padding.top,
        paddingBottom: padding.bottom,
        paddingStart: start + inlineExtra(theme),
        paddingEnd: padding.right + inlineExtra(theme),
      }}
    >
      {children}
    </Text>
  )
}
MenuLabel.displayName = "Menu.Label"

export const Menu = Object.assign(MenuRoot, {
  Trigger: MenuTrigger,
  Anchor: MenuAnchorPoint,
  Content: MenuContent,
  Item: MenuItem,
  Separator: MenuSeparator,
  Label: MenuLabel,
  Sub: MenuSub,
  SubTrigger: MenuSubTrigger,
  SubContent: MenuSubContent,
})

/**
 * The messenger's tail under a reactions bar (ACCESSORY_TAIL): two drops of the bar's glass. The large one shows only
 * under the bar's foot, its upper half standing inside the bar (two glasses over each other would tint and blur twice
 * there), so it reads as part of the bar; the small one stands apart. They stay as the bar opens into its panel, under
 * the panel's foot, as the messenger's do.
 */
function AccessoryTail({ tail, glass, side, top, fade, testID }: { tail: { x: number; out: 1 | -1 }; glass: { radius: number; elevation: "raised"; fillToken: string }; side: "left" | "right"; top: number; fade: Animated.Value | Animated.AnimatedInterpolation<number> | number; testID?: string }) {
  const { large, small, gap, inset } = ACCESSORY_TAIL
  // Room round the large drop for its shadow, cut at the bar's foot less its rim, which the drop covers where they meet,
  // as the messenger's bar and drops are one shape with no seam between them
  const shade = 16
  const seam = 1.5
  const smallMiddle = tail.x + tail.out * (large / 2 - inset + small / 2)
  // On the web the glass fades by itself (an opacity over it leaves its blur nothing to blur), with the bar; on a phone
  // the bar's own opacity takes them with it
  const web = Platform.OS === "web"
  const own = web ? fade : 1
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: web ? 1 : fade }]}>
      <View pointerEvents="none" style={[styles.accessoryLayer, { [side]: tail.x - large / 2 - shade, top: top - seam, width: large + shade * 2, height: large / 2 + seam + shade, overflow: "hidden" }]}>
        <Glass {...glass} radius={large / 2} testID={testID ? `${testID}-tail-large` : undefined} style={[styles.accessoryLayer, { [side]: shade, top: -large / 2 + seam, width: large, height: large, opacity: own } as unknown as ViewStyle]} />
      </View>
      <Glass {...glass} radius={small / 2} testID={testID ? `${testID}-tail-small` : undefined} style={[styles.accessoryLayer, { [side]: smallMiddle - small / 2, top: top + large / 2 + gap, width: small, height: small, opacity: own } as unknown as ViewStyle]} />
    </Animated.View>
  )
}

/**
 * A context menu's accessory bar (ContextMenu.Accessory) over the lifted element: a toolbar of its items, in the menu's
 * glass on iOS and on the popup's card on Android, coming and going with the menu (on iOS growing from 0.8 toward the
 * element; on the web it only fades, as a transform over a glass stops its blur). Its items close the menu through it.
 * An accessory with a panel (ContextMenu.AccessoryEmojiPanel) opens it from its More as a sheet (ACCESSORY_PANEL),
 * the bar staying where it stood under the sheet's dimming.
 */
function AccessoryBar({
  accessory,
  look,
  sheet,
  glass,
  progress,
  side,
  at,
  tail,
  panel,
  lift,
  top,
  keyboard,
  expanded,
  grow,
  onExpand,
  onSize,
  room,
  close,
}: {
  accessory: MenuAccessory
  look: AccessoryLook
  sheet: AccessoryPanelLook
  glass?: { radius: number; elevation: "raised"; fillToken: string }
  progress: Animated.Value | Animated.AnimatedInterpolation<number>
  /** The screen edge `at.x` is from (`right` on a phone that swaps left and right in a right-to-left layout). */
  side: "left" | "right"
  at: { x: number; y: number }
  /** iOS's tail (ACCESSORY_TAIL): the large drop's middle from the bar's left, and the side the small one leans to. */
  tail?: { x: number; out: 1 | -1 }
  /** Where the sheet stands once opened, and how high it may go: over a keyboard its search brought up it stands at
   * `top`, its content ending over the keys (`keyboard`, their height from the screen's bottom). */
  panel: PanelFrame | null
  /** How far the bar goes up as the sheet comes, onto the sheet's top (0 or less). */
  lift: number
  top: number
  keyboard: number
  expanded: boolean
  grow: Animated.Value
  onExpand: () => void
  onSize: (size: Size) => void
  /** The width the bar may take between its edges from the screen's sides. */
  room: number
  close: () => void
}) {
  const theme = useTheme()
  const web = Platform.OS === "web"
  const round = look.height / 2
  const grows = glass != null && !web && !theme.reducedMotion
  // Android: Telegram's reactions pill, in the glass of the bar controls
  const androidGlass = useAndroidGlass("bar")
  const parts = flattenChildren(accessory.children)
  const content = parts.find(isAccessoryPanel) ?? null
  // As many items as the screen's room holds, as Telegram's bar shows as many reactions as fit: past them the last
  // reactions go, the More (which opens them all) kept at the end
  const all = parts.filter((part) => !isAccessoryPanel(part))
  const fit = Math.max(1, Math.floor((room - 2 * look.pad + look.gap) / (look.item + look.gap)))
  const isMore = (part: ReactNode) => isValidElement(part) && (part.props as { more?: boolean }).more === true
  const kept = all.filter(isMore)
  const items = all.length <= fit ? all : [...all.filter((part) => !isMore(part)).slice(0, Math.max(0, fit - kept.length)), ...kept]
  const opened = expanded && content != null && panel != null ? panel : null
  const row = (
    <SurfaceContext.Provider value={{ close, check: false }}>
      <AccessoryLookContext.Provider value={look}>
        <AccessoryExpandContext.Provider value={content != null ? onExpand : null}>{items}</AccessoryExpandContext.Provider>
      </AccessoryLookContext.Provider>
    </SurfaceContext.Provider>
  )
  return (
    <>
      <Animated.View
        // Under an open sheet the bar stays where it stood, out of reach
        ref={opened ? INERT : LIVE}
        pointerEvents={opened ? "none" : "auto"}
        accessibilityElementsHidden={opened != null}
        importantForAccessibility={opened ? "no-hide-descendants" : "auto"}
        accessibilityRole="toolbar"
        aria-label={accessory.accessibilityLabel}
        testID={accessory.testID}
        // The web's keys in a toolbar (WAI-ARIA): the arrows move to the next item round the row, Home and End to its ends
        {...(web ? { onKeyDown: accessoryKeyDown } : null)}
        onLayout={(event) => onSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
        style={[
          styles.accessory,
          { [side]: at.x, top: opened && lift < 0 ? grow.interpolate({ inputRange: [0, 1], outputRange: [at.y, at.y + lift] }) : at.y, height: look.height, borderRadius: round },
          // On the web the glass fades by itself (an opacity over it leaves its blur nothing to blur)
          glass != null && web ? null : { opacity: progress },
          grows ? { transformOrigin: "50% 100%", transform: [{ scale: (progress as Animated.Value).interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] } : null,
        ]}
      >
        {glass != null ? <Glass {...glass} radius={round} style={[StyleSheet.absoluteFill, { borderRadius: round, opacity: web ? progress : 1 } as unknown as ViewStyle]} /> : null}
        {glass != null && tail != null ? (
          <View pointerEvents="none" style={[styles.accessoryLayer, styles.tailPlace, { [side]: 0, top: 0 }]}>
            <AccessoryTail tail={tail} glass={glass} side={side} top={look.height} testID={accessory.testID} fade={web ? progress : 1} />
          </View>
        ) : null}
        {glass != null ? null : (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { ...androidGlass, borderRadius: round } as ViewStyle,
            ]}
          />
        )}
        <Animated.View style={[styles.accessoryRow, { height: look.height, paddingHorizontal: look.pad, gap: look.gap }, glass != null && web ? { opacity: progress } : null]}>{row}</Animated.View>
      </Animated.View>
      {opened ? (
        <AccessorySheet frame={opened} top={top} keyboard={keyboard} look={sheet} grow={grow} progress={progress} close={close} testID={accessory.testID}>
          {content}
        </AccessorySheet>
      ) : null}
    </>
  )
}

const SHEET_STILL_MS = 100
/** The mark of a part that takes the keyboard's place, on the web: a field under the menu lets the focus go to it. */
const KEYS_PLACE = Platform.OS === "web" ? ({ dataSet: { plexKeysPlace: "" } } as object) : null
const always = () => true
const endTouch = (event: { cancelable?: boolean; preventDefault?: () => void; nativeEvent?: { cancelable?: boolean } }) => {
  if (event.cancelable !== false && event.nativeEvent?.cancelable !== false) event.preventDefault?.()
}

/**
 * The drag down from an accessory's sheet's top: the sheet follows the finger down; past a quarter of its height (or
 * on a fling) it closes the menu, else it goes back up. One responder for the sheet's life, told the latest state after
 * each render.
 */
function sheetDragGesture(drag: Animated.Value) {
  let state = { close: () => {}, height: 1, reduced: false }
  // When the finger last moved: one still for a tenth of a second lets go at no speed (Codex r1), as BottomSheet's
  let movedAt = 0
  const back = () => {
    if (state.reduced) return drag.setValue(0)
    Animated.timing(drag, { toValue: 0, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
  }
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, move) => Math.abs(move.dy) > 4,
    onPanResponderMove: (_, move) => {
      movedAt = Date.now()
      drag.setValue(Math.max(0, move.dy))
    },
    onPanResponderRelease: (_, move) => {
      const vy = Date.now() - movedAt > SHEET_STILL_MS ? 0 : move.vy
      if (move.dy > state.height / 4 || vy > 0.5) state.close()
      else back()
    },
    onPanResponderTerminate: back,
  })
  return {
    responder,
    update: (next: typeof state) => {
      state = next
    },
  }
}

/**
 * The sheet an accessory bar opened (ACCESSORY_PANEL): up from the screen's foot on `grow` (0 to 1) over a dimming
 * that comes with it, down again as the menu goes (`progress`), its content (the accessory's panel) at its whole size.
 * A keyboard its search brings up raises it to `top`, its content ending over the keys. A drag down from its top past
 * a quarter of its height (or a fling) closes the menu, a shorter one puts it back; a press on the dimming closes it.
 */
function AccessorySheet({
  frame,
  top,
  keyboard,
  look,
  grow,
  progress,
  close,
  testID,
  children,
}: {
  frame: PanelFrame
  top: number
  keyboard: number
  look: AccessoryPanelLook
  grow: Animated.Value
  progress: Animated.Value | Animated.AnimatedInterpolation<number>
  close: () => void
  testID?: string
  children: ReactNode
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const window = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const background = android ? theme.material.surfaceContainerLow : theme.color("--mobile-surface-elevated-grouped-primary", theme.colors.groupedBackground)
  const grabber = android ? withAlpha(theme.material.onSurfaceVariant, 0.4) : theme.colors.labelSecondary
  const raised = keyboard > 0
  const reduced = theme.reducedMotion
  // 0 where it opened, 1 at `top` over the keyboard
  const [lift] = useState(() => new Animated.Value(raised ? 1 : 0))
  useEffect(() => {
    if (reduced) return lift.setValue(raised ? 1 : 0)
    // With the keys, at their pace
    Animated.timing(lift, { toValue: raised ? 1 : 0, ...keyboardTiming(android), useNativeDriver: false }).start()
  }, [raised, reduced, android, lift])
  const [drag] = useState(() => new Animated.Value(0))
  const [gesture] = useState(() => sheetDragGesture(drag))
  useEffect(() => gesture.update({ close, height: frame.height, reduced }))
  const responder = gesture.responder
  // The sheet stands at `top` as tall as the screen under it, moved down to where it is: off the screen's foot while
  // it is shut, at its frame open, at `top` raised; and with the finger
  const room = window.height - top
  const shown = useMemo(() => Animated.multiply(grow, progress), [grow, progress])
  const moved = useMemo(
    () =>
      Animated.add(
        Animated.add(Animated.multiply(Animated.subtract(1, shown), room), Animated.multiply(shown, Animated.multiply(Animated.subtract(1, lift), frame.y - top))),
        drag,
      ),
    [shown, room, lift, frame.y, top, drag],
  )
  const height = raised ? room - keyboard : frame.height
  const bottom = raised ? 0 : insets.bottom
  const value = useMemo(() => ({ width: window.width, height, bottom, close }), [window.width, height, bottom, close])
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0, 0, 0, ${look.dim})`, opacity: shown }]}>
        {/* A plain touch target, as the overlay's scrim (Codex r1): on the web a Pressable takes the focus, Shift+Tab
            from the field landing on it; a screen reader skips it */}
        <View
          importantForAccessibility="no"
          aria-hidden
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={always}
          onResponderRelease={close}
          // The browser's own mouse events and click after a tap land on what is under the menu once it closes
          {...(Platform.OS === "web" ? { onTouchEnd: endTouch as never } : null)}
          testID={testID ? `${testID}-sheet-dim` : undefined}
        />
      </Animated.View>
      <Animated.View
        style={[styles.sheet, { top, height: room, borderTopLeftRadius: look.radius, borderTopRightRadius: look.radius, backgroundColor: background, transform: [{ translateY: moved }] }]}
        testID={testID ? `${testID}-sheet` : undefined}
        // It takes the keys' place: the focus coming into it lets a field outside go (Overlay's kept typing)
        {...KEYS_PLACE}
      >
        <AccessoryPanelContext.Provider value={value}>{children}</AccessoryPanelContext.Provider>
        <View {...responder.panHandlers} style={[styles.sheetTop, { height: look.room }]} testID={testID ? `${testID}-sheet-grabber` : undefined}>
          <View style={{ marginTop: look.grabber.top, width: look.grabber.width, height: look.grabber.height, borderRadius: look.grabber.height / 2, backgroundColor: grabber }} />
        </View>
      </Animated.View>
    </>
  )
}

function accessoryKeyDown(raw: unknown) {
  const event = raw as { key: string; target?: unknown; currentTarget?: unknown; preventDefault: () => void }
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return
  const found = (event.currentTarget as { querySelectorAll?: (selector: string) => ArrayLike<DomItem> } | null)?.querySelectorAll?.('[role="button"]')
  const items = found ? Array.from(found).filter((item) => item.getAttribute("aria-disabled") !== "true") : []
  if (!items.length) return
  event.preventDefault()
  const index = items.indexOf(event.target as DomItem)
  const back = event.key === previousKey(isRTL(event.currentTarget))
  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (back ? -1 : 1) + items.length) % items.length
  items[next].focus()
}

export type MenuAccessoryItemProps = {
  /** An emoji (drawn at 28) or an element of the app's own. */
  children?: ReactNode
  onPress?: () => void
  /** Its name for assistive technologies: an emoji's name, as "Heart" or "Thumbs Up". */
  accessibilityLabel: string
  /** The one the person already chose: a circle of the gray fill (the secondary container on Android) behind it. */
  selected?: boolean
  /**
   * The bar's More, at its end: a smaller circle of the gray fill with `icon` (a face with a plus by default). In an
   * accessory with a panel (ContextMenu.AccessoryEmojiPanel) it opens the panel's sheet, a plus by default, as
   * WhatsApp's reactions.
   */
  more?: boolean
  /** More's icon. */
  icon?: ReactNode
  /** A press closes the menu after `onPress` (More that opens a panel keeps it open). @default true */
  closes?: boolean
  disabled?: boolean
  testID?: string
}

/**
 * An item of a context menu's accessory bar: a round button 36 across on iOS (40dp on Android) with an emoji or an
 * element in it, or the bar's More (30, 32dp). A press runs `onPress` and closes the menu.
 */
export function MenuAccessoryItem({ children, onPress, accessibilityLabel, selected = false, more = false, icon, closes = true, disabled = false, testID }: MenuAccessoryItemProps) {
  const theme = useTheme()
  const surface = useContext(SurfaceContext)
  const look = useContext(AccessoryLookContext) ?? (theme.isAndroid ? ACCESSORY.android : ACCESSORY.ios)
  const expand = useContext(AccessoryExpandContext)
  // More in an accessory with a panel opens the bar into it
  const opens = more && expand != null
  const across = more ? look.more : look.item
  // More stands in the middle of an item's room, as the messenger's in its bar's last slot (on Android too)
  const slot = more ? look.item : across
  const gray = theme.isAndroid ? withAlpha(theme.material.onSurface, 0.08) : theme.color("--color-background-secondary-soft-alpha")
  const chosen = theme.isAndroid ? theme.material.secondaryContainer : gray
  const glyph = theme.isAndroid ? theme.material.onSurfaceVariant : theme.colors.textSecondary
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled, ...(opens ? { expanded: false } : null) }}
      // A button's chosen state on the web is aria-pressed (aria-selected belongs to tabs and options)
      {...(Platform.OS === "web" ? ({ "aria-pressed": selected, ...(opens ? { "aria-expanded": false } : null) } as object) : null)}
      disabled={disabled}
      testID={testID}
      onPress={() => {
        onPress?.()
        if (opens) expand()
        else if (closes) surface.close()
      }}
      style={({ pressed }: { pressed: boolean }) => [
        styles.accessoryItem,
        { width: slot, height: slot, borderRadius: slot / 2, backgroundColor: slot !== across ? "transparent" : selected ? chosen : more || pressed ? gray : "transparent", opacity: disabled ? 0.4 : 1 },
      ]}
    >
      {more ? (
        <View style={[styles.accessoryItem, slot !== across ? { width: across, height: across, borderRadius: across / 2, backgroundColor: gray } : null]}>
          {icon ??
            // WhatsApp's plus, the phone's large one (a toolbar's small icon, 18 of ink in its 30 circle)
            (opens ? <PlusLg size={theme.isAndroid ? 24 : 23.56} color={glyph} /> : <EmojiAdd size={theme.isAndroid ? 20 : 18} color={glyph} />)}
        </View>
      ) : typeof children === "string" ? (
        <Text style={{ fontSize: look.emoji, lineHeight: look.emoji * 1.2, textAlign: "center" }} accessible={false}>
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  )
}

/** Android: the words 19 after an item's 24dp icon, 61 in as Telegram's */
const ANDROID_ICON_GAP = 19

const styles = StyleSheet.create({
  accessory: { position: "absolute", flexDirection: "row", alignItems: "center" },
  accessoryRow: { flexDirection: "row", alignItems: "center" },
  accessoryLayer: { position: "absolute" },
  sheet: { position: "absolute", left: 0, right: 0, overflow: "hidden", borderCurve: "continuous" },
  // The sheet's top, its grabber in its middle: the drag that closes it
  sheetTop: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" },
  // The tail's place in the bar's shape: a point its drops stand from, on the shape's foot
  tailPlace: { width: 0, height: 0 },
  // After the label 12 at the least on Android, where the popup fits its widest row and so widens for the pictures,
  // and 4 on iOS, whose menu is 250 wide: a label of 98 still stands on one line beside three pictures
  trailing: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
  accessoryItem: { alignItems: "center", justifyContent: "center" },
  preview: { position: "absolute", overflow: "hidden" },
  lifted: { position: "absolute", overflow: "visible" },
  trigger: { alignSelf: "flex-start" },
  surface: { position: "absolute", outlineWidth: 0, outlineStyle: "none" as "solid" },
  // The morph's clip: the glass's own shape, which a small frame turns round
  clip: { overflow: "hidden", borderCurve: "continuous" },
  shrink: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  // Android's popup: 12dp corners, the items flush with its edges, a soft shadow
  android: { borderRadius: 12, overflow: "hidden" },
  androidFill: { position: "absolute", top: 0, bottom: 0, start: 0, end: 0 },
  // A header menu: 22dp corners, 5 above and under its rows
  androidHeaderPanel: { borderRadius: 22 },
  androidHeaderPage: { paddingVertical: 5 },
  // A page keeps its own size while the popup's changes around it
  androidPageBox: { alignSelf: "flex-start", flexShrink: 0 },
  androidPage: { flexShrink: 0, flexGrow: 0 },
  androidSubPage: { position: "absolute", top: 0, alignItems: "flex-start" },
  gone: { opacity: 0 },
  androidItem: { minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 6, outlineWidth: 0, outlineStyle: "none" as "solid" },
  // The 24dp icon at 18, the text 19 after it: 61 in, Telegram's ActionBarMenuSubItem (its text at 43 from the 18)
  androidIcon: { width: 24, marginEnd: ANDROID_ICON_GAP, alignItems: "center" },
  // A chosen option's check at the end: a 24dp column 18 after the text (the 26 glyph box centered on it)
  androidTrailCheck: { width: 24, marginStart: 18, alignItems: "center", justifyContent: "center" },
  androidLeadCheck: { width: 26, marginEnd: 8, alignItems: "center", justifyContent: "center" },
  // The submenu arrow: 24dp at the end, the text 8 before it
  androidArrow: { width: 24, marginStart: 8, alignItems: "center" },
  androidSeparator: { height: 8 },
  androidLabel: { paddingHorizontal: 18, paddingVertical: 8 },
  // The words of items with icons: the icon's 24 at 18 and 20 after it
  androidLabelIcons: { paddingStart: 18 + 24 + ANDROID_ICON_GAP },
  iosItem: { flexDirection: "row", alignItems: "center", borderCurve: "continuous" },
  // The check column (13), 8.5 before the label (6 of the row gap and 2.5): the label stands 27.5 in, as `--menu-check-label-inset`
  check: { alignItems: "center", overflow: "visible" },
  // 2 past the row's end, as the web's SubTriggerIcon
  chevron: { alignItems: "center", justifyContent: "center", marginEnd: -2 },
  // Grows and shrinks from its own width (not `flex: 1`, whose zero basis gives an Android menu sized by its items no width)
  text: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
})
