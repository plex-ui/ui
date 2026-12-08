import { Children, createContext, isValidElement, useContext, useId, useState, type ComponentType, type ReactElement, type ReactNode } from "react"
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, LinearGradient, Mask, Rect, Stop, Text as SvgText } from "react-native-svg"
import { isRTL } from "../../internal/direction"
import { useTheme, useThemeOverrides, webFontFamily } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { mix } from "../../theme/material"
import type { IconProps } from "../Icon/createIcon"

export type AvatarColor = "primary" | "secondary" | "success" | "info" | "discovery" | "danger"

/** The fill of an avatar. */
export type AvatarVariant = "soft" | "solid" | "gradient"

export type AvatarProps = {
  /** The person's name: its first letter is the placeholder, and it names an avatar that is a button. */
  name?: string
  /** A picture over the placeholder; when it fails to load, the placeholder stays. */
  imageUrl?: string
  /** A picture as an Image source (a `require()`d asset, `{ uri }`), as `Card.Media` takes it; it wins over `imageUrl`. */
  source?: ImageSourcePropType
  /**
   * @default "secondary". A `gradient` avatar in the secondary color takes one of the seven gradients from its name,
   * the same each time; the other colors take the nearest gradient
   */
  color?: AvatarColor
  /**
   * The fill: `soft`, a light fill under a dark initial, or `solid`, a deep fill under a white one, in the color (or the
   * person's hue). `gradient` is `solid` with `gradient` (a count keeps the soft fill). @default "soft"
   */
  variant?: AvatarVariant
  /**
   * The fill as a gradient, the messenger's: one of seven colors from top to bottom, `solid` under a white initial or
   * `soft` a tint of it under a dark one, chosen by `person`, else by the color, else by the name (`avatarGradient`). A
   * count keeps its flat fill. @default false
   */
  gradient?: boolean
  /** How many letters stand for the name: its first, or the first and the last word's (one for a single word). @default 1 */
  initials?: 1 | 2
  /**
   * A person's own hue, apart from the semantic colors, in place of `color`: one of twelve (`--avatar-person-*`, iOS's
   * system colors), as a design tool gives each person in a file. A number takes them in order (0 the first, going
   * round); a string (an id, a name) the same hue each time, as on the web. Soft is its tint under it darkened; solid
   * the hue deep (`--avatar-person-*-solid`) under a white initial. With a gradient, one of the seven gradients, in
   * order the same way (0 red, 1 orange, 2 violet, ...).
   */
  person?: number | string
  /** Width and height. @default 28 (`--avatar-size`) */
  size?: number
  /** A symbol instead of the initial. */
  Icon?: ComponentType<IconProps>
  /** The symbol's size: 0.7 of the circle by default, as the web's Avatar draws it. */
  iconSize?: number
  /** Shows `+N` for the people a group does not show. */
  overflowCount?: number
  /** Makes the avatar a button named by `name`. */
  onPress?: () => void
  accessibilityLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The name's letters: its first character, past any leading space and whole even when it is an emoji (a surrogate
 * pair), or with two the first and the last word's (one for a single word). The same rule as @plexui/ui's.
 */
export function avatarInitials(name: string, count: 1 | 2 = 1): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = (word: string | undefined) => (word ? (Array.from(word)[0] ?? "") : "")
  return (count === 2 && words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0])).toUpperCase()
}

/**
 * The seven gradients, the top and the bottom of each, as the messenger's open-source code draws its placeholders: on
 * iOS a lighter top over the color (its iOS app's `gradientColors`), on Android the color over a darker foot (its
 * Android app's avatar backgrounds). Each end is a token of its own (`--avatar-gradient-red-top`, `-bottom`, ...), so a
 * brand recolors them; these are the defaults.
 */
