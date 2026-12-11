import { Children, cloneElement, createContext, Fragment, isValidElement, useCallback, useContext, useEffect, useId, type ComponentRef, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement, type ReactNode, type RefObject } from "react"
import { InSheetContext, ownsFoot, SheetBoundsContext, SheetFloatInsetContext, SheetInsetContext, SheetSideContext, SheetScrollContext, SheetViewportContext, createSheetViewport, type SheetInset } from "./context"
import { Animated, Easing, I18nManager, PanResponder, Platform, StyleSheet, View, useWindowDimensions, type GestureResponderHandlers, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type PanResponderGestureState, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context"
import { childrenOfType, flattenChildren } from "../../internal/children"
import { titleDescriptionGap } from "../../internal/titleGap"
import { useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { iosDim, OpenedOnce, Overlay, ANDROID_DIM, IOS_SHEET } from "../../internal/Overlay"
import { isRTL } from "../../internal/direction"
import { criticalSpringEasing } from "../../internal/motion"
import { sameLook } from "../../internal/sameLook"
import { StillCopyContext } from "../../internal/stillCopy"
import { nativeDriver } from "../../internal/transition"
import { BarBackdrop, SoftBarBottomEdge, SoftBottomEdge } from "../../internal/BarBackdrop"
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg"
import { withAlpha } from "../../theme/material"
import { GroupedSurfaceProvider, useTheme } from "../../theme/ThemeProvider"
import { useListMetrics } from "../List/List"
import type { Theme } from "../../theme/types"
import { BarFieldContext, BarItemContext, Button, type BarItemStyle, type ButtonProps } from "../Button/Button"
import { IconButton } from "../IconButton/IconButton"
import SearchLg from "../../icons/plex/SearchLg"
import { NavigationButton } from "../NavigationButton/NavigationButton"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { isIconElement } from "../../internal/leadingPicture"
import { Text } from "../Text/Text"
import { Toolbar } from "../Toolbar/Toolbar"

/** The tones of a hero's symbol. */
export type BottomSheetHeroTone = "accent" | "secondary" | "success" | "warning" | "danger"

export type BottomSheetHero = {
  /**
   * A picture or a video at the sheet's top, edge to edge and under its bar (Close stands over it, the bar clear),
   * fading into the sheet's background at its foot, in either scheme; the title stands under it. It fills a box the
   * sheet's width at `mediaAspectRatio` (give it `width: "100%", height: "100%"`). With less motion asked for, the app
   * gives a still frame.
   */
  media?: ReactNode
  /** The media's width over its height. @default 16 / 9 */
  mediaAspectRatio?: number
  /**
   * How the media ends at its foot: `"fade"` into the sheet's background, its edge never showing; `"edge"` on a
   * distinct edge, the picture whole to its last row, as an iOS page sheet led by its media, the title further under it
   * (20pt on iOS, 16dp on Android; `--bottom-sheet-hero-edge-gap`). @default "fade"
   */
  mediaEdge?: "fade" | "edge"
  /**
   * Where the media stands: `"above"`, a band over the title (its height its own); `"backdrop"`, behind the symbol,
   * the title and the description, as a plan sheet's brand picture, from the sheet's top under Close and edge to edge
   * down to the hero's foot, fading into the sheet's background over its whole height on an eased curve, its foot the
   * sheet's own color. A backdrop takes no room: the sheet is laid out as a hero with only its symbol, the words in the
   * sheet's own colors, the symbol in white (`--white`), and `mediaAspectRatio` and `mediaEdge` do not apply; give the
   * media `width: "100%", height: "100%"` and a cover fit. @default "above"
   */
  mediaPlacement?: "above" | "backdrop"
  /** A symbol (an icon of the set, sized and colored by the sheet) or a drawing of the app's own, at its own size. */
  icon?: ReactNode
  /**
   * The symbol's size: `"platform"`, the platform's hero (iOS 26's 56pt symbol, Material's 24dp hero icon over its
   * headline); `"large"`, iOS's 56 on both (`--bottom-sheet-hero-icon-size-large`), for a sheet whose words keep iOS's
   * structure on Android, its title large. @default "platform"
   */
  iconSize?: "platform" | "large"
  /** The sheet's title, large and centered under the symbol (at the start with `align="leading"`). */
  title: ReactNode
  /**
   * A line or two under the title (4pt on iOS, 16dp on Android), its words as far under the title's as its own lines
   * are apart and further by the platform's step a brand sets (`--title-description-step`), or by the hero's own in
   * its place (`--bottom-sheet-hero-title-description-step`, `-android`) for a title on a line of the app's own.
   */
  description?: ReactNode
  /** The symbol's color. @default "accent" */
  tone?: BottomSheetHeroTone
  /**
   * Where the symbol, the title and the description stand: `"center"`, the platforms' hero; `"leading"`, on the
   * content's leading side (its inset from the sheet's edge, the right one in a right-to-left layout), the text
   * starting there, as a page sheet led by its media. The type and the spacing stay the sheet's. @default "center"
   */
  align?: "center" | "leading"
  /**
   * The sides the symbol, the title and the description keep: `"content"`, the content's (20pt on iOS, in line with
   * Close); `"actions"`, the line of the Footer's actions (36pt from the screen's sides on iOS, concentric with its
   * corners; the same as the content's on Android), as a page whose words stand over its action; `"rows"`, the line of
   * a grouped list's rows under it (the card's side and `useListMetrics().rowInset`: 40 from the screen's sides on
   * iOS, 32 on Android), as a sheet whose words stand over its choices. The media stays edge to edge.
   * @default "content"
   */
  textInset?: "content" | "actions" | "rows"
  /**
   * A mark over the media's middle, above its fade (decorative, hidden from assistive technology), in a square of
   * `--bottom-sheet-hero-media-icon-size` (72pt on iOS, 64dp on Android): an icon of the set takes that size in white
   * (`--white`); a drawing of the app's own keeps its colors and its strokes, a thin-lined mark included, and fills
   * the square with `absoluteFill` or a size of 100%. Over a backdrop it stands in the symbol's place, when there is no
   * `icon`.
   */
  mediaIcon?: ReactNode
}

export type BottomSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** A title over the content, centered on iOS. */
  title?: ReactNode
  /**
   * A hero header at the top of the content instead of a title in the bar, as a setup or a what's-new sheet: on iOS a
   * 56pt symbol over a centered Title 1 bold (28/34) and an optional 17/22 description, the bar keeping only Close; on
   * Android Material's hero icon (24dp, secondary) over a centered headline (24/32) and a 14/20 supporting text, Close
   * in its bar's circle. It names the sheet.
   */
  hero?: BottomSheetHero
  children?: ReactNode
  /** A tap on the dim, a drag down, Close, Android's back and Escape close it. @default true */
  dismissible?: boolean
  /** Accessible name when there is no title. */
  "aria-label"?: string
  testID?: string
  /** The sheet's content area. */
  contentStyle?: StyleProp<ViewStyle>
  /**
   * The accessible name of what closes the sheet: on iOS the Close button at the leading edge of its bar, on Android
   * the dim above the sheet, which TalkBack reads as a button.
   * @default "Close"
   */
  closeLabel?: string
  /**
   * The sheet's height, as an iOS sheet's detent: `content`, as tall as its content; `medium`, half the screen;
   * `large`, as tall as a sheet goes; or a height in points. A sheet of a fixed height keeps it while its content
   * changes (pages that open inside it), its content scrolling within. @default "content"
   */
  detent?: "content" | "medium" | "large" | number
  /**
   * iOS 26: the sheet floats, as Maps' filter panels: 8 from the screen's sides and bottom
   * (`--bottom-sheet-floating-inset`), its top corners 36 (`--bottom-sheet-floating-radius-top`) and its bottom ones
   * the screen's less those 8, 44 (`--bottom-sheet-floating-radius`), no grabber. `"auto"` floats a sheet short of the
   * screen's height only: a `large` sheet meets the edges, and so does one as tall as its content that reaches the top.
   * By default the sheet meets the screen's edges. Android keeps Material's sheet at the screen's edge.
   * @default false
   */
  floating?: boolean | "auto"
  /**
   * Android: Telegram's grip, 36 by 4, 12 under the sheet's top, as its attachment sheet draws it on a sheet that drags
   * between two heights. A sheet of one height has none (Telegram's sheets of choices, its birthday picker; iOS shows
   * no grabber on a sheet whose height does not change), as every Plex UI sheet is: set it for a sheet of your own that
   * moves between heights. The room over the content stays either way. iOS draws no grabber. @default false
   */
  grip?: boolean
  /**
   * Android: `title` is Telegram's titled sheet, for a picker that saves from its foot (its birthday picker): no bar and
   * no Close (the dim, back and a drag close it), the `title` at the start, 22 from the side and 12 from the top, 20
   * Medium in the text color, 4 over the content; a `BottomSheet.Footer`'s actions across the sheet 16 from its sides,
   * 15 under the content, 4 apart and 16 over the foot, each 48 tall, a filled one a pill. `bar` is the sheet's bar.
   * iOS keeps its bar. @default "bar"
   */
  header?: "bar" | "title"
  /**
   * The bar's trailing action, across from Close: a `NavigationButton action="confirm"` that applies the sheet's
   * draft, as Maps' filter panels. In the bar a confirm is its prominent action: on iOS the accent circle, the bar's
   * gray glass while `disabled` (nothing changed yet), the same element as it turns on.
   * Or a word that acts on the list under it, a `<Button variant="ghost">` (Select All, Edit, as a bar's text item):
   * on iOS a glass capsule in the label color, on Android the bar's glass pill. The title stays in the bar's middle,
   * Close's side taking the word's width.
   */
  action?: ReactNode
  /**
   * The sheet holds grouped Lists, as a settings sheet: on iOS the elevated grouped background (light gray, the
   * elevated dark gray at night) under white cards (a lighter gray at night); on Android Telegram's gray sheet under
   * white cards, 12 in with 16 corners: by day the gray of a screen of lists, at night the container surface under a
   * higher one's cards.
   * @default false
   */
  grouped?: boolean
  /**
   * iOS: the view the sheet zooms out of as it opens and back into as it closes, as iOS 18's zoom transition
   * (`.navigationTransition(.zoom)`), with which Music opens its player from the mini player: the sheet grows from the
   * view's frame and corners to its own on the sheet's spring, its content scaled from the view's width and fading in
   * over the first fifth, and shrinks back into wherever the view stands then (a tab bar may have minimized), from a
   * drag too. Give it a ref of the app's content in a TabBar accessory, or of a card. Android keeps its sheet's slide,
   * Reduce Motion its fade.
   */
  zoomFrom?: RefObject<ZoomSource | null>
  /** The corner radius of the view the sheet zooms from. @default half its height, a capsule */
  zoomRadius?: number
}

/** A view a sheet zooms from: anything a ref reaches that tells its frame on the screen, as a View. */
export type ZoomSource = { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void }

export type BottomSheetFooterProps = {
  /** The actions, top to bottom: on iOS the main one first, as a setup sheet sets them. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * The actions of a sheet, pinned under its content, which scrolls above them: the web's `Dialog.Footer` (12 above,
 * 16 at the sides and above the home indicator, 10 between actions, the content fading out 15 above it). A child
 * of `BottomSheet`, which lays it out.
 */
function BottomSheetFooter(_: BottomSheetFooterProps) {
  return null
}

export type BottomSheetToolbarProps = {
  /**
   * The bar's parts, as a bottom `Toolbar`'s: a `Toolbar.Content fill` holding a search `Input`, and while the search is
   * active a `Toolbar.Trailing` with a `NavigationButton action="close"` that ends it.
   */
  children?: ReactNode
  /**
   * The search is active (its field focused, or holding a query): on iOS the sheet's bar goes, Close and the title
   * with it, and the content rises into its room, as iOS 27.2's searchable sheet does. @default false
   */
  active?: boolean
  /**
   * Where the search stands. "bottom": at the sheet's foot, as iOS 26's `.searchable` over a list in a sheet. "top":
   * under the sheet's bar, as iOS 27.2's `.searchable(placement: .navigationBarDrawer(displayMode: .always))`: the field
   * 44 tall, 10 under the bar's row and in line with Close, the content scrolling under both into one soft edge; while
   * active the bar goes and the field rises into its row, the X 10.67 after it. Android searches from the sheet's bar
   * either way (see `BottomSheet.Toolbar`). @default "bottom"
   */
  placement?: "bottom" | "top"
  /** Android: the accessible name of the magnifier at the bar's end that opens the search. @default "Search" */
  searchLabel?: string
  /**
   * The edge across the sheet under a bar at its foot while rows run on under it (iOS). `"soft"`: iOS 26's soft edge,
   * the rows blurred and faded into the sheet's color behind the controls. `"none"`: no edge; the rows stay sharp up to
   * the controls, which keep their own glass, and the content still ends over the field, its last row whole above it.
   * A bar at the top keeps the bar's edge. @default "soft"
   */
  edge?: "soft" | "none"
  testID?: string
}

/**
 * A bar at the foot of the sheet, as iOS 26 sets a search over a list in a sheet (`.searchable`): on iOS a bottom
 * `Toolbar` over the content, which scrolls on under it into its soft edge and ends 7 over its field (the edge shows
 * only while rows run on under the field, not in a sheet whose rows end over it); the field stands
 * 28 from the sheet's sides and 28 over the screen's edge, and over the keyboard 8 from the sides and 7 over it, an
 * ending X 12 after it (iOS 27.2). In a sheet as tall as its content the sheet keeps the height it had at its fullest,
 * so a query that leaves fewer rows does not move the field. With `placement="top"` it stands under the sheet's bar
 * instead (iOS 27.2's search in the navigation bar's drawer). On Android a sheet with a bar searches from it, as a
 * screen's bar does (Telegram's location sheet): a magnifier at the bar's end; pressed, the bar's row turns into the
 * field (the bar's 46dp capsule, its words 18 in, no magnifier of its own), which takes the focus, after the
 * `Toolbar.Trailing` close in the bar's leading place, which ends the search; the list stays where it stands. The search
 * stays open while `active`. A sheet with no bar stands the field at the top of its content. A child of `BottomSheet`
 * or of a `BottomSheet.Page`, which lays it out.
 */
function BottomSheetToolbar(_: BottomSheetToolbarProps) {
  return null
}

export type BottomSheetPageProps = {
  /** The page stands over the sheet's root (or over the page before it among the children). */
  open: boolean
  /** Back, a swipe back (iOS), Escape and Android's back ask for `false`. */
  onOpenChange: (open: boolean) => void
  /** The page's title, in its bar. */
  title?: ReactNode
  /** The bar's trailing action, as the sheet's own: a `NavigationButton action="confirm"`, or a word. */
  action?: ReactNode
  /** The accessible name of Back. @default "Back" */
  backLabel?: string
  /** The page's content; a `BottomSheet.Footer` among it pins actions under it, a `BottomSheet.Toolbar` a bar. */
  children?: ReactNode
  /** The page's content area. */
  contentStyle?: StyleProp<ViewStyle>
  /** The page holds grouped Lists (the sheet's own setting by default). */
  grouped?: boolean
  testID?: string
}

/**
 * A page inside the sheet, as a NavigationStack in an iOS sheet: it comes in over the sheet's content with Back at its
 * bar's leading edge and its own title and action, and goes back to it, the sheet keeping its place and its height.
 * iOS 27.2's push: from the trailing edge on a critically damped spring, the root going 0.3 of the width to the
 * leading side under a dim, the bar's items in place (an item both have stays, Close gives way to Back); a swipe toward
 * the trailing side takes it back. Android: Material's shared axis X. With reduced motion it fades. A child of
 * `BottomSheet`, which lays it out; pages open in the order they come.
 */
function BottomSheetPage(_: BottomSheetPageProps) {
  return null
}

/**
 * When a drag closes the sheet. Android's sheet: past 0.8cm (about 50dp), or on a flick down of 3500 px/s
 * (about 1.33dp per ms, the unit of PanResponder's velocity); a flick up as fast keeps it. An iOS sheet closes past
 * 0.44 of its height, or on a firm flick: iOS 27.2's sheet let go by a held finger went back from 41.9% of its height
 * (large) and 30% (medium) and closed from 46.8% and 45.6%.
 */
const RELEASE = {
  android: { distance: () => 50, velocity: 1.33 },
  ios: { distance: (height: number) => (height || 1) * 0.44, velocity: 1 },
}

/** UIKit's sheet spring (critically damped, ω 18.2) in Animated.spring's terms: a sheet a drag let go goes back on it. */
const IOS_SETTLE = { stiffness: IOS_SHEET.omega ** 2, damping: 2 * IOS_SHEET.omega, mass: 1, overshootClamping: true }

/** How a drag let the sheet go when it closed it: the finger's speed down (points a second) and how far it had come. */
export type SheetRelease = { velocity: number; offset: number }

/** A finger still this long (ms) before it lets go lets the sheet go at no speed. */
const STILL_MS = 100

/** Android's sheet goes back to its place over 250ms for each 0.8cm of the drag, on the default ease curve. */
const ANDROID_SETTLE = { duration: 250, distance: 50, easing: Easing.bezier(0.25, 0.1, 0.25, 1) }

/** Android's sheet opens from, and leaves for, 10dp under the screen's edge. */
const ANDROID_OFFSCREEN = 10
/** Android's touch slop: a drag down this far takes the sheet. */
const ANDROID_SLOP = 8

type GestureState = {
  dismissible: boolean
  height: number
  onOpenChange: (open: boolean) => void
  android: boolean
  reduced: boolean
  /** The screen on top (the root or a page), whose content's scroll the drag reads. */
  active: string
}

/** A screen's content as the drag reads it (Android): where it stands scrolled, and how tall it and its view are. */
type ContentMetrics = { scrollY: number; viewport: number; contentHeight: number }
type ContentHandlers = {
  onTouchStart: () => void
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  onLayout: (event: LayoutChangeEvent) => void
  onContentSizeChange: (width: number, height: number) => void
}

/**
 * The drag of a sheet: down only, closing it past the platform's distance or on a flick; back to its place otherwise.
 * On iOS its bar takes the drag. On Android the whole sheet does: a drag that starts on the content takes the sheet
 * only while the content is scrolled to its top, and only down, mostly (three times as far as sideways); else the
 * content scrolls.
 *
 * On a phone the sheet stands in a React Native `Modal`, which takes every touch that nothing in it takes, and a touch
 * the Modal holds is never offered to the views in it as it moves. So there the sheet takes a touch as it starts (on
 * iOS its bar; on Android its title and footer, and its content while that cannot scroll, since a sheet that holds a
 * touch keeps its content from scrolling) and follows it once it has moved past the slop. A touch that a row or a
 * field takes as it starts is taken from it as it moves, as on the web.
 */
function sheetGesture(drag: Animated.Value) {
  // How the last drag that closed the sheet let it go, until it opens again (iOS: the sheet leaves at its speed)
  let released: SheetRelease | null = null
  let state: GestureState = { dismissible: false, height: 0, onOpenChange: () => {}, android: false, reduced: false, active: ROOT }
  // Each screen's content (the root's and each page's), by its key; the drag reads the one on top (Android)
  const metrics = new Map<string, ContentMetrics>()
  const handlers = new Map<string, ContentHandlers>()
  const metric = (key: string) => {
    let entry = metrics.get(key)
    if (!entry) metrics.set(key, (entry = { scrollY: 0, viewport: 0, contentHeight: 0 }))
    return entry
  }
  // The scroll views of the app's own in each screen (useSheetScroll), each with its own scroll and size: the drag reads
  // the one the touch started on in place of the screen's own scroll (the sheet's content then fills its view and
  // never scrolls)
  const own = new Map<string, Set<ContentMetrics>>()
  // The scroll view of the app's own the touch started on (Android)
  let touched: ContentMetrics | null = null
  const read = (key: string) => (touched && own.get(key)?.has(touched) ? touched : metric(key))
  // Whether anything in a screen can scroll: its own content or a scroll view of the app's own in it
  const scrolls = (key: string) => [metric(key), ...(own.get(key) ?? [])].some((entry) => entry.contentHeight > entry.viewport + 1)
  // Whether the touch started on the content (Android)
  let onContent = false
  // Whether the touch started on the title or the footer (Android)
  let onChrome = false
  // Whether the sheet took the touch as it started, whether it follows the finger, and from which point of the drag
  let tookStart = false
  let tracking = false
  let from = 0
  // When the finger last moved: PanResponder keeps the last move's speed, so a finger held still and let go would fling
  // the sheet at a speed it no longer had
  let movedAt = 0
  // Back to its place: Android's over a time for the way, iOS's on UIKit's sheet spring from the finger's speed (points
  // a second), as a held finger, or a flick too short to close it, lets iOS 27.2's sheet go
  const settle = (velocity = 0) => {
    if (state.reduced) drag.setValue(0)
    else if (state.android) {
      drag.stopAnimation((value) => {
        const duration = (ANDROID_SETTLE.duration * Math.max(0, value)) / ANDROID_SETTLE.distance
        Animated.timing(drag, { toValue: 0, duration: Math.max(1, duration), easing: ANDROID_SETTLE.easing, useNativeDriver: false }).start()
      })
    } else Animated.spring(drag, { toValue: 0, velocity, ...IOS_SETTLE, useNativeDriver: false }).start()
  }
  const vertical = (dx: number, dy: number) => Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx)
  // Android's sheet starts tracking a drag down past its slop, three times as far as sideways
  const androidDown = (dx: number, dy: number) => dy >= ANDROID_SLOP && dy / 3 > Math.abs(dx) && (!onContent || read(state.active).scrollY <= 0)
  const native = Platform.OS !== "web"
  const responder = PanResponder.create({
    // Each touch starts off the title and the footer until they say otherwise (they hear it after the sheet)
    onStartShouldSetPanResponderCapture: () => {
      onChrome = false
      return false
    },
    // On a phone the sheet takes a touch that nothing in it took, before the Modal does
    onStartShouldSetPanResponder: () => {
      tookStart = native && state.dismissible && (!state.android || onChrome || !scrolls(state.active))
      return tookStart
    },
    // A sheet that cannot be dismissed does not follow the finger
    onMoveShouldSetPanResponder: (_, gesture) => state.dismissible && !state.android && vertical(gesture.dx, gesture.dy),
    // Android takes the drag from the content (its rows and its scroll) as it starts down at the content's top
    onMoveShouldSetPanResponderCapture: (_, gesture) => state.dismissible && state.android && androidDown(gesture.dx, gesture.dy),
    // A sheet that takes the touch as it moves follows it from there (PanResponder counts the drag from that point), so
    // it does not jump by the slop; one that took it as it started waits for the slop
    onPanResponderGrant: () => {
      tracking = !tookStart
      tookStart = false
      from = 0
    },
    onPanResponderMove: (_, gesture) => {
      if (!tracking) {
        if (!(state.android ? androidDown(gesture.dx, gesture.dy) : vertical(gesture.dx, gesture.dy))) return
        tracking = true
        from = gesture.dy
      }
      movedAt = Date.now()
      drag.setValue(Math.max(0, gesture.dy - from))
    },
    onPanResponderRelease: (_, gesture) => {
      onContent = false
      touched = null
      const followed = tracking
      tracking = false
      // A tap, or a touch that never moved past the slop, leaves the sheet in its place
      if (!followed) return
      const dy = gesture.dy - from
      // A finger still for a tenth of a second lets go at no speed
      const still = Date.now() - movedAt > STILL_MS
      const vy = still ? 0 : gesture.vy
      const vx = still ? 0 : gesture.vx
      const release = state.android ? RELEASE.android : RELEASE.ios
      const distance = release.distance(state.height)
      // Android's sheet closes past the distance or on a flick down (more down than sideways), never on a flick up
      const closes = state.android
        ? !(vy < 0 && -vy >= release.velocity) && (dy >= distance || (vy >= release.velocity && Math.abs(vy) >= Math.abs(vx)))
        : vy > release.velocity || (dy > distance && vy > -release.velocity)
      // The sheet leaves from where the finger let it go, at its speed; the drag resets when it opens again
      if (state.dismissible && closes) {
        released = { velocity: Math.max(0, vy) * 1000, offset: Math.max(0, dy) }
        state.onOpenChange(false)
      } else settle(vy * 1000)
    },
    onPanResponderTerminate: () => {
      onContent = false
      touched = null
      tracking = false
      settle()
    },
  })
  return {
    responder,
    update: (next: GestureState) => {
      state = next
    },
    /** How the drag that closed the sheet let it go, if one did since it opened. */
    released: () => released,
    /** The sheet opens again: no drag has closed it. */
    opened: () => {
      released = null
    },
    /** A screen that has gone (a page closed): its content starts again at its top when it opens again. */
    forget: (key: string) => {
      metrics.delete(key)
      own.delete(key)
    },
    /**
     * A scroll view of the app's own in a screen (useSheetScroll), by the screen's key: its handlers, which give the drag
     * its own scroll and size (each view's apart, the one touched read in place of the screen's), and `drop`, as it goes.
     */
    ownContent: (key: string) => {
      const entry: ContentMetrics = { scrollY: 0, viewport: 0, contentHeight: 0 }
      // In the screen's views while it gives word (again after a drop that React's strict mode undoes)
      const keep = () => {
        let views = own.get(key)
        if (!views) own.set(key, (views = new Set()))
        views.add(entry)
        return entry
      }
      keep()
      const handlers: ContentHandlers = {
        onTouchStart: () => {
          onContent = true
          touched = keep()
        },
        onScroll: (event) => {
          keep().scrollY = event.nativeEvent.contentOffset.y
        },
        onLayout: (event) => {
          keep().viewport = event.nativeEvent.layout.height
        },
        onContentSizeChange: (_, height) => {
          keep().contentHeight = height
        },
      }
      const drop = () => {
        own.get(key)?.delete(entry)
        if (touched === entry) touched = null
      }
      return { handlers, drop }
    },
    /** A screen's content's scroll and size (Android), by the screen's key. */
    content: (key: string): ContentHandlers => {
      let entry = handlers.get(key)
      if (!entry) {
        entry = {
          onTouchStart: () => {
            onContent = true
          },
          onScroll: (event) => {
            metric(key).scrollY = event.nativeEvent.contentOffset.y
          },
          onLayout: (event) => {
            metric(key).viewport = event.nativeEvent.layout.height
          },
          onContentSizeChange: (_, height) => {
            metric(key).contentHeight = height
          },
        }
        handlers.set(key, entry)
      }
      return entry
    },
    /** A touch starts on the title or the footer (Android): the sheet takes it even over content that scrolls. */
    chrome: () => {
      onChrome = true
      return false
    },
    /** A touch on the sheet ends. */
    end: () => {
      onContent = false
      touched = null
    },
  }
}

/** What ActionSheet asks of its sheet: an exit of its own time, and word once the sheet has gone. */
type SheetExit = {
  /** The time of the exit in ms, in place of the platform's. */
  exit?: number
  /** Called once the sheet has left. */
  onExited?: () => void
  /** Android draws Close without a title (a plain list of choices, ActionSheet, does not). @default true */
  androidClose?: boolean
}

function BottomSheetRoot(props: BottomSheetProps) {
  // A sheet never opened renders nothing of its own: a screen holding several costs none of them until one opens
  return (
    <OpenedOnce open={props.open}>
      <BottomSheetBase {...props} />
    </OpenedOnce>
  )
}

/** The root among a sheet's screens: the content of BottomSheet itself. */
const ROOT = "root"

/**
 * A move between a sheet's screens: `top` comes in over `under` (a push), goes off it (a pop), or follows a swipe back
 * that has not let go yet. A push from `here` starts where a pop it turns back stands.
 */
type PageMove = { top: string; under: string; kind: "push" | "pop" | "swipe"; from?: "edge" | "here" }
/** The screens drawn, root first (a pop's page on top until it has gone), the move between them, and a count of changes. */
type PageStack = { shown: string[]; move: PageMove | null; id: number }

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index])
/** `longer` is `shorter` with more pages on top. */
const extendsIds = (longer: string[], shorter: string[]) => shorter.length < longer.length && shorter.every((id, index) => id === longer[index])

