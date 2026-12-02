import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react"
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { useTheme } from "../../theme/ThemeProvider"
import { PageControl, PageControlDotsContext } from "../PageControl/PageControl"
import { Pager } from "../Pager/Pager"
import { Text } from "../Text/Text"

export type CarouselProps = {
  /** The pictures, one a page, each filling it (give an Image `style={{ width: "100%", height: "100%" }}`). */
  children: ReactNode
  /** The picture shown, by its index (controlled). Use with `onPageChange`. */
  page?: number
  /** The first picture shown (uncontrolled). @default 0 */
  defaultPage?: number
  /** Called with the picture a swipe, a dot or the app comes to rest on. */
  onPageChange?: (page: number) => void
  /**
   * Called on every frame the pictures move (a finger, the paging spring, a dot), with their place as a fractional
   * page from 0 to the last: for what stands over the carousel and moves with a picture, as a label in glass over a
   * photo that a browser would lose the glass of inside the scroll.
   */
  onPageScroll?: (position: number) => void
  /**
   * Room between two pictures, in points, seen only while they move: at rest a picture fills the carousel edge to
   * edge. 0 keeps them side by side, as a post's carousel of photos. @default 0
   */
  gap?: number
  /**
   * The count over the top end corner ("2/7"): it comes up as a swipe turns to another picture and goes three
   * seconds after the pictures come to rest. @default true
   */
  counter?: boolean
  /**
   * The page dots: `below` the pictures, `over` their foot in white, or `none`. A post's dots: 6pt across and 4 apart,
   * the row of them 12 under the pictures. They follow the swipe, and many pictures shrink the dots toward the ends
   * as iOS's page control does. @default "below"
   */
  dots?: "below" | "over" | "none"
  /**
   * The capsule behind the dots, as PageControl's `background`: `minimal` none (a post's dots), `prominent` always (a
   * gray capsule below the pictures, a white veil over them), `automatic` while a finger presses or scrubs the dots.
   * Android draws no capsule. @default "minimal"
   */
  dotsBackground?: "minimal" | "automatic" | "prominent"
  /** The pictures' width over their height (4 / 5 for a portrait post); without it they fill the height given. */
  aspectRatio?: number
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The count, as a post's carousel draws it on an iPhone (measured at 3x): a capsule 26pt high, 14 in from the top and
 * the end, dark gray at about half (a white photo shows through it gray, a brown one browner), its figures white at
 * 13. It comes up within a few frames as the picture under the middle changes, and goes after three seconds at rest.
 */
const COUNTER = { inset: 14, height: 26, padding: 9, fontSize: 13, fill: "rgba(32, 32, 32, 0.48)", rest: 3000, show: 100, hide: 250 }

/**
 * The dots, as a post's under its photos on an iPhone (measured at 3x): 6pt across, 4 apart, their tops 12 under the
 * photos. The control keeps `sm`'s capsule, 16 thick, so it stands `below - (16 - dot) / 2` under them.
 */
const DOTS = { dot: 6, gap: 4, below: 12, thickness: 16 }
const MEASURE = { dot: DOTS.dot, gap: DOTS.gap }

/**
 * Pictures side by side that a swipe turns one at a time, as a post's carousel of photos: they follow the finger
 * and land on the next one as iOS's paging does (a phone's own scroll; on the web the same spring after a mouse,
 * and a browser's after a finger). A count over the corner says which picture of how many while they move, and the
 * dots below follow the swipe. `gap` keeps the pictures apart while they move. Set `page` and the carousel slides to
 * it, as a tap on a picture's side would.
 */
export function Carousel({ children, page: pageProp, defaultPage = 0, onPageChange, onPageScroll: onMove, gap = 0, counter = true, dots = "below", dotsBackground = "minimal", aspectRatio, testID, style }: CarouselProps) {
  const theme = useTheme()
  const pictures = Children.toArray(children)
  const count = pictures.length
  const [own, setOwn] = useState(defaultPage)
  const page = Math.max(0, Math.min(count - 1, pageProp ?? own))
  // The pictures' place as they move, a fractional page: the dots follow it on every frame
  const [position] = useState(() => new Animated.Value(page))
  // The count: the picture under the middle, and how much it shows
  const [middle, setMiddle] = useState(page)
  const [shown] = useState(() => new Animated.Value(0))
  const showing = useRef(false)
  const hiding = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (hiding.current) clearTimeout(hiding.current)
    },
    [],
  )
  const fade = (to: number, duration: number) => {
    shown.stopAnimation()
    Animated.timing(shown, { toValue: to, duration: theme.reducedMotion ? 0 : duration, useNativeDriver: false }).start()
  }
  // At rest a while, the count goes
  const hideLater = () => {
    if (hiding.current) clearTimeout(hiding.current)
    hiding.current = setTimeout(() => {
      hiding.current = null
      showing.current = false
      fade(0, COUNTER.hide)
    }, COUNTER.rest)
  }
  const onPageScroll = (at: number) => {
    position.setValue(at)
    onMove?.(at)
    const near = Math.round(at)
    if (near !== middle) {
      setMiddle(near)
      // Another picture under the middle: the count comes up, and stays while they move
      if (counter && count > 1 && !showing.current) {
        showing.current = true
        fade(1, COUNTER.show)
      }
    }
    if (showing.current) hideLater()
  }
  const change = (next: number) => {
    if (pageProp == null) setOwn(next)
    if (next !== page) onPageChange?.(next)
  }
  const control = (over: boolean) => (
    <PageControlDotsContext.Provider value={MEASURE}>
    <PageControl
      count={count}
      value={page}
      position={position}
      onChange={change}
      size="sm"
      background={dotsBackground}
      tone={over ? "onColor" : "default"}
      testID={testID ? `${testID}-dots` : undefined}
      style={over ? styles.over : undefined}
    />
    </PageControlDotsContext.Provider>
  )
  return (
    <View testID={testID} style={[styles.root, style]}>
      <View style={[styles.pictures, aspectRatio ? { aspectRatio } : styles.fill]}>
        <Pager page={page} onPageChange={change} onPageScroll={onPageScroll} gap={gap} style={styles.fill}>
          {pictures.map((picture, index) => (
            <View key={isValidElement(picture) && picture.key != null ? picture.key : index} style={styles.picture}>
              {picture}
            </View>
          ))}
        </Pager>
        {counter && count > 1 ? (
          <Animated.View
            pointerEvents="none"
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={testID ? `${testID}-counter` : undefined}
            style={[styles.counter, { opacity: shown }]}
          >
            <Text weight="medium" color="#FFFFFF" style={styles.count} tabularNums>
              {`${middle + 1}/${count}`}
            </Text>
          </Animated.View>
        ) : null}
        {dots === "over" && count > 1 ? control(true) : null}
      </View>
      {dots === "below" && count > 1 ? <View style={styles.below}>{control(false)}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  // As wide as its column, also where the column keeps its other children to their own width
  root: { alignSelf: "stretch" },
  pictures: { overflow: "hidden" },
  fill: { flexGrow: 1 },
  picture: { flex: 1, overflow: "hidden" },
  counter: {
    position: "absolute",
    top: COUNTER.inset,
    end: COUNTER.inset,
    height: COUNTER.height,
    minWidth: COUNTER.height,
    paddingHorizontal: COUNTER.padding,
    borderRadius: COUNTER.height / 2,
    backgroundColor: COUNTER.fill,
    alignItems: "center",
    justifyContent: "center",
  },
  count: { fontSize: COUNTER.fontSize, lineHeight: 16 },
  // The control's touch room reaches past its capsule without taking room (negative margins of its own), so the row
  // of dots stands by its container's padding
  below: { alignItems: "center", paddingTop: DOTS.below - (DOTS.thickness - DOTS.dot) / 2 },
  over: { position: "absolute", bottom: 8, alignSelf: "center" },
})
