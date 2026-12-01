import { useState, type ReactNode } from 'react';
import {
  Avatar,
  AvatarGroup,
  Composer,
  ContextMenu,
  Message,
  messageReactionSummary,
  NO_MESSAGE_REACTIONS,
  toggleMessageReaction,
  ToolbarInsetProvider,
  useToolbarInset,
} from '@plexui/react-native';
import { Chat, CheckCircle, Clip, Copy, ExclamationMarkCircle, Heart, Pin, Redo, RemoveTrash, Reply } from '@plexui/react-native/icons';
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
/** A message's reactions as the messenger keeps them (the package's MessageReactions). */
type Reactions = { results: { emoji: string; count: number; chosenOrder?: number }[]; recent: { emoji: string; peer: string; mine?: boolean }[] };

/** The reader, as reactions name them; their picture is green. */
const ME = 'You';
const avatarOf = (peer: string) => <Avatar name={peer} variant="gradient" color={peer === ME ? 'success' : undefined} />;

/**
 * Reactions as a message keeps them: each emoji with who gave it, in the order they did (the reader's own counted as
 * theirs), or how many when more gave it than a message keeps by name (who reacted last, three).
 */
function given(...entries: [emoji: string, people: string[] | number][]): Reactions {
  let order = 0;
  const results = entries.map(([emoji, people]) =>
    typeof people === 'number' ? { emoji, count: people } : { emoji, count: people.length, ...(people.includes(ME) ? { chosenOrder: ++order } : null) },
  );
  const recent = entries.flatMap(([emoji, people]) => (typeof people === 'number' ? [] : people.map((peer) => ({ emoji, peer, ...(peer === ME ? { mine: true } : null) }))));
  return { results, recent: recent.slice(Math.max(0, recent.length - 3)) };
}
const mineOf = (reactions: Reactions) => reactions.results.find((result) => result.chosenOrder != null)?.emoji ?? null;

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
  // The message's reactions, kept as the messenger keeps them: Sam's heart and the reader's thumbs up; a pick from the
  // bar over the held bubble or a press on a capsule joins that emoji's capsule or takes the reader's back
  const [reactionsGiven, setGiven] = useState<Reactions>(() => given(['\u2764\uFE0F', ['Sam']], ['\u{1F44D}', [ME]]));
  const pick = (emoji: string) => setGiven((was) => toggleMessageReaction(was, emoji, ME));
  const mine = mineOf(reactionsGiven);
  const summary = messageReactionSummary(reactionsGiven);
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
            reacted={reacted && reactionsGiven.results.length > 0 ? <Message.Reactions reactions={reactionsGiven} partner="Sam" me={ME} avatar={avatarOf} onPress={pick} /> : undefined}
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
                        pick(emoji);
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
                  {reacted && summary.total > 0 ? (
                    // Who reacted first, their pictures at the row's end, the menu's glass between them
                    <>
                      <ContextMenu.Item
                        icon={<Heart />}
                        onSelect={() => setLast('Reactions')}
                        trailing={
                          <AvatarGroup size={24} spacing={-10} cutoutWidth={1.5} cutoutColor="transparent">
                            {summary.peers.map((peer: string) => (
                              <Avatar key={peer} name={peer} variant="gradient" color={peer === ME ? 'success' : undefined} />
                            ))}
                          </AvatarGroup>
                        }
                      >
                        {`${summary.total} ${summary.total === 1 ? 'Reaction' : 'Reactions'}`}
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

/** A messenger's seven over a message in a group, then its chevron to every emoji. */
const GROUP_REACTIONS = [
  ['\u{1F44D}', 'Thumbs Up'],
  ['\u{1F601}', 'Grinning'],
  ['\u{1F525}', 'Fire'],
  ['\u2764\uFE0F\u200D\u{1F525}', 'Heart on Fire'],
  ['\u{1F92F}', 'Exploding Head'],
  ['\u{1F622}', 'Crying'],
  ['\u{1F60D}', 'Heart Eyes'],
] as const;

/**
 * The group's reactions, one message each: one person's; two on one emoji with the reader's; more than a message keeps
 * by name, so counts; three people on two; two under the photo; four emoji on a message liked by many.
 */
const GROUP_GIVEN: Record<string, Reactions> = {
  anna1: given(['\u{1F525}', ['Marco']]),
  anna2: given(['\u{1F44D}', ['Marco', ME]]),
  boat: given(['\u{1F525}', 7], ['\u{1F44D}', 3], ['\u{1F601}', 1]),
  marco: given(['\u{1F44D}', ['Anna', 'Nora']], ['\u{1F601}', ['Leo']]),
  photo: given(['\u2764\uFE0F', ['Anna', 'Marco']]),
  mia: given(['\u{1F601}', 12], ['\u2764\uFE0F\u200D\u{1F525}', 4], ['\u{1F44D}', 2], ['\u{1F92F}', 1]),
};

/**
 * A messenger's group chat with every part of a conversation: the day and a service line, runs from five people with
 * their names in the bubbles in their colors and their pictures by the last of each run, the reader's runs with the
 * time and the checks, a photo; the bar over it and the composer under it. Every message holds for the messenger's
 * menu: its bar of reactions with the tail, who reacted, its items (Report on the others' only). Reactions as the
 * messenger keeps them: one capsule per emoji, the pictures of who gave it while the reactions are three at most, else
 * counts; a pick from the bar or a press on a capsule joins that emoji or takes the reader's back, one each.
 */
function GroupChat() {
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const [reactions, setReactions] = useState(GROUP_GIVEN);
  const [last, setLast] = useState<string | null>(null);
  const run = ['Can’t wait!', ...sent];
  const pick = (id: string, emoji: string) => setReactions((was) => ({ ...was, [id]: toggleMessageReaction(was[id] ?? NO_MESSAGE_REACTIONS, emoji, ME) }));
  const hold = (id: string, own = false) => {
    const given = reactions[id] ?? NO_MESSAGE_REACTIONS;
    const mine = mineOf(given);
    const summary = messageReactionSummary(given);
    const item = (icon: ReactNode, name: string, danger = false) => (
      <ContextMenu.Item icon={icon} danger={danger} onSelect={() => setLast(name)}>
        {name}
      </ContextMenu.Item>
    );
    return {
      reactions: (
        <>
          {GROUP_REACTIONS.map(([emoji, name]) => (
            <ContextMenu.AccessoryItem key={name} accessibilityLabel={name} selected={mine === emoji} onPress={() => pick(id, emoji)}>
              {emoji}
            </ContextMenu.AccessoryItem>
          ))}
          <ContextMenu.AccessoryItem more accessibilityLabel="More Reactions" onPress={() => setLast('More Reactions')} />
        </>
      ),
      menu: (
        <>
          {summary.total > 0 ? (
            <>
              <ContextMenu.Item
                icon={<Heart />}
                onSelect={() => setLast('Reactions')}
                trailing={
                  <AvatarGroup size={24} spacing={-10} cutoutWidth={1.5} cutoutColor="transparent">
                    {summary.peers.map((peer: string) => (
                      <Avatar key={peer} name={peer} variant="gradient" color={peer === ME ? 'success' : undefined} />
                    ))}
                  </AvatarGroup>
                }
              >
                {`${summary.total} ${summary.total === 1 ? 'Reaction' : 'Reactions'}`}
              </ContextMenu.Item>
              <ContextMenu.Separator />
            </>
          ) : null}
          {item(<Reply />, 'Reply')}
          {item(<Copy />, 'Copy')}
          {item(<Chat />, 'Speak')}
          {item(<Pin />, 'Pin')}
          {item(<Redo />, 'Forward')}
          {own ? null : item(<ExclamationMarkCircle />, 'Report')}
          {item(<RemoveTrash />, 'Delete', true)}
          <ContextMenu.Separator />
          {item(<CheckCircle />, 'Select')}
        </>
      ),
      reacted: given.results.length > 0 ? <Message.Reactions reactions={given} avatar={avatarOf} onPress={(emoji: string) => pick(id, emoji)} /> : undefined,
    };
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: bar.bottom + 8 }}>
        <Message.Time day="Today" />
        <Message.System>Anna created the group</Message.System>
        <Message author="Anna" avatar={<Avatar name="Anna" variant="gradient" />} group="first" time="09:12" {...hold('anna1')}>
          Who’s up for the lake on Saturday?
        </Message>
        <Message avatar={<Avatar name="Anna" variant="gradient" />} group="last" time="09:12" {...hold('anna2')}>
          The forecast says 24° and sunny
        </Message>
        <Message direction="outgoing" group="first" time="09:14" receipt="read" {...hold('in', true)}>
          Count me in
        </Message>
        <Message direction="outgoing" group="last" time="09:14" receipt="read" {...hold('boat', true)}>
          I can bring the boat
        </Message>
        <Message author="Marco" avatar={<Avatar name="Marco" variant="gradient" />} time="09:20" {...hold('marco')}>
          I’ll drive. Leaving at 8 from the station, two seats left
        </Message>
        <Message author="Leo" avatar={<Avatar name="Leo" variant="gradient" />} time="09:24" {...hold('leo')}>
          I’ll bring snacks and the speaker
        </Message>
        <Message author="Nora" avatar={<Avatar name="Nora" variant="gradient" />} group="first" time="09:31" {...hold('pier')}>
          Last year’s view from the pier
        </Message>
        <Message avatar={<Avatar name="Nora" variant="gradient" />} group="last" media accessibilityLabel="Photo" time="09:31" {...hold('photo')}>
          <Photo />
        </Message>
        <Message author="Mia" avatar={<Avatar name="Mia" variant="gradient" />} time="09:36" {...hold('mia')}>
          Don’t forget the sunscreen, it’ll be 24° all day
        </Message>
        {run.map((words, index) => (
          <Message
            key={index}
            direction="outgoing"
            group={run.length === 1 ? 'single' : index === 0 ? 'first' : index === run.length - 1 ? 'last' : 'middle'}
            time="09:41"
            receipt={index === 0 ? 'read' : 'sent'}
            {...hold(`run${index}`, true)}
          >
            {words}
          </Message>
        ))}
        {last ? <Message.System>{`Chose ${last}`}</Message.System> : null}
      </ScrollView>
      <ChatBar name="Lake Saturday" status="12 members" />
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
