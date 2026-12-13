import { createContext, useContext, type ReactNode } from "react"
import { Text as RNText, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from "react-native"
import EmojiAdd from "../../icons/plex/EmojiAdd"
import { useTheme } from "../../theme/ThemeProvider"
import { Button, ButtonMetricsContext, GrayOutlineContext, buttonMetrics, type ButtonProps } from "../Button/Button"
import { formatReactionCount } from "../Message/reactions"
import { Tooltip } from "../Tooltip/Tooltip"

/** A chip's height, on the control scale, as the web's: `2xs` is the phone's small button (28 on iOS, 32 on Android). */
export type ReactionChipSize = "3xs" | "2xs" | "xs" | "sm"

const ReactionChipGroupContext = createContext<{ size?: ReactionChipSize; gap?: number }>({})

/**
 * Android's chip with no size of the app's: Telegram's reaction in a message (ReactionsLayoutInBubble's ReactionButton),
 * 26 tall with round ends, 8 at its sides, its emoji 20 and its count 13 Medium, 4 apart.
 */
const ANDROID_CHIP = { height: 26, radius: 13, pressedRadius: 13, selectedRadius: 13, gutter: 8, gap: 4, fontSize: 13, lineHeight: 16, iconSize: 16, weight: "medium" as const }
/** Its emoji's type: a 17 character draws about 20 across */
const ANDROID_EMOJI = { fontSize: 17, lineHeight: 20 }

/** The chip's own measures where it takes Telegram's: on Android, unless the app sets a size. */
function useTelegramChip(size: ReactionChipSize | undefined) {
  const theme = useTheme()
  const group = useContext(ReactionChipGroupContext)
  return theme.isAndroid && size == null && group.size == null
}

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
 * outlined (on iOS a gray capsule, iOS's Gray button, as a reaction is there: GrayOutlineContext), in the accent where
 * one's own is among them. A press adds one's own or takes it back; a long press shows who gave it, as a tooltip. In a
 * `ReactionChip.Group` with an `Add` at its end.
 */
export function ReactionChip({ emoji, count, pressed = false, onPressedChange, onPress, people, size, accessibilityLabel, ...rest }: ReactionChipProps) {
  const theme = useTheme()
  const group = useContext(ReactionChipGroupContext)
  const step = size ?? group.size ?? "2xs"
  const shown = formatReactionCount(count)
  const names = people?.length ? people.join(", ") : undefined
  const label = accessibilityLabel ?? (typeof emoji === "string" ? `${emoji} ${shown}${names ? `: ${names}` : ""}` : undefined)
  const telegram = useTelegramChip(size)
  const metrics = telegram ? { ...buttonMetrics(theme, step), ...ANDROID_CHIP } : buttonMetrics(theme, step)
  const emojiType = telegram ? ANDROID_EMOJI : { fontSize: metrics.iconSize, lineHeight: metrics.lineHeight }
  // A character at the symbol size (`--reaction-chip-emoji-size`, the web's), on the label's line; an app's picture as it is
  const mark =
    typeof emoji === "string" || typeof emoji === "number" ? (
      <RNText key="emoji" aria-hidden allowFontScaling={false} style={{ fontSize: theme.length("--reaction-chip-emoji-size", emojiType.fontSize), lineHeight: emojiType.lineHeight }}>
        {emoji}
      </RNText>
    ) : (
      emoji
    )
  return (
    // The measures round the tooltip: it hands its long press to the Button, its own child
    <ButtonMetricsContext.Provider value={telegram ? ANDROID_CHIP : null}>
      <GrayOutlineContext.Provider value>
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
      </GrayOutlineContext.Provider>
    </ButtonMetricsContext.Provider>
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
  // Beside Android's Telegram chips, as tall and round as they are
  const telegram = useTelegramChip(size)
  const height = telegram ? ANDROID_CHIP.height : buttonMetrics(theme, step).height
  return (
    <ButtonMetricsContext.Provider value={telegram ? ANDROID_CHIP : null}>
      <GrayOutlineContext.Provider value>
        <Button hitSlop={reachOf(theme, height, group.gap)} {...rest} color="secondary" variant="outline" pill uniform size={step} accessibilityLabel={accessibilityLabel}>
          {children ?? <EmojiAdd />}
        </Button>
      </GrayOutlineContext.Provider>
    </ButtonMetricsContext.Provider>
  )
}

ReactionChip.Group = Group
ReactionChip.Add = Add

export { Add as ReactionChipAdd, Group as ReactionChipGroup }