/**
 * The stack once the open pages are `target`: a page more on top comes in, one less goes off, anything else (or a sheet
 * that is not showing) changes at once. A pop that has not ended counts its page as gone.
 */
function nextStack(stack: PageStack, target: string[], live: boolean): PageStack {
  const { shown, move } = stack
  const current = move?.kind === "pop" ? shown.slice(0, -1) : shown
  if (sameIds(current, target)) return stack
  const id = stack.id + 1
  if (live && extendsIds(target, current)) {
    const top = target[target.length - 1]
    const from = move?.kind === "pop" && shown[shown.length - 1] === top ? "here" : "edge"
    return { shown: target, move: { top, under: current[current.length - 1] ?? ROOT, kind: "push", from }, id }
  }
  if (live && extendsIds(current, target)) {
    const top = current[current.length - 1]
    return { shown: [...target, top], move: { top, under: target[target.length - 1] ?? ROOT, kind: "pop" }, id }
  }
  return { shown: target, move: null, id }
}

/**
 * iOS 27.2's push in a sheet (a NavigationStack in it, measured at 60fps): the page in from the trailing edge on a
 * critically damped spring of 20 rad/s that starts at 10.4 widths a second (the distance left .83 .70 .56 .45 .35 .27
 * after each frame), settled in about 0.38s; the screen under it 0.3 of the width to the leading side, under a dim
 * that reaches black at 11%. A pop is the same the other way.
 */
const IOS_PAGE = { duration: 500, easing: criticalSpringEasing(20, 500, 10.4), under: 0.3, dim: 0.11 }
/** Material's shared axis X: 450ms on the emphasized curve, the screens 30dp apart, the one going out faded over the first 35%, the one coming in over the rest. */
const ANDROID_PAGE = { duration: 450, easing: Easing.bezier(0.2, 0, 0, 1), slide: 30, through: 0.35 }
/** With reduced motion the page fades over the screen under it. */
const REDUCED_PAGE = { duration: 200, easing: Easing.linear }
/**
 * The bar's items in an iOS push, by the time since it started: they stay in place over the moving screens, the old
 * ones fading out from 50 to 150ms and the new ones in from 140 to 250ms (Close going as Back comes); an item both
 * screens have (a confirm, a page's Back over another page) stays as it is.
 */
const ITEM_OUT = { ms: [0, 50, 100, 150], opacity: [1, 1, 0.4, 0] }
const ITEM_IN = { ms: [0, 140, 250], opacity: [0, 0, 1] }
/** How far into a page from its leading edge a swipe back takes it whatever is under the finger. */
const SWIPE_EDGE = 24
/** The leading edge of a page moving over the screen under it: a soft shadow, about 6 levels at the edge, gone in 12pt. */
const PAGE_SHADOW = "0 0 12px rgba(0, 0, 0, 0.08)"

/** Where the items of a move are, by the time since it started. */
const itemProgress = (ms: number) => IOS_PAGE.easing(ms / IOS_PAGE.duration)
/** An item's opacity in a push, from the shift (1 off at the trailing side, 0 in place): the push's time runs as the shift falls. */
const pushItem = (shift: Animated.Value, item: { ms: number[]; opacity: number[] }) =>
  shift.interpolate({ inputRange: item.ms.map((ms) => 1 - itemProgress(ms)).reverse(), outputRange: [...item.opacity].reverse(), extrapolate: "clamp" })
/** An item's opacity in a pop, from the shift: the pop's time runs as it rises. */
const popItem = (shift: Animated.Value, item: { ms: number[]; opacity: number[] }) =>
  shift.interpolate({ inputRange: item.ms.map(itemProgress), outputRange: item.opacity, extrapolate: "clamp" })

type SwipeState = { enabled: boolean; width: number; left: number; rtl: boolean; start: () => void; end: (back: boolean) => void }

