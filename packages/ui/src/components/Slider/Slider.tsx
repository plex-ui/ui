"use client"

import clsx from "clsx"
import clamp from "lodash/clamp"
import round from "lodash/round"
import { Direction, Slider as RadixSlider } from "radix-ui"
import {
  type ChangeEventHandler,
  type ElementRef,
  type FocusEventHandler,
  type KeyboardEventHandler,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useDebounceCallback, useResizeObserver } from "usehooks-ts"
import { useBreakpoint } from "../../hooks/useBreakpoints"
import { useIsMounted } from "../../hooks/useIsMounted"
import { useLatestValue } from "../../hooks/useLatestValue"
import { usePrevious } from "../../hooks/usePrevious"
import { useStableCallback } from "../../hooks/useStableCallback"
import { toCssVariables } from "../../lib/helpers"
import { Button } from "../Button"
import { Reload } from "../Icon"
import { Tooltip } from "../Tooltip"
import s from "@plexui/styles/components/Slider/Slider.module.css"

export type SliderMark = {
  value: number
  label: string
}

type SliderBaseProps = {
  /**
   * The minimum value the slider can have
   */
  min: number
  /**
   * The maximum value the slider can have
   */
  max: number
  /**
   * The step increment between slider values
   */
  step: number
  /**
   * Unit to display next to the slider value (e.g., ms, px)
   */
  unit?: string
  /**
   * Unit to display to the right of the slider value (e.g., $)
   */
  prefixUnit?: string
  /**
   * Optional label for the slider, which can be a string or React node.
   */
  label?: ReactNode
  /**
   * Accessible name for the slider when there is no visible `label`
   */
  "aria-label"?: string
  /**
   * Id of an element that names the slider; takes precedence over `label`
   */
  "aria-labelledby"?: string
  /**
   * Labels of points of the scale, each at the knob's place at its value: under the track, or over it on an iOS
   * phone (touch.css), as Settings' Balance writes L, its value and R (15/20, the baseline 31px over the track's
   * middle, a mark at either end of the range 5px in from that end of the track). Horizontal only.
   */
  marks?: SliderMark[]
  /**
   * A dot at each step under the track, where the knob's centre stands on it, the knob covering its own: iOS 27.2's
   * ticks on a phone (3px, 8.5px under the track's middle, `--slider-tick-*`), drawn where the steps stand 9px or more
   * apart. Horizontal only; the Plex Android phone draws none. An array of values puts the dots at those values only,
   * as Settings' Balance marks its ends and its middle under a slider of fine steps.
   * @default false
   */
  ticks?: boolean | number[]
  /**
   * Color of the slider track
   */
  trackColor?: string
  /**
   * Color of the slider progress along the track
   */
  rangeColor?: string
  className?: string
  disabled?: boolean
  /**
   * Orientation of the slider
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical"
  /**
   * A symbol at the start of the track, for its least value: a small letter, a quieter speaker. Decorative: the label
   * names the slider. Horizontal only.
   */
  startAdornment?: ReactNode
  /**
   * A symbol at the end of the track, for its greatest value: a large letter, a louder speaker. Horizontal only.
   */
  endAdornment?: ReactNode
  onBlur?: FocusEventHandler<HTMLInputElement>
  onFocus?: FocusEventHandler<HTMLInputElement>
  ref?: React.Ref<ElementRef<typeof RadixSlider.Root> | null>
}

type SingleSliderProps = SliderBaseProps & {
  /**
   * When false or omitted, the slider has a single thumb
   */
  range?: false
  /**
   * The current value of the slider
   */
  value: number
  /**
   * Callback function invoked when the slider value changes.
   */
  onChange: (value: number) => void
  /**
   * Value that will be offered as a "reset to default" option
   */
  resetValue?: number
  /**
   * String that will be displayed in the tooltip
   * @default Reset to default
   */
  resetTooltip?: string
}

