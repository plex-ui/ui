'use client';

import { useRef, useState } from 'react';
import { Button } from '@plexui/ui/components/Button';
import { FieldGroup } from '@plexui/ui/components/FieldGroup';
import { Slider } from '@plexui/ui/components/Slider';
import { Tooltip } from '@plexui/ui/components/Tooltip';

import { controlsTableStyle, DemoControlBoolean, DemoControlRow, Segments } from './ButtonDemos';
import { PhoneRowsStage, usePhoneRows } from './PhoneRows';
import { sliderCellClassName, sliderCellMarksClassName, sliderCellStackedClassName, sliderCellValueBelowClassName, sliderCellValueClassName, sliderCellValueDisabledClassName, sliderCellValueFieldClassName, sliderCellValueInputClassName } from './phoneRowsTemplate';
import { SliderValueControl } from './SliderValueControl';

const THUMBS = ['one', 'two', 'three'] as const;
type Thumbs = (typeof THUMBS)[number];
// What the value reads: a number, a number and its unit after it, or a currency before it
const UNITS = ['none', 'unit', 'prefixUnit'] as const;
const ORIENTATIONS = ['horizontal', 'vertical'] as const;
// How far one value moves at a time: every point of the scale, or the marks' quarters. A range keeps a step of 1, as
// its thumbs stand minStepsBetweenThumbs steps apart and a coarse step would leave them no room to move
const STEPS = ['1', '5', '10', '25'] as const;
// Ticks mark each step, so a ticked slider has few: the marks' quarters, five values (owner 29.11: «засечек не может
// быть много так»)
const TICKED_STEP = 25;
// Settings' text size (iOS 27.2 › Accessibility › Display & Text Size › Larger Text): seven sizes between a small and a
// large letter, a tick at each, no value
const TEXT_SIZES = { min: 0, max: 6, default: 3 };
const scaleMarks = [0, 25, 50, 75, 100].map((value) => ({ value, label: String(value) }));
// One hue: the fill in green and the track in a light tint of it
const colorProps = { trackColor: '#61C45433', rangeColor: '#61C454' };
// The slider is named after what it sets: a value in percent, in dollars or bare; a range or tiers of them
const NAMES = {
  one: { none: 'Brightness', unit: 'Volume', prefixUnit: 'Max price' },
  two: { none: 'Age range', unit: 'Humidity range', prefixUnit: 'Price range' },
  three: { none: 'Age groups', unit: 'Discount tiers', prefixUnit: 'Price tiers' },
} satisfies Record<Thumbs, Record<(typeof UNITS)[number], string>>;
// A hint on the label, the same for every slider
const HINT = 'Drag to adjust, or type a value';
// A small and a large letter at the ends of the track, as Settings draws a text size slider (iOS 26 Settings ›
// Accessibility › Hover Text › Size, IMG_5940: 16 and 22pt); text, not a symbol font
const adornmentProps = {
  startAdornment: <span className="text-[15px]">A</span>,
  endAdornment: <span className="text-[22px]">A</span>,
};

/**
 * The Overview, with every setting of a slider on one scale from 0 to 100: what the page's examples once showed one
 * by one (Disabled, Marks, Range, Multiple thumbs, Adding a tooltip, Vertical) are its settings (owner 11.11: «в
 * первом примере можно сразу показать все со всеми настройками»). Each number of thumbs keeps its own value.
 *
 * On a phone the slider stands in a cell of an inset grouped list, as iOS Settings draws a named slider: the group's
 * title names it; one value ends the cell, a range goes under the track, and marks show the scale in its place
 * (phoneRowsTemplate). The value at the end of the cell is a field, a number typed in place, as Keynote for iPhone
 * takes one. The reset is a row of its own under the slider's group, as Settings puts "Reset Font Size to Default"
 * under Hover Text's size slider (owner 14.11, IMG_5940). A list of iOS settings has no tooltip or vertical slider,
 * so those stay on desktop, and so does the unit while marks take the value's place.
 */
