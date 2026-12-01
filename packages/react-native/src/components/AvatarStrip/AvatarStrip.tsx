import { cloneElement, isValidElement, useState, type ComponentType, type ReactElement, type ReactNode } from "react"
import { Platform, ScrollView, StyleSheet, View, type GestureResponderEvent, type ImageSourcePropType, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Circle, Path } from "react-native-svg"
import { Pressable } from "../../internal/Pressable"
import { useRipple } from "../../internal/ripple"
import { holdProps } from "../../internal/row"
import { controlHighlight, withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Avatar } from "../Avatar/Avatar"
import { Badge } from "../Badge/Badge"
import type { IconProps } from "../Icon/createIcon"
import { Text } from "../Text/Text"

/**
 * The measures of the strip. iOS as the messenger's stories over its chat list draws them: items 60 wide and 77 high
 * (90 with a second line), 14 apart, 12 from the strip's top and the screen's sides; when they all fit they spread
 * over the width and stand centered (the room the items leave split into one more part than there are items, each
 * gap one part, 100 at most; a lone item centered). The picture 52, 4 from the item's top and centered (16 from the
 * strip's top); the ring round it on a radius of 30.66, 2.33 wide in the accent while something is unseen, 1.33 in
 * the separator's color once seen. The name 11 regular in one line, 2 under the ring, at most 72 wide, at half its
 * color once seen; a second line in the secondary color. The "+" 16 at the picture's bottom end (1 in, 2 up), its
 * cross 9.33 long and 1 wide. Android takes Material's sizes: a 56 picture in a ring of 2 (1 once seen), items 64
 * wide and 8 apart, 16 from the sides, the name Label Medium 12/16 4 under the ring, the second line Label Small.
 */
export const AVATAR_STRIP = {
  ios: {
    item: 60,
    height: 77,
    spacing: 14,
    maxSpacing: 100,
    top: 12,
    bottom: 8,
    side: 12,
    avatar: 52,
    avatarTop: 4,
    ring: 30.66,
    unseen: 2.33,
    seen: 1.33,
    labelGap: 2,
    label: { size: 11, lineHeight: 13, width: 72 },
    sublabel: { size: 11, lineHeight: 13 },
    seenAlpha: 0.5,
    add: { size: 16, cross: 9 + 1 / 3, stroke: 1, end: 1, bottom: 2 },
    badgeRing: 2,
  },
  android: {
    item: 64,
    spacing: 8,
    top: 8,
    bottom: 8,
    side: 16,
    avatar: 56,
    avatarTop: 4,
    ring: 31,
    unseen: 2,
    seen: 1,
    labelGap: 4,
    label: { size: 12, lineHeight: 16, width: 72 },
    sublabel: { size: 11, lineHeight: 16 },
    add: { size: 20, cross: 10, stroke: 1.5, end: 0, bottom: 0 },
    badgeRing: 2,
  },
} as const

export type AvatarStripItem = {
  /** The item's key in the strip. */
  key: string
  /** The name under the picture, in one line. */
  label: string
  /** A second, smaller line under the name in the secondary color ("2d left"). */
  sublabel?: string
  /** The picture: an Avatar (drawn at the strip's size) or any element, cut round. */
  avatar?: ReactNode
  /** A picture for the Avatar the strip draws itself (with the label's initials under it). */
  imageUrl?: string
  source?: ImageSourcePropType
  /** A symbol in a soft circle instead of a person's picture: the first tile of a strip (a camera, your own). */
  icon?: ComponentType<IconProps>
  /** The ring: `false` something new to see (the accent), `true` all seen (the separator's color); unset, no ring. */
  seen?: boolean
  /** A counter at the picture's bottom end. */
  count?: number
  /** A "+" at the picture's bottom end, the messenger's own item that adds to it. */
  add?: boolean
  onPress?: () => void
  onLongPress?: () => void
  /** Unset: the label, the second line, "new" while unseen and the count. */
  accessibilityLabel?: string
  testID?: string
}

