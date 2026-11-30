import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native"

/**
 * True inside a BottomSheet: an iOS sheet's own search field draws its magnifier and its hint in one gray, darker than
 * a bar's hint (IMG_5491), where a bar's magnifier is the text color (IMG_5737).
 */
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
