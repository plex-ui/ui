import { useState } from 'react';
import { Card, ElasticScrollView, SectionHeading, Text, ThemeProvider, Toolbar, usePageMetrics } from '@plexui/react-native';
import { View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';
import { PhonePage } from './ToolbarDemos';

const RATES = ['normal', 'fast'] as const;

/** A picture and the name over it; `photo` is its id on Unsplash */
type Picture = { name: string; photo: string };

const PINNED: Picture[] = [
  { name: 'Favorites', photo: '1501785888041-af3ef285b470' },
  { name: 'Recently Saved', photo: '1507525428034-b723cf961d3e' },
  { name: 'Videos', photo: '1433086966358-54859d0ed716' },
  { name: 'Pets', photo: '1518791841217-8f162f1e1131' },
  { name: 'Panoramas', photo: '1469474968028-56623f02e42e' },
  { name: 'Night Mode', photo: '1519681393784-d120267933ba' },
];
const TRIPS: Picture[] = [
  { name: 'Yosemite', photo: '1506744038136-46273834b3fb' },
  { name: 'Black Forest', photo: '1441974231531-c6227db76b6e' },
  { name: 'Lake District', photo: '1472214103451-9374bd1c798e' },
  { name: 'Carpathians', photo: '1470071459604-3b5ec3a7fe05' },
  { name: 'Vermont', photo: '1447752875215-b2761acb3c5d' },
];
const ALBUMS: Picture[] = [
  { name: 'Wallpapers', photo: '1500530855697-b586d89ba3ee' },
  { name: 'Garden', photo: '1465146344425-f00d5f5c8f07' },
];

// Photos' shelf, measured on iOS 27.2 (iPhone 17 Pro): three cards of 118 across the screen, 8 apart and 16 from its
// edges, corners of 16, the name 10 in; the next card shows past the margin
const CARD = 118;
const GAP = 8;
const SHELF_CARD = { tokens: { '--card-radius': '16', '--card-padding-sm': '10' } };

type ShelfSettings = { snap: boolean; decelerationRate: (typeof RATES)[number]; disableIntervalMomentum: boolean; alwaysBounceHorizontal: boolean };

/** A row of cards from one edge of the screen to the other: at rest its first card stands on the page's margin */
function Shelf({ pictures, snap, ...scroll }: ShelfSettings & { pictures: Picture[] }) {
  const { listGutter } = usePageMetrics();
  return (
    <ElasticScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={snap ? CARD + GAP : undefined}
      {...scroll}
      style={{ marginHorizontal: -listGutter }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: listGutter }}
    >
      {pictures.map(({ name, photo }) => (
        <Card key={name} size="sm" onPress={() => {}} accessibilityLabel={name} style={{ width: CARD }}>
          <Card.Media source={{ uri: `https://images.unsplash.com/photo-${photo}?w=354&h=354&fit=crop&q=70` }} aspectRatio={1}>
            <Text variant="footnote" weight="medium" color="#ffffff">
              {name}
            </Text>
          </Card.Media>
        </Card>
      ))}
    </ElasticScrollView>
  );
}

/**
 * Shelves of a page, as Photos' Collections sets them: each row of cards runs under both edges of the screen and comes
 * to rest with a card on the page's margin (`snapToInterval`). In a browser a mouse drags it, it glides on after a throw
 * and its ends stretch, as UIScrollView's do; a card let go after a drag does not open. The last shelf fits the screen:
 * it stays still, or stretches with `alwaysBounceHorizontal`.
 */
export const Overview = docsDemo(function Overview() {
  const [snap, setSnap] = useState(true);
  const [decelerationRate, setDecelerationRate] = useState<(typeof RATES)[number]>('normal');
  const [disableIntervalMomentum, setDisableIntervalMomentum] = useState(false);
  const [alwaysBounceHorizontal, setAlwaysBounceHorizontal] = useState(false);
  const settings = { snap, decelerationRate, disableIntervalMomentum: snap && disableIntervalMomentum, alwaysBounceHorizontal };
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="snapToInterval" value={snap} onChange={setSnap} />
        {snap ? <DemoControlBoolean name="disableIntervalMomentum" value={disableIntervalMomentum} onChange={setDisableIntervalMomentum} /> : null}
        <Segments name="decelerationRate" options={RATES} value={decelerationRate} onChange={setDecelerationRate} />
        <DemoControlBoolean name="alwaysBounceHorizontal" value={alwaysBounceHorizontal} onChange={setAlwaysBounceHorizontal} />
      </div>
      <RNScreen screen minHeight={640}>
        <PhonePage
          top={(scrolled, canvas, offset) => (
            <Toolbar titleStyle="large" scrolled={scrolled} scrollY={offset} canvasColor={canvas}>
              <Toolbar.Title>Collections</Toolbar.Title>
            </Toolbar>
          )}
        >
          <ThemeProvider brand={SHELF_CARD}>
            <View>
              <SectionHeading first onPress={() => {}}>
                Pinned
              </SectionHeading>
              <Shelf pictures={PINNED} {...settings} />
              <SectionHeading onPress={() => {}}>Trips</SectionHeading>
              <Shelf pictures={TRIPS} {...settings} />
              <SectionHeading>Albums</SectionHeading>
              <Shelf pictures={ALBUMS} {...settings} />
            </View>
          </ThemeProvider>
        </PhonePage>
      </RNScreen>
    </>
  );
});