export const GRADIENT_NAMES = ["red", "orange", "violet", "green", "cyan", "blue", "pink"] as const
const GRADIENTS: Record<"ios" | "android", readonly (readonly [string, string])[]> = {
  ios: [
    ["#FF885E", "#FF516A"],
    ["#FFCD6A", "#FFA85C"],
    ["#82B1FF", "#665FFF"],
    ["#A0DE7E", "#54CB68"],
    ["#00FCFD", "#4ACCCD"],
    ["#72D5FD", "#2A9EF1"],
    ["#E0A2F3", "#D669ED"],
  ],
  android: [
    ["#FF845E", "#D45246"],
    ["#FEBB5B", "#F68136"],
    ["#B694F9", "#6C61DF"],
    ["#9AD164", "#46BA43"],
    ["#5BCBE3", "#359AD4"],
    ["#5CAFFA", "#408ACF"],
    ["#FF8AAC", "#D95574"],
  ],
}
/** A color the avatar was given, as the nearest gradient; the secondary default goes by the name. */
const GRADIENT_OF: Partial<Record<AvatarColor, number>> = { danger: 0, discovery: 2, success: 3, info: 5, primary: 5 }

/**
 * Which of the seven a person is: the color they were given, else one for their name, the same each time. The messenger
 * keys a person's picture and their name in a group's bubbles by the same one, so `Message`'s author takes it too.
 */
