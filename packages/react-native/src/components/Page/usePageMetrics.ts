import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useTheme } from "../../theme/ThemeProvider"
import { useBottomActionsMetrics } from "../BottomActions/BottomActions"
import { useTabBarMetrics, type TabBarMetricsOptions } from "../TabBar/TabBar"

/** How a phone screen of an app's own lays its blocks out: `usePageMetrics`. */
export type PageMetrics = {
  /** From the screen's sides to a card's, a list's or a field's. */
  gutter: number
  /**
   * From the screen's sides to the section cards of a screen of lists (a settings screen): Android Telegram's 12
   * (`--page-list-gutter-android`), its footers 12 beyond them; iOS the gutter, where an inset grouped list stands.
   */
  listGutter: number
  /** From a bar's bottom to the first block. */
  contentTop: number
  /**
   * From a compact bar's bottom to a screen's first heading (its title's line box) when the content scrolls under the
   * bar: deeper than `contentTop`, so the heading stands clear of the bar's soft edge.
   */
  headingTop: number
  /** From a bar's bottom (or the page's top) to an IntroHeader that opens with its symbol: the symbol's box. */
  introTop: number
  /** From an IntroHeader's bottom to the content under it (a field, a list). */
  introEnd: number
  /**
   * Between blocks of words outside any card (a heading and its words), one after another or after a card: on iOS a
   * section's gap, on Android Telegram's between its info texts, wider than a gap between cards, which their fills hold
   * apart.
   */
  textBlockGap: number
  /** After the last block: over nothing, or over what stands at the screen's bottom (a tab bar, floating actions). */
  contentEnd: number
  /** From the screen's bottom edge to the content's end: what stands there (or the safe area) and `contentEnd` over it. */
  bottom: number
  /** Between the tab bar's top (or the safe area) and a control floating over it. */
  floatGap: number
  /** From the screen's bottom edge to a floating control's bottom: the tab bar's top (or the safe area) and `floatGap`. */
  floatBottom: number
  /** From the screen's end edge to a floating control's end (a floating action button). */
  floatSide: number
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
 * Material's compact margin); `listGutter` a screen of lists' cards, Android `--page-list-gutter-android` (12, Telegram's
 * settings cards), iOS the gutter; `contentTop` iOS `--page-content-padding-top` (16) and Android
 * `--page-content-padding-top-android` (4: Telegram's first card 4 under its bar, 9 under the bar's circles); `headingTop`
 * iOS `--page-heading-top` (16, a screen's first heading under a compact bar, 26 under its buttons) and Android
 * `--page-heading-top-android` (21, as far under the glass bar's circles, its foot 5); `introTop` iOS `--page-intro-top`
 * (8, an IntroHeader's symbol's drawing about 24 under the bar's buttons) and Android `--page-intro-top-android` (13, as
 * far under the circles) and `introEnd` `--page-intro-end` (24, the content under the header); `textBlockGap` iOS
 * `--page-text-block-gap` (a section's gap, `--field-group-gap`, 35) and Android `--page-text-block-gap-android` (27:
 * Telegram's TextInfoPrivacyCell, 17 under its words and 10 over the next's; a teammate's);
 * `contentEnd` over nothing
 * `--page-content-padding-bottom` (48), over a tab bar or floating actions iOS `--page-bar-soft-bottom-reach` (34,
 * where a bottom bar's soft edge starts) and Android `--page-content-end-android` (16); `floatGap` the tab bar's
 * (`useTabBarMetrics`) and `floatSide` iOS `--page-float-side` (the gutter) and Android `--page-float-side-android`
 * (20, Telegram's floating button: FragmentFloatingButton, 20 from the end and 14 over the bottom tabs). `bottom` and
 * `floatBottom` add what stands at the screen's bottom: a scroll's `paddingBottom` when it runs under it, a floating
 * control's `bottom`.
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
  const gutter = android ? theme.length("--page-gutter-android", 16) : theme.length("--page-gutter", 16)
  return {
    gutter,
    listGutter: android ? theme.length("--page-list-gutter-android", 12) : theme.length("--page-gutter", 16),
    contentTop: android ? theme.length("--page-content-padding-top-android", 4) : theme.length("--page-content-padding-top", 16),
    // On Android as far under the bar's circles as iOS's under its buttons (its bar's foot 5, iOS's 10)
    headingTop: android ? theme.length("--page-heading-top-android", 21) : theme.length("--page-heading-top", 16),
    introTop: android ? theme.length("--page-intro-top-android", 13) : theme.length("--page-intro-top", 8),
    introEnd: theme.length("--page-intro-end", 24),
    textBlockGap: android ? theme.length("--page-text-block-gap-android", 27) : theme.length("--page-text-block-gap", theme.length("--field-group-gap", 35)),
    contentEnd,
    bottom: (under ?? Math.max(0, insets.bottom)) + contentEnd,
    floatGap: tab.floatGap,
    floatBottom: base + tab.floatGap,
    floatSide: android ? theme.length("--page-float-side-android", 20) : theme.length("--page-float-side", gutter),
  }
}
