import { Children, createContext, isValidElement, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native"

/**
 * True inside a BottomSheet: an iOS sheet's own search field draws its magnifier and its hint in one gray, darker than
 * a bar's hint (IMG_5491), where a bar's magnifier is the text color (IMG_5737).
 */
/**
 * Parts that lay themselves out at a screen's foot by their own measures (a Composer): in a sheet's Footer they stand
 * on a bare footer, with no side or bottom padding of its own, the keyboard's room still under them. Not part of the API.
 */
export const OWN_FOOT_PARTS = new WeakSet<object>()

/**
 * Parts round a field that lay it out as it is (a MentionList round a Composer): in a sheet's Footer they count as the
 * part they hold. Not part of the API.
 */
export const FOOT_WRAPPERS = new WeakSet<object>()

/** A footer's child that stands by its own measures: an own-foot part, or one held in a wrapper that keeps it so. */
export function ownsFoot(child: ReactNode): boolean {
  if (!isValidElement(child)) return false
  if (OWN_FOOT_PARTS.has(child.type as object)) return true
  return FOOT_WRAPPERS.has(child.type as object) && Children.toArray((child.props as { children?: ReactNode }).children).some(ownsFoot)
}

export const InSheetContext = createContext(false)

/**
 * How far a floating sheet stands over the screen's bottom (8 on iOS): a bottom Toolbar in it takes the safe area under
 * it less these, so its items keep their place over the home indicator. An overlay opened from the sheet sets it back to 0.
 */
export const SheetFloatInsetContext = createContext(0)

/**
 * How far the sheet around the caller floats over the screen's bottom: 8 in a floating iOS sheet, 0 in a sheet at the
 * edges (a large one, one whose content reached the top, or Android's) and outside a sheet. Chrome of an app's own
 * that sits on the safe area (a footer over the home indicator, a bottom search field) takes the safe area less this.
 */
export function useSheetFloatInset() {
  return useContext(SheetFloatInsetContext)
}

/** How far a sheet's content stands in from the sheet's sides: `start` the leading side, `end` the trailing one. */
export type SheetInset = { start: number; end: number }

/** Outside a sheet, and inside a part that frames its own content (a List, a Card). */
export const NO_SHEET_INSET: SheetInset = Object.freeze({ start: 0, end: 0 })

export const SheetInsetContext = createContext<SheetInset>(NO_SHEET_INSET)

/**
 * How far the content of the sheet around the caller stands in from the sheet's sides: 20 on iOS (in line with Close),
 * `--bottom-sheet-android-padding-inline` on Android (12), or what the sheet's `contentStyle` sets. A plain List runs
 * out by it to the sheet's sides by itself; a part of an app's own that runs across the sheet (plain rows drawn by
 * hand, a picture to the edges) takes it off the same way. 0 outside a sheet and inside a List or a Card.
 */
export function useSheetInset() {
  return useContext(SheetInsetContext)
}

export const SheetSideContext = createContext(0)

/**
 * The side of the sheet around the caller, as the sheet sets its content by default: 20 on iOS (in line with Close),
 * `--bottom-sheet-android-padding-inline` on Android (12), whatever its `contentStyle` sets in its place. Content of an
 * app's own that takes the sheet's sides off (`contentStyle={{ paddingHorizontal: 0 }}`) sets its parts in by it; where
 * the content keeps the sheet's sides, `useSheetInset()` says how far it stands in. 0 outside a sheet and in an overlay
 * opened from one.
 */
export function useSheetSide() {
  return useContext(SheetSideContext)
}

/** The bounds of the sheet around the caller: where its top stands at most, and the most it is tall. */
export type SheetBounds = {
  /** How far under the screen's top the sheet stands at its fullest: the safe area's top, the top gap and the stack's offset. */
  top: number
  /** The most the sheet is tall: the screen less `top` (and a floating sheet's inset). */
  maxHeight: number
}

export const SheetBoundsContext = createContext<SheetBounds | null>(null)

/**
 * The bounds of the sheet around the caller, as the sheet sets them: where its top stands at its fullest (right under
 * the status bar on iOS, `--bottom-sheet-top-gap`, and lower by `--bottom-sheet-stack-offset` for each open sheet under
 * it) and the most it is tall. Content of an app's own that sizes itself to the sheet reads these instead of its own
 * numbers. `null` outside a sheet.
 */
export function useSheetBounds() {
  return useContext(SheetBoundsContext)
}

/**
 * Whether the caller stands in a BottomSheet. Chrome of an app's own takes the sheet's look there as the kit's does: a
 * search field drawn by hand puts its magnifier in its hint's gray (`--toolbar-search-sheet-color`), as Toolbar's
 * search in a sheet, where a bar's magnifier is the text color.
 */
export function useInSheet() {
  return useContext(InSheetContext)
}

type ScrollHandlers = {
  onTouchStart: () => void
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  onLayout: (event: LayoutChangeEvent) => void
  onContentSizeChange: (width: number, height: number) => void
}

/**
 * What a screen of a sheet (its root or a page) gives a scroll view of the app's own in it: `report`, where each such
 * view (a key of its own) tells whether it stands scrolled, so the screen's bar shows its edge while one does; and
 * `own`, the handlers that give the sheet's drag the view's scroll and size in place of the screen's own (Android, where
 * a drag down takes the sheet only while the content stands at its top), with `drop` as the view goes.
 */
export type SheetScrollLink = {
  report: (key: object, scrolled: boolean) => void
  own: () => { handlers: ScrollHandlers; drop: () => void }
}

export const SheetScrollContext = createContext<SheetScrollLink | null>(null)

/**
 * The handlers of an app's own scroll view in a BottomSheet (a list with a search field of its own, a FlatList): spread
 * them on it, `<FlatList {...useSheetScroll()} />`. While the view stands scrolled under the sheet's bar, the bar shows
 * its edge as over the sheet's own scroll (on iOS the veil over a blur, on Android the fade under the bar); on Android
 * the sheet's drag reads the view's scroll, so a drag down scrolls the list back and takes the sheet only from the
 * list's top. A handler of the app's own (its `onScroll`, `onLayout`) calls the one given from its own. Outside a sheet
 * it does nothing.
 */
export function useSheetScroll() {
  const link = useContext(SheetScrollContext)
  const [key] = useState(() => ({}))
  const scrolled = useRef(false)
  const own = useMemo(() => link?.own() ?? null, [link])
  useEffect(
    () => () => {
      // A view that goes, or a sheet that stops listening, takes its word back
      scrolled.current = false
      link?.report(key, false)
      own?.drop()
    },
    [link, own, key],
  )
  return useMemo(
    () => ({
      onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        own?.handlers.onScroll(event)
        const next = event.nativeEvent.contentOffset.y > 0
        if (next === scrolled.current) return
        scrolled.current = next
        link?.report(key, next)
      },
      onLayout: own?.handlers.onLayout,
      onContentSizeChange: own?.handlers.onContentSizeChange,
      onTouchStart: own?.handlers.onTouchStart,
      scrollEventThrottle: 16,
    }),
    [link, own, key],
  )
}

