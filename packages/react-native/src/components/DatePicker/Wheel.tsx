import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Animated, Platform, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import { NO_SELECT } from "../../internal/noSelect"
import { Pressable } from "../../internal/Pressable"
import { nativeDriver } from "../../internal/transition"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"

export type WheelItem = { label: string; disabled?: boolean }

export type WheelColumn = {
  key: string
  items: WheelItem[]
  /** The item at the band. */
  index: number
  /**
   * The wheel stopped on an item, and how many rows it turned there from the value's (a turning column's 11 on to 12
   * is one row). An item that cannot be chosen is reported too: the picker sets the nearest value it allows and the
   * wheels turn to it, as UIDatePicker's go back to its `maximumDate`.
   */
  onChange: (index: number, turn: number) => void
  /** The column's width. */
  width: number
  /** The column's name, read by a screen reader ("Hours"). */
  label: string
  /** Where its labels stand in the column. @default "center" */
  align?: "start" | "center" | "end"
  /** The labels' inset from the column's side they stand at. @default 4 */
  inset?: number
  /**
   * The column turns round, its last row running on into its first: UIDatePicker's months, days, hours and minutes, a
   * NumberPicker that wraps. @default false
   */
  cyclic?: boolean
  /**
   * Whether the row `turn` rows from the value's cannot be chosen, where that differs round a turning column: on a
   * 12-hour clock the 12 under 11 is noon and the 12 over 1 midnight. By default each item's `disabled`.
   */
  disabledAt?: (turn: number) => boolean
}

export type WheelsProps = {
  columns: WheelColumn[]
  /** The wheels' height. @default 202 on iOS (a compact time picker's popover), 270 on Android (five rows of 54) */
  height?: number
  /** iOS: the band's inset from the wheels' sides. @default 20 */
  bandInset?: number
  /** Takes no turns, presses or keys. */
  disabled?: boolean
  testID?: string
}

/** iOS: a row of UIDatePicker's wheels, 32 apart (the band of iOS 27.2, 32 tall). Android: Telegram's NumberPicker's 54dp rows. */
export const IOS_WHEEL_ROW = 32
export const ANDROID_WHEEL_ROW = 54
/** Android's rows by their distance from the band, as Telegram's NumberPicker draws its five: the faded edges (90% over
 * the 126dp each side of the middle 18) and a row squeezed as it nears the wheel's edge, drawn toward the middle. */
const ANDROID_ROWS = {
  distance: [-2.5, -2, -1, 0, 1, 2, 2.5],
  opacity: [0, 0.29, 0.68, 1, 0.68, 0.29, 0],
  scaleX: [0.8, 0.91, 0.98, 1, 0.98, 0.91, 0.8],
  scaleY: [0, 0.56, 0.9, 1, 0.9, 0.56, 0],
  shift: [-18, -7.9, -1.8, 0, 1.8, 7.9, 18],
}

/** The rows a wheel draws each side of the one at its band (and of its value's): the rest are room in its scroll. */
const DRAWN = 12
/** A turning column's rows each side of its middle round, where the wheel goes back (unseen) as it rests. */
const ROUND_ROOM = 100
/** How long after a wheel is turned by hand a change of the value turns the wheels to it, rather than setting them. */
const TURN_FOLLOWS_MS = 600

const mod = (value: number, size: number) => ((value % size) + size) % size

/**
 * The wheels of a time (or date) picker. On iOS UIDatePicker's `.wheels` as iOS 27.2 draws them in a compact time
 * picker's popover: rows 32 apart in Regular 22, a 32 band of the ink at 7% across the columns 20 in from the sides,
 * the rows on the band in the ink and the others in its 35% gray, turning away like a cylinder's. On Android Telegram's
 * wheels (its NumberPicker, as its birthday and schedule pickers set it): five rows of 54 in Regular 18, the middle one
 * between two 2dp lines in the accent, the rows away from it in the ink faded and squeezed toward the middle. A wheel stops on a row; a tap on a row turns it there; VoiceOver and TalkBack turn it one row at a time.
 * A turning column (`cyclic`) runs on round; a row that cannot be chosen stands in a lighter tone, and a wheel stopped
 * on one turns back as the picker sets the value it allows.
 */
