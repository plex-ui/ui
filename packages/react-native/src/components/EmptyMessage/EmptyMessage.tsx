import { Children, cloneElement, createContext, isValidElement, useCallback, useContext, useLayoutEffect, useState, type ReactElement, type ReactNode } from "react"
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import { SafeAreaInsetsContext } from "react-native-safe-area-context"
import { space } from "../../internal/spacing"
import { titleDescriptionGap, type TextLine } from "../../internal/titleGap"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Button, buttonMetrics, type ButtonProps } from "../Button/Button"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text } from "../Text/Text"

type Tone = "secondary" | "danger" | "warning"

export type EmptyMessageProps = {
  children: ReactNode
  /** `static` stands in the flow; `absolute` fills and centers in its parent; `none` hugs its content. @default "static" */
  fill?: "static" | "absolute" | "none"
  /**
   * `sm` is the compact message of a panel, a card or an empty list, as the web's: a 32 badge 8 over a 14/20
   * semibold title (Title M on Android), the description 15/20 in the tertiary text, actions 12 under it and 8
   * apart, no side inset. @default "md"
   */
  size?: "sm" | "md"
  /** @default "center" */
  align?: "center" | "start"
  /**
   * Where `ActionRow` stands. `inline`: under the description, as ContentUnavailableView sets its actions (a screen
   * with a tab bar); on iOS a filled first Button with no size of its own the large 50pt capsule hugging its label,
   * the Buttons after it as large. `bottom` (iOS, a message of the default size that fills its space): at the message's foot, as the
   * iOS kit's Empty States set their Primary button: each action the large 50pt capsule across the screen, 36 in from
   * its sides, on the bottom safe area, the rest centered in the space over it. Android keeps its empty view's button
   * under the text. @default "inline"
   */
  actionPosition?: "inline" | "bottom"
  /**
   * The title's size and line when the app sets its own: a brand's display face, through `EmptyMessage.Title`'s `style`
   * or a Text of the app's own in the title's place. `EmptyMessage.Title` takes it (under its own `style`), and the
   * description stands under it as under the message's own title: its words as far under the title's as the
   * description's lines are apart, and further by the platform's step a brand sets (`titleDescriptionGap`). Unset: the
   * message's own title, 20/25 on iOS, 20/24 on Android (14/20 and 16/20 in the compact message).
   */
  titleLine?: TextLine
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * `foot`: the actions stand at the message's foot (`actionPosition="bottom"`); `inline` the message's side inset;
 * `footRow` an ActionRow at the foot tells the message it is there (its cleanup that it is gone).
 */
type Context = {
  theme: Theme
  size: "sm" | "md"
  align: "center" | "start"
  foot: boolean
  inline: number
  footRow: () => () => void
  titleLine?: TextLine
  /** With `titleLine`: whether the message's own Title stands in it (a compact one keeps spacing(1) under itself). */
  kitTitle: boolean
  /** A Title tells the message it is there (its cleanup that it is gone). */
  titleShown: () => () => void
}
const EmptyContext = createContext<Context | null>(null)

function useEmpty(part: string) {
  const context = useContext(EmptyContext)
  if (!context) throw new Error(`${part} must be inside an EmptyMessage`)
  return context
}

const toneColor = (theme: Theme, tone: Tone) =>
  tone === "danger" ? theme.color("--color-text-danger") : tone === "warning" ? theme.color("--color-text-warning") : theme.isAndroid ? theme.material.onSurfaceVariant : theme.color("--empty-message-icon-secondary-color", theme.colors.labelSecondary)

/**
 * What a screen shows when it has nothing to show, as @plexui/ui's EmptyMessage with its parts (`.Icon`, `.Title`,
 * `.Description`, `.ActionRow`). iOS: the phone layer's (`--empty-message-*`: a 48 symbol 19 over the title, the
 * title 20/25 bold, the description 17/25 in the secondary label, actions 28 under it, 32 in from the sides), as
 * SwiftUI's ContentUnavailableView, whose actions are plain buttons in the tint (a ghost Button, its words where a
 * capsule's top would stand); `size="sm"` the web's compact message). `actionPosition="bottom"` sets the actions at
 * the foot, as the iOS kit's Empty States (and SwiftUI's prominent button under a ContentUnavailableView, iOS 27.2)
 * do. Android: an empty view (46 in from the
 * sides, the picture 12 over a Medium 20 title, the description 14 gray 8 under it, and a button 16 under that across
 * the column, 28 more in: 74 from the edges, the big 48dp pill).
 */
function EmptyMessageRoot({ children, fill = "static", size = "md", align = "center", actionPosition = "inline", titleLine, testID, style }: EmptyMessageProps) {
  const theme = useTheme()
  // Read from the context, so a message with no SafeAreaProvider over it still draws (with no inset)
  const insets = useContext(SafeAreaInsetsContext)
  const foot = actionPosition === "bottom" && !theme.isAndroid && size === "md" && fill !== "none"
  const inline = size === "sm" ? 0 : theme.isAndroid ? 46 : theme.length("--empty-message-padding-inline", 32)
  // The ActionRows at the foot: with none the parts keep centering in the whole message
  const [footRows, setFootRows] = useState(0)
  const footRow = useCallback(() => {
    setFootRows((count) => count + 1)
    return () => setFootRows((count) => count - 1)
  }, [])
  // The message's own Titles, counted only under a `titleLine`: an app's title in their place keeps no room under it
  const [titles, setTitles] = useState(0)
  const titleShown = useCallback(() => {
    setTitles((count) => count + 1)
    return () => setTitles((count) => count - 1)
  }, [])
  return (
    <EmptyContext.Provider value={{ theme, size, align, foot, inline, footRow, titleLine, kitTitle: titles > 0, titleShown }}>
      <View
        testID={testID}
        style={[
          styles.root,
          // The compact message keeps no side inset, as the web's; Android's empty view stands 46 in from the sides
          { paddingHorizontal: inline, alignItems: align === "center" ? "center" : "flex-start" },
          fill === "absolute" ? [StyleSheet.absoluteFill, styles.center] : fill === "static" ? styles.static : null,
          // The foot's button stands on the safe area, as SwiftUI's
          foot ? { paddingBottom: Math.max(ROOT_PADDING, insets?.bottom ?? 0) } : null,
          style,
        ]}
      >
        {/* With the actions at the foot, this space and the one ActionRow leaves over itself share the room, so the
            rest centers over the actions. A slot of its own, so the parts stay mounted as the position changes */}
        {foot && footRows > 0 ? <View style={styles.grow} /> : null}
        {children}
      </View>
    </EmptyContext.Provider>
  )
}
EmptyMessageRoot.displayName = "EmptyMessage"

function EmptyMessageIcon({ children, color = "secondary", size }: { children: ReactNode; color?: Tone; size?: "sm" | "md" }) {
  const { theme, size: messageSize } = useEmpty("EmptyMessage.Icon")
  // A compact message sets its badge spacing(2) over the title
  // Android's empty view sets its picture 12 over the title
  const gap = messageSize === "sm" ? space(theme, 2) : theme.isAndroid ? 12 : theme.length("--empty-message-icon-gap", 19)
  // A compact icon stays a tinted 32 badge with a 20 symbol on every width (the bare 48 symbol is the default size's)
  if ((size ?? messageSize) === "sm") {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.badge, { marginBottom: gap, borderRadius: theme.length("--radius-md", 8), backgroundColor: theme.color(`--color-background-${color}-soft`) }]}
      >
        <IconDefaultsProvider size={20} color={theme.color(`--color-text-${color}-soft`)}>
          {children}
        </IconDefaultsProvider>
      </View>
    )
  }
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginBottom: gap }}>
      <IconDefaultsProvider size={theme.length("--empty-message-icon-size", 48)} color={toneColor(theme, color)}>
        {children}
      </IconDefaultsProvider>
    </View>
  )
}
EmptyMessageIcon.displayName = "EmptyMessage.Icon"