type RangeSliderProps = SliderBaseProps & {
  /**
   * When true, the slider supports multiple thumbs
   */
  range: true
  /**
   * Array of values, one per thumb
   */
  value: number[]
  /**
   * Callback function invoked when slider values change.
   */
  onChange: (value: number[]) => void
  /**
   * Minimum number of steps between thumbs
   */
  minStepsBetweenThumbs?: number
}

export type SliderProps = SingleSliderProps | RangeSliderProps

/**
 * With ticks the knob's centre runs from half its width in from either end, where the ticks stand, but Radix maps a
 * pointer across the whole root. A pointer event's x is moved, before Radix reads it, to where Radix's mapping gives
 * the value under the knob's centre: a press on a tick takes that tick's value, and Radix keeps doing the rest (the
 * thumb it moves, its focus, the range's order, the form's input event). The knob's layout width is scaled as the root
 * is (a pressed knob grows into the lens; an ancestor may be scaled), so the two are measured alike.
 */
const onKnobTravel = (event: { clientX: number }, root: HTMLElement, thumb: HTMLElement | null) => {
  const rect = root.getBoundingClientRect()
  const scale = root.offsetWidth > 0 ? rect.width / root.offsetWidth : 1
  const knob = (thumb?.offsetWidth ?? 0) * scale
  const travel = rect.width - knob
  if (travel <= 0) return
  const share = clamp((event.clientX - rect.left - knob / 2) / travel, 0, 1)
  Object.defineProperty(event, "clientX", { value: rect.left + share * rect.width, configurable: true })
}

/**
 * A press on the track of a range moves the thumb whose value lies nearest the press, which Radix focuses only
 * once that value changes. Focusing it at once lets a phone draw the knob being pressed as the lens of glass
 * (Slider.module.css), even when the press leaves the value as it is. The thumb is the one Radix moves: the
 * pointer mapped onto min to max across the root (from the right in a right-to-left direction, which Radix
 * takes from a DirectionProvider), the nearest value, the first on a tie. A press on a thumb itself is left
 * to Radix, which focuses that thumb.
 */
const focusThumbToMove = (event: PointerEvent, root: HTMLElement, values: number[], min: number, max: number, vertical: boolean, rtl: boolean) => {
  const thumbs = Array.from(root.querySelectorAll<HTMLElement>('[role="slider"]'))
  if (thumbs.includes(event.target as HTMLElement)) return
  const rect = root.getBoundingClientRect()
  const ratio = vertical ? (rect.bottom - event.clientY) / rect.height : (rtl ? rect.right - event.clientX : event.clientX - rect.left) / rect.width
  const pointerValue = min + ratio * (max - min)
  const distances = values.map((value) => Math.abs(value - pointerValue))
  const thumb = thumbs[distances.indexOf(Math.min(...distances))]
  if (thumb && thumb !== document.activeElement) thumb.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
}

/** A knob's value from 0 to 1, by which a phone stands the knob on its value as iOS does (Slider.module.css). */
const thumbPercentStyle = (value: number, min: number, max: number) =>
  ({ "--slider-thumb-percent": String(max > min ? clamp((value - min) / (max - min), 0, 1) : 0) }) as React.CSSProperties

/**
 * Where a knob's centre stands at a value (0 to 1), from the start of a track `width` wide. Radix eases the knob
 * over the whole track to keep it inside; on a phone it stands on the value and stops half its width from each
 * end, as iOS (`clamped`, Slider.module.css).
 */
const thumbCentre = (percent: number, width: number, thumbHalf: number, clamped: boolean) =>
  clamped ? clamp(percent * width, thumbHalf, width - thumbHalf) : percent * width + thumbHalf * (1 - 2 * percent)

