import { useCallback, useRef, type ComponentRef, type Ref } from "react"
import { Platform, ScrollView, type ScrollViewProps } from "react-native"
import { decelerationOf, useElasticScroll } from "../../internal/elasticScroll"

export type ElasticScrollViewProps = ScrollViewProps & {
  ref?: Ref<ComponentRef<typeof ScrollView>>
}

/**
 * A ScrollView that moves in a browser as UIScrollView does, as the kit's own scrolls do (a Toolbar.Row of chips, an
 * AvatarStrip): a mouse drags the content and, let go, it glides on and slows at UIScrollView's rate (0.998 a
 * millisecond); past an end it stretches on a rubber band and comes back on a spring in about half a second, when a
 * drag pulls it, a glide runs into the end, or a trackpad or a wheel presses on it. The click a drag ends with presses
 * nothing, and pressure at an end stays with the scroll (no page scroll, no browser back). Inside its ends a wheel and
 * a trackpad scroll it as the browser does, their own momentum kept. Content that fits along the scroll does not
 * move, by the mouse, a wheel or a finger, as UIScrollView's: `alwaysBounceHorizontal` or `alwaysBounceVertical`
 * (false here, on every platform) lets it stretch. It rests where ScrollView's props say, under the mouse, a wheel, a
 * trackpad and a finger alike (a finger drags a scroll with stops or pages as the mouse does): `pagingEnabled` on the next page past a third of one or a flick (one page a swipe, the inertia
 * eaten), `snapToInterval` (with `snapToAlignment`) and `snapToOffsets` on the stop nearest where the glide would end at
 * `decelerationRate`, or the next past a flick (`disableIntervalMomentum`: the next from where it is let go). On a phone
 * it is React Native's ScrollView, which moves so already. Takes every ScrollView prop and ref.
 */
export function ElasticScrollView({ ref, horizontal, scrollEnabled, alwaysBounceHorizontal = false, alwaysBounceVertical = false, ...rest }: ElasticScrollViewProps) {
  const own = useRef<ComponentRef<typeof ScrollView>>(null)
  const setRef = useCallback(
    (node: ComponentRef<typeof ScrollView> | null) => {
      own.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) (ref as { current: ComponentRef<typeof ScrollView> | null }).current = node
    },
    [ref],
  )
  const { pagingEnabled, snapToInterval, snapToOffsets, snapToAlignment, disableIntervalMomentum, decelerationRate } = rest
  useElasticScroll(own, {
    horizontal: horizontal === true,
    enabled: scrollEnabled !== false,
    alwaysBounce: horizontal === true ? alwaysBounceHorizontal : alwaysBounceVertical,
    stops: {
      paging: pagingEnabled === true,
      interval: snapToInterval,
      offsets: snapToOffsets,
      alignment: snapToAlignment,
      momentum: disableIntervalMomentum !== true,
      deceleration: decelerationOf(decelerationRate),
    },
  })
  return (
    <ScrollView
      ref={setRef}
      horizontal={horizontal}
      scrollEnabled={scrollEnabled}
      alwaysBounceHorizontal={alwaysBounceHorizontal}
      alwaysBounceVertical={alwaysBounceVertical}
      {...rest}
      // Stops of its own go before pages, as on a phone: in a browser react-native-web's snap for paging would fight them
      pagingEnabled={Platform.OS === "web" && (snapToInterval != null || (snapToOffsets?.length ?? 0) > 0) ? false : pagingEnabled}
    />
  )
}
