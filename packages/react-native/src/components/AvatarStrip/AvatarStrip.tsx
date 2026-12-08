import { cloneElement, isValidElement, useId, useRef, useState, type ComponentRef, type ComponentType, type ReactElement, type ReactNode } from "react"
import { Platform, ScrollView, StyleSheet, View, type GestureResponderEvent, type ViewStyle as RNViewStyle, type ImageSourcePropType, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg"
import Plus from "../../icons/plex/Plus"
import { FocusRing, useFocusRing } from "../../internal/focusRing"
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
import { useElasticScroll } from "../../internal/elasticScroll"

/**
 * The measures of the strip at its default size, as a photo app draws the stories over its feed on a phone (measured
 * at 3x): the picture 79.33 across, a gap of the screen's color 3.33 round it and the ring 3.33 wide round that, so the
 * ring reaches 46.33 from the center; items 104.67 wide, edge to edge from the screen's start, the ring 9 under the
 * bar; the name 12 regular in one line, its baseline 16.33 under the ring, 96 wide at most, and 10 under its line
 * before what follows. The ring while something is unseen: a gradient of the theme's across it, by default the kit's
 * green at its bottom left to its accent blue at its top right; once all is seen, a gray line 1 wide. The reader's own "+": a disc of 24 in the text's color
 * whose center stands on the picture's edge at its bottom end, cut 3.33 out of the picture, the kit's Plus in it 12
 * long in the screen's color. `size` picks the picture: `lg` the photo app's 79.33, `md` 64, `sm` 52 (a messenger's
 * stories); every length but the name's grows and shrinks with it.
 */
export const AVATAR_STRIP = {
  avatar: 238 / 3,
  sizes: { lg: 238 / 3, md: 64, sm: 52 },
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
  pressedAlpha: 0.7,
  disabledAlpha: 0.5,
  // The kit's Plus at 0.857 of the disc draws the 12 cross in the 24 disc
  add: { size: 24, plus: 6 / 7, rim: 10 / 3, end: -2 / 3, bottom: -1 / 2 },
  badgeRing: 2,
} as const

export type AvatarStripItem = {
  /** The item's key in the strip. */
  key: string
  /** The name under the picture, in one line (or two, with `labelLines`). */
  label: string
  /** A second, smaller line under the name in the secondary color ("2d left"). */
  sublabel?: string
  /**
   * The lines the label may take. `2` lets the label of an item with no sublabel (a count and its noun, "7 likes")
   * wrap onto the second line instead of ending in an ellipsis. The strip keeps that line as it does a sublabel's, so
   * it is as tall as a strip with a sublabel, whether the label wraps or not. A name keeps its one line. @default 1
   */
  labelLines?: 1 | 2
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
   * The ring: `false` something new to see (a gradient from green to the accent blue, the theme's
   * `--avatar-strip-ring-gradient-start` and `-end`, or one color when the theme sets `--avatar-strip-ring-unseen`), `true` all seen (a gray line,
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

/** The strip's sizes, by its picture: `lg` 79.33 (a photo app's stories), `md` 64, `sm` 52 (a messenger's). */
export type AvatarStripSize = keyof (typeof AVATAR_STRIP)["sizes"]

export type AvatarStripProps = {
  items: AvatarStripItem[]
  /**
   * The picture's size: `lg` 79.33, the photo app's stories; `md` 64; `sm` 52, a messenger's. The ring, its gap, the
   * item's width and the "+" grow and shrink with it; the name keeps its size. Each is a token,
   * `--avatar-strip-avatar-size-lg` (or `--avatar-strip-avatar-size`), `-md`, `-sm`. @default "lg"
   */
  size?: AvatarStripSize
  /**
   * `start`: the items from the strip's start, each next to the last, as the stories over a feed. `spread`: while they
   * all fit they share the width out evenly, a lone one centered. @default "start"
   */
  align?: "start" | "spread"
  /**
   * The first picture's edge from the strip's start (and the last's from its end), so the pictures line up on a page's
   * gutter with its headings: the item's room round its picture is taken off the strip's inset. Unset, the inset is
   * measured to the items (`--avatar-strip-inset`); `--avatar-strip-picture-inset` sets this for a whole theme. It
   * holds down to the item's room round its picture (an inset of 0 to the items).
   */
  pictureInset?: number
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
function stripGeometry(theme: Theme, size: AvatarStripSize) {
  const m = AVATAR_STRIP
  const fallback = size === "lg" ? theme.length("--avatar-strip-avatar-size", m.sizes.lg) : m.sizes[size]
  const avatarSize = theme.length(`--avatar-strip-avatar-size-${size}`, fallback)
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
export function AvatarStrip({ items, size = "lg", align = "start", pictureInset, canvasColor, accessibilityLabel, style, testID }: AvatarStripProps) {
  const theme = useTheme()
  const g = stripGeometry(theme, size)
  const { m, labelTop, item: itemWidth } = g
  const [width, setWidth] = useState(0)
  // In a browser the strip moves as UIScrollView does: a mouse drags it, it glides, its ends stretch
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  useElasticScroll(scroller, { horizontal: true })
  // A second line: a sublabel's, or one a label may wrap onto
  const second = items.some((item) => (item.sublabel != null && item.sublabel !== "") || item.labelLines === 2)
  // The item as tall as the name's line under the ring at least (a larger text size grows it)
  const itemHeight = Math.ceil(labelTop + m.label.lineHeight) + (second ? m.sublabel.lineHeight : 0)
  const spacing = theme.length("--avatar-strip-spacing", m.spacing)
  // To the items, or to the first picture: the item's room round its picture taken off
  const toPicture = pictureInset ?? theme.length("--avatar-strip-picture-inset", Number.NaN)
  const side = Number.isFinite(toPicture) ? Math.max(0, toPicture - (itemWidth - g.avatarSize) / 2) : theme.length("--avatar-strip-inset", m.side)
  const content = items.length * itemWidth + Math.max(0, items.length - 1) * spacing + side * 2
  const spread = align === "spread" && width > 0 && content < width && items.length > 1
  const room = width - side * 2 - items.length * itemWidth
  const gap = spread ? Math.floor(room / (items.length + 1)) : spacing
  const single = align === "spread" && width > 0 && items.length === 1
  const startInset = single ? Math.floor((width - itemWidth) / 2) : spread ? Math.floor((width - (items.length * itemWidth + (items.length - 1) * gap)) / 2) : side
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      // The strip is as tall as its items, even in a column that has room to spare
      style={[styles.strip, style]}
      contentContainerStyle={{ alignItems: "flex-start", paddingTop: m.top, paddingBottom: m.bottom, paddingStart: startInset, paddingEnd: spread || single ? 0 : side, gap }}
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
  const focus = useFocusRing()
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
  // A label with no sublabel under it may take the second line
  const wraps = item.labelLines === 2 && !item.sublabel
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
    focus.pressIn()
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
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      android_ripple={nativeRipple ? { color: controlHighlight(theme.scheme), borderless: true, radius: ringBox / 2 } : undefined}
      // iOS dims a pressed item; Android's ripple fills the ring's circle
      style={[styles.ownRing, { width: itemWidth, minHeight: height, alignItems: "center", opacity: !android && pressed ? m.pressedAlpha : 1 }]}
    >
      {ripple.layer}
      {/* The keyboard's focus round the ring's circle, not the item's box */}
      {focus.shown ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, start: (itemWidth - ringBox) / 2, width: ringBox, height: ringBox }}>
          <FocusRing theme={theme} radius={ringBox / 2} />
        </View>
      ) : null}
      {item.seen != null ? (
        <Svg pointerEvents="none" width={ringBox} height={ringBox} style={{ position: "absolute", top: 0, start: (itemWidth - ringBox) / 2 }}>
          {!quiet && !solid ? (
            <Defs>
              <LinearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={reach - diagonal} y1={reach + diagonal} x2={reach + diagonal} y2={reach - diagonal}>
                {[
                  // The theme's two ends: the kit's green, then its accent
                  theme.color("--avatar-strip-ring-gradient-start", theme.color("--green-400", "#04B84C")),
                  theme.color("--avatar-strip-ring-gradient-end", theme.colors.accent),
                ].map((color, index) => (
                  <Stop key={index} offset={String(index)} stopColor={color} />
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
        numberOfLines={wraps ? 2 : 1}
        style={{
          marginTop: labelTop - (reach + avatarSize / 2),
          // A wrapped label's second line stands on the sublabel's line, the item as tall as one with a sublabel
          marginBottom: wraps ? m.sublabel.lineHeight - m.label.lineHeight : 0,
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
  strip: { flexGrow: 0 },
  // The browser's own outline goes; the kit draws the focus round the ring
  ownRing: Platform.OS === "web" ? ({ outlineWidth: 0, outlineStyle: "none" } as unknown as RNViewStyle) : {},
  corner: { position: "absolute", overflow: "hidden" },
  add: { alignItems: "center", justifyContent: "center" },
})
