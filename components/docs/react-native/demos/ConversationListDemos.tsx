import { useState, type ReactNode } from 'react';
import { Avatar, AvatarStrip, Button, ContextMenu, ConversationList, IconButton, Text, Toolbar, ToolbarInsetProvider, useTheme, useToolbarInset } from '@plexui/react-native';
import { BookmarkSaved, CameraPhoto, ComposeEditSquare, Pin, RemoveTrash, Search, SoundOffSpeaker } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';

const UNREAD = ['none', '3', '1280'] as const;
const STATUSES = ['none', 'sending', 'sent', 'read', 'failed'] as const;
const FIRSTS = ['own', 'tile', 'none'] as const;
const COUNTS = ['4', '9'] as const;
const SIZES = ['79.33', '64', '52'] as const;
const ALIGNS = ['start', 'spread'] as const;

/** The people's portraits (Unsplash), 240 square on their faces */
const face = (id: string) => `https://images.unsplash.com/photo-${id}?w=240&h=240&fit=crop&crop=faces&q=80`;
const PHOTO = {
  alex: face('1506794778202-cad84cf45f1d'),
  anna: face('1438761681033-6461ffad8d80'),
  sam: face('1507003211169-0a1dd7228f2d'),
  mia: face('1534528741775-53994a69daeb'),
  nora: face('1544005313-94ddf0286df2'),
  ola: face('1580489944761-15a19d654956'),
  leo: face('1599566150163-29194dcaad36'),
};
/** The photo in Nora's last message */
const LAKE = { uri: '/demo/lake.jpg' };

/** An item of AvatarStrip (its type, AvatarStripItem, is untyped in the docs' bundle) */
type StripItem = { key: string; label: string; [prop: string]: unknown };

/** The first row's settings, every one of them a prop of ConversationList.Item */
type FirstRow = {
  unread: (typeof UNREAD)[number];
  status: (typeof STATUSES)[number];
  author: boolean;
  typing: boolean;
  media: boolean;
  muted: boolean;
  pinned: boolean;
};

/**
 * A messenger's chats: the bar with Edit, the title and a filled compose button, the people over the list, then a row
 * of every kind. The first row takes every row setting; each row holds for its menu and opens on a press.
 */
export const Overview = docsDemo(function Overview() {
  const [unread, setUnread] = useState<FirstRow['unread']>('3');
  const [status, setStatus] = useState<FirstRow['status']>('none');
  const [author, setAuthor] = useState(true);
  const [typing, setTyping] = useState(false);
  const [media, setMedia] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pinned, setPinned] = useState(true);
  const [strip, setStrip] = useState(true);
  return (
    <>
      <RNScreen screen fixed minHeight={720}>
        <ToolbarInsetProvider>
          <Chats first={{ unread, status, author, typing, media, muted, pinned }} strip={strip} />
        </ToolbarInsetProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="unreadCount" options={UNREAD} value={unread} onChange={setUnread} />
        <Segments name="status" options={STATUSES} value={status} onChange={setStatus} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
        <DemoControlBoolean name="typing" value={typing} onChange={setTyping} />
        <DemoControlBoolean name="media" value={media} onChange={setMedia} />
        <DemoControlBoolean name="muted" value={muted} onChange={setMuted} />
        <DemoControlBoolean name="pinned" value={pinned} onChange={setPinned} />
        <DemoControlBoolean name="strip" value={strip} onChange={setStrip} />
      </DemoControlsBottom>
    </>
  );
});

/** The people over the list, as a photo app's stories: the reader's own picture with a "+", then rings unseen and seen. */
const PEOPLE: StripItem[] = [
  { key: 'me', label: 'Your story', name: 'Alex Morgan', imageUrl: PHOTO.alex, add: true },
  { key: 'anna', label: 'Anna', name: 'Anna Berg', imageUrl: PHOTO.anna, seen: false },
  { key: 'sam', label: 'Sam Rivera', imageUrl: PHOTO.sam, seen: false },
  { key: 'kai', label: 'Kai', name: 'Kai Tanaka', seen: false },
  { key: 'mia', label: 'Mia', name: 'Mia Chen', imageUrl: PHOTO.mia, seen: true },
  { key: 'leo', label: 'Leo', name: 'Leo Park', imageUrl: PHOTO.leo, seen: true },
];

