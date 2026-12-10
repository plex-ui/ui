import { useState } from 'react';
import { List, PictureChoice, ThemeProvider } from '@plexui/react-native';
import { Bolt, Heart, Moon, Sparkles, Sun } from '@plexui/react-native/icons';
import { View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

// ThemeProvider's selectionColor: the chosen picture's ring and name
const SELECTION_COLORS = ['primary', 'accent'] as const;

// An app's icons: a symbol in white on its own color, a light one with a ring of its own
const ICONS = [
  { value: 'classic', label: 'Classic', color: '#5B5BD6', Symbol: Sparkles },
  { value: 'sunset', label: 'Sunset', color: '#F76B15', Symbol: Sun },
  { value: 'night', label: 'Night', color: '#1C2024', Symbol: Moon },
  { value: 'paper', label: 'Paper', color: '#FFFFFF', Symbol: Heart, bordered: true },
  { value: 'volt', label: 'Volt', color: '#29A383', Symbol: Bolt },
];

const options = ICONS.map(({ value, label, color, Symbol, bordered }) => ({
  value,
  label,
  bordered,
  picture: (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color }}>
      <Symbol size={28} color={color === '#FFFFFF' ? '#E5484D' : '#FFFFFF'} />
    </View>
  ),
}));

/**
 * An app's icons under a list's header, as Telegram's App Icon: on iOS a grid of rounded pictures, four across, the
 * chosen one ringed and its name medium; on Android a row of round pictures in their tiles, which scrolls when they
 * don't fit, the chosen tile ringed and its name in the selection color.
 */
export const Overview = docsDemo(function Overview() {
  const [icon, setIcon] = useState('classic');
  const [disabled, setDisabled] = useState(false);
  const [selectionColor, setSelectionColor] = useState<(typeof SELECTION_COLORS)[number]>('primary');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
        <Segments name="selectionColor" options={SELECTION_COLORS} value={selectionColor} onChange={setSelectionColor} />
      </div>
      <RNScreen grouped minHeight={300}>
        <ThemeProvider selectionColor={selectionColor}>
          <List header="App icon">
            <PictureChoice aria-label="App icon" value={icon} onChange={setIcon} disabled={disabled} options={options} />
          </List>
        </ThemeProvider>
      </RNScreen>
    </>
  );
});