export function SliderOverviewDemo() {
  const phone = usePhoneRows();
  const [thumbs, setThumbs] = useState<Thumbs>('one');
  const [values, setValues] = useState({ one: 50, two: [25, 75], three: [10, 40, 70] });
  const [size, setSize] = useState(TEXT_SIZES.default);
  const [minStepsBetweenThumbs, setMinStepsBetweenThumbs] = useState(5);
  const [step, setStep] = useState<(typeof STEPS)[number]>('1');
  const [resetValue, setResetValue] = useState(true);
  const [unit, setUnit] = useState<(typeof UNITS)[number]>('unit');
  const [marks, setMarks] = useState(false);
  const [ticks, setTicks] = useState(false);
  const [colors, setColors] = useState(false);
  const [adornments, setAdornments] = useState(false);
  const [tooltip, setTooltip] = useState(false);
  const [orientation, setOrientation] = useState<(typeof ORIENTATIONS)[number]>('horizontal');
  const [disabled, setDisabled] = useState(false);

  const vertical = !phone && orientation === 'vertical';
  // A small and a large letter at the ends size text
  const textSize = adornments && !vertical && thumbs === 'one';
  const name = textSize ? 'Text size' : NAMES[thumbs][unit];
  const shownMarks = marks && !vertical && !textSize;
  const prefix = unit === 'prefixUnit' ? '$' : '';
  const suffix = unit === 'unit' ? '%' : '';
  const text = (value: number) => `${prefix}${value}${suffix}`;
  const setValue = (value: number | number[]) => setValues((current) => ({ ...current, [thumbs]: value }));
  // Ticks turned on move the value to the nearest of the few ticked steps
  const tick = (on: boolean) => {
    setTicks(on);
    if (on) setValues((current) => ({ ...current, one: Math.round(current.one / TICKED_STEP) * TICKED_STEP }));
  };
  const ticked = ticks && !vertical && thumbs === 'one';
  const shared = {
    min: 0,
    max: 100,
    step: thumbs === 'one' ? (ticked ? TICKED_STEP : Number(step)) : 1,
    marks: shownMarks ? scaleMarks : undefined,
    ticks: ticked,
    ...(colors ? colorProps : {}),
    ...(adornments && !vertical ? adornmentProps : {}),
    disabled,
  };
  // One thumb: the scale's value, or the text size's seven sizes
  const one = textSize
    ? { min: TEXT_SIZES.min, max: TEXT_SIZES.max, step: 1, value: size, onChange: (value: number) => setSize(value) }
    : { value: values.one, onChange: setValue };
  const reset = () => (textSize ? setSize(TEXT_SIZES.default) : setValue(50));
  const desktop = {
    ...shared,
    label: tooltip ? (
      <Tooltip content={HINT}>
        <Tooltip.TriggerDecorator>{name}</Tooltip.TriggerDecorator>
      </Tooltip>
    ) : (
      name
    ),
    unit: suffix || undefined,
    prefixUnit: prefix || undefined,
    orientation,
  };

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="thumbs" options={THUMBS} value={thumbs} onChange={setThumbs} />
        {thumbs !== 'one' && (
          <DemoControlRow name="minStepsBetweenThumbs">
            <SliderValueControl ariaLabel="minStepsBetweenThumbs" min={0} max={20} step={1} value={minStepsBetweenThumbs} onChange={setMinStepsBetweenThumbs} width="min(42vw, 340px)" />
          </DemoControlRow>
        )}
        {thumbs === 'one' && !ticked && !textSize && <Segments name="step" options={STEPS} value={step} onChange={setStep} />}
        {/* A disabled desktop slider leaves its reset out; a phone keeps the reset row, dimmed */}
        {thumbs === 'one' && <DemoControlBoolean name="resetValue" value={resetValue} onChange={setResetValue} phoneOnly={disabled} />}
        {!(phone && marks) && !textSize && <Segments name="unit" options={UNITS} value={unit} onChange={setUnit} />}
        {!vertical && !textSize && <DemoControlBoolean name="marks" value={marks} onChange={setMarks} />}
        {!vertical && thumbs === 'one' && <DemoControlBoolean name="ticks" value={ticks} onChange={tick} />}
        <DemoControlBoolean name="colors" value={colors} onChange={setColors} />
        {!vertical && !marks && <DemoControlBoolean name="adornments" value={adornments} onChange={setAdornments} />}
        {!phone && (
          <>
            <DemoControlBoolean name="tooltip" value={tooltip} onChange={setTooltip} />
            <Segments name="orientation" options={ORIENTATIONS} value={orientation} onChange={setOrientation} />
          </>
        )}
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      {phone ? (
        <PhoneRowsStage>
          <FieldGroup title={name}>
            {/* Marks stand over the track: the cell of Settings' Balance */}
            {shownMarks ? (
              <div data-row className={sliderCellMarksClassName}>
                {thumbs === 'one' ? (
                  <Slider aria-label={name} {...shared} {...one} />
                ) : (
                  <Slider range aria-label={name} {...shared} value={values[thumbs]} onChange={setValue} minStepsBetweenThumbs={minStepsBetweenThumbs} />
                )}
              </div>
            ) : thumbs === 'one' ? (
              <div data-row className={sliderCellClassName}>
                <Slider aria-label={name} {...shared} {...one} className="min-w-0 flex-1" />
                {/* The letters stand where the value would: Settings shows none beside them */}
                {!adornments && <SliderCellValue label={name} value={values.one} onChange={setValue} min={0} max={100} prefix={prefix} suffix={suffix} disabled={disabled} />}
              </div>
            ) : (
              <div data-row className={sliderCellStackedClassName}>
                <Slider range aria-label={name} {...shared} value={values[thumbs]} onChange={setValue} minStepsBetweenThumbs={minStepsBetweenThumbs} />
                <span className={`${sliderCellValueBelowClassName}${disabled ? ` ${sliderCellValueDisabledClassName}` : ''}`}>{values[thumbs as 'two' | 'three'].map(text).join(' – ')}</span>
              </div>
            )}
          </FieldGroup>
          {thumbs === 'one' && resetValue && (
            <FieldGroup>
              <div data-row data-align="center">
                <Button block color="info" variant="ghost" disabled={disabled} onClick={reset}>Reset to default</Button>
              </div>
            </FieldGroup>
          )}
        </PhoneRowsStage>
      ) : (
        <div data-demo-stage className="flex-1 flex flex-col items-center justify-center py-12 w-full">
          <div style={vertical ? undefined : { width: 300 }}>
            {thumbs === 'one' ? (
              <Slider {...desktop} {...one} resetValue={resetValue ? (textSize ? TEXT_SIZES.default : 50) : undefined} />
            ) : (
              <Slider {...desktop} range value={values[thumbs]} onChange={setValue} minStepsBetweenThumbs={minStepsBetweenThumbs} />
            )}
          </div>
        </div>
      )}
    </>
  );
}

