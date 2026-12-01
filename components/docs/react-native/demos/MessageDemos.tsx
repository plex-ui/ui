import { useState, type ReactNode } from 'react';
import { Avatar, AvatarGroup, Composer, ContextMenu, Message, ToolbarInsetProvider, useToolbarInset } from '@plexui/react-native';
import { Clip, Copy, Heart, Reply } from '@plexui/react-native/icons';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';

const DIRECTIONS = ['outgoing', 'incoming'] as const;
const GROUPS = ['single', 'first', 'middle', 'last'] as const;
const STATUSES = ['none', 'Delivered', 'Read'] as const;
const RECEIPTS = ['none', 'sent', 'read'] as const;
const REACTIONS = [
  ['\u2764\uFE0F', 'Heart'],
  ['\u{1F44D}', 'Thumbs Up'],
  ['\u{1F44E}', 'Thumbs Down'],
  ['\u{1F602}', 'Ha Ha'],
  ['\u203C\uFE0F', 'Exclamation Marks'],
  ['\u2753', 'Question Mark'],
] as const;
// The docs build types @plexui/react-native as an untyped module (its dist is not built there), so the demo's
// unions come from its own lists rather than the package's types.
type MessageDirection = (typeof DIRECTIONS)[number];
type MessageGroup = (typeof GROUPS)[number];

/** A real lake's photo (4:3, 900 by 675), as wide as the messenger shows one: 300, the most its code gives. */
const LAKE = { uri: '/demo/lake.jpg' };
function Photo() {
  return <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors />;
}

/** The conversation's scroll, clear of the status bar and the home indicator (inside the screen's safe area). */
function Thread({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}>{children}</ScrollView>;
}

/**
 * One message with every setting, in a conversation: the time over it, a message from the other side before it, and
 * the run `group` puts it in drawn around it, each a message of its own with its own place in the run. On iOS the last
 * of a run (and a single message) has the tail; on Android a run's bubbles have small corners between them.
 */
export const Overview = docsDemo(function Overview() {
  const [direction, setDirection] = useState<MessageDirection>('outgoing');
  const [group, setGroup] = useState<MessageGroup>('single');
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('Delivered');
  const [failed, setFailed] = useState(false);
  const [author, setAuthor] = useState(false);
  // The sender's picture by the last of an incoming run, and the checks after an outgoing message's time
  const [avatar, setAvatar] = useState(false);
  const [receipt, setReceipt] = useState<(typeof RECEIPTS)[number]>('read');
  const [media, setMedia] = useState(false);
  const [menu, setMenu] = useState(true);
  const [reactions, setReactions] = useState(true);
  const [reacted, setReacted] = useState(true);
  // The time inside each bubble, as a messenger draws it: on the last line, at the reactions' end, over a photo
  const [time, setTime] = useState(true);
  const [last, setLast] = useState<string | null>(null);
  // The reader's own reaction, from the bar over the held bubble; Sam's heart stands with it
  const [mine, setMine] = useState<string | null>('\u{1F44D}');
  const other: MessageDirection = direction === 'outgoing' ? 'incoming' : 'outgoing';
  // The run around the message: one before it unless it opens the run, one after it unless it closes it
  const before = group === 'middle' || group === 'last';
  const after = group === 'first' || group === 'middle';
  const picture = avatar ? <Avatar name="Sam" variant="gradient" /> : undefined;
  const checks = receipt === 'none' ? undefined : receipt;
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="direction" options={DIRECTIONS} value={direction} onChange={setDirection} />
        <Segments name="group" options={GROUPS} value={group} onChange={setGroup} />
        <Segments name="status" options={STATUSES} value={status} onChange={setStatus} />
        <DemoControlBoolean name="failed" value={failed} onChange={setFailed} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
        <DemoControlBoolean name="avatar" value={avatar} onChange={setAvatar} />
        <Segments name="receipt" options={RECEIPTS} value={receipt} onChange={setReceipt} />
        <DemoControlBoolean name="media" value={media} onChange={setMedia} />
        <DemoControlBoolean name="menu" value={menu} onChange={setMenu} />
        <DemoControlBoolean name="reactions" value={reactions} onChange={setReactions} />
        <DemoControlBoolean name="reacted" value={reacted} onChange={setReacted} />
        <DemoControlBoolean name="time" value={time} onChange={setTime} />
      </div>
      <RNScreen screen minHeight={480}>
        <Thread>
          <Message.Time day="Today" time="09:41" />
          <Message direction={other} time={time ? '09:41' : undefined}>
            Are you free on Saturday?
          </Message>
          {before && (
            <Message
              direction={direction}
              group="first"
              author={author && direction === 'incoming' ? 'Sam' : undefined}
              avatar={picture}
              receipt={checks}
              time={time ? '09:42' : undefined}
            >
              Yes, all day
            </Message>
          )}
          <Message
            direction={direction}
            group={group}
            author={author && !before ? 'Sam' : undefined}
            avatar={picture}
            receipt={checks}
            status={after || status === 'none' ? undefined : status}
            failed={failed}
            onRetry={() => setFailed(false)}
            media={media}
            accessibilityLabel={media ? 'Photo' : undefined}
            time={time ? '09:42' : undefined}
            reacted={
              reacted ? (
                <>
                  <Message.Reaction emoji="❤️" avatars={<Avatar name="Sam" variant="gradient" />} />
                  {mine ? <Message.Reaction emoji={mine} selected avatars={<Avatar name="You" variant="gradient" color="success" />} onPress={() => setMine(null)} /> : null}
                </>
              ) : undefined
            }
            reactions={
              menu && reactions ? (
                <>
                  {REACTIONS.map(([emoji, name]) => (
                    <ContextMenu.AccessoryItem
                      key={name}
                      accessibilityLabel={name}
                      selected={mine === emoji}
                      onPress={() => {
                        setLast(name);
                        setMine((was) => (was === emoji ? null : emoji));
                      }}
                    >
                      {emoji}
                    </ContextMenu.AccessoryItem>
                  ))}
                  <ContextMenu.AccessoryItem more accessibilityLabel="More Reactions" onPress={() => setLast('More Reactions')} />
                </>
              ) : undefined
            }
            menu={
              menu ? (
                <>
                  {reacted ? (
                    // Who reacted first, their pictures at the row's end, the menu's glass between them
                    <>
                      <ContextMenu.Item
                        icon={<Heart />}
                        onSelect={() => setLast('Reactions')}
                        trailing={
                          <AvatarGroup size={24} spacing={-10} cutoutWidth={1.5} cutoutColor="transparent">
                            <Avatar name="Sam" variant="gradient" />
                            {mine ? <Avatar name="You" variant="gradient" color="success" /> : null}
                          </AvatarGroup>
                        }
                      >
                        {mine ? '2 Reactions' : '1 Reaction'}
                      </ContextMenu.Item>
                      <ContextMenu.Separator />
                    </>
                  ) : null}
                  <ContextMenu.Item icon={<Reply />} onSelect={() => setLast('Reply')}>
                    Reply
                  </ContextMenu.Item>
                  <ContextMenu.Item icon={<Copy />} onSelect={() => setLast('Copy')}>
                    Copy
                  </ContextMenu.Item>
                </>
              ) : undefined
            }
          >
            {media ? <Photo /> : 'Let’s go to the lake'}
          </Message>
          {after && (
            <Message direction={direction} group="last" avatar={picture} receipt={checks} status={status === 'none' ? undefined : status} time={time ? '09:43' : undefined}>
              I’ll bring a picnic
            </Message>
          )}
          {menu && last ? <Message.System>{`Chose ${last}`}</Message.System> : null}
        </Thread>
      </RNScreen>
    </>
  );
});

