import { cloneElement, isValidElement, useId, useState, type ComponentType, type ReactElement, type ReactNode } from "react"
import { Platform, ScrollView, StyleSheet, View, type GestureResponderEvent, type ImageSourcePropType, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg"
import Plus from "../../icons/plex/Plus"
import { Pressable } from "../../internal/Pressable"
import { useRipple } from "../../internal/ripple"
import { holdProps } from "../../internal/row"
import { controlHighlight } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Avatar } from "../Avatar/Avatar"
import { Badge } from "../Badge/Badge"
import type { IconProps } from "../Icon/createIcon"
import { Text } from "../Text/Text"

/**
 * The measures of the strip at its default size, as a photo app draws the stories over its feed on a phone (measured
 * at 3x): the picture 79.33 across, a gap of the screen's color 3.33 round it and the ring 3.33 wide round that, so the
 * ring reaches 46.33 from the center; items 104.67 wide, edge to edge from the screen's start, the ring 9 under the
 * bar; the name 12 regular in one line, its baseline 16.33 under the ring, 96 wide at most, and 10 under its line
 * before what follows. The ring while something is unseen: a gradient across it from its bottom left, yellow, orange,
 * red, pink, magenta; once all is seen, a gray line 1 wide. The reader's own "+": a disc of 24 in the text's color
 * whose center stands on the picture's edge at its bottom end, cut 3.33 out of the picture, the kit's Plus in it 12
 * long in the screen's color. `size` sets the picture; every length but the name's grows and shrinks with it.
 */
export const AVATAR_STRIP = {
  avatar: 238 / 3,
  gap: 10 / 3,
  unseen: 10 / 3,
  seen: 1,
  item: 314 / 3,
  spacing: 0,
  side: 0,
  top: 9,
  bottom: 10,
  label: { size: 12, lineHeight: 16, width: 96, under: 49 / 3 },
  sublabel: { size: 11, lineHeight: 14 },
  /** The unseen ring's colors from its bottom left to its top right, evenly apart */
  gradient: ["#F7CE45", "#EF8A33", "#EA3830", "#EA3381", "#D32DC5"],
  pressedAlpha: 0.7,
  disabledAlpha: 0.5,
  // The kit's Plus at 0.857 of the disc draws the 12 cross in the 24 disc
  add: { size: 24, plus: 6 / 7, rim: 10 / 3, end: -2 / 3, bottom: -1 / 2 },
  badgeRing: 2,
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
  /**
   * Whose picture it is, for the initials and the gradient of the Avatar the strip draws itself: the reader's own name
   * on their "Your story". @default the label
   */
  name?: string
  /** A picture for the Avatar the strip draws itself (over the initials of `name`). */
  imageUrl?: string
  source?: ImageSourcePropType
  /** A symbol in a soft circle instead of a person's picture, half the picture's size: the first tile of a strip (a camera, your own). */
  icon?: ComponentType<IconProps>
  /**
   * The ring: `false` something new to see (a gradient from yellow to magenta, `--avatar-strip-ring-gradient-1` to
   * `-5`, or one color when the theme sets `--avatar-strip-ring-unseen`), `true` all seen (a gray line,
   * `--avatar-strip-ring-seen`); unset, no ring.
   */
  seen?: boolean
  /**
   * Not available now (an expired story, a contact who left): the picture dimmed to half, the ring as a seen one's, the
   * name in the secondary color. It still takes a press, so the screen can say why.
   */
  disabled?: boolean
  /** A counter at the picture's bottom end. */
  count?: number
  /** A "+" at the picture's bottom end: the reader's own item, which adds to it. */
  add?: boolean
  onPress?: () => void
  onLongPress?: () => void
  /** Unset: the label, the second line, "Unavailable" or "New" while unseen, and the count. */
  accessibilityLabel?: string
  testID?: string
}

export type AvatarStripProps = {
  items: AvatarStripItem[]
  /**
   * The picture's size; the ring, its gap, the item's width and the "+" grow and shrink with it, the name keeps its
   * size. @default 79.33, the photo app's stories (`--avatar-strip-avatar-size`)
   */
  size?: number
  /**
   * `start`: the items from the strip's start, each next to the last, as the stories over a feed. `spread`: while they
   * all fit they share the width out evenly, a lone one centered. @default "start"
   */
  align?: "start" | "spread"
  /** The screen's color under the strip, for the gap round a ring and the rim round a counter and a "+" (the theme's background by default). */
  canvasColor?: string
  /** A name for the strip itself, for a screen reader. */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** Where a line of `size` on `lineHeight` puts its baseline under the line's top (the kit's Inter metrics). */