export function avatarColorIndex(name: string, color: AvatarColor = "secondary"): number {
  const given = GRADIENT_OF[color]
  if (given != null) return given
  let hash = 0
  for (const char of name.trim()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0
  return hash % GRADIENT_NAMES.length
}

/**
 * Which of the seven gradients a `gradient` avatar takes: a person's by their place (a number, 0 the first, going
 * round) or the same one each time for an id; else the nearest to its color; else the same one each time for its name.
 * The same rule as @plexui/ui's `avatarGradient`.
 */
export function avatarGradient({ person, color = "secondary", name = "" }: { person?: number | string; color?: AvatarColor; name?: string }): (typeof GRADIENT_NAMES)[number] {
  return GRADIENT_NAMES[gradientIndex(person, name, color)]!
}

function gradientIndex(person: number | string | undefined, name: string, color: AvatarColor): number {
  if (person == null || person === "") return avatarColorIndex(name, color)
  const count = GRADIENT_NAMES.length
  let index: number
  if (typeof person === "number") index = Math.trunc(person)
  else {
    index = 0
    for (const char of person) index = (index * 31 + char.codePointAt(0)!) >>> 0
  }
  return ((index % count) + count) % count
}

/** One of the seven for a person, a color or a name, as its tokens give it on the platform. */
function gradientFor(theme: Theme, name: string, color: AvatarColor, person: number | string | undefined, overrides: Readonly<Record<string, string>> | undefined): readonly [string, string] {
  const index = gradientIndex(person, name, color)
  const own = GRADIENTS[theme.isAndroid ? "android" : "ios"][index]!
  const token = `--avatar-gradient-${GRADIENT_NAMES[index]}`
  // The CSS sets iOS's ends (the web's and the mail's); Android keeps its own unless a brand gives one, whatever it is
  const end = (name: string, at: 0 | 1) => (theme.isAndroid && overrides?.[name] == null ? own[at] : theme.color(name, own[at]))
  return [end(`${token}-top`, 0), end(`${token}-bottom`, 1)]
}

/**
 * One of the seven soft (`variant="soft"` with `gradient`): a tint of each end, the foot's deeper, under the color
 * darkened (light) or lightened (dark), as the CSS's `--avatar-gradient-*-soft-*` mixes it. Android mixes its own ends
 * unless a brand gives the soft ones.
 */
function softGradientFor(theme: Theme, ends: readonly [string, string], name: string, color: AvatarColor, person: number | string | undefined, overrides: Readonly<Record<string, string>> | undefined) {
  const token = `--avatar-gradient-${GRADIENT_NAMES[gradientIndex(person, name, color)]}-soft`
  const dark = theme.scheme === "dark"
  const base = dark ? theme.color("--gray-100", "#1c1c1e") : "#FFFFFF"
  const own = {
    top: mix(ends[0], base, dark ? 0.22 : 0.18),
    bottom: mix(ends[1], base, dark ? 0.36 : 0.32),
    ink: dark ? mix(ends[0], "#FFFFFF", 0.65) : mix(ends[1], "#000000", 0.55),
  }
  const pick = (part: "top" | "bottom" | "ink") => (theme.isAndroid && overrides?.[`${token}-${part}`] == null ? own[part] : theme.color(`${token}-${part}`, own[part]))
  return { fill: [pick("top"), pick("bottom")] as const, ink: pick("ink") }
}

/**
 * `+N` as the web writes it (Intl's short compact notation: 999, 1k, 12k, 1m). A Hermes build without compact
 * notation gives the digits back, or throws: the same short form is then written out by hand.
 */
function overflowText(count: number) {
  try {
    const text = new Intl.NumberFormat("en", { notation: "compact", compactDisplay: "short", maximumFractionDigits: 0 }).format(count).toLowerCase()
    if (/^\d+[kmbt]?$/.test(text) && (count < 1000 || /[kmbt]$/.test(text))) return text
  } catch {
    // Falls through to the manual form
  }
  const units = ["", "k", "m", "b", "t"]
  let value = Math.round(count)
  let unit = 0
  while (value >= 999.5 && unit < units.length - 1) {
    value /= 1000
    unit++
  }
  return `${Math.round(value)}${units[unit]}`
}

/** The person hues an Avatar takes (`person`), apart from the semantic colors. */
export const AVATAR_PERSON_HUES = 12

/**
 * Which of the twelve person hues (1 to 12) a person takes: a number in order (0 the first, going round), or a string (an
 * id, a name) as the same hue each time, as @plexui/ui's.
 */
export function avatarPersonHue(person: number | string): number {
  let index: number
  if (typeof person === "number") index = Math.trunc(person)
  else {
    index = 0
    for (const char of person) index = (index * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  }
  return (((index % AVATAR_PERSON_HUES) + AVATAR_PERSON_HUES) % AVATAR_PERSON_HUES) + 1
}

/** Each person hue deep, under a white initial: iOS's system colors in their increased-contrast light appearance. */
const PERSON_SOLID = ["#0040DD", "#C93400", "#228539", "#8944AB", "#D70015", "#007E95", "#D30F45", "#B25000", "#3634A3", "#0C817B", "#7F6545", "#0071A4"] as const

/** A person hue's fill and ink: its soft tint under the hue darkened or lightened, or the hue deep under white. */
export function avatarPersonColors(theme: Theme, person: number | string, variant: "soft" | "solid") {
  const hue = avatarPersonHue(person)
  const token = `--avatar-person-${hue}`
  return variant === "soft"
    ? { background: theme.color(`${token}-soft`), text: theme.color(`${token}-soft-ink`) }
    : { background: theme.color(`${token}-solid`, PERSON_SOLID[hue - 1]), text: theme.color("--avatar-person-solid-ink", "#FFFFFF") }
}

export function avatarColors(theme: Theme, color: AvatarColor, variant: "soft" | "solid") {
  return {
    background: theme.color(`--color-background-${color}-${variant}`),
    text: theme.color(`--color-text-${color}-${variant}`),
  }
}

/**
 * A person or an entity in a circle: a picture over an initial (or a symbol, or `+N`) on a soft or solid fill, as
 * @plexui/ui's Avatar (`--avatar-*`: the initial at half the size, semibold; a picture with a hairline border of
 * `--avatar-image-border-color`). iOS and Android draw it alike: neither platform has an avatar of its own. With
 * `variant="gradient"` it is a gradient of one of seven colors from top to bottom, the messenger's on each platform,
 * under the same initial in white.
 */
export function Avatar({ name, imageUrl, source: sourceProp, color = "secondary", variant = "soft", gradient: gradientProp = false, initials = 1, person, size: sizeProp, Icon, iconSize, overflowCount, onPress, accessibilityLabel, testID, style }: AvatarProps) {
  const theme = useTheme()
  const overrides = useThemeOverrides()
  const [failed, setFailed] = useState(false)
  const source: ImageSourcePropType | undefined = sourceProp ?? (imageUrl ? { uri: imageUrl } : undefined)
  // A new picture gets its own try, even one that failed before
  const pictureKey = sourceKey(source)
  const [shown, setShown] = useState(pictureKey)
  if (shown !== pictureKey) {
    setShown(pictureKey)
    setFailed(false)
  }
  const rowSize = useContext(AvatarSizeContext)
  const size = sizeProp ?? rowSize ?? theme.length("--avatar-size", 28)
  const label = overflowCount ? overflowText(overflowCount) : null
  // The gradient draws a person, not a count: `+N` keeps a flat fill (`variant="gradient"`'s the soft one)
  const gradient = (variant === "gradient" || gradientProp) && !label
  const plain = variant === "gradient" ? (label ? "soft" : "solid") : variant
  const solidFill = gradient ? gradientFor(theme, name ?? "", color, person, overrides) : null
  const soft = solidFill && plain === "soft" ? softGradientFor(theme, solidFill, name ?? "", color, person, overrides) : null
  const fill = soft ? soft.fill : solidFill
  const colors = fill
    ? { background: "transparent", text: soft ? soft.ink : theme.color("--avatar-gradient-ink", "#FFFFFF") }
    : person != null && person !== ""
      ? avatarPersonColors(theme, person, plain)
      : avatarColors(theme, color, plain)
  const gradientId = `avatar${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const scale = label ? [0.45, 0.45, 0.37, 0.3][Math.min(3, label.length)] : 0.5
  // One initial, or two (`initials`), as @plexui/ui's Avatar draws them, on every fill
  const letters = label ? `+${label}` : Icon ? null : avatarInitials(name ?? "", initials)
  const pair = !label && letters != null && Array.from(letters).length > 1
  const fontSize =
    size *
    (label
      ? theme.length(`--avatar-overflow-font-size-scaling-${["one", "one", "two", "three"][Math.min(3, label.length)]}`, scale)
      : pair
        ? theme.length("--avatar-font-size-scaling-two", 0.4)
        : theme.length("--avatar-font-size-scaling", 0.5))
  // The circle keeps its size: its letter scales with the text size up to 130%, which it still holds
  const { fontScale } = useWindowDimensions()
  // A count under the avatar before it in a group: its "+2" in the middle of what shows, so the "+" is never covered,
  // and no wider than that (about 0.635em a character, with a point of room each side)
  const under = useContext(AvatarUnderContext)
  const covered = label != null && letters != null ? Math.min(under, size / 2) : 0
  const shift = covered / 2
  const drawnSize = Math.min(fontSize * Math.min(fontScale, 1.3), covered > 0 ? (size - covered - 2) / (COUNT_EM * Array.from(letters ?? "").length) : Infinity)
  const placeholder =
    letters != null ? (
      <Letters text={letters} size={size} fontSize={drawnSize} color={colors.text} shift={shift} />
    ) : Icon ? (
      // The web's icon is 0.7 of the circle (`.AvatarIcon`, 1em of a 0.7 font size)
      <Icon size={iconSize ?? size * 0.7} color={colors.text} />
    ) : null
  const showImage = source != null && !failed
  // Cut by the avatar before it in a see-through group: drawn whole as one drawing, masked round that one's circle
  const cut = useContext(AvatarCutContext)
  const maskId = `${gradientId}cut`
  const cutBody =
    cut != null && Icon == null ? (
      <Svg pointerEvents="none" width={size} height={size} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Defs>
          {fill ? (
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={fill[0]} />
              <Stop offset="1" stopColor={fill[1]} />
            </LinearGradient>
          ) : null}
          <Mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={size} height={size}>
            <Rect x={0} y={0} width={size} height={size} fill="#FFFFFF" />
            <Circle cx={cut.x} cy={cut.y} r={cut.r} fill="#000000" />
          </Mask>
          <ClipPath id={`${maskId}clip`}>
            <Circle cx={size / 2} cy={size / 2} r={size / 2} />
          </ClipPath>
        </Defs>
        <G mask={`url(#${maskId})`}>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={fill ? `url(#${gradientId})` : colors.background} />
          {letters != null ? <LettersText text={letters} size={size} fontSize={drawnSize} color={colors.text} shift={shift} /> : null}
          {showImage ? (
            <>
              <SvgImage href={source} x={0} y={0} width={size} height={size} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${maskId}clip)`} />
              <Circle cx={size / 2} cy={size / 2} r={size / 2 - 0.5} fill="none" stroke={theme.color("--avatar-image-border-color")} strokeWidth={1} />
            </>
          ) : null}
        </G>
      </Svg>
    ) : null
  const body = cutBody ?? (
    <>
      {fill ? (
        <Svg pointerEvents="none" width={size} height={size} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={fill[0]} />
              <Stop offset="1" stopColor={fill[1]} />
            </LinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${gradientId})`} />
        </Svg>
      ) : null}
      {/* Over the gradient: on the web an absolutely placed fill paints above an unplaced symbol, so it gets a View */}
      {fill && letters == null ? <View pointerEvents="none">{placeholder}</View> : placeholder}
      {showImage ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, overflow: "hidden" }]}>
          {/* A picture of its own for each address, so a new one fades in afresh */}
          <Picture key={pictureKey} source={source} fade={theme.isAndroid ? (theme.reducedMotion ? 0 : 150) : undefined} onError={() => setFailed(true)} />
          {/* The hairline over the picture, inside its edge, so it does not change the size */}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 1, borderColor: theme.color("--avatar-image-border-color") }]} />
        </View>
      ) : null}
    </>
  )
  const box = [styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: cutBody ? "transparent" : colors.background }, style]
  // The drawn letters are hidden from assistive technologies, so a count with no name is read from the avatar itself
  const spoken = accessibilityLabel ?? name ?? (label ? `+${label}` : undefined)
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        // A small avatar takes touches 44 (48 on Android) around its center
        hitSlop={Math.max(0, ((theme.isAndroid ? 48 : 44) - size) / 2)}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [box, pressed ? styles.pressed : null]}
      >
        {body}
      </Pressable>
    )
  }
  return (
    <View accessible={!!spoken} accessibilityRole="image" accessibilityLabel={spoken} testID={testID} style={box}>
      {body}
    </View>
  )
}

