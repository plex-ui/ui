import { useState } from 'react';
import { Avatar, AvatarStrip, Button, ContextMenu, ConversationList, IconButton, Toolbar, ToolbarInsetProvider, useTheme, useToolbarInset } from '@plexui/react-native';
import { BookmarkSaved, CameraPhoto, ComposeEditSquare, Pin, RemoveTrash, Search, SoundOffSpeaker } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const UNREAD = ['none', '3', '1280'] as const;
const STATUSES = ['none', 'sending', 'sent', 'read', 'failed'] as const;
const FIRSTS = ['own', 'tile', 'none'] as const;
const SIZES = ['lg', 'md', 'sm'] as const;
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

/** The strip's settings: its first item (the reader's own, a tile, none), a second line, its size, its alignment */
type StripLook = {
  lead: (typeof FIRSTS)[number];
  sublabel: boolean;
  size: (typeof SIZES)[number];
  align: (typeof ALIGNS)[number];
};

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
 * of every kind. The strip takes its settings (its first item, a second line, its size, its alignment), the first row
 * every row setting; `chats` takes the list away, leaving the bar and the strip. Each row holds for its menu.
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
  const [lead, setLead] = useState<StripLook['lead']>('own');
  const [sublabel, setSublabel] = useState(false);
  const [size, setSize] = useState<StripLook['size']>('lg');
  const [align, setAlign] = useState<StripLook['align']>('start');
  const [chats, setChats] = useState(true);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="strip" value={strip} onChange={setStrip} />
        <Segments name="first" options={FIRSTS} value={lead} onChange={setLead} />
        <DemoControlBoolean name="sublabel" value={sublabel} onChange={setSublabel} />
        <Segments name="size" options={SIZES} value={size} onChange={setSize} />
        <Segments name="align" options={ALIGNS} value={align} onChange={setAlign} />
        <DemoControlBoolean name="chats" value={chats} onChange={setChats} />
        <Segments name="unreadCount" options={UNREAD} value={unread} onChange={setUnread} />
        <Segments name="status" options={STATUSES} value={status} onChange={setStatus} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
        <DemoControlBoolean name="typing" value={typing} onChange={setTyping} />
        <DemoControlBoolean name="media" value={media} onChange={setMedia} />
        <DemoControlBoolean name="muted" value={muted} onChange={setMuted} />
        <DemoControlBoolean name="pinned" value={pinned} onChange={setPinned} />
      </div>
      <RNScreen screen fixed minHeight={720}>
        <ToolbarInsetProvider>
          <Chats first={{ unread, status, author, typing, media, muted, pinned }} strip={strip ? { lead, sublabel, size, align } : null} chats={chats} />
        </ToolbarInsetProvider>
      </RNScreen>
    </>
  );
});

/** The people over the list, as a photo app's stories: the reader's own picture with a "+", then rings unseen and seen. */
const PEOPLE: StripItem[] = [
  {
    key: 'me',
    label: 'Your story',
    name: 'Alex Morgan',
    imageUrl: PHOTO.alex,
    add: true,
  },
  {
    key: 'anna',
    label: 'Anna',
    name: 'Anna Berg',
    imageUrl: PHOTO.anna,
    seen: false,
  },
  { key: 'sam', label: 'Sam Rivera', imageUrl: PHOTO.sam, seen: false },
  { key: 'kai', label: 'Kai', name: 'Kai Tanaka', seen: false },
  {
    key: 'mia',
    label: 'Mia',
    name: 'Mia Chen',
    imageUrl: PHOTO.mia,
    seen: true,
  },
  {
    key: 'leo',
    label: 'Leo',
    name: 'Leo Park',
    imageUrl: PHOTO.leo,
    seen: true,
  },
];

/** The chats' screen, inside the preview's theme: the bar floats over the list, whose edge shows once it scrolls under. */
function Chats({ first, strip, chats }: { first: FirstRow; strip: StripLook | null; chats: boolean }) {
  const theme = useTheme();
  const android = theme.isAndroid;
  const inset = useToolbarInset();
  const [under, setUnder] = useState(false);
  // A press opens the chat in an app; here it shows on the row and goes no further
  const open = () => {};
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        scrollEventThrottle={16}
        onScroll={(event: { nativeEvent: { contentOffset: { y: number } } }) => setUnder(event.nativeEvent.contentOffset.y > 0)}
        contentContainerStyle={{ paddingTop: inset.top, paddingBottom: 24 }}
        scrollIndicatorInsets={{ top: inset.top }}
      >
        {strip ? <AvatarStrip items={stripItems(strip, open)} size={strip.size} align={strip.align} accessibilityLabel="Stories" /> : null}
        {chats ? (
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
              onPress={open}
            />
            <ConversationList.Item title="Mia Chen" imageUrl={PHOTO.mia} online message="See you at the station 🚉" time="9:12" status="read" onPress={open} />
            <ConversationList.Item title="Anna Berg" imageUrl={PHOTO.anna} online typing message="Did you get the photos?" time="9:05" unreadCount={1} onPress={open} />
            <ContextMenu>
              <ContextMenu.Trigger>
                <ConversationList.Item
                  title="Sam Rivera"
                  imageUrl={PHOTO.sam}
                  message="Did you see the photos from the lake? The water was so still in the morning that the hills stood twice"
                  time="8:57"
                  unreadCount={12}
                  onPress={open}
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
            <ConversationList.Item title="Climbing club" author="Leo" message="Who has the long rope?" time="8:30" unreadCount={1280} muted onPress={open} />
            <ConversationList.Item title="Nora Lind" imageUrl={PHOTO.nora} media={LAKE} message="Photo" time="8:12" onPress={open} />
            <ConversationList.Item title="Kai Tanaka" message="Running 10 minutes late, order me a flat white" time="8:02" status="sending" onPress={open} />
            <ConversationList.Item title="Ola Nowak" imageUrl={PHOTO.ola} message="Happy birthday! 🎉" time="Mon" status="sent" onPress={open} />
            <ConversationList.Item title="Leo Park" imageUrl={PHOTO.leo} message="Voice Message" time="Sun" onPress={open} />
            <ConversationList.Item title="Weekend plans with everyone from the old flat" author="You" message="Sticker 😂" time="12.05.26" status="failed" muted onPress={open} />
            <ConversationList.Item title="Saved Messages" avatar={<Avatar Icon={BookmarkSaved} color="primary" variant="gradient" />} time="11.05.26" onPress={open} />
          </ConversationList>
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

/** The strip's items: the reader's own picture with a "+", a tile with a symbol and a counter, or neither first; then the people, each with a second line if asked. */
function stripItems(look: StripLook, open: () => void): StripItem[] {
  const lead = look.lead === 'tile' ? [{ key: 'moments', label: 'Moments', icon: CameraPhoto, count: 3 }] : look.lead === 'own' ? PEOPLE.slice(0, 1) : [];
  const people = PEOPLE.slice(1).map((item, index) => (look.sublabel ? { ...item, sublabel: `${index + 1}d left` } : item));
  return [...lead, ...people].map((item) => ({ ...item, onPress: open }));
}
