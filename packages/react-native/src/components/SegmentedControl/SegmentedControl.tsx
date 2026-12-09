import { createContext, isValidElement, useContext, useEffect, useRef, useState, type ComponentRef, type ReactElement, type ReactNode } from "react"
import { Animated, Easing, I18nManager, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { CssSlide } from "../../internal/CssSlide"
import { childrenOfType, isRenderable, textOf } from "../../internal/children"
import { isRTL } from "../../internal/direction"
import { Glass } from "../../internal/Glass"
import { maskedViewModule, swiftUIModule, type SwiftUIModule } from "../../internal/optional"
import { REFRACTION_TOKEN, refractionFilter, refractsBackdrop } from "../../internal/refraction"
import { COPY, LensHole, LensStrips, lensLook, springOf, useSelectionLens, type LensBox, type LensLook } from "../../internal/selectionLens"
import { curves } from "../../internal/motion"
import { useTabKeys } from "../../internal/tabKeys"
import { accentText, barShadow, barSurface, withAlpha } from "../../theme/material"
import { useTheme, useThemeOverrides } from "../../theme/ThemeProvider"
import type { SelectionColor, Theme } from "../../theme/types"
import { BarItemContext, type ControlSize } from "../Button/Button"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text, textStyle } from "../Text/Text"

export type SegmentedControlProps<T extends string> = {
  /** The value of the selected segment (controlled). */
  value: T
  /** Called with the value of the segment a person selects. */
  onChange?: (nextValue: T) => void
  /** Called on any press of the control, even when the value stays. */
  onClick?: () => void
  /** The name of the control for assistive technology. */
  "aria-label": string
  /**
   * The two sizes of the iOS segmented control: `sm` and smaller the small 32pt one, `md` and larger the large 48pt one
   * (49 with `mobileMaterial="flat"`); in a Toolbar.Row `md` is a 44pt glass one, as tall as the glass filters, whose chips take its 15pt Medium labels. On Android the capsule: 32dp at `sm` and smaller, 36 at `md`, 40 at `lg`,
   * 44 above; in a bar's row of controls the height of its circles.
   * @default "md"
   */
  size?: ControlSize
  /** Disables every segment. */
  disabled?: boolean
  /** Fills the row, the segments sharing its width. */
  block?: boolean
  /** Kept for the API of @plexui/ui: a phone's segmented control is always a capsule. */
  pill?: boolean
  /**
   * The large control is the glass capsule of iOS 26 apps and the small one the plain capsule of SwiftUI's segmented
   * Picker; `flat` gives the large one the plain look of `.controlSize(.large)`, `glass` gives the small one glass. In
   * a Toolbar the control is the large glass one. @default "glass" at md and larger, "flat" at sm and smaller
   */
  mobileMaterial?: "glass" | "flat"
  /**
   * `equal` gives every segment the widest one's width, as UISegmentedControl; `content` each its own label's.
   * @default "equal"
   */
  mobileSegmentWidth?: "equal" | "content"
  /**
   * Draws each tab's `badge`: a count in a small capsule after its label, as a messenger's folder tabs set their
   * unread counts; each segment then takes its own width (`mobileSegmentWidth` content), 10 beside its label and
   * count. Off, the count is only read with the segment's name, as the native controls draw none. @default false
   */
  showBadges?: boolean
  /**
   * The drawn counts' color. `label`: the label's on the selected segment, the secondary one on the others (Android:
   * the selected segment's ink, the gray on the others), so a count changes with the selection. `accent`: one accent
   * capsule with white digits on every segment, as TabBar's `badgeColor="accent"`, the same whichever is selected.
   * The accent capsule is a color role of its own: `--segmented-control-badge-background` and
   * `--segmented-control-badge-color`, the accent (`--color-accent`) and its words by default, so a selection
   * recolored through `--color-background-accent-solid` (Android's chosen segment, Material's primary) keeps the counts
   * in the accent.
   * @default "label"
   */
  badgeColor?: "label" | "accent"
  /**
   * Android: the selection's color, as TabBar's `selectionColor`. `accent`: the chosen segment a pill of the accent at
   * 12% with its label in the accent's words. `primary`: the ink, the pill the text color at 12% and the label in the
   * text color, for a control the accent would stand out on (a colored page; a teammate's). Tabs over pages take it for
   * the chosen tab's words and its line. iOS's thumb is neutral either way. @default "accent"
   */
  selectionColor?: SelectionColor
  /**
   * Where the thumb stands while something else moves the selection, as a fractional index of the segments in their
   * order: a pager under the control passes its scroll position (`Pager`'s `onPageScroll`), 1.5 halfway from the
   * second segment to the third, and the thumb follows the finger, taking each width between, as Material's tab
   * indicator follows a pager. Unset or at the selected index, the thumb slides to the selection as usual.
   */
  position?: number
  /**
   * iOS: draws the system control instead of the kit's, SwiftUI's segmented Picker through @expo/ui (an optional peer,
   * in Expo Go): its thumb, its lens under a finger and its Liquid Glass exactly as the iPhone draws them, in the
   * system's font. The size and `mobileMaterial` choose the same control (small, large, flat; glass through
   * `.glassEffect()`), and its segments are always equal. The kit's control stays where the system one cannot follow:
   * without @expo/ui, off an iPhone (Android, the web), with a disabled segment, a segment with a symbol and no label,
   * drawn counts (`showBadges`) or a pager's `position`.
   * @default the theme's `--mobile-system-controls` ("on"), else false
   */
  system?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
  /** `SegmentedControl.Tab` elements. */
  children: ReactNode
}

export type SegmentedControlBadgeProp = ReactNode | { content: ReactNode }

export type SegmentedControlOptionProps = {
  value: string
  /** The name of the segment for assistive technology, for a symbol alone. */
  "aria-label"?: string
  /** The label. */
  children?: ReactNode
  /** A symbol before the label; with a label, iOS shows the symbol alone, as UISegmentedControl. */
  icon?: ReactNode
  /**
   * A count. Read with the segment's name; drawn only with the control's `showBadges`, as the native controls (iOS and
   * Material alike) draw none.
   */
  badge?: SegmentedControlBadgeProp
  disabled?: boolean
  testID?: string
}

/** The metrics of one look of the iOS control (touch.css, the phone layer of the segmented control). */
type Look = {
  height: number
  /** The thumb's inset from the capsule. */
  gutter: number
  gap: number
  /** Air beside a label inside its segment. */
  optionGutter: number
  fontSize: number
  lineHeight: number
  weight: "medium" | "semibold"
  selectedWeight: "medium" | "semibold"
  glass: boolean
  /** The plain fill of the capsule (the small control's, also under the small glass). */
  fill?: string
  thumb: string
  duration: number
  /** How the thumb lifts into a lens under a finger (SEGMENT_LENS, LARGE_LENS, FLAT_LENS), as iOS 27.2's does. */
  lens: SegmentLens
}

