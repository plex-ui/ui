import { useState } from 'react';
import { Carousel } from '@plexui/react-native';
import { Image } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

/** A trip's photos, portrait, one a page */
const PHOTOS = [
  'photo-1501785888041-af3ef285b470',
  'photo-1470071459604-3b5ec3a7fe05',
  'photo-1507525428034-b723cf961d3e',
  'photo-1441974231531-c6227db76b6e',
  'photo-1469474968028-56623f02e42e',
  'photo-1500530855697-b586d89ba3ee',
  'photo-1506126613408-eca07ce68773',
].map((id) => ({ uri: `https://images.unsplash.com/${id}?w=800&h=1000&fit=crop&q=70` }));

// Room between the photos while they move: none (a post's carousel), or a photo viewer's
const GAPS = ['0', '12', '20'] as const;
const DOTS = ['below', 'over', 'none'] as const;

/**
 * The Overview: seven photos of a post, 4 by 5, that a swipe turns one at a time. They follow the finger and land on
 * the next as iOS's paging does; the count over the corner comes up as they turn and goes once they rest; the dots
 * follow the swipe. `gap` keeps the photos apart while they move.
 */
export const Overview = docsDemo(function Overview() {
  const [gap, setGap] = useState<(typeof GAPS)[number]>('0');
  const [counter, setCounter] = useState(true);
  const [dots, setDots] = useState<(typeof DOTS)[number]>('below');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="gap" options={GAPS} value={gap} onChange={setGap} />
        <DemoControlBoolean name="counter" value={counter} onChange={setCounter} />
        <Segments name="dots" options={DOTS} value={dots} onChange={setDots} />
      </div>
      <RNScreen minHeight={540}>
        <Carousel aspectRatio={4 / 5} gap={Number(gap)} counter={counter} dots={dots}>
          {PHOTOS.map((photo) => (
            <Image key={photo.uri} source={photo} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ))}
        </Carousel>
      </RNScreen>
    </>
  );
});
