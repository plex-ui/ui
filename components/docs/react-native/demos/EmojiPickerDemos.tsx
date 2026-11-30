import { useState } from 'react';
import { Avatar, Composer, ContextMenu, EmojiPicker, Message, ToolbarInsetProvider, useToolbarInset } from '@plexui/react-native';
import { Clip, Copy, Reply } from '@plexui/react-native/icons';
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
  { id: 'free', text: 'Are you free on Saturday?', direction: 'incoming' as const, group: 'first' as const, time: '09:41' },
  { id: 'lake', text: 'The lake, if the weather holds', direction: 'incoming' as const, group: 'last' as const, time: '09:41' },
  { id: 'in', text: 'Count me in', direction: 'outgoing' as const, group: 'single' as const, time: '09:42' },
];

/** A reaction given: to which message, the emoji, and whether it is the reader's or Sam's. */
type Given = { id: string; symbol: string; mine: boolean };

type Settings = { recents: boolean; closes: boolean; open: boolean; onOpenChange: (open: boolean) => void };

/**
 * A conversation: a touch and hold on a bubble lifts it with Tapback's reactions over it, and their More opens the
 * picker for any other emoji. A reaction, from the bar or the picker, stands in the bubble with the picture of who gave
 * it, as a messenger draws it; a press on the reader's own takes it back.
 */
function Chat({ recents, closes, open, onOpenChange }: Settings) {
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [used, setUsed] = useState(['❤️', '👍', '😂', '🔥', '🙏']);
  // The bubble the picker reacts to, and the reactions so far
  const [target, setTarget] = useState<string>(MESSAGES[1].id);
  const [given, setGiven] = useState<Given[]>([{ id: 'in', symbol: '\u{1F525}', mine: false }]);
  // The reader gives one reaction to a message: another replaces it, the same one takes it back
  const react = (id: string, symbol: string) =>
    setGiven((was) => {
      const same = was.some((one) => one.mine && one.id === id && one.symbol === symbol);
      return [...was.filter((one) => !(one.mine && one.id === id)), ...(same ? [] : [{ id, symbol, mine: true }])];
    });
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: bar.bottom + 8 }}>
        <Message.Time day="Today" time="09:41" />
        {MESSAGES.map((message) => (
          <Message
            key={message.id}
            direction={message.direction}
            group={message.group}
            time={message.time}
            reacted={reactedIn(given.filter((one) => one.id === message.id), (symbol) => react(message.id, symbol))}
            reactions={
              <>
                {REACTIONS.map(([symbol, name]) => (
                  <ContextMenu.AccessoryItem
                    key={name}
                    accessibilityLabel={name}
                    selected={given.some((one) => one.mine && one.id === message.id && one.symbol === symbol)}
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
      </ScrollView>
      <ChatBar />
      <Composer floating value={text} onChangeText={setText} onSend={() => setText('')} addIcon={<Clip />} onAdd={() => undefined} onVoice={() => undefined} />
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

/** A message's reactions in its bubble, none when no one reacted: a capsule an emoji, the pictures of who gave it. */
function reactedIn(given: Given[], onPress: (symbol: string) => void) {
  const symbols = [...new Set(given.map((one) => one.symbol))];
  if (symbols.length === 0) return undefined;
  return (
    <>
      {symbols.map((symbol) => {
        const by = given.filter((one) => one.symbol === symbol);
        const mine = by.some((one) => one.mine);
        return (
          <Message.Reaction
            key={symbol}
            emoji={symbol}
            selected={mine}
            onPress={mine ? () => onPress(symbol) : undefined}
            avatars={by.map((one) => (one.mine ? <Avatar key="you" name="You" variant="gradient" color="success" /> : <Avatar key="sam" name="Sam" variant="gradient" />))}
          />
        );
      })}
    </>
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
