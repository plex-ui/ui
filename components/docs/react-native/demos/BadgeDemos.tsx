import { useState } from 'react';
import { Badge, Button } from '@plexui/react-native';
import { Flask } from '@plexui/react-native/icons';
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
// What leads the text: nothing or an icon. The React page also offers a loading indicator, which a React Native
// Badge cannot size and color (see the page's details)
const LEADING_OPTIONS = ['none', 'icon'] as const;
const LABELS = { none: 'New', icon: 'Beta' } as const;
// A badge with a cross is a tag the reader added and can take back
const TAG_LABELS = { none: 'Design', icon: 'Research' } as const;

/**
 * One badge with every setting, as the React page's Overview: `color` and `variant` style it, `size` and `pill` shape
 * it, `leading` puts an icon before the text, and `onRemove` adds the cross and makes the badge a tag; pressing it
 * removes the badge, and Show again brings it back. A label (`variant="label"`) has one size; `mobileMaterial` sets it
 * over a picture in glass. `onPress` makes the badge a button with a chevron. iOS and Android draw the same Plex badge.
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
        {/* A counter and a label have one size and one shape */}
        {!counter && !labelVariant && <Segments name="size" options={SIZES} value={size} onChange={setSize} />}
        {!counter && !labelVariant && <DemoControlBoolean name="pill" value={pill} onChange={setPill} />}
        {labelVariant && <Segments name="mobileMaterial" options={MATERIALS} value={material} onChange={setMaterial} />}
        {!counter && <Segments name="leading" options={LEADING_OPTIONS} value={leading} onChange={setLeading} />}
        {!counter && !onPress && <DemoControlBoolean name="onRemove" value={onRemove} onChange={setOnRemove} />}
        {!counter && <DemoControlBoolean name="onPress" value={onPress} onChange={setOnPress} />}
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

/**
 * Labels over content: over a picture in the platform's glass (`glass`) and iOS's clear glass (`clear`), and on the
 * screen the quiet label (iOS's tertiary fill with a hairline rim), the accent's solid one, and a label that leads
 * somewhere, its chevron after it.
 */
// Over a picture only what reads over one: a label in glass, a solid fill, a count (soft and outline fills, and the
// flat label, are for a plain screen: over a photo their words drown)
const VARIANTS_OVER = ['label', 'solid', 'counter'] as const;
const MATERIALS_OVER = ['clear', 'glass'] as const;
// The glint's color: the badge's own (white on a label in glass, its ink otherwise), or one of these
const GLINT_COLORS = ['auto', 'white', 'gold', 'blue'] as const;
const GLINT_INK = { auto: undefined, white: '#FFFFFF', gold: '#FFD37A', blue: '#9CC8FF' } as const;

/**
 * Labels over content, over a picture: one badge with the Overview's settings that read over one (a label in glass,
 * a solid fill, a count), set as a verified photo's label (a label in clear glass with a glint) to start with; `glint` runs a light round its outline, in its own color or one of
 * the glint colors.
 */
export const OverContent = docsDemo(function OverContent() {
  const [color, setColor] = useState<(typeof COLORS)[number]>('secondary');
  const [variant, setVariant] = useState<(typeof VARIANTS_OVER)[number]>('label');
  const [size, setSize] = useState<(typeof SIZES)[number]>('md');
  const [pill, setPill] = useState(true);
  const [leading, setLeading] = useState<(typeof LEADING_OPTIONS)[number]>('none');
  const [material, setMaterial] = useState<(typeof MATERIALS_OVER)[number]>('clear');
  const [glint, setGlint] = useState(true);
  const [glintColor, setGlintColor] = useState<(typeof GLINT_COLORS)[number]>('auto');
  const counter = variant === 'counter';
  const labelVariant = variant === 'label';
  const label = counter ? '12' : labelVariant ? 'Verified' : LABELS[leading];
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlSelect name="color" options={COLORS} value={color} onChange={setColor} />
        <Segments name="variant" options={VARIANTS_OVER} value={variant} onChange={setVariant} />
        {!counter && !labelVariant && <Segments name="size" options={SIZES} value={size} onChange={setSize} />}
        {!counter && !labelVariant && <DemoControlBoolean name="pill" value={pill} onChange={setPill} />}
        {labelVariant && <Segments name="mobileMaterial" options={MATERIALS_OVER} value={material} onChange={setMaterial} />}
        {!counter && <Segments name="leading" options={LEADING_OPTIONS} value={leading} onChange={setLeading} />}
        <DemoControlBoolean name="glint" value={glint} onChange={setGlint} />
        {glint && <Segments name="glint color" options={GLINT_COLORS} value={glintColor} onChange={setGlintColor} />}
      </div>
      <RNScreen minHeight={220}>
        <ImageBackground
          source={PHOTO}
          style={{ alignSelf: 'stretch', height: 220, borderRadius: 16, overflow: 'hidden', padding: 16, justifyContent: 'flex-end', alignItems: 'flex-start' }}
        >
          <Badge
            color={color}
            variant={variant}
            size={size}
            pill={pill}
            mobileMaterial={labelVariant ? material : undefined}
            glint={glint ? { color: GLINT_INK[glintColor] } : false}
          >
            {leading === 'icon' && !counter && <Flask />}
            {label}
          </Badge>
        </ImageBackground>
      </RNScreen>
    </>
  );
});
