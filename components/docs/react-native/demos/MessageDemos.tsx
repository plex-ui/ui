import { useState, type ReactNode } from 'react';
import { Avatar, ContextMenu, Message } from '@plexui/react-native';
import { Copy, Reply } from '@plexui/react-native/icons';
import { Image, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const DIRECTIONS = ['outgoing', 'incoming'] as const;
const GROUPS = ['single', 'first', 'middle', 'last'] as const;
const STATUSES = ['none', 'Delivered', 'Read'] as const;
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

/** A lake's photo (4:3), as wide as the messenger shows one: 300, the most its code gives a photo. */
const LAKE = { uri: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=900&q=70' };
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
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="direction" options={DIRECTIONS} value={direction} onChange={setDirection} />
        <Segments name="group" options={GROUPS} value={group} onChange={setGroup} />
        <Segments name="status" options={STATUSES} value={status} onChange={setStatus} />
        <DemoControlBoolean name="failed" value={failed} onChange={setFailed} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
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
            <Message direction={direction} group="first" author={author && direction === 'incoming' ? 'Sam' : undefined} time={time ? '09:42' : undefined}>
              Yes, all day
            </Message>
          )}
          <Message
            direction={direction}
            group={group}
            author={author && !before ? 'Sam' : undefined}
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
                  {mine ? <Message.Reaction emoji={mine} selected avatars={<Avatar name="You" variant="gradient" color="info" />} onPress={() => setMine(null)} /> : null}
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
            <Message direction={direction} group="last" status={status === 'none' ? undefined : status} time={time ? '09:43' : undefined}>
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
 * A conversation's parts between the messages: the day and time a run starts, a system line, and runs from either
 * side, each message in its place in its run.
 */
export const Conversation = docsDemo(function Conversation() {
  return (
    <RNScreen screen minHeight={480}>
      <Thread>
        <Message.System>You’re connected</Message.System>
        <Message.Time day="Today" time="09:41" />
        <Message direction="outgoing">Is the lake as cold as it looks?</Message>
        <Message group="first">Colder. I swam anyway</Message>
        <Message group="last">It was great</Message>
        <Message direction="outgoing" group="first">
          Respect
        </Message>
        <Message direction="outgoing" group="last" status="Read">
          I need a warm-up lake first.
        </Message>
        <Message.System>Message deleted</Message.System>
      </Thread>
    </RNScreen>
  );
});

const styles = StyleSheet.create({
  photo: { width: 300, height: 225, backgroundColor: '#5B7FA6' },
});