type IOSKind = "small" | "flat" | "large" | "row"

function iosKind(size: ControlSize, material: "glass" | "flat" | undefined, inBar: boolean, inRow: boolean): IOSKind {
  const small = ["3xs", "2xs", "xs", "sm"].includes(size)
  // In a bar's own row every control is the large glass one (touch.css). In a Toolbar.Row the md control is a 44pt
  // glass one, as tall as the search field, the glass filters and the bar's circles (Maps, measured on an iPhone at
  // 3x), its labels the large control's 15 Medium (Calendar's), which a chip in the row takes too, so the rows of one
  // bar stand as tall and read alike (owner 01.12); flat there is the small plain one, the other sizes keep theirs
  return inBar && !inRow ? "large" : inRow && size === "md" ? (material === "flat" ? "small" : "row") : small ? "small" : material === "flat" ? "flat" : "large"
}

function iosLook(theme: Theme, size: ControlSize, material: "glass" | "flat" | undefined, inBar: boolean, inRow: boolean): Look {
  const kind = iosKind(size, material, inBar, inRow)
  if (kind === "large" || kind === "row") {
    const row = kind === "row"
    return {
      height: row ? 44 : 48,
      gutter: 4,
      gap: 8,
      optionGutter: row ? 12 : 4,
      fontSize: 15,
      lineHeight: 20,
      weight: "medium",
      selectedWeight: "medium",
      glass: true,
      fill: theme.color("--segmented-control-mobile-glass-background"),
      thumb: theme.color("--segmented-control-mobile-thumb-background"),
      duration: 300,
      lens: LARGE_LENS,
    }
  }
  return {
    height: kind === "small" ? 32 : 49,
    gutter: 2,
    gap: 4,
    optionGutter: 9,
    fontSize: 13,
    lineHeight: 18,
    weight: "medium",
    selectedWeight: "semibold",
    glass: kind === "small" && material === "glass",
    fill: theme.color("--segmented-control-mobile-plain-background"),
    thumb: theme.color("--segmented-control-mobile-plain-thumb-background"),
    duration: 250,
    lens: kind === "small" ? SEGMENT_LENS : FLAT_LENS,
  }
}

type ControlContext = { inRow: boolean; /** The bar's side padding, which tabs reach past to the screen's edges. */ edge?: { left: number; right: number } }
/** A Toolbar.Row tells the control in it that it is in a row, not in the bar's own row. */
export const SegmentedControlRowContext = createContext<ControlContext>({ inRow: false })

function SegmentedControlTab(_: SegmentedControlOptionProps): ReactElement | null {
  // Drawn by SegmentedControl
  return null
}
SegmentedControlTab.displayName = "SegmentedControl.Tab"

const badgeText = (badge: SegmentedControlBadgeProp): string | undefined => {
  const content = badge && typeof badge === "object" && !isValidElement(badge) && "content" in badge ? badge.content : badge
  return textOf(content as ReactNode) || undefined
}

/** The accessible name: the label's text, read through elements (iOS shows a symbol alone), then the badge. */
const optionName = (option: SegmentedControlOptionProps) => {
  const label = option["aria-label"] ?? (textOf(option.children) || undefined)
  const count = option.badge != null ? badgeText(option.badge) : undefined
  return label && count ? `${label}, ${count}` : label
}

/**
 * A segmented control: on iOS the small plain capsule of SwiftUI's segmented Picker (32pt) or the large glass one of
 * iOS 26 apps (48pt; 44 in a Toolbar.Row, as tall as the filter chips there, which take its type), its thumb sliding to the selection; on Android a segmented capsule, white
 * with a sliding pill of the accent. Props follow @plexui/ui (`SegmentedControl` and `SegmentedControl.Tab`).
 */
function SegmentedControlRoot<T extends string>({
  value,
  onChange,
  onClick,
  "aria-label": ariaLabel,
  size = "md",
  disabled = false,
  block = false,
  mobileMaterial,
  mobileSegmentWidth = "equal",
  showBadges = false,
  badgeColor = "label",
  selectionColor = "accent",
  position,
  system,
  style,
  testID,
  children,
}: SegmentedControlProps<T>) {
  const theme = useTheme()
  const options = childrenOfType<SegmentedControlOptionProps>(children, SegmentedControlTab).map((child) => child.props)
  const select = (option: SegmentedControlOptionProps) => {
    onClick?.()
    if (option.value !== value && !option.disabled && !disabled) onChange?.(option.value as T)
  }
  const keys = useTabKeys(
    options.map((option) => ({ value: option.value, disabled: disabled || option.disabled })),
    value,
    (next) => {
      const option = options.find((candidate) => candidate.value === next)
      if (option) select(option)
    },
  )
  // Drawn counts differ from tab to tab, so each segment takes its own width with them, as a messenger's folder tabs
  const counted = showBadges && options.some((option) => option.badge != null)
  // The web places the thumb from the left: right to left it counts from the right end (native rows flip `start`)
  // (the control's own element: react-native-web's layout events carry no currentTarget)
  const root = useRef<ComponentRef<typeof View>>(null)
  const [rtl, setRTL] = useState(false)
  const onLayout =
    Platform.OS === "web"
      ? () => {
          const next = isRTL(root.current)
          setRTL((old) => (old === next ? old : next))
        }
      : undefined
  // Tabs over pages: Material's primary tabs on Android where the control in a Toolbar.Row follows a pager
  // (`position`), and wherever a brand asks for them (`--segmented-control-style: tabs`)
  const { inRow } = useContext(SegmentedControlRowContext)
  const style_ = theme.token("--segmented-control-style")
  const tabs = style_ === "tabs" || (style_ !== "segmented" && theme.isAndroid && inRow && position != null)
  const common = { options, value, select, keys, disabled, block, equal: mobileSegmentWidth === "equal" && !counted, showBadges, badgeColor, selection: selectionColor, position, rtl }
  // The system control, where it can show everything the segments ask for
  const ui = !tabs && theme.isIOS && (system ?? theme.token("--mobile-system-controls") === "on") ? swiftUIModule() : null
  // SwiftUI's segments are words alone, read as they are, and it speaks of a change only: a segment named apart from
  // its words (`aria-label`, a badge) or a press on the selected one (`onClick`) keeps the kit's control
  const followed = options.every(
    (option) => !option.disabled && option["aria-label"] == null && option.badge == null && (typeof option.children === "string" || typeof option.children === "number"),
  )
  if (ui && followed && !counted && position == null && onClick == null) {
    return (
      <SystemControl ui={ui} options={options} value={value} select={select} disabled={disabled} block={block} size={size} material={mobileMaterial} label={ariaLabel} style={style} testID={testID} />
    )
  }
  return (
    <View ref={root} accessibilityRole="tablist" aria-label={ariaLabel} accessibilityState={{ disabled }} testID={testID} onLayout={onLayout} style={[block ? styles.block : styles.hug, style]}>
      {tabs ? (
        <TabsControl {...common} />
      ) : theme.isAndroid ? (
        <AndroidControl {...common} size={size} />
      ) : (
        <IOSControl {...common} size={size} material={mobileMaterial} />
      )}
    </View>
  )
}
SegmentedControlRoot.displayName = "SegmentedControl"

