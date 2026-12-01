import { useState } from 'react';
import { SectionHeading, Skeleton, Text } from '@plexui/react-native';
import { View } from 'react-native';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

/** A row of cards under a heading, as a Music or App Store section stands. */
function Shelf() {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {Array.from({ length: 3 }, (_, i) => (
        <View key={i} style={{ width: 120, gap: 6 }}>
          <Skeleton height={120} animated={false} style={{ borderRadius: 12 }} />
          <Skeleton width="80%" height={12} animated={false} />
        </View>
      ))}
    </View>
  );
}

/**
 * Two sections of a page, as iOS 26's Music sets them: a heading 12 over its row of cards and 32 under the section
 * before it; with `onPress` the heading opens the whole collection, a chevron after its words on iOS and an arrow at
 * its end on Android.
 */
export const Overview = docsDemo(function Overview() {
  const [opens, setOpens] = useState(true);
  const [opened, setOpened] = useState(0);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="onPress" value={opens} onChange={setOpens} />
      </div>
      <RNScreen minHeight={360}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
          <SectionHeading first onPress={opens ? () => setOpened((count) => count + 1) : undefined}>
            Recently played
          </SectionHeading>
          <Shelf />
          <SectionHeading onPress={opens ? () => setOpened((count) => count + 1) : undefined}>Top picks for you</SectionHeading>
          <Shelf />
          {opens ? (
            <Text variant="footnote" color="secondary" style={{ marginTop: 12 }}>
              Opened {opened}
            </Text>
          ) : null}
        </View>
      </RNScreen>
    </>
  );
});