export const Slider = memo((props: SliderProps) => {
  const {
    className,
    onChange,
    min,
    max,
    step,
    disabled,
    value,
    onBlur,
    onFocus,
    unit,
    prefixUnit,
    label,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    marks: propMarks = [],
    ticks = false,
    trackColor,
    rangeColor,
    orientation = "horizontal",
    startAdornment,
    endAdornment,
    ref: forwardedRef,
  } = props

  const isRange = props.range === true
  const isVertical = orientation === "vertical"
  // The direction Radix slides in: no `dir` is passed, so it is the one of a DirectionProvider, else left to right.
  const direction = Direction.useDirection()

  const id = useId()
  const labelId = `${id}-label`
  // What names the thumbs: an explicit labelledby, else the visible label
  const nameId = ariaLabelledBy ?? (label ? labelId : undefined)
  const precision = useMemo(() => String(step).split(".")[1]?.length ?? 0, [step])

  // Single-mode state for editable input
  const singleValue = isRange ? 0 : (value as number)
  const [inputValue, setInputValue] = useState<string>(
    isRange ? "" : String((value as number).toFixed(precision)),
  )
  const setInputValueNumber = useCallback(
    (nextValue: number) => {
      setInputValue(nextValue.toFixed(precision))
    },
    [precision],
  )

  // prevents input from jumping around while the user is typing
  const singleOnChange = isRange ? undefined : (onChange as (v: number) => void)
  // One debounced function for the slider's lifetime (calling the latest
  // onChange), so an immediate change can cancel the pending typed one
  const debouncedOnChange = useDebounceCallback(
    useStableCallback((nextValue: number) => {
      if (!disabled) singleOnChange?.(nextValue)
    }),
    250,
  )
  const [pointerDown, setPointerDown] = useState(false)
  // A phone's reset is a button of its own beside the value (below)
  const tabletAndUp = useBreakpoint("md")
  // A press ends where the finger lifts, even when something else takes the pointer away (a sheet that a touch
  // drags, a scroll the browser takes over): the slider's own pointerup never comes then, so the window hears the
  // lift and a lost capture ends the press too.
  const releasePress = useRef<(() => void) | null>(null)
  const endPress = useCallback(() => {
    releasePress.current?.()
    releasePress.current = null
    setPointerDown(false)
  }, [])
  useEffect(() => () => releasePress.current?.(), [])
  const [resetPending, setResetPending] = useState(false)
  // Read the controlled owner after a reset request, including a refused request.
  useEffect(() => {
    if (!resetPending) return
    setResetPending(false)
    if (!isRange) setInputValueNumber(singleValue)
  }, [resetPending, isRange, singleValue, setInputValueNumber])
  useEffect(() => () => debouncedOnChange.cancel(), [debouncedOnChange])
  useEffect(() => {
    if (!disabled) return
    debouncedOnChange.cancel()
    endPress()
    if (!isRange) setInputValueNumber(singleValue)
  }, [disabled, isRange, singleValue, setInputValueNumber, debouncedOnChange, endPress])
  const isMounted = useIsMounted()

  // Used to position the input over the thumb
  const inputRef = useRef<HTMLInputElement>(null)

  const inputWidth = getValueWidth(inputValue)

  // Calculate animation duration based on the distance the thumb needs to move
  // Skip custom animation for range mode — let Radix handle it
  const percent = isRange ? 0 : ((value as number) - min) / (max - min)
  const previousPercent = usePrevious(percent)
  const animationDurationMS =
    isRange || !isMounted || pointerDown
      ? 0
      : Math.max(Math.abs(percent - previousPercent) * 300, 100)

  // We assume that the width of the thumb does not change from render to render
  const thumbRef = useRef<HTMLDivElement>(null)

  // Sort marks for collision detection, again only when a value or label changes
  const marksKey = JSON.stringify(propMarks.map(({ value, label }) => [value, label]))
  const marks = useMemo<SliderMark[]>(
    () => [...propMarks].sort((a, b) => a.value - b.value),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [marksKey],
  )

  // Validate marks
  useEffect(() => {
    if (!marks) return
    const markValues = new Set<number>()
    for (const mark of marks) {
      if (mark.value < min || mark.value > max) {
        throw new Error(`Slider mark value ${mark.value} is out of bounds [${min}, ${max}]`)
      }
      if (markValues.has(mark.value)) {
        throw new Error("Slider marks must have unique values")
      }
      markValues.add(mark.value)
    }
  }, [marks, max, min])

  // Update value if out of bounds (single mode only)
  const latestValue = useLatestValue(value)
  const latestOnChange = useLatestValue(onChange)
  useEffect(() => {
    if (isRange) return
    const v = latestValue.current as number
    const clamped = clamp(v, min, max)
    if (clamped !== v) {
      ;(latestOnChange.current as (v: number) => void)(clamped)
      setInputValueNumber(clamped)
    }
  }, [max, min, latestValue, latestOnChange, setInputValueNumber, isRange])

  useEffect(() => {
    if (isRange) return
    if (inputRef.current !== document.activeElement) {
      setInputValueNumber(value as number)
    }
  }, [value, setInputValueNumber, isRange])

  // Single-mode keyboard handler: a key's change replaces a pending typed one
  const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (evt) => {
    if (disabled || isRange || !singleOnChange) return
    if (evt.key === "Home") {
      evt.preventDefault()
      debouncedOnChange.cancel()
      singleOnChange(min)
      setInputValueNumber(min)
    }
    if (evt.key === "End") {
      evt.preventDefault()
      debouncedOnChange.cancel()
      singleOnChange(max)
      setInputValueNumber(max)
    }
    if (evt.key === "ArrowUp") {
      evt.preventDefault()
      const multiplier = evt.shiftKey ? 10 : 1
      const next = clamp(singleValue + step * multiplier, min, max)
      debouncedOnChange.cancel()
      singleOnChange(next)
      setInputValueNumber(next)
    }
    if (evt.key === "ArrowDown") {
      evt.preventDefault()
      const multiplier = evt.shiftKey ? 10 : 1
      const next = clamp(singleValue - step * multiplier, min, max)
      debouncedOnChange.cancel()
      singleOnChange(next)
      setInputValueNumber(next)
    }
    if (evt.key === "Enter" || evt.key === "Escape") {
      evt.preventDefault()
      evt.currentTarget.blur()
    }
  }

  const handleInputChange: ChangeEventHandler<HTMLInputElement> = (evt) => {
    if (disabled || isRange || !singleOnChange) return
    // Mobile decimal keyboards may use a comma. A minus is valid only below zero.
    const nextValue = evt.currentTarget.value.trim().replace(/,/g, ".").replace(min < 0 ? /(?!^-)[^\d.]/g : /[^\d.]/g, "")
    debouncedOnChange.cancel()
    let parsed = parseFloat(nextValue || "0")
    if (Number.isNaN(parsed)) {
      // A lone "-" or "." is a number still being typed: nothing to report yet
      setInputValue(nextValue)
      return
    }
    parsed = clamp(parsed, min, max)
    if (step >= 1) {
      parsed = Math.floor(parsed)
    }
    debouncedOnChange(parsed)
    setInputValue(nextValue)
  }

  const handleInputBlur: FocusEventHandler<HTMLInputElement> = (evt) => {
    if (isRange || !singleOnChange) return
    // Blur commits the typed text, so its pending debounced change is dropped
    debouncedOnChange.cancel()
    if (disabled) {
      setInputValueNumber(singleValue)
      onBlur?.(evt)
      return
    }
    let parsed = parseFloat(evt.target.value.trim().replace(/,/g, ".")) || 0
    if (step >= 1) {
      parsed = Math.floor(parsed)
    } else {
      parsed = round(parsed, precision)
    }
    parsed = clamp(parsed, min, max)
    if (parsed !== singleValue) {
      singleOnChange(parsed)
    }
    setInputValueNumber(parsed)
    onBlur?.(evt)
  }

  // Radix value/onChange wiring
  const radixValue = isRange ? (value as number[]) : [value as number]
  const handleValueChange = (values: number[]) => {
    if (disabled) return
    debouncedOnChange.cancel()
    if (isRange) (onChange as (v: number[]) => void)(values)
    else (onChange as (v: number) => void)(values[0])
  }

  // Single-mode props
  const resetValue = !isRange ? (props as SingleSliderProps).resetValue : undefined
  const resetTooltip = !isRange
    ? (props as SingleSliderProps).resetTooltip ?? "Reset to default"
    : undefined

  // Range-mode props
  const minStepsBetweenThumbs = isRange
    ? (props as RangeSliderProps).minStepsBetweenThumbs
    : undefined

  // Show marks only in horizontal orientation
  const showMarks = marks.length > 0 && !isVertical
  // A dot at each step: whole steps only, and no more than a wide track could hold 9px apart
  const stepCount = step > 0 ? (max - min) / step : 0
  const tickCount = Math.round(stepCount)
  // The dots' shares of the knob's travel: each step's, or those of the values `ticks` names
  const tickShares = useMemo(
    () =>
      isVertical || max <= min ? []
      : Array.isArray(ticks) ? tickValues(ticks, min, max).map((v) => (v - min) / (max - min))
      : ticks && tickCount >= 1 && tickCount <= MAX_TICKS && Math.abs(stepCount - tickCount) < 1e-6 ? Array.from({ length: tickCount + 1 }, (_, i) => i / tickCount)
      : [],
    // An array written inline is a new one each render: its values decide
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isVertical, min, max, Array.isArray(ticks) ? ticks.join(",") : ticks, tickCount, stepCount],
  )
  const showTicks = tickShares.length > 0

  // Format range display text
  const rangeDisplayText = isRange
    ? (value as number[])
        .map((v) => `${prefixUnit ?? ""}${v.toFixed(precision)}${unit ?? ""}`)
        .join(" – ")
    : ""

  // `show && <Icon />` leaves false: no symbol, and no gutter for one. The grid takes the slider's direction, so the
  // start symbol stays at the minimum
  const shows = (node: ReactNode) => node != null && typeof node !== "boolean" && node !== ""
  const hasStart = !isVertical && shows(startAdornment)
  const hasEnd = !isVertical && shows(endAdornment)
  const wrapAdorned = (container: ReactNode) =>
    hasStart || hasEnd ? (
      <div className={s.SliderAdorned} dir={direction} data-disabled={disabled ? "" : undefined}>
        {hasStart && <span className={s.Adornment} data-side="start" aria-hidden="true">{startAdornment}</span>}
        {container}
        {hasEnd && <span className={s.Adornment} data-side="end" aria-hidden="true">{endAdornment}</span>}
      </div>
    ) : container

  return (
    <div
      className={clsx(s.SliderWrap, className)}
      data-orientation={orientation}
    >
      {label && (
        <div className={s.SliderLabel}>
          {/* Range mode renders no value input, so the label only names the thumbs */}
          <label htmlFor={isRange ? undefined : id} id={labelId} className="flex-1">
            {label}
          </label>
          {!isRange && resetValue !== undefined && (
            <Tooltip content={resetTooltip!} compact>
              {/* A phone draws the reset as the small round gray button of the iOS 27 kit beside the row's value:
                  uniform and soft, touch.css makes it the 28px circle that takes touches 44px around it. A desktop
                  one is the bare glyph that shows on hover. */}
              <Button
                size="2xs"
                variant={tabletAndUp ? "ghost" : "soft"}
                color="secondary"
                uniform={!tabletAndUp}
                pill={!tabletAndUp}
                className={s.Reset}
                aria-label={resetTooltip}
                disabled={disabled}
                data-hide={disabled || (resetValue === singleValue && !pointerDown)}
                onClick={() => {
                  if (disabled) return
                  debouncedOnChange.cancel()
                  singleOnChange?.(resetValue)
                  setResetPending(true)
                }}
              >
                <Reload />
              </Button>
            </Tooltip>
          )}
          {isRange ? (
            <span className={s.RangeDisplay}>{rangeDisplayText}</span>
          ) : (
            <div className={s.SliderValue} onClick={() => { if (!disabled) inputRef.current?.focus() }}>
              {prefixUnit && <span className={s.ValueUnit}>{prefixUnit}</span>}
              <input
                id={id}
                className={s.ValueInput}
                ref={inputRef}
                style={{ width: inputWidth }}
                onKeyDown={handleKeyDown}
                value={inputValue}
                type="text"
                inputMode={min < 0 ? "text" : Number.isInteger(min) && Number.isInteger(max) && Number.isInteger(step) ? "numeric" : "decimal"}
                onClick={(e) => e.stopPropagation()}
                onBlur={handleInputBlur}
                onFocus={(e) => {
                  e.currentTarget.setSelectionRange(0, e.currentTarget.value.length)
                  onFocus?.(e)
                }}
                onChange={handleInputChange}
                disabled={disabled}
              />
              {unit && <span className={s.ValueUnit}>{unit}</span>}
            </div>
          )}
        </div>
      )}
      {/* With a symbol at either end the container is the middle column of a grid (Slider.module.css) */}
      {wrapAdorned(
      <div className={s.SliderContainer}>
        <RadixSlider.Root
          ref={forwardedRef}
          className={s.Slider}
          onValueChange={handleValueChange}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={radixValue}
          orientation={orientation}
          minStepsBetweenThumbs={minStepsBetweenThumbs}
          onBlur={onBlur}
          onFocus={onFocus}
          onPointerDown={(event) => {
            if (disabled) return
            if (showTicks) onKnobTravel(event, event.currentTarget, thumbRef.current)
            setPointerDown(true)
            releasePress.current?.()
            const { pointerId } = event
            const end = (lift: PointerEvent) => {
              if (lift.pointerId === pointerId) endPress()
            }
            window.addEventListener("pointerup", end, true)
            window.addEventListener("pointercancel", end, true)
            releasePress.current = () => {
              window.removeEventListener("pointerup", end, true)
              window.removeEventListener("pointercancel", end, true)
            }
            if (isRange) focusThumbToMove(event as unknown as PointerEvent, event.currentTarget, radixValue, min, max, isVertical, direction === "rtl")
          }}
          onPointerMove={showTicks ? (event) => onKnobTravel(event, event.currentTarget, thumbRef.current) : undefined}
          onPointerUp={endPress}
          onPointerCancel={endPress}
          onLostPointerCapture={endPress}
          data-pressed={pointerDown ? "" : undefined}
          data-range={isRange ? "" : undefined}
          data-ticks={showTicks ? "" : undefined}
          style={toCssVariables({
            "slider-duration": `${animationDurationMS}ms`,
            "slider-track-color": trackColor,
            "slider-range-color": rangeColor,
          })}
        >
          <RadixSlider.Track className={s.Track}>
            <RadixSlider.Range className={s.Range} />
            {showTicks && <SliderTicks shares={tickShares} />}
          </RadixSlider.Track>
          {isRange ? (
            (value as number[]).map((_, i) => (
              <RadixSlider.Thumb
                key={i}
                id={`${id}-thumb-${i}`}
                className={s.Thumb}
                style={thumbPercentStyle((value as number[])[i], min, max)}
                // The marks measure the first thumb (all thumbs are the same size)
                ref={i === 0 ? thumbRef : undefined}
                // Name plus the thumb's own Radix name ("Minimum" / "Maximum"),
                // so the endpoints stay distinguishable
                aria-labelledby={nameId ? `${nameId} ${id}-thumb-${i}` : undefined}
                // Only pass aria-label when set: an explicit undefined would
                // replace the name Radix gives the thumb
                {...(!nameId && ariaLabel
                  ? {
                      "aria-label":
                        `${ariaLabel} ${rangeThumbName(i, (value as number[]).length)}`.trim(),
                    }
                  : {})}
              />
            ))
          ) : (
            <RadixSlider.Thumb
              className={s.Thumb}
              style={thumbPercentStyle(value as number, min, max)}
              ref={thumbRef}
              aria-labelledby={nameId}
              {...(!nameId && ariaLabel ? { "aria-label": ariaLabel } : {})}
            />
          )}
        </RadixSlider.Root>
        {showMarks && <SliderMarks marks={marks} thumbRef={thumbRef} min={min} max={max} ticks={showTicks} />}
      </div>,
      )}
    </div>
  )
})
Slider.displayName = "Slider"

