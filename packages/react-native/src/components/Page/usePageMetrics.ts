import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useTheme } from "../../theme/ThemeProvider"
import { useBottomActionsMetrics } from "../BottomActions/BottomActions"
import { useTabBarMetrics, type TabBarMetricsOptions } from "../TabBar/TabBar"

/** How a phone screen of an app's own lays its blocks out: `usePageMetrics`. */
export type PageMetrics = {
  /** From the screen's sides to a card's, a list's or a field's. */
  gutter: number
  /** From a bar's bottom to the first block. */
  contentTop: number
  /** After the last block: over nothing, or over what stands at the screen's bottom (a tab bar, floating actions). */
  contentEnd: number
  /** From the screen's bottom edge to the content's end: what stands there (or the safe area) and `contentEnd` over it. */
  bottom: number
  /** Between the tab bar's top (or the safe area) and a control floating over it. */
  floatGap: number
  /** From the screen's bottom edge to a floating control's bottom: the tab bar's top (or the safe area) and `floatGap`. */
  floatBottom: number
}

export type PageMetricsOptions = {
  /** The screen stands over a TabBar: `true`, or the bar's own `safeArea`, `minimized` and `accessory`. */
  tabBar?: boolean | TabBarMetricsOptions
  /** How many floating BottomActions stand over the content (they win over a tab bar). */
  actions?: number
}

/**
 * Where a screen of an app's own stands its blocks, by the kit's page tokens (the web Page's), each a brand can set:
 * `gutter` iOS `--page-gutter` (16, 20 from 414pt, iOS's layout margin) and Android `--page-gutter-android` (16,
 * Material's compact margin); `contentTop` `--page-content-padding-top` (16); `contentEnd` over nothing
 * `--page-content-padding-bottom` (48), over a tab bar or floating actions iOS `--page-bar-soft-bottom-reach` (34,
 * where a bottom bar's soft edge starts) and Android `--page-content-end-android` (16); `floatGap` the tab bar's
 * (`useTabBarMetrics`). `bottom` and `floatBottom` add what stands at the screen's bottom: a scroll's
 * `paddingBottom` when it runs under it, a floating control's `bottom`.
 */
export function usePageMetrics({ tabBar, actions }: PageMetricsOptions = {}): PageMetrics {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const tab = useTabBarMetrics(typeof tabBar === "object" ? tabBar : undefined)
  const floating = useBottomActionsMetrics({ count: Math.max(1, actions ?? 1) })
  const android = theme.isAndroid
  // What stands at the screen's bottom: the actions, else the tab bar, else nothing over the safe area
  const under = actions != null && actions > 0 ? floating.top : tabBar ? tab.top : null
  const contentEnd =
    under == null
      ? theme.length("--page-content-padding-bottom", 48)
      : android
        ? theme.length("--page-content-end-android", 16)
        : theme.length("--page-bar-soft-bottom-reach", 34)
  const base = tabBar ? tab.top : Math.max(0, insets.bottom)
  return {
    gutter: android ? theme.length("--page-gutter-android", 16) : theme.length("--page-gutter", 16),
    contentTop: theme.length("--page-content-padding-top", 16),
    contentEnd,
    bottom: (under ?? Math.max(0, insets.bottom)) + contentEnd,
    floatGap: tab.floatGap,
    floatBottom: base + tab.floatGap,
  }
}
