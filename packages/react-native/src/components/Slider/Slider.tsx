import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Animated, Easing, Platform, StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import Reload from "../../icons/plex/Reload"
import { iosRowInset, usePlainRows } from "../../internal/row"
import { textOf } from "../../internal/children"
import { isRTL } from "../../internal/direction"
import { withAlpha } from "../../theme/material"
import { androidSwitchOff } from "../Switch/Switch"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { materialType } from "../../theme/typography"
import { IconButton } from "../IconButton/IconButton"
import { Text } from "../Text/Text"

export type SliderMark = {
  value: number
  label: string
}

type SliderBaseProps = {
  /** @default 0 */
  min?: number
  /** @default 100 */
  max?: number
  /** @default 1 */
  step?: number
  /** The label over the slider, with the value at its end. */
  label?: ReactNode
  /** A unit after the value (`%`), or before it with `prefixUnit` (`$`). */
  unit?: string
  prefixUnit?: string
  /** Hides the value beside the label. @default false */
  hideValue?: boolean
  /**
   * Labels of points of the scale, over the track, each over the thumb's place at its value. iOS writes them as
   * Settings' Balance writes L, its value and R: 15/20 in the label color, the baseline 31pt over the track's middle,
   * a mark at either end of the range 5pt in from that end of the track. Android writes them over the track in 13dp,
   * the one a thumb stands on in the accent. Horizontal only.
   */
  marks?: SliderMark[]
  /** @default "horizontal" */
  orientation?: "horizontal" | "vertical"
  disabled?: boolean
  /** Symbols at either end of the track (`speaker` and `speaker.wave.3`). Horizontal only. */
  startAdornment?: ReactNode
  endAdornment?: ReactNode
  trackColor?: string
  rangeColor?: string
  /**
   * A mark at each step. iOS 27.2's ticks: a 3pt dot 8.5pt under the track's middle where the thumb stands on the
   * step (`--slider-tick-*`), the thumb covering its own, where the steps stand 9pt or more apart; horizontal only.
   * They hold the thumb as iOS's do: it stays on its step under a finger's first travel, gives way, and runs to the
   * next step on a spring as the value moves on, the fill with it. A press on the thumb keeps its value. Android draws
   * Telegram's stepped slider (its SlideChooseView, STEP_CELL): a 2dp line in the switch's track color, the part passed
   * in the range's color, broken 2 either side of a 6 dot at each step, the dot the color of its side, a 12 thumb with
   * a 24 halo at 31% while held, gliding 60ms to each step; with `marks` the words 13 in the gray text, the chosen one
   * in the accent's words, their baseline 20 over the line, and in a List's cell Telegram's 74 with 22 at the sides. Up to
   * 20 steps: more keep Android's plain track.
   *
   * An array of values puts iOS's dot at those values only, as Settings' Balance marks its ends and its middle under
   * a slider of fine steps; they draw the dots and do not hold the thumb (Android draws none). @default false
   */
  ticks?: boolean | number[]
  /** The name for assistive technologies when there is no text `label`. */
  "aria-label"?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

type SingleSliderProps = SliderBaseProps & {
  /** When false or left out, the slider has one thumb. */
  range?: false
  value: number
  onChange: (value: number) => void
  /** Called once the finger lets go, with the last value. */
  onChangeEnd?: (value: number) => void
  /** A value offered back by a reset button beside the value, shown while the value is another. */
  resetValue?: number
  /** @default "Reset to default" */
  resetTooltip?: string
}

type RangeSliderProps = SliderBaseProps & {
  /** A thumb for each value. */
  range: true
  value: number[]
  onChange: (value: number[]) => void
  onChangeEnd?: (value: number[]) => void
  /** The fewest steps between two thumbs. @default 0 */
  minStepsBetweenThumbs?: number
}

export type SliderProps = SingleSliderProps | RangeSliderProps

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
/** The least room between two marks; closer marks all hide, as on the web. */
const MARK_SPACING = 16
/** Steps at least 13dp apart are far enough apart to see: Android's thumb glides to each rather than following the finger. */
const MIN_STEP_SPACING = 13
/** iOS draws its dots where the steps stand three dots' widths apart or more; closer steps draw none. */
const MIN_IOS_TICK_SPACING = 9
/** Inter's ascent and its line (ascent and descent) in ems: a line's baseline, the text centred in its height. */
const INTER_ASCENT = 0.96875
const INTER_LINE = 1.2109375
const baselineIn = (fontSize: number, lineHeight: number) => (lineHeight - INTER_LINE * fontSize) / 2 + INTER_ASCENT * fontSize
/**
 * A slider that is a row of a List (List's rows map it here): the cell of Settings' Balance on iOS (the owner's
 * iPhone, 26.11), 81pt with marks over the track: their baseline 25 under the cell's top (the letters 14 under it)
 * and the track's middle 25 over its bottom. A slider with no marks is the row's 52, its track in the middle.
 */
export const SliderCellContext = createContext<{ name?: string } | null>(null)
const CELL_MARKS_BASELINE = 25
const CELL_TRACK_BOTTOM = 25
/** Android's slider: a 3dp track, a 12dp thumb (16 while held) whose center runs 16 in from either end. */
const ANDROID_TRACK = 3
/**
 * Telegram's stepped slider (SlideChooseView), its cell 74 tall: the words' baseline 28 under its top and 22 in from
 * its sides, the line's middle 48 under its top; a 6 dot at each step, the 2 line broken 2 either side of it; the
 * thumb 12, a 24 halo at 31% (80 of 255) while held.
 */
const STEP_CELL = { height: 74, side: 22, baseline: 28, track: 48, dot: 6, gap: 2, line: 2, thumb: 12, halo: 24, haloAlpha: 80 / 255 } as const
/** Where Roboto's baseline stands under the top of a line of `size` on `lineHeight`. */
/** The most steps Telegram's stepped cell draws a dot each for: about 15 apart on a phone's track. */
const STEP_CELL_MOST = 20
const robotoBaseline = (lineHeight: number, size: number) => (lineHeight - size * (2400 / 2048)) / 2 + size * (1900 / 2048)
/**
 * The slider: a thumb glides to its new place in 60ms (an ease-out, cubic-bezier(0, 0, 0.58, 1)) on a stepped track
 * or when the value is set from outside; under a finger on a fine track it follows at once.
 */
const SEEK_GLIDE = { duration: 60, easing: Easing.bezier(0, 0, 0.58, 1) }
/**
 * iOS 27.2's ticks hold the thumb, measured frame by frame on the simulator (UISlider with a TrackConfiguration that
 * allows tick values only, and SwiftUI's Slider(step:) with SliderTick, alike). The finger's travel from where it
 * pressed counts, less its first 0.2 of a step. The thumb stands on its step until that travel is a quarter of a step
 * from it, then gives way at twice the finger's pace, half way to the next step as the travel reaches half a step past
 * its own (0.7 of a step from the press). The value moves on there and the thumb runs to the new step ahead of the
 * finger, held there until the finger comes to it. Going back is the same, measured from where the travel stands, so
 * the value returns as soon as the finger is 0.3 of a step back over the step it left. The thumb follows on a
 * spring of 0.3s and a damping of 0.75, a little past its step and back, and settles on its step when the finger lets
 * go; a value set from outside glides on the same spring.
 */
const TICK_HOLD = { deadZone: 0.2, hold: 0.25, margin: 0.04 }
/** A spring by its response (seconds) and damping ratio, as SwiftUI and UIKit give theirs. */
const springOf = (response: number, damping: number) => ({ stiffness: (2 * Math.PI / response) ** 2, damping: 2 * damping * (2 * Math.PI / response), mass: 1 })
/**
 * iOS 27.2's UISlider in a finger's hold, measured frame by frame on the simulator. A press takes a thumb only on it,
 * or 4pt past its ends (`slop`); elsewhere on a plain track it does nothing (with ticks the thumb still glides to the
 * step under it). The thumb stays where the finger took it and follows it 1:1, stretching 2pt along the track while
 * the finger moves. Held, the white capsule (38x24) becomes a clear glass lens of 57x38 that overshoots to 59 in 65ms
 * and settles by 200ms (a spring of 0.12s, damping 0.6), the white fading out over its first 45ms; let go, it shrinks
 * back in about 170ms with no overshoot (0.2s, damping 1) as the white comes back. The lens shows the track and the
 * fill through it, the fill ending at the thumb's center in a round cap: a hairline rim (black at 21% over a light
 * page, white at 29% at night), a faint fill, light at its top and bottom edges, and a shadow under it.
 */
const GRIP = { along: 57, across: 38, slop: 4, stretch: 2, fade: 45, back: 150, still: 80 }
const GRIP_SPRING = springOf(0.12, 0.6)
const LET_GO_SPRING = springOf(0.2, 1)
const TICK_SPRING = { stiffness: (2 * Math.PI / 0.3) ** 2, damping: 2 * 0.75 * (2 * Math.PI / 0.3), mass: 1 }
/** The thumb's pull toward the finger, in steps, for a travel `past` its step: none within a quarter, half at half. */
const tickPull = (past: number) => Math.sign(past) * Math.min(0.5, Math.max(0, Math.abs(past) - TICK_HOLD.hold) * (0.5 / (0.5 - TICK_HOLD.hold)))
/** The names Radix gives the thumbs of a range, which the web slider keeps. */
const thumbName = (index: number, count: number) => (count === 2 ? (index === 0 ? "Minimum" : "Maximum") : count > 2 ? `Value ${index + 1} of ${count}` : "")

/**
 * A box from `from` to `to` along the track (from its start, or its bottom when vertical), `cross` across it. The
 * start is logical, so a right-to-left layout runs the track from the right, as UISlider and Compose's Slider do
 * (whatever `swapLeftAndRightInRTL` says), and a press is mapped back from that side.
 */
const span = (vertical: boolean, from: number, to: number, cross: number): ViewStyle =>
  vertical ? { position: "absolute", bottom: from, height: Math.max(0, to - from), width: cross } : { position: "absolute", start: from, width: Math.max(0, to - from), height: cross }

/**
 * A value in a range, as @plexui/ui's Slider (one thumb or a `range` of them, `marks`, `orientation`, `resetValue`).
 * iOS 26 (`--slider-*` of the phone layer): a 6pt track, the range in `--slider-range-color`, a 38x24 white capsule
 * thumb with `--slider-thumb-shadow`, a 52pt control; the label and the value 17/22 over it, the reset the kit's
 * small round gray button. Android: a 3dp track, the active part in the accent, a 12dp round thumb that grows to 16
 * while held, with a 32dp halo; its marks over the track. A range and a vertical slider draw
 * the same parts.
 */
export function Slider(props: SliderProps) {
  const {
    min = 0,
    max = 100,
    step = 1,
    label,
    unit,
    prefixUnit,
    hideValue = false,
    marks = [],
    orientation = "horizontal",
    disabled = false,
    startAdornment,
    endAdornment,
    trackColor,
    rangeColor,
    "aria-label": ariaLabel,
    testID,
    style,
  } = props
  const theme = useTheme()
  const [length, setLength] = useState(0)
  // The thumb a finger holds, and whether the pointer is over one (the web)
  const [active, setActive] = useState<number | null>(null)
  const [hover, setHover] = useState(false)
  // A range's thumbs, so a press on the web focuses the thumb it moves and the arrows go on moving it
  const thumbs = useRef<Array<{ focus?: () => void } | null>>([])
  // Whether the press in hand runs on a right-to-left track, read as it lands
  const flipped = useRef(false)
  const android = theme.isAndroid
  const vertical = orientation === "vertical"
  const range = props.range === true
  const values = props.range === true ? props.value : [props.value]
  const resetValue = props.range === true ? undefined : props.resetValue
  const gap = props.range === true ? (props.minStepsBetweenThumbs ?? 0) * step : 0
  // Android's slider of whole steps is Telegram's stepped one (STEP_CELL): its first and last dots stand 3 in
  const stepTotal = step > 0 ? (max - min) / step : 0
  // Telegram's cell is a few choices: steps too many for a dot each (past STEP_CELL_MOST) keep the plain track (Codex on 0.182.0)
  const stepCell =
    android && !vertical && props.range !== true && props.ticks === true && Math.round(stepTotal) >= 1 && Math.round(stepTotal) <= STEP_CELL_MOST && Math.abs(stepTotal - Math.round(stepTotal)) < 1e-6
  // The thumb's length along the track: its center runs from half of it to the end less half of it, as UISlider and
  // Android keep it on the track (Android's 32dp selector; the stepped one's end dots)
  const thumb = stepCell ? STEP_CELL.dot : android ? 32 : theme.length("--slider-thumb-width", 38)
  const thumbAcross = android ? 32 : theme.length("--slider-thumb-height", 24)
  // Android's track answers in the 48dp minimum touch size
  const control = android ? 48 : theme.length("--slider-control-height", 52)
  const ratio = (value: number) => (max > min ? (clamp(value, min, max) - min) / (max - min) : 0)
  const travel = Math.max(0, length - thumb)
  const stepCount = step > 0 ? (max - min) / step : 0
  const steps = Math.round(stepCount)
  const whole = props.ticks === true && steps >= 1 && Math.abs(stepCount - steps) < 1e-6
  // iOS's dots: one at each step, where the thumb's centre stands on it
  const dots =
    android || vertical ? []
    : Array.isArray(props.ticks) ? tickValues(props.ticks, min, max).map((value) => thumb / 2 + ratio(value) * travel)
    : whole && travel / steps >= MIN_IOS_TICK_SPACING ? Array.from({ length: steps + 1 }, (_, index) => thumb / 2 + (index / steps) * travel)
    : []
  const center = (value: number) => thumb / 2 + ratio(value) * travel
  const precision = String(step).split(".")[1]?.length ?? 0
  const format = (value: number) => `${prefixUnit ?? ""}${value.toFixed(precision)}${unit ?? ""}`
  const snap = (raw: number) => {
    const stepped = Math.round((raw - min) / step) * step + min
    return clamp(Number(stepped.toFixed(10)), min, max)
  }
  // A thumb stays between its neighbors, `minStepsBetweenThumbs` apart
  const bounded = (index: number, value: number) => clamp(value, index > 0 ? values[index - 1] + gap : min, index < values.length - 1 ? values[index + 1] - gap : max)
  const emit = (next: number[]) => (props.range === true ? props.onChange(next) : props.onChange(next[0]))
  const emitEnd = (next: number[]) => (props.range === true ? props.onChangeEnd?.(next) : props.onChangeEnd?.(next[0]))
  const set = (index: number, raw: number) => {
    const value = bounded(index, snap(raw))
    if (value === values[index]) return values
    const next = values.slice()
    next[index] = value
    emit(next)
    return next
  }
  // locationX is physical: a right-to-left track counts from the right
  const along = (event: GestureResponderEvent) =>
    vertical ? length - event.nativeEvent.locationY : flipped.current ? length - event.nativeEvent.locationX : event.nativeEvent.locationX
  const valueAt = (position: number) => min + clamp((position - thumb / 2) / Math.max(1, travel), 0, 1) * (max - min)
  // The thumb a press moves: the nearest, the first on a tie, but of thumbs on one value the one on the press's side
  const nearest = (value: number) =>
    values.reduce((best, current, index) => {
      const distance = Math.abs(current - value)
      const bestDistance = Math.abs(values[best] - value)
      return distance < bestDistance || (distance === bestDistance && current === values[best] && value > current) ? index : best
    }, 0)
  // The values a finger set last: on Android's plain track the thumb stands on them at once
  const [fingerSet, setFingerSet] = useState<string | null>(null)
  // iOS's ticks hold the thumb (TICK_HOLD): the thumbs' places as they glide, and the press a finger holds
  const held = !android && whole && dots.length > 0
  const spacing = steps > 0 ? travel / steps : 0
  const stepOf = (value: number) => Math.round((value - min) / step)
  const stepAt = (index: number) => center(min + index * step)
  const press = useRef<{ thumb: number; from: number; origin: number; at: number; caught: number } | null>(null)
  // iOS: each thumb's hold (GRIP), its stretch along a drag, and the thumb a finger holds on a plain track with where
  // on it the finger took it, and its last place and time, for its pace
  // (Both made again, the new thumbs where they stand, when the slider's count of thumbs changes)
  const thumbsAt = () => ({
    glides: values.map((value) => new Animated.Value(center(value))),
    grips: values.map((): Grip => ({ size: new Animated.Value(0), white: new Animated.Value(1), stretch: new Animated.Value(0) })),
  })
  const [{ glides, grips }, setThumbs] = useState(thumbsAt)
  if (glides.length !== values.length) setThumbs(thumbsAt())
  const holding = useRef<{ thumb: number; offset: number; at: number; time: number } | null>(null)
  const stillTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stretchTo = (index: number, to: number) => {
    const grip = grips[index]
    if (grip == null) return
    if (theme.reducedMotion) return grip.stretch.setValue(0)
    Animated.spring(grip.stretch, { toValue: to, ...LET_GO_SPRING, useNativeDriver: false }).start()
  }
  const grab = (index: number, on: boolean) => {
    const grip = grips[index]
    if (android || grip == null) return
    if (stillTimer.current != null) clearTimeout(stillTimer.current)
    if (theme.reducedMotion) {
      grip.size.setValue(on ? 1 : 0)
      grip.white.setValue(on ? 0 : 1)
      grip.stretch.setValue(0)
      return
    }
    Animated.spring(grip.size, { toValue: on ? 1 : 0, ...(on ? GRIP_SPRING : LET_GO_SPRING), useNativeDriver: false }).start()
    Animated.timing(grip.white, { toValue: on ? 0 : 1, duration: on ? GRIP.fade : GRIP.back, easing: Easing.out(Easing.quad), useNativeDriver: false }).start()
    if (!on) stretchTo(index, 0)
  }
  const across = (event: GestureResponderEvent) => (vertical ? event.nativeEvent.locationX : event.nativeEvent.locationY)
  // The thumb under a press on iOS: on it or 4 past its ends, within its height across the track; on a tie the
  // nearest by value (the one on the press's side when they stand on one value)
  const thumbUnder = (position: number, cross: number) => {
    if (Math.abs(cross - control / 2) > thumbAcross / 2) return null
    const under = values.map((value, index) => ({ index, off: Math.abs(position - center(value)) })).filter((one) => one.off <= thumb / 2 + GRIP.slop)
    if (under.length === 0) return null
    const pick = nearest(valueAt(position))
    return under.some((one) => one.index === pick) ? pick : under.reduce((best, one) => (one.off < best.off ? one : best)).index
  }
  // iOS's plain track takes a press only on a thumb; Android's and a track of ticks anywhere
  const takes = (event: GestureResponderEvent) => {
    if (disabled) return false
    if (android || held) return true
    flipped.current = !vertical && isRTL(event.currentTarget)
    return thumbUnder(along(event), across(event)) != null
  }
  // A drag of the held thumb: where the finger is, less where on the thumb it took it
  const drag = (event: GestureResponderEvent) => {
    const state = holding.current
    if (state == null || disabled) return values
    const position = along(event)
    const next = set(state.thumb, valueAt(position - state.offset))
    const time = event.nativeEvent.timestamp
    const moved = Math.abs(position - state.at) > 0.25
    state.at = position
    state.time = time
    if (moved) {
      stretchTo(state.thumb, GRIP.stretch)
      if (stillTimer.current != null) clearTimeout(stillTimer.current)
      const thumbIndex = state.thumb
      stillTimer.current = setTimeout(() => stretchTo(thumbIndex, 0), GRIP.still)
    }
    return next
  }
  useEffect(() => () => {
    if (stillTimer.current != null) clearTimeout(stillTimer.current)
  }, [])
  const glide = (index: number, to: number) => {
    const place = glides[index]
    if (place == null) return
    if (theme.reducedMotion) {
      place.stopAnimation()
      place.setValue(to)
      return
    }
    Animated.spring(place, { toValue: to, ...TICK_SPRING, useNativeDriver: false }).start()
  }
  // The steps a thumb may take: a range's neighbors `minStepsBetweenThumbs` away
  const reach = (index: number) => {
    const apart = props.range === true ? (props.minStepsBetweenThumbs ?? 0) : 0
    return [index > 0 ? stepOf(values[index - 1]) + apart : 0, index < values.length - 1 ? stepOf(values[index + 1]) - apart : steps]
  }
  // The finger at `position`: the step its travel stands on, where the thumb goes, and the value it sets
  const ride = (position: number) => {
    const state = press.current
    if (state == null || spacing <= 0 || disabled) return
    const moved = (position - state.origin) / spacing
    const past = Math.abs(moved) <= TICK_HOLD.deadZone ? 0 : moved - Math.sign(moved) * TICK_HOLD.deadZone
    const [low, high] = reach(state.thumb)
    let at = state.at
    while (at < high && past - (at - state.from) > 0.5 + TICK_HOLD.margin) {
      at += 1
      state.caught = 1
    }
    while (at > low && past - (at - state.from) < -0.5 - TICK_HOLD.margin) {
      at -= 1
      state.caught = -1
    }
    const off = past - (at - state.from)
    // A step just reached holds the thumb until the finger comes to it
    if (state.caught !== 0 && off * state.caught >= 0) state.caught = 0
    state.at = at
    glide(state.thumb, theme.reducedMotion ? stepAt(at) : clamp(stepAt(at) + (state.caught !== 0 ? 0 : tickPull(off)) * spacing, stepAt(low), stepAt(high)))
    if (at !== stepOf(values[state.thumb])) set(state.thumb, min + at * step)
  }
  const letGo = () => {
    const state = press.current
    press.current = null
    if (state == null) return values
    glide(state.thumb, stepAt(state.at))
    const next = values.slice()
    next[state.thumb] = bounded(state.thumb, snap(min + state.at * step))
    return next
  }
  // A value set from outside glides to its step, and so does a thumb let go (on the value it holds, should the value
  // it set not be taken); a new length or a slider that stops holding places them at once
  const laidOut = useRef(length)
  const places = values.map(center).join(" ")
  useEffect(() => {
    const jump = !held || laidOut.current !== length
    laidOut.current = length
    places
      .split(" ")
      .map(Number)
      .forEach((to, index) => {
        if (press.current?.thumb === index) return
        const place = glides[index]
        if (place == null) return
        if (jump || theme.reducedMotion) {
          place.stopAnimation()
          place.setValue(to)
        } else Animated.spring(place, { toValue: to, ...TICK_SPRING, useNativeDriver: false }).start()
      })
  }, [held, places, length, active, theme.reducedMotion, glides])
  const move = (event: GestureResponderEvent, index: number | null) => {
    // A slider disabled during a drag stops changing
    if (disabled) return values
    const raw = valueAt(along(event))
    const next = set(index ?? nearest(raw), raw)
    if (next !== values) setFingerSet(next.join(" "))
    return next
  }
  const nudge = (index: number, by: number) => {
    if (disabled) return
    const next = set(index, values[index] + by)
    if (next !== values) emitEnd(next)
  }
  const big = Math.max(step, (max - min) / 10)
  const keysFor = (index: number) =>
    Platform.OS === "web" && !disabled
      ? {
          tabIndex: 0 as const,
          onKeyDown: (raw: unknown) => {
            const event = raw as { key: string; preventDefault: () => void; currentTarget?: unknown }
            const value = values[index]
            // A right-to-left track grows to the left, so the left arrow raises it (Radix's slider); a vertical one keeps its keys
            const forward = !vertical && isRTL(event.currentTarget) ? -step : step
            const by: Record<string, number> = { ArrowRight: forward, ArrowUp: step, ArrowLeft: -forward, ArrowDown: -step, PageUp: big, PageDown: -big, Home: min - value, End: max - value }
            if (!(event.key in by)) return
            event.preventDefault()
            nudge(index, by[event.key])
          },
        }
      : {}
  // A slider that is a List's only row takes the list's header for its name
  const cell = useContext(SliderCellContext)
  // In iOS's plain list the cell's text starts at the screen's margin
  const plainRows = usePlainRows()
  const name = ariaLabel ?? (textOf(label) || cell?.name || undefined)
  // Each thumb is adjustable for a screen reader: swipe up or down for a tenth of the range
  const adjustable = (index: number) => {
    const text = format(values[index])
    return {
      ...keysFor(index),
      accessible: true,
      accessibilityRole: "adjustable" as const,
      accessibilityLabel: range ? `${name ?? ""} ${thumbName(index, values.length)}`.trim() || undefined : name,
      accessibilityState: { disabled },
      accessibilityValue: { min, max, now: values[index], text },
      accessibilityActions: [{ name: "increment" }, { name: "decrement" }],
      onAccessibilityAction: (event: AccessibilityActionEvent) => nudge(index, event.nativeEvent.actionName === "increment" ? big : -big),
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-valuenow": values[index],
      "aria-valuetext": text,
      // A slider is horizontal unless it says otherwise; React Native has no orientation of its own to tell
      ...(Platform.OS === "web" ? { "aria-orientation": orientation } : {}),
    }
  }
  const labelType = android ? materialType.bodyLarge : { fontSize: theme.length("--slider-label-font-size", 17), lineHeight: theme.length("--slider-label-line-height", 22) }
  const valueColor = disabled ? "disabled" : android ? "secondary" : theme.color("--slider-value-color", theme.colors.labelSecondary)
  // The reset shows while the value is another, and while a finger holds the thumb; hidden, it keeps its place
  const resetHidden = resetValue === undefined || disabled || (values[0] === resetValue && active == null)
  const reset = () => {
    if (props.range === true || resetValue === undefined || disabled || props.value === resetValue) return
    props.onChange(resetValue)
    props.onChangeEnd?.(resetValue)
  }
  const shows = (node: ReactNode) => !vertical && node != null && typeof node !== "boolean" && node !== ""
  const track = (
    <View
      {...(range ? {} : adjustable(0))}
      onLayout={(event: LayoutChangeEvent) => setLength(vertical ? event.nativeEvent.layout.height : event.nativeEvent.layout.width)}
      // The track follows the finger from where it lands; a scroll view does not take the drag back
      onStartShouldSetResponder={takes}
      // A drag that began beside an iOS thumb never takes it on the way
      onMoveShouldSetResponder={() => !disabled && (android || held)}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        flipped.current = !vertical && isRTL(event.currentTarget)
        const position = along(event)
        const plain = !android && !held
        const index = (plain ? thumbUnder(position, across(event)) : null) ?? nearest(valueAt(position))
        setActive(index)
        grab(index, true)
        if (plain) {
          holding.current = { thumb: index, offset: position - center(values[index]), at: position, time: event.nativeEvent.timestamp }
          return
        }
        if (!held) {
          move(event, index)
          return
        }
        // A press on the thumb keeps its value; elsewhere on the track the thumb glides to the step under the finger
        const next = Math.abs(position - center(values[index])) <= thumb / 2 ? values : move(event, index)
        const from = stepOf(next[index])
        press.current = { thumb: index, from, origin: position, at: from, caught: 0 }
        glide(index, stepAt(from))
      }}
      onResponderMove={(event) => (held ? ride(along(event)) : android ? move(event, active) : drag(event))}
      onResponderRelease={(event) => {
        setActive(null)
        if (active != null) grab(active, false)
        if (held) {
          const next = letGo()
          if (!disabled) emitEnd(next)
        } else if (!android) {
          const next = drag(event)
          holding.current = null
          if (!disabled) emitEnd(next)
        } else if (!disabled) emitEnd(move(event, active))
        // On the web the thumb that moved takes the focus, so the arrows go on moving it: on release, as a press's
        // own focus change (to the nearest focusable ancestor) comes after the press is handled
        if (range && Platform.OS === "web" && active != null) thumbs.current[active]?.focus?.()
      }}
      onResponderTerminate={() => {
        setActive(null)
        if (active != null) grab(active, false)
        holding.current = null
        letGo()
      }}
      // A tap on a touch screen ends with emulated mouse events, whose mousedown would take the focus the release just
      // gave a thumb; the track keeps its press to itself (a range's thumbs take the focus on release instead)
      {...(range && !disabled && Platform.OS === "web" ? { onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } : {})}
      // On the web the pointer is a hand over a thumb, closed while it holds one
      {...(!disabled && Platform.OS === "web"
        ? {
            onMouseMove: (event: { nativeEvent: { offsetX: number; offsetY: number }; currentTarget?: unknown }) => {
              const x = event.nativeEvent.offsetX
              const y = event.nativeEvent.offsetY
              const position = vertical ? length - y : isRTL(event.currentTarget) ? length - x : x
              const over = thumbUnder(position, vertical ? x : y) != null
              setHover((was) => (was === over ? was : over))
            },
            onMouseLeave: () => setHover(false),
          }
        : {})}
      style={[vertical ? { width: control, flex: 1 } : { height: control }, Platform.OS === "web" && !disabled ? ({ cursor: active != null ? "grabbing" : hover ? "grab" : "auto" } as ViewStyle) : null]}
    >
      {android ? (
        <AndroidTrack
          theme={theme}
          centers={values.map(center)}
          range={range}
          vertical={vertical}
          length={length}
          active={active}
          disabled={disabled}
          rangeColor={rangeColor}
          trackColor={trackColor}
          edge={thumb / 2}
          steps={stepCell ? steps : 0}
        />
      ) : (
        <IOSTrack
          theme={theme}
          grips={grips}
          centers={held ? glides : values.map(center)}
          edge={thumb / 2}
          ticks={dots}
          control={control}
          range={range}
          vertical={vertical}
          length={length}
          disabled={disabled}
          rangeColor={rangeColor}
          trackColor={trackColor}
        />
      )}
      {/* A range's thumbs are elements of their own for a screen reader and the keyboard; a press goes to the track */}
      {range
        ? values.map((value, index) => (
            <View
              key={index}
              ref={(instance: unknown) => {
                thumbs.current[index] = instance as { focus?: () => void } | null
              }}
              pointerEvents="none"
              {...adjustable(index)}
              style={span(vertical, center(value) - control / 2, center(value) + control / 2, control)}
            />
          ))
        : null}
    </View>
  )
  // The marks over the track push it down by what they stand above it: Android's reach 8dp into its 48dp, iOS's
  // baseline stands 31 over the track's middle
  const markType = android ? ANDROID_MARK : { fontSize: theme.length("--slider-mark-font-size", 15), lineHeight: theme.length("--slider-mark-line-height", 20) }
  // Telegram's stepped slider: the words' baseline 20 over the line's middle (28 and 48 under its cell's top)
  const stepMarkTop = STEP_CELL.baseline - robotoBaseline(ANDROID_MARK.lineHeight, ANDROID_MARK.fontSize)
  const markGap = stepCell ? STEP_CELL.track - control / 2 - ANDROID_MARK.lineHeight - stepMarkTop : android ? -MARKS_OVERLAP : Math.max(0, theme.length("--slider-marks-baseline", 31) - control / 2 - (markType.lineHeight - baselineIn(markType.fontSize, markType.lineHeight)))
  const marked = !vertical && marks.length > 0
  // A larger text size grows the marks' line, and the track goes down by it
  const lift = marked ? markType.lineHeight + theme.lineGrowth(markType.lineHeight) + markGap : 0
  // In a List's cell: the row's insets; with marks on iOS, Balance's 81pt cell
  const balance = cell != null && !android && marked && label == null
  const cellStyle: ViewStyle | null =
    cell == null || vertical
      ? null
      : stepCell && marked
        ? // Telegram's cell: 74 tall, the words 22 in from its sides, the line's middle 26 over its end
          { paddingHorizontal: STEP_CELL.side, paddingTop: stepMarkTop, paddingBottom: STEP_CELL.height - STEP_CELL.track - control / 2, minHeight: STEP_CELL.height }
      : {
          paddingHorizontal: android ? 16 : iosRowInset(theme, plainRows),
          minHeight: theme.length("--field-row-min-height", 52),
          justifyContent: "center",
          ...(balance ? { paddingTop: CELL_MARKS_BASELINE - baselineIn(markType.fontSize, markType.lineHeight), paddingBottom: Math.max(0, CELL_TRACK_BOTTOM - control / 2) } : null),
        }
  const body = (
    // No token defines --slider-vertical-height: Slider.module.css falls back to 200px, as here
    <View testID={testID} style={[vertical ? [styles.vertical, { height: theme.length("--slider-vertical-height", 200) }] : styles.root, cellStyle, style]}>
      {label != null ? (
        <View style={[styles.labelRow, { minHeight: android ? 32 : theme.length("--slider-label-height", 44) }, vertical ? styles.verticalLabel : null]}>
          <Text color={disabled ? "disabled" : "primary"} style={[vertical ? null : styles.grow, { fontSize: labelType.fontSize, lineHeight: labelType.lineHeight }]}>
            {label}
          </Text>
          {resetValue !== undefined ? (
            <View
              pointerEvents={resetHidden ? "none" : "auto"}
              accessibilityElementsHidden={resetHidden}
              importantForAccessibility={resetHidden ? "no-hide-descendants" : "auto"}
              aria-hidden={resetHidden}
              style={{ opacity: resetHidden ? 0 : 1 }}
            >
              <IconButton
                icon={<Reload />}
                size="2xs"
                variant="soft"
                color="secondary"
                pill
                disabled={resetHidden}
                accessibilityLabel={props.range === true ? "" : (props.resetTooltip ?? "Reset to default")}
                onPress={reset}
              />
            </View>
          ) : null}
          {!hideValue ? (
            <Text tabularNums color={valueColor} style={{ fontSize: labelType.fontSize, lineHeight: labelType.lineHeight }}>
              {values.map(format).join(" – ")}
            </Text>
          ) : null}
        </View>
      ) : null}
      {vertical ? (
        track
      ) : (
        // A Balance cell ends 25 under the track's middle: the control's lower half reaches past it
        <View style={[styles.controlRow, balance ? { marginBottom: Math.min(0, CELL_TRACK_BOTTOM - control / 2) } : null]}>
          {shows(startAdornment) ? <View style={[styles.adornment, { height: control, marginTop: lift }]}>{startAdornment}</View> : null}
          <View style={styles.grow}>
            {/* The marks stand over the track, iOS's as Balance's L and R */}
            {marked ? (
              <Marks
                marks={marks}
                min={min}
                max={max}
                center={center}
                length={length}
                edge={thumb / 2}
                stepLength={(travel * step) / Math.max(1e-9, max - min)}
                type={markType}
                gap={markGap}
                theme={theme}
                stepped={stepCell}
              />
            ) : null}
            {track}
          </View>
          {shows(endAdornment) ? <View style={[styles.adornment, { height: control, marginTop: lift }]}>{endAdornment}</View> : null}
        </View>
      )}
    </View>
  )
  // Android's track: the thumb follows the finger 1:1 and a tap puts it there at once. Steps far enough apart to see
  // make it glide 60ms to each step, as Android's seek bar of steps; a value set from outside glides on any
  // track
  const stepped = (travel * step) / Math.max(1e-9, max - min) >= MIN_STEP_SPACING
  const follow = !stepped && fingerSet === values.join(" ")
  // Android's thumbs glide to their places, and the marks take the accent as a thumb nears them: the scope holds a
  // glide for each thumb (a new count of thumbs starts a new scope)
  return android ? (
    <GlideScope key={values.length} centers={values.map(center)} length={length} still={theme.reducedMotion || follow} glide={SEEK_GLIDE}>
      {body}
    </GlideScope>
  ) : (
    body
  )
}