/**
 * The system control (`system`): SwiftUI's segmented Picker in a Host, the size and the glass the kit's control would
 * take there (`iosKind`), so either stands alike in a layout. Its thumb, lens, press and keyboard are the system's.
 */
function SystemControl({
  ui,
  options,
  value,
  select,
  disabled,
  block,
  size,
  material,
  label,
  style,
  testID,
}: {
  ui: SwiftUIModule
  options: SegmentedControlOptionProps[]
  value: string
  select: (option: SegmentedControlOptionProps) => void
  disabled: boolean
  block: boolean
  size: ControlSize
  material?: "glass" | "flat"
  label?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}) {
  const theme = useTheme()
  const inBar = !!useContext(BarItemContext)
  const { inRow } = useContext(SegmentedControlRowContext)
  const kind = iosKind(size, material, inBar, inRow)
  const m = ui.modifiers
  // The large control is the glass capsule (`.glassEffect()` over `.controlSize(.large)`), flat the plain large one, the
  // small one plain unless `mobileMaterial="glass"`
  const glass = kind === "large" || kind === "row" || (kind === "small" && material === "glass")
  const modifiers = [
    m.pickerStyle("segmented"),
    m.controlSize(kind === "small" ? "regular" : "large"),
    ...(block ? [m.frame({ maxWidth: Infinity })] : []),
    ...(glass ? [m.glassEffect()] : []),
    ...(disabled ? [m.disabled(true)] : []),
    ...(label ? [m.accessibilityLabel(label)] : []),
  ]
  // The picker keeps the segment a finger chose until it is told otherwise: what it shows is the finger's choice for a
  // render, then the value again, so a value the app keeps (no onChange, a change it turns down) takes the picker back
  const [chosen, setChosen] = useState<string | null>(null)
  useEffect(() => {
    if (chosen == null) return
    // Once the picker has had the finger's choice, the next frame hands it the value
    const frame = requestAnimationFrame(() => setChosen(null))
    return () => cancelAnimationFrame(frame)
  }, [chosen, value])
  return (
    <ui.Host matchContents={block ? { vertical: true } : true} colorScheme={theme.scheme === "dark" ? "dark" : "light"} testID={testID} style={[block ? styles.block : styles.hug, style]}>
      <ui.Picker
        selection={chosen ?? value}
        onSelectionChange={(next) => {
          const option = options.find((candidate) => candidate.value === next)
          if (!option) return
          setChosen(next)
          select(option)
        }}
        modifiers={modifiers}
      >
        {options.map((option) => (
          // iOS draws a segmented Picker's words itself, in the system's face: no font reaches them
          <ui.Text key={option.value} modifiers={[m.tag(option.value)]}>
            {String(option.children)}
          </ui.Text>
        ))}
      </ui.Picker>
    </ui.Host>
  )
}

type ControlProps = {
  options: SegmentedControlOptionProps[]
  value: string
  select: (option: SegmentedControlOptionProps) => void
  keys: ReturnType<typeof useTabKeys>
  disabled: boolean
  block: boolean
  equal: boolean
  showBadges: boolean
  badgeColor: "label" | "accent"
  /** Android: the selection in the accent or in the ink (`selectionColor`). */
  selection: SelectionColor
  position?: number
  rtl: boolean
}

/** The web's thumb from the left: right to left, its offset from the start counted back from the track's right end. */
const fromLeft = (rtl: boolean, x: number, width: number, track: number) => (rtl ? track - x - width : x)

/**
 * The thumb's frame between two segments at a fractional `position`, from each segment's start and width in their
 * order; undefined until every segment is measured.
 */
function frameBetween(starts: number[], widths: (number | undefined)[], position: number) {
  if (!widths.length || widths.some((w) => w == null)) return undefined
  const last = widths.length - 1
  const at = Math.max(0, Math.min(last, position))
  const i = Math.min(Math.floor(at), last)
  const j = Math.min(i + 1, last)
  const t = at - i
  return { x: starts[i] + (starts[j] - starts[i]) * t, width: widths[i]! + (widths[j]! - widths[i]!) * t }
}

/** Whether a position sets the thumb apart from the selection, so the thumb follows it at once. */
const following = (position: number | undefined, index: number) => position != null && index >= 0 && Math.abs(position - index) > 0.001

