import { useState, type ReactNode } from 'react';
import { Button, List, Slider, Text, useTheme } from '@plexui/react-native';
import { View } from 'react-native';
import { DemoControlBoolean, DemoControlRow, Segments, controlsTableStyle } from '../../ButtonDemos';
import { SliderValueControl } from '../../SliderValueControl';
import { RNScreen, docsDemo } from '../RNScreen';

const THUMBS = ['one', 'two', 'three'] as const;
type Thumbs = (typeof THUMBS)[number];
// What the value reads: a number, a number and its unit after it, or a currency before it
const UNITS = ['none', 'unit', 'prefixUnit'] as const;
// How far one value moves at a time: every point of the scale, or the marks' quarters. A range keeps a step of 1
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

/**
 * A cell of a list holding a slider, as iOS Settings draws a named slider: the row's height and insets, the slider
 * filling it and a short value 12 after it; `stacked` puts what follows the track under it instead.
 */
function SliderCell({ stacked = false, children }: { stacked?: boolean; children: ReactNode }) {
  const theme = useTheme();
  const inset = theme.isAndroid ? 16 : theme.length('--list-row-inset', 20);
  return (
    <View
      style={
        stacked
          ? { paddingHorizontal: inset, paddingBottom: 4 }
          : { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: inset, minHeight: theme.length('--field-row-min-height', 52) }
      }
    >
      {children}
    </View>
  );
}

/**
 * The value ending a slider's cell, in the secondary label at the row's type. It keeps the width of the widest value
 * (`widest`, unseen), so the track and its ticks keep their places as the value changes (owner 29.11: «прыгает позиция
 * засечек, тк цифра меняется»).
 */
function CellValue({ children, widest, disabled }: { children: ReactNode; widest: string; disabled: boolean }) {
  return (
    <View>
      <Text tabularNums aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: 0 }}>
        {widest}
      </Text>
      <Text tabularNums align="right" color={disabled ? 'disabled' : 'secondary'} style={{ position: 'absolute', top: 0, right: 0, left: 0 }}>
        {children}
      </Text>
    </View>
  );
}

/**
 * The Overview, as the React page's Phone view: a slider on a scale from 0 to 100 in a cell of a list whose header
 * names it. One value ends the cell; a range goes under the track, and marks show the scale in its place. The reset
 * is a row of its own under the slider's list. A phone list has no tooltip or vertical slider, so those desktop
 * settings are left out, and so is the unit while marks take the value's place. Each number of thumbs keeps its own
 * value.
 */