type Glide = { duration: number; easing: (value: number) => number }
/** The thumbs' centers along the track as they glide, from the start (Android). */
const GlideContext = createContext<Animated.Value[]>([])

function GlideScope({ centers, length, still, glide, children }: { centers: number[]; length: number; still: boolean; glide: Glide; children: ReactNode }) {
  const [glides] = useState(() => centers.map((at) => new Animated.Value(at)))
  // A new length places the thumbs at once: only a new value glides
  const laidOut = useRef(length)
  const targets = centers.join(" ")
  // Where the thumbs were last sent, and their glide there: thumbs that mount where they stand have nothing to move,
  // and a glide under way goes on to the same place
  const sent = useRef(targets)
  const gliding = useRef<Animated.CompositeAnimation | null>(null)
  useEffect(() => () => gliding.current?.stop(), [])
  useEffect(() => {
    const to = targets.split(" ").map(Number)
    const jump = still || laidOut.current !== length
    laidOut.current = length
    if (jump) {
      sent.current = targets
      gliding.current?.stop()
      gliding.current = null
      glides.forEach((value, index) => {
        value.stopAnimation()
        value.setValue(to[index])
      })
      return
    }
    if (sent.current === targets) return
    sent.current = targets
    gliding.current?.stop()
    const animation = Animated.parallel(glides.map((value, index) => Animated.timing(value, { toValue: to[index], ...glide, useNativeDriver: false })))
    gliding.current = animation
    animation.start()
  }, [targets, length, still, glide, glides])
  return <GlideContext.Provider value={glides}>{children}</GlideContext.Provider>
}