function IOSControl({ options, value, select, keys, disabled, block, equal, showBadges, badgeColor, size, material, position, rtl }: ControlProps & { size: ControlSize; material?: "glass" | "flat" }) {
  const theme = useTheme()
  const inBar = !!useContext(BarItemContext)
  const { inRow } = useContext(SegmentedControlRowContext)
  const look = iosLook(theme, size, material, inBar, inRow)
  // The widths of the labels, measured, for equal segments; the widths of the segments, for the thumb
  const [labels, setLabels] = useState<Record<string, number>>({})
  const [widths, setWidths] = useState<Record<string, number>>({})
  const widest = Math.max(0, ...options.map((option) => labels[option.value] ?? 0))
  const optionRadius = look.height / 2 - look.gutter
  // A drawn count ends a label in a capsule of its own: the thumb keeps 10 beside the label and the capsule, so the
  // capsule does not touch the thumb's end
  const gutter = showBadges && options.some((option) => option.badge != null) ? Math.max(look.optionGutter, 10) : look.optionGutter
  // The large glass control: held, its thumb lifts into the lens and the capsule grows 5% and eases back, as iOS
  // 27.2's (LARGE_LENS; owner 25.11 had a press's scale snap back in one frame, which the lens's spring does not); with
  // Reduce Motion the held label fades to 20%, as UISegmentedControl dims a segment under the finger
  const largeGlass = look.glass && look.height >= 40
  const [held, setHeld] = useState<string | null>(null)
  // In a browser the large control's thumb darkens what shows through the glass under it, as iOS 27.2's does over any
  // ground (THUMB_FILTER), unless a brand sets the thumb's fill
  const overrides = useThemeOverrides()
  const webThumb = Platform.OS === "web" && largeGlass && overrides?.["--segmented-control-mobile-thumb-background"] == null
  const thumbToken = webThumb ? theme.token("--segmented-control-mobile-web-thumb-backdrop-filter") : undefined
  const thumbFilter = typeof thumbToken === "string" ? thumbToken : THUMB_FILTER[theme.scheme === "dark" ? "dark" : "light"]
  const thumbFill = (
    webThumb
      ? { backgroundColor: theme.color("--segmented-control-mobile-web-thumb-background", "transparent"), backdropFilter: thumbFilter, WebkitBackdropFilter: thumbFilter }
      : { backgroundColor: look.thumb }
  ) as ViewStyle
  // The thumb's place from the segments in their order, so a reorder moves it even when no box changes size
  const index = options.findIndex((option) => option.value === value)
  const measured = index >= 0 && options.slice(0, index + 1).every((option) => widths[option.value] != null)
  const left = measured ? look.gutter + options.slice(0, index).reduce((sum, option) => sum + widths[option.value] + look.gap, 0) : 0
  const follow = following(position, index)
  const starts = options.map((_, i) => look.gutter + options.slice(0, i).reduce((sum, option) => sum + (widths[option.value] ?? 0) + look.gap, 0))
  const between = follow ? frameBetween(starts, options.map((option) => widths[option.value]), position!) : undefined
  const selected = between ?? (measured ? { x: left, width: widths[value] } : undefined)
  const selectedX = selected?.x
  const selectedWidth = selected?.width
  // The thumb lifts into a lens under a finger (look.lens): its segments laid out for it, once all are measured, the
  // thumb's place and the track's height
  const [trackHeight, setTrackHeight] = useState<number | null>(null)
  const boxes: LensBox[] | undefined =
    look.lens && trackHeight != null && options.every((option) => widths[option.value] != null)
      ? options.map((option, i) => ({
          value: option.value,
          disabled: disabled || !!option.disabled,
          y: look.gutter,
          height: trackHeight - 2 * look.gutter,
          left: starts[i],
          right: starts[i] + widths[option.value],
        }))
      : undefined
  const lens = useSelectionLens({
    boxes,
    pill: boxes?.[index],
    reducedMotion: theme.reducedMotion,
    // A drag let go over a segment selects it, as a tap on it does
    release: (box) => {
      const option = options.find((each) => each.value === box.value)
      if (option) select(option)
    },
    look: look.lens,
    // A slide of the thumb (a tap, the keyboard) eases as it did; only a finger's lens draws the thumb
    slideEngages: false,
  })
  const lensed = !!boxes && lens.engaged
  const lifts = !!boxes && !theme.reducedMotion
  // A phone's lens draws the labels it covers again, cut to its shape, and the others round it (masks)
  const masking = theme.isIOS && look.lens ? maskedViewModule() : null
  const [x] = useState(() => new Animated.Value(0))
  const [width] = useState(() => new Animated.Value(0))
  const placed = useRef(false)
  useEffect(() => {
    // The web's thumb slides in CSS
    if (selectedX == null || selectedWidth == null || Platform.OS === "web") return
    // Under a lifted lens the thumb is hidden: it stands at once where the lens will settle
    if (!placed.current || theme.reducedMotion || follow || lensed) {
      x.stopAnimation()
      width.stopAnimation()
      x.setValue(selectedX)
      width.setValue(selectedWidth)
      placed.current = true
      return
    }
    // The thumb eases (CSS `ease`): in 300ms on the large control, 250 on the small one. The lens's own curve (fast,
    // then a long settle) reads as a jump and a crawl when no lens is drawn over it (owner, 24.11)
    const easing = Easing.bezier(0.25, 0.1, 0.25, 1)
    Animated.parallel([
      Animated.timing(x, { toValue: selectedX, duration: look.duration, easing, useNativeDriver: false }),
      Animated.timing(width, { toValue: selectedWidth, duration: look.duration, easing, useNativeDriver: false }),
    ]).start()
  }, [selectedX, selectedWidth, look.duration, theme.reducedMotion, follow, lensed, x, width])
  // The segments take the capsule's whole height, so a press anywhere on it lands (the thumb keeps its inset); a
  // minimum, so text a person enlarges is not cut
  const track: ViewStyle = {
    minHeight: look.height,
    paddingHorizontal: look.gutter,
    gap: look.gap,
    flexDirection: "row",
    borderRadius: look.height / 2,
    borderCurve: "continuous",
  }
  // UISegmentedControl keeps its type at a large text size; a label here grows until it fills its segment
  const maxScale = look.height / look.lineHeight
  const { back: _back, rest: lensRest, scale: lensScale, ...lensPlace } = lens.place
  // A segment's label: its symbol or its words, and its count; `asSelected`, as the selected segment draws it
  const labelOf = (option: SegmentedControlOptionProps, asSelected = false) => {
    const isSelected = asSelected || option.value === value
    const off = disabled || !!option.disabled
    const color = off ? theme.color("--alpha-20") : theme.colors.text
    return (
      <>
        {isRenderable(option.icon) ? (
          <IconDefaultsProvider size={20} color={color}>
            {option.icon}
          </IconDefaultsProvider>
        ) : (
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={maxScale}
            color={color}
            weight={isSelected ? look.selectedWeight : look.weight}
            style={{ fontSize: look.fontSize, lineHeight: look.lineHeight }}
          >
            {option.children}
          </Text>
        )}
        {showBadges ? <SegmentCount badge={option.badge} selected={isSelected} off={off} color={badgeColor} /> : null}
      </>
    )
  }
  // Equal segments take the widest label as the selected segment draws it (its weight is heavier), each measured
  // apart from the segments it sizes: one measured in its segment would shrink with it once cut, as iOS measures a cut
  // label by what it shows
  const sizer =
    equal && !block ? (
      <View pointerEvents="none" {...COPY} style={styles.sizer}>
        <View style={styles.sizerRow}>
          {options.map((option) => (
            <View
              key={option.value}
              onLayout={(event: LayoutChangeEvent) => {
                const w = Math.ceil(event.nativeEvent.layout.width)
                setLabels((prev) => (prev[option.value] === w ? prev : { ...prev, [option.value]: w }))
              }}
              style={styles.label}
            >
              {labelOf(option, true)}
            </View>
          ))}
        </View>
      </View>
    ) : null
  const content = (
    <>
      {sizer}
      {selected && Platform.OS === "web" ? (
        // The web slides the thumb in CSS, off the JavaScript thread
        <CssSlide
          x={fromLeft(rtl, selected.x, selected.width, starts[starts.length - 1] + (widths[options[options.length - 1]?.value] ?? 0) + look.gutter)}
          width={selected.width}
          side="left"
          duration={look.duration}
          easing="cubic-bezier(0.25, 0.1, 0.25, 1)"
          still={theme.reducedMotion || follow || lensed}
          style={[styles.thumb, { top: look.gutter, bottom: look.gutter, borderRadius: optionRadius }, thumbFill, lensed ? styles.hidden : null]}
        />
      ) : selected ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.thumb, { top: look.gutter, bottom: look.gutter, start: x, width, borderRadius: optionRadius, backgroundColor: look.thumb }, lensed ? styles.hidden : null]}
        />
      ) : null}
      {lensed ? (
        // The thumb under a finger: the lens's, fading as it lifts and back as it lets go
        <Animated.View pointerEvents="none" style={[styles.thumb, styles.lensThumb, lensPlace, thumbFill, { opacity: lensRest }]} />
      ) : null}
      {options.map((option) => {
        const isSelected = option.value === value
        const off = disabled || !!option.disabled
        return (
          <Pressable
            key={option.value}
            {...keys({ value: option.value, disabled: off })}
            accessibilityRole="tab"
            accessibilityLabel={optionName(option)}
            accessibilityState={{ selected: isSelected, disabled: off }}
            aria-selected={isSelected}
            disabled={off}
            // Under a finger the thumb lifts into the lens; with Reduce Motion (or before the segments are measured) the
            // large glass control dims the held label, as UISegmentedControl does
            onPressIn={lifts ? (event) => lens.pressIn(option.value, event) : largeGlass ? () => setHeld(option.value) : undefined}
            onPressOut={lifts ? () => lens.pressOut(option.value) : largeGlass ? () => setHeld(null) : undefined}
            // A browser clicks where a drag of the lens began, after the drag has chosen its segment
            onPress={() => {
              if (!lens.dragged()) select(option)
            }}
            testID={option.testID}
            onLayout={(event: LayoutChangeEvent) => {
              const w = event.nativeEvent.layout.width
              setWidths((prev) => (prev[option.value] === w ? prev : { ...prev, [option.value]: w }))
            }}
            style={[
              styles.option,
              { paddingHorizontal: gutter, borderRadius: look.height / 2 },
              block ? styles.grow : equal && widest ? { width: widest + 2 * gutter } : null,
            ]}
          >
            <View
              // A phone's lens draws the labels again while it is up, inside it and round it
              style={[styles.label, held === option.value ? styles.heldLabel : null, lensed && masking ? styles.hidden : null]}
            >
              {labelOf(option)}
            </View>
          </Pressable>
        )
      })}
    </>
  )
  // The labels again where they stand, for a phone's lens: inside it and round it
  const copies = boxes
    ? options.map((option, i) => (
        <View
          key={option.value}
          style={[styles.option, styles.copy, { start: boxes[i].left, width: boxes[i].right - boxes[i].left, height: trackHeight ?? look.height, paddingHorizontal: gutter }]}
        >
          <View style={styles.label}>{labelOf(option)}</View>
        </View>
      ))
    : null
  // The web's lens bends what is under its rim where the browser takes an SVG filter as a backdrop's (Chromium), sized
  // as the lens is: the held segment's, the segments maybe of their own widths
  const lensBox = boxes?.find((box) => box.value === lens.held) ?? boxes?.[index] ?? boxes?.[0]
  const lensGlass =
    Platform.OS === "web" && lensBox && refractsBackdrop() && theme.token(REFRACTION_TOKEN) !== "none"
      ? refractionFilter(lensBox.right - lensBox.left + look.lens.growX, lensBox.height + look.lens.growY, (lensBox.height + look.lens.growY) / 2, {
          magnify: look.lens.magnify,
          bezel: look.lens.bezel,
          thickness: look.lens.thickness,
          dispersion: look.lens.dispersion,
        })
      : null
  const lensLayers = boxes ? (
    <>
      {masking && lensed ? (
        // The labels round a lifted lens, cut away where it stands
        <masking.MaskedView pointerEvents="none" {...COPY} style={StyleSheet.absoluteFill} maskElement={<LensHole place={lensPlace} />}>
          <View style={styles.copyRow}>{copies}</View>
        </masking.MaskedView>
      ) : null}
      {masking && lensed ? (
        <LensStrips lens={lens} place={lensPlace}>
          {copies}
        </LensStrips>
      ) : null}
      {lensGlass && lens.glassy ? (
        // The lens's glass on the web (Chromium): its rim bends what is under it
        <Animated.View pointerEvents="none" style={[styles.lens, lensPlace, { opacity: lens.clear }, { backdropFilter: lensGlass, WebkitBackdropFilter: lensGlass } as ViewStyle]} />
      ) : null}
      {lensed ? <Animated.View pointerEvents="none" style={[styles.lens, lensLook(theme, "--segmented-control-lens"), lensPlace, { opacity: lens.lift }]} /> : null}
    </>
  ) : null
  // The large control's glass a layer under the segments, not around them: in a browser a backdrop filter inside
  // another one sees that one alone, so the thumb beside it filters what shows through the glass, the ground as well.
  // The small glass keeps the control's fill over it: one flat layer, no sheen (touch.css)
  const body = largeGlass ? (
    <View style={[track, block ? styles.stretch : null]}>
      <Glass radius={look.height / 2} fillToken="--segmented-control-mobile-glass-background" pointerEvents="none" refract style={StyleSheet.absoluteFill} />
      {content}
    </View>
  ) : look.glass ? (
    <Glass radius={look.height / 2} refract style={[track, block ? styles.stretch : null]}>
      {look.fill ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: look.height / 2, backgroundColor: look.fill }]} /> : null}
      {content}
    </Glass>
  ) : (
    <View style={[track, { backgroundColor: look.fill }, block ? styles.stretch : null]}>{content}</View>
  )
  // The lens over the track (round the glass, which clips), a finger's drag along it carrying the lens; the large glass
  // capsule grows under the finger (look.lens.scale)
  return (
    <Animated.View
      {...(boxes ? lens.responder : null)}
      onLayout={(event: LayoutChangeEvent) => {
        const h = event.nativeEvent.layout.height
        setTrackHeight((old) => (old === h ? old : h))
      }}
      style={[block ? styles.stretch : null, look.lens.scale ? { transform: [{ scale: lensScale }] } : null]}
    >
      {body}
      {lensLayers}
    </Animated.View>
  )
}

