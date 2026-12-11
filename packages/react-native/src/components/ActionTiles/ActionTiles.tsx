import { type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { useRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { mix, withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { typeStyle } from "../../theme/typography"
import { Badge } from "../Badge/Badge"
import { buttonMetrics, type ButtonColor, type ButtonVariant, type ControlSize } from "../Button/Button"
import { IconDefaultsProvider, type IconProps } from "../Icon/createIcon"
import { IconButton } from "../IconButton/IconButton"
import { Skeleton } from "../Skeleton/Skeleton"
import { Text } from "../Text/Text"

/**
 * What a tile gives its button: the size, the look, the name and the press. A control of your own spreads them, so it
 * stands at the same size and place and is read the same.
 */
export type ActionTileButton = {
  size: ControlSize
  variant: ButtonVariant
  color: ButtonColor
  /** iOS's glass; unset on Android. */
  mobileMaterial?: "glass"
  /**
   * Android: the tile itself is the button, and a control stands in its glyph's place, drawn and not pressed: given the
   * round button whose glyph is 24 (`3xl`, ghost in `primary`, the ink), its box centered on the glyph's and a fill of
   * its own kept to the glyph's 24 disc (a brand's solid mark), so it keeps the tile's 7 over and 4 under as an icon
   * does; the tile takes the press and reads the name.
   */
  glyph?: boolean
  /** The label and the count, as "Message, 3", or the item's own. */
  accessibilityLabel: string
  onPress?: () => void
  disabled?: boolean
  testID?: string
}

export type ActionTile = {
  /** The item's key in the row. */
  key: string
  /** The words under the button, in up to two lines. */
  label: string
  /** The button's icon, an element of `@plexui/react-native/icons` (or another set). On Android the tile's glyph, 24. */
  icon?: ReactElement<IconProps>
  /**
   * A control of your own in the button's place (a brand-tinted button), given the props the tile gives its own:
   * `(button) => <IconButton {...button} icon={<Bolt />} color="accent" variant="solid" />`. On Android, where the tile
   * is the button, `icon` is drawn when there is one; else the control stands in the glyph's place (`button.glyph`).
   */
  control?: (button: ActionTileButton) => ReactNode
  /** A counter at the button's top-trailing edge; read with the label. */
  count?: number
  onPress?: () => void
  disabled?: boolean
  /** Unset: the label, and the count when there is one ("Message, 3"). */
  accessibilityLabel?: string
  /** The button's test id; the label takes `<testID>-label`, the counter `<testID>-count`. */
  testID?: string
}

export type ActionTilesProps = {
  items: ActionTile[]
  /**
   * The actions still loading: each item's place in the tiles' own shape, a placeholder of the platform's (iOS's circle
   * and its label's line, Android's tile), nothing pressed or read. The items give the count. @default false
   */
  loading?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** The shape and measures of a profile's actions, for a screen that sets their place before they come. */
export type ActionTilesMetrics = {
  /** `circle`: iOS's round button with its label under it; `tile`: Android's (Telegram's) tile, its glyph and label inside. */
  shape: "circle" | "tile"
  /** The button's height (iOS's circle, Android's tile). */
  height: number
  /** Its corners: half the circle, the tile's 16. */
  radius: number
  /** Each tile's width on iOS (`--action-tiles-pitch`, closer when more would not fit); 0 on Android, where they share the row. */
  pitch: number
  /** Between tiles sharing the row: Android's 7; 0 on iOS. */
  gap: number
  /** The label under the button on iOS (6); 0 on Android, where it is inside the tile. */
  labelGap: number
  /** The label's line: iOS's Caption 1 (16), Android's 11 bold on 13. */
  labelLine: number
}

/**
 * Telegram's profile actions on Android (ProfileActionsView): tiles 54 tall sharing the row, 7 apart, corners 16, a 24
 * glyph 7 under the top and the 11 bold label's line 3.2 under it, its baseline 43.8 under the tile's top as Telegram's
 * on a phone (its line 4 under the glyph set the baseline 0.8 lower, the owner's). An app's control in the glyph's place
 * shows through a disc of the glyph's 24 (it was 32, which reached 3 from the top and met the label).
 */
const ANDROID_TILE = { height: 54, radius: 16, gap: 7, glyph: 24, glyphTop: 7, labelGap: 3.2, labelLine: 13, controlClip: 24 }

/** The measures of a profile's actions on this platform (ActionTiles' own), as `useActionTilesMetrics` gives them. */
function actionTilesMetrics(theme: Theme): ActionTilesMetrics {
  if (theme.isAndroid) {
    return {
      shape: "tile",
      height: theme.length("--action-tiles-tile-height", ANDROID_TILE.height),
      radius: theme.length("--action-tiles-tile-radius", ANDROID_TILE.radius),
      pitch: 0,
      gap: theme.length("--action-tiles-tile-gap", ANDROID_TILE.gap),
      labelGap: 0,
      labelLine: ANDROID_TILE.labelLine,
    }
  }
  const height = buttonMetrics(theme, "3xl", "round", true).height
  return {
    shape: "circle",
    height,
    radius: height / 2,
    pitch: theme.length("--action-tiles-pitch"),
    gap: 0,
    labelGap: theme.length("--action-tiles-label-gap"),
    labelLine: typeStyle(theme.platform, "caption1").lineHeight,
  }
}

/** The shape and measures of ActionTiles on this platform: a loading screen's placeholders, a header's height. */
export function useActionTilesMetrics(): ActionTilesMetrics {
  return actionTilesMetrics(useTheme())
}

/** The counter and the label's second copy of the words: the button carries both in its name. */
const UNSEEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
  ...(Platform.OS === "web" ? { "aria-hidden": true } : null),
} as object

/** Out of a browser's tab order: React Native Web gives a pressable a tab stop of its own, whatever its `focusable`. */
const NO_TAB = (Platform.OS === "web" ? { tabIndex: -1 } : {}) as object

/**
 * A profile's actions, as a contact card's message, call, video and mail. On iOS 26 a row of round buttons, each with
 * its label under it: the glass `IconButton` at `3xl` (50pt) with no card, the label in Caption 1 medium up to two
 * lines, the tiles together in the middle a pitch apart (`--action-tiles-pitch`, 100), closer when more would not fit,
 * the label `--action-tiles-label-gap` (6) under the button. On Android Telegram's profile actions (ProfileActionsView):
 * tiles sharing the row's width 7 apart (`--action-tiles-tile-gap`), 54 tall (`--action-tiles-tile-height`) with
 * corners of 16 (`--action-tiles-tile-radius`), each the button itself, in the cards' color (white on the page's gray,
 * a lifted gray at night) under the text color: a 24 glyph 7 under its top and the label in 11 bold 4 under it. A
 * counter is the platform's badge at the button's top-trailing edge, `--action-tiles-badge-rise` over its top and
 * `--action-tiles-badge-overhang` past its edge (4 and 8; 2 and 4 on Android). The button alone is read, as "label,
 * count". `loading` draws each place in the same shape; `useActionTilesMetrics` gives the measures.
 */
export function ActionTiles({ items, loading = false, style, testID }: ActionTilesProps) {
  const theme = useTheme()
  const metrics = actionTilesMetrics(theme)
  const look: Look = {
    metrics,
    rise: theme.length("--action-tiles-badge-rise"),
    overhang: theme.length("--action-tiles-badge-overhang"),
    ink: theme.isAndroid ? theme.material.onSurface : theme.colors.text,
    // Material's disabled text, the on-surface color at 38%; iOS's secondary label
    quiet: theme.isAndroid ? withAlpha(theme.material.onSurface, 0.38) : theme.colors.labelSecondary,
    fill: theme.colors.groupedSurface,
    // Pressed: the text color's 10% state layer over the tile
    pressed: mix(theme.material.onSurface, theme.colors.groupedSurface, 0.1),
    // An app's control in an Android tile's glyph: the round button whose glyph is 24 (3xl, 48), centered on the glyph
    controlBox: buttonMetrics(theme, "3xl", "round", true).height,
  }
  const tile = metrics.shape === "tile"
  return (
    <View
      testID={testID}
      aria-busy={loading || undefined}
      style={[styles.row, tile ? { gap: metrics.gap, alignItems: "stretch" } : null, style]}
    >
      {items.map((item) =>
        loading ? (
          <Placeholder key={item.key} metrics={metrics} />
        ) : tile ? (
          <AndroidTile key={item.key} item={item} look={look} />
        ) : (
          <Tile key={item.key} item={item} look={look} />
        ),
      )}
    </View>
  )
}

type Look = { metrics: ActionTilesMetrics; rise: number; overhang: number; ink: string; quiet: string; fill: string; pressed: string; controlBox: number }

/** The name read for the button: the item's own, or its label and the count ("Message, 3"). */
function nameOf(item: ActionTile) {
  const counted = item.count != null && item.count > 0
  return item.accessibilityLabel ?? (counted ? `${item.label}, ${item.count}` : item.label)
}

/** The counter past the button's top-trailing edge: a phone turns `end` over itself, a browser by the CSS direction. */
function Counter({ item, look, rtl }: { item: ActionTile; look: Look; rtl: boolean }) {
  if (item.count == null || item.count <= 0) return null
  const trailing = Platform.OS !== "web" ? { end: -look.overhang } : rtl ? { left: -look.overhang } : { right: -look.overhang }
  return (
    <View {...UNSEEN} pointerEvents="none" testID={item.testID ? `${item.testID}-count` : undefined} style={[styles.badge, { top: -look.rise }, trailing]}>
      <Badge variant="counter">{String(item.count)}</Badge>
    </View>
  )
}

/** Each tile a pitch wide, closer when more would not fit; a pitch of 0 shares the row's width. */
function pitched(metrics: ActionTilesMetrics): ViewStyle {
  return metrics.pitch > 0 ? { flexBasis: metrics.pitch, flexShrink: 1 } : styles.shared
}

/** iOS: the round glass button, its label under it. */
function Tile({ item, look }: { item: ActionTile; look: Look }) {
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const { metrics } = look
  const button: ActionTileButton = {
    size: "3xl",
    variant: "soft",
    color: "primary",
    mobileMaterial: "glass",
    accessibilityLabel: nameOf(item),
    onPress: item.onPress,
    disabled: item.disabled,
    testID: item.testID,
  }
  // The tile's own button, or one of the app's given its props
  const own = item.control ? item.control(button) : item.icon ? <IconButton {...button} icon={item.icon} /> : null
  return (
    // Each tile a pitch wide, all of them closer when they would not fit (no narrower than the button); a pitch of 0
    // shares the row's width
    <View style={[styles.tile, pitched(metrics), { minWidth: metrics.height }]}>
      <View ref={ref} style={{ width: metrics.height, height: metrics.height }}>
        {own}
        <Counter item={item} look={look} rtl={rtl} />
      </View>
      {/* The label takes a press too; the button carries its words for assistive technologies */}
      <Pressable
        {...UNSEEN}
        {...NO_TAB}
        accessible={false}
        focusable={false}
        disabled={item.disabled}
        onPress={item.onPress}
        testID={item.testID ? `${item.testID}-label` : undefined}
        style={[styles.label, { marginTop: metrics.labelGap }]}
      >
        <Text variant="caption1" weight="medium" numberOfLines={2} style={[styles.words, { color: item.disabled ? look.quiet : look.ink }]}>
          {item.label}
        </Text>
      </Pressable>
    </View>
  )
}

/** Android: Telegram's tile, the button itself, its glyph and label inside. */
function AndroidTile({ item, look }: { item: ActionTile; look: Look }) {
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const { metrics } = look
  const name = nameOf(item)
  const color = item.disabled ? look.quiet : look.ink
  // The glyph: the item's icon, or the app's control standing in its place, drawn and not pressed
  // An app's control: the round button whose glyph is 24, its box centered on the glyph's
  const control = item.control
    ? item.control({
        size: "3xl",
        variant: "ghost",
        // The text color's ghost: the glyph in the ink, as the tile's own icon
        color: "primary",
        glyph: true,
        accessibilityLabel: name,
        // Drawn only: no press, no name, no role and no tab stop of its own, the tile has them (on the web no button
        // inside the tile's button)
        ...({ accessible: false, focusable: false, accessibilityRole: "none", ...NO_TAB } as object),
      })
    : null
  // Its fill, if it draws one (a brand's solid mark), kept to the glyph's 24 disc, clear of the label and the tile's
  // edge as the tile's own icon
  const clip = ANDROID_TILE.controlClip
  const inClip = (clip - look.controlBox) / 2
  const glyph =
    item.icon ??
    (control != null ? (
      <View style={[styles.controlClip, { width: clip, height: clip, borderRadius: clip / 2, left: (ANDROID_TILE.glyph - clip) / 2, top: (ANDROID_TILE.glyph - clip) / 2 }]}>
        <View style={[styles.control, { width: look.controlBox, height: look.controlBox, left: inClip, top: inClip }]}>{control}</View>
      </View>
    ) : null)
  return (
    <View ref={ref} style={styles.shared}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={item.disabled ? { disabled: true } : undefined}
        disabled={item.disabled}
        onPress={item.onPress}
        testID={item.testID}
        style={({ pressed }) => [
          styles.androidTile,
          // At least its 54, growing with a larger text size: the label's line 6 over its foot
          { minHeight: metrics.height, borderRadius: metrics.radius, backgroundColor: pressed && !item.disabled ? look.pressed : look.fill },
        ]}
      >
        <View {...UNSEEN} pointerEvents="none" style={[styles.glyph, { marginTop: ANDROID_TILE.glyphTop, opacity: item.disabled ? 0.38 : 1 }]}>
          <IconDefaultsProvider size={ANDROID_TILE.glyph} color={look.ink}>
            {glyph}
          </IconDefaultsProvider>
        </View>
        <Text
          {...UNSEEN}
          variant="caption2"
          weight="medium"
          numberOfLines={1}
          testID={item.testID ? `${item.testID}-label` : undefined}
          style={[styles.words, styles.androidWords, { marginTop: ANDROID_TILE.labelGap, lineHeight: metrics.labelLine, color }]}
        >
          {item.label}
        </Text>
      </Pressable>
      <Counter item={item} look={look} rtl={rtl} />
    </View>
  )
}

/**
 * A loading action's place in the tiles' shape: iOS's circle over its label's line (a bar in the middle of a box the
 * label's full line at the theme's text size, so the row stands as tall as it will loaded with labels of a line; one
 * that wraps to two lines grows it then, its words not known while loading), Android's tile, as tall as a loaded one at the text size.
 */
function Placeholder({ metrics }: { metrics: ActionTilesMetrics }) {
  // The label's line as the label sets it at the theme's text size, larger or smaller (Text's scaledText)
  const theme = useTheme()
  const line = theme.textScale === 1 ? metrics.labelLine : theme.textSize(metrics.labelLine)
  const growth = line - metrics.labelLine
  if (metrics.shape === "tile") {
    return (
      <View style={styles.shared}>
        {/* As a loaded tile: at least its height, Telegram's 54 with the label's line, grown or shrunk, past it */}
        <Skeleton height={Math.max(metrics.height, ANDROID_TILE.height + growth)} style={{ borderRadius: metrics.radius }} />
      </View>
    )
  }
  return (
    <View style={[styles.tile, pitched(metrics), { minWidth: metrics.height }]}>
      <Skeleton circle width={metrics.height} height={metrics.height} />
      <View style={{ marginTop: metrics.labelGap, height: line, justifyContent: "center" }}>
        <Skeleton width={metrics.height} height={line * 0.6} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", alignItems: "flex-start" },
  tile: { alignItems: "center" },
  shared: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  badge: { position: "absolute" },
  label: { alignSelf: "stretch", paddingHorizontal: 2 },
  words: { textAlign: "center" },
  androidTile: { flexGrow: 1, alignItems: "center", paddingBottom: ANDROID_TILE.height - ANDROID_TILE.glyphTop - ANDROID_TILE.glyph - ANDROID_TILE.labelGap - ANDROID_TILE.labelLine },
  control: { position: "absolute", alignItems: "center", justifyContent: "center" },
  controlClip: { position: "absolute", overflow: "hidden" },
  glyph: { width: ANDROID_TILE.glyph, height: ANDROID_TILE.glyph, alignItems: "center", justifyContent: "center", overflow: "visible" },
  // Telegram's label reaches 1 from each side of its tile
  androidWords: { alignSelf: "stretch", paddingHorizontal: 1 },
})