type MarksProps = {
  marks: SliderMark[]
  min: number
  max: number
  center: (value: number) => number
  length: number
  edge: number
  stepLength: number
  type: { fontSize: number; lineHeight: number }
  gap: number
  theme: Theme
  /** Telegram's stepped slider: the chosen one in the accent's words. */
  stepped?: boolean
}

/**
 * The marks of the scale over the track, each centered on the thumb's place at its value and kept inside the track.
 * Marks closer than 16 to each other all hide, as the web's (which first tries to wrap them; a phone row has no room
 * to); their row keeps its room, so the track and the adornments stay where they are. iOS: 15/20 in the label color,
 * a mark at either end of the range 5 in from that end of the track (`--slider-mark-end-inset`), as Balance's L and
 * R. Android: 13dp in the secondary gray, the one a thumb stands on in the accent, the end ones lined up with the
 * thumb's outer edge at either end.
 */
function Marks({ marks, min, max, center, length, edge, stepLength, type, gap, theme, stepped = false }: MarksProps) {
  const [widths, setWidths] = useState<Record<number, number>>({})
  const glides = useContext(GlideContext)
  const android = theme.isAndroid
  const sorted = [...marks].sort((a, b) => a.value - b.value)
  sorted.forEach((mark, index) => {
    if (mark.value < min || mark.value > max) throw new Error(`Slider mark value ${mark.value} is out of bounds [${min}, ${max}]`)
    if (index > 0 && sorted[index - 1].value === mark.value) throw new Error("Slider marks must have unique values")
  })
  // Android's end labels start and end 3dp out from the thumb's centre at either end; iOS's ends stand 5 in
  const inset = theme.length("--slider-mark-end-inset", 5)
  const [low, high] = android ? [edge - 3, length - edge + 3] : [inset, length - inset]
  const lefts = sorted.map((mark) => {
    const width = widths[mark.value]
    if (width == null) return null
    const end = Math.max(low, high - width)
    if (!android && mark.value === min) return low
    if (!android && mark.value === max) return end
    return clamp(center(mark.value) - width / 2, low, end)
  })
  const measured = length > 0 && lefts.every((left) => left != null)
  const collide = measured && lefts.some((left, index) => index < lefts.length - 1 && (left as number) + widths[sorted[index].value] + MARK_SPACING > (lefts[index + 1] as number))
  const shown = measured && !collide
  const accent = stepped ? "accent" : theme.material.primary
  const color = theme.color("--slider-mark-color", theme.colors.text)
  return (
    <View
      pointerEvents={android ? "none" : undefined}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
      aria-hidden={!shown}
      // Android's labels reach 8dp into the 48dp track's upper half
      style={{ height: type.lineHeight + theme.lineGrowth(type.lineHeight), marginBottom: gap }}
    >
      {sorted.map((mark, index) => {
        const place = { position: "absolute" as const, start: lefts[index] ?? 0, opacity: shown ? 1 : 0 }
        const label = (color: string, key?: number) => (
          <Text
            key={key}
            numberOfLines={1}
            color={color}
            onLayout={(event: LayoutChangeEvent) => {
              const width = event.nativeEvent.layout.width
              setWidths((current) => (current[mark.value] === width ? current : { ...current, [mark.value]: width }))
            }}
            style={[android ? null : place, { fontSize: type.fontSize, lineHeight: type.lineHeight }]}
          >
            {mark.label}
          </Text>
        )
        if (!android) return label(color, mark.value)
        // The accent copy fades in as a thumb comes within a step of the mark, as Android blends the label's color
        const at = center(mark.value)
        const reach = Math.max(1, stepLength)
        const near = glides.length > 0 ? clampUnit(glides.map((glide) => glide.interpolate({ inputRange: [at - reach, at, at + reach], outputRange: [0, 1, 0], extrapolate: "clamp" }))) : 0
        return (
          <View key={mark.value} style={place}>
            {label("secondary")}
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: near }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
              <Text numberOfLines={1} color={accent} style={{ fontSize: type.fontSize, lineHeight: type.lineHeight }}>
                {mark.label}
              </Text>
            </Animated.View>
          </View>
        )
      })}
    </View>
  )
}