/** Inter's capitals in ems, its cap height (1490 of 2048): the kit's face on every platform. */
const INTER_CAP_HEIGHT = 0.7275

/**
 * The letters, drawn rather than laid out as a line of text: a line's box snaps to the pixel grid by where it stands
 * (on the web up to a point off), so the same letters stood a point high in one circle and low in the next. The
 * messenger centers the glyphs' own bounds in the circle; here the capitals' middle stands on the circle's center (the
 * baseline half a cap height under it) and the advance's middle on its middle, wherever the avatar is.
 */
function Letters({ text, size, fontSize, color, shift }: { text: string; size: number; fontSize: number; color: string; shift?: number }) {
  return (
    <Svg pointerEvents="none" width={size} height={size} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LettersText text={text} size={size} fontSize={fontSize} color={color} shift={shift} />
    </Svg>
  )
}

/** The letters' text in an avatar's drawing, `shift` toward its end (a count in a group, out from under the one before it). */
function LettersText({ text, size, fontSize, color, shift = 0 }: { text: string; size: number; fontSize: number; color: string; shift?: number }) {
  const theme = useTheme()
  const face = theme.font("semibold")
  // On the web an SVG's text takes no family from react-native-web: without one it would be the page's serif
  const font = Platform.OS === "web" ? { ...face, fontFamily: webFontFamily(face.fontFamily) } : face
  return (
    <SvgText x={size / 2 + (isRTL() ? -shift : shift)} y={size / 2 + (fontSize * INTER_CAP_HEIGHT) / 2} textAnchor="middle" fill={color} fontSize={fontSize} {...font}>
      {text}
    </SvgText>
  )
}