export type AvatarStripProps = {
  items: AvatarStripItem[]
  /** The screen's color under the strip, for the rim round a counter and a "+" (the theme's background by default). */
  canvasColor?: string
  /** A name for the strip itself, for a screen reader. */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

type Measures = (typeof AVATAR_STRIP)["ios"] | (typeof AVATAR_STRIP)["android"]

function stripMeasures(theme: Theme): Measures {
  return theme.isAndroid ? AVATAR_STRIP.android : AVATAR_STRIP.ios
}

/**
 * The strip's geometry from the picture's size as the theme sets it: the ring keeps its distance from the picture (4.66
 * on iOS, 3 on Android) and the item widens with it.
 */
function stripGeometry(theme: Theme) {
  const m = stripMeasures(theme)
  const avatarSize = theme.length(theme.isAndroid ? "--avatar-strip-avatar-size-android" : "--avatar-strip-avatar-size", m.avatar)
  const ring = avatarSize / 2 + (m.ring - m.avatar / 2)
  // The ring's outer edge, its widest stroke's half outside the radius
  const ringOuter = ring + m.unseen / 2
  // A larger picture widens the item by as much as its ring grows (the measured ring reaches past the 60 item by 2)
  return { m, avatarSize, ring, ringOuter, item: m.item + Math.max(0, Math.ceil(2 * (ring - m.ring))) }
}

/**
 * A row of people over a list, as a messenger's stories: round pictures in rings that say what is still to see,
 * names under them, scrolling sideways when they do not fit. The first item may be a tile with a symbol and a counter,
 * or the reader's own picture with a "+".
 */
export function AvatarStrip({ items, canvasColor, accessibilityLabel, style, testID }: AvatarStripProps) {
  const theme = useTheme()
  const { m, avatarSize, ringOuter, item: itemWidth } = stripGeometry(theme)
  const [width, setWidth] = useState(0)
  const second = items.some((item) => item.sublabel != null && item.sublabel !== "")
  // The name 2 under the ring's outer edge (4 on Android), the item as tall as the name's line under it at least: a
  // larger text size grows it
  const itemHeight = Math.ceil(m.avatarTop + avatarSize / 2 + ringOuter + m.labelGap + m.label.lineHeight) + (second ? m.sublabel.lineHeight : 0)
  const spacing = theme.length(theme.isAndroid ? "--avatar-strip-spacing-android" : "--avatar-strip-spacing", m.spacing)
  const side = theme.length(theme.isAndroid ? "--avatar-strip-inset-android" : "--avatar-strip-inset", m.side)
  const content = items.length * itemWidth + Math.max(0, items.length - 1) * spacing + side * 2
  // iOS spreads the items over the width while they fit, as the messenger does; Android keeps Material's gaps
  const spread = !theme.isAndroid && width > 0 && content < width && items.length > 1
  const room = width - side * 2 - items.length * itemWidth
  const spreadGap = spread ? Math.min(AVATAR_STRIP.ios.maxSpacing, Math.floor(room / (items.length + 1))) : spacing
  const spreadStart = spread ? Math.floor((width - (items.length * itemWidth + (items.length - 1) * spreadGap)) / 2) : side
  const single = !theme.isAndroid && width > 0 && items.length === 1
  const startInset = single ? Math.floor((width - itemWidth) / 2) : spreadStart
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={style}
      contentContainerStyle={{ paddingTop: m.top, paddingBottom: m.bottom, paddingStart: startInset, paddingEnd: spread || single ? 0 : side, gap: spreadGap }}
    >
      {items.map((item) => (
        <StripItem key={item.key} item={item} height={itemHeight} canvas={canvasColor ?? theme.colors.background} />
      ))}
    </ScrollView>
  )
}