/** A segmented control's lens: how it lifts (LensLook) and how its rim bends what is under it in a browser. */
type SegmentLens = LensLook & { bezel: number; thickness: number; dispersion: number }

/**
 * iOS 27.2's segmented control under a finger (SwiftUI's segmented Picker, measured frame by frame on the simulator,
 * 01.12): a press lifts the small control's thumb at once (within a frame or two) into a clear lens 27pt wider and 17
 * taller than it (89 by 28 to 116 by 45), standing past the track above and below; the track keeps its size, and what
 * is under the lens shows as large as it is, its rim alone bending it. A drag carries the lens and a tap slides it as
 * the tab bar's (useSelectionLens); let go, it settles into the thumb.
 */
const SEGMENT_LENS: SegmentLens = { growX: 27, growY: 17, scale: 0, magnify: 1, lift: springOf(0.1, 1), bezel: 8, thickness: 12, dispersion: 0.12 }
/**
 * The large control's (a Picker in a toolbar, 02.12): its 40pt thumb lifts in 0.16s (no bounce, 90% by 100ms) into a
 * lens 30pt wider and 17 taller (67 by 40 to 97 by 57), what is under it as large as it is, while the glass capsule
 * grows 5% on the press's spring (a slight overshoot) and eases back as the finger lets go.
 */
