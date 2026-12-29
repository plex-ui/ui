import { Text } from '@plexui/react-native';
import { View } from 'react-native';
import { TAB_BAR_ROWS, tabBarArtwork, type TabBarRow } from '../tabBarData';

/** An album: its square artwork, a field and a disc of two colors (tabBarData), over its title and detail */
export function Album({ album: [title, detail], index }: { album: TabBarRow; index: number }) {
  const [field, disc] = tabBarArtwork(index);
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ aspectRatio: 1, borderRadius: 10, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: field }}
      >
        <View style={{ position: 'absolute', right: '-20%', bottom: '-20%', width: '90%', aspectRatio: 1, borderRadius: 9999, backgroundColor: disc }} />
      </View>
      <View>
        <Text variant="footnote" numberOfLines={1}>
          {title}
        </Text>
        {detail ? (
          <Text variant="footnote" color="secondary" numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * What a section of the Tab Bar and Tab View examples lists, as the React example: albums in two columns, as Music's library shows them, long
 * and colorful so the bars' glass has a page to bend
 */
export function Albums({ section }: { section: string }) {
  const albums = TAB_BAR_ROWS[section];
  const rows = Array.from({ length: Math.ceil(albums.length / 2) }, (_, row) => row * 2);
  return (
    <View style={{ gap: 20 }}>
      {rows.map((first) => (
        <View key={first} style={{ flexDirection: 'row', gap: 16 }}>
          {[first, first + 1].map((index) =>
            albums[index] ? <Album key={index} album={albums[index]} index={index} /> : <View key={index} style={{ flex: 1 }} />,
          )}
        </View>
      ))}
    </View>
  );
}
