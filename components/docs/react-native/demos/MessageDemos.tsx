import { useRef, useState, type ReactNode } from 'react';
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
import { Chat, CheckCircle, Clip, Copy, Download, ExclamationMarkCircle, Heart, Pin, Redo, RemoveTrash, Reply } from '@plexui/react-native/icons';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';

const DIRECTIONS = ['outgoing', 'incoming'] as const;
const GROUPS = ['single', 'first', 'middle', 'last'] as const;
const STATUSES = ['none', 'Delivered', 'Read'] as const;
const RECEIPTS = ['none', 'sent', 'read'] as const;
// The docs build types @plexui/react-native as an untyped module (its dist is not built there), so the demo's
// unions come from its own lists rather than the package's types.
type MessageDirection = (typeof DIRECTIONS)[number];
type MessageGroup = (typeof GROUPS)[number];
type MessageStatus = (typeof STATUSES)[number];
type MessageReceipt = (typeof RECEIPTS)[number];
/** A message's reactions as the messenger keeps them (the package's MessageReactions). */
/** The docs' react-native types give ScrollView no instance or event types, so the demo names what it uses. */
type Scroller = { scrollToEnd: (options: { animated: boolean }) => void };
type ScrollEvent = { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } };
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
 * by name, so counts; three people on two; two under the photo; four emoji on a message liked by many; the last
 * message's, Mia's and the reader's.
 */
const GROUP_GIVEN: Record<string, Reactions> = {
  anna1: given(['\u{1F525}', ['Marco']]),
  anna2: given(['\u{1F44D}', ['Marco', ME]]),
  boat: given(['\u{1F525}', 7], ['\u{1F44D}', 3], ['\u{1F601}', 1]),
  marco: given(['\u{1F44D}', ['Anna', 'Nora']], ['\u{1F601}', ['Leo']]),
  photo: given(['\u2764\uFE0F', ['Anna', 'Marco']]),
  mia: given(['\u{1F601}', 12], ['\u2764\uFE0F\u200D\u{1F525}', 4], ['\u{1F44D}', 2], ['\u{1F92F}', 1]),
  featured: given(['\u{1F60D}', ['Mia']], ['\u{1F44D}', [ME]]),
};

/** The last message's settings, the Overview's controls. */
type Settings = {
  direction: MessageDirection;
  group: MessageGroup;
  status: MessageStatus;
  failed: boolean;
  author: boolean;
  avatar: boolean;
  receipt: MessageReceipt;
  media: boolean;
  menu: boolean;
  reactions: boolean;
  reacted: boolean;
  time: boolean;
};

/**
 * A messenger's group chat with every part of a conversation: the day and a service line, runs from five people with
 * their names in the bubbles in their colors and their pictures by the last of each run, the reader's runs with the
 * time and the checks, a photo with reactions under it; the bar over it and the composer under it, on the screen's
 * edges. Every message holds for the messenger's menu: its bar of reactions with the tail, who reacted, its items
 * (Report on the others' only, Save Photo on a photo). Reactions as the messenger keeps them: one capsule per emoji, the
 * pictures of who gave it while the reactions are three at most, else counts; a pick from the bar or a press on a
 * capsule joins that emoji or takes the reader's back, one each. The last message takes the settings, with the run
 * `group` puts it in drawn around it; what the composer sends comes after it.
 */