// Matches the names Radix gives range thumbs on its own
const rangeThumbName = (index: number, count: number) =>
  count === 2 ? (index === 0 ? "Minimum" : "Maximum") : count > 2 ? `Value ${index + 1} of ${count}` : ""

/** Where the steps are this many, the dots could not stand 9px apart on any screen: none are drawn */
const MAX_TICKS = 300
// The least room between two dots: three dots' widths
const MINIMUM_TICK_SPACING_PX = 9

/** The values `ticks` names, within the scale, each once and in order */
const tickValues = (values: number[], min: number, max: number) =>
  [...new Set(values.filter((value) => Number.isFinite(value) && value >= min && value <= max))].sort((a, b) => a - b)

/**
 * The dots of `ticks`, at each step or at the values named, placed by CSS (Slider.module.css) from their share of the
 * knob's travel; they show once the track's width puts the closest two 9px apart or more.
 */
const SliderTicks = memo(({ shares }: { shares: number[] }) => {
  const ref = useRef<HTMLSpanElement>(null)
  // @ts-expect-error(2322) -- bug in types: https://github.com/juliencrn/usehooks-ts/issues/663
  const { width } = useResizeObserver({ ref })
  const [shown, setShown] = useState(false)
  // The knob widens at the phone breakpoint (14 to 38), also where the track's width stays
  const tabletAndUp = useBreakpoint("md")
  // Measured as it lays out: the knob's width is the stylesheet's (--slider-thumb-width)
  useLayoutEffect(() => {
    if (!ref.current || !width) return
    setShown(ticksFit(ref.current, width, shares))
  }, [width, shares, tabletAndUp])
  return (
    <span ref={ref} className={s.Ticks} aria-hidden="true" data-shown={shown ? "" : undefined}>
      {shares.map((share, index) => (
        <span key={index} className={s.Tick} data-tick="" style={{ "--slider-tick-at": String(share) } as React.CSSProperties} />
      ))}
    </span>
  )
})
SliderTicks.displayName = "SliderTicks"