const DEFAULT_ZOOM = 100;
const ZOOM_FOOTER = 'Makes text and images on the page larger or smaller.';

/**
 * A slider that is one setting of a screen (owner 14.11: an example of the phone slider an app built from the cell
 * above, «пример такого слайдера»; asked there «может просто обычной высоты ячейка? с заголовком над ним?», «сброс
 * можно тоже подумать как компактно показать», «процент можно и справа показать»). On a phone: the group's title
 * names it, one cell of the row's height holds the track and its value, typed in place as in the Overview, and the
 * footer says what it does. The reset is the heading's text action (FieldGroup `action`, the kit's _Header Trailing
 * Accessories, Type=Action), shown once the value differs from its default; it brings the default back and goes,
 * and the heading keeps its height either way. A desktop keeps the slider's label, value and round reset.
 */
export function SliderSettingDemo() {
  const phone = usePhoneRows();
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  if (!phone) {
    return (
      <div data-demo-stage className="flex-1 flex flex-col items-center justify-center py-12 w-full">
        <div style={{ width: 300 }}>
          <Slider label="Zoom" min={50} max={200} step={10} unit="%" value={zoom} onChange={setZoom} resetValue={DEFAULT_ZOOM} />
          <p className="mt-2 text-sm text-secondary">{ZOOM_FOOTER}</p>
        </div>
      </div>
    );
  }
  return (
    <PhoneRowsStage>
      <FieldGroup
        title="Zoom"
        footer={ZOOM_FOOTER}
        action={
          <Button color="primary" variant="ghost" size="sm" className={zoom === DEFAULT_ZOOM ? 'invisible' : undefined} onClick={() => setZoom(DEFAULT_ZOOM)}>
            Reset
          </Button>
        }
      >
        <div data-row className={sliderCellClassName}>
          <Slider aria-label="Zoom" min={50} max={200} step={10} value={zoom} onChange={setZoom} className="min-w-0 flex-1" />
          <SliderCellValue label="Zoom" value={zoom} onChange={setZoom} min={50} max={200} prefix="" suffix="%" disabled={false} />
        </div>
      </FieldGroup>
    </PhoneRowsStage>
  );
}