function GroupChat({ settings: s, onRetry }: { settings: Settings; onRetry: () => void }) {
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const [reactions, setReactions] = useState(GROUP_GIVEN);
  const [last, setLast] = useState<string | null>(null);
  // The conversation opens at its end, as a messenger's, and stays there while the reader is there: a message sent, a
  // reaction or a setting that lengthens it keeps the last message in sight, and so does the keyboard that shortens the
  // screen. The bars' room is in spacers, not the content's padding: its content box is what reports its size
  const scroll = useRef<Scroller>(null);
  const toEnd = () => scroll.current?.scrollToEnd({ animated: false });
  const atEnd = useRef(true);
  // The content's height when it last went to its end: a scroll event that comes after the content grew again still
  // reads as at the end
  const pinned = useRef(0);
  const pick = (id: string, emoji: string) => setReactions((was) => ({ ...was, [id]: toggleMessageReaction(was[id] ?? NO_MESSAGE_REACTIONS, emoji, ME) }));
  // A photo's menu saves it where a text's speaks it, as the messenger's; `shown` false hides who reacted
  const hold = (id: string, own = false, photo = false, shown = true) => {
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
          {shown && summary.total > 0 ? (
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
          {photo ? item(<Download />, 'Save Photo') : item(<Chat />, 'Speak')}
          {item(<Pin />, 'Pin')}
          {item(<Redo />, 'Forward')}
          {own ? null : item(<ExclamationMarkCircle />, 'Report')}
          {item(<RemoveTrash />, 'Delete', true)}
          <ContextMenu.Separator />
          {item(<CheckCircle />, 'Select')}
        </>
      ),
      reacted: shown && given.results.length > 0 ? <Message.Reactions reactions={given} avatar={avatarOf} onPress={(emoji: string) => pick(id, emoji)} /> : undefined,
    };
  };
  // The last message's run: one before it unless it opens the run, one after it unless it closes it. A name and a
  // picture are the others' (Sam's), on the incoming side
  const outgoing = s.direction === 'outgoing';
  const before = s.group === 'middle' || s.group === 'last';
  const after = s.group === 'first' || s.group === 'middle';
  const author = s.author && !outgoing ? 'Sam' : undefined;
  const picture = s.avatar ? <Avatar name="Sam" variant="gradient" /> : undefined;
  const checks = s.receipt === 'none' ? undefined : s.receipt;
  const status = s.status === 'none' ? undefined : s.status;
  const at = (time: string) => (s.time ? time : undefined);
  const featured = hold('featured', outgoing, s.media, s.reacted);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scroll as never}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: ScrollEvent) => {
          atEnd.current = contentOffset.y + layoutMeasurement.height >= Math.min(contentSize.height, pinned.current) - 24;
        }}
        onContentSizeChange={(_width: number, height: number) => {
          if (!atEnd.current) return;
          pinned.current = height;
          toEnd();
        }}
        onLayout={() => {
          if (atEnd.current) toEnd();
        }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}
      >
        <View style={{ height: bar.top + 8 }} />
        <Message.Time day="Today" />
        <Message.System>Anna created the group</Message.System>
        <Message author="Anna" avatar={<Avatar name="Anna" variant="gradient" />} group="first" time={at('09:12')} {...hold('anna1')}>
          Who’s up for the lake on Saturday?
        </Message>
        <Message avatar={<Avatar name="Anna" variant="gradient" />} group="last" time={at('09:12')} {...hold('anna2')}>
          The forecast says 24° and sunny
        </Message>
        <Message direction="outgoing" group="first" time={at('09:14')} receipt="read" {...hold('in', true)}>
          Count me in
        </Message>
        <Message direction="outgoing" group="last" time={at('09:14')} receipt="read" {...hold('boat', true)}>
          I can bring the boat
        </Message>
        <Message author="Marco" avatar={<Avatar name="Marco" variant="gradient" />} time={at('09:20')} {...hold('marco')}>
          I’ll drive. Leaving at 8 from the station, two seats left
        </Message>
        <Message author="Leo" avatar={<Avatar name="Leo" variant="gradient" />} time={at('09:24')} {...hold('leo')}>
          I’ll bring snacks and the speaker
        </Message>
        <Message author="Nora" avatar={<Avatar name="Nora" variant="gradient" />} group="first" time={at('09:31')} {...hold('pier')}>
          Last year’s view from the pier
        </Message>
        <Message avatar={<Avatar name="Nora" variant="gradient" />} group="last" media accessibilityLabel="Photo" time={at('09:31')} {...hold('photo', false, true)}>
          <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors />
        </Message>
        <Message author="Mia" avatar={<Avatar name="Mia" variant="gradient" />} time={at('09:36')} {...hold('mia')}>
          Don’t forget the sunscreen, it’ll be 24° all day
        </Message>
        {before && (
          <Message direction={s.direction} group="first" author={author} avatar={picture} receipt={checks} time={at('09:40')} {...hold('before', outgoing)}>
            Packed already
          </Message>
        )}
        <Message
          direction={s.direction}
          group={s.group}
          author={before ? undefined : author}
          avatar={picture}
          receipt={checks}
          status={after ? undefined : status}
          failed={s.failed}
          onRetry={onRetry}
          media={s.media}
          accessibilityLabel={s.media ? 'Photo' : undefined}
          time={at('09:41')}
          reacted={featured.reacted}
          reactions={s.menu && s.reactions ? featured.reactions : undefined}
          menu={s.menu ? featured.menu : undefined}
        >
          {s.media ? <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors /> : 'Can’t wait!'}
        </Message>
        {after && (
          <Message direction={s.direction} group="last" avatar={picture} receipt={checks} status={status} time={at('09:41')} {...hold('after', outgoing)}>
            See you all at 8
          </Message>
        )}
        {sent.map((words, index) => (
          <Message
            key={index}
            direction="outgoing"
            group={sent.length === 1 ? 'single' : index === 0 ? 'first' : index === sent.length - 1 ? 'last' : 'middle'}
            time={at('09:42')}
            receipt="sent"
            {...hold(`sent${index}`, true)}
          >
            {words}
          </Message>
        ))}
        {last ? <Message.System>{`Chose ${last}`}</Message.System> : null}
        <View style={{ height: bar.bottom + 8 }} />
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

/**
 * A messenger's group chat with its bar and composer on the screen's edges, every message holding for its menu; the
 * last message takes every setting (on iOS the last of a run, and a single message, has the tail; on Android a run's
 * bubbles have small corners between them).
 */
export const Overview = docsDemo(function Overview() {
  const [direction, setDirection] = useState<MessageDirection>('outgoing');
  const [group, setGroup] = useState<MessageGroup>('single');
  const [status, setStatus] = useState<MessageStatus>('none');
  const [failed, setFailed] = useState(false);
  // The sender's name in the first bubble of an incoming run, and their picture by its last
  const [author, setAuthor] = useState(true);
  const [avatar, setAvatar] = useState(true);
  // The checks after an outgoing message's time
  const [receipt, setReceipt] = useState<MessageReceipt>('read');
  const [media, setMedia] = useState(false);
  const [menu, setMenu] = useState(true);
  const [reactions, setReactions] = useState(true);
  const [reacted, setReacted] = useState(true);
  // The time inside each bubble, as a messenger draws it: on the last line, at the reactions' end, over a photo
  const [time, setTime] = useState(true);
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
      <RNScreen screen fixed minHeight={720}>
        <ToolbarInsetProvider>
          <GroupChat
            settings={{ direction, group, status, failed, author, avatar, receipt, media, menu, reactions, reacted, time }}
            onRetry={() => setFailed(false)}
          />
        </ToolbarInsetProvider>
      </RNScreen>
    </>
  );
});

const styles = StyleSheet.create({
  photo: { width: 300, height: 225 },
});