function EmptyMessageTitle({
  children,
  color,
  style,
}: {
  children: ReactNode
  color?: Tone
  /** Over the title's own type: a brand's display face at its size and line (`fontFamily`, `fontSize`, `lineHeight`). */
  style?: StyleProp<TextStyle>
}) {
  const { theme, size, align, titleLine, titleShown } = useEmpty("EmptyMessage.Title")
  // Before the first paint, so the description's gap comes with the title
  const told = titleLine != null
  useLayoutEffect(() => (told ? titleShown() : undefined), [told, titleShown])
  const compact = size === "sm"
  const type = titleLine ?? titleType(theme, compact)
  return (
    <Text
      accessibilityRole="header"
      weight={theme.isAndroid ? "medium" : compact ? "semibold" : "bold"}
      color={color && color !== "secondary" ? toneColor(theme, color) : undefined}
      // `left` is the start: React Native turns it to the right in a right-to-left layout. `auto` took the alignment of
      // the page around it on the web, where a centered page left a start-aligned message centered
      style={[{ fontSize: type.fontSize, lineHeight: type.lineHeight, textAlign: align === "center" ? "center" : "left", marginBottom: compact ? space(theme, 1) : 0 }, style]}
    >
      {children}
    </Text>
  )
}
EmptyMessageTitle.displayName = "EmptyMessage.Title"