/**
 * iOS's swipe back on a page: a drag toward the trailing side, mostly sideways (half as far up or down at most), takes
 * the page with the finger, from anywhere on it that does not take the drag itself (a slider, a row that scrolls
 * sideways) and from its leading 24pt whatever is there. Let go past half the width, or flicked that way, it goes back;
 * else the page returns to its place.
 *
 * On a phone the sheet's Modal takes every touch that nothing in it takes as it starts, and a touch it holds is never
 * offered to the views in it as it moves: the page takes a touch on its plain content as it starts, follows it once it
 * moves back past the slop, and gives it up to whatever asks before then (the content's scroll).
 */
function swipeGesture(shift: Animated.Value) {
  let state: SwipeState = { enabled: false, width: 0, left: 0, rtl: false, start: () => {}, end: () => {} }
  const native = Platform.OS !== "web"
  // Whether the page took the touch as it started, whether it follows it, and from which point of the drag
  let tookStart = false
  let tracking = false
  let from = 0
  const along = (g: PanResponderGestureState) => (state.rtl ? -g.dx : g.dx)
  const backward = (g: PanResponderGestureState) => along(g) > 10 && Math.abs(g.dx) > 2 * Math.abs(g.dy)
  // Where the touch started: PanResponder sets x0 only once a responder is granted, and a drag the page takes from a
  // child is weighed before that, so the start is where the finger is less how far it has moved
  const atEdge = (g: PanResponderGestureState) => {
    const x = g.moveX - g.dx - state.left
    return state.rtl ? state.width - x <= SWIPE_EDGE : x <= SWIPE_EDGE
  }
  const responder = PanResponder.create({
    // On a phone, a touch nothing on the page took as it started (its plain content)
    onStartShouldSetPanResponder: () => {
      tookStart = native && state.enabled
      return tookStart
    },
    onMoveShouldSetPanResponderCapture: (_, g) => state.enabled && atEdge(g) && backward(g),
    onMoveShouldSetPanResponder: (_, g) => state.enabled && backward(g),
    // A swipe taken as it moves follows from there (PanResponder counts the drag from that point); a touch taken as it
    // started waits for the swipe
    onPanResponderGrant: () => {
      tracking = !tookStart
      tookStart = false
      from = 0
      if (tracking) state.start()
    },
    onPanResponderMove: (_, g) => {
      if (!tracking) {
        if (!backward(g)) return
        tracking = true
        from = along(g)
        state.start()
      }
      shift.setValue(Math.min(1, Math.max(0, (along(g) - from) / (state.width || 1))))
    },
    onPanResponderRelease: (_, g) => {
      if (!tracking) return
      tracking = false
      const velocity = state.rtl ? -g.vx : g.vx
      state.end(velocity > 0.3 || ((along(g) - from) / (state.width || 1) > 0.5 && velocity > -0.3))
    },
    onPanResponderTerminate: () => {
      if (tracking) state.end(false)
      tracking = false
    },
    // A swipe that has taken the page keeps it; a touch it only holds goes to what asks (the content's scroll)
    onPanResponderTerminationRequest: () => !tracking,
  })
  return {
    handlers: responder.panHandlers,
    update: (next: SwipeState) => {
      state = next
    },
  }
}

/**
 * On the web a screen under another (a sheet's root under a page) is inert: out of the keyboard's way as well as the
 * pointer's and the screen reader's (one callback for each, so a screen's ref changes only with it).
 */
const inertAs = (inert: boolean) => (node: unknown) => {
  if (Platform.OS === "web" && node) (node as { inert?: boolean }).inert = inert
}
const INERT = inertAs(true)
const LIVE = inertAs(false)
/** A screen under another is not read: a screen reader reads the one on top. */
const UNREAD = { importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true, "aria-hidden": true }

/** An iOS sheet bar's items: 44 circles, its confirm the prominent one, solved against the screen's color. */
const iosBarItemStyle = (height: number, canvas: string): BarItemStyle => ({ height, fontSize: 17, lineHeight: 22, weight: "medium", prominentWeight: "semibold", iconSize: 24, gutter: 16, canvas })

/** The sheet's background and its grouped cards. */
function sheetColors(theme: ReturnType<typeof useTheme>, grouped: boolean) {
  const android = theme.isAndroid
  const m = theme.material
  // iOS: the panel of the phone layer, --mobile-surface-elevated-plain-primary (Dialog.module.css), white in light and
  // the elevated near-black in dark
  // Android's grouped sheet is Telegram's gray one under white cards: by day the gray of a screen of lists (its page)
  const background = grouped
    ? android
      ? theme.scheme === "dark"
        ? m.surfaceContainer
        : theme.colors.groupedBackground
      : theme.color("--mobile-surface-elevated-grouped-primary", theme.colors.groupedBackground)
    : android
      ? theme.scheme === "dark"
        ? m.surfaceContainer
        : m.surfaceContainerLowest
      : theme.color("--mobile-surface-elevated-plain-primary", theme.color("--color-surface-elevated", theme.colors.background))
  // A grouped sheet's cards: white on iOS's gray (the elevated cell's gray at night), Android's lowest container
  const cards = android
    ? theme.scheme === "dark"
      ? m.surfaceContainerHigh
      : m.surfaceContainerLowest
    : theme.color("--mobile-surface-elevated-grouped-secondary", theme.colors.groupedSurface)
  return { background, cards }
}

/** The sheet's own measures and handlers, the same for each of its screens. */
type SheetFrame = {
  android: boolean
  androidInline: number
  closeSize: number
  titleType: { fontSize: number; lineHeight: number }
  floatInset: number
  keyboard: number
  /** The keyboard drawn on the web (SystemKeyboard), whose height a Composer over it counts its inset into. */
  drawnKeyboard: number
  androidBottom: number
  insetBottom: number
  fixedHeight: number | undefined
  /**
   * The sheet's top corners. A blur at its top (a bar's backdrop over scrolled content) takes them itself: a browser
   * draws a backdrop filter past an ancestor's rounded clip, a rectangle over the corners.
   */
  topRadius: number | Animated.AnimatedInterpolation<number>
  /** The iOS bar's drag of the sheet. */
  dragHandlers: GestureResponderHandlers
  /** A touch starts on a title or a footer (Android). */
  chrome: () => boolean
  content: (key: string) => ContentHandlers
  /** A scroll view of the app's own in a screen, which the drag reads in place of the screen's own (Android). */
  ownContent: (key: string) => { handlers: ContentHandlers; drop: () => void }
  forget: (key: string) => void
}

type ScreenMotion = Animated.WithAnimatedValue<StyleProp<ViewStyle>>

type SheetScreenProps = {
  frame: SheetFrame
  /** The hero's media's test id. */
  mediaTestID?: string
  /** Android's grip's test id. */
  gripTestID?: string
  /** Android: the grip drawn (a sheet that drags between heights). */
  grip?: boolean
  /** The screen's key: the root's, or a page's. */
  screen: string
  title?: ReactNode
  hero?: BottomSheetHero
  titleId?: string
  /** The bar's leading item: the root's Close, a page's Back. */
  leading?: ReactNode
  action?: ReactNode
  /** The screen has a bar (iOS's over its content; Android's, else its grip). */
  bar: boolean
  children?: ReactNode
  footer?: ReactElement<BottomSheetFooterProps>
  /** A bar at the foot (a search): iOS's over the content's end, Android's at its top. */
  toolbar?: ReactElement<BottomSheetToolbarProps>
  contentStyle?: StyleProp<ViewStyle>
  grouped: boolean
  /** A page fills its layer: its content takes the room left. */
  page: boolean
  /** The move of each of its parts (the root's, which lie in the sheet itself). */
  motion?: ScreenMotion
  /** The move and the fade of the bar's leading and trailing items. */
  items?: { leading?: ScreenMotion; trailing?: ScreenMotion }
  /** Under another screen: not read, not reached. */
  hidden?: boolean
  /** In a move: no touches. */
  still?: boolean
}

/**
 * One screen of a sheet, its root or a page: the bar (iOS's over the content, Android's after it), the content that
 * scrolls, and a footer pinned under it. Each keeps its own scroll, its bar's measures and its footer's height.
 */