type MarksProps = {
  marks: SliderMark[]
  thumbRef: React.RefObject<HTMLDivElement | null>
  min: number
  max: number
  /** With ticks a phone's knob travels as Radix places it, not clamped (Slider.module.css): the marks move with it */
  ticks: boolean
}

// The minimum difference we enforce between marks, in pixels
const MINIMUM_MARK_SPACING_PX = 16

const SliderMarks = memo(({ marks, thumbRef, min, max, ticks }: MarksProps) => {
  // We seperate the container and measure divs so that our resize observer
  // does not fire when we adjust the height of the marks container.
  const marksContainerRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  // We measure the width of the slider within this component so that sliders
  // without marks do not pay a performance penalty.
  // @ts-expect-error(2322) -- bug in types: https://github.com/juliencrn/usehooks-ts/issues/663
  const { width: sliderWidth } = useResizeObserver({ ref: measureRef })
  // The knob's travel changes at the phone breakpoint (Slider.module.css), also where the width stays
  const tabletAndUp = useBreakpoint("md")

  useLayoutEffect(() => {
    // Impossible
    if (!thumbRef.current || !marksContainerRef.current) {
      return
    }

    const markElements = Array.from(
      marksContainerRef.current.querySelectorAll("[data-mark]"),
    ) as HTMLDivElement[]

    // Its layout width: a pressed knob is scaled into the lens
    const thumbHalfWidth = thumbRef.current.offsetWidth / 2
    const clamped = getComputedStyle(thumbRef.current).getPropertyValue("--slider-thumb-travel").trim() === "clamped"
    // Over the track on an iOS phone the marks at the ends of the range stand this far in from the track's ends
    // (touch.css); elsewhere they are centred under their values like the rest
    const endInset = parseFloat(getComputedStyle(marksContainerRef.current).getPropertyValue("--slider-mark-end-inset"))

    // Wipe all styles so we can accurately determine the positions of the marks
    markElements.forEach((markEl) => {
      markEl.style.width = ""
      markEl.style.display = ""
    })

    const positionMarks = () => {
      if (!sliderWidth) {
        return
      }

      markElements.forEach((markEl, index) => {
        const markValue = marks[index].value
        const valuePercent = (markValue - min) / (max - min)
        const markWidth = markEl.getBoundingClientRect().width
        const markHalfWidth = markWidth / 2

        // Under the knob's centre at the mark's value, accounting for the width of the mark itself
        let left = thumbCentre(valuePercent, sliderWidth, thumbHalfWidth, clamped) - markHalfWidth

        // Clamp to the left and right bounds of the container
        const inset = Number.isNaN(endInset) ? 0 : endInset
        left = Math.max(inset, Math.min(left, sliderWidth - inset - markWidth))
        if (!Number.isNaN(endInset) && markValue === min) left = inset
        if (!Number.isNaN(endInset) && markValue === max) left = Math.max(inset, sliderWidth - inset - markWidth)

        markEl.style.left = `${left}px`
      })
    }

    const marksHaveCollisions = () => {
      for (let i = 0; i < markElements.length - 1; i++) {
        const currentRect = markElements[i].getBoundingClientRect()
        const nextRect = markElements[i + 1].getBoundingClientRect()

        if (currentRect.right + MINIMUM_MARK_SPACING_PX > nextRect.left) {
          return true
        }
      }
      return false
    }

    positionMarks()

    // If we have collisions, try to wrap the content
    if (marksHaveCollisions()) {
      markElements.forEach((markEl) => {
        markEl.style.width = "min-content"
      })

      positionMarks()

      // Hide all marks if we still have collisions
      if (marksHaveCollisions()) {
        markElements.forEach((markEl) => {
          markEl.style.display = "none"
        })
      }
    }

    const tallestHeight = Math.max(
      ...markElements.map((markEl) => markEl.getBoundingClientRect().height),
    )

    // Give our container a height so that we allocate space on the page
    // for the marks and push down other content when we have to wrap
    marksContainerRef.current.style.height = tallestHeight > 0 ? `${tallestHeight}px` : ""
    // Placed against the slider's width: the marks show, at their own height (Slider.module.css)
    if (sliderWidth) marksContainerRef.current.dataset.measured = ""
  }, [marks, thumbRef, marksContainerRef, min, max, sliderWidth, tabletAndUp, ticks])

  return (
    <div className={s.MarksContainer} ref={marksContainerRef}>
      <div ref={measureRef}>
        {marks.map((mark) => (
          <div key={mark.value} className={s.Mark} data-mark>
            <span className={s.MarkLabel}>{mark.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
})
SliderMarks.displayName = "SliderMarks"

/**
 * The value field is as wide as its characters at any font size: tabular digits are one `ch` each, and a sign,
 * a decimal point or a separator about half of one, so a right-aligned value sits next to its prefix unit.
 */
const getValueWidth = (text: string): string => {
  const digits = text.replace(/[^0-9]/g, "").length
  return `calc(${Math.max(digits + (text.length - digits) / 2, 1)}ch + 1px)`
}

/** Whether a track this wide leaves its closest ticks far enough apart to show, its knob's width taken off. */
function ticksFit(track: HTMLElement, width: number, shares: readonly number[]) {
  const thumb = parseFloat(getComputedStyle(track).getPropertyValue("--slider-thumb-width")) || 14
  const closest = shares.reduce((least, share, i) => (i === 0 ? least : Math.min(least, share - shares[i - 1])), 1)
  return (width - thumb) * closest >= MINIMUM_TICK_SPACING_PX
}