function StripItem({ item, height, canvas }: { item: AvatarStripItem; height: number; canvas: string }) {
  const theme = useTheme()
  const { m, avatarSize, ring, ringOuter, item: itemWidth } = stripGeometry(theme)
  const android = theme.isAndroid
  const [pressed, setPressed] = useState(false)
  const center = m.avatarTop + avatarSize / 2
  const ringBox = ringOuter * 2
  const nativeRipple = android && Platform.OS === "android"
  const ripple = useRipple(controlHighlight(theme.scheme), android && !nativeRipple, theme.reducedMotion, {
    position: "absolute",
    top: center - ringBox / 2,
    start: (itemWidth - ringBox) / 2,
    width: ringBox,
    height: ringBox,
    borderRadius: ringBox / 2,
    overflow: "hidden",
  })
  const labelColor = android ? theme.material.onSurface : theme.colors.text
  const seenLabel = android ? theme.material.onSurfaceVariant : withAlpha(labelColor, AVATAR_STRIP.ios.seenAlpha)
  const secondary = android ? theme.material.onSurfaceVariant : theme.colors.labelSecondary
  const ringColor = item.seen ? theme.color("--avatar-strip-ring-seen", theme.colors.separator) : theme.color("--avatar-strip-ring-unseen", theme.colors.accent)
  const picture = item.icon ? (
    <Avatar Icon={item.icon} size={avatarSize} color="secondary" variant="soft" />
  ) : isValidElement(item.avatar) ? (
    item.avatar.type === Avatar ? (
      cloneElement(item.avatar as ReactElement<{ size?: number }>, { size: avatarSize })
    ) : (
      <View style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2, overflow: "hidden" }}>{item.avatar}</View>
    )
  ) : (
    <Avatar name={item.label} imageUrl={item.imageUrl} source={item.source} variant="gradient" size={avatarSize} />
  )
  const label =
    item.accessibilityLabel ??
    [item.label, item.sublabel, item.seen === false ? "New" : null, item.count != null && item.count > 0 ? `${item.count} new` : null].filter(Boolean).join(", ")
  const pressIn = (event: GestureResponderEvent) => {
    setPressed(true)
    if (android && !nativeRipple) ripple.start(event)
  }
  const pressOut = () => {
    setPressed(false)
    if (android && !nativeRipple) ripple.end()
  }
  const rim = { borderWidth: m.badgeRing, borderColor: canvas }
  return (
    <Pressable
      testID={item.testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={item.onPress}
      {...holdProps({ run: item.onLongPress }, null)}
      onPressIn={pressIn}
      onPressOut={pressOut}
      android_ripple={nativeRipple ? { color: controlHighlight(theme.scheme), borderless: true, radius: ringBox / 2 } : undefined}
      // iOS dims a pressed item; Android's ripple fills the ring's circle
      style={{ width: itemWidth, minHeight: height, alignItems: "center", opacity: !android && pressed ? 0.6 : 1 }}
    >
      {ripple.layer}
      {item.seen != null ? (
        <Svg
          pointerEvents="none"
          width={ringBox}
          height={ringBox}
          style={{ position: "absolute", top: center - ringBox / 2, start: (itemWidth - ringBox) / 2 }}
        >
          <Circle cx={ringBox / 2} cy={ringBox / 2} r={ring} stroke={ringColor} strokeWidth={item.seen ? m.seen : m.unseen} fill="none" />
        </Svg>
      ) : null}
      <View style={{ marginTop: m.avatarTop, width: avatarSize, height: avatarSize }}>
        {picture}
        {item.count != null && item.count > 0 ? (
          <View pointerEvents="none" style={[styles.corner, { end: -m.badgeRing - 2, bottom: -m.badgeRing - 2, borderRadius: 999 }, rim]}>
            <Badge variant="counter">{String(item.count)}</Badge>
          </View>
        ) : item.add ? (
          <View pointerEvents="none" style={[styles.corner, { end: m.add.end - m.badgeRing, bottom: m.add.bottom - m.badgeRing, borderRadius: m.add.size }, rim]}>
            <AddMark size={m.add.size} cross={m.add.cross} stroke={m.add.stroke} fill={theme.colors.accent} color={theme.color("--color-text-accent-solid", "#FFFFFF")} />
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={{
          marginTop: center + ringOuter - (m.avatarTop + avatarSize) + m.labelGap,
          maxWidth: m.label.width,
          fontSize: m.label.size,
          lineHeight: m.label.lineHeight,
          textAlign: "center",
          color: item.seen ? seenLabel : labelColor,
        }}
        weight={android ? "medium" : "regular"}
      >
        {item.label}
      </Text>
      {item.sublabel ? (
        <Text numberOfLines={1} weight={android ? "medium" : "regular"} style={{ maxWidth: m.label.width, fontSize: m.sublabel.size, lineHeight: m.sublabel.lineHeight, textAlign: "center", color: secondary }}>
          {item.sublabel}
        </Text>
      ) : null}
    </Pressable>
  )
}

/** The "+" of the reader's own item: a circle of the accent with a cross in the color on it. */
function AddMark({ size, cross, stroke, fill, color }: { size: number; cross: number; stroke: number; fill: string; color: string }) {
  const half = size / 2
  const from = half - cross / 2
  return (
    <Svg width={size} height={size}>
      <Circle cx={half} cy={half} r={half} fill={fill} />
      <Path d={`M${half},${from} L${half},${from + cross} M${from},${half} L${from + cross},${half}`} stroke={color} strokeWidth={stroke} strokeLinecap="round" />
    </Svg>
  )
}

const styles = StyleSheet.create({
  corner: { position: "absolute", overflow: "hidden" },
})