const LARGE_LENS: SegmentLens = { ...SEGMENT_LENS, growX: 30, scale: 0.05, lift: springOf(0.16, 1) }
/** The flat large control's (`.controlSize(.large)`, 02.12): the large lens (71 by 45 to 102 by 62), the capsule keeping its size. */
const FLAT_LENS: SegmentLens = { ...LARGE_LENS, scale: 0 }

/**
 * The large control's thumb in a browser: a filter over what shows through the glass, as iOS 27.2 darkens it over any
 * ground (ref-app seg-ground, 30.11, the bar's control @3x, track to thumb): in light 130 to 98, 144 to 114, 192 to 169,
 * 249 to 235 (about 1.151 × the track − 52), in dark 31 to 10, 58 to 33, 132 to 99, 182 to 142 (0.874 × − 17), a color
 * more vivid in dark (pink 255 56 99 to 254 17 70). The brightness first, so no step but the last overflows.
 * `--segmented-control-mobile-web-thumb-backdrop-filter` sets it, `--segmented-control-mobile-web-thumb-background` a
 * fill over it.
 */
const THUMB_FILTER = {
  light: "brightness(0.82) contrast(1.404)",
  dark: "brightness(0.771) contrast(1.133) saturate(140%)",
}

/** The height of Android's segmented capsule under its bar (36dp, measured), a step smaller and larger by size. */
const ANDROID_HEIGHT: Record<string, number> = { "3xs": 32, "2xs": 32, xs: 32, sm: 32, md: 36, lg: 40, xl: 44, "2xl": 44, "3xl": 44 }

/**
 * Android's tabs: the pill moves in 320ms on an ease-out quint, the labels' colors blending with it. A press draws
 * nothing: the pill moving is the feedback.
 */
const ANDROID_MOVE = { duration: 320, easing: curves.easeOutQuint }

/**
 * Android's control is a segmented capsule, as the tabs under a bar and a settings row in the content draw it
 * (Material's connected button group has no place in this look): a capsule of the bar's surface (white, a gray at
 * night) with the shadow of the bar's circles, its segments 4dp in, the selected one a pill of the accent at 12% with
 * its label in the accent, the others in the secondary gray. The pill slides to a new selection and takes its width.
 * In a bar's row of controls the capsule takes the height of the circles beside it (46dp).
 */
function AndroidControl({ options, value, select, keys, disabled, block, equal, showBadges, badgeColor, selection, size, position, rtl }: ControlProps & { size: ControlSize }) {
  const theme = useTheme()
  const m = theme.material
  const pill = withAlpha(selection === "primary" ? theme.colors.text : m.primary, 0.12)
  const bar = useContext(BarItemContext)
  const { inRow } = useContext(SegmentedControlRowContext)
  const height = bar && !inRow ? bar.height : (ANDROID_HEIGHT[size] ?? 36)
  const inner = height - 8
  const [widths, setWidths] = useState<Record<string, number>>({})
  // Equal segments that hug their labels all take the widest one's width
  const widest = equal && !block ? Math.max(0, ...Object.values(widths)) : 0
  const [x] = useState(() => new Animated.Value(0))
  const [width] = useState(() => new Animated.Value(0))
  const placed = useRef(false)
  // The pill's place from the segments' widths in their order, 4 in from the capsule's start (react-native-web reports
  // a layout on a resize, not on a move)
  const index = options.findIndex((option) => option.value === value)
  const measured = index >= 0 && options.slice(0, index + 1).every((option) => widths[option.value] != null)
  const follow = following(position, index)
  const starts = options.map((_, i) => 4 + options.slice(0, i).reduce((sum, option) => sum + (widths[option.value] ?? 0), 0))
  const between = follow ? frameBetween(starts, options.map((option) => widths[option.value]), position!) : undefined
  const frameX = between ? between.x : measured ? 4 + options.slice(0, index).reduce((sum, option) => sum + widths[option.value], 0) : undefined
  const frameWidth = between ? between.width : measured ? widths[options[index].value] : undefined
  const frame = frameX != null
  useEffect(() => {
    if (frameX == null || frameWidth == null || Platform.OS === "web") return
    if (!placed.current || theme.reducedMotion || follow) {
      x.stopAnimation()
      width.stopAnimation()
      x.setValue(frameX)
      width.setValue(frameWidth)
      placed.current = true
      return
    }
    const timing = { ...ANDROID_MOVE, useNativeDriver: false }
    Animated.parallel([Animated.timing(x, { ...timing, toValue: frameX }), Animated.timing(width, { ...timing, toValue: frameWidth })]).start()
  }, [frameX, frameWidth, x, width, theme.reducedMotion, follow])
  return (
    <View
      style={[
        styles.androidRow,
        { height, borderRadius: height / 2, backgroundColor: barSurface(m, theme.scheme), boxShadow: barShadow(theme.scheme) },
        block ? styles.stretch : null,
      ]}
    >
      {frame && Platform.OS === "web" ? (
        <CssSlide
          x={fromLeft(rtl, frameX!, frameWidth!, starts[starts.length - 1] + (widths[options[options.length - 1]?.value] ?? 0) + 4)}
          width={frameWidth!}
          side="left"
          duration={ANDROID_MOVE.duration}
          easing="cubic-bezier(0.23, 1, 0.32, 1)"
          still={theme.reducedMotion || follow}
          style={[styles.androidPill, { height: inner, borderRadius: inner / 2, backgroundColor: pill }]}
        />
      ) : frame ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.androidPill, { height: inner, borderRadius: inner / 2, backgroundColor: pill, start: x, width }]}
        />
      ) : null}
      {options.map((option) => (
        <AndroidSegment
          key={option.value}
          option={option}
          selected={option.value === value}
          off={disabled || !!option.disabled}
          framed={frame}
          showBadges={showBadges}
          badgeColor={badgeColor}
          selection={selection}
          height={inner}
          // In a filled row equal segments share the width and the others take their label and share what is left; a
          // control that hugs its segments gives equal ones the widest one's width
          size={block ? (equal ? styles.grow : styles.share) : widest ? { minWidth: widest } : null}
          keys={keys}
          select={select}
          onWidth={(w) => setWidths((prev) => (prev[option.value] === w ? prev : { ...prev, [option.value]: w }))}
        />
      ))}
    </View>
  )
}

