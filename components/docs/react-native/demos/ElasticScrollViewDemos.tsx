import { useState } from 'react';
import { Chip, ElasticScrollView, Text } from '@plexui/react-native';
import { View } from 'react-native';
import { RNScreen, docsDemo } from '../RNScreen';

const FILTERS = ['Nearby', 'Online now', 'New', 'Verified', 'Photos', 'Travelling', 'Same interests', 'Recently active'];

/**
 * A row of filter chips that scrolls across: in a browser a mouse drags it, it glides on after a throw and its ends
 * stretch, as UIScrollView's do; a chip let go after a drag is not chosen.
 */
export const Overview = docsDemo(function Overview() {
  const [chosen, setChosen] = useState<string[]>(['Nearby']);
  return (
    <RNScreen minHeight={200}>
      <View style={{ paddingVertical: 16, gap: 12 }}>
        <ElasticScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {FILTERS.map((name) => (
            <Chip
              key={name}
              selected={chosen.includes(name)}
              onPress={() => setChosen((old) => (old.includes(name) ? old.filter((item) => item !== name) : [...old, name]))}
            >
              {name}
            </Chip>
          ))}
        </ElasticScrollView>
        <Text variant="footnote" color="secondary" style={{ paddingHorizontal: 16 }}>
          {chosen.length === 0 ? 'No filters' : chosen.join(', ')}
        </Text>
      </View>
    </RNScreen>
  );
});