function SheetScreen({ frame, mediaTestID, gripTestID, grip = false, screen, title, hero, titleId: titleIdProp, leading, action, bar, children, footer, toolbar, contentStyle, grouped, page, motion, items, hidden = false, still = false }: SheetScreenProps) {
  const theme = useTheme()
  const m = theme.material
  const { android, androidInline, closeSize, titleType, floatInset, keyboard, drawnKeyboard, androidBottom, insetBottom, fixedHeight, topRadius } = frame
  const safeArea = useContext(SafeAreaInsetsContext)
  const { background, cards } = sheetColors(theme, grouped)
  const ownId = useId()
  const titleId = titleIdProp ?? ownId
  // Android's titled sheet (`header="title"`): Telegram's picker that saves from its foot, no bar and no Close, the title
  // at the start over the content, the actions at the foot in its spacing
  const titled = android && !bar && title != null && hero == null
  // Android: content scrolled under the bar fades out under it; the footer's height sets the room under the content
  const [ownScrolled, setScrolled] = useState(false)
  // Content of the app's own that scrolls in a view of its own (useSheetScroll) shows the bar's edge too, while one of
  // its views stands scrolled
  const [appScrolled, setAppScrolled] = useState(false)
  const [scrollers] = useState(() => new Set<object>())
  const reportScroll = useCallback(
    (key: object, under: boolean) => {
      if (under) scrollers.add(key)
      else scrollers.delete(key)
      setAppScrolled(scrollers.size > 0)
    },
    [scrollers],
  )
  const scrolled = ownScrolled || appScrolled
  // What a scroll view of the app's own hears from the screen: where to say it stands scrolled, and the handlers that give
  // the drag its scroll and size (Android)
  const { ownContent } = frame
  const scrollLink = useMemo(() => ({ report: reportScroll, own: () => ownContent(screen) }), [reportScroll, ownContent, screen])
  // The Android bar's height: 69 with a title on one line, a line more when it wraps to a second
  const [androidBarHeight, setAndroidBarHeight] = useState(ANDROID_BAR_HEIGHT)
  // The first block 24 under the bar's row (its Close's ring), as iOS keeps a sheet's first group under its bar:
  // the bar's room under its row (11) given back, `--bottom-sheet-android-content-gap` under the row
  const androidContentTop = androidBarHeight - ANDROID_BAR_UNDER + theme.length("--bottom-sheet-android-content-gap", 24)
  // The footer's actions, over its bottom padding: the web's layout events miss a change of padding alone, so the
  // footer's height is its actions' and the padding it stands on now
  const [footerTop, setFooterTop] = useState(0)
  // iOS: the bar and the footer stand over the content, which scrolls under them (iOS 26's sheets)
  const [iosBarHeight, setIosBarHeight] = useState(0)
  // iOS: a bar at the foot (BottomSheet.Toolbar) stands over the content's end: its height once laid out, and whether
  // rows run on under it (its glass then casts the raised shadow)
  const [toolbarHeight, setToolbarHeight] = useState<number | null>(null)
  // iOS: a search under the bar (placement "top"), in its drawer: its row's height (the field's); the web's layout
  // events miss a change of padding alone, so the drawer's height is its row's and the padding it stands on now
  const [drawerRow, setDrawerRow] = useState(IOS_DRAWER_ROW)
  // Where the content stands in its scroll, for content of the app's that draws only its rows in view
  const [viewport] = useState(createSheetViewport)
  const [underToolbar, setUnderToolbar] = useState(false)
  const scrollBox = useRef({ viewport: 0, content: 0, offset: 0 })
  // The trailing action's width: a word (Select All, Edit) is wider than a circle, and the leading place takes as much,
  // so the title stays in the bar's middle, as a navigation bar centers it, while the title keeps its room between
  // them; past that the leading place gives way and the title moves off the middle
  const [trailingWidth, setTrailingWidth] = useState(0)
  const [barWidth, setBarWidth] = useState(0)
  const onTrailingLayout = (event: LayoutChangeEvent) => setTrailingWidth(event.nativeEvent.layout.width)
  const leadingWidth = (circle: number, inline: number, gap: number) =>
    Math.max(circle, Math.min(trailingWidth, barWidth - 2 * inline - 2 * gap - trailingWidth - TITLE_ROOM))
  // iOS: the title's width on one line, for where it stands as a navigation bar sets an inline title: in the bar's
  // middle when it fits there, moved toward the leading side as far as it must when it does not (up to the trailing
  // action), and cut only once the room between Close and the action is too narrow
  const [iosTitleWidth, setIosTitleWidth] = useState(0)
  const iosLeadingWidth = (circle: number, inline: number, gap: number) =>
    Math.max(circle, Math.min(trailingWidth, barWidth - 2 * inline - 2 * gap - trailingWidth - Math.ceil(iosTitleWidth)))
  // Android's sheet has no handle: the whole sheet takes the drag. With a title its bar is the reference's sheet bar,
  // over the content: Close in a 46dp glass circle 12 under the top edge and 12 from the side (in line with the
  // content's cards), concentric with the sheet's corner, the title 17/22 Medium centered between the circles' places
  // (69 in all). Content scrolled under it shows through the sheet's color at
  // 63% over a light blur, let go over its last 32dp (12 past the bar), with no line
  const barItem = useMemoBarItem(background)
  // Android: the search of the sheet's bar (BottomSheet.Toolbar) opens from a magnifier at the bar's end, as a screen's
  // bar search (Telegram's location sheet, ChatAttachAlertLocationLayout): open, the bar's row is the field after the
  // search's close. A search active (its field focused, or holding a query) stays open; one ended closes
  const barSearch = android && bar && toolbar != null
  const searchActive = toolbar?.props.active === true
  const [searchTapped, setSearchTapped] = useState(false)
  const [wasActive, setWasActive] = useState(searchActive)
  if (wasActive !== searchActive) {
    setWasActive(searchActive)
    if (!searchActive) setSearchTapped(false)
  }
  const searchOpen = barSearch && (searchActive || searchTapped)
  const searchParts = useMemo(() => (barSearch ? searchPartsOf(toolbar.props.children) : null), [barSearch, toolbar])
  // The field opened by the magnifier takes the focus as it comes; one open on a query does not
  const focusOnOpen = searchTapped && !searchActive
  const searchField = useMemo(() => ({ height: 46, raised: scrolled, canvas: background, opened: { focus: focusOnOpen } }), [scrolled, background, focusOnOpen])
  // iOS: the bar's 44 circles, its confirm the prominent one
  const iosBarItem = useMemo(() => iosBarItemStyle(closeSize, background), [closeSize, background])
  // A screen under another takes no touch and is not read; one in a move takes no touch
  const reach = { ref: hidden ? INERT : LIVE, pointerEvents: hidden || still ? ("none" as const) : undefined, ...(hidden ? UNREAD : null) }
  // The content's scroll view, which the screen's viewport moves (a grid whose rows changed starts again at its top).
  // react-native-web's ScrollView hands its node to the first ref it was given only, never to a later one: its inert
  // follows `hidden` from an effect, so a root first drawn under a page (a sheet that opens on one) is live once back
  const scrollNode = useRef<unknown>(null)
  const cover = useRef({ top: 0, bottom: 0 })
  const hiddenNow = useRef(hidden)
  hiddenNow.current = hidden
  const scrollRef = useCallback(
    (node: unknown) => {
      scrollNode.current = node
      ;(hiddenNow.current ? INERT : LIVE)(node)
      const view = node as { scrollTo?: (to: { y: number; animated: boolean }) => void } | null
      viewport.scrollWith(view?.scrollTo ? (offset) => view.scrollTo?.({ y: offset, animated: false }) : null)
      // The room a list over or under a field takes: the scroll view's frame in the window, less the bar over its top
      // and the footer over its bottom
      type Measured = { measureInWindow?: (done: (x: number, y: number, width: number, height: number) => void) => void }
      const host = node as (Measured & { getNativeScrollRef?: () => unknown; getScrollableNode?: () => unknown }) | null
      const target = (host?.measureInWindow ? host : (host?.getNativeScrollRef?.() ?? host?.getScrollableNode?.())) as Measured | null | undefined
      viewport.roomWith(
        target?.measureInWindow
          ? (done) => target.measureInWindow?.((_x, y, _width, height) => done({ top: y + cover.current.top, bottom: y + height - cover.current.bottom }))
          : null,
      )
    },
    [viewport],
  )
  useLayoutEffect(() => {
    ;(hidden ? INERT : LIVE)(scrollNode.current)
  }, [hidden])
  // A search under the bar (iOS): the bar and its drawer share one edge over scrolled content
  const drawer = !android && toolbar?.props.placement === "top"
  const searching = !android && toolbar?.props.active === true
  // A hero's media starts at the sheet's top, under the bar, and across it: the content's own top and sides give way
  const bleed = hero?.media != null && hero.mediaPlacement !== "backdrop" && !drawer && !searching
  // A backdrop lies behind the hero from the sheet's top and takes no room: the content keeps a symbol hero's top
  const backdrop = hero?.media != null && hero.mediaPlacement === "backdrop" && !drawer && !searching
  // Where the content's top stands, when the app's contentStyle sets it; Android's grip, over a backdrop, in the content
  const ownTop = ownPaddingTop(contentStyle)
  // a percentage the app sets, of the content's width (the screen's until the content is laid out)
  const { width: screenWidth } = useWindowDimensions()
  // (kept on every layout, so a percentage that comes later finds it: a sheet's bounds may not change then)
  const [contentWidth, setContentWidth] = useState<number | null>(null)
  const appTop = ownTop == null ? undefined : (ownTop.length ?? (ownTop.share ?? 0) * (contentWidth ?? screenWidth))
  // The content's sides, the sheet's or the app's contentStyle's (a share of the width as the layout reads it): a plain
  // List in it runs out by them (useSheetInset)
  const sides = contentSides(contentStyle, android ? androidInline : IOS_BAR_INSET, contentWidth ?? screenWidth)
  const sheetInset = useMemo<SheetInset>(() => ({ start: sides.start, end: sides.end }), [sides.start, sides.end])
  const gripInContent = backdrop && android && !bar
  // The blur at the sheet's top rounds its own top corners as the sheet's: a browser does not clip a backdrop filter to
  // the sheet's rounded corners, and paints a rectangle over them
  const topCorners = { borderTopLeftRadius: topRadius, borderTopRightRadius: topRadius } as Animated.WithAnimatedValue<ViewStyle>
  const barBackdrop = (
    <BarBackdrop
      fill={withAlpha(background, parseFloat(String(theme.token("--page-bar-veil-opacity") ?? "55")) / 100)}
      blur={theme.length("--page-bar-soft-blur", 10)}
      edge="bottom"
      style={topCorners}
    />
  )
  const header = android ? (
    bar ? (
      <Animated.View {...reach} onStartShouldSetResponderCapture={frame.chrome} onLayout={(event) => (setBarWidth(event.nativeEvent.layout.width), setAndroidBarHeight(Math.max(ANDROID_BAR_HEIGHT, event.nativeEvent.layout.height)))} style={[styles.androidBar, { paddingHorizontal: androidInline }, motion]}>
        <SheetBarFade fill={background} shown={scrolled} corners={topCorners} />
        {searchOpen && searchParts ? (
          // The search's close where the bar's leading item stood, the field across the rest of the row: one toolbar,
          // so a focus moving from the field to its close (a press on it in a browser) keeps the search
          <View accessibilityRole="toolbar" style={styles.androidSearchRow}>
            <Animated.View style={[styles.androidCircle, items?.leading]}>
              <BarItemContext.Provider value={barItem}>
                {searchParts.end ?? <NavigationButton action="close" onPress={() => setSearchTapped(false)} />}
              </BarItemContext.Provider>
            </Animated.View>
            <View style={styles.androidSearch}>
              <BarFieldContext.Provider value={searchField}>{searchParts.field}</BarFieldContext.Provider>
            </View>
          </View>
        ) : (
          <>
            <Animated.View style={[styles.androidCircle, { width: leadingWidth(46, androidInline, 6) }, items?.leading]}>
              {leading ? <BarItemContext.Provider value={barItem}>{leading}</BarItemContext.Provider> : null}
            </Animated.View>
            <View style={styles.androidHeading}>
              {title == null ? null : <Text nativeID={titleId} accessibilityRole="header" weight="medium" align="center" numberOfLines={2} color={m.onSurface} style={{ fontSize: titleType.fontSize, lineHeight: titleType.lineHeight }}>
                {title}
              </Text>}
            </View>
            {/* The trailing action takes its own width: Android's confirm is a word on a pill, wider than a circle; the
                search's magnifier stands before it */}
            <Animated.View onLayout={onTrailingLayout} style={[styles.androidTrailing, barSearch && action ? styles.androidTrailingRow : null, items?.trailing]}>
              {barSearch || action ? (
                <BarItemContext.Provider value={barItem}>
                  {barSearch ? (
                    <IconButton
                      icon={<SearchLg />}
                      accessibilityLabel={toolbar?.props.searchLabel ?? "Search"}
                      onPress={() => setSearchTapped(true)}
                      testID={toolbar?.props.testID ? `${toolbar.props.testID}-open` : undefined}
                    />
                  ) : null}
                  {action}
                </BarItemContext.Provider>
              ) : null}
            </Animated.View>
          </>
        )}
      </Animated.View>
    ) : bleed || backdrop ? null : titled ? (
      // Telegram's titled sheet (its birthday picker): the title 22 from the side and 12 from the top, 20 Medium in the
      // text color, 4 over the content; the sheet takes the drag here too
      // It goes with its screen as a page comes over it: hidden from a screen reader and moving with the content
      <Animated.View {...reach} onStartShouldSetResponderCapture={frame.chrome} style={[styles.androidTitled, motion]}>
        <Text nativeID={titleId} accessibilityRole="header" weight="medium" numberOfLines={2} color={m.onSurface} style={styles.androidTitledText}>
          {title}
        </Text>
      </Animated.View>
    ) : (
      <View onStartShouldSetResponderCapture={frame.chrome} style={styles.androidGrip} />
    )
  ) : bar ? (
    // The web's phone Sheet bar: one 44 row 16 under the top edge, Close at the leading edge and the title alone centered
    // The bar is the web's Toolbar: 16 above the row and --toolbar-padding-bottom under it
    // It stands over the content: scrolled under it, the content goes soft (the veil of the canvas over a blur), as
    // under a soft Toolbar
    <Animated.View
      {...frame.dragHandlers}
      {...reach}
      onLayout={(event) => {
        setBarWidth(event.nativeEvent.layout.width)
        setIosBarHeight(event.nativeEvent.layout.height)
      }}
      // iOS 26's sheets set Close and Back 20 from the top and the sides (Health, Files, Apple Account)
      style={[styles.iosBar, { paddingTop: IOS_BAR_INSET, paddingBottom: theme.length("--toolbar-padding-bottom", 10), paddingHorizontal: IOS_BAR_INSET }, motion]}
    >
      {scrolled && !drawer ? barBackdrop : null}
      <Animated.View style={[{ width: iosLeadingWidth(closeSize, IOS_BAR_INSET, 8), height: closeSize }, items?.leading]}>{leading}</Animated.View>
      <View style={[styles.iosHeading, { minHeight: closeSize }]}>
        {title != null ? (
          <Text nativeID={titleId} accessibilityRole="header" weight="semibold" align="center" numberOfLines={1} style={{ fontSize: titleType.fontSize, lineHeight: titleType.lineHeight }}>
            {title}
          </Text>
        ) : null}
      </View>
      {title != null ? (
        // The title's own width on one line, unseen and unread
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden style={styles.measure}>
          <Text
            weight="semibold"
            numberOfLines={1}
            onLayout={(event) => setIosTitleWidth(event.nativeEvent.layout.width)}
            style={{ fontSize: titleType.fontSize, lineHeight: titleType.lineHeight }}
          >
            {title}
          </Text>
        </View>
      ) : null}
      <Animated.View onLayout={onTrailingLayout} style={[styles.iosTrailing, { minWidth: closeSize }, items?.trailing]}>
        {action ? <BarItemContext.Provider value={iosBarItem}>{action}</BarItemContext.Provider> : null}
      </Animated.View>
    </Animated.View>
  ) : null
  // iOS 27.2's searchable sheet: while its search is active the sheet's bar goes and the content rises into its room
  // The bar at the foot (iOS): a search there, not in the bar's drawer
  const footToolbar = drawer ? undefined : toolbar
  // The drawer stands under the bar, at the bar's top inset where there is no bar or the search took it; the content
  // starts under it (iOS 27.2's first rows stand right under the drawer's field)
  const drawerTop = !searching && bar ? iosBarHeight : 0
  const drawerPad = drawerTop > 0 ? 0 : IOS_BAR_INSET
  const drawerBottom = drawerTop + drawerPad + drawerRow + theme.length("--toolbar-padding-bottom", 10)
  // The bar at the foot before it is laid out, as the bottom Toolbar sets it: its items 48 tall, 4 over them, and under
  // them 7 over the keyboard, else 28 over the screen's edge (16 at the least)
  const toolbarRoom = footToolbar && !android ? (toolbarHeight ?? 4 + 48 + (keyboard ? IOS_TOOLBAR_KEYBOARD.paddingBottom : Math.max(16, insetBottom - floatInset - 6))) : 0
  // The content starts where the bar's soft edge ends (--page-bar-soft-tail under the bar, Dialog.module.css), and
  // ends 16 over a footer, or over the home indicator
  // Android's footer stands 12 over the navigation bar and the keyboard; iOS 26's 16 over the keyboard, else concentric
  // with the screen's corners, at least 2 over the home indicator. The keyboard's rise passes the rest from where it
  // reaches it, as a view on the keyboard layout guide, so a keyboard on its way moves nothing until it gets there
  // A footer of a part that stands by its own measures (a Composer, in a MentionList too) is bare: the keyboard's room
  // alone under it
  const bareFooter = footer != null && Children.toArray(footer.props.children).some(ownsFoot)
  // On Android a Composer at rest stands over the navigation bar by itself; with a phone's keyboard up it keeps only its
  // gap, so the sheet clears the navigation bar and the keyboard under it. Over the keyboard drawn on the web it counts
  // the inset again itself
  const footerPad = bareFooter
    ? android
      ? keyboard > 0 && !(Platform.OS === "web" && drawnKeyboard > 0)
        ? androidBottom
        : Math.max(0, androidBottom - insetBottom)
      : Math.max(0, keyboard - floatInset)
    : android
      ? (titled ? TITLED_FOOT.bottom : 12) + androidBottom
      : Math.max(IOS_ACTION_SIDE - floatInset, insetBottom + 2 - floatInset, keyboard ? 16 + keyboard - floatInset : 0)
  const footerHeight = footerTop + footerPad
  // What stands over the scroll view's ends: the bar over its top, the footer over its bottom (less the sheet's own
  // padding under the scroll view, the keyboard's or Android's navigation bar's, which the footer's takes in)
  const coverTop = android ? (bar ? androidBarHeight : 0) : bar ? iosBarHeight : 0
  const coverBottom = footer ? Math.max(0, footerHeight - (android ? androidBottom : Math.max(0, keyboard - floatInset))) : 0
  useLayoutEffect(() => {
    cover.current = { top: coverTop, bottom: coverBottom }
  }, [coverTop, coverBottom])
  const bottom = footer ? 16 : Math.max(16, insetBottom - floatInset - keyboard)
  // Under an iOS bar the content starts where the bar's soft edge ends (--page-bar-soft-tail): 42 under its row. An app
  // that sets its first block's own room under the row (`--bottom-sheet-content-gap`, as Settings' first group under its
  // bar) has it under the row as Close sets it, whatever else the bar holds (a Save), on the sheet and its pages alike
  const iosGap = theme.length("--bottom-sheet-content-gap", Number.NaN)
  const iosTop = bar ? (Number.isNaN(iosGap) ? iosBarHeight + theme.length("--page-bar-soft-tail", 32) : IOS_BAR_INSET + closeSize + iosGap) : theme.length("--page-bar-soft-tail", 32)
  // How far under the sheet's top the content starts over a backdrop, the top the backdrop reaches over: an app's own
  // paddingTop (a percentage resolved, as the content would), or the sheet's (Android with no bar: its content's top
  // and the grip's room)
  const backdropTop = !backdrop
    ? null
    : gripInContent
      ? (appTop ?? styles.androidContent.paddingTop) + styles.androidGrip.height
      : (appTop ?? (android ? androidContentTop : iosTop))
  const iosContent = {
    paddingTop: drawer ? drawerBottom : searching ? IOS_SEARCH_TOP : bleed ? 0 : iosTop,
    // iOS 26's sheets set their fields and cards 20 from the sides, in line with Close (Health's Medication Name
    // and its lists); the action at the foot stands further in, concentric with the screen's corners
    paddingHorizontal: IOS_BAR_INSET,
    // Over a footer: 16 above its actions, which stand over the content's end; over a bar at the foot, 7 above its
    // field (iOS 27.2's list in a searchable sheet ends 6.67 over the search capsule), the bar standing on a footer's
    // actions when there are both
    paddingBottom: footToolbar
      ? toolbarRoom + IOS_TOOLBAR_CLEAR + (footer ? Math.max(0, footerHeight - keyboard) : 0)
      : footer
        ? Math.max(0, footerHeight - keyboard) + 16
        : bottom,
  }
  // Rows run on under the bar at the foot: the content goes on past its field's top
  const measureUnder = (next: Partial<typeof scrollBox.current>) => {
    const box = Object.assign(scrollBox.current, next)
    const under = footToolbar != null && !android && box.viewport > 0 && box.content - box.offset - box.viewport > IOS_TOOLBAR_CLEAR + 0.5
    if (under !== underToolbar) setUnderToolbar(under)
  }
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const under = event.nativeEvent.contentOffset.y > 0
    if (under !== ownScrolled) setScrolled(under)
    measureUnder({ offset: event.nativeEvent.contentOffset.y })
    viewport.set({ offset: event.nativeEvent.contentOffset.y })
  }
  const content = frame.content(screen)
  // A screen that goes (a page closed) forgets its scroll: it opens again at its top
  const { forget } = frame
  useEffect(() => () => forget(screen), [forget, screen])
  return (
    <>
      {/* The bar's and its drawer's one edge over scrolled content, under both */}
      {drawer && scrolled ? (
        <Animated.View pointerEvents="none" style={[styles.iosDrawerEdge, { height: drawerBottom }, motion]}>
          {barBackdrop}
        </Animated.View>
      ) : null}
      {android && bar ? null : searching ? null : header}
      {drawer && toolbar ? (
        // iOS 27.2's search in the bar's drawer: a top Toolbar's row under the bar, 10 under its circles and in line
        // with Close; while active it stands in the bar's row, which has gone. It comes before the content, as it
        // stands, so Tab reaches the field before the content's rows
        <Animated.View
          {...frame.dragHandlers}
          {...reach}
          pointerEvents={reach.pointerEvents ?? "box-none"}
          style={[
            styles.iosDrawer,
            { top: drawerTop, paddingTop: drawerPad, paddingHorizontal: IOS_BAR_INSET, paddingBottom: theme.length("--toolbar-padding-bottom", 10) },
            motion,
          ]}
          testID={toolbar.props.testID}
        >
          <View onLayout={(event) => setDrawerRow(event.nativeEvent.layout.height)}>
            <Toolbar placement="top" background="none" safeArea={false} canvasColor={background} style={IOS_DRAWER_TOOLBAR}>
              {toolbar.props.children}
            </Toolbar>
          </View>
        </Animated.View>
      ) : null}
      {/* The search took the bar and its title (iOS's drawer, Android's bar row): the sheet keeps its name for a screen
          reader (the dialog's aria-labelledby) in a title no one sees */}
      {(searching || searchOpen) && title != null && hero == null ? (
        <Text nativeID={titleId} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.unseenTitle}>
          {title}
        </Text>
      ) : null}
      {/* Content taller than the screen scrolls; on iOS the drag stays on the bar, on Android it starts at the
          content's top */}
      <Animated.ScrollView
        {...reach}
        ref={scrollRef}
        // A sheet of a fixed height gives its content the room left, so a footer stays at its bottom; so does a page
        style={[styles.scroll, page || fixedHeight != null ? styles.grow : null, motion]}
        {...(android
          ? {
              ...content,
              onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
                content.onScroll(event)
                onScroll(event)
              },
              onLayout: (event: LayoutChangeEvent) => {
                content.onLayout(event)
                viewport.set({ height: event.nativeEvent.layout.height })
                setContentWidth(event.nativeEvent.layout.width)
              },
              scrollEventThrottle: 16,
            }
          : {
              onScroll,
              scrollEventThrottle: 16,
              onLayout: (event: LayoutChangeEvent) => {
                measureUnder({ viewport: event.nativeEvent.layout.height })
                viewport.set({ height: event.nativeEvent.layout.height })
                setContentWidth(event.nativeEvent.layout.width)
              },
              onContentSizeChange: (_: number, height: number) => measureUnder({ content: height }),
            })}
        contentContainerStyle={[
          android
            ? [
                styles.androidContent,
                // A screen whose gutter is Material's compact 16 sets it with --bottom-sheet-android-padding-inline
                { paddingHorizontal: androidInline },
                // 24 under the bar's row: 82 under a one-line title; a hero's media from the sheet's top
                bleed || titled ? { paddingTop: 0 } : bar ? { paddingTop: androidContentTop } : null,
                // Over a footer: 8 above its height, which reaches over the sheet's bottom padding; a titled sheet's
                // foot keeps its own 15 over its first action
                footer ? { paddingBottom: (titled ? 0 : 8) + Math.max(0, footerHeight - androidBottom) } : null,
              ]
            : iosContent,
          // A sheet of a fixed height (a detent, a page) gives its content its whole room: a last block that grows (a
          // ListStack with `fill`, an EmptyMessage) takes the room left under a search
          page || fixedHeight != null ? styles.grow : null,
          contentStyle,
          // Under a backdrop the content's top is set last, the one the backdrop reaches over: a shorthand of the app's
          // reads alike on every platform (React Native's own paddingTop wins over it, the web's last style would not)
          backdropTop != null ? { paddingTop: backdropTop } : null,
        ]}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {hero ? (
          <SheetHero
            hero={hero}
            id={titleId}
            media={bleed}
            backdrop={backdropTop}
            inline={android ? androidInline : IOS_BAR_INSET}
            actionsInline={android ? androidInline : IOS_ACTION_SIDE - floatInset}
            background={background}
            mediaTestID={mediaTestID}
          />
        ) : null}
        {/* Android with no bar: a search at the top of the content (with a bar it opens from the bar) */}
        {android && toolbar && !bar ? (
          <View testID={toolbar.props.testID} style={styles.androidToolbar}>
            <Toolbar placement="top" background="none" safeArea={false} canvasColor={background} style={ANDROID_TOOLBAR}>
              {toolbar.props.children}
            </Toolbar>
          </View>
        ) : null}
        <SheetScrollContext.Provider value={scrollLink}>
          <SheetViewportContext.Provider value={viewport}>
            {/* Always in place, so a sheet turning grouped or plain changes a color and keeps its content (a field's text
                and focus, a list's scroll), not a remount */}
            <SheetInsetContext.Provider value={sheetInset}>
              <GroupedSurfaceProvider surface={grouped ? cards : theme.colors.groupedSurface}>{children}</GroupedSurfaceProvider>
            </SheetInsetContext.Provider>
          </SheetViewportContext.Provider>
        </SheetScrollContext.Provider>
      </Animated.ScrollView>
      {/* Android's bar stands over the content, which scrolls under it */}
      {android && bar ? header : null}
      {/* Telegram's grip: 36x4, 12 under the sheet's top, over its bar; it goes as a large sheet's top meets the window's
          (its corners going square), and over a hero's media */}
      {android && grip && !bleed ? (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={gripTestID} style={[styles.androidGripOver, motion]}>
          <Animated.View
            style={[
              styles.androidGripPill,
              {
                backgroundColor: m.outlineVariant,
                opacity: typeof topRadius === "number" ? 1 : topRadius.interpolate({ inputRange: [0, theme.length("--bottom-sheet-android-radius", 24)], outputRange: [0, 1], extrapolate: "clamp" }),
              },
            ]}
          />
        </Animated.View>
      ) : null}
      {footToolbar && !android ? (
        // The bottom Toolbar over the content's end, on the keyboard while it is up (the sheet stands on it, less its
        // float); over it the field stands 8 from the sides and 7 over the keyboard (iOS 27.2's searchable sheet)
        <Animated.View
          {...reach}
          pointerEvents={reach.pointerEvents ?? "box-none"}
          onLayout={(event) => setToolbarHeight(event.nativeEvent.layout.height)}
          // On a footer it stands over the footer's actions, which keep the safe area and the keyboard under them
          style={[styles.iosToolbar, { bottom: footer ? footerHeight : Math.max(0, keyboard - floatInset) }, motion]}
          testID={footToolbar.props.testID}
        >
          {/* iOS's soft edge under the bar only while rows run on under it: a sheet whose rows end over the field
              (as tall as its content, or scrolled to its end) shows them whole, as iOS 27.2's searchable sheet */}
          {underToolbar && footToolbar.props.edge !== "none" ? <SoftBarBottomEdge fill={background} /> : null}
          <Toolbar
            placement="bottom"
            background="none"
            canvasColor={background}
            scrolled={underToolbar}
            safeArea={!keyboard && !footer}
            style={keyboard && !footer ? IOS_TOOLBAR_KEYBOARD : undefined}
          >
            {footToolbar.props.children}
          </Toolbar>
        </Animated.View>
      ) : null}
      {footer ? (
        <Animated.View
          {...reach}
          onStartShouldSetResponderCapture={android ? frame.chrome : undefined}
          onLayout={(event) => setFooterTop(event.nativeEvent.layout.height - footerPad)}
          style={[
            android
              ? [
                  styles.androidFooter,
                  bareFooter ? styles.bareFooter : titled ? styles.androidTitledFoot : { paddingHorizontal: androidInline },
                  // Over the sheet's color at 80%, faded in over its top 24dp, down over the gesture bar
                  { paddingBottom: footerPad, backgroundImage: `linear-gradient(to bottom, ${withAlpha(background, 0)}, ${withAlpha(background, 0.8)} 24px)` } as ViewStyle,
                ]
              : // iOS 26: the sheet's bottom corners are the screen's, so its actions stand as BottomActions does,
                // concentric with them: 36 from the sides and from the bottom (Apple Account's Add Email: 38
                // and 39), 52 tall, at least 2 over the home indicator; 16 over the keyboard
                // It stands over the content's end, over the keyboard while it is up
                // A floating sheet's corners are the screen's less its inset: its actions keep their place on the screen
                [
                  styles.iosFooter,
                  {
                    paddingHorizontal: IOS_ACTION_SIDE - floatInset,
                    paddingBottom: footerPad,
                  },
                  bareFooter ? styles.bareFooter : null,
                ],
            footer.props.style,
            motion,
          ]}
        >
          {/* The content goes on under the footer into iOS 27.2's soft bottom edge: the panel's color from the
              actions down, faded in over 27 above them, over a light blur (BottomActions' floating edge) */}
          {android ? null : <SoftBottomEdge fill={background} top={12} tail={27} blur={theme.length("--toolbar-edge-blur-small", 3)} />}
          {bareFooter ? (
            // At the sheet's foot, which a floating sheet raises off the screen's: the safe area left under it
            <SafeAreaInsetsContext.Provider value={safeArea && floatInset ? { ...safeArea, bottom: Math.max(0, safeArea.bottom - floatInset) } : safeArea}>
              {footer.props.children}
            </SafeAreaInsetsContext.Provider>
          ) : android ? (
            titled ? titledActions(footer.props.children) : footer.props.children
          ) : (
            iosActions(footer.props.children)
          )}
        </Animated.View>
      ) : null}
    </>
  )
}

