import { isValidElement, useEffect, useState, type ReactElement } from "react"
import { Animated, Easing, Image, PixelRatio, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { SelectionColor, Theme } from "../../theme/types"
import { radioKeys, type RadioGroupContext } from "../RadioGroup/RadioGroup"
import { androidSwitchOff, selectionColor } from "../Switch/Switch"
import { Text } from "../Text/Text"

export type PictureChoiceOption<T extends string = string> = {
  value: T
  /** Its name, under the picture on one line. */
  label: string
  /** The picture: an image (an app's icon), or a view of the app's own that fills the picture's box. */
  picture: ImageSourcePropType | ReactElement
  /** A thin ring round a picture whose edge is light, on iOS (Telegram's on its white icons). */
  bordered?: boolean
  disabled?: boolean
  testID?: string
}

export type PictureChoiceProps<T extends string = string> = {
  options: PictureChoiceOption<T>[]
  value?: T
  defaultValue?: T
  onChange?: (value: T) => void
  /** The chosen picture's ring and name: the ThemeProvider's `selectionColor` unless set. */
  color?: SelectionColor
  "aria-label"?: string
  disabled?: boolean
  /** Test id of the choice; its options are testID-<value>, unless they carry their own. */
  testID?: string
  style?: StyleProp<ViewStyle>
}

// Telegram's app icons, each platform's own (ThemeSettingsAppIconItem on iOS, AppIconsSelectorCell on Android)
// iOS: a grid of 4 across (5 on a tablet), each cell 74 by 102 at the picture's 63, 8 from the sides, 2 over the first
// row and 10 under the last; the picture 13 under the cell's top, its name 5 under it
const IOS = { cellExtra: 11, cellRoom: 39, top: 13, nameGap: 5, side: 8, over: 2, under: 10, columns: 4, wideColumns: 5, wideColumnGap: 8 }
// Android: a row that scrolls, 18 from the sides and 24 between, 12 over and under; the picture a circle in its tile,
// the name 4 under it. A row that fits spreads across the width, as Telegram's four icons
const ANDROID = { side: 18, gap: 24, padding: 12, nameGap: 4 }
// A picture's corners in proportion to its size, as an app icon's: Telegram's 15 at 63 on iOS, its tile's 18 at 58
const CORNER = { ios: 15 / 63, android: 18 / 58 }
const NAME = { ios: { fontSize: 12, lineHeight: 16 }, android: { fontSize: 13, lineHeight: 16 } }

function lengths(theme: Theme) {
  const size = theme.length("--picture-choice-size", theme.isAndroid ? 58 : 63)
  const picture = theme.length("--picture-choice-picture-size", theme.isAndroid ? 42 : size)
  const own = theme.length("--picture-choice-radius", Number.NaN)
  const radius = Number.isNaN(own) ? size * (theme.isAndroid ? CORNER.android : CORNER.ios) : own
  return { size, picture, radius }
}

/** The lightness of a `#rgb`, `#rrggbb` or `rgb()` color, 0–1; undefined for another form. */
function lightness(color: string): number | undefined {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color.trim())
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color.trim())
  const channels = hex
    ? (hex[1].length === 3 ? hex[1].split("").map((c) => c + c) : (hex[1].match(/../g) ?? [])).map((c) => parseInt(c, 16))
    : rgb
      ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
      : undefined
  return channels ? Math.min(...channels) / 255 : undefined
}

/**
 * The ring's color: the selection color, a gray where it is white or nearly (the primary at night), which a light
 * picture's edge would swallow (Telegram's #999999 in place of a white accent).
 */
function ringColor(theme: Theme, color?: SelectionColor) {
  const ring = selectionColor(theme, color)
  return (lightness(ring) ?? 0) > 0.9 ? "#999999" : ring
}

function Picture({ picture, size, radius }: { picture: PictureChoiceOption["picture"]; size: number; radius: number }) {
  const box = { width: size, height: size, borderRadius: radius, borderCurve: "continuous" as const, overflow: "hidden" as const }
  return isValidElement(picture) ? (
    <View style={box}>
      <View style={StyleSheet.absoluteFill}>{picture}</View>
    </View>
  ) : (
    <Image source={picture as ImageSourcePropType} style={box} resizeMode="cover" accessibilityIgnoresInvertColors />
  )
}

/**
 * A choice of one picture among several, an app's icons: on iOS a grid of rounded pictures with their names under them,
 * a ring on the chosen one in the selection color and its name medium; on Android a row of round pictures in their
 * tiles, the chosen tile ringed and its name in the selection color (Telegram's App Icon on each).
 */