/** The value ending a slider's cell, a field the number is typed in, in place (phoneRowsTemplate): the number pad, the
 * number selected on focus; Return or leaving the field sets the typed number as the slider's own field takes it, whole
 * and within the scale, off the step if need be; Escape, or text that is not a number, keeps the value. The unit stays
 * text around it. */
function SliderCellValue({ label, value, onChange, min, max, prefix, suffix, disabled }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  prefix: string;
  suffix: string;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  const shown = draft ?? String(value);
  const commit = () => {
    const typed = draft;
    setDraft(null);
    if (cancelled.current || typed === null || typed.trim() === '') return;
    const number = Number(typed);
    if (Number.isFinite(number)) onChange(Math.min(max, Math.max(min, Math.floor(number))));
  };
  return (
    <label className={`min-w-[4ch] ${sliderCellValueClassName} ${sliderCellValueFieldClassName} ${disabled ? sliderCellValueDisabledClassName : 'text-secondary'}`}>
      {prefix}
      <input
        aria-label={`${label} value`}
        inputMode="numeric"
        enterKeyHint="done"
        className={sliderCellValueInputClassName}
        // As wide as the widest value, its digits at the end: the track and its ticks keep their places as the value
        // changes (owner 29.11: «прыгает позиция засечек, тк цифра меняется»)
        style={{ width: `${Math.max(String(max).length, shown.length)}ch`, textAlign: 'end' }}
        value={shown}
        disabled={disabled}
        onFocus={(event) => {
          cancelled.current = false;
          setDraft(String(value));
          event.currentTarget.select();
        }}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            cancelled.current = true;
            event.currentTarget.blur();
          }
        }}
        onBlur={commit}
      />
      {suffix}
    </label>
  );
}

const BALANCE_FOOTER = 'How loud the left and the right channel play.';

/**
 * Labels over the track (owner 29.11: «где пример с лейблами сверху?»): Settings' Balance, L, its value and R over the
 * track on a phone (under it on a desktop), the value moving in hundredths as Settings shows it.
 */
export function SliderBalanceDemo() {
  const phone = usePhoneRows();
  const [balance, setBalance] = useState(0);
  const marks = [
    { value: -1, label: 'L' },
    { value: 0, label: balance.toFixed(2) },
    { value: 1, label: 'R' },
  ];
  if (!phone) {
    return (
      <div data-demo-stage className="flex-1 flex flex-col items-center justify-center py-12 w-full">
        <div style={{ width: 300 }}>
          <Slider label="Balance" min={-1} max={1} step={0.01} ticks={[-1, 0, 1]} marks={marks} value={balance} onChange={setBalance} />
        </div>
      </div>
    );
  }
  return (
    <PhoneRowsStage>
      <FieldGroup title="Balance" footer={BALANCE_FOOTER}>
        <div data-row className={sliderCellMarksClassName}>
          <Slider aria-label="Balance" min={-1} max={1} step={0.01} ticks={[-1, 0, 1]} marks={marks} value={balance} onChange={setBalance} />
        </div>
      </FieldGroup>
    </PhoneRowsStage>
  );
}