/** The chats' screen, inside the preview's theme: the bar floats over the list, whose edge shows once it scrolls under. */
function Chats({ first, strip }: { first: FirstRow; strip: boolean }) {
  const theme = useTheme();
  const android = theme.isAndroid;
  const inset = useToolbarInset();
  const [under, setUnder] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const open = (name: string) => () => setOpened(name);
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        scrollEventThrottle={16}
        onScroll={(event: { nativeEvent: { contentOffset: { y: number } } }) => setUnder(event.nativeEvent.contentOffset.y > 0)}
        contentContainerStyle={{ paddingTop: inset.top, paddingBottom: 24 }}
        scrollIndicatorInsets={{ top: inset.top }}
      >
        {strip ? <AvatarStrip items={PEOPLE.map((item) => ({ ...item, onPress: open(item.label) }))} accessibilityLabel="Stories" /> : null}
        <ConversationList>
          <ConversationList.Item
            title="Lake trip"
            author={first.author ? 'Anna' : undefined}
            message={first.media ? 'Photo' : 'The cabin is booked for Saturday, bring warm socks'}
            media={first.media ? LAKE : undefined}
            typing={first.typing ? (first.author ? 'Anna is typing' : true) : undefined}
            time="9:41"
            unreadCount={first.unread === 'none' ? undefined : Number(first.unread)}
            status={first.status === 'none' ? undefined : first.status}
            muted={first.muted}
            pinned={first.pinned}
            onPress={open('Lake trip')}
          />
          <ConversationList.Item title="Mia Chen" imageUrl={PHOTO.mia} online message="See you at the station 🚉" time="9:12" status="read" onPress={open('Mia Chen')} />
          <ConversationList.Item title="Anna Berg" imageUrl={PHOTO.anna} online typing message="Did you get the photos?" time="9:05" unreadCount={1} onPress={open('Anna Berg')} />
          <ContextMenu>
            <ContextMenu.Trigger>
              <ConversationList.Item
                title="Sam Rivera"
                imageUrl={PHOTO.sam}
                message="Did you see the photos from the lake? The water was so still in the morning that the hills stood twice"
                time="8:57"
                unreadCount={12}
                onPress={open('Sam Rivera')}
              />
            </ContextMenu.Trigger>
            <ContextMenu.Content aria-label="Sam Rivera">
              <ContextMenu.Item icon={<Pin />}>Pin</ContextMenu.Item>
              <ContextMenu.Item icon={<SoundOffSpeaker />}>Mute</ContextMenu.Item>
              <ContextMenu.Separator />
              <ContextMenu.Item icon={<RemoveTrash />} danger>
                Delete
              </ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu>
          <ConversationList.Item title="Climbing club" author="Leo" message="Who has the long rope?" time="8:30" unreadCount={1280} muted onPress={open('Climbing club')} />
          <ConversationList.Item title="Nora Lind" imageUrl={PHOTO.nora} media={LAKE} message="Photo" time="8:12" onPress={open('Nora Lind')} />
          <ConversationList.Item title="Kai Tanaka" message="Running 10 minutes late, order me a flat white" time="8:02" status="sending" onPress={open('Kai Tanaka')} />
          <ConversationList.Item title="Ola Nowak" imageUrl={PHOTO.ola} message="Happy birthday! 🎉" time="Mon" status="sent" onPress={open('Ola Nowak')} />
          <ConversationList.Item title="Leo Park" imageUrl={PHOTO.leo} message="Voice Message" time="Sun" onPress={open('Leo Park')} />
          <ConversationList.Item title="Weekend plans with everyone from the old flat" author="You" message="Sticker 😂" time="12.05.26" status="failed" muted onPress={open('Weekend plans')} />
          <ConversationList.Item title="Saved Messages" avatar={<Avatar Icon={BookmarkSaved} color="primary" variant="gradient" />} time="11.05.26" onPress={open('Saved Messages')} />
        </ConversationList>
        {opened ? (
          <Text variant="footnote" color="tertiary" style={{ textAlign: 'center', marginTop: 16 }}>
            {`Opened ${opened}`}
          </Text>
        ) : null}
      </ScrollView>
      <Toolbar floating background={android ? 'hard' : 'soft'} scrolled={under} titleAlign={android ? 'start' : undefined} canvasColor={theme.colors.background}>
        {android ? null : (
          <Toolbar.Leading>
            <Button variant="ghost">Edit</Button>
          </Toolbar.Leading>
        )}
        <Toolbar.Title>Chats</Toolbar.Title>
        <Toolbar.Trailing>
          {android ? <IconButton icon={<Search />} accessibilityLabel="Search" /> : null}
          <IconButton variant="solid" color="primary" icon={<ComposeEditSquare />} accessibilityLabel="New message" />
        </Toolbar.Trailing>
      </Toolbar>
    </View>
  );
}

