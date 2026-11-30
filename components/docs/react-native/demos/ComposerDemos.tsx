import { useState } from 'react';
import { Composer, Menu, Message, ToolbarInsetProvider, useToolbarInset } from '@plexui/react-native';
import { CameraPhoto, ImageSquare, MapPin } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const ADDS = ['none', 'press', 'menu'] as const;

type Sent = { id: number; text: string };

/** A conversation over its composer: the transcript runs on under the floating composer and ends clear of it. */
function Chat({ add, disabled, adornment }: { add: (typeof ADDS)[number]; disabled: boolean; adornment: boolean }) {
  const insets = useSafeAreaInsets();
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<Sent[]>([]);
  const [added, setAdded] = useState<string | null>(null);
  const send = () => {
    setSent((list) => [...list, { id: list.length, text: text.trim() }]);
    setText('');
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: bar.bottom + 8 }}>
        <Message.Time day="Today" time="09:41" />
        <Message group="first">Are you free on Saturday?</Message>
        <Message group="last">The lake, if the weather holds</Message>
        {sent.map((message, index) => (
          <Message key={message.id} direction="outgoing" group={sent.length === 1 ? 'single' : index === 0 ? 'first' : index === sent.length - 1 ? 'last' : 'middle'} status={index === sent.length - 1 ? 'Delivered' : undefined}>
            {message.text}
          </Message>
        ))}
        {added ? <Message.System>{`Chose ${added}`}</Message.System> : null}
      </ScrollView>
      <Composer
        floating
        value={text}
        onChangeText={setText}
        onSend={send}
        disabled={disabled}
        onAdd={add === 'press' ? () => setAdded('Add') : undefined}
        addMenu={
          add === 'menu' ? (
            <>
              <Menu.Item icon={<CameraPhoto />} onSelect={() => setAdded('Camera')}>
                Camera
              </Menu.Item>
              <Menu.Item icon={<ImageSquare />} onSelect={() => setAdded('Photos')}>
                Photos
              </Menu.Item>
              <Menu.Item icon={<MapPin />} onSelect={() => setAdded('Location')}>
                Location
              </Menu.Item>
            </>
          ) : undefined
        }
        endAdornment={adornment ? <AdornmentButton onPress={() => setAdded('Photos')} /> : undefined}
      />
    </View>
  );
}

/** A control inside the field's end: a gallery button, as Google Messages has one. */
function AdornmentButton({ onPress }: { onPress: () => void }) {
  return <Composer.Adornment icon={<ImageSquare />} accessibilityLabel="Photos" onPress={onPress} />;
}

/**
 * The composer with every setting, over a conversation: what is sent comes in as an outgoing message, the "+" adds
 * by a press or opens a menu, and a control can stand inside the field's end.
 */
export const Overview = docsDemo(function Overview() {
  const [add, setAdd] = useState<(typeof ADDS)[number]>('menu');
  const [disabled, setDisabled] = useState(false);
  const [adornment, setAdornment] = useState(false);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="add" options={ADDS} value={add} onChange={setAdd} />
        <DemoControlBoolean name="endAdornment" value={adornment} onChange={setAdornment} />
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      <RNScreen screen minHeight={560}>
        <ToolbarInsetProvider>
          <Chat add={add} disabled={disabled} adornment={adornment} />
        </ToolbarInsetProvider>
      </RNScreen>
    </>
  );
});
