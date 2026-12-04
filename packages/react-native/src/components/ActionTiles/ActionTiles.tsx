import { useMemo, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { useRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { mix, withAlpha } from "../../theme/material"
import { ThemeProvider, useTheme } from "../../theme/ThemeProvider"
import type { BrandTheme } from "../../theme/types"
import { Badge } from "../Badge/Badge"
import { buttonMetrics, type ButtonColor, type ButtonVariant, type ControlSize } from "../Button/Button"
import type { IconProps } from "../Icon/createIcon"
import { IconButton } from "../IconButton/IconButton"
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
  /** The button's icon, an element of `@plexui/react-native/icons` (or another set). */
  icon?: ReactElement<IconProps>
  /**
   * A control of your own in the button's place (a brand-tinted button), given the props the tile gives its own:
   * `(button) => <IconButton {...button} icon={<Bolt />} color="accent" variant="solid" />`.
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
  style?: StyleProp<ViewStyle>
  testID?: string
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
 * A profile's actions, as a contact card's message, call, video and mail: a row of round buttons, each with its label
 * under it. On iOS 26 the glass `IconButton` at `3xl` (50pt) with no card, the label in Caption 1 medium up to two
 * lines, the tiles together in the middle a pitch apart (`--action-tiles-pitch`, 100), closer when more would not fit;
 * on Android Material's tonal icon button, 48dp in `secondaryContainer` under `onSecondaryContainer`, the label in
 * labelMedium, the row sharing its width. The label sits `--action-tiles-label-gap` under the button (6, 8 on Android)
 * and takes a press too; a counter is the platform's badge at the button's top-trailing edge,
 * `--action-tiles-badge-rise` over its top and `--action-tiles-badge-overhang` past its edge (4 and 8; 2 and 4 on
 * Android). The button alone is read, as "label, count".
 */
export function ActionTiles({ items, style, testID }: ActionTilesProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const m = theme.material
  // Material's tonal icon button: the kit's soft secondary button in secondaryContainer under onSecondaryContainer,
  // pressed with its 10% state layer
  const tonal = useMemo<BrandTheme | null>(
    () =>
      android
        ? {
            tokens: {
              "--color-background-secondary-soft": m.secondaryContainer,
              "--color-background-secondary-soft-active": mix(m.onSecondaryContainer, m.secondaryContainer, 0.1),
              "--color-text-secondary-soft": m.onSecondaryContainer,
            },
          }
        : null,
    [android, m.secondaryContainer, m.onSecondaryContainer],
  )
  const look = {
    pitch: theme.length("--action-tiles-pitch"),
    gap: theme.length("--action-tiles-label-gap"),
    rise: theme.length("--action-tiles-badge-rise"),
    overhang: theme.length("--action-tiles-badge-overhang"),
    size: buttonMetrics(theme, "3xl", "round", true).height,
    ink: android ? m.onSurface : theme.colors.text,
    // Material's disabled text, the on-surface color at 38%; iOS's secondary label
    quiet: android ? withAlpha(m.onSurface, 0.38) : theme.colors.labelSecondary,
  }
  return (
    <View testID={testID} style={[styles.row, style]}>
      {items.map((item) => (
        <Tile key={item.key} item={item} look={look} android={android} tonal={tonal} />
      ))}
    </View>
  )
}

type Look = { pitch: number; gap: number; rise: number; overhang: number; size: number; ink: string; quiet: string }

function Tile({ item, look, android, tonal }: { item: ActionTile; look: Look; android: boolean; tonal: BrandTheme | null }) {
  const counted = item.count != null && item.count > 0
  // The counter past the button's trailing edge: a phone turns `end` over itself, a browser by the CSS direction
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const trailing = Platform.OS !== "web" ? { end: -look.overhang } : rtl ? { left: -look.overhang } : { right: -look.overhang }
  const name = item.accessibilityLabel ?? (counted ? `${item.label}, ${item.count}` : item.label)
  const button: ActionTileButton = {
    size: "3xl",
    variant: "soft",
    color: android ? "secondary" : "primary",
    ...(android ? null : { mobileMaterial: "glass" as const }),
    accessibilityLabel: name,
    onPress: item.onPress,
    disabled: item.disabled,
    testID: item.testID,
  }
  // The tile's own button, or one of the app's given its props: either in Android's tonal colors, which a control that
  // keeps the given look takes too and one of its own (an accent, a solid fill) does not read
  const own = item.control ? item.control(button) : item.icon ? <IconButton {...button} icon={item.icon} /> : null
  const face = tonal && own != null ? <ThemeProvider brand={tonal}>{own}</ThemeProvider> : own
  return (
    // Each tile a pitch wide, all of them closer when they would not fit (no narrower than the button); on Android
    // (a pitch of 0) the row's width shared
    <View style={[styles.tile, look.pitch > 0 ? { flexBasis: look.pitch, flexShrink: 1 } : styles.shared, { minWidth: look.size }]}>
      <View ref={ref} style={{ width: look.size, height: look.size }}>
        {face}
        {counted ? (
          <View
            {...UNSEEN}
            pointerEvents="none"
            testID={item.testID ? `${item.testID}-count` : undefined}
            style={[styles.badge, { top: -look.rise }, trailing]}
          >
            <Badge variant="counter">{String(item.count)}</Badge>
          </View>
        ) : null}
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
        style={[styles.label, { marginTop: look.gap }]}
      >
        <Text variant="caption1" weight="medium" numberOfLines={2} style={[styles.words, { color: item.disabled ? look.quiet : look.ink }]}>
          {item.label}
        </Text>
      </Pressable>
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
})
