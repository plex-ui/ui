import { useState } from 'react';
import { Composer, ContextMenu, EmojiPicker, Message, ToolbarInsetProvider, useToolbarInset } from '@plexui/react-native';
import { Copy, Reply } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom, usePreviewEmbed } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';
import data from './emoji-groups.json';

type Emoji = { symbol: string; name: string; group: string };

/**
 * Sample data: Unicode's emoji (no skin tones) in Unicode's groups, each with its Unicode name in sentence case. An
 * app brings its own, with keywords and the names its users search by.
 */
const GROUPS = (data as { group: string }[]).map(({ group }) => ({ id: group, label: group }));
const EMOJIS: Emoji[] = (data as { group: string; emojis: [string, string][] }[]).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group })),
);

/** Tapback's six, as Messages sets them over a held bubble. */
const REACTIONS = [
  ['❤️', 'Heart'],
  ['\u{1F44D}', 'Thumbs Up'],
  ['\u{1F44E}', 'Thumbs Down'],
  ['\u{1F602}', 'Ha Ha'],
  ['‼️', 'Exclamation Marks'],
  ['❓', 'Question Mark'],
] as const;

const MESSAGES = [
  { id: 'free', text: 'Are you free on Saturday?', group: 'first' as const },
  { id: 'lake', text: 'The lake, if the weather holds', group: 'last' as const },
];

type Settings = { recents: boolean; closes: boolean; open: boolean; onOpenChange: (open: boolean) => void };

/**
 * A conversation: a touch and hold on a bubble lifts it with Tapback's reactions over it, and their More opens the
 * picker for any other emoji. A reaction, from the bar or the picker, stands as a line under the messages.
 */
function Chat({ recents, closes, open, onOpenChange }: Settings) {
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [used, setUsed] = useState(['❤️', '👍', '😂', '🔥', '🙏']);
  // The bubble the picker reacts to, and the reactions so far
  const [target, setTarget] = useState<string>(MESSAGES[1].id);
  const [reacted, setReacted] = useState<{ id: string; symbol: string }[]>([]);
  const react = (id: string, symbol: string) => setReacted((was) => [...was.filter((one) => one.id !== id), { id, symbol }]);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: bar.bottom + 8 }}>
        <Message.Time day="Today" time="09:41" />
        {MESSAGES.map((message) => (
          <Message
            key={message.id}
            group={message.group}
            reactions={
              <>
                {REACTIONS.map(([symbol, name]) => (
                  <ContextMenu.AccessoryItem
                    key={name}
                    accessibilityLabel={name}
                    selected={reacted.some((one) => one.id === message.id && one.symbol === symbol)}
                    onPress={() => react(message.id, symbol)}
                  >
                    {symbol}
                  </ContextMenu.AccessoryItem>
                ))}
                <ContextMenu.AccessoryItem
                  more
                  accessibilityLabel="More Reactions"
                  onPress={() => {
                    setTarget(message.id);
                    onOpenChange(true);
                  }}
                />
              </>
            }
            menu={
              <>
                <ContextMenu.Item icon={<Reply />} onSelect={() => undefined}>
                  Reply
                </ContextMenu.Item>
                <ContextMenu.Item icon={<Copy />} onSelect={() => undefined}>
                  Copy
                </ContextMenu.Item>
              </>
            }
          >
            {message.text}
          </Message>
        ))}
        {reacted.map((one) => (
          <Message.System key={one.id}>{`You reacted ${one.symbol} to “${MESSAGES.find((message) => message.id === one.id)?.text}”`}</Message.System>
        ))}
      </ScrollView>
      <ChatBar />
      <Composer floating value={text} onChangeText={setText} onSend={() => setText('')} />
      <EmojiPicker
        open={open}
        onOpenChange={onOpenChange}
        emojis={EMOJIS}
        groups={GROUPS}
        recents={recents ? used : undefined}
        closes={closes}
        onSelect={(emoji: Emoji) => {
          react(target, emoji.symbol);
          setUsed((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 16));
        }}
      />
    </View>
  );
}

/**
 * The picker with every setting, in a chat: a touch and hold on a bubble brings Tapback's reactions, their More the
 * picker; a pick reacts to the bubble and joins the recent ones, which stand first under Frequently Used. `closes`
 * closes the sheet on a pick.
 */
export const Overview = docsDemo(function Overview() {
  // The sheet opens with the phone's screen in the page's preview, as the Bottom Sheet page's sheets do
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState(embed);
  const [recents, setRecents] = useState(true);
  const [closes, setCloses] = useState(true);
  return (
    <>
      <RNScreen screen minHeight={560}>
        <ToolbarInsetProvider>
          <Chat recents={recents} closes={closes} open={open} onOpenChange={setOpen} />
        </ToolbarInsetProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <DemoControlBoolean name="recents" value={recents} onChange={setRecents} />
        <DemoControlBoolean name="closes" value={closes} onChange={setCloses} />
      </DemoControlsBottom>
    </>
  );
});