/** The sheet with an exit of its own (ActionSheet's item tap); not part of the public API. */
export function BottomSheetBase({
  open,
  onOpenChange,
  title: titleProp,
  hero,
  children,
  dismissible = true,
  "aria-label": ariaLabel,
  testID,
  contentStyle,
  closeLabel = "Close",
  detent = "content",
  floating: floatingProp,
  action,
  grouped = false,
  exit,
  onExited,
  androidClose = true,
  zoomFrom,
  zoomRadius,
  grip = false,
  header = "bar",
}: BottomSheetProps & SheetExit) {
  const theme = useTheme()
  // A hero names the sheet from its content: the bar keeps Close alone
  const title = hero ? undefined : titleProp
  const insets = useSafeAreaInsets()
  const { width, height: screen } = useWindowDimensions()
  const [height, setHeight] = useState(0)
  const [drag] = useState(() => new Animated.Value(0))
  const close = () => onOpenChange(false)
  const android = theme.isAndroid
  // Android's content and actions 12 from the sheet's sides, as a page's groups; a token for a screen at another gutter
  const androidInline = theme.length("--bottom-sheet-android-padding-inline", 12)
  const reduced = theme.reducedMotion
  // The pages open over the root, in the order they come among the children
  const pages = childrenOfType<BottomSheetPageProps>(children, BottomSheetPage)
  const target = pages.filter((page) => page.props.open).map((page) => String(page.key))
  const targetKey = target.join("\n")
  const [stack, setStack] = useState<PageStack>(() => ({ shown: target, move: null, id: 0 }))
  const [seenTarget, setSeenTarget] = useState(targetKey)
  const [shift] = useState(() => new Animated.Value(0))
  // The sheet keeps its screens while it leaves; one that opens again shows its open pages at once
  const [wasOpen, setWasOpen] = useState(open)
  if (open && seenTarget !== targetKey) {
    setSeenTarget(targetKey)
    setStack(nextStack(stack, target, wasOpen))
  } else if (open && !wasOpen && stack.move != null) {
    // A move the sheet closed on (a swipe it never let go of) does not carry into its next opening
    setStack({ shown: target, move: null, id: stack.id + 1 })
  }
  const { shown, move } = stack
  const top = shown[shown.length - 1] ?? ROOT
  // The screen read and reached: the one on top, or the one a pop goes back to
  const current = move?.kind === "pop" ? move.under : top
  const pageOf = (id: string) => pages.find((page) => String(page.key) === id)
  const currentPage = current === ROOT ? undefined : pageOf(current)
  // One responder for the sheet's life, told the latest props after each render: a responder made again mid-drag
  // would lose the drag
  const [gesture] = useState(() => sheetGesture(drag))
  useLayoutEffect(() => {
    gesture.update({ dismissible, height, onOpenChange, android, reduced, active: current })
  })
  const responder = gesture.responder
  // A sheet that opens again starts from its place, not from where a drag closed it
  useLayoutEffect(() => {
    if (!open) return
    drag.setValue(0)
    gesture.opened()
  }, [open, drag, gesture])
  const keyboard = useKeyboardHeight(open)
  // The keyboard drawn on the web reports its whole height from the screen's edge too: a preview whose safe area has
  // no navigation bar under it still clears all of it
  const drawnKeyboard = useKeyboardInset()
  // Android's sheet stands over its navigation bar, and over the keyboard while it is up: the drawn one's whole height
  // too, through the last of its way down, when its inset has passed under the navigation bar
  const androidBottom = Math.max(insets.bottom + keyboard, open ? drawnKeyboard : 0)
  // Android's sheet: Telegram's 24dp top corners (`--bottom-sheet-android-radius`), the dialog's background (white,
  // near-black in dark mode)
  const radius = android ? theme.length("--bottom-sheet-android-radius", 24) : theme.length("--dialog-sheet-radius", 38)
  const { background } = sheetColors(theme, grouped)
  // Android's sheet title: 17/22 Medium, centered in its bar, as iOS's
  const titleType = android ? { fontSize: 17, lineHeight: 22 } : { fontSize: theme.length("--toolbar-title-font-size", 17), lineHeight: theme.length("--toolbar-title-line-height", 22) }
  const titleId = useId()
  const web = Platform.OS === "web"
  // The web names the dialog by its title; a phone keeps the modal view
  const a11y = web
    ? { role: "dialog" as const, "aria-modal": true, "aria-labelledby": title != null || hero ? titleId : undefined, "aria-label": title != null || hero ? undefined : ariaLabel }
    : { accessibilityViewIsModal: true, "aria-label": ariaLabel }
  // iOS 26's floating sheet: 8 in from the screen's sides and bottom, its top corners 36 and its bottom ones the
  // screen's less the 8 (44), as Pages' and Preview's option sheets on an iPhone; the sheet meets the edges unless
  // `floating` asks for it
  // "auto": a sheet as tall as its content that reaches the most a floating sheet takes meets the edges, as a large
  // one: iOS floats only a sheet short of the screen
  const inset = theme.length("--bottom-sheet-floating-inset", 8)
  // Held while the sheet is open: at the screen's edges it is wider, and text that unwraps there must not float it again
  const [reachedTop, setReachedTop] = useState(false)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (!open) setReachedTop(false)
  }
  // iOS 26's sheet at its fullest stands right under the status bar (the safe area's top), and one opened over another
  // sheet 10 lower each (--bottom-sheet-top-gap, --bottom-sheet-stack-offset); Android's under the status bar
  const { id: sheetId, depth } = useSheetDepth(open, !android)
  const topGap = android ? 0 : theme.length("--bottom-sheet-top-gap", 0) + depth * theme.length("--bottom-sheet-stack-offset", 10)
  const floatingMax = screen - insets.top - topGap - inset
  const reachesTop = detent === "content" && (reachedTop || height >= floatingMax - 0.5)
  const floating = !android && (floatingProp === "auto" ? detent !== "large" && !reachesTop : floatingProp === true)
  const floatInset = floating ? inset : 0
  const floatRadiusTop = theme.length("--bottom-sheet-floating-radius-top", 36)
  const floatRadius = theme.length("--bottom-sheet-floating-radius", 44)
  const maxHeight = screen - insets.top - topGap - floatInset
  const bounds = useMemo(() => ({ top: insets.top + topGap, maxHeight }), [insets.top, topGap, maxHeight])
  // A detent holds the sheet's height whatever its content: half the screen, the most it takes, or a height
  const fixedHeight =
    detent === "large" ? maxHeight : detent === "medium" ? Math.min(Math.round(screen / 2), maxHeight) : typeof detent === "number" ? Math.min(detent, maxHeight) : undefined
  // Android's sheet is as wide as the screen in portrait; in landscape 80% of it and 480dp at least
  const maxWidth = android && width > screen ? Math.max(width * 0.8, Math.min(480, width)) : undefined
  // iOS's zoom: the view the sheet comes from, where it stands as the sheet opens and again as it closes, and the
  // sheet's room (the screen, or a preview's), both on the screen; the sheet's own place in its room from its size
  const zoom = zoomFrom != null && !android && !reduced
  // A sheet whose top meets the window's top, nothing over it (no safe area, no top gap, no sheet under it: a phone's
  // browser, a page under its address bar), loses its top corners there, as Material's sheet expanded to the screen's top
  const meetsTop = !floating && !zoom && insets.top <= 0 && topGap <= 0 && height > 0 && height >= maxHeight - 0.5
  const [source, setSource] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const [room, setRoom] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const roomRef = useRef<ComponentRef<typeof View>>(null)
  useLayoutEffect(() => {
    if (!zoom) return
    zoomFrom.current?.measureInWindow((x, y, w, h) => setSource({ x, y, width: w, height: h }))
  }, [open, zoom, zoomFrom])
  const closeSize = theme.length("--dialog-sheet-close-size", 44)
  // Android's bar stands with a title, or with Close alone where the sheet can be closed (as iOS's)
  // with no bar at all for Telegram's titled sheet (`header="title"`), which draws its title at the start itself
  const androidBar = android && !(header === "title" && title != null && !hero) && (title != null || (dismissible && androidClose) || action != null)
  const hasIosBar = !android && (dismissible || title != null || action != null)
  const footer = childrenOfType<BottomSheetFooterProps>(children, BottomSheetFooter)[0]
  const toolbar = childrenOfType<BottomSheetToolbarProps>(children, BottomSheetToolbar)[0]
  const content =
    footer || toolbar || pages.length > 0 ? flattenChildren(children).filter((child) => !isFooter(child) && !isToolbar(child) && !isPage(child)) : children
  // A sheet as tall as its content with a bar at the foot keeps the height it had at its fullest, so a query that
  // leaves fewer rows does not move the field (iOS 27.2's searchable sheet keeps its detent)
  const holdsHeight = detent === "content" && (toolbar != null || pages.some((page) => childrenOfType(page.props.children, BottomSheetToolbar).length > 0))
  const [held, setHeld] = useState(0)
  // Over the keyboard: Android's height is over its navigation bar, iOS's from the screen's edge
  const sheetPadding = android ? androidBottom : Math.max(0, keyboard - floatInset)
  const frame: SheetFrame = {
    android,
    androidInline,
    closeSize,
    titleType,
    floatInset,
    keyboard,
    drawnKeyboard,
    androidBottom,
    insetBottom: insets.bottom,
    fixedHeight,
    // The bar's blur keeps to the sheet's corners: where its top meets the window's, as they go square (see cornerAt)
    topRadius: floating ? floatRadiusTop : radius,
    dragHandlers: responder.panHandlers,
    chrome: gesture.chrome,
    content: gesture.content,
    ownContent: gesture.ownContent,
    forget: gesture.forget,
  }
  // The pages' moves: the page on top 1 off at the trailing side, 0 in place
  const pageMotion = reduced ? REDUCED_PAGE : android ? ANDROID_PAGE : IOS_PAGE
  useLayoutEffect(() => {
    if (!move) {
      shift.stopAnimation()
      shift.setValue(0)
      return
    }
    // A swipe moves the page itself, from where it stands
    if (move.kind === "swipe") {
      shift.stopAnimation()
      return
    }
    if (move.kind === "push" && move.from === "edge") shift.setValue(1)
    const id = stack.id
    const animation = Animated.timing(shift, { toValue: move.kind === "push" ? 0 : 1, duration: pageMotion.duration, easing: pageMotion.easing, useNativeDriver: nativeDriver, isInteraction: false })
    // Stopped by a newer move (cleanup below) the move is that one's; stopped otherwise, the screens have gone (a sheet
    // closed mid-move: Animated stops a value whose last view leaves) and the move ends where it was going
    let replaced = false
    animation.start(({ finished }) => {
      if (finished || !replaced) setStack((now) => (now.id === id ? { shown: move.kind === "pop" ? now.shown.slice(0, -1) : now.shown, move: null, id: id + 1 } : now))
    })
    return () => {
      replaced = true
      animation.stop()
    }
  }, [stack.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // On the web focus goes with the screens: into a page as it comes in, back to where it was as it goes
  const layers = useRef(new Map<string, unknown>())
  const focusBefore = useRef(new Map<string, unknown>())
  // The focus's last move on the page, what took it and what lost it: a field in a page that takes the focus as it
  // mounts (`autoFocus`) does so before the effect below, and what had it before is what lost it then
  const lastFocus = useRef<{ target: unknown; from: unknown } | null>(null)
  useEffect(() => {
    if (!web) return
    type Listen = (type: string, listener: (event: { target?: unknown; relatedTarget?: unknown }) => void, capture: boolean) => void
    const doc = (globalThis as unknown as { document?: { addEventListener?: Listen; removeEventListener?: Listen } }).document
    const onFocus = (event: { target?: unknown; relatedTarget?: unknown }) => {
      lastFocus.current = { target: event.target, from: event.relatedTarget }
    }
    doc?.addEventListener?.("focusin", onFocus, true)
    return () => doc?.removeEventListener?.("focusin", onFocus, true)
  }, [web])
  useLayoutEffect(() => {
    if (!web || !move) return
    const dom = globalThis as unknown as { document?: { activeElement?: unknown } }
    const focus = (node: unknown) => (node as { focus?: (options?: { preventScroll?: boolean }) => void } | undefined)?.focus?.({ preventScroll: true })
    if (move.kind === "push" && move.from === "edge") {
      const layer = layers.current.get(move.top) as { contains?: (node: unknown) => boolean } | undefined
      const active = dom.document?.activeElement
      if (layer?.contains?.(active)) {
        // A field in the page took the focus as it mounted: it keeps it, and a pop gives it back to what had it before
        focusBefore.current.set(move.top, lastFocus.current?.target === active ? lastFocus.current?.from : null)
      } else {
        focusBefore.current.set(move.top, active)
        focus(layer)
      }
    } else if (move.kind === "pop") {
      const before = focusBefore.current.get(move.top) as { isConnected?: boolean } | undefined
      focusBefore.current.delete(move.top)
      if (before?.isConnected) focus(before)
    }
  }, [stack.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // The sheet's width, and its left on the screen (where a swipe from a page's leading edge starts)
  const [sheetWidth, setSheetWidth] = useState(0)
  const sheetRef = useRef<ComponentRef<typeof View>>(null)
  const sheetLeft = useRef(0)
  const rtl = isRTL()
  const span = sheetWidth || width
  const sign = rtl ? -1 : 1
  const latest = useRef(stack)
  useLayoutEffect(() => {
    latest.current = stack
  })
  const [swipe] = useState(() => swipeGesture(shift))
  useLayoutEffect(() => {
    swipe.update({
      enabled: !android && open && move == null && currentPage != null,
      width: span,
      left: sheetLeft.current,
      rtl,
      start: () => setStack((now) => (now.move == null && now.shown.length > 0 ? { ...now, move: { top: now.shown[now.shown.length - 1], under: now.shown[now.shown.length - 2] ?? ROOT, kind: "swipe" }, id: now.id + 1 } : now)),
      end: (back) => {
        const settle = () =>
          Animated.timing(shift, { toValue: 0, duration: 250, easing: IOS_PAGE.easing, useNativeDriver: nativeDriver, isInteraction: false }).start(({ finished }) => {
            if (finished) setStack((now) => (now.move?.kind === "swipe" ? { ...now, move: null, id: now.id + 1 } : now))
          })
        if (!back || !currentPage) return settle()
        currentPage.props.onOpenChange(false)
        // A page the app keeps open goes back to its place
        setTimeout(() => {
          if (latest.current.move?.kind === "swipe") settle()
        }, 120)
      },
    })
  })
  // The root's leading item
  const rootLeading = dismissible ? <NavigationButton action="close" accessibilityLabel={closeLabel} onPress={close} /> : null
  // How each screen moves, from the shift: iOS's page over the screen under it, Android's shared axis, a fade with
  // reduced motion; a screen in neither stays hidden
  const look = (id: string) => {
    const hidden = id !== current
    if (!move) return { hidden, still: false, opacity: id === top ? 1 : 0 }
    const moving = id === move.top
    const under = id === move.under
    if (!moving && !under) return { hidden: true, still: true, opacity: 0 }
    const still = move.kind !== "swipe"
    const coming = move.kind === "push" ? moving : under
    if (reduced) return { hidden, still, opacity: moving ? shift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1 }
    if (android) {
      const through = ANDROID_PAGE.through
      // In a push the page fades in over the last 65% and the root out over the first 35%; a pop the other way round
      const opacity = coming
        ? moving
          ? shift.interpolate({ inputRange: [0, 1 - through], outputRange: [1, 0], extrapolate: "clamp" })
          : shift.interpolate({ inputRange: [through, 1], outputRange: [0, 1], extrapolate: "clamp" })
        : moving
          ? shift.interpolate({ inputRange: [0, through], outputRange: [1, 0], extrapolate: "clamp" })
          : shift.interpolate({ inputRange: [1 - through, 1], outputRange: [0, 1], extrapolate: "clamp" })
      const translateX = shift.interpolate({ inputRange: [0, 1], outputRange: moving ? [0, sign * ANDROID_PAGE.slide] : [-sign * ANDROID_PAGE.slide, 0] })
      return { hidden, still, opacity, transform: [{ translateX }] }
    }
    const offset = moving ? [0, sign * span] : [-sign * IOS_PAGE.under * span, 0]
    const translateX = shift.interpolate({ inputRange: [0, 1], outputRange: offset })
    // The bar's items stand in the layer over the moving screens (movingItems)
    return { hidden, still, opacity: 1, transform: [{ translateX }], items: ITEMS_AWAY }
  }
  // iOS: the bar's items stay where they are over the moving screens, in a layer of their own above them, fading in or
  // out by the push's time; an item both screens have shows once, the top screen's, all along
  const itemsMove = !android && !reduced && move != null ? move : null
  const movingItems = itemsMove ? (
    <View ref={INERT} pointerEvents="none" {...UNREAD} style={[styles.moveItems, { top: IOS_BAR_INSET, height: closeSize }]}>
      <StillCopyContext.Provider value>
        {[itemsMove.under, itemsMove.top].map((id) => {
          const moving = id === itemsMove.top
          const coming = itemsMove.kind === "push" ? moving : !moving
          const other = moving ? itemsMove.under : itemsMove.top
          const fade = (item: { ms: number[]; opacity: number[] }) => (itemsMove.kind === "push" ? pushItem(shift, item) : popItem(shift, item))
          const opacity = (side: "leading" | "trailing") =>
            sameLook(barItemOf(id, side), barItemOf(other, side)) ? (moving ? 1 : 0) : fade(coming ? ITEM_IN : ITEM_OUT)
          const page = id === ROOT ? undefined : pageOf(id)
          const canvas = sheetColors(theme, page?.props.grouped ?? grouped).background
          return (
            <Fragment key={id}>
              <Animated.View style={[styles.moveLeading, { minWidth: closeSize, opacity: opacity("leading") }]}>{barItemOf(id, "leading")}</Animated.View>
              <Animated.View style={[styles.moveTrailing, { minWidth: closeSize, opacity: opacity("trailing") }]}>
                <BarItemContext.Provider value={iosBarItemStyle(closeSize, canvas)}>{barItemOf(id, "trailing")}</BarItemContext.Provider>
              </Animated.View>
            </Fragment>
          )
        })}
      </StillCopyContext.Provider>
    </View>
  ) : null
  // A screen's bar items, to tell whether the screen it moves over has the same
  function barItemOf(id: string, side: "leading" | "trailing"): ReactNode {
    if (id === ROOT) return side === "leading" ? rootLeading : action
    const page = pageOf(id)
    if (!page) return null
    return side === "leading" ? pageBack(page) : page.props.action
  }
  function pageBack(page: ReactElement<BottomSheetPageProps>) {
    return <NavigationButton action="back" accessibilityLabel={page.props.backLabel ?? "Back"} onPress={() => page.props.onOpenChange(false)} />
  }
  const rootLook = look(ROOT)
  const rootMotion = pages.length > 0 ? { opacity: rootLook.opacity, transform: rootLook.transform } : undefined
  // The sheet's way in and out, under the drag: from just under the screen's edge (Android's 10 under it, a floating
  // sheet's its inset), and away from where a drag let it go (the drag shrinks with the progress, so the sheet goes from
  // there to its place under the edge). In a browser the way is a share of the sheet's own height: its height in state
  // is a frame behind the sheet as drawn, and a sheet whose bar lays out after its content (263, then 337) jumped up,
  // back down and up again in its first frames
  const under = android ? ANDROID_OFFSCREEN : floatInset
  const slide = (progress: Animated.Value) =>
    web
      ? [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: ["100%", "0%"] }) },
          { translateY: Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [under, 0] }), Animated.multiply(drag, progress)) },
        ]
      : [{ translateY: Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [(height || screen) + under, 0] }), Animated.multiply(drag, progress)) }]
  // iOS's dim follows the sheet's place, under a drag too (20% at its place, less by the share of its way it has gone)
  const way = (height || screen) + under
  const sheetDim = (progress: Animated.Value) => Animated.multiply(progress, drag.interpolate({ inputRange: [0, way], outputRange: [1, 0], extrapolate: "clamp" }))
  // A sheet a drag let go leaves on UIKit's sheet spring at the finger's speed, over the way left to it
  const release = !open && !android && !reduced ? gesture.released() : null
  const releaseVelocity = release && way - release.offset > 1 ? release.velocity / (way - release.offset) : 0
  const exitEasing = useMemo(
    () => (releaseVelocity > 0 ? criticalSpringEasing(IOS_SHEET.omega, IOS_SHEET.duration, releaseVelocity) : undefined),
    [releaseVelocity],
  )
  const topRadius = floating ? floatRadiusTop : radius
  // Round to square over the last of its way up (meetsTop), round again as it goes down
  const cornerAt = (progress: Animated.Value): number | Animated.AnimatedInterpolation<number> =>
    meetsTop
      ? Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [(height || screen) + under, 0] }), Animated.multiply(drag, progress)).interpolate({
          inputRange: [0, topRadius],
          outputRange: [0, topRadius],
          extrapolate: "clamp",
        })
      : topRadius
  // The zoom's two frames in the sheet's room: the view's, and the sheet's at rest (its width, centered, on the room's
  // bottom or its inset over it); without the view's frame the sheet slides in as any other
  const roomBox = room ?? { x: 0, y: 0, width, height: screen }
  const restWidth = floating ? roomBox.width - 2 * floatInset : Math.min(maxWidth ?? roomBox.width, roomBox.width)
  const zoomPlace =
    zoom && source
      ? {
          roomX: roomBox.x,
          from: { x: source.x - roomBox.x, y: source.y - roomBox.y, width: source.width, height: source.height, radius: zoomRadius ?? source.height / 2 },
          to: { x: (roomBox.width - restWidth) / 2, y: roomBox.height - floatInset - height, width: restWidth, height },
        }
      : null
  // The measures are from the screen's left; a phone in a right-to-left layout reads `left` as the start edge
  const swap = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  const zoomed = (progress: Animated.Value, sheet: ReactElement) => {
    if (!zoom) return sheet
    // Until the view is measured (a sheet that mounts open, a view that came after it) the frame is the room's own and
    // the sheet slides in it: one frame throughout, so the sheet's content is not mounted again as the zoom comes in
    if (!zoomPlace)
      return (
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.bottom]}>
          {sheet}
        </Animated.View>
      )
    const { from, to } = zoomPlace
    const between = (a: number, b: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [a, b] })
    return (
      // The sheet's frame on its way: from the view's to its own, its corners from the view's to the sheet's, under the
      // drag as a sliding sheet's; it fades in over the first fifth, and out over the last on its way back
      <Animated.View
        pointerEvents="box-none"
        testID={testID ? `${testID}-zoom` : undefined}
        style={[
          styles.zoom,
          // A browser scrolls a box that hides its overflow to show what takes the focus (the sheet, as it opens);
          // one that clips it cannot be scrolled
          Platform.OS === "web" ? ({ overflow: "clip" } as unknown as ViewStyle) : null,
          {
            [swap ? "right" : "left"]: between(from.x, to.x),
            top: between(from.y, to.y),
            width: between(from.width, to.width),
            height: between(from.height, to.height),
            borderTopLeftRadius: between(from.radius, topRadius),
            borderTopRightRadius: between(from.radius, topRadius),
            borderBottomLeftRadius: between(from.radius, floating ? floatRadius : 0),
            borderBottomRightRadius: between(from.radius, floating ? floatRadius : 0),
            opacity: progress.interpolate({ inputRange: [0, ZOOM_FADE], outputRange: [0, 1], extrapolate: "clamp" }),
            transform: [{ translateY: Animated.multiply(drag, progress) }],
          },
        ]}
      >
        {sheet}
      </Animated.View>
    )
  }
  return (
    <Overlay
      open={open}
      onDismiss={close}
      // Back and Escape close the page on top, not the sheet
      onBack={currentPage ? () => currentPage.props.onOpenChange(false) : undefined}
      scrim={sheetScrim(theme)}
      scrimOpacity={android || reduced ? undefined : sheetDim}
      dismissible={dismissible}
      motion="sheet"
      exit={exit}
      exitEasing={exitEasing}
      // Gone, it forgets its height: one that opens again with other content (another filter) is measured again
      // before it rises, and a phone's way up starts under the screen's edge, not from the last height
      onExited={() => {
        setHeight(0)
        setHeld(0)
        onExited?.()
      }}
      testID={testID}
    >
      {(progress, _opening, focus) => (
        <InSheetContext.Provider value>
        {/* A floating sheet stands 8 over the screen's bottom: a bottom Toolbar in it takes the safe area less those 8 */}
        <SheetFloatInsetContext.Provider value={floatInset}>
        {/* The sheet's own side for all it holds: its screens, their bars and footers, and the bar's items moving over a
            page's push (useSheetSide; Codex on 0.195.0) */}
        <SheetSideContext.Provider value={android ? androidInline : IOS_BAR_INSET}>
        <SheetBoundsContext.Provider value={bounds}>
        <SheetIdContext.Provider value={sheetId}>
        <View
          pointerEvents="box-none"
          ref={roomRef}
          onLayout={
            zoom
              ? () =>
                  roomRef.current?.measureInWindow((x, y, w, h) =>
                    setRoom((last) => (last && last.x === x && last.y === y && last.width === w && last.height === h ? last : { x, y, width: w, height: h })),
                  )
              : undefined
          }
          style={styles.bottom}
        >
          {zoomed(progress, (
          <Animated.View
            {...a11y}
            {...(android ? responder.panHandlers : null)}
            ref={sheetRef}
            onTouchEnd={android ? gesture.end : undefined}
            onTouchCancel={android ? gesture.end : undefined}
            // On the web the sheet itself takes the first focus, not its Close or a field
            tabIndex={focus.tabIndex}
            onBlur={focus.onBlur}
            onLayout={(event) => {
              const next = event.nativeEvent.layout.height
              setHeight(next)
              // Held without the keyboard's room, which comes and goes under the content
              if (holdsHeight) setHeld((last) => Math.max(last, next - sheetPadding))
              setSheetWidth(event.nativeEvent.layout.width)
              // A zooming sheet is measured while it grows: its left is where it comes to rest
              if (zoomPlace) sheetLeft.current = zoomPlace.roomX + zoomPlace.to.x
              else
                sheetRef.current?.measureInWindow((x) => {
                  sheetLeft.current = x
                })
              if (detent === "content" && next >= floatingMax - 0.5) setReachedTop(true)
            }}
            style={[
              focus.style,
              styles.sheet,
              {
                maxHeight,
                // A fixed sheet grows by the keyboard it stands over, within the screen, so its content keeps its room
                height: fixedHeight == null ? undefined : Math.min(fixedHeight + keyboard, maxHeight),
                minHeight: holdsHeight && held > 0 ? Math.min(held + sheetPadding, maxHeight) : undefined,
                maxWidth,
                borderTopLeftRadius: cornerAt(progress),
                borderTopRightRadius: cornerAt(progress),
                ...(floating
                  ? { borderBottomLeftRadius: floatRadius, borderBottomRightRadius: floatRadius, width: width - 2 * floatInset, marginBottom: floatInset }
                  : null),
                backgroundColor: background,
                paddingBottom: sheetPadding,
                // With reduced motion it fades in place, and follows only the finger
                opacity: reduced ? progress : undefined,
                transform: reduced ? [{ translateY: drag }] : slide(progress),
              },
              zoomPlace ? zoomContent(progress, zoomPlace, swap) : null,
            ]}
          >
            <SheetScreen
              frame={meetsTop ? { ...frame, topRadius: cornerAt(progress) } : frame}
              mediaTestID={testID ? `${testID}-hero-media` : undefined}
              gripTestID={testID ? `${testID}-grip` : undefined}
              grip={grip}
              screen={ROOT}
              title={title}
              hero={hero}
              titleId={titleId}
              leading={rootLeading}
              action={action}
              bar={android ? androidBar : hasIosBar}
              footer={footer}
              toolbar={toolbar}
              contentStyle={contentStyle}
              grouped={grouped}
              page={false}
              motion={rootMotion}
              items={rootLook.items}
              hidden={pages.length > 0 && rootLook.hidden}
              still={rootLook.still}
            >
              {content}
            </SheetScreen>
            {shown.map((id) => {
              const page = pageOf(id)
              if (!page) return null
              const { hidden, still, opacity, transform, items } = look(id)
              const pageGrouped = page.props.grouped ?? grouped
              const pageFooter = childrenOfType<BottomSheetFooterProps>(page.props.children, BottomSheetFooter)[0]
              const pageToolbar = childrenOfType<BottomSheetToolbarProps>(page.props.children, BottomSheetToolbar)[0]
              const pageContent =
                pageFooter || pageToolbar ? flattenChildren(page.props.children).filter((child) => !isFooter(child) && !isToolbar(child)) : page.props.children
              // iOS: the screen under a moving page dims as the page comes over it
              const dim = !android && !reduced && move != null && move.top === id ? shift.interpolate({ inputRange: [0, 1], outputRange: [IOS_PAGE.dim, 0] }) : null
              return (
                <Fragment key={id}>
                  {dim ? <Animated.View pointerEvents="none" style={[styles.pageDim, { opacity: dim }]} /> : null}
                  <Animated.View
                    {...(id === current && !android ? swipe.handlers : null)}
                    ref={(node: unknown) => {
                      if (node) layers.current.set(id, node)
                      else layers.current.delete(id)
                      ;(hidden ? INERT : LIVE)(node)
                    }}
                    tabIndex={web ? -1 : undefined}
                    pointerEvents={hidden || still ? "none" : "auto"}
                    {...(hidden ? UNREAD : null)}
                    testID={page.props.testID}
                    style={[
                      styles.page,
                      web ? PAGE_FOCUS : null,
                      {
                        backgroundColor: sheetColors(theme, pageGrouped).background,
                        paddingBottom: sheetPadding,
                        // iOS: a card of the sheet's corners, its leading edge shadowed as it moves
                        borderTopLeftRadius: cornerAt(progress),
                        borderTopRightRadius: cornerAt(progress),
                        borderBottomLeftRadius: floating ? floatRadius : 0,
                        borderBottomRightRadius: floating ? floatRadius : 0,
                        opacity,
                        transform,
                      },
                      android || reduced ? null : ({ boxShadow: PAGE_SHADOW } as ViewStyle),
                    ]}
                  >
                    <SheetScreen
                      frame={meetsTop ? { ...frame, topRadius: cornerAt(progress) } : frame}
                      screen={id}
                      title={page.props.title}
                      leading={pageBack(page)}
                      action={page.props.action}
                      bar
                      grip={grip}
                      footer={pageFooter}
                      toolbar={pageToolbar}
                      contentStyle={page.props.contentStyle}
                      grouped={pageGrouped}
                      page
                      items={items}
                    >
                      {pageContent}
                    </SheetScreen>
                  </Animated.View>
                </Fragment>
              )
            })}
            {movingItems}
          </Animated.View>
          ))}
          {/* The dim above the sheet is a "Close sheet" button for TalkBack, after the sheet */}
          {android && Platform.OS === "android" && dismissible ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={close}
              style={[styles.scrimTarget, { bottom: height }]}
            />
          ) : null}
        </View>
        </SheetIdContext.Provider>
        </SheetBoundsContext.Provider>
        </SheetSideContext.Provider>
        </SheetFloatInsetContext.Provider>
        </InSheetContext.Provider>
      )}
    </Overlay>
  )
}