/** The title's size and line. Android's empty view: Medium 20 (16 in the compact message). */
function titleType(theme: Theme, compact: boolean) {
  if (theme.isAndroid) return compact ? { fontSize: 16, lineHeight: 20 } : { fontSize: 20, lineHeight: 24 }
  return compact
    ? { fontSize: theme.length("--font-text-sm-size", 14), lineHeight: theme.length("--font-text-sm-line-height", 20) }
    : { fontSize: theme.length("--empty-message-title-size", 20), lineHeight: theme.length("--empty-message-title-leading", 25) }
}

function EmptyMessageDescription({ children }: { children: ReactNode }) {
  const { theme, size, align, titleLine, kitTitle } = useEmpty("EmptyMessage.Description")
  // Android's empty view: the description 14 in the gray text, 8 under the title
  const type = theme.isAndroid
    ? { fontSize: 14, lineHeight: 20 }
    : size === "sm"
      ? { fontSize: theme.length("--empty-message-compact-description-size", 15), lineHeight: theme.length("--empty-message-compact-description-leading", 20) }
      : { fontSize: theme.length("--empty-message-description-size", 17), lineHeight: theme.length("--empty-message-description-leading", 25) }
  const compact = size === "sm"
  // Under the title as the platform sets it (Android 8, iOS 1; a compact title keeps 4 under it, the web's, so a title
  // alone keeps it too), and as far under the title's words as under its own first line's at least (titleDescriptionGap),
  // measured on the title the app sets when it says so. The compact Title's own spacing(1) comes off it, and only the
  // Title's: a title of the app's own (told by `titleLine`, with no Title in the message) keeps none under it
  const own = compact ? space(theme, 1) : theme.isAndroid ? 8 : 1
  const lent = compact && (titleLine == null || kitTitle) ? space(theme, 1) : 0
  const gap = titleDescriptionGap(theme, titleLine ?? titleType(theme, compact), type, own) - lent
  return (
    <Text
      color={theme.isAndroid ? "secondary" : compact ? theme.colors.textTertiary : theme.color("--empty-message-description-color", theme.colors.labelSecondary)}
      style={{ marginTop: gap, fontSize: type.fontSize, lineHeight: type.lineHeight, textAlign: align === "center" ? "center" : "left" }}
    >
      {children}
    </Text>
  )
}
EmptyMessageDescription.displayName = "EmptyMessage.Description"