/** Android's labels: 13dp, reaching 8dp into the track's 48dp. */
const ANDROID_MARK = { fontSize: 13, lineHeight: 16 }
const MARKS_OVERLAP = 8

type Amount = number | Animated.Value | Animated.AnimatedInterpolation<number> | ReturnType<typeof Animated.add> | ReturnType<typeof Animated.subtract> | ReturnType<typeof Animated.multiply>

/** Every node that moves can be mapped through a range; their own types do not say so with one signature. */
const mapped = (amount: Exclude<Amount, number>) => amount as Animated.Value

/** The sum of several amounts, held to 0..1. */
const clampUnit = (amounts: Amount[]) => {
  const sum = amounts.slice(1).reduce<Amount>((total, amount) => Animated.add(total, amount), amounts[0] ?? 0)
  return typeof sum === "number" ? clamp(sum, 0, 1) : mapped(sum).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: "clamp" })
}

/** `span` for amounts that move: from `start` along the track, `size` long, `cross` across it. */
const moving = (vertical: boolean, start: Amount, size: Amount, cross: Amount) =>
  (vertical ? { position: "absolute", bottom: start, height: size, width: cross } : { position: "absolute", start, width: size, height: cross }) as Animated.WithAnimatedValue<ViewStyle>

type TrackProps = { theme: Theme; centers: number[]; range: boolean; vertical: boolean; length: number; disabled: boolean; rangeColor?: string; trackColor?: string }
/** An iOS thumb's hold: 0 at rest to 1 held, its white over the lens (1 to 0), and its stretch along a drag. */
type Grip = { size: Animated.Value; white: Animated.Value; stretch: Animated.Value }