/**
 * The strip alone, as a photo app's stories: the first item the reader's own picture with a "+", a tile with a symbol
 * and a counter, or none; a second line under the names; the picture's size; the items from the start or spread.
 */
export const Strip = docsDemo(function Strip() {
  const [firstItem, setFirstItem] = useState<(typeof FIRSTS)[number]>('own');
  const [sublabel, setSublabel] = useState(false);
  const [count, setCount] = useState<(typeof COUNTS)[number]>('4');
  const [size, setSize] = useState<(typeof SIZES)[number]>('79.33');
  const [align, setAlign] = useState<(typeof ALIGNS)[number]>('start');
  const [pressed, setPressed] = useState<string | null>(null);
  const people: [string, string | undefined][] = [
    ['Anna', PHOTO.anna],
    ['Sam Rivera', PHOTO.sam],
    ['Mia', PHOTO.mia],
    ['Leo', PHOTO.leo],
    ['Kai', undefined],
    ['Nora', PHOTO.nora],
    ['Ola', PHOTO.ola],
    ['Marco', undefined],
    ['Lena', undefined],
  ];
  const shown = people.slice(0, Number(count) - (firstItem === 'none' ? 0 : 1));
  const lead: StripItem[] =
    firstItem === 'tile'
      ? [{ key: 'moments', label: 'Moments', icon: CameraPhoto, count: 3 }]
      : firstItem === 'own'
        ? [{ key: 'me', label: 'Your story', name: 'Alex Morgan', imageUrl: PHOTO.alex, add: true }]
        : [];
  const items: StripItem[] = [
    ...lead,
    ...shown.map(([name, imageUrl], index) => ({ key: name, label: name, imageUrl, sublabel: sublabel ? `${index + 1}d left` : undefined, seen: index >= 2 })),
  ].map((item) => ({ ...item, onPress: () => setPressed(item.label) }));
  return (
    <>
      <RNScreen screen minHeight={320}>
        <StripFrame pressed={pressed}>
          <AvatarStrip items={items} size={Number(size)} align={align} accessibilityLabel="Stories" />
        </StripFrame>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="first" options={FIRSTS} value={firstItem} onChange={setFirstItem} />
        <DemoControlBoolean name="sublabel" value={sublabel} onChange={setSublabel} />
        <Segments name="items" options={COUNTS} value={count} onChange={setCount} />
        <Segments name="size" options={SIZES} value={size} onChange={setSize} />
        <Segments name="align" options={ALIGNS} value={align} onChange={setAlign} />
      </DemoControlsBottom>
    </>
  );
});

/** The strip under a chats' bar, as it stands over the list */
function StripFrame({ pressed, children }: { pressed: string | null; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Toolbar titleAlign={theme.isAndroid ? 'start' : undefined}>
        <Toolbar.Title>Chats</Toolbar.Title>
      </Toolbar>
      {children}
      <Text variant="footnote" color="tertiary" style={{ textAlign: 'center', marginTop: 8 }}>
        {pressed ? `Opened ${pressed}` : 'Press a picture'}
      </Text>
    </View>
  );
}