function EmptyMessageActionRow({ children }: { children: ReactNode }) {
  const { theme, size, align, foot, inline, footRow } = useEmpty("EmptyMessage.ActionRow")
  // Before the first paint, so the message's space over the parts comes with the row
  useLayoutEffect(() => (foot ? footRow() : undefined), [foot, footRow])
  // A compact message's actions stand spacing(3) under it and spacing(2) apart
  const compact = size === "sm"
  // Android's empty view: its button spans the column, 28 in from the text's sides (74 from the screen's), the big
  // 48dp pill. At an iOS message's foot each spans it too, the large 50pt capsule. A Button that sets no width or
  // size of its own takes them
  const wide = (theme.isAndroid && !compact) || foot
  const shown = Children.toArray(children).filter((child) => child != null)
  // Under the description (iOS, the default size) a prominent first action makes the row large: a Button that sets
  // no size of its own takes the 50pt capsule, its label Body 17, as .controlSize(.large) and the iOS kit's Primary
  // (owner 01.12: ContentUnavailableView's own 28pt one and then the regular 34pt one too small). A plain row (a
  // ghost first) keeps ContentUnavailableView's 15pt words
  const first = shown[0]
  const prominent =
    !theme.isAndroid && !compact && !foot && isValidElement<ButtonProps>(first) && first.type === Button && first.props.variant !== "ghost"
  const sizeOf = (child: ReactElement<ButtonProps>) => child.props.size ?? (prominent ? "xl" : "md")
  const action = (child: ReactNode) => {
    if (!isValidElement<ButtonProps>(child) || child.type !== Button) return child
    // Android: Telegram's empty state's button is its main button, round
    const round = theme.isAndroid && child.props.shape == null && child.props.pill == null ? { shape: "round" as const } : null
    if (wide) return cloneElement(child, { block: child.props.block ?? true, size: child.props.size ?? "xl", ...round })
    return prominent && child.props.size == null ? cloneElement(child, { size: "xl", ...round }) : round ? cloneElement(child, round) : child
  }
  // iOS: ContentUnavailableView's actions are plain buttons (iOS 27.2 on the simulator): the words of the first 28
  // under the description, where a capsule's top stands, and the words of the next 32.67 under the words before.
  // A ghost Button's frame keeps its words (height - line) / 2 in, so that inset is taken off around it. A ghost Button
  // on glass or a clear material draws a capsule, so it keeps the row's spacing
  const plainInset = (child: ReactNode) => {
    if (theme.isAndroid || compact || foot || !isValidElement<ButtonProps>(child) || child.type !== Button || child.props.variant !== "ghost") return null
    if (child.props.mobileMaterial != null && child.props.mobileMaterial !== "flat") return null
    const metrics = buttonMetrics(theme, sizeOf(child))
    return { inset: (metrics.height - metrics.lineHeight) / 2, line: metrics.lineHeight }
  }
  const spacing = compact ? space(theme, 3) : theme.isAndroid ? 16 : theme.length("--empty-message-action-spacing", 28)
  const gap = compact ? space(theme, 2) : theme.length("--empty-message-action-gap", 14)
  const insets = shown.map(plainInset)
  const marginOf = (index: number) => {
    const plain = insets[index]
    if (index === 0) return plain ? spacing - plain.inset : spacing
    const before = insets[index - 1]
    return plain && before ? PLAIN_ACTION_PITCH - before.line - before.inset - plain.inset : gap
  }
  return (
    <>
      {/* At the foot: the room over the actions, shared with the message's own over its parts */}
      {foot ? <View style={styles.grow} /> : null}
      <View style={[styles.actions, align === "center" || wide ? styles.centerRow : null, foot ? { marginHorizontal: Math.max(0, FOOT_INSET - inline) } : null]}>
        {/* Each action keeps its own width (a Button hugs its label) and stands centered or at the start; on Android
            and at the foot each spans the row */}
        {/* Each wrapper takes its action's key, so an action that comes or goes leaves the others mounted */}
        {shown.map((child, index) => (
          <View
            key={isValidElement(child) && child.key != null ? child.key : index}
            style={[wide ? [styles.wideAction, foot ? styles.footAction : null] : { alignSelf: align === "center" ? "center" : "flex-start" }, { marginTop: marginOf(index) }]}
          >
            {action(child)}
          </View>
        ))}
      </View>
    </>
  )
}
EmptyMessageActionRow.displayName = "EmptyMessage.ActionRow"

export const EmptyMessage = Object.assign(EmptyMessageRoot, {
  Icon: EmptyMessageIcon,
  Title: EmptyMessageTitle,
  Description: EmptyMessageDescription,
  ActionRow: EmptyMessageActionRow,
})

/** ContentUnavailableView's plain actions (iOS 27.2): the words of one 32.67 under the words of the one before. */
const PLAIN_ACTION_PITCH = 32.67

/** The iOS kit's Empty States: the Primary button 36 in from the screen's sides (SwiftUI's, iOS 27.2, too). */
const FOOT_INSET = 36

const ROOT_PADDING = 24


/** The name of the pattern on the phone platforms; the same component as `EmptyMessage`. */
export const EmptyState = EmptyMessage

const styles = StyleSheet.create({
  root: { paddingVertical: ROOT_PADDING },
  // `static` fills the space it is given and centers in it, as the web's `flex: 1 0 auto`
  static: { alignSelf: "stretch", flexGrow: 1, justifyContent: "center" },
  badge: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  center: { justifyContent: "center" },
  // Over a foot's actions and over the parts: the room shared between them
  grow: { flexGrow: 1 },
  actions: { flexDirection: "column", alignItems: "center" },
  centerRow: { alignSelf: "stretch" },
  wideAction: { alignSelf: "stretch", marginHorizontal: 28 },
  footAction: { marginHorizontal: 0 },
})