export function Wheels({ columns, height: heightProp, bandInset = 20, disabled = false, testID }: WheelsProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const row = android ? ANDROID_WHEEL_ROW : IOS_WHEEL_ROW
  const height = heightProp ?? (android ? row * 5 : 202)
  const ink = android ? theme.material.onSurface : theme.colors.text
  const band = (height - row) / 2
  // Columns wider than the room narrow in step, so the wheels keep inside the band
  const [room, setRoom] = useState(0)
  // When a wheel was last turned by hand: a value that changes with it (January 31 turned to February brings the day
  // to 28, a date past the latest back to it) turns the wheels there, as UIDatePicker's do; one set from outside stands
  // at once
  const [turned] = useState(() => ({ at: 0 }))
  const total = columns.reduce((sum, column) => sum + column.width, 0)
  const fit = room > 0 ? Math.min(1, (room - 2 * (android ? 0 : bandInset)) / total) : 1
  return (
    <View style={[styles.wheels, { height }]} testID={testID} onLayout={(event) => setRoom(event.nativeEvent.layout.width)}>
      {/* The band: the ink at 7% (12% at night) on iOS, two lines in the accent on Android */}
      <View
        pointerEvents="none"
        style={[
          styles.band,
          { top: band, height: row },
          android
            ? { borderTopWidth: 2, borderBottomWidth: 2, borderColor: theme.material.primary, left: 0, right: 0 }
            : { left: bandInset, right: bandInset, borderRadius: 8, backgroundColor: withAlpha(ink, theme.scheme === "dark" ? 0.12 : 0.07) },
        ]}
      />
      {columns.map((column) => (
        <Wheel
          key={column.key}
          column={fit < 1 ? { ...column, width: Math.floor(column.width * fit) } : column}
          disabled={disabled}
          row={row}
          height={height}
          ink={ink}
          turned={turned}
          testID={testID ? `${testID}-${column.key}` : undefined}
        />
      ))}
    </View>
  )
}