export function PictureChoice<T extends string = string>({ options, value: valueProp, defaultValue, onChange, color, "aria-label": ariaLabel, disabled, testID, style }: PictureChoiceProps<T>) {
  const theme = useTheme()
  const [own, setOwn] = useState(defaultValue)
  const value = valueProp ?? own
  const choose = (next: T) => {
    if (valueProp === undefined) setOwn(next)
    if (next !== value) onChange?.(next)
  }
  // On the web the options rove as a radio group's: one in the Tab order, the arrows move and choose, Space chooses
  const [registry] = useState<RadioGroupContext["items"]>(() => new Map())
  // A chosen value no enabled option has (one taken away, or turned off) leaves every enabled option in the Tab order,
  // as while none is chosen, so the keyboard still reaches the group (Codex on 0.198.2)
  const reachable = options.some((option) => option.value === value && !disabled && !option.disabled)
  const roving: RadioGroupContext = { value: reachable ? value : undefined, select: (next) => choose(next as T), disabled: !!disabled, items: registry }
  const item = (option: PictureChoiceOption<T>) => {
    const selected = option.value === value
    const off = !!disabled || !!option.disabled
    return {
      option,
      selected,
      off,
      id: option.testID ?? (testID ? `${testID}-${option.value}` : undefined),
      press: () => choose(option.value),
      keys: radioKeys(roving, option.value, off, selected),
    }
  }
  const items = options.map(item)
  const group = { accessibilityRole: "radiogroup" as const, accessibilityLabel: ariaLabel, "aria-label": ariaLabel, testID }
  return theme.isAndroid ? <AndroidRow items={items} theme={theme} color={color} group={group} style={style} /> : <IosGrid items={items} theme={theme} color={color} group={group} style={style} />
}

type Item<T extends string> = { option: PictureChoiceOption<T>; selected: boolean; off: boolean; id: string | undefined; press: () => void; keys: ReturnType<typeof radioKeys> }
type Group = { accessibilityRole: "radiogroup"; accessibilityLabel: string | undefined; "aria-label": string | undefined; testID: string | undefined }
type LayoutProps<T extends string> = { items: Item<T>[]; theme: Theme; color?: SelectionColor; group: Group; style?: StyleProp<ViewStyle> }

function IosGrid<T extends string>({ items, theme, color, group, style }: LayoutProps<T>) {
  const { size, radius } = lengths(theme)
  const window = useWindowDimensions()
  const columns = window.width >= 768 ? IOS.wideColumns : IOS.columns
  const cell = { width: size + IOS.cellExtra, height: size + IOS.cellRoom }
  const ring = ringColor(theme, color)
  const rows: Item<T>[][] = []
  for (let index = 0; index < items.length; index += columns) rows.push(items.slice(index, index + columns))
  return (
    <View {...group} style={[{ paddingTop: IOS.over, paddingBottom: IOS.under, paddingHorizontal: IOS.side }, style]}>
      {rows.map((row, index) => (
        // The cells spread across the width, a last row short of them keeping its columns
        <View key={index} style={styles.row}>
          {row.map(({ option, selected, off, id, press, keys }) => (
            <Pressable
              key={option.value}
              {...keys}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected, disabled: off }}
              aria-checked={selected}
              disabled={off}
              onPress={press}
              testID={id}
              style={[cell, styles.iosCell, { paddingTop: IOS.top }, off ? styles.off : null]}
            >
              <View>
                <Picture picture={option.picture} size={size} radius={radius} />
                {selected || option.bordered ? (
                  // On the picture's edge: 2 less a pixel in the selection color, a light picture's 1 less a pixel in
                  // the disclosure's gray at 40%
                  <View
                    pointerEvents="none"
                    testID={id ? `${id}-ring` : undefined}
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        borderRadius: radius,
                        borderCurve: "continuous",
                        borderWidth: selected ? 2 - StyleSheet.hairlineWidth : Math.max(StyleSheet.hairlineWidth, 1 - StyleSheet.hairlineWidth),
                        borderColor: selected ? ring : withAlpha(theme.colors.labelTertiary, 0.4),
                      },
                    ]}
                  />
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                weight={selected ? "medium" : "regular"}
                color={selected ? ring : undefined}
                align="center"
                style={[NAME.ios, { marginTop: IOS.nameGap, width: cell.width + 8 }]}
              >
                {option.label}
              </Text>
            </Pressable>
          ))}
          {Array.from({ length: columns - row.length }, (_, gap) => (
            <View key={`gap-${gap}`} style={{ width: cell.width }} />
          ))}
        </View>
      ))}
    </View>
  )
}