/**
 * A messenger's group chat with every part of a conversation: the day and a service line, runs from three people
 * with their names in the bubbles in their colors and their pictures by the last of each run, the reader's runs with
 * the time and the checks, reactions with who gave them or a count, a photo; the bar over it and the composer under
 * it. A message sent joins the reader's last run with one check; a press on the reader's thumbs up takes it back.
 */
function GroupChat() {
  const bar = useToolbarInset();
  const [thumb, setThumb] = useState(true);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const run = ['Can’t wait!', ...sent];
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: bar.bottom + 8 }}>
        <Message.Time day="Today" />
        <Message.System>Anna created the group</Message.System>
        <Message author="Anna" avatar={<Avatar name="Anna" variant="gradient" />} group="first" time="09:12">
          Who’s up for the lake on Saturday?
        </Message>
        <Message
          avatar={<Avatar name="Anna" variant="gradient" />}
          group="last"
          time="09:12"
          reacted={
            <Message.Reaction
              emoji={'\u{1F44D}'}
              selected={thumb}
              onPress={() => setThumb((was) => !was)}
              avatars={
                thumb ? (
                  <>
                    <Avatar name="You" variant="gradient" color="success" />
                    <Avatar name="Marco" variant="gradient" />
                  </>
                ) : (
                  <Avatar name="Marco" variant="gradient" />
                )
              }
            />
          }
        >
          The forecast says 24° and sunny
        </Message>
        <Message direction="outgoing" group="first" time="09:14" receipt="read">
          Count me in
        </Message>
        <Message direction="outgoing" group="last" time="09:14" receipt="read" reacted={<Message.Reaction emoji={'\u{1F525}'} count={3} />}>
          I can bring the boat
        </Message>
        <Message author="Marco" avatar={<Avatar name="Marco" variant="gradient" />} time="09:20">
          I’ll drive. Leaving at 8 from the station, two seats left
        </Message>
        <Message author="Nora" avatar={<Avatar name="Nora" variant="gradient" />} group="first" time="09:31">
          Last year’s view from the pier
        </Message>
        <Message
          avatar={<Avatar name="Nora" variant="gradient" />}
          group="last"
          media
          accessibilityLabel="Photo"
          time="09:31"
          reacted={
            <Message.Reaction
              emoji={'\u2764\uFE0F'}
              avatars={
                <>
                  <Avatar name="Anna" variant="gradient" />
                  <Avatar name="Marco" variant="gradient" />
                </>
              }
            />
          }
        >
          <Photo />
        </Message>
        {run.map((words, index) => (
          <Message
            key={index}
            direction="outgoing"
            group={run.length === 1 ? 'single' : index === 0 ? 'first' : index === run.length - 1 ? 'last' : 'middle'}
            time="09:41"
            receipt={index === 0 ? 'read' : 'sent'}
          >
            {words}
          </Message>
        ))}
      </ScrollView>
      <ChatBar name="Lake Saturday" status="4 members" />
      <Composer
        floating
        value={text}
        onChangeText={setText}
        onSend={() => {
          const words = text.trim();
          if (words) setSent((was) => [...was, words]);
          setText('');
        }}
        addIcon={<Clip />}
        onAdd={() => undefined}
        onVoice={() => undefined}
      />
    </View>
  );
}

export const Conversation = docsDemo(function Conversation() {
  return (
    <RNScreen screen minHeight={720}>
      <ToolbarInsetProvider>
        <GroupChat />
      </ToolbarInsetProvider>
    </RNScreen>
  );
});

const styles = StyleSheet.create({
  photo: { width: 300, height: 225 },
});
