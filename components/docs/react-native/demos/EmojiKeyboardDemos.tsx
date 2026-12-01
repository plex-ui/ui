import { useRef, useState } from 'react';
import { Composer, EmojiKeyboard, Message, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset } from '@plexui/react-native';
import { Clip, Keyboard, SimpleSmile } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';
import { EMOJIS, EMOJI_GROUPS as GROUPS, dropLast, type Emoji } from './emojiData';

type Settings = { recents: boolean; clears: boolean; keyboard: boolean; backspace: boolean };

/** A chat: its bar, the conversation, its composer and the emoji panel in the keyboard's place. */
function Chat({ recents, clears, keyboard, backspace }: Settings) {
  const bar = useToolbarInset();
  // The conversation's gray canvas, under the white incoming bubbles and the bar's edge
  const canvas = messageCanvasColor(useTheme());
  const [text, setText] = useState('');
  const [panel, setPanel] = useState(true);
  const [used, setUsed] = useState(['😂', '❤️', '👍', '🔥', '🥳', '😅']);
  // The docs build types the package as an untyped module: the field's ref by what the demo calls on it
  const field = useRef<{ focus: () => void; blur: () => void } | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: 8 }}>
        <Message group="single">Send me something nice</Message>
      </ScrollView>
      <ChatBar canvasColor={canvas} />
      <Composer
        value={text}
        onChangeText={setText}
        onSend={() => setText('')}
        addIcon={<Clip />}
        onAdd={() => undefined}
        onVoice={() => undefined}
        // The field's focus brings the keys back in the panel's place
        onFocus={() => setPanel(false)}
        inputRef={field}
        endAdornment={
          <Composer.Adornment
            icon={panel ? <Keyboard /> : <SimpleSmile />}
            accessibilityLabel={panel ? 'Keyboard' : 'Emoji'}
            onPress={() => {
              if (panel) field.current?.focus();
              else {
                field.current?.blur();
                setPanel(true);
              }
            }}
          />
        }
      />
      {panel ? (
        <EmojiKeyboard
          emojis={EMOJIS}
          groups={GROUPS}
          recents={recents ? used : undefined}
          onSelect={(emoji: Emoji) => {
            setText((was) => was + emoji.symbol);
            setUsed((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 30));
          }}
          onClearRecents={clears ? () => setUsed([]) : undefined}
          onBackspace={backspace ? () => setText(dropLast) : undefined}
          onKeyboard={keyboard ? () => field.current?.focus() : undefined}
        />
      ) : null}
    </View>
  );
}

/**
 * The panel with every setting, under a chat's composer: a pick goes into the field and joins the recent ones, the
 * backspace takes the last one away, the keyboard's button and the field's own bring the keys back and the field's
 * emoji button the panel.
 */
export const Overview = docsDemo(function Overview() {
  const [recents, setRecents] = useState(true);
  const [clears, setClears] = useState(true);
  const [keyboard, setKeyboard] = useState(true);
  const [backspace, setBackspace] = useState(true);
  return (
    <>
      <RNScreen screen minHeight={560}>
        <ToolbarInsetProvider>
          <Chat recents={recents} clears={clears} keyboard={keyboard} backspace={backspace} />
        </ToolbarInsetProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <DemoControlBoolean name="recents" value={recents} onChange={setRecents} />
        <DemoControlBoolean name="onClearRecents" value={clears} onChange={setClears} />
        <DemoControlBoolean name="onKeyboard" value={keyboard} onChange={setKeyboard} />
        <DemoControlBoolean name="onBackspace" value={backspace} onChange={setBackspace} />
      </DemoControlsBottom>
    </>
  );
});
