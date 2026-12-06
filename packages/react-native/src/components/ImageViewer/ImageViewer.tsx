import { useEffect, useLayoutEffect, useState, type ComponentRef, type ReactNode, type RefObject } from "react"
import { Animated, Image, Platform, StatusBar, StyleSheet, View, type ImageSourcePropType, type LayoutChangeEvent } from "react-native"
import { useRTL } from "../../internal/direction"
import { webWindow } from "../../internal/mouseDrag"
import { Overlay, type OverlayFocus } from "../../internal/Overlay"
import { ThemeProvider, useTheme } from "../../theme/ThemeProvider"
import { NavigationButton } from "../NavigationButton/NavigationButton"
import { Pager } from "../Pager/Pager"
import { Toolbar } from "../Toolbar/Toolbar"

export type ImageViewerImage = {
  source: ImageSourcePropType
  /** The picture's words; the count by default */
  alt?: string
  /** The picture's own size: it shows at most this large, keeping its shape */
  width?: number
  height?: number
}

export type ImageViewerProps = {
  images: readonly ImageViewerImage[]
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The picture shown (controlled) */
  index?: number
  /** The picture shown first, uncontrolled. @default 0 */
  defaultIndex?: number
  /** Called with the picture a swipe or a key comes to */
  onIndexChange?: (index: number) => void
  /** The bar's count, also read out as it changes. @default "2 of 5" */
  countLabel?: (index: number, total: number) => string
  /** The close's name. @default "Close" */
  closeLabel?: string
  testID?: string
}

const KEYS = new Set(["ArrowLeft", "ArrowRight", "Home", "End"])

/**
 * Pictures over the app, one at a time: edge to edge on the dark theme's background, whatever the app's, a swipe going
 * from one to the next (Pager, the pictures apart under the finger). A bar over them (Toolbar `background="media"`:
 * Android's protection, iOS's clear glass) holds the close and the count. In a browser ← and → (the other way round
 * right to left), Home and End go through them too. Android's back, Escape and a screen reader's escape close it.
 */