/**
 * iOS 26's track, 6pt, filled to the last thumb, and its white capsule thumbs. With ticks, iOS 27.2's dots under it
 * (`--slider-tick-*`: 3pt, 8.5 under the track's middle, the opaque separator), drawn before the thumbs, so a thumb
 * covers the dot of its step.
 */
function IOSTrack({
  theme,
  centers: places,
  edge,
  ticks,
  control,
  range,
  vertical,
  length,
  disabled,
  rangeColor,
  trackColor,
  grips,
}: Omit<TrackProps, "centers"> & { centers: Array<number | Animated.Value>; edge: number; ticks: number[]; control: number; grips: Grip[] }) {
  const size = theme.length("--slider-track-size", 6)
  const dot = theme.length("--slider-tick-size", 3)
  const below = theme.length("--slider-tick-offset", 8.5)
  const dotColor = theme.color("--slider-tick-color", theme.scheme === "dark" ? "#38383a" : "#c6c6c8")
  const thumbAlong = theme.length("--slider-thumb-width", 38)
  const thumbAcross = theme.length("--slider-thumb-height", 24)
  // A gliding thumb's spring runs a little past its step: the thumb stays on the track
  const end = Math.max(edge + 1, length - edge)
  const centers = places.map((at) => (typeof at === "number" ? at : at.interpolate({ inputRange: [edge, end], outputRange: [edge, end], extrapolate: "clamp" })))
  // The fill runs from the start (or the first thumb of a range) to the last thumb's center
  const from: Amount = range ? centers[0] : 0
  const to: Amount = centers[centers.length - 1]
  const filled =
    typeof from === "number" && typeof to === "number"
      ? Math.max(0, to - from)
      : mapped(Animated.subtract(to as Animated.Value, from as Animated.Value)).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: "clamp" })
  const shadow = theme.token("--slider-thumb-shadow")
  // The lens a held thumb becomes (GRIP): a hairline rim, a faint fill, light at its edges, a shadow under it
  const dark = theme.scheme === "dark"
  const heldAlong = theme.length("--slider-thumb-held-width", GRIP.along)
  const heldAcross = theme.length("--slider-thumb-held-height", GRIP.across)
  const lens = {
    backgroundColor: theme.color("--slider-thumb-held-background", dark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.04)"),
    borderColor: theme.color("--slider-thumb-held-rim", dark ? "rgba(255, 255, 255, 0.29)" : "rgba(0, 0, 0, 0.21)"),
    boxShadow: dark
      ? "0 4px 9px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(255, 255, 255, 0.06)"
      : "0 4px 9px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.7), inset 0 -1px 0 rgba(255, 255, 255, 0.5), inset 0 4px 6px rgba(0, 0, 0, 0.04)",
  }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, { opacity: disabled ? 0.5 : 1 }]}>
      <View
        style={[
          vertical ? { width: size, height: "100%" } : { height: size, width: "100%" },
          { borderRadius: theme.length("--slider-track-radius", 3), backgroundColor: trackColor ?? theme.color("--slider-track-color"), overflow: "hidden" },
        ]}
      >
        {/* Its end a round cap at the thumb's center, which a held thumb's lens shows */}
        <Animated.View testID="slider-fill" style={[moving(vertical, from, filled, size), { borderRadius: size / 2, backgroundColor: rangeColor ?? theme.color("--slider-range-color") }]} />
      </View>
      {ticks.map((at, index) => (
        <View
          key={`tick-${index}`}
          testID="slider-tick"
          style={{ position: "absolute", start: at - dot / 2, top: control / 2 + below - dot / 2, width: dot, height: dot, borderRadius: dot / 2, backgroundColor: dotColor }}
        />
      ))}
      {centers.map((at, index) => {
        const grip = grips[index]
        // Held, the capsule grows into the lens on its spring, a drag stretching it along the track
        const along = grip ? Animated.add(grip.size.interpolate({ inputRange: [0, 1], outputRange: [thumbAlong, heldAlong] }), grip.stretch) : thumbAlong
        const cross = grip ? grip.size.interpolate({ inputRange: [0, 1], outputRange: [thumbAcross, heldAcross] }) : thumbAcross
        const radius = typeof cross === "number" ? cross / 2 : Animated.multiply(cross, 0.5)
        const start = typeof along === "number" ? Animated.add(at, -along / 2) : Animated.subtract(at, Animated.multiply(along, 0.5))
        return (
          <Animated.View key={index} testID="slider-thumb" style={moving(vertical, typeof at === "number" && typeof along === "number" ? at - along / 2 : start, along, cross)}>
            <Animated.View style={[StyleSheet.absoluteFill, lens, { borderWidth: 0.5, borderRadius: radius, opacity: grip ? grip.white.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 0 }]} />
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: radius,
                  backgroundColor: theme.color("--slider-thumb-background", "#ffffff"),
                  // The resolver writes the shadow's colors as rgba(), which React Native reads; the kit's value without it
                  boxShadow: typeof shadow === "string" ? shadow : "0 0.5px 4px rgba(0, 0, 0, 0.12), 0 6px 13px rgba(0, 0, 0, 0.12)",
                  opacity: grip ? grip.white : 1,
                },
              ]}
            />
          </Animated.View>
        )
      })}
    </View>
  )
}