function Wheel({ column, row, height, ink, disabled, turned, testID }: { column: WheelColumn; row: number; height: number; ink: string; disabled: boolean; turned: { at: number }; testID?: string }) {
  const theme = useTheme()
  const android = theme.isAndroid
  const { items, index, width, label, align = "center", inset = 4, cyclic = false, disabledAt } = column
  const count = items.length
  // A turning column is its rows round after round, the wheel resting in the middle round
  const rounds = cyclic && count > 0 ? 2 * Math.ceil(ROUND_ROOM / count) + 1 : 1
  const rows = count * rounds
  const middle = count * Math.floor(rounds / 2)
  // An item's row in the scroll at rest: in the middle round when the column turns round
  const home = (item: number) => (cyclic ? middle + item : item)
  const itemAt = (position: number) => (cyclic ? mod(position, count) : Math.max(0, Math.min(count - 1, position)))
  // An item's row nearest a row, the short way round
  const near = (item: number, from: number) => {
    if (!cyclic) return item
    let delta = mod(item - from, count)
    if (delta > count / 2) delta -= count
    return from + delta
  }
  const scroll = useRef<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>(null)
  const [offset] = useState(() => new Animated.Value(home(index) * row))
  const last = useRef(home(index) * row)
  // The value's row, from which a turn is counted (and the rows' tones, round a turning column)
  const rest = useRef(home(index))
  const [restRow, setRestRow] = useState(() => home(index))
  const rested = (position: number) => {
    rest.current = position
    setRestRow(position)
  }
  // The row at the band as last drawn: the rows round it (and round the value's) are drawn
  const [center, setCenter] = useState(() => home(index))
  const centerAt = useRef(home(index))
  const shaped = useRef({ count, cyclic })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const back = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touching = useRef(false)
  // The column as last drawn, for a settle that comes after it
  const latest = useRef(column)
  useLayoutEffect(() => {
    latest.current = column
  })
  const pad = (height - row) / 2
  const web = Platform.OS === "web"
  const at = () => Math.max(0, Math.min(rows - 1, Math.round(last.current / row)))
  const turnTo = (position: number, animated: boolean) => {
    scroll.current?.scrollTo({ y: position * row, animated: animated && !theme.reducedMotion })
  }
  // A row that cannot be chosen, by its turn from the value's row
  const outAt = (position: number) => {
    const { disabledAt: out, items: now } = latest.current
    return out ? out(position - rest.current) : !!now[itemAt(position)]?.disabled
  }
  // The wheel tells the picker the item it stopped on and how far it turned (a whole round too: a 12-hour clock's AM
  // turns PM); on one that cannot be chosen it turns back to the value the picker keeps (a value it changed turns it
  // there itself)
  const report = (item: number, position: number) => {
    const turn = position - rest.current
    const out = outAt(position)
    if (!out) rested(position)
    turned.at = Date.now()
    latest.current.onChange(item, turn)
    if (!out) return
    if (back.current) clearTimeout(back.current)
    back.current = setTimeout(() => {
      back.current = null
      if (touching.current) return
      const from = at()
      const target = near(latest.current.index, from)
      rested(target)
      if (target !== from) turnTo(target, true)
    }, 80)
  }
  // The wheel comes to rest on the row nearest the band
  const settle = () => {
    timer.current = null
    if (touching.current) return
    const position = at()
    const item = itemAt(position)
    const inPlace = Math.abs(last.current - position * row) <= 0.5
    if (!inPlace) turnTo(position, true)
    if (position !== rest.current) {
      const same = item === latest.current.index
      report(item, position)
      // A whole round brings the same item, the value's index unchanged: back to the middle round, unseen, so round
      // after round never runs out of rows
      if (same && inPlace && rest.current === position && position !== home(item)) {
        rested(home(item))
        turnTo(home(item), false)
      }
    } else if (inPlace && position !== home(item)) {
      // Back to the middle round, unseen: its rows are the same
      rested(home(item))
      turnTo(home(item), false)
    }
  }
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y
    last.current = y
    if (!nativeDriver) offset.setValue(y)
    const position = Math.round(y / row)
    if (Math.abs(position - centerAt.current) >= 3) {
      centerAt.current = position
      setCenter(position)
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(settle, web ? 120 : 90)
  }
  // On a phone the scroll drives the rows' turn and the band's copy on the UI thread, with the scroll itself: a copy
  // moved from JS a frame or more behind it doubled and cut the labels in the band as the wheel turned
  const scrolled = useRef(onScroll)
  scrolled.current = onScroll
  const [onNativeScroll] = useState(() =>
    nativeDriver
      ? Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], {
          useNativeDriver: true,
          listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => scrolled.current(event),
        })
      : null,
  )
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (back.current) clearTimeout(back.current)
    },
    [],
  )
  // A value that changes turns the wheel to it: at once when it was set from outside (or the column's rows changed, a
  // month of other days on Android, or it began or ceased to turn round, Android's off its earliest date), turning when
  // a wheel was just turned by hand (a settle still waiting gives way)
  useEffect(() => {
    if (touching.current) return
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    const recounted = shaped.current.count !== count || shaped.current.cyclic !== cyclic
    shaped.current = { count, cyclic }
    const from = at()
    if (!recounted && itemAt(from) === index) {
      const inPlace = Math.abs(last.current - from * row) <= 0.5
      rested(inPlace ? home(index) : from)
      if (inPlace && from !== home(index)) turnTo(home(index), false)
      return
    }
    const follows = !recounted && Date.now() - turned.at < TURN_FOLLOWS_MS
    rested(follows ? near(index, from) : home(index))
    turnTo(rest.current, follows)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, row, count, cyclic])
  const textAlign = align === "start" ? "left" : align === "end" ? "right" : "center"
  const fontSize = android ? 18 : 22
  // A row's look by its distance from the band: it turns away and fades as on a cylinder (iOS); Android fades and
  // squeezes it toward the middle. Made
  // once for each row, so a wheel drawn again (its picker's screen changing) keeps its rows' animations
  const [looks] = useState(() => new Map<string, ReturnType<typeof makeLook>>())
  const rowStyle = (position: number) => {
    const key = `${android ? "a" : "i"}${row}:${position}`
    let look = looks.get(key)
    if (!look) looks.set(key, (look = makeLook(position)))
    return look
  }
  const makeLook = (position: number) => {
    const distance = Animated.divide(Animated.subtract(offset, position * row), row)
    if (android) {
      const by = (outputRange: number[]) => distance.interpolate({ inputRange: ANDROID_ROWS.distance, outputRange, extrapolate: "clamp" })
      return {
        opacity: by(ANDROID_ROWS.opacity),
        transform: [{ translateY: by(ANDROID_ROWS.shift) }, { scaleX: by(ANDROID_ROWS.scaleX) }, { scaleY: by(ANDROID_ROWS.scaleY) }],
      }
    }
    return {
      opacity: distance.interpolate({ inputRange: [-3, -1, 0, 1, 3], outputRange: [0.25, 0.85, 1, 0.85, 0.25], extrapolate: "clamp" }),
      transform: [
        { perspective: 600 },
        { rotateX: distance.interpolate({ inputRange: [-4, 4], outputRange: ["72deg", "-72deg"], extrapolate: "clamp" }) },
        { scale: distance.interpolate({ inputRange: [-3, 0, 3], outputRange: [0.9, 1, 0.9], extrapolate: "clamp" }) },
      ],
    }
  }
  // VoiceOver, TalkBack and the arrow keys turn it a row on or back (round, when it turns round)
  const step = (direction: 1 | -1) => {
    if (disabled || count === 0) return
    const position = near(index, at()) + direction
    if (position < 0 || position >= rows) return
    turnTo(position, true)
    report(itemAt(position), position)
  }
  // A row drawn in the lighter tone: one that cannot be chosen, by its turn from the value's row
  const outDrawn = (position: number) => (disabledAt ? disabledAt(position - restRow) : !!items[itemAt(position)]?.disabled)
  // The rows drawn: round the band's and round the value's (where the wheel goes when it is set)
  const drawn = new Set<number>()
  for (const around of [center, home(index)]) {
    for (let position = Math.max(0, around - DRAWN); position <= Math.min(rows - 1, around + DRAWN); position += 1) drawn.add(position)
  }
  const positions = [...drawn].sort((a, b) => a - b)
  // Android's rows stand in the ink, faded by their distance alone
  const grayAlpha = android ? 1 : 0.35
  const gray = withAlpha(ink, grayAlpha)
  // In a browser the rows are drawn once, in the ink, and the scroll is masked to the gray outside the band: a mask
  // on the scroll stands still as its rows move, where a copy in the band, moved from the scroll's events, lagged it
  const masked = web
  const fade = `rgba(0, 0, 0, ${grayAlpha})`
  const bandMask = `linear-gradient(to bottom, ${fade} ${pad}px, #000 ${pad}px, #000 ${pad + row}px, ${fade} ${pad + row}px)`
  const labelFor = (position: number, color: string, top: number, pressable: boolean) => {
    const item = items[itemAt(position)]
    if (!item) return null
    const out = outDrawn(position)
    const text = (
      <Animated.Text
        numberOfLines={1}
        style={[
          { width, height: row, fontSize, lineHeight: row, textAlign, color: out ? withAlpha(ink, masked && pressable ? 0.2 / grayAlpha : 0.2) : color, paddingStart: align === "end" ? 4 : inset, paddingEnd: align === "start" ? 4 : align === "end" ? inset : 4 },
          theme.font("regular"),
          NO_SELECT,
          rowStyle(position),
        ]}
      >
        {item.label}
      </Animated.Text>
    )
    const place = { position: "absolute" as const, top: top + position * row, left: 0 }
    if (!pressable) return <View key={position} style={place}>{text}</View>
    return (
      <Pressable
        key={position}
        style={place}
        disabled={out || disabled}
        importantForAccessibility="no"
        accessibilityElementsHidden
        onPress={() => {
          turnTo(position, true)
          if (position !== rest.current) report(itemAt(position), position)
        }}
      >
        {text}
      </Pressable>
    )
  }
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index]?.label }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) => step(event.nativeEvent.actionName === "increment" ? 1 : -1)}
      {...((web
        ? {
            tabIndex: disabled ? -1 : 0,
            onKeyDown: (event: { key: string; preventDefault: () => void }) => {
              if (event.key === "ArrowDown") step(1)
              else if (event.key === "ArrowUp") step(-1)
              else return
              event.preventDefault()
            },
          }
        : null) as object)}
      style={{ width, height }}
      testID={testID}
    >
      <Animated.ScrollView
        ref={scroll as never}
        scrollEnabled={!disabled}
        showsVerticalScrollIndicator={false}
        snapToInterval={row}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onNativeScroll ?? onScroll}
        onScrollBeginDrag={() => {
          touching.current = true
        }}
        onScrollEndDrag={() => {
          touching.current = false
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(settle, 90)
        }}
        contentOffset={{ x: 0, y: home(index) * row }}
        onLayout={() => {
          rested(home(latest.current.index))
          turnTo(rest.current, false)
        }}
        contentContainerStyle={{ height: rows * row + 2 * pad }}
        style={masked ? ({ scrollbarWidth: "none", maskImage: bandMask, WebkitMaskImage: bandMask } as object) : null}
      >
        {positions.map((position) => labelFor(position, masked ? ink : gray, pad, true))}
      </Animated.ScrollView>
      {/* On a phone the rows on the band, in the ink: a copy clipped to the band, moving with the wheel */}
      {!masked && (
        <View pointerEvents="none" style={[styles.clip, { top: pad, height: row, width }]}>
          <Animated.View style={{ transform: [{ translateY: Animated.multiply(offset, -1) }] }}>{positions.map((position) => labelFor(position, ink, 0, false))}</Animated.View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wheels: { flexDirection: "row", justifyContent: "center", alignSelf: "stretch" },
  band: { position: "absolute" },
  clip: { position: "absolute", left: 0, overflow: "hidden" },
})