/**
 * A sheet's hero header. iOS: a 56pt symbol, 12 over a centered Title 1 bold (28/34, 4 more over a 17/22 secondary
 * description), 24 over the content, as Apple's setup sheets. Android: Material's dialog hero, a 24dp icon in the
 * secondary color 16 over a centered headline small (24/32), 16 over a 14/20 onSurfaceVariant text, 24 over the content.
 */
/** The share of a zoom over which the sheet fades in (and out, on its way back into the view). */
const ZOOM_FADE = 0.2

type ZoomPlace = { from: { width: number; height: number }; to: { width: number; height: number } }

/**
 * A zooming sheet in its frame: at its own size, scaled from the view's width over the sheet's to its own size (iOS's
 * zoom shows the sheet filling the view across, cut to the view's shape), across the frame's middle and from its top,
 * so its bar and the start of its content ride in with the frame's top edge.
 */
function zoomContent(progress: Animated.Value, { from, to }: ZoomPlace, swap: boolean): ViewStyle {
  const between = (a: number, b: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [a, b] })
  const scale = to.width > 0 ? Math.max(from.width / to.width, to.height > 0 ? from.height / to.height : 0) : 1
  return {
    position: "absolute",
    // The frame's left, which a phone swapping sides in a right-to-left layout calls its right
    ...(swap ? { right: 0 } : { left: 0 }),
    top: 0,
    width: to.width,
    marginBottom: 0,
    maxWidth: undefined,
    // A scale is about the sheet's middle: its top comes down by what the scale takes off half its height
    transform: [{ translateX: between((from.width - to.width) / 2, 0) }, { translateY: between((-(1 - scale) * to.height) / 2, 0) }, { scale: between(scale, 1) }],
  } as unknown as ViewStyle
}