function AndroidTrack({ theme, centers, range, vertical, length, active, disabled, rangeColor, trackColor, edge, steps }: TrackProps & { active: number | null; edge: number; steps: number }) {
  const m = theme.material
  // Android: the track in the progress background (the text at 8%, 16% at night), the part to the thumb and the
  // thumb in the progress color (the accent here). A disabled slider dims to half
  const on = rangeColor ?? m.primary
  const glides = useContext(GlideContext)
  if (steps > 0) return <StepTrack theme={theme} center={centers[0]} length={length} active={active != null} disabled={disabled} rangeColor={rangeColor} trackColor={trackColor} edge={edge} steps={steps} />
  const still = theme.reducedMotion
  const off = trackColor ?? withAlpha(m.onSurface, theme.scheme === "dark" ? 0.16 : 0.08)
  const line = ANDROID_TRACK
  // The fill follows the thumbs as they glide
  const first = glides[0] ?? centers[0]
  const last = glides[glides.length - 1] ?? centers[centers.length - 1]
  const from: Amount = range ? first : edge
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, disabled ? styles.dim : null]}>
      <View style={[span(vertical, edge, length - edge, line), { borderRadius: line / 2, backgroundColor: off }]} />
      <Animated.View style={[moving(vertical, from, Animated.subtract(last, from), line), { borderRadius: line / 2, backgroundColor: on }]} />
      {glides.map((glide, index) => (
        <AndroidThumb key={index} center={glide} held={active === index} on={on} vertical={vertical} still={still} />
      ))}
    </View>
  )
}