export const Overview = docsDemo(function Overview() {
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
  const [disabled, setDisabled] = useState(false);

  // A small and a large letter at the ends size text: Settings' seven sizes
  const textSize = adornments && thumbs === 'one';
  const name = textSize ? 'Text size' : NAMES[thumbs][unit];
  const prefix = unit === 'prefixUnit' ? '$' : '';
  const suffix = unit === 'unit' ? '%' : '';
  const text = (value: number) => `${prefix}${value}${suffix}`;
  const setOne = (value: number) => setValues((current) => ({ ...current, one: value }));
  const setMany = (value: number[]) => setValues((current) => ({ ...current, [thumbs]: value }));
  // Ticks turned on move the value to the nearest of the few ticked steps
  const tick = (on: boolean) => {
    setTicks(on);
    if (on) setOne(Math.round(values.one / TICKED_STEP) * TICKED_STEP);
  };
  const shared = {
    min: 0,
    max: 100,
    step: thumbs === 'one' ? (ticks ? TICKED_STEP : Number(step)) : 1,
    marks: marks && !textSize ? scaleMarks : undefined,
    ticks: ticks && thumbs === 'one',
    ...(colors ? colorProps : {}),
    // A small and a large letter at the ends, as Settings draws a text size slider
    ...(adornments ? { startAdornment: <Text variant="subheadline">A</Text>, endAdornment: <Text variant="title2">A</Text> } : {}),
    disabled,
    'aria-label': name,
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
        {thumbs === 'one' && !ticks && !adornments && <Segments name="step" options={STEPS} value={step} onChange={setStep} />}
        {thumbs === 'one' && <DemoControlBoolean name="resetValue" value={resetValue} onChange={setResetValue} />}
        {!marks && !textSize && <Segments name="unit" options={UNITS} value={unit} onChange={setUnit} />}
        {!textSize && <DemoControlBoolean name="marks" value={marks} onChange={setMarks} />}
        {thumbs === 'one' && <DemoControlBoolean name="ticks" value={ticks} onChange={tick} />}
        <DemoControlBoolean name="colors" value={colors} onChange={setColors} />
        {!marks && <DemoControlBoolean name="adornments" value={adornments} onChange={setAdornments} />}
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      <RNScreen grouped headerFirst minHeight={240}>
        {/* Rows to the next group's rows, as iOS Settings spaces them */}
        <View style={{ gap: 35 }}>
          <List header={name}>
            {/* With marks the slider is the list's row itself: the cell of Settings' Balance, the marks over the track */}
            {textSize ? (
              <SliderCell>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Slider {...shared} min={TEXT_SIZES.min} max={TEXT_SIZES.max} step={1} value={size} onChange={setSize} />
                </View>
              </SliderCell>
            ) : marks && !textSize ? (
              thumbs === 'one' ? (
                <Slider {...shared} value={values.one} onChange={setOne} />
              ) : (
                <Slider {...shared} range value={values[thumbs]} onChange={setMany} minStepsBetweenThumbs={minStepsBetweenThumbs} />
              )
            ) : thumbs === 'one' ? (
              <SliderCell>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Slider {...shared} value={values.one} onChange={setOne} />
                </View>
                <CellValue widest={text(100)} disabled={disabled}>
                  {text(values.one)}
                </CellValue>
              </SliderCell>
            ) : (
              <SliderCell stacked>
                <Slider {...shared} range value={values[thumbs]} onChange={setMany} minStepsBetweenThumbs={minStepsBetweenThumbs} />
                <Text variant="subheadline" align="center" tabularNums color={disabled ? 'disabled' : 'primary'}>
                  {values[thumbs as 'two' | 'three'].map(text).join(' – ')}
                </Text>
              </SliderCell>
            )}
          </List>
          {thumbs === 'one' && resetValue && (
            // A Button among a List's rows is the row: the row's 17/22 words in the accent, centered, the row's press fill
            <List>
              <Button block color="info" variant="ghost" disabled={disabled} style={{ justifyContent: 'center' }} onPress={() => (textSize ? setSize(TEXT_SIZES.default) : setOne(50))}>
                Reset to default
              </Button>
            </List>
          )}
        </View>
      </RNScreen>
    </>
  );
});

const DEFAULT_ZOOM = 100;
const ZOOM_FOOTER = 'Makes text and images on the page larger or smaller.';

/**
 * In a settings group: a slider that is one setting of a screen, the list's header naming it and its footer saying
 * what it does, one cell holding the track and its value.
 */
export function Setting() {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  return (
    <List header="Zoom" footer={ZOOM_FOOTER}>
      <SliderCell>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Slider aria-label="Zoom" min={50} max={200} step={10} value={zoom} onChange={setZoom} />
        </View>
        <CellValue widest="200%" disabled={false}>
          {zoom}%
        </CellValue>
      </SliderCell>
    </List>
  );
}

const BALANCE_FOOTER = 'How loud the left and the right channel play.';

/**
 * Labels over the track (owner 29.11: «где пример с лейблами сверху?»): Settings' Balance, the slider the list's row
 * itself, L, its value and R over the track, the value moving in hundredths as Settings shows it.
 */
export function Balance() {
  const [balance, setBalance] = useState(0);
  return (
    <List header="Balance" footer={BALANCE_FOOTER}>
      <Slider
        min={-1}
        max={1}
        step={0.01}
        ticks={[-1, 0, 1]}
        marks={[
          { value: -1, label: 'L' },
          { value: 0, label: balance.toFixed(2) },
          { value: 1, label: 'R' },
        ]}
        value={balance}
        onChange={setBalance}
      />
    </List>
  );
}
