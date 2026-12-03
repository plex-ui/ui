import { createContext, createElement, memo, useContext, type ComponentType, type ReactNode } from "react"
import { Platform, StyleSheet, type StyleProp, type ViewStyle } from "react-native"
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Polyline, Rect } from "react-native-svg"
import { useTheme } from "../../theme/ThemeProvider"
import { glyphBounds, type GlyphBounds } from "../../internal/glyphBounds"

export type IconProps = {
  /** Width and height in px. Defaults to the size the surrounding control gives its icons, else 24. */
  size?: number
  /** Defaults to the color of the surrounding control's label, else the primary text color. */
  color?: string
  /** Stroke width in the icon's viewBox units. Lucide uses its original stroke geometry when set; filled shapes keep their fill. */
  strokeWidth?: number
  /** Lucide's original strokes: thin (1), regular (2), or semibold (2.5), scaled with the icon. Explicit strokeWidth wins. */
  weight?: "thin" | "regular" | "semibold"
  /** Keep the stroke width in display points as size changes. Lucide uses its original default width (2) when strokeWidth and weight are omitted. */
  absoluteStrokeWidth?: boolean
  style?: StyleProp<ViewStyle>
  /** Names the icon for assistive technologies; without it the icon is decorative and hidden from them. */
  accessibilityLabel?: string
  testID?: string
}

export type IconComponent = ComponentType<IconProps> & {
  iconName: string
  /** The share of the icon's box its drawing covers on each side (0 to 1), measured once from its shapes; null when unread */
  glyph?: () => GlyphBounds | null
}

/** [tag, props, children]: a fill or stroke of 0 is the icon's color, 1 the theme's accent. */
export type IconNode = [string, Record<string, string | number>, IconNode[]?]

type IconDefaults = {
  size?: number
  color?: string
  /** `semibold` draws a stroked icon's lines a quarter heavier: Material's active icon when it has no filled form. */
  weight?: "regular" | "semibold"
}

const IconContext = createContext<IconDefaults>({})

/** Sets the size and color of the icons inside (a Button gives its label's color and its icon size). */
export function IconDefaultsProvider({ size, color, weight, children }: IconDefaults & { children?: ReactNode }) {
  return <IconContext.Provider value={{ size, color, weight }}>{children}</IconContext.Provider>
}

const ELEMENTS: Record<string, ComponentType<never>> = {
  path: Path as unknown as ComponentType<never>,
  g: G as unknown as ComponentType<never>,
  rect: Rect as unknown as ComponentType<never>,
  circle: Circle as unknown as ComponentType<never>,
  ellipse: Ellipse as unknown as ComponentType<never>,
  line: Line as unknown as ComponentType<never>,
  polyline: Polyline as unknown as ComponentType<never>,
  polygon: Polygon as unknown as ComponentType<never>,
}

function renderNodes(nodes: IconNode[], color: string, accent: string, keyPrefix = "", strokeScale = 1, strokeWidth?: number): ReactNode[] {
  return nodes.map(([tag, props, children], index) => {
    const resolved: Record<string, string | number> = {}
    for (const [name, value] of Object.entries(props)) {
      resolved[name] =
        (name === "fill" || name === "stroke") && typeof value === "number"
          ? value === 0
            ? color
            : accent
          : name === "strokeWidth" && (strokeWidth != null || strokeScale !== 1)
            ? strokeWidth != null ? strokeWidth * strokeScale : Number.isFinite(Number(value)) ? Number(value) * strokeScale : value
            : value
    }
    if (strokeWidth != null && resolved.stroke != null && resolved.stroke !== "none") resolved.strokeWidth = strokeWidth * strokeScale
    // A zero-width stroke must disappear on Core Graphics too, where a zero line width can draw a hairline.
    if (resolved.strokeWidth === 0 && resolved.stroke != null) resolved.stroke = "none"
    const element = ELEMENTS[tag]
    if (!element) return null
    const key = `${keyPrefix}${index}`
    return createElement(element, { key, ...resolved } as never, children ? renderNodes(children, color, accent, `${key}.`, strokeScale, strokeWidth) : undefined)
  })
}

