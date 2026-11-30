import { useRef, useState, type ReactElement } from 'react';
import { Composer, EmojiKeyboard, Message, ToolbarInsetProvider, useToolbarInset } from '@plexui/react-native';
import { Apple, Clip, ConfettiParty, Flag, Heart, Keyboard, Lightbulb, Paw, Plane, SimpleSmile, User } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';
import data from './emoji-groups.json';

type Emoji = { symbol: string; name: string; group: string };

/** The strip's icons, one for each of Unicode's groups. */
const ICONS: Record<string, ReactElement> = {
  'Smileys & Emotion': <SimpleSmile />,
  'People & Body': <User />,
  'Animals & Nature': <Paw />,
  'Food & Drink': <Apple />,
  'Travel & Places': <Plane />,
  Activities: <ConfettiParty />,
  Objects: <Lightbulb />,
  Symbols: <Heart />,
  Flags: <Flag />,
};

/**
 * Sample data: Unicode's emoji (no skin tones) in Unicode's groups, each with its Unicode name in sentence case. An
 * app brings its own, with keywords and the names its users search by.
 */
const GROUPS = (data as { group: string }[]).map(({ group }) => ({ id: group, label: group, icon: ICONS[group] }));
const EMOJIS: Emoji[] = (data as { group: string; emojis: [string, string][] }[]).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group })),
);

/** The text less its last character as a reader sees it (an emoji of several code points, a flag). */
function dropLast(text: string) {
  const parts = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (part) => part.segment);
  return parts.slice(0, -1).join('');
}

type Settings = { recents: boolean; clears: boolean; keyboard: boolean; backspace: boolean };

/** A chat: its bar, the conversation, its composer and the emoji panel in the keyboard's place. */
function Chat({ recents, clears, keyboard, backspace }: Settings) {
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [panel, setPanel] = useState(true);
  const [used, setUsed] = useState(['😂', '❤️', '👍', '🔥', '🥳', '😅']);
  // The docs build types the package as an untyped module: the field's ref by what the demo calls on it
  const field = useRef<{ focus: () => void; blur: () => void } | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: 8 }}>
        <Message group="single">Send me something nice</Message>
      </ScrollView>
      <ChatBar />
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