/** A count's characters ("+", digits) in Inter SemiBold, each about this much of the font size across. */
const COUNT_EM = 0.635

/**
 * How far a count of the rest in an AvatarGroup lies under the avatar before it, its ring with it: its text stands in
 * the middle of what shows of it. Not part of the API.
 */
const AvatarUnderContext = createContext(0)

/** The size a row gives the avatars in it with no size of their own (a person row's picture). Not exported from the package. */
export const AvatarSizeContext = createContext<number | null>(null)

/**
 * The circle that cuts an avatar, in its own points (the one before it in a see-through AvatarGroup, grown by the
 * cut): what it covers is not drawn, so what is under the group shows. Not part of the API.
 */
const AvatarCutContext = createContext<{ x: number; y: number; r: number } | null>(null)

/** The fill a group stands on where it is not the screen's (a comment pin's): its rings' color unless it sets its own */
export const AvatarRingContext = createContext<string | null>(null)

/** How far a group's avatars overlap where it stands (a comment pin's, one step): its spacing unless it sets its own */
export const AvatarSpacingContext = createContext<number | null>(null)

/**
 * The picture. Android fades it in over `fade` ms, linear, once it has loaded: a device's Image does it itself (its
 * own fade is 300ms), elsewhere the picture's opacity runs. Left out, the platform's own way stays.
 */
