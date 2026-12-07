import { createContext, useContext, type ReactNode } from "react"
import { Text as RNText, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from "react-native"
import EmojiAdd from "../../icons/plex/EmojiAdd"
import { useTheme } from "../../theme/ThemeProvider"
import { Button, buttonMetrics, type ButtonProps } from "../Button/Button"
import { formatReactionCount } from "../Message/reactions"
import { Tooltip } from "../Tooltip/Tooltip"

/** A chip's height, on the control scale, as the web's: `2xs` is the phone's small button (28 on iOS, 32 on Android). */
export type ReactionChipSize = "3xs" | "2xs" | "xs" | "sm"

const ReactionChipGroupContext = createContext<{ size?: ReactionChipSize; gap?: number }>({})

export type ReactionChipProps = Omit<ButtonProps, "children" | "color" | "variant" | "selected" | "pill" | "uniform" | "size" | "shape"> & {
  /** The emoji given: a character, or a picture of the app's own */
  emoji: ReactNode
  /** How many gave it */
  count: number
  /** One's own is among them: the chip in the accent, read as selected */
  pressed?: boolean
  /** Called on a press with what it asks for: one's own added (`true`) or taken back (`false`) */
  onPressedChange?: (pressed: boolean) => void
  /** Who gave it: shown on a long press (a pointer's hover too), and read with the chip's name */
  people?: readonly string[]
  /** Height, on the control scale. @default the group's, else "2xs" */
  size?: ReactionChipSize
}

/**
 * A chip's reach past its edges: the button's own, over and under it to the least target (44, 48 on Android), but
 * beside it no further than halfway to the next chip in a group, so a press near an edge takes the chip it is on
 */
function reachOf(theme: ReturnType<typeof useTheme>, height: number, gap: number | undefined) {
  const reach = Math.max(0, ((theme.isAndroid ? 48 : 44) - height) / 2)
  const side = gap == null ? reach : Math.min(reach, gap / 2)
  return { top: reach, bottom: reach, left: side, right: side }
}

/**
 * An emoji people answered with, once with how many gave it, as @plexui/ui's ReactionChip: the phone's small Button,
 * outlined (iOS's Gray button, as iOS has no outlined one), in the accent where one's own is among them. A press adds
 * one's own or takes it back; a long press shows who gave it, as a tooltip. In a `ReactionChip.Group` with an `Add`
 * at its end.
 */
export function ReactionChip({ emoji, count, pressed = false, onPressedChange, onPress, people, size, accessibilityLabel, ...rest }: ReactionChipProps) {
  const theme = useTheme()
  const group = useContext(ReactionChipGroupContext)
  const step = size ?? group.size ?? "2xs"
  const shown = formatReactionCount(count)
  const names = people?.length ? people.join(", ") : undefined
  const label = accessibilityLabel ?? (typeof emoji === "string" ? `${emoji} ${shown}${names ? `: ${names}` : ""}` : undefined)
  const metrics = buttonMetrics(theme, step)
  // A character at the symbol size (`--reaction-chip-emoji-size`, the web's), on the label's line; an app's picture as it is
  const mark =
    typeof emoji === "string" || typeof emoji === "number" ? (
      <RNText key="emoji" aria-hidden allowFontScaling={false} style={{ fontSize: theme.length("--reaction-chip-emoji-size", metrics.iconSize), lineHeight: metrics.lineHeight }}>
        {emoji}
      </RNText>
    ) : (
      emoji
    )
  return (
    <Tooltip content={names ?? null}>
      <Button
        hitSlop={reachOf(theme, metrics.height, group.gap)}
        {...rest}
        {...({ "aria-pressed": pressed } as object)}
        color={pressed ? "accent" : "secondary"}
        variant="outline"
        pill
        selected={pressed}
        size={step}
        accessibilityLabel={label}
        onPress={(event: GestureResponderEvent) => {
          onPress?.(event)
          onPressedChange?.(!pressed)
        }}
      >
        {mark}
        {shown}
      </Button>
    </Tooltip>
  )
}

export type ReactionChipGroupProps = {
  /** The height of its chips and its `Add` */
  size?: ReactionChipSize
  /** @default "Reactions" */
  accessibilityLabel?: string
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** A message's reactions: its chips in a row that wraps, `--reaction-chip-group-gap` apart, named "Reactions". */
function Group({ size, accessibilityLabel = "Reactions", children, style, testID }: ReactionChipGroupProps) {
  const theme = useTheme()
  const gap = theme.length("--reaction-chip-group-gap", 4)
  return (
    <ReactionChipGroupContext.Provider value={{ size, gap }}>
      <View role="group" accessibilityLabel={accessibilityLabel} testID={testID} style={[{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap }, style]}>
        {children}
      </View>
    </ReactionChipGroupContext.Provider>
  )
}

export type ReactionChipAddProps = Omit<ButtonProps, "children" | "color" | "variant" | "pill" | "uniform" | "size" | "shape"> & {
  /** Its symbol. @default <EmojiAdd /> */
  children?: ReactNode
  /** @default the group's, else "2xs" */
  size?: ReactionChipSize
}

/** A round outlined button for one's own reaction, at the end of the group: it opens the app's emoji picker. Named "Add reaction". */
function Add({ size, children, accessibilityLabel = "Add reaction", ...rest }: ReactionChipAddProps) {
  const theme = useTheme()
  const group = useContext(ReactionChipGroupContext)
  const step = size ?? group.size ?? "2xs"
  return (
    <Button hitSlop={reachOf(theme, buttonMetrics(theme, step).height, group.gap)} {...rest} color="secondary" variant="outline" pill uniform size={step} accessibilityLabel={accessibilityLabel}>
      {children ?? <EmojiAdd />}
    </Button>
  )
}

ReactionChip.Group = Group
ReactionChip.Add = Add

export { Add as ReactionChipAdd, Group as ReactionChipGroup }
