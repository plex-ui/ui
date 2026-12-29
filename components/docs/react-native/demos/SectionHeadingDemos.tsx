import { useState } from 'react';
import { ElasticScrollView, SectionHeading, Toolbar, usePageMetrics } from '@plexui/react-native';
import { View } from 'react-native';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { TAB_BAR_ROWS } from '../../tabBarData';
import { RNScreen, docsDemo } from '../RNScreen';
import { Album } from '../TabBarAlbums';
import { PhonePage } from './ToolbarDemos';

/** A row of albums under a heading, as a Music section stands: it runs under both edges of the screen */
function Shelf({ section }: { section: string }) {
  const { listGutter } = usePageMetrics();
  return (
    <ElasticScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -listGutter }}
      contentContainerStyle={{ gap: 12, paddingHorizontal: listGutter }}
    >
      {TAB_BAR_ROWS[section].slice(0, 6).map((album, index) => (
        <View key={index} style={{ width: 150 }}>
          <Album album={album} index={section === 'home' ? index : index + 4} />
        </View>
      ))}
    </ElasticScrollView>
  );
}

/**
 * Two sections of a page, as iOS 26's Music sets them: a heading 12 over its row of albums and 32 under the section
 * before it; with `onPress` the heading opens the whole collection, a chevron after its words on iOS and an arrow at
 * its end on Android.
 */
export const Overview = docsDemo(function Overview() {
  const [opens, setOpens] = useState(true);
  const onPress = opens ? () => {} : undefined;
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="onPress" value={opens} onChange={setOpens} />
      </div>
      <RNScreen screen minHeight={640}>
        <PhonePage
          top={(scrolled, canvas, offset) => (
            <Toolbar titleStyle="large" scrolled={scrolled} scrollY={offset} canvasColor={canvas}>
              <Toolbar.Title>Home</Toolbar.Title>
            </Toolbar>
          )}
        >
          <SectionHeading first onPress={onPress}>
            Recently played
          </SectionHeading>
          <Shelf section="home" />
          <SectionHeading onPress={onPress}>Top picks for you</SectionHeading>
          <Shelf section="new" />
        </PhonePage>
      </RNScreen>
    </>
  );
});