/** What tells one picture from another: its address, or the asset a `require()` gives. */
function sourceKey(source: ImageSourcePropType | undefined): string | undefined {
  if (source == null) return undefined
  if (typeof source === "number") return `asset:${source}`
  if (Array.isArray(source)) return source.map((item) => item.uri ?? "").join("|")
  return (source as { uri?: string }).uri ?? JSON.stringify(source)
}

function Picture({ source, fade, onError }: { source: ImageSourcePropType; fade?: number; onError: () => void }) {
  const fades = fade != null && fade > 0 && Platform.OS !== "android"
  const [opacity] = useState(() => new Animated.Value(fades ? 0 : 1))
  return (
    <Animated.Image
      source={source}
      onError={onError}
      fadeDuration={Platform.OS === "android" ? fade : undefined}
      onLoad={fades ? () => Animated.timing(opacity, { toValue: 1, duration: fade, easing: Easing.linear, useNativeDriver: false }).start() : undefined}
      // The whole circle, whatever size the source gives: on the web a `require()`d picture brings its own width and
      // height, and stood at them, so a 240 photo showed its top left corner in a 60 circle
      style={[StyleSheet.absoluteFill, { width: "100%", height: "100%", opacity }]}
      accessibilityIgnoresInvertColors
    />
  )
}