const baselineIn = (lineHeight: number, size: number) => (lineHeight - size * 1.21) / 2 + size * 0.968

/** The strip's geometry for a picture's size: everything but the name scales from the default measures. */
function stripGeometry(theme: Theme, size: number | undefined) {
  const m = AVATAR_STRIP
  const avatarSize = size ?? theme.length("--avatar-strip-avatar-size", m.avatar)
  const k = avatarSize / m.avatar
  const unseen = m.unseen * k
  const seen = m.seen * k
  // The ring's outer edge from the picture's center
  const reach = avatarSize / 2 + m.gap * k + unseen
  const ringBox = reach * 2
  const labelTop = ringBox + m.label.under - baselineIn(m.label.lineHeight, m.label.size)
  return { m, k, avatarSize, unseen, seen, reach, ringBox, labelTop, item: m.item * k, labelWidth: m.label.width * k }
}

type Geometry = ReturnType<typeof stripGeometry>

/**
 * A row of people over a feed or a list, as a photo app's stories: round pictures in rings that say what is still to
 * see, names under them, scrolling sideways when they do not fit. The first item may be the reader's own picture with
 * a "+", or a tile with a symbol and a counter.
 */
export function AvatarStrip({ items, size, align = "start", canvasColor, accessibilityLabel, style, testID }: AvatarStripProps) {
  const theme = useTheme()
  const g = stripGeometry(theme, size)
  const { m, labelTop, item: itemWidth } = g
  const [width, setWidth] = useState(0)
  const second = items.some((item) => item.sublabel != null && item.sublabel !== "")
  // The item as tall as the name's line under the ring at least (a larger text size grows it)
  const itemHeight = Math.ceil(labelTop + m.label.lineHeight) + (second ? m.sublabel.lineHeight : 0)
  const spacing = theme.length("--avatar-strip-spacing", m.spacing)
  const side = theme.length("--avatar-strip-inset", m.side)
  const content = items.length * itemWidth + Math.max(0, items.length - 1) * spacing + side * 2
  const spread = align === "spread" && width > 0 && content < width && items.length > 1
  const room = width - side * 2 - items.length * itemWidth
  const gap = spread ? Math.floor(room / (items.length + 1)) : spacing
  const single = align === "spread" && width > 0 && items.length === 1
  const startInset = single ? Math.floor((width - itemWidth) / 2) : spread ? Math.floor((width - (items.length * itemWidth + (items.length - 1) * gap)) / 2) : side
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={style}
      contentContainerStyle={{ paddingTop: m.top, paddingBottom: m.bottom, paddingStart: startInset, paddingEnd: spread || single ? 0 : side, gap }}
    >
      {items.map((item) => (
        <StripItem key={item.key} item={item} height={itemHeight} canvas={canvasColor ?? theme.colors.background} g={g} />
      ))}
    </ScrollView>
  )
}

