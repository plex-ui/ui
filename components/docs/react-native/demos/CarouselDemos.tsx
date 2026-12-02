import { useState, type ReactNode } from 'react';
import { Avatar, Carousel, Text, Toolbar } from '@plexui/react-native';
import { Menu } from '@plexui/react-native/icons';
import { Bookmark, Heart, MessageCircle, Send } from '@plexui/react-native/icons/lucide';
import { Image, ScrollView, View } from 'react-native';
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
const BACKGROUNDS = ['minimal', 'automatic', 'prominent'] as const;

/**
 * The Overview: seven photos of a post, 4 by 5, that a swipe turns one at a time. They follow the finger and land on
 * the next as iOS's paging does; the count over the corner comes up as they turn and goes once they rest; the dots
 * follow the swipe. `gap` keeps the photos apart while they move.
 */
export const Overview = docsDemo(function Overview() {
  const [gap, setGap] = useState<(typeof GAPS)[number]>('0');
  const [counter, setCounter] = useState(true);
  const [dots, setDots] = useState<(typeof DOTS)[number]>('below');
  const [dotsBackground, setDotsBackground] = useState<(typeof BACKGROUNDS)[number]>('minimal');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="gap" options={GAPS} value={gap} onChange={setGap} />
        <DemoControlBoolean name="counter" value={counter} onChange={setCounter} />
        <Segments name="dots" options={DOTS} value={dots} onChange={setDots} />
        <Segments name="dotsBackground" options={BACKGROUNDS} value={dotsBackground} onChange={setDotsBackground} />
      </div>
      <RNScreen minHeight={540}>
        <Carousel aspectRatio={4 / 5} gap={Number(gap)} counter={counter} dots={dots} dotsBackground={dotsBackground}>
          {PHOTOS.map((photo) => (
            <Image key={photo.uri} source={photo} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ))}
        </Carousel>
      </RNScreen>
    </>
  );
});

/** The author's picture and a friend's, for the post's header and its likes */
const AUTHOR = 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=96&h=96&fit=crop&q=70';
const FRIEND = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=64&h=64&fit=crop&q=70';

/** A count after its icon in the post's actions */
function Action({ icon, count }: { icon: ReactNode; count: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {icon}
      <Text variant="subheadline" weight="semibold">{count}</Text>
    </View>
  );
}

/**
 * A post in a feed, at a feed's measures on an iPhone (read at 3x): the author's row 52 high, the picture 32 at 11
 * from the edge and the name 9 after it; the photos 3 by 4 from one edge of the screen to the other; their dots 12
 * under them; the actions' middle 42 under the photos, 24pt icons, a count 5 after each and 13 to the next; the likes,
 * the caption and the date 12 in from the edge, 14 on 20 and 13. `gap` keeps the photos apart while they move.
 */
export const Post = docsDemo(function Post() {
  const [gap, setGap] = useState<(typeof GAPS)[number]>('0');
  const [counter, setCounter] = useState(true);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="gap" options={GAPS} value={gap} onChange={setGap} />
        <DemoControlBoolean name="counter" value={counter} onChange={setCounter} />
      </div>
      <RNScreen screen minHeight={720}>
        <View style={{ flex: 1 }}>
          <Toolbar>
            <Toolbar.Title>Feed</Toolbar.Title>
          </Toolbar>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
            <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', paddingStart: 11, paddingEnd: 9, gap: 9 }}>
              <Avatar imageUrl={AUTHOR} name="Inês Duarte" size={32} />
              <View style={{ flex: 1 }}>
                <Text variant="subheadline" weight="semibold" style={{ lineHeight: 18 }}>ines.duarte</Text>
                <Text variant="footnote" style={{ lineHeight: 16 }}>Dolomites, Italy</Text>
              </View>
              <Menu size={24} accessibilityLabel="More" />
            </View>
            <Carousel aspectRatio={3 / 4} gap={Number(gap)} counter={counter}>
              {PHOTOS.map((photo) => (
                <Image key={photo.uri} source={photo} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ))}
            </Carousel>
            <View style={{ height: 38, flexDirection: 'row', alignItems: 'center', paddingStart: 11, paddingEnd: 12, gap: 13 }}>
              <Action icon={<Heart size={24} />} count="163" />
              <Action icon={<MessageCircle size={24} />} count="11" />
              <Action icon={<Send size={24} />} count="1" />
              <View style={{ flex: 1 }} />
              <Bookmark size={24} accessibilityLabel="Save" />
            </View>
            <View style={{ paddingHorizontal: 12, paddingTop: 5 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Avatar imageUrl={FRIEND} name="Marco Rossi" size={20} />
                <Text style={{ fontSize: 14, lineHeight: 20 }}>
                  Liked by <Text weight="semibold" style={{ fontSize: 14 }}>marco.rossi</Text> and <Text weight="semibold" style={{ fontSize: 14 }}>others</Text>
                </Text>
              </View>
              <Text style={{ fontSize: 14, lineHeight: 20 }}>
                <Text weight="semibold" style={{ fontSize: 14 }}>ines.duarte</Text> Seven days of lakes and ridges
              </Text>
              <Text variant="footnote" color="secondary" style={{ marginTop: 3 }}>November 21</Text>
            </View>
          </ScrollView>
        </View>
      </RNScreen>
    </>
  );
});