type AndroidSegmentProps = {
  option: SegmentedControlOptionProps
  selected: boolean
  off: boolean
  /** The pill is placed: the selected segment draws none of its own. */
  framed: boolean
  showBadges: boolean
  badgeColor: "label" | "accent"
  selection: SelectionColor
  height: number
  size: ViewStyle | null
  keys: ReturnType<typeof useTabKeys>
  select: (option: SegmentedControlOptionProps) => void
  onWidth: (width: number) => void
}

/** One segment of the capsule: its label turns from the gray to the accent as the pill comes, and back as it goes. */
function AndroidSegment({ option, selected, off, framed, showBadges, badgeColor, selection, height, size, keys, select, onWidth }: AndroidSegmentProps) {
  const theme = useTheme()
  const m = theme.material
  const [tint] = useState(() => new Animated.Value(selected ? 1 : 0))
  // It turns only when the choice changes: never on mount, where it starts at its state
  const tintTarget = useRef(selected)
  useEffect(() => {
    if (theme.reducedMotion) {
      tintTarget.current = selected
      tint.stopAnimation()
      tint.setValue(selected ? 1 : 0)
      return
    }
    if (tintTarget.current === selected) return
    tintTarget.current = selected
    const animation = Animated.timing(tint, { toValue: selected ? 1 : 0, ...ANDROID_MOVE, useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [selected, theme.reducedMotion, tint])
  // A tab's label: the inactive gray (#777C7F) to the accent; a disabled segment the ink at 38%
  const idle = theme.colors.labelSecondary
  // The chosen segment's symbol and label in the accent's words color (lighter at night, AA on the dark bar), its pill in
  // the fill (a teammate's); in the ink, the text color
  const chosen = selection === "primary" ? theme.colors.text : accentText(theme)
  const color = off ? withAlpha(m.onSurface, 0.38) : selected ? chosen : idle
  const label = off ? color : tint.interpolate({ inputRange: [0, 1], outputRange: [idle, chosen] })
  return (
    <Pressable
      {...keys({ value: option.value, disabled: off })}
      accessibilityRole="tab"
      accessibilityLabel={optionName(option)}
      accessibilityState={{ selected, disabled: off }}
      aria-selected={selected}
      disabled={off}
      onPress={() => select(option)}
      testID={option.testID}
      onLayout={(event: LayoutChangeEvent) => onWidth(event.nativeEvent.layout.width)}
      style={[
        styles.androidOption,
        { height, borderRadius: height / 2 },
        size,
        // Until the pill is placed the selected segment draws its own
        selected && !framed ? { backgroundColor: withAlpha(selection === "primary" ? theme.colors.text : m.primary, 0.12) } : null,
      ]}
    >
      {isRenderable(option.icon) ? (
        <IconDefaultsProvider size={20} color={color}>
          {option.icon}
        </IconDefaultsProvider>
      ) : null}
      {isRenderable(option.children) ? (
        // An Animated text, so its color can blend: the face, size and tracking of the kit's Text
        <Animated.Text numberOfLines={1} style={[textStyle(theme, { weight: "medium" }), { fontSize: 14, lineHeight: 20, letterSpacing: theme.tracking(14), color: label }]}>
          {option.children}
        </Animated.Text>
      ) : null}
      {showBadges ? <SegmentCount badge={option.badge} selected={selected} off={off} color={badgeColor} /> : null}
    </Pressable>
  )
}

/**
 * Tabs over pages: the names across the row on a hairline, the shown one's label in the ink with a line under it that
 * follows the pages (`position`) and slides to a tab pressed. Android: Material 3's primary tabs (48 tall, Title Small,
 * primary, a 3dp indicator as wide as the label, rounded on top, on an outline-variant divider). Elsewhere, as a brand
 * asks for them: 44 tall, 15/20 semibold, the label color and a 2 line. Tokens: `--segmented-tabs-height`,
 * `--segmented-tabs-color`, `--segmented-tabs-color-on`, `--segmented-tabs-indicator-color`,
 * `--segmented-tabs-indicator-height`, `--segmented-tabs-divider-color`.
 */
function TabsControl({ options, value, select, keys, disabled, showBadges, badgeColor, selection, position }: ControlProps) {
  const theme = useTheme()
  // In a bar's row the tabs and their divider run to the screen's edges, as Material's tabs under a top app bar
  const { edge } = useContext(SegmentedControlRowContext)
  const swapped = Platform.OS !== "web" && I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL
  const android = theme.isAndroid
  const m = theme.material
  const height = theme.length("--segmented-tabs-height", android ? 48 : 44)
  // The chosen tab's words in the accent's words color (lighter at night, AA), its line in the fill; in the ink both
  // the text color (`selectionColor="primary"`)
  const ink = android && selection === "primary"
  const on = theme.color("--segmented-tabs-color-on", android && !ink ? accentText(theme) : theme.colors.text)
  const idle = theme.color("--segmented-tabs-color", android ? m.onSurfaceVariant : theme.colors.labelSecondary)
  const line = theme.color("--segmented-tabs-indicator-color", android && !ink ? m.primary : on)
  const thick = theme.length("--segmented-tabs-indicator-height", android ? 3 : 2)
  const divider = theme.color("--segmented-tabs-divider-color", android ? m.outlineVariant : theme.colors.separator)
  const type = android ? { fontSize: 14, lineHeight: 20 } : { fontSize: 15, lineHeight: 20 }
  // Each label's frame in the row: its tab's place from the widths in the options' order (tabs moved keep their
  // widths and tell no new layout), the label's width centered in the tab
  const row = useRef<ComponentRef<typeof View>>(null)
  const [tabs, setTabs] = useState<Record<string, number>>({})
  const [labels, setLabels] = useState<Record<string, number>>({})
  // The row's direction: right to left the first tab is at the right end
  const [webRTL, setWebRTL] = useState(false)
  const rtl = Platform.OS === "web" ? webRTL : I18nManager.isRTL
  const widths = options.map((option) => tabs[option.value] ?? 0)
  const total = widths.reduce((sum, w) => sum + w, 0)
  const frames = options.map((option, at) => {
    const tab = tabs[option.value]
    const label = labels[option.value]
    const from = widths.slice(0, at).reduce((sum, w) => sum + w, 0)
    if (tab == null || label == null) return undefined
    // Material's indicator is never under 24 wide
    const width = Math.max(android ? 24 : 0, label)
    // A physical x from the left
    const left = rtl ? total - from - tab : from
    return { x: left + (tab - width) / 2, width }
  })
  const index = options.findIndex((option) => option.value === value)
  const follow = following(position, index)
  const ready = frames.every(Boolean) && index >= 0
  const target = !ready ? undefined : follow ? frameBetween(frames.map((f) => f!.x), frames.map((f) => f!.width), position!) : frames[index]
  const [x] = useState(() => new Animated.Value(0))
  const [width] = useState(() => new Animated.Value(0))
  const placed = useRef(false)
  useEffect(() => {
    if (!target) return
    if (!placed.current || theme.reducedMotion || follow) {
      x.stopAnimation()
      width.stopAnimation()
      x.setValue(target.x)
      width.setValue(target.width)
      placed.current = true
      return
    }
    const timing = { ...ANDROID_MOVE, useNativeDriver: false }
    const move = Animated.parallel([Animated.timing(x, { ...timing, toValue: target.x }), Animated.timing(width, { ...timing, toValue: target.width })])
    move.start()
    return () => move.stop()
  }, [target?.x, target?.width, follow, theme.reducedMotion, x, width]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View ref={row} onLayout={() => setWebRTL(Platform.OS === "web" && isRTL(row.current))} style={[styles.tabsRow, { height, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: divider }, edge ? (swapped ? { marginLeft: -edge.right, marginRight: -edge.left } : { marginLeft: -edge.left, marginRight: -edge.right }) : null]}>
      {options.map((option) => {
        const selected = option.value === value
        const off = disabled || !!option.disabled
        const color = off ? withAlpha(android ? m.onSurface : theme.colors.text, 0.38) : selected ? on : idle
        return (
          <Pressable
            key={option.value}
            {...keys({ value: option.value, disabled: off })}
            accessibilityRole="tab"
            accessibilityLabel={optionName(option)}
            accessibilityState={{ selected, disabled: off }}
            aria-selected={selected}
            disabled={off}
            onPress={() => select(option)}
            testID={option.testID}
            onLayout={(event: LayoutChangeEvent) => {
              const w = event.nativeEvent.layout.width
              setTabs((prev) => (prev[option.value] === w ? prev : { ...prev, [option.value]: w }))
            }}
            style={styles.tab}
          >
            <View
              style={styles.tabLabel}
              onLayout={(event: LayoutChangeEvent) => {
                const w = event.nativeEvent.layout.width
                setLabels((prev) => (prev[option.value] === w ? prev : { ...prev, [option.value]: w }))
              }}
            >
              {isRenderable(option.icon) ? (
                <IconDefaultsProvider size={20} color={color}>
                  {option.icon}
                </IconDefaultsProvider>
              ) : null}
              {isRenderable(option.children) ? (
                <Text numberOfLines={1} weight={android ? "medium" : "semibold"} color={color} style={type}>
                  {option.children}
                </Text>
              ) : null}
              {showBadges ? <SegmentCount badge={option.badge} selected={selected} off={off} color={badgeColor} /> : null}
            </View>
          </Pressable>
        )
      })}
      {target ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.tabsLine,
            // A measured x is physical; where React Native swaps left and right right to left, `right` is the left
            swapped ? { height: thick, right: x, width, backgroundColor: line } : { height: thick, left: x, width, backgroundColor: line },
            android ? { borderTopLeftRadius: thick, borderTopRightRadius: thick } : { borderRadius: thick / 2 },
          ]}
        />
      ) : null}
    </View>
  )
}