export function ImageViewer({
  images,
  open,
  onOpenChange,
  index,
  defaultIndex = 0,
  onIndexChange,
  countLabel = (at, total) => `${at + 1} of ${total}`,
  closeLabel = "Close",
  testID,
}: ImageViewerProps): ReactNode {
  const [own, setOwn] = useState(defaultIndex)
  const total = images.length
  const at = Math.min(Math.max(0, index ?? own), Math.max(0, total - 1))
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const go = (next: number) => {
    if (next === at || next < 0 || next >= total) return
    if (index === undefined) setOwn(next)
    onIndexChange?.(next)
  }
  const close = () => onOpenChange(false)

  // The status bar's words light over the dark viewer, the app's own again as it closes. Android's Modal takes the
  // bar's look from the app's window as it shows, so there the viewer waits a frame for the bar to turn first
  const [barTurned, setBarTurned] = useState(false)
  useLayoutEffect(() => {
    if (!open || Platform.OS === "web") return
    const entry = StatusBar.pushStackEntry({ barStyle: "light-content", animated: true })
    const frame = requestAnimationFrame(() => setBarTurned(true))
    return () => {
      cancelAnimationFrame(frame)
      setBarTurned(false)
      StatusBar.popStackEntry(entry)
    }
  }, [open])
  const shown = open && (Platform.OS !== "android" || barTurned)

  // A browser's keys, while it is open
  useEffect(() => {
    const page = webWindow() as unknown as
      | { addEventListener: (type: "keydown", listener: (event: KeyEvent) => void) => void; removeEventListener: (type: "keydown", listener: (event: KeyEvent) => void) => void }
      | undefined
    if (Platform.OS !== "web" || !open || !page) return
    const keys = (event: KeyEvent) => {
      if (!KEYS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return
      const forward = (event.key === "ArrowRight") !== rtl
      const next = event.key === "Home" ? 0 : event.key === "End" ? total - 1 : forward ? at + 1 : at - 1
      event.preventDefault()
      go(next)
    }
    page.addEventListener("keydown", keys)
    return () => page.removeEventListener("keydown", keys)
  })

  const count = total > 0 ? countLabel(at, total) : ""
  return (
    <Overlay open={shown} onDismiss={close} scrim="transparent" motion="dialog" testID={testID}>
      {(progress, _opening, focus) => (
        <ThemeProvider scheme="dark">
          <Viewer
            images={images}
            at={at}
            go={go}
            count={count}
            close={close}
            closeLabel={closeLabel}
            progress={progress}
            focus={focus}
            viewRef={ref}
            testID={testID}
          />
        </ThemeProvider>
      )}
    </Overlay>
  )
}

type WebDocument = { hasFocus: () => boolean; activeElement: unknown; defaultView?: { focus: () => void } | null }

type KeyEvent = { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; defaultPrevented?: boolean; preventDefault: () => void }

type ViewerProps = {
  images: readonly ImageViewerImage[]
  at: number
  go: (next: number) => void
  count: string
  close: () => void
  closeLabel: string
  progress: Animated.Value
  focus: OverlayFocus
  viewRef: RefObject<ComponentRef<typeof View> | null>
  testID?: string
}

/** The viewer in the dark theme: its background, the pages and the bar */
function Viewer({ images, at, go, count, close, closeLabel, progress, focus, viewRef, testID }: ViewerProps) {
  const theme = useTheme()
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null)
  // A press that kept the focus where it was (a Composer's accessory keeps its field's) leaves a page in a frame without
  // the focus: the frame takes it, and the viewer, for its keys
  useEffect(() => {
    const view = viewRef.current as unknown as { ownerDocument?: WebDocument; contains: (node: unknown) => boolean; focus: (options: object) => void } | null
    const page = view?.ownerDocument
    if (Platform.OS !== "web" || !view || !page || page.hasFocus()) return
    page.defaultView?.focus()
    if (!view.contains(page.activeElement)) view.focus({ preventScroll: true })
  }, [viewRef])
  return (
    <Animated.View
      ref={viewRef}
      role="dialog"
      aria-modal
      accessibilityViewIsModal
      accessibilityLabel={count}
      tabIndex={focus.tabIndex}
      onBlur={focus.onBlur}
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.background, opacity: progress }, focus.style]}
    >
      <View style={styles.stage} onLayout={(event: LayoutChangeEvent) => setStage(event.nativeEvent.layout)}>
        <Pager page={at} onPageChange={go} gap={20} style={styles.stage} testID={testID ? `${testID}-pager` : undefined}>
          {images.map((image, place) => (
            <View key={place} style={styles.page}>
              {/* The ones beside the shown one load ahead; the rest wait */}
              {Math.abs(place - at) <= 1 ? <Picture image={image} stage={stage} label={place === at ? count : undefined} /> : null}
            </View>
          ))}
        </Pager>
      </View>
      <View pointerEvents="box-none" style={styles.bar}>
        <Toolbar background="media">
          <Toolbar.Leading>
            <NavigationButton action="close" mobileMaterial="clear" accessibilityLabel={closeLabel} onPress={close} testID={testID ? `${testID}-close` : undefined} />
          </Toolbar.Leading>
          <Toolbar.Title>
            <Animated.Text accessibilityLiveRegion="polite" aria-live="polite" style={{ fontVariant: ["tabular-nums"] }} testID={testID ? `${testID}-count` : undefined}>
              {count}
            </Animated.Text>
          </Toolbar.Title>
        </Toolbar>
      </View>
    </Animated.View>
  )
}

/** A picture at most at its own size, keeping its shape in the stage; without a size, as large as the stage */
function Picture({ image, stage, label }: { image: ImageViewerImage; stage: { width: number; height: number } | null; label?: string }) {
  const { width, height } = image
  const fitted =
    stage && width && height
      ? (() => {
          const scale = Math.min(stage.width / width, stage.height / height, 1)
          return { width: width * scale, height: height * scale }
        })()
      : styles.fill
  return (
    <Image
      source={image.source}
      resizeMode="contain"
      accessibilityLabel={image.alt ?? label}
      accessibilityIgnoresInvertColors
      accessibilityElementsHidden={label === undefined}
      importantForAccessibility={label === undefined ? "no-hide-descendants" : "auto"}
      style={fitted}
    />
  )
}

const styles = StyleSheet.create({
  stage: { flex: 1 },
  page: { flex: 1, alignItems: "center", justifyContent: "center" },
  fill: { width: "100%", height: "100%" },
  bar: { position: "absolute", top: 0, left: 0, right: 0 },
})