function SheetHero({
  hero,
  id,
  media,
  backdrop,
  inline,
  actionsInline,
  background,
  mediaTestID,
}: {
  hero: BottomSheetHero
  id: string
  /** Whether its media shows over the title (not under a search). */
  media: boolean
  /** With the media behind it: how far under the sheet's top the hero stands (the content's top), else null. */
  backdrop: number | null
  /** The content's sides, which the media goes past. */
  inline: number
  /** The Footer actions' sides, for `textInset="actions"`. */
  actionsInline: number
  background: string
  mediaTestID?: string
}) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = theme.material
  const tone = hero.tone ?? "accent"
  const ink =
    tone === "accent"
      ? android
        ? m.secondary
        : theme.colors.accent
      : tone === "secondary"
        ? android
          ? m.onSurfaceVariant
          : theme.colors.labelSecondary
        : theme.color(`--color-text-${tone}-ghost`, theme.colors.accent)
  const size = theme.length(hero.iconSize === "large" ? "--bottom-sheet-hero-icon-size-large" : "--bottom-sheet-hero-icon-size")
  // On the actions' line: further in than the content by the difference, the media still past both; on the rows' line,
  // further by a grouped list's row inset (its card stands on the content's sides)
  const { rowInset } = useListMetrics()
  const textInset = hero.textInset === "actions" ? Math.max(0, actionsInline - inline) : hero.textInset === "rows" ? rowInset : 0
  const mark = theme.length("--bottom-sheet-hero-media-icon-size")
  // The title's line (iOS `--bottom-sheet-hero-title-*`, 28/34; Material's headline small, 24/32) and the description's;
  // the description under it as the platform sets it (iOS 4, Android 16) and as far under the title's words as its own
  // lines are apart at least, further by the platform's step a brand sets (titleDescriptionGap), or by the hero's own
  // in its place (`--bottom-sheet-hero-title-description-step`, `-android`), for a title the app sets on a looser line
  // than the kit's, whose lines only the app knows stand further apart; the sheet's content keeps the page's step
  const heroStep = theme.length(android ? "--bottom-sheet-hero-title-description-step-android" : "--bottom-sheet-hero-title-description-step", NaN)
  const titleLine = android
    ? { fontSize: 24, lineHeight: 32 }
    : { fontSize: theme.length("--bottom-sheet-hero-title-font-size", 28), lineHeight: theme.length("--bottom-sheet-hero-title-line-height", 34) }
  const descriptionLine = android ? { fontSize: 14, lineHeight: 20 } : { fontSize: 17, lineHeight: 22 }
  const leading = hero.align === "leading"
  // The text's own alignment follows the writing direction at the start; centered, it is the platforms' hero's
  const align = leading ? undefined : "center"
  const edge = hero.mediaEdge === "edge"
  // A distinct edge stands further from the title than a fade, whose lower part already reads as the sheet
  const mediaGap = android ? 16 : edge ? theme.length("--bottom-sheet-hero-edge-gap", 20) : 12
  // Behind the hero: from the sheet's top (the content's top over it), edge to edge (the hero's box spans the content,
  // its sides `inline` in from the sheet's)
  const behind = backdrop != null
  const top = backdrop ?? 0
  const white = theme.color("--white", "#FFFFFF")
  // Over a backdrop the symbol is white, or the media's mark stands in its place
  const symbol = behind ? (hero.icon ?? hero.mediaIcon) : hero.icon
  const symbolSize = behind && hero.icon == null ? mark : size
  return (
    <View style={[styles.hero, leading && styles.heroLeading, { paddingBottom: 24, paddingHorizontal: textInset }]}>
      {behind ? (
        <View
          testID={mediaTestID}
          pointerEvents="none"
          style={[styles.heroBackdrop, { top: -top, left: -inline, right: -inline }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={StyleSheet.absoluteFill}>{hero.media}</View>
          <HeroFade fill={background} fade={BACKDROP_FADE} />
        </View>
      ) : null}
      {media ? (
        <View
          testID={mediaTestID}
          style={[styles.heroMedia, { marginHorizontal: -(inline + textInset), marginBottom: mediaGap, aspectRatio: hero.mediaAspectRatio ?? 16 / 9 }]}
        >
          <View style={StyleSheet.absoluteFill}>{hero.media}</View>
          {edge ? null : <HeroFade fill={background} />}
          {hero.mediaIcon != null ? (
            <View pointerEvents="none" style={styles.heroMark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
              {isIconElement(hero.mediaIcon) ? (
                <IconDefaultsProvider size={mark} color={theme.color("--white", "#FFFFFF")}>
                  {hero.mediaIcon}
                </IconDefaultsProvider>
              ) : (
                <View style={[styles.heroMarkOwn, { width: mark, height: mark }]}>{hero.mediaIcon}</View>
              )}
            </View>
          ) : null}
        </View>
      ) : null}
      {symbol != null ? (
        <View style={{ marginBottom: android ? 16 : 12 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {behind && !isIconElement(symbol) && hero.icon == null ? (
            <View style={[styles.heroMarkOwn, { width: mark, height: mark }]}>{symbol}</View>
          ) : (
            <IconDefaultsProvider size={symbolSize} color={behind ? white : ink}>
              {symbol}
            </IconDefaultsProvider>
          )}
        </View>
      ) : null}
      <Text
        nativeID={id}
        accessibilityRole="header"
        align={align}
        weight={android ? "regular" : "bold"}
        color={android ? m.onSurface : undefined}
        style={titleLine}
      >
        {hero.title}
      </Text>
      {hero.description != null ? (
        <Text
          align={align}
          color={android ? m.onSurfaceVariant : theme.colors.labelSecondary}
          style={{ ...descriptionLine, marginTop: titleDescriptionGap(theme, titleLine, descriptionLine, android ? 16 : 4, Number.isNaN(heroStep) ? undefined : heroStep) }}
        >
          {hero.description}
        </Text>
      ) : null}
    </View>
  )
}

/**
 * The fade of a hero's media into the sheet: over its lower 40%, the sheet's background from clear to whole on an
 * eased curve (a quarter of the way in at the middle), whole over the last 8%, so the media's foot is the sheet's own
 * color and its edge never shows.
 */
const HERO_FADE: Fade = { share: 0.4, stops: [[0, 0], [0.25, 0.06], [0.5, 0.25], [0.75, 0.6], [0.92, 1], [1, 1]] }

/**
 * A backdrop's fade: over its whole height, the sheet's background a little over the top third, half way in a little
 * past the middle, whole at its foot, so the words over its lower half stand on the sheet's color more than the picture.
 */
const BACKDROP_FADE: Fade = { share: 1, stops: [[0, 0], [0.3, 0.06], [0.55, 0.3], [0.78, 0.7], [0.92, 0.94], [1, 1]] }

type Fade = { share: number; stops: readonly (readonly [number, number])[] }

function HeroFade({ fill, fade = HERO_FADE }: { fill: string; fade?: Fade }) {
  const id = `heroFade${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  return (
    <View pointerEvents="none" style={[styles.heroFade, { height: `${fade.share * 100}%` }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {fade.stops.map(([offset, opacity]) => (
              <Stop key={offset} offset={String(offset)} stopColor={fill} stopOpacity={opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="1" height="1" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}

/**
 * A `paddingTop` an app's `contentStyle` sets (a shorthand there gives way to the sheet's own, a `paddingTop`): a
 * length, or a percentage, which React Native and the web both read of the content's width.
 */
function ownPaddingTop(style: StyleProp<ViewStyle>) {
  const set = (StyleSheet.flatten(style) as ViewStyle | undefined)?.paddingTop
  if (typeof set === "number") return { length: set }
  if (typeof set === "string" && /^-?\d*\.?\d+%$/.test(set.trim())) return { share: parseFloat(set) / 100 }
  return undefined
}

/**
 * The content's leading and trailing padding as the layout reads its style, the sheet's own (`side`) under the app's
 * `contentStyle`: the most particular padding wins whichever sets it (a start, then a side of the screen, then the
 * horizontal, then all of it, so the sheet's horizontal side outlasts an app's `padding`), the logical aliases with
 * theirs, the screen's left the leading side unless the row runs right to left (a phone that swaps keeps it), a share
 * one of the sheet's `width` (Codex on 0.193.0).
 */
function contentSides(style: StyleProp<ViewStyle>, side: number, width: number) {
  const set = (StyleSheet.flatten([{ paddingHorizontal: side }, style]) as ViewStyle | undefined) ?? {}
  const length = (value: unknown) =>
    typeof value === "number" ? value : typeof value === "string" && /^-?\d*\.?\d+%$/.test(value.trim()) ? (parseFloat(value) / 100) * width : undefined
  const first = (...values: unknown[]) => values.map(length).find((value) => value !== undefined) ?? 0
  const leftLeads = !isRTL() || (Platform.OS !== "web" && I18nManager.doLeftAndRightSwapInRTL)
  const leading = leftLeads ? set.paddingLeft : set.paddingRight
  const trailing = leftLeads ? set.paddingRight : set.paddingLeft
  return {
    start: first(set.paddingInlineStart, set.paddingStart, leading, set.paddingInline, set.paddingHorizontal, set.padding),
    end: first(set.paddingInlineEnd, set.paddingEnd, trailing, set.paddingInline, set.paddingHorizontal, set.padding),
  }
}

/** The least room of a sheet's title between its bar's places, before the leading one stops mirroring the trailing. */
const TITLE_ROOM = 96

/** iOS 26's bottom action of a sheet: 36 from the sides, as BottomActions on a screen. */
const IOS_ACTION_SIDE = 36
/** Close and Back in an iOS 26 sheet's bar: 20 from its top and sides. */
const IOS_BAR_INSET = 20
/** iOS 27.2's searchable sheet: the list ends 6.67 over the search capsule (7 over the bar's 4 above its field). */
const IOS_TOOLBAR_CLEAR = 3
/** Over the keyboard the search capsule stands 8 from the sheet's sides and 7 over the keyboard (iOS 27.2). */
const IOS_TOOLBAR_KEYBOARD = { paddingLeft: 8, paddingRight: 8, paddingBottom: 7 }

/**
 * The iOS sheets open now, in the order they stand: each one opened over another stands lower by the stack's offset.
 * A sheet inside another's content stands over it whatever order their effects run in (a child's runs first when both
 * mount open): one registering after a sheet inside it takes its place before it.
 */
const openSheets: { id: symbol; parent: symbol | null }[] = []
/** The sheet whose content the caller stands in, for one nested in it. */
const SheetIdContext = createContext<symbol | null>(null)
const openSheetsListeners = new Set<() => void>()
function subscribeOpenSheets(listener: () => void) {
  openSheetsListeners.add(listener)
  return () => openSheetsListeners.delete(listener)
}

/** How many iOS sheets stand under this one while it is open (0 for the first). */
function useSheetDepth(open: boolean, stacks: boolean) {
  const [id] = useState(() => Symbol("sheet"))
  const parent = useContext(SheetIdContext)
  useLayoutEffect(() => {
    if (!open || !stacks) return
    // Under a sheet of its own content already open (its effect ran first), else on top
    const child = openSheets.findIndex((entry) => entry.parent === id)
    openSheets.splice(child >= 0 ? child : openSheets.length, 0, { id, parent })
    openSheetsListeners.forEach((listener) => listener())
    return () => {
      const index = openSheets.findIndex((entry) => entry.id === id)
      if (index >= 0) openSheets.splice(index, 1)
      openSheetsListeners.forEach((listener) => listener())
    }
  }, [open, stacks, id, parent])
  const depth = useSyncExternalStore(
    subscribeOpenSheets,
    () => Math.max(0, openSheets.findIndex((entry) => entry.id === id)),
    () => 0,
  )
  return { id, depth }
}
/** While the search is active the sheet's bar has gone: its first rows stand 50 under the sheet's top (iOS 27.2). */
const IOS_SEARCH_TOP = 50
/** iOS 27.2's search in the bar's drawer: its field 44 tall, 10 over the content (the bar's own padding under its row). */
const IOS_DRAWER_ROW = 44
const IOS_DRAWER_TOOLBAR = { paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 }
/** Android's search at the top of the content: in line with the content's sides, 8 over the rows under it. */
const ANDROID_TOOLBAR = { paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 8 }
const IOS_ACTION_HEIGHT = 52

/** The footer's Buttons on iOS: blocks 52 tall, capsules, as BottomActions sets them; other elements stand as given. */
/** Telegram's titled sheet's foot: its actions 16 from the sides, 15 under the content, 4 apart, 16 over the foot. */
const TITLED_FOOT = { side: 16, top: 15, gap: 4, bottom: 16 }

/**
 * Android's titled sheet's actions, as Telegram's birthday picker sets them: across the sheet, 48 tall (the big step),
 * a filled one a pill (its corners 24), a text one under it; a Button's own size and shape win.
 */
function titledActions(children: ReactNode) {
  // Fragments opened, so actions grouped in one (a Save and a Delete shown together) take the defaults too
  return flattenChildren(children).map((child) => {
    if (!isValidElement(child) || child.type !== Button) return child
    const props = child.props as ButtonProps
    return cloneElement(child as ReactElement<ButtonProps>, {
      block: props.block ?? true,
      size: props.size ?? "xl",
      pill: props.pill ?? ((props.variant ?? "solid") === "solid"),
    })
  })
}

function iosActions(children: ReactNode) {
  return Children.map(children, (child) => {
    if (!isValidElement(child) || child.type !== Button) return child
    const props = child.props as ButtonProps
    return cloneElement(child as ReactElement<ButtonProps>, {
      block: props.block ?? true,
      size: props.size ?? "3xl",
      style: [{ minHeight: IOS_ACTION_HEIGHT, borderRadius: IOS_ACTION_HEIGHT / 2 }, props.style],
    })
  })
}

const isFooter = (child: ReactNode) => isValidElement(child) && child.type === BottomSheetFooter
const isToolbar = (child: ReactNode) => isValidElement(child) && child.type === BottomSheetToolbar
const isPage = (child: ReactNode) => isValidElement(child) && child.type === BottomSheetPage
/** A screen's own bar items while the layer over the moving screens shows them. */
const ITEMS_AWAY = { leading: { opacity: 0 }, trailing: { opacity: 0 } }
/** On the web a page takes focus as it comes in, without a ring (focused by the sheet, not by a person). */
const PAGE_FOCUS = { outlineWidth: 0, outlineStyle: "none" as "solid" }

/** The item of an Android sheet's bar: a 46dp glass circle solved against the sheet's color. */
/** A sheet's search bar's parts: its field (a `Toolbar.Content`'s), and its close (a `Toolbar.Trailing`'s) */
function searchPartsOf(children: ReactNode): { field: ReactNode; end: ReactNode | null } {
  let field: ReactNode = null
  let end: ReactNode | null = null
  for (const child of flattenChildren(children)) {
    if (!isValidElement<{ children?: ReactNode }>(child)) continue
    if (child.type === Toolbar.Content) field = child.props.children
    else if (child.type === Toolbar.Trailing) end = child.props.children ?? null
  }
  return { field, end }
}

function useMemoBarItem(canvas: string): BarItemStyle {
  return useMemo(() => ({ height: 46, fontSize: 15, lineHeight: 20, weight: "medium", prominentWeight: "medium", iconSize: 24, gutter: 16, canvas }), [canvas])
}

/**
 * The fade under an Android sheet's bar once content is under it: the sheet's color at 63% over a light blur (8),
 * reaching 12 past the bar and let go over its last 32 (a mask on the web; a gradient of the color where there is no
 * mask or blur).
 */
function SheetBarFade({ fill, shown, corners }: { fill: string; shown: boolean; corners: Animated.WithAnimatedValue<ViewStyle> }) {
  const veil = withAlpha(fill, 0.63)
  const style: ViewStyle =
    Platform.OS === "web"
      ? ({
          backgroundColor: veil,
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
          maskImage: "linear-gradient(to bottom, #000 calc(100% - 32px), transparent)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 calc(100% - 32px), transparent)",
        } as ViewStyle)
      : ({ backgroundImage: `linear-gradient(to bottom, ${veil} calc(100% - 32px), ${withAlpha(fill, 0)})` } as ViewStyle)
  return <Animated.View pointerEvents="none" style={[styles.androidBarFade, style, corners, { opacity: shown ? 1 : 0 }]} />
}

/**
 * A sheet from the bottom edge: on iOS 26 the sheet of the phone layer (`--dialog-sheet-radius` 38 on its top corners,
 * a bar 16 under its top edge with Close at the leading edge and the title centered, as the web's phone Sheet; no
 * grabber, since its height does not change), on Android the reference's sheet (35dp top corners, white, no handle,
 * a bar of 46dp glass circles 12 under the top edge and 12 from the sides, concentric with the corners, with the title
 * 17 Medium centered, the
 * content 12 from the sides, a 20% dim, the screen's width in portrait). Drag it down to close it: its bar on iOS, anywhere on
 * Android (from content that scrolls once it is at its top, and on a phone only from its rows and fields, since its
 * plain parts keep the drag for the scroll).
 * `BottomSheet.Footer` pins actions under the content; `BottomSheet.Page` opens a page inside the sheet.
 */
export const BottomSheet = Object.assign(BottomSheetRoot, { Footer: BottomSheetFooter, Page: BottomSheetPage, Toolbar: BottomSheetToolbar })

/** An Android sheet's bar: Close's 46dp circle 12 under the top edge and 11 over the bar's end. */
/** The Android bar's room under its row (the Close's 46, a 40 circle in its ring). */
const ANDROID_BAR_UNDER = 11
const ANDROID_BAR_HEIGHT = 12 + 46 + ANDROID_BAR_UNDER

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  iosTrailing: { alignItems: "flex-end" },
  sheet: { alignSelf: "stretch", overflow: "hidden", borderCurve: "continuous", marginHorizontal: "auto", width: "100%" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  grow: { flexGrow: 1 },
  iosBar: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  iosDrawer: { position: "absolute", left: 0, right: 0, zIndex: 1 },
  iosDrawerEdge: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 1 },
  iosHeading: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  // A box as wide as the bar, out of sight, where a text takes its width on one line
  measure: { position: "absolute", top: 0, left: 0, right: 0, opacity: 0, alignItems: "flex-start" },
  scrimTarget: { position: "absolute", top: 0, left: 0, right: 0 },
  zoom: { position: "absolute", overflow: "hidden", borderCurve: "continuous" },
  // The bar: 46dp circles 12 under the top edge and 12 from the sides, 11 under them; with no title the top 8 of the
  // sheet's padding
  androidBar: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 1, flexDirection: "row", alignItems: "center", paddingTop: 12, paddingBottom: ANDROID_BAR_UNDER, paddingHorizontal: 12, gap: 6 },
  androidBarFade: { position: "absolute", top: 0, left: 0, right: 0, bottom: -12 },
  androidCircle: { width: 46, height: 46 },
  androidTrailing: { minWidth: 46, height: 46, alignItems: "flex-end", justifyContent: "center" },
  androidHeading: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  androidSearch: { flex: 1, minWidth: 0, justifyContent: "center" },
  androidSearchRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  androidTrailingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  // The grip's room over a sheet's content with no bar: 12 over it, its 4 and 4 under it
  androidGrip: { height: 20 },
  // Telegram's titled sheet: its title 22 from the sides (the content's 12 and 10) and 12 from the top, 4 over the content
  androidTitled: { paddingTop: 12, paddingBottom: 4, paddingHorizontal: 22 },
  androidTitledText: { fontSize: 20, lineHeight: 24 },
  androidTitledFoot: { paddingHorizontal: TITLED_FOOT.side, paddingTop: TITLED_FOOT.top, gap: TITLED_FOOT.gap },
  androidGripOver: { position: "absolute", top: 12, start: 0, end: 0, alignItems: "center", zIndex: 2 },
  androidGripPill: { width: 36, height: 4, borderRadius: 2 },
  hero: { alignItems: "center" },
  // At the start: the text across the content, so its lines start there in either direction
  heroLeading: { alignItems: "stretch" },
  // A mark over the media's middle; one of the app's own centered in its square
  heroMark: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  heroMarkOwn: { alignItems: "center", justifyContent: "center" },
  heroMedia: { alignSelf: "stretch", overflow: "hidden" },
  heroBackdrop: { position: "absolute", bottom: 0, overflow: "hidden" },
  // A point past the media's foot, which clips it: a box ending inside a pixel leaves no row of the picture under it
  heroFade: { position: "absolute", left: 0, right: 0, bottom: -1 },
  // The content 12 from the sides (as a page's groups), 16 over the navigation bar; under a bar 24 under its row
  // (82 from the sheet's top, `--bottom-sheet-android-content-gap`)
  androidContent: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 16 },
  iosFooter: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 1, gap: 8, paddingTop: 12 },
  // A Composer's own sides and foot: the footer adds none
  bareFooter: { paddingHorizontal: 0, paddingTop: 0 },
  iosToolbar: { position: "absolute", left: 0, right: 0, zIndex: 1 },
  unseenTitle: { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" },
  androidToolbar: { marginBottom: 4 },
  // Android's sheet actions: 48dp buttons 4 apart, 12 from the sides and above, 12 over the gesture bar, over the
  // content that scrolls under them
  androidFooter: { position: "absolute", left: 0, right: 0, bottom: 0, gap: 4, paddingHorizontal: 12, paddingTop: 12 },
  // A page over the sheet's root, the dim under it as it moves
  page: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 2, overflow: "hidden", borderCurve: "continuous" },
  pageDim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 2, backgroundColor: "#000" },
  // The bar's items over the moving screens: in the bar's row, 20 from the top and the sides
  moveItems: { position: "absolute", left: 0, right: 0, zIndex: 3 },
  moveLeading: { position: "absolute", top: 0, bottom: 0, start: IOS_BAR_INSET, justifyContent: "center", alignItems: "flex-start" },
  moveTrailing: { position: "absolute", top: 0, bottom: 0, end: IOS_BAR_INSET, justifyContent: "center", alignItems: "flex-end" },
})

/**
 * The dim under a sheet, for a sheet a screen draws itself to stand as BottomSheet's: on iOS `--dialog-mobile-scrim`
 * (black at 20%, 50% at night, as iOS 26), on Android `--bottom-sheet-android-scrim` (black at 20%).
 */
export function sheetScrim(theme: Theme): string {
  return theme.isAndroid ? theme.color("--bottom-sheet-android-scrim", ANDROID_DIM.sheet) : iosDim(theme)
}

/** `sheetScrim` for the theme in use. */
export function useSheetScrim(): string {
  return sheetScrim(useTheme())
}
