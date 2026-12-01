import { useCallback, useRef, type ComponentRef, type Ref } from "react"
import { ScrollView, type ScrollViewProps } from "react-native"
import { useElasticScroll } from "../../internal/elasticScroll"

export type ElasticScrollViewProps = ScrollViewProps & {
  ref?: Ref<ComponentRef<typeof ScrollView>>
}

/**
 * A ScrollView that moves in a browser as UIScrollView does, as the kit's own scrolls do (a Toolbar.Row of chips, an
 * AvatarStrip): a mouse drags the content and, let go, it glides on and slows at UIScrollView's rate (0.998 a
 * millisecond); past an end it stretches on a rubber band and comes back on a spring in about half a second, when a
 * drag pulls it, a glide runs into the end, or a trackpad or a wheel presses on it. The click a drag ends with presses
 * nothing, and pressure at an end stays with the scroll (no page scroll, no browser back). On a phone it is React
 * Native's ScrollView, which moves so already. Takes every ScrollView prop and ref.
 */
export function ElasticScrollView({ ref, horizontal, scrollEnabled, ...rest }: ElasticScrollViewProps) {
  const own = useRef<ComponentRef<typeof ScrollView>>(null)
  const setRef = useCallback(
    (node: ComponentRef<typeof ScrollView> | null) => {
      own.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) (ref as { current: ComponentRef<typeof ScrollView> | null }).current = node
    },
    [ref],
  )
  useElasticScroll(own, { horizontal: horizontal === true, enabled: scrollEnabled !== false })
  return <ScrollView ref={setRef} horizontal={horizontal} scrollEnabled={scrollEnabled} {...rest} />
}