/**
 * Telegram's stepped slider (SlideChooseView): a 2 line in the switch's track color, the part passed in the range's
 * color, broken 2 either side of a 6 dot at each step, the dot the color of its side and the line 3 shorter beside the
 * chosen step, so the 12 thumb keeps the same 2 round it; the colors follow the thumb as it glides.
 */
function StepTrack({ theme, center, length, active, disabled, rangeColor, trackColor, edge, steps }: { theme: Theme; center: number; length: number; active: boolean; disabled: boolean; rangeColor?: string; trackColor?: string; edge: number; steps: number }) {
  const s = STEP_CELL
  const glides = useContext(GlideContext)
  const on = rangeColor ?? theme.material.primary
  const off = trackColor ?? androidSwitchOff(theme)
  const pitch = Math.max(0, length - 2 * edge) / steps
  const at = (index: number) => edge + index * pitch
  const glide = glides[0]
  const chosen = pitch > 0 ? Math.round((center - edge) / pitch) : 0
  // Passed: 0 before the thumb reaches `from`, 1 once it is at `to`
  const passed = (from: number, to: number) => (glide ? glide.interpolate({ inputRange: [from, Math.max(from + 0.01, to)], outputRange: [0, 1], extrapolate: "clamp" }) : center >= to ? 1 : 0)
  if (length <= 0) return null
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, disabled ? styles.dim : null]}>
      {Array.from({ length: steps }, (_, index) => {
        const from = at(index) + s.dot / 2 + s.gap + (index === chosen ? (s.thumb - s.dot) / 2 : 0)
        const to = at(index + 1) - s.dot / 2 - s.gap - (index + 1 === chosen ? (s.thumb - s.dot) / 2 : 0)
        const box = span(false, from, to, s.line)
        return (
          <View key={`line-${index}`} testID="slider-step-line" style={[box, { backgroundColor: off }]}>
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: on, opacity: passed(at(index), at(index + 1)) }]} />
          </View>
        )
      })}
      {Array.from({ length: steps + 1 }, (_, index) => (
        <View key={`dot-${index}`} testID="slider-step-dot" style={[span(false, at(index) - s.dot / 2, at(index) + s.dot / 2, s.dot), { borderRadius: s.dot / 2, backgroundColor: off, overflow: "hidden" }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: on, opacity: index === 0 ? 1 : passed(at(index - 1), at(index)) }]} />
        </View>
      ))}
      {glide ? <AndroidThumb center={glide} held={active} on={on} vertical={false} still={theme.reducedMotion} stepped /> : null}
    </View>
  )
}

