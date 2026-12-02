import { useState, type ReactNode } from 'react';
import { List, ListItem, TabView, Toolbar, useTabViewScreen } from '@plexui/react-native';
import { BarChart, Home, Mic, Sparkles, Stack } from '@plexui/react-native/icons';
import { SegmentedControl } from '@plexui/ui/components/SegmentedControl';
import { StyleSheet, View } from 'react-native';
import { DemoControlBoolean, DemoControlRow, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { TAB_BAR_BADGES, TAB_BAR_ROWS, TAB_BAR_TABS } from '../../tabBarData';
import { RNScreen, docsDemo } from '../RNScreen';
import { useNativePlatform } from '../platform';
import { NowPlaying } from './TabBarDemos';
import { PhonePage } from './ToolbarDemos';

/** The sections of a music app, as the Tab Bar page's, each with its symbol */
const ICONS: Record<string, ReactNode> = { home: <Home />, new: <Sparkles />, radio: <Mic />, library: <Stack />, charts: <BarChart /> };

const COUNTS = ['2', '3', '4', '5'] as const;
const LABELS = ['visible', 'hidden'] as const;
// The docs take @plexui/react-native as an untyped module: its types are declared here
type TabBarLabels = (typeof LABELS)[number];
const SELECTION_COLORS = ['primary', 'accent'] as const;
type SelectionColorPick = (typeof SELECTION_COLORS)[number];
const BADGE_COLORS = ['default', 'danger', 'accent'] as const;
type BadgeColorPick = (typeof BADGE_COLORS)[number];
const MINIMIZE = ['never', 'onScrollDown'] as const;
type MinimizeBehavior = (typeof MINIMIZE)[number];

/**
 * A tab's screen: a top bar named by its section over the section's rows, clear of the tab bar at the bottom (the room
 * the view says its bar takes); its scroll minimizes the bar with minimizeBehavior
 */
function Section({ value, label }: { value: string; label: string }) {
  const { scrollProps, bottom } = useTabViewScreen();
  return (
    <PhonePage
      onScroll={scrollProps.onScroll}
      top={(scrolled, canvas) => (
        <Toolbar scrolled={scrolled} canvasColor={canvas}>
          <Toolbar.Title>{label}</Toolbar.Title>
        </Toolbar>
      )}
      bottom={() => <View pointerEvents="none" style={{ height: bottom }} />}
    >
      <List>
        {TAB_BAR_ROWS[value].map(([title, detail]) => (
          <ListItem key={title} label={title} value={detail} />
        ))}
      </List>
    </PhonePage>
  );
}

/**
 * Tabs with their screens, every setting of the view: the number of tabs, the labels, the selected tab's color, a
 * search tab, badges, the accessory and minimizing on scroll (iOS's). In a browser and on Android the kit's TabBar stands over the screens; on an iPhone the
 * system's own tab bar does, the same tabs with the kit's icons and face.
 */
export const Overview = docsDemo(function Overview() {
  const android = useNativePlatform() === 'android';
  const [count, setCount] = useState<(typeof COUNTS)[number]>('4');
  const [labels, setLabels] = useState<TabBarLabels>('visible');
  const [selectionColor, setSelectionColor] = useState<SelectionColorPick>('primary');
  const [search, setSearch] = useState(false);
  const [badges, setBadges] = useState(false);
  const [badgeColor, setBadgeColor] = useState<BadgeColorPick>('default');
  const [accessory, setAccessory] = useState(false);
  const [minimizeBehavior, setMinimizeBehavior] = useState<MinimizeBehavior>('never');
  const [tab, setTab] = useState('home');
  // Five tabs at most, the search circle counted
  const max = search ? 4 : 5;
  const shownCount = String(Math.min(Number(count), max)) as (typeof COUNTS)[number];
  const tabs = TAB_BAR_TABS.slice(0, Number(shownCount));
  // A tab the settings take away leaves the first one selected
  const value = tabs.some((item) => item.value === tab) || (search && tab === 'search') ? tab : 'home';
  return (
    <>
      <RNScreen screen grouped minHeight={640}>
        <TabView
          value={value}
          onValueChange={setTab}
          labels={labels}
          selectionColor={selectionColor}
          badgeColor={badgeColor === 'default' ? undefined : badgeColor}
          accessory={accessory ? <NowPlaying /> : undefined}
          minimizeBehavior={android ? 'never' : minimizeBehavior}
          style={StyleSheet.absoluteFill}
        >
          {tabs.map((item) => (
            <TabView.Tab key={item.value} value={item.value} label={item.label} icon={ICONS[item.value]} badge={badges ? TAB_BAR_BADGES[item.value] : undefined}>
              <Section value={item.value} label={item.label} />
            </TabView.Tab>
          ))}
          {search ? (
            <TabView.Tab value="search" label="Search" role="search">
              <Section value="search" label="Search" />
            </TabView.Tab>
          ) : null}
        </TabView>
      </RNScreen>
      {/* The tabs are at the bottom of the screen, so their settings stand under the preview */}
      <DemoControlsBottom style={controlsTableStyle}>
        <DemoControlRow name="tabs">
          <SegmentedControl<(typeof COUNTS)[number]>
            aria-label="tabs"
            size="xs"
            value={shownCount}
            onChange={(next) => {
              if (next !== shownCount) setCount(next);
            }}
          >
            {COUNTS.map((option) => (
              <SegmentedControl.Option key={option} value={option} disabled={Number(option) > max}>
                {option}
              </SegmentedControl.Option>
            ))}
          </SegmentedControl>
        </DemoControlRow>
        <Segments name="labels" options={LABELS} value={labels} onChange={setLabels} />
        {!android && <Segments name="selectionColor" options={SELECTION_COLORS} value={selectionColor} onChange={setSelectionColor} />}
        <DemoControlBoolean name="search" value={search} onChange={setSearch} />
        <DemoControlBoolean name="badge" value={badges} onChange={setBadges} />
        {badges && <Segments name="badgeColor" options={BADGE_COLORS} value={badgeColor} onChange={setBadgeColor} />}
        <DemoControlBoolean name="accessory" value={accessory} onChange={setAccessory} />
        {!android && <Segments name="minimizeBehavior" options={MINIMIZE} value={minimizeBehavior} onChange={setMinimizeBehavior} />}
      </DemoControlsBottom>
    </>
  );
});
