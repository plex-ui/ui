import { useState } from 'react';
import { ActionTiles, IconButton, Text } from '@plexui/react-native';
import { Bolt, Chat, Email, Phone, Video } from '@plexui/react-native/icons';
import { View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const ACTIONS = ['2', '3', '4'] as const;

/**
 * The Overview: a profile's actions under the name, as a contact card's message, call, video and mail. With `count`
 * the first carries a counter; with `control` the last is a brand's own button, a solid accent one in the same place.
 */
export const Overview = docsDemo(function Overview() {
  const [actions, setActions] = useState<(typeof ACTIONS)[number]>('4');
  const [count, setCount] = useState(true);
  const [control, setControl] = useState(false);
  const [last, setLast] = useState('');
  const all = [
    { key: 'message', label: 'Message', icon: <Chat />, count: count ? 3 : undefined, onPress: () => setLast('Message') },
    { key: 'call', label: 'Call', icon: <Phone />, onPress: () => setLast('Call') },
    { key: 'video', label: 'Video', icon: <Video />, onPress: () => setLast('Video') },
    { key: 'mail', label: 'Mail', icon: <Email />, onPress: () => setLast('Mail') },
  ];
  const shown = all.slice(0, Number(actions));
  // A brand's own button in the last tile's place, spreading what the tile gives its own
  const boost = {
    key: 'boost',
    label: 'Boost',
    control: (button: object) => <IconButton {...button} icon={<Bolt />} color="accent" variant="solid" />,
    onPress: () => setLast('Boost'),
  };
  const items = control ? [...shown.slice(0, -1), boost] : shown;
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="actions" options={ACTIONS} value={actions} onChange={setActions} />
        <DemoControlBoolean name="count" value={count} onChange={setCount} />
        <DemoControlBoolean name="control" value={control} onChange={setControl} />
      </div>
      <RNScreen minHeight={240}>
        <View style={{ alignItems: 'center', gap: 4, paddingTop: 24, paddingBottom: 20 }}>
          <Text variant="title2" weight="bold">Anna Berg</Text>
          <Text variant="subheadline" color="secondary">{last ? `${last} pressed` : 'Seen today'}</Text>
        </View>
        <ActionTiles items={items} style={{ paddingHorizontal: 16 }} />
      </RNScreen>
    </>
  );
});