/**
 * A tab's count drawn after its label (`showBadges`): a capsule 18 tall, the digits 12 semibold in the screen's color.
 * iOS: the label's color on the selected segment, so it reads on the thumb, the secondary label on the others.
 * Android: the accent on the selected segment, as its label, the gray on the others. `accent`: the accent's capsule and
 * white digits on every segment, on both platforms, in the count's own role (`--segmented-control-badge-background`,
 * `--segmented-control-badge-color`): the accent itself, not the selection's fill, so it stays when the selection is
 * recolored.
 */
function SegmentCount({ badge, selected, off, color }: { badge: SegmentedControlBadgeProp | undefined; selected: boolean; off: boolean; color: "label" | "accent" }) {
  const theme = useTheme()
  const text = badge != null ? badgeText(badge) : undefined
  if (!text) return null
  // iOS: the label's color in a capsule, the bar's ink in it; Android: the segment's own ink, the selected one's
  // container in it (onSecondaryContainer on secondaryContainer), the others' onSurfaceVariant on the surface, so the
  // small digits keep their contrast
  const accent = color === "accent"
  const fill = off
    ? theme.color("--alpha-20")
    : accent
      ? theme.color("--segmented-control-badge-background", theme.colors.accent)
      : theme.isAndroid
      ? selected
        ? theme.material.onSecondaryContainer
        : theme.material.onSurfaceVariant
      : selected
        ? theme.colors.text
        : theme.colors.labelSecondary
  const ink = accent && !off ? theme.color("--segmented-control-badge-color", theme.color("--color-text-accent-solid", "#FFFFFF")) : theme.isAndroid ? (selected ? theme.material.secondaryContainer : theme.material.surface) : theme.colors.background
  return (
    <View aria-hidden style={[styles.count, { backgroundColor: fill }]}>
      <Text numberOfLines={1} weight="semibold" color={ink} style={styles.countText}>
        {text}
      </Text>
    </View>
  )
}

export const SegmentedControl = Object.assign(SegmentedControlRoot, { Tab: SegmentedControlTab, Option: SegmentedControlTab })

const styles = StyleSheet.create({
  hug: { alignSelf: "flex-start" },
  block: { alignSelf: "stretch" },
  grow: { flex: 1 },
  // The control is in a column: it fills the width and keeps its own height
  stretch: { alignSelf: "stretch" },
  heldLabel: { opacity: 0.2 },
  // 18 tall, taller with a larger text size: the capsule grows round its digits
  count: { minWidth: 18, minHeight: 18, paddingHorizontal: 5, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  countText: { fontSize: 12, lineHeight: 16, fontVariant: ["tabular-nums"] },
  thumb: { position: "absolute", borderCurve: "continuous" },
  lensThumb: { borderRadius: 999 },
  lens: { position: "absolute", borderRadius: 999 },
  hidden: { opacity: 0 },
  copy: { position: "absolute", top: 0 },
  copyRow: { position: "absolute", top: 0, bottom: 0, start: 0, end: 0 },
  // The labels measured out of sight, with room for any of them
  sizer: { position: "absolute", top: 0, start: 0, width: 0, height: 0, overflow: "hidden", opacity: 0 },
  sizerRow: { position: "absolute", top: 0, start: 0, width: 10000, flexDirection: "row", alignItems: "flex-start" },
  option: { alignItems: "center", justifyContent: "center", minWidth: 0 },
  label: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  androidRow: { flexDirection: "row", alignItems: "center", padding: 4 },
  tabsRow: { flexDirection: "row", alignSelf: "stretch", alignItems: "stretch" },
  tab: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  tabLabel: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%" },
  tabsLine: { position: "absolute", bottom: 0 },
  androidPill: { position: "absolute", top: 4 },
  // Telegram's segments: their label 12 in from either side of its pill
  androidOption: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12, minWidth: 0 },
  share: { flexGrow: 1, flexShrink: 1, flexBasis: "auto" },
})