/**
 * Where a sheet's screen stands in its scroll: how far its content is scrolled and how tall its view is, told to each
 * listener as either changes. Content that draws only its rows in view (EmojiPicker's grid) reads it from the sheet's
 * own scroll, so it scrolls as the sheet's content does (its bar's edge, the keyboard, Android's drag) while drawing a
 * few hundred cells of thousands.
 */
/** The window's room a sheet's screen gives what is drawn past a field in it: from under its bar to over its footer. */
export type SheetRoom = { top: number; bottom: number }

export type SheetViewport = {
  offset: number
  height: number
  listen: (listener: () => void) => () => void
  set: (next: { offset?: number; height?: number }) => void
  /** Moves the sheet's content to an offset at once (a grid whose rows have changed starts again at its top). */
  scrollTo: (offset: number) => void
  /** Gives the store what moves the sheet's scroll view, for `scrollTo` (the sheet's, as its view mounts). */
  scrollWith: (scroller: ((offset: number) => void) | null) => void
  /** Measures the screen's room in the window, for a list over or under a field in it (null where none measures it). */
  room: (done: (room: SheetRoom | null) => void) => void
  /** Gives the store what measures the room (the sheet's screen, as its view mounts). */
  roomWith: (measure: ((done: (room: SheetRoom | null) => void) => void) | null) => void
}

export function createSheetViewport(): SheetViewport {
  const listeners = new Set<() => void>()
  let scroller: ((offset: number) => void) | null = null
  let measurer: ((done: (room: SheetRoom | null) => void) => void) | null = null
  const viewport: SheetViewport = {
    offset: 0,
    height: 0,
    listen: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (next) => {
      const offset = next.offset ?? viewport.offset
      const height = next.height ?? viewport.height
      if (offset === viewport.offset && height === viewport.height) return
      viewport.offset = offset
      viewport.height = height
      for (const listener of listeners) listener()
    },
    scrollTo: (offset) => {
      scroller?.(offset)
      viewport.set({ offset })
    },
    scrollWith: (next) => {
      scroller = next
    },
    room: (done) => (measurer ? measurer(done) : done(null)),
    roomWith: (next) => {
      measurer = next
    },
  }
  return viewport
}

export const SheetViewportContext = createContext<SheetViewport | null>(null)