export type AvatarGroupProps = {
  children: ReactNode
  /** The size of every avatar. @default 28 */
  size?: number
  /**
   * The ring that cuts each avatar out of the next one: the color the group stands on. @default the screen's
   * background (`theme.colors.background`); a group on a card passes the card's color. `"transparent"` cuts them
   * see-through, so a group on glass or a picture shows what is under it between them, as a messenger's pictures of
   * who reacted stand in its menu
   */
  cutoutColor?: string
  /** How far each avatar stands from the end of the one before it: negative, they overlap. @default -8 (`--avatar-group-spacing`); -4 in a comment pin (`--comment-pin-people-spacing`) */
  spacing?: number
  /** The width of the cut round each avatar. @default 3 (`--avatar-group-cutout-width`) */
  cutoutWidth?: number
  accessibilityLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * Avatars that overlap, the first on top and each cutting the next by a ring of the screen's background
 * (`--avatar-group-spacing` -8, `--avatar-group-cutout-width` 3, or `cutoutColor` on another fill), as @plexui/ui's
 * AvatarGroup with its default `stack="start"`; they run from the start, so right to left the first stands at the right.
 */
export function AvatarGroup({ children, size: sizeProp, cutoutColor, spacing: spacingProp, cutoutWidth, accessibilityLabel, testID, style }: AvatarGroupProps) {
  const theme = useTheme()
  const standsOn = useContext(AvatarRingContext)
  const spacedBy = useContext(AvatarSpacingContext)
  const size = sizeProp ?? theme.length("--avatar-size", 28)
  const cutout = cutoutWidth ?? theme.length("--avatar-group-cutout-width", 3)
  const spacing = spacingProp ?? spacedBy ?? theme.length("--avatar-group-spacing", -8)
  const items = Children.toArray(children).filter(isValidElement)
  // Each after the first lies under the one before it by the overlap and the cut round that one: a count of the rest
  // stands its text in the middle of what shows (an Avatar's `overflowCount`), its "+" never covered
  const under = Math.max(0, cutout - spacing)
  const sized = (child: ReactElement, index: number) => {
    const own = isValidElement<AvatarProps>(child) && child.type === Avatar ? <Avatar {...child.props} size={child.props.size ?? size} /> : child
    return index === 0 ? own : <AvatarUnderContext.Provider value={under}>{own}</AvatarUnderContext.Provider>
  }
  if (cutoutColor === "transparent") {
    // See-through: each avatar is drawn without what the one before it covers, grown by the cut. The one before stands
    // `spacing` from its start (at its right in a right-to-left layout), the two on the row's middle; each at its own
    // size, so an avatar that sets one is cut where the one before it really is
    const sizes = items.map((child) => (isValidElement<AvatarProps>(child) && child.type === Avatar ? (child.props.size ?? size) : size))
    const rtl = isRTL()
    const cut = (index: number) => {
      const before = sizes[index - 1]
      const own = sizes[index]
      return { x: rtl ? own + spacing + before / 2 : -before / 2 - spacing, y: own / 2, r: before / 2 + cutout }
    }
    return (
      <View accessibilityRole="list" accessibilityLabel={accessibilityLabel} testID={testID} style={[styles.group, style]}>
        {items.map((child, index) => (
          <View key={child.key ?? index} style={{ marginStart: index === 0 ? 0 : spacing, zIndex: items.length - index }}>
            <AvatarCutContext.Provider value={index === 0 ? null : cut(index)}>{sized(child, index)}</AvatarCutContext.Provider>
          </View>
        ))}
      </View>
    )
  }
  // The web's `--avatar-group-cutout-color` is its surface, a card's gray at night: on a phone's screen the ring would
  // draw a gray outline round each avatar, so it is the screen's own background, or the fill it stands in (a pin's)
  const ring = cutoutColor ?? standsOn ?? theme.colors.background
  return (
    // The group's box is the avatars' own, as the web's: the rings stand over its edges
    <View accessibilityRole="list" accessibilityLabel={accessibilityLabel} testID={testID} style={[styles.group, style]}>
      {items.map((child, index) => (
        <View
          key={child.key ?? index}
          style={{
            // The ring of the background around each avatar cuts it out of the next one; the rings on both sides
            // come out of the step, so the avatars stand the web's 8 over each other
            marginVertical: -cutout,
            marginStart: index === 0 ? -cutout : spacing - 2 * cutout,
            marginEnd: index === items.length - 1 ? -cutout : 0,
            // Each stands over the next, which its ring cuts, as the web's group stacks them
            zIndex: items.length - index,
            padding: cutout,
            borderRadius: size / 2 + cutout,
            backgroundColor: ring,
          }}
        >
          {sized(child, index)}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pressed: { opacity: 0.7 },
  group: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start" },
})