/**
 * A thumb on Android. The slider's grows from 12dp to 16 while held, 1dp of radius per 60ms, with a 32dp halo of
 * its color at 16%; the stepped picker's stays 12dp, its 24dp halo at 31% opening in 150ms while held.
 */
function AndroidThumb({ center, held, on, vertical, still, stepped = false }: { center: Animated.Value; held: boolean; on: string; vertical: boolean; still: boolean; stepped?: boolean }) {
  const [radius] = useState(() => new Animated.Value(6))
  const [halo] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!stepped) return
    halo.stopAnimation()
    if (still) halo.setValue(held ? 1 : 0)
    else Animated.timing(halo, { toValue: held ? 1 : 0, duration: 150, easing: Easing.linear, useNativeDriver: false }).start()
  }, [stepped, held, still, halo])
  useEffect(() => {
    const to = held && !stepped ? 8 : 6
    if (still) {
      radius.stopAnimation()
      radius.setValue(to)
      return
    }
    // The radius grows and shrinks 1dp in 60ms
    radius.stopAnimation((from) => Animated.timing(radius, { toValue: to, duration: Math.abs(to - from) * 60, easing: Easing.linear, useNativeDriver: false }).start())
  }, [held, still, radius, stepped])
  if (stepped) {
    const s = STEP_CELL
    return (
      <>
        <Animated.View style={[moving(vertical, Animated.add(center, -s.halo / 2), s.halo, s.halo), { borderRadius: s.halo / 2, backgroundColor: withAlpha(on, s.haloAlpha), transform: [{ scale: halo }] }]} />
        <Animated.View testID="slider-thumb" style={[moving(vertical, Animated.add(center, -s.thumb / 2), s.thumb, s.thumb), { borderRadius: s.thumb / 2, backgroundColor: on }]} />
      </>
    )
  }
  return (
    <>
      {held ? <Animated.View style={[moving(vertical, Animated.add(center, -16), 32, 32), { borderRadius: 16, backgroundColor: withAlpha(on, 0.16) }]} /> : null}
      {/* A 16dp circle scaled to the radius */}
      <Animated.View style={[moving(vertical, Animated.add(center, -8), 16, 16), { borderRadius: 8, backgroundColor: on, transform: [{ scale: Animated.multiply(radius, 1 / 8) }] }]} />
    </>
  )
}

const styles = StyleSheet.create({
  root: { alignSelf: "stretch" },
  // A vertical slider stands as high as `--slider-vertical-height`, its label over it, centered
  vertical: { alignSelf: "flex-start", alignItems: "center" },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  verticalLabel: { marginBottom: 8 },
  grow: { flex: 1, minWidth: 0 },
  controlRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  adornment: { justifyContent: "center" },
  center: { justifyContent: "center", alignItems: "center" },
  dim: { opacity: 0.5 },
})

/** The values `ticks` names, within the scale, each once and in order */
function tickValues(values: number[], min: number, max: number) {
  return [...new Set(values.filter((value) => Number.isFinite(value) && value >= min && value <= max))].sort((a, b) => a - b)
}
