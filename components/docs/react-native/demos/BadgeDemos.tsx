import { useState } from 'react';
import { Badge, Button } from '@plexui/react-native';
import { CheckCircleFilled, Flask } from '@plexui/react-native/icons';
import { ImageBackground, View } from 'react-native';
import { DemoControlBoolean, DemoControlSelect, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const COLORS = ['secondary', 'accent', 'success', 'warning', 'danger', 'info', 'discovery', 'caution'] as const;
// The React page's soft, solid and outline, and React Native's counter (an unread count) and label (a label over content)
const VARIANTS = ['soft', 'solid', 'outline', 'counter', 'label'] as const;
// A label over a picture: flat, the platform's glass, or iOS's clear glass
const MATERIALS = ['flat', 'glass', 'clear'] as const;
const PHOTO = { uri: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&q=70' };
const SIZES = ['sm', 'md', 'lg', 'xl'] as const;
// The label's weight: the fill's own (`auto`: a counter's and a label's medium, the other fills' semibold), or one of these
const WEIGHTS = ['auto', 'regular', 'medium', 'semibold', 'bold'] as const;
// The label's case: as given, lower case (optically centred on its x-height) or capitals
const CASES = ['none', 'lowercase', 'uppercase'] as const;
// What leads the text: nothing or an icon. The React page also offers a loading indicator, which a React Native
// Badge cannot size and color (see the page's details)
const LEADING_OPTIONS = ['none', 'icon'] as const;
const LABELS = { none: 'New', icon: 'Beta' } as const;
// A badge with a cross is a tag the reader added and can take back
const TAG_LABELS = { none: 'Design', icon: 'Research' } as const;

/**
 * One badge with every setting, as the React page's Overview: `color` and `variant` style it, `size` and `pill` shape
 * it, `leading` puts an icon before the text, and `onRemove` adds the cross and makes the badge a tag; pressing it
 * removes the badge, and Show again brings it back. Every fill takes the four sizes (a counter and a label in iOS's
 * text sizes), and `weight` and `textCase`; `pill` shapes the Plex fills (a counter and a label are capsules);
 * `mobileMaterial` sets a label over a picture in glass. `onPress` makes the badge a button with a chevron.
 */
export const Overview = docsDemo(function Overview() {
  const [color, setColor] = useState<(typeof COLORS)[number]>('info');
  const [variant, setVariant] = useState<(typeof VARIANTS)[number]>('soft');
  const [size, setSize] = useState<(typeof SIZES)[number]>('md');
  const [pill, setPill] = useState(false);
  const [leading, setLeading] = useState<(typeof LEADING_OPTIONS)[number]>('none');
  const [onRemove, setOnRemove] = useState(false);
  const [material, setMaterial] = useState<(typeof MATERIALS)[number]>('flat');
  const [onPress, setOnPress] = useState(false);
  const [weight, setWeight] = useState<(typeof WEIGHTS)[number]>('auto');
  const [textCase, setTextCase] = useState<(typeof CASES)[number]>('none');
  const [shown, setShown] = useState(true);
  const counter = variant === 'counter';
  const labelVariant = variant === 'label';
  // A pressable badge is one button: it takes no cross
  const removing = onRemove && !counter && !onPress;
  // A counter shows a count: no icon, no cross
  const label = counter ? '12' : (removing ? TAG_LABELS : LABELS)[leading];
  // A label in glass stands over a picture
  const overPicture = labelVariant && material !== 'flat';
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlSelect name="color" options={COLORS} value={color} onChange={setColor} />
        <Segments name="variant" options={VARIANTS} value={variant} onChange={setVariant} />
        <Segments name="size" options={SIZES} value={size} onChange={setSize} />
        {/* A counter and a label are capsules */}
        {!counter && !labelVariant && <DemoControlBoolean name="pill" value={pill} onChange={setPill} />}
        {labelVariant && <Segments name="mobileMaterial" options={MATERIALS} value={material} onChange={setMaterial} />}
        {!counter && <Segments name="leading" options={LEADING_OPTIONS} value={leading} onChange={setLeading} />}
        {!counter && !onPress && <DemoControlBoolean name="onRemove" value={onRemove} onChange={setOnRemove} />}
        {!counter && <DemoControlBoolean name="onPress" value={onPress} onChange={setOnPress} />}
        <Segments name="weight" options={WEIGHTS} value={weight} onChange={setWeight} />
        {!counter && <Segments name="textCase" options={CASES} value={textCase} onChange={setTextCase} />}
      </div>
      <RNScreen minHeight={168}>
        {/* A label in glass stands over a picture: a photo shows it */}
        <ImageBackground
          source={overPicture ? PHOTO : undefined}
          style={overPicture ? { alignSelf: 'stretch', justifyContent: 'center', minHeight: 168 } : { alignSelf: 'center' }}
        >
          <View style={{ alignSelf: 'center' }}>
            {shown ? (
              <Badge
                color={color}
                variant={variant}
                size={size}
                pill={pill}
                mobileMaterial={labelVariant ? material : undefined}
                removeLabel={`Remove ${label}`}
                onRemove={removing ? () => setShown(false) : undefined}
                onPress={onPress && !counter ? () => {} : undefined}
                weight={weight === 'auto' ? undefined : weight}
                textCase={textCase}
              >
                {leading === 'icon' && !counter && <Flask />}
                {label}
              </Badge>
            ) : (
              <Button color="secondary" variant="outline" size="sm" onPress={() => setShown(true)}>
                Show again
              </Button>
            )}
          </View>
        </ImageBackground>
      </RNScreen>
    </>
  );
});

// Over a picture a label stands in glass: the platform's glass, or iOS's clear glass (the flat label, and the soft and
// outline fills, are for a plain screen: over a photo their words drown; a colored label in glass is tinted with its color)
const MATERIALS_OVER = ['clear', 'glass'] as const;
// How the glint moves: a short slanted light now and then (the default), a line going round, or the whole outline in
// colors flowing round it (a spectrum, in its own colors: the color control is for the other two)
const GLINT_MOTIONS = ['sweep', 'orbit', 'spectrum'] as const;
// The glint's color: the badge's own (white on a label in glass), or one of these
const GLINT_COLORS = ['auto', 'white', 'gold', 'blue'] as const;
const GLINT_INK = { auto: undefined, white: '#FFFFFF', gold: '#FFD37A', blue: '#9CC8FF' } as const;

/**
 * Labels over content: a label (`variant="label"`) over a picture, in glass, set as a verified photo's label (clear
 * glass with a glint) to start with: its color, size, material, a leading icon, its weight and case, and `glint`, a
 * light on its outline (a short slanted sweep now and then, a line going round, or a spectrum: the whole outline in
 * colors flowing round it), in its own color or one of the glint colors.
 */
export const OverContent = docsDemo(function OverContent() {
  const [color, setColor] = useState<(typeof COLORS)[number]>('secondary');
  const [size, setSize] = useState<(typeof SIZES)[number]>('md');
  const [material, setMaterial] = useState<(typeof MATERIALS_OVER)[number]>('clear');
  const [leading, setLeading] = useState<(typeof LEADING_OPTIONS)[number]>('none');
  const [weight, setWeight] = useState<(typeof WEIGHTS)[number]>('auto');
  const [textCase, setTextCase] = useState<(typeof CASES)[number]>('none');
  const [glint, setGlint] = useState(true);
  const [glintColor, setGlintColor] = useState<(typeof GLINT_COLORS)[number]>('auto');
  const [glintMotion, setGlintMotion] = useState<(typeof GLINT_MOTIONS)[number]>('sweep');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlSelect name="color" options={COLORS} value={color} onChange={setColor} />
        <Segments name="size" options={SIZES} value={size} onChange={setSize} />
        <Segments name="mobileMaterial" options={MATERIALS_OVER} value={material} onChange={setMaterial} />
        <Segments name="leading" options={LEADING_OPTIONS} value={leading} onChange={setLeading} />
        <Segments name="weight" options={WEIGHTS} value={weight} onChange={setWeight} />
        <Segments name="textCase" options={CASES} value={textCase} onChange={setTextCase} />
        <DemoControlBoolean name="glint" value={glint} onChange={setGlint} />
        {glint && <Segments name="glint motion" options={GLINT_MOTIONS} value={glintMotion} onChange={setGlintMotion} />}
        {glint && glintMotion !== 'spectrum' && (
          <Segments name="glint color" options={GLINT_COLORS} value={glintColor} onChange={setGlintColor} />
        )}
      </div>
      <RNScreen minHeight={220}>
        <ImageBackground
          source={PHOTO}
          style={{ alignSelf: 'stretch', height: 220, borderRadius: 16, overflow: 'hidden', padding: 16, justifyContent: 'flex-end', alignItems: 'flex-start' }}
        >
          <Badge
            variant="label"
            color={color}
            size={size}
            mobileMaterial={material}
            weight={weight === 'auto' ? undefined : weight}
            textCase={textCase}
            glint={glint ? { motion: glintMotion, color: GLINT_INK[glintColor] } : false}
          >
            {leading === 'icon' && <CheckCircleFilled />}
            Verified
          </Badge>
        </ImageBackground>
      </RNScreen>
    </>
  );
});