function AndroidRow<T extends string>({ items, theme, color, group, style }: LayoutProps<T>) {
  const { size, picture, radius } = lengths(theme)
  // The scroll view's own width and each option's (a long name widens its option past the tile)
  const [viewport, setViewport] = useState(0)
  const [widths, setWidths] = useState<Record<string, number>>({})
  // A width within a point of the one kept is kept: the layout rounds an option's width to the pixels it lands on, which
  // the gap moves, and a gap from the new width would move it back, round and round (Codex on 0.198.2)
  const onWidth = (value: string, width: number) => setWidths((was) => (was[value] != null && Math.abs(was[value] - width) < 1 ? was : { ...was, [value]: width }))
  // Spread across the width where they fit at Telegram's gap, else 24 apart and scrolled
  const count = items.length
  const measured = items.every(({ option }) => widths[option.value] != null)
  const total = items.reduce((sum, { option }) => sum + (widths[option.value] ?? size), 0)
  const fits = viewport > 0 && measured && count > 1 && ANDROID.side * 2 + total + ANDROID.gap * (count - 1) <= viewport
  const gap = fits ? (viewport - ANDROID.side * 2 - total) / (count - 1) : ANDROID.gap
  return (
    <View {...group} style={style}>
      <ScrollView
        onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!fits}
        contentContainerStyle={{ paddingHorizontal: ANDROID.side, paddingVertical: ANDROID.padding, gap }}
      >
        {items.map((entry) => (
          <AndroidItem key={entry.option.value} entry={entry} theme={theme} color={color} size={size} picture={picture} radius={radius} onWidth={onWidth} />
        ))}
      </ScrollView>
    </View>
  )
}

type AndroidItemProps<T extends string> = { entry: Item<T>; theme: Theme; color?: SelectionColor; size: number; picture: number; radius: number; onWidth: (value: string, width: number) => void }

function AndroidItem<T extends string>({ entry, theme, color, size, picture, radius, onWidth }: AndroidItemProps<T>) {
  const { option, selected, off, id, press, keys } = entry
  // The ring and the name go over to the selection color in 250ms (Telegram's), at once with reduced motion
  const [progress] = useState(() => new Animated.Value(selected ? 1 : 0))
  useEffect(() => {
    if (theme.reducedMotion) {
      progress.setValue(selected ? 1 : 0)
      return
    }
    const animation = Animated.timing(progress, { toValue: selected ? 1 : 0, duration: 250, easing: Easing.inOut(Easing.quad), useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [selected, progress, theme.reducedMotion])
  const on = selectionColor(theme, color)
  const rest = withAlpha(androidSwitchOff(theme), 0x3f / 255)
  // The ring 0.5 wide at rest (2 pixels at the least), 2 chosen; the name in the text's color, the selection's chosen
  const thin = Math.max(0.5, 2 / PixelRatio.get())
  const borderWidth = progress.interpolate({ inputRange: [0, 1], outputRange: [thin, 2] })
  // On the tile's white a nearly white selection would not show: the ring goes gray there, the name keeps it
  const borderColor = progress.interpolate({ inputRange: [0, 1], outputRange: [rest, ringColor(theme, color)] })
  const tile = theme.color("--picture-choice-tile-background-android", "#FFFFFF")
  return (
    <Pressable
      {...keys}
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityState={{ checked: selected, disabled: off }}
      aria-checked={selected}
      disabled={off}
      onPress={press}
      onLayout={(event) => onWidth(option.value, event.nativeEvent.layout.width)}
      testID={id}
      style={[styles.androidItem, off ? styles.off : null]}
    >
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: tile, alignItems: "center", justifyContent: "center" }}>
        <Picture picture={option.picture} size={picture} radius={picture / 2} />
        <Animated.View pointerEvents="none" testID={id ? `${id}-ring` : undefined} style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth, borderColor }]} />
      </View>
      <Text numberOfLines={1} color={selected ? on : undefined} align="center" style={[NAME.android, { marginTop: ANDROID.nameGap }]}>
        {option.label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between" },
  iosCell: { alignItems: "center" },
  androidItem: { alignItems: "center" },
  off: { opacity: 0.5 },
})