function StripItem({ item, height, canvas, g }: { item: AvatarStripItem; height: number; canvas: string; g: Geometry }) {
  const theme = useTheme()
  const { m, k, avatarSize, reach, ringBox, labelTop, item: itemWidth, labelWidth } = g
  const android = theme.isAndroid
  const gradientId = `strip${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const [pressed, setPressed] = useState(false)
  const nativeRipple = android && Platform.OS === "android"
  const ripple = useRipple(controlHighlight(theme.scheme), android && !nativeRipple, theme.reducedMotion, {
    position: "absolute",
    top: 0,
    start: (itemWidth - ringBox) / 2,
    width: ringBox,
    height: ringBox,
    borderRadius: ringBox / 2,
    overflow: "hidden",
  })
  const disabled = item.disabled === true
  const labelColor = android ? theme.material.onSurface : theme.colors.text
  const secondary = android ? theme.material.onSurfaceVariant : theme.colors.labelSecondary
  // A seen or unavailable item's thin gray line; an unseen one's gradient, or the theme's one color for it
  const quiet = item.seen === true || disabled
  const stroke = quiet ? g.seen : g.unseen
  const radius = reach - stroke / 2
  const solid = theme.color("--avatar-strip-ring-unseen", "")
  const ringColor = quiet ? theme.color("--avatar-strip-ring-seen", theme.colors.separator) : solid || `url(#${gradientId})`
  const diagonal = radius / Math.SQRT2
  const picture = item.icon ? (
    // The symbol at half the picture, as large as a face's features beside it
    <Avatar Icon={item.icon} iconSize={avatarSize / 2} size={avatarSize} color="secondary" variant="soft" />
  ) : isValidElement(item.avatar) ? (
    item.avatar.type === Avatar ? (
      cloneElement(item.avatar as ReactElement<{ size?: number }>, { size: avatarSize })
    ) : (
      <View style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2, overflow: "hidden" }}>{item.avatar}</View>
    )
  ) : (
    <Avatar name={item.name ?? item.label} imageUrl={item.imageUrl} source={item.source} variant="gradient" size={avatarSize} />
  )
  const label =
    item.accessibilityLabel ??
    [
      item.label,
      item.sublabel,
      disabled ? "Unavailable" : item.seen === false ? "New" : null,
      item.count != null && item.count > 0 ? `${item.count} new` : null,
    ]
      .filter(Boolean)
      .join(", ")
  const pressIn = (event: GestureResponderEvent) => {
    setPressed(true)
    if (android && !nativeRipple) ripple.start(event)
  }
  const pressOut = () => {
    setPressed(false)
    if (android && !nativeRipple) ripple.end()
  }
  const add = { size: m.add.size * k, rim: m.add.rim * k, end: m.add.end * k, bottom: m.add.bottom * k }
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
      style={{ width: itemWidth, minHeight: height, alignItems: "center", opacity: !android && pressed ? m.pressedAlpha : 1 }}
    >
      {ripple.layer}
      {item.seen != null ? (
        <Svg pointerEvents="none" width={ringBox} height={ringBox} style={{ position: "absolute", top: 0, start: (itemWidth - ringBox) / 2 }}>
          {!quiet && !solid ? (
            <Defs>
              <LinearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={reach - diagonal} y1={reach + diagonal} x2={reach + diagonal} y2={reach - diagonal}>
                {m.gradient.map((color, index) => (
                  <Stop key={color} offset={String(index / (m.gradient.length - 1))} stopColor={theme.color(`--avatar-strip-ring-gradient-${index + 1}`, color)} />
                ))}
              </LinearGradient>
            </Defs>
          ) : null}
          <Circle cx={reach} cy={reach} r={radius} stroke={ringColor} strokeWidth={stroke} fill="none" />
        </Svg>
      ) : null}
      <View style={{ marginTop: reach - avatarSize / 2, width: avatarSize, height: avatarSize, opacity: disabled ? m.disabledAlpha : 1 }}>
        {picture}
        {item.count != null && item.count > 0 ? (
          <View pointerEvents="none" style={[styles.corner, { end: -m.badgeRing - 2, bottom: -m.badgeRing - 2, borderRadius: 999, borderWidth: m.badgeRing, borderColor: canvas }]}>
            <Badge variant="counter">{String(item.count)}</Badge>
          </View>
        ) : item.add ? (
          <View
            pointerEvents="none"
            style={[styles.corner, { end: add.end - add.rim, bottom: add.bottom - add.rim, borderRadius: add.size, borderWidth: add.rim, borderColor: canvas }]}
          >
            <View style={[styles.add, { width: add.size, height: add.size, borderRadius: add.size / 2, backgroundColor: theme.colors.text }]}>
              <Plus size={add.size * m.add.plus} color={canvas} />
            </View>
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={{
          marginTop: labelTop - (reach + avatarSize / 2),
          maxWidth: labelWidth,
          fontSize: m.label.size,
          lineHeight: m.label.lineHeight,
          textAlign: "center",
          color: disabled ? secondary : labelColor,
        }}
      >
        {item.label}
      </Text>
      {item.sublabel ? (
        <Text numberOfLines={1} style={{ maxWidth: labelWidth, fontSize: m.sublabel.size, lineHeight: m.sublabel.lineHeight, textAlign: "center", color: secondary }}>
          {item.sublabel}
        </Text>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  corner: { position: "absolute", overflow: "hidden" },
  add: { alignItems: "center", justifyContent: "center" },
})
