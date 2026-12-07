import { useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { spaceToggles, useDescription } from "../../internal/a11y"
import { ControlLabel } from "../../internal/ControlLabel"
import { RowActionContext, RowEndContext, RowHoldContext, holdProps, rowHint, rowHold } from "../../internal/row"
import { androidGray } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { SelectionColor, Theme } from "../../theme/types"

export type SwitchProps = {
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (nextState: boolean) => void
  /**
   * The color of the on track: the Plex primary (the ink, or a brand's) or the accent. @default the ThemeProvider's
   * `selectionColor`, `"primary"` unless set
   */
  color?: SelectionColor
  label?: ReactNode
  description?: ReactNode
  /** Where the label stands. A phone settings row puts it at the start. @default "end" */
  labelPosition?: "start" | "end"
  disabled?: boolean
  accessibilityLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The on color of a switch, a checkbox and a radio: the Plex primary solid, or the accent. A control's own `color`
 * wins; without one it takes the ThemeProvider's `selectionColor` (the primary unless set).
 */
export function selectionColor(theme: Theme, color?: SelectionColor) {
  const tone = color ?? theme.selectionColor
  return theme.color(tone === "accent" ? "--color-background-accent-solid" : "--color-background-primary-solid")
}

/** The label color on the selection color (a Material 3 handle on its track): the accent's onPrimary, or the primary's. */
export function selectionLabelColor(theme: Theme, color?: SelectionColor) {
  const tone = color ?? theme.selectionColor
  return theme.color(tone === "accent" ? "--color-text-accent-solid" : "--color-text-primary-solid")
}

/**
 * The checkmark of an iOS list row (a chosen radio, a ghost checkbox): the text color, as the web's
 * (`--radio-group-checkmark-color`), or the accent, the iOS tint, when the ThemeProvider's `selectionColor` is the accent.
 */
export function iosCheckmarkColor(theme: Theme) {
  return theme.selectionColor === "accent" ? selectionColor(theme) : theme.color("--radio-group-checkmark-color", theme.colors.text)
}

/**
 * The gray of an Android off switch and of the dots past the choice of a stepped slider: #A7ADB2 on white, --gray-500
 * (#5D5D5D) at night, as the web's `--android-switch-off`.
 */
export function androidSwitchOff(theme: Theme) {
  return androidGray(theme, "switchOff")
}

/** Android's default ease-in-out (AccelerateDecelerateInterpolator), which an ObjectAnimator runs by default. */
export const androidEaseInOut = Easing.inOut(Easing.sin)

/** A List row on Android ends 21dp in from the card's edge (`--list-row-inset`): a control at its end moves in from there. */
export const ANDROID_ROW_END = 21

/**
 * The switch's place along its track, 0 off to 1 on: Android's 200ms ease-in-out, iOS's 200ms ease-out. It moves only
 * when `checked` changes: on mount and on a render with the same state nothing runs (a screen of switches pushed on a
 * stack would otherwise time each one to where it stands, on the web every frame of its first 200ms).
 */
function useSwitchProgress(theme: Theme, checked: boolean) {
  const [progress] = useState(() => new Animated.Value(checked ? 1 : 0))
  const target = useRef(checked ? 1 : 0)
  const android = theme.isAndroid
  useEffect(() => {
    const to = checked ? 1 : 0
    if (target.current === to) return
    target.current = to
    const easing = android ? androidEaseInOut : Easing.out(Easing.cubic)
    Animated.timing(progress, { toValue: to, duration: theme.reducedMotion ? 0 : 200, easing, useNativeDriver: false }).start()
  }, [checked, progress, android, theme.reducedMotion])
  return progress
}

/**
 * A switch: the iOS 26 switch of the phone layer (a 63x28 track, a 37x24 capsule thumb, `--switch-*`), or Android's
 * (a 31x14dp track and a 20.6dp thumb over it, a 2dp ring of the track's color around a knob of the card's color, the
 * track's color changing as the thumb moves; a 50dp switch row, the label 11dp from the switch). Props follow
 * @plexui/ui.
 */
export function Switch({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  color,
  label,
  description,
  labelPosition = "end",
  disabled = false,
  accessibilityLabel,
  testID,
  style,
}: SwitchProps) {
  const theme = useTheme()
  const [own, setOwn] = useState(defaultChecked)
  const checked = checkedProp ?? own
  const progress = useSwitchProgress(theme, checked)
  // At the end of an Android List row with no text of its own: Android's switch's track ends on the row's end line,
  // 21 in, with a value, a select's value and a badge (Telegram's 37dp view holds its track 3 in from its ends)
  const rowEnd = useContext(RowEndContext) != null
  const hold = useContext(RowHoldContext)
  // A row's touch and hold, held here, where the row's touches and its screen reader focus are
  const rowAction = useContext(RowActionContext)
  const toggle = () => {
    if (disabled) return
    if (checkedProp === undefined) setOwn(!checked)
    onCheckedChange?.(!checked)
  }
  const described = useDescription(description)
  const hasText = label != null || description != null
  // Android's switch has no press of its own: a held row (or the switch's own label) draws the press round its thumb.
  // Disabled, the switch and its text fade to half (as a switch row's), each on its own
  const control = (pressed: boolean) =>
    theme.isAndroid ? (
      <View style={[disabled ? styles.dim : null, rowEnd && !hasText ? androidRowEnd(theme) : null]}>
        <AndroidTrack theme={theme} checked={checked} disabled={disabled} color={color} progress={progress} held={pressed && !disabled} />
      </View>
    ) : (
      <IOSTrack theme={theme} checked={checked} disabled={disabled} color={color} progress={progress} held={pressed && !disabled} />
    )
  const text = <ControlLabel control="switch" label={label} description={description} disabled={disabled} descriptionId={described.id} />
  return (
    <Pressable
      {...described.props}
      {...spaceToggles(toggle)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? (typeof label === "string" ? label : undefined)}
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      disabled={disabled}
      {...rowHold(hold)}
      {...holdProps({}, rowEnd ? rowAction : null)}
      {...rowHint(rowAction, described)}
      onPress={toggle}
      testID={testID}
      // Android's switch row: 50dp, the text ending 11dp before the switch's 37dp view
      style={[styles.row, { gap: theme.isAndroid ? 11 : theme.length("--switch-label-gap", 8), minHeight: theme.isAndroid ? 50 : 44 }, style]}
    >
      {({ pressed }) => (
        <>
          {/* A switch without a label hugs its track: an empty growing slot would push it away from a row's end */}
          {labelPosition === "start" && hasText ? <View style={styles.grow}>{text}</View> : null}
          {control(pressed)}
          {labelPosition === "end" && hasText ? <View style={styles.grow}>{text}</View> : null}
        </>
      )}
    </Pressable>
  )
}

/**
 * The track of a switch on its own, for a row that is the switch (a List row toggles as a whole, as a Settings
 * preference): no press or accessibility of its own. `pressed` is the row's press; Android's switch draws none of
 * its own (its thumb ripple is opt-in), so the row's press is all there is.
 */
export function SwitchTrack({ checked, disabled = false, pressed = false, color }: { checked: boolean; disabled?: boolean; pressed?: boolean; color?: "primary" | "accent" }) {
  const theme = useTheme()
  const progress = useSwitchProgress(theme, checked)
  const rowEnd = useContext(RowEndContext) != null
  return theme.isAndroid ? (
    <View style={[disabled ? styles.dim : null, rowEnd ? androidRowEnd(theme) : null]}>
      {/* A held row holds its switch too, as Android passes a press to a child that takes none of its own */}
      <AndroidTrack theme={theme} checked={checked} disabled={disabled} color={color} progress={progress} held={pressed && !disabled} />
    </View>
  ) : (
    <IOSTrack theme={theme} checked={checked} disabled={disabled} color={color} progress={progress} />
  )
}

type TrackProps = { theme: Theme; checked: boolean; disabled: boolean; color?: "primary" | "accent"; progress: Animated.Value; held?: boolean }

/**
 * iOS 26's knob held down: the lens, 58 x 38 over the 37 x 24 knob on its center, a faint white glass with a soft
 * shadow and a light rim, growing in 200ms (the phone CSS's `--mobile-switch-knob-lens-*`, measured on the simulator).
 */
const LENS = { width: 58, height: 38, fill: "rgba(255, 255, 255, 0.09)", shadow: "0px 4.5px 8px rgba(0, 0, 0, 0.12), 0px 0px 0px 0.33px rgba(0, 0, 0, 0.2)" }

function IOSTrack({ theme, checked, disabled, color, progress, held = false }: TrackProps) {
  const width = theme.length("--switch-track-width", 63)
  const height = theme.length("--switch-track-height", 28)
  const thumbWidth = theme.length("--switch-thumb-width", 37)
  const thumbHeight = theme.length("--switch-thumb-size", 24)
  const offset = theme.length("--switch-thumb-offset", 2)
  // The accent switch (its own `color`, or the ThemeProvider's `selectionColor`) is the system green, as the web's
  // (`--switch-accent-color`, #34C759 / #30D158). Disabled, the phone switch keeps its colors at half opacity (Is
  // Enabled=False), as the web's phone layer
  const on = (color ?? theme.selectionColor) === "accent" ? theme.color("--switch-accent-color", theme.scheme === "dark" ? "#30D158" : "#34C759") : theme.color("--switch-track-color-checked")
  const off = theme.color("--switch-track-color")
  const [lens] = useState(() => new Animated.Value(held ? 1 : 0))
  // As the knob's place: the lens moves only when the press changes, never on mount
  const lensTarget = useRef(held ? 1 : 0)
  useEffect(() => {
    const to = held ? 1 : 0
    // Less motion asked for snaps it first, a lens it stopped midway included
    if (theme.reducedMotion) {
      lensTarget.current = to
      lens.stopAnimation()
      lens.setValue(to)
      return
    }
    if (lensTarget.current === to) return
    lensTarget.current = to
    const animation = Animated.timing(lens, { toValue: to, duration: 200, easing: Easing.bezier(0.19, 1, 0.22, 1), useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [held, lens, theme.reducedMotion])
  return (
    <View style={{ width, height, borderRadius: height / 2, backgroundColor: checked ? on : off, justifyContent: "center", opacity: disabled ? 0.5 : 1 }}>
      <Animated.View
        style={{
          position: "absolute",
          // From the start of the track: on is at its end, the right in a left-to-right row and the left in a right-to-left one
          start: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, width - thumbWidth - offset] }),
          width: thumbWidth,
          height: thumbHeight,
          borderRadius: thumbHeight / 2,
          // The phone layer draws the thumb flat (`--switch-thumb-shadow: none`); held, it is the lens
          backgroundColor: held ? LENS.fill : theme.color("--switch-thumb-color"),
          boxShadow: held ? LENS.shadow : undefined,
          transform: [
            { scaleX: lens.interpolate({ inputRange: [0, 1], outputRange: [1, LENS.width / thumbWidth] }) },
            { scaleY: lens.interpolate({ inputRange: [0, 1], outputRange: [1, LENS.height / thumbHeight] }) },
          ],
        }}
      />
    </View>
  )
}

/**
 * Android's switch, Telegram's (`--switch-android-style: material3` takes Material 3's): its view 37x20dp, the track
 * 31x14 in it (corners 7), the 20dp thumb (a 2dp ring in the track's color round a 16dp disc) its center 7 to 24 along
 * the track, travelling 17. A held row holds it: a 36dp circle of the track's color round the thumb.
 */
const ANDROID_VIEW = { width: 37, height: 20 }
const ANDROID_TRACK = { width: 31, height: 14 }
const ANDROID_START = (ANDROID_VIEW.width - ANDROID_TRACK.width) / 2
const ANDROID_THUMB = 20
const ANDROID_RING = 2
/** The thumb's center: 7 into the track off, 17 further on. */
const ANDROID_THUMB_FROM = 7
const ANDROID_TRAVEL = 17
/** The press round a held switch's thumb: 36 across. */
const ANDROID_PRESS = 36

/** At a List row's end the track ends on the row's end line: Telegram's 37dp view holds its track 3 in from its ends. */
const androidRowEnd = (theme: Theme): ViewStyle => ({ marginEnd: theme.token("--switch-android-style") === "material3" ? 0 : -ANDROID_START })

function AndroidTrack(props: TrackProps) {
  // An app on Material 3's switch sets it once in its brand: `tokens: { "--switch-android-style": "material3" }`
  return props.theme.token("--switch-android-style") === "material3" ? <Material3Track {...props} /> : <CompactTrack {...props} />
}

/**
 * Material 3's switch: a 52x32dp track; off, its container color (surfaceContainerHighest) inside a 2dp outline with a
 * 16dp handle in the outline color; on, the selection color under a 24dp handle in onPrimary; held, a 28dp handle.
 */
const M3_SWITCH = { width: 52, height: 32, outline: 2, off: 16, on: 24, held: 28 }

function Material3Track({ theme, color, progress, held }: TrackProps) {
  const m = theme.material
  const on = selectionColor(theme, color)
  const track = progress.interpolate({ inputRange: [0, 1], outputRange: [m.surfaceContainerHighest, on] })
  const outline = progress.interpolate({ inputRange: [0, 1], outputRange: [m.outline, on] })
  // On, the handle takes the label color of the track's own palette, so a primary track (light at night) keeps a dark one
  const fill = progress.interpolate({ inputRange: [0, 1], outputRange: [m.outline, selectionLabelColor(theme, color)] })
  const size = held ? M3_SWITCH.held : progress.interpolate({ inputRange: [0, 1], outputRange: [M3_SWITCH.off, M3_SWITCH.on] })
  // The handle's center: half the track's height from its start off, from its end on (mirrored right to left)
  const center = progress.interpolate({ inputRange: [0, 1], outputRange: [M3_SWITCH.height / 2, M3_SWITCH.width - M3_SWITCH.height / 2] })
  const half = Animated.divide(size, 2)
  return (
    <Animated.View style={[styles.m3Track, { backgroundColor: track, borderColor: outline }]}>
      <Animated.View
        style={{
          position: "absolute",
          start: Animated.subtract(Animated.subtract(center, half), M3_SWITCH.outline),
          top: Animated.subtract(Animated.subtract(M3_SWITCH.height / 2, half), M3_SWITCH.outline),
          width: size,
          height: size,
          borderRadius: Animated.divide(size, 2),
          backgroundColor: fill,
        }}
      />
    </Animated.View>
  )
}

function CompactTrack({ theme, color, progress, held }: TrackProps) {
  // The knob is the card's color (the white of a card); the track off the gray of an off switch, on the selection
  // color (the switch's own, or the ThemeProvider's)
  const card = theme.colors.groupedSurface
  const off = androidSwitchOff(theme)
  const on = selectionColor(theme, color)
  const track = progress.interpolate({ inputRange: [0, 1], outputRange: [off, on] })
  // The thumb's start edge: its center 7 into the track off, 17 further on (mirrored in a right-to-left row)
  const from = ANDROID_START + ANDROID_THUMB_FROM - ANDROID_THUMB / 2
  const start = progress.interpolate({ inputRange: [0, 1], outputRange: [from, from + ANDROID_TRAVEL] })
  return (
    <View style={styles.androidView}>
      {/* Held, a 36dp circle of the track's color at 15% round the thumb, as a held settings row's switch */}
      {held ? <Animated.View pointerEvents="none" style={[styles.androidPress, { start: Animated.subtract(start, (ANDROID_PRESS - ANDROID_THUMB) / 2), backgroundColor: track }]} /> : null}
      <Animated.View style={[styles.androidTrack, { backgroundColor: track }]} />
      <Animated.View style={[styles.androidThumb, { start, backgroundColor: track }]}>
        <View style={[styles.androidKnob, { backgroundColor: card }]} />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  grow: { flex: 1, minWidth: 0 },
  dim: { opacity: 0.5 },
  // The row ends 21dp in; Android's switch stands 22dp in
  m3Track: { width: M3_SWITCH.width, height: M3_SWITCH.height, borderRadius: M3_SWITCH.height / 2, borderWidth: M3_SWITCH.outline },
  androidView: { width: ANDROID_VIEW.width, height: ANDROID_VIEW.height, justifyContent: "center" },
  androidTrack: { position: "absolute", start: ANDROID_START, top: (ANDROID_VIEW.height - ANDROID_TRACK.height) / 2, width: ANDROID_TRACK.width, height: ANDROID_TRACK.height, borderRadius: ANDROID_TRACK.height / 2 },
  androidThumb: {
    position: "absolute",
    top: (ANDROID_VIEW.height - ANDROID_THUMB) / 2,
    width: ANDROID_THUMB,
    height: ANDROID_THUMB,
    borderRadius: ANDROID_THUMB / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  androidKnob: { width: ANDROID_THUMB - 2 * ANDROID_RING, height: ANDROID_THUMB - 2 * ANDROID_RING, borderRadius: ANDROID_THUMB / 2 - ANDROID_RING },
  androidPress: { position: "absolute", top: (ANDROID_VIEW.height - ANDROID_PRESS) / 2, width: ANDROID_PRESS, height: ANDROID_PRESS, borderRadius: ANDROID_PRESS / 2, opacity: 0.15 },
})
