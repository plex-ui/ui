import { useState, type ReactNode } from 'react';
import { MediaMark, PageControl, useTheme } from '@plexui/react-native';
import { HeartFilled } from '@plexui/react-native/icons';
import { View } from 'react-native';
import { DemoControlBoolean, DemoControlSelect, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';

const PLACEMENTS = ['bottomStart', 'bottomEnd', 'topStart', 'topEnd', 'top', 'bottom'] as const;
type Placement = (typeof PLACEMENTS)[number];
const RADII = ['12', '20', '28'] as const;
const PHOTOS = ['light', 'dark'] as const;

/**
 * A photo drawn in shapes, so the page draws the same every time: a pale winter sky over snow, where a white mark
 * vanishes without its darkening, or a night over a lake.
 */
function Photo({ kind }: { kind: (typeof PHOTOS)[number] }) {
  const light = kind === 'light';
  return (
    <View
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: light ? 'linear-gradient(to bottom, #F4F7FA 0%, #FFFFFF 55%, #F1F3F5 100%)' : 'linear-gradient(to bottom, #1B2A41 0%, #33475F 60%, #22303F 100%)',
      } as object}
    >
      <View style={{ position: 'absolute', top: 36, end: 52, width: 44, height: 44, borderRadius: 22, backgroundColor: light ? '#FFF3D6' : '#E8E4CF' }} />
      <View style={{ position: 'absolute', start: 0, end: 0, bottom: 0, height: 72, backgroundColor: light ? '#FAFBFC' : '#16212E' }} />
    </View>
  );
}

/**
 * A mark over a photo with every setting: a white heart at a corner, or a page control at an edge, over the
 * platform's darkening, its middle on the center of the photo corner's arc.
 */
export const Overview = docsDemo(function Overview() {
  const [placement, setPlacement] = useState<Placement>('bottomStart');
  const [radius, setRadius] = useState<(typeof RADII)[number]>('12');
  const [scrim, setScrim] = useState(true);
  const [photo, setPhoto] = useState<(typeof PHOTOS)[number]>('light');
  const corner = placement !== 'top' && placement !== 'bottom';
  return (
    <>
      <RNScreen screen minHeight={420}>
        <Frame>
          <View style={{ width: '100%', aspectRatio: 1, borderRadius: Number(radius), overflow: 'hidden', borderCurve: 'continuous' } as object}>
            <Photo kind={photo} />
            <MediaMark placement={placement} radius={Number(radius)} scrim={scrim}>
              {corner ? <HeartFilled size={16} color="#FFFFFF" accessibilityLabel="Favorite" /> : <PageControl count={5} defaultValue={1} tone="onColor" background="minimal" size="sm" />}
            </MediaMark>
          </View>
        </Frame>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <DemoControlSelect name="placement" options={PLACEMENTS} value={placement} onChange={setPlacement} />
        <Segments name="radius" options={RADII} value={radius} onChange={setRadius} />
        <DemoControlBoolean name="scrim" value={scrim} onChange={setScrim} />
        <Segments name="photo" options={PHOTOS} value={photo} onChange={setPhoto} />
      </DemoControlsBottom>
    </>
  );
});

function Frame({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ flex: 1, padding: 16, justifyContent: 'center', backgroundColor: theme.colors.background }}>{children}</View>;
}