/** A named icon is an image for VoiceOver and TalkBack; an unnamed one is hidden from them. */
const nativeA11y = (label: string | undefined) => ({
  accessible: !!label,
  accessibilityLabel: label,
  accessibilityRole: label ? ("image" as const) : undefined,
  importantForAccessibility: label ? ("yes" as const) : ("no-hide-descendants" as const),
  accessibilityElementsHidden: !label,
})

// On the web react-native-svg hands its props to the <svg> as they are, so the native names would reach the DOM (and
// React warns of them): there an icon takes the ARIA attributes instead
const webA11y = (label: string | undefined) =>
  (label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: "false" }) as Record<string, unknown>

/** Makes an icon component from its SVG data (scripts/build-icons.mjs writes one per icon of the shared sets). */
export function createIcon(name: string, viewBox: string, nodes: IconNode[], strokeNodes?: IconNode[]): IconComponent {
  const viewWidth = Number(viewBox.trim().split(/[\s,]+/)[2])
  const Icon = memo(function Icon({ size, color, strokeWidth, weight, absoluteStrokeWidth = false, style, accessibilityLabel, testID }: IconProps) {
    const theme = useTheme()
    const defaults = useContext(IconContext)
    const px = size ?? defaults.size ?? 24
    const fill = color ?? defaults.color ?? theme.colors.text
    const width = typeof strokeWidth === "number" && Number.isFinite(strokeWidth) && strokeWidth >= 0 ? strokeWidth : undefined
    const ownWeight = weight === "thin" || weight === "regular" || weight === "semibold" ? weight : undefined
    const customStroke = width != null || absoluteStrokeWidth || ownWeight != null
    const drawing = customStroke && strokeNodes ? strokeNodes : nodes
    // Match Lucide's absoluteStrokeWidth without relying on SVG vector-effect support on native platforms.
    const chosenWeight = ownWeight ?? (absoluteStrokeWidth ? "regular" : defaults.weight)
    const weightScale = width != null ? 1 : chosenWeight === "thin" ? 0.5 : chosenWeight === "semibold" ? 1.25 : 1
    const strokeScale = weightScale * (absoluteStrokeWidth && px > 0 && Number.isFinite(px) && viewWidth > 0 && Number.isFinite(viewWidth) ? viewWidth / px : 1)
    return (
      <Svg
        width={px}
        height={px}
        viewBox={viewBox}
        // Its own size and no margins, inline: a page's stylesheet (the docs' phone menu sizes `[role="menu"] svg`)
        // does not reach a web icon then
        style={StyleSheet.flatten([styles.reset, { width: px, height: px }, style])}
        testID={testID}
        {...(Platform.OS === "web" ? webA11y(accessibilityLabel) : nativeA11y(accessibilityLabel))}
      >
        {renderNodes(drawing, fill, theme.colors.accent, "", strokeScale, width)}
      </Svg>
    )
  }) as unknown as IconComponent
  ;(Icon as { displayName?: string }).displayName = name
  Icon.iconName = name
  let glyph: GlyphBounds | null | undefined
  Icon.glyph = () => {
    if (glyph !== undefined) return glyph
    const [minX = 0, minY = 0, width = 24, height = 24] = viewBox.split(/[\s,]+/).map(Number)
    const box = glyphBounds(nodes)
    glyph =
      box && width > 0 && height > 0
        ? { left: (box.left - minX) / width, top: (box.top - minY) / height, right: (box.right - minX) / width, bottom: (box.bottom - minY) / height }
        : null
    return glyph
  }
  return Icon
}

const styles = StyleSheet.create({ reset: { margin: 0, flexShrink: 0 } })
