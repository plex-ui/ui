import { useState } from 'react';
import { Spoiler, Text } from '@plexui/react-native';
import { Pressable, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const LINES = ['1', '2', '3'] as const;
const TONES = ['primary', 'secondary'] as const;

/** Each count of hidden lines, by the share of the width each takes: the last line shorter, as a paragraph ends */
const WIDTHS: Record<(typeof LINES)[number], `${number}%`[]> = {
  '1': ['70%'],
  '2': ['100%', '64%'],
  '3': ['100%', '100%', '48%'],
};

const ENDING = [
  'The keeper wrote the letters herself.',
  'The keeper wrote the letters herself, every one of them, to keep the winter out.',
  'The keeper wrote the letters herself, every one of them, to keep the winter out, and the ship she waited for had sunk the year before.',
];

/**
 * The Overview: a review whose ending is hidden as invisible ink, the dust drifting and twinkling over the lines the
 * words would take. With `reveal`, a press on the ink shows the words, and a press on them hides them again.
 */
export const Overview = docsDemo(function Overview() {
  const [lines, setLines] = useState<(typeof LINES)[number]>('2');
  const [tone, setTone] = useState<(typeof TONES)[number]>('primary');
  const [reveal, setReveal] = useState(true);
  const [shown, setShown] = useState(false);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="lines" options={LINES} value={lines} onChange={setLines} />
        <Segments name="tone" options={TONES} value={tone} onChange={setTone} />
        <DemoControlBoolean name="reveal" value={reveal} onChange={(next) => { setReveal(next); setShown(false); }} />
      </div>
      <RNScreen minHeight={320}>
        <View style={{ gap: 6, paddingHorizontal: 20, paddingTop: 12 }}>
          <Text variant="headline">The Lighthouse, season two</Text>
          <Text variant="subheadline" color="secondary">A slow, cold, lovely finale. The ending, for those who have seen it:</Text>
          <View style={{ marginTop: 6 }}>
            {shown ? (
              <Pressable onPress={() => setShown(false)} accessibilityRole="button" accessibilityHint="Hides the text">
                <Text color={tone}>{ENDING[Number(lines) - 1]}</Text>
              </Pressable>
            ) : (
              <Spoiler lines={WIDTHS[lines]} tone={tone} onPress={reveal ? () => setShown(true) : undefined} aria-label="Hidden ending" />
            )}
          </View>
        </View>
      </RNScreen>
    </>
  );
});
