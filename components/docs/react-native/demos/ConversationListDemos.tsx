import { useState, type ReactNode } from 'react';
import { AvatarStrip, Button, ContextMenu, ConversationList, IconButton, Text, Toolbar, ToolbarInsetProvider, useTheme, useToolbarInset } from '@plexui/react-native';
import { CameraPhoto, ComposeEditSquare, ImageSquare, Pin, RemoveTrash, Search, SoundOffSpeaker } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';

const UNREAD = ['none', '3', '1280'] as const;
const STATUSES = ['none', 'sending', 'sent', 'read', 'failed'] as const;
const FIRSTS = ['own', 'tile', 'none'] as const;
const COUNTS = ['4', '9'] as const;

/** An item of AvatarStrip (its type, AvatarStripItem, is untyped in the docs' bundle) */
type StripItem = { key: string; label: string; [prop: string]: unknown };

/** The first row's settings, every one of them a prop of ConversationList.Item */
type FirstRow = {
  unread: (typeof UNREAD)[number];
  status: (typeof STATUSES)[number];
  author: boolean;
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
  const [muted, setMuted] = useState(false);
  const [pinned, setPinned] = useState(true);
  const [strip, setStrip] = useState(true);
  return (
    <>
      <RNScreen screen fixed minHeight={720}>
        <ToolbarInsetProvider>
          <Chats first={{ unread, status, author, muted, pinned }} strip={strip} />
        </ToolbarInsetProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="unreadCount" options={UNREAD} value={unread} onChange={setUnread} />
        <Segments name="status" options={STATUSES} value={status} onChange={setStatus} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
        <DemoControlBoolean name="muted" value={muted} onChange={setMuted} />
        <DemoControlBoolean name="pinned" value={pinned} onChange={setPinned} />
        <DemoControlBoolean name="strip" value={strip} onChange={setStrip} />
      </DemoControlsBottom>
    </>
  );
});

/** The people over the list, as the messenger's stories: the reader's own picture with a "+", then rings unseen and seen. */
const PEOPLE: StripItem[] = [
  { key: 'me', label: 'My story', name: 'Alex Morgan', add: true },
  { key: 'anna', label: 'Anna', name: 'Anna Berg', seen: false },
  { key: 'sam', label: 'Sam Rivera', seen: false },
  { key: 'kai', label: 'Kai', seen: false },
  { key: 'mia', label: 'Mia', name: 'Mia Chen', seen: true },
  { key: 'leo', label: 'Leo', seen: true },
];

/** The chats' screen, inside the preview's theme: the bar floats over the list, whose edge shows once it scrolls under. */
function Chats({ first, strip }: { first: FirstRow; strip: boolean }) {
  const theme = useTheme();
  const android = theme.isAndroid;
  const inset = useToolbarInset();
  const [under, setUnder] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const open = (name: string) => () => setOpened(name);
  const secondary = android ? theme.material.onSurfaceVariant : theme.colors.labelSecondary;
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
            message="The cabin is booked for Saturday, bring warm socks"
            time="9:41"
            unreadCount={first.unread === 'none' ? undefined : Number(first.unread)}
            status={first.status === 'none' ? undefined : first.status}
            muted={first.muted}
            pinned={first.pinned}
            onPress={open('Lake trip')}
          />
          <ContextMenu>
            <ContextMenu.Trigger>
              <ConversationList.Item
                title="Sam Rivera"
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
          <ConversationList.Item title="Mia Chen" message="See you at the station 🚉" time="9:12" status="read" onPress={open('Mia Chen')} />
          <ConversationList.Item title="Climbing club" author="Leo" message="Who has the long rope?" time="8:30" unreadCount={1280} muted onPress={open('Climbing club')} />
          <ConversationList.Item title="Kai" message="Sending the tickets now" time="8:02" status="sending" onPress={open('Kai')} />
          <ConversationList.Item
            title="Nora"
            message={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <ImageSquare size={android ? 16 : 17} color={secondary} />
                <Text style={{ fontSize: android ? 14 : 15, lineHeight: android ? 20 : 19, color: secondary }} numberOfLines={1}>
                  Photo
                </Text>
              </View>
            }
            time="Sun"
            onPress={open('Nora')}
          />
          <ConversationList.Item title="Ola" message="On my way" time="Mon" status="sent" onPress={open('Ola')} />
          <ConversationList.Item title="Weekend plans with everyone from the old flat" message="The draft is attached" time="12.05.26" status="failed" onPress={open('Weekend plans')} />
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
 * The strip alone: the first item a tile with a symbol and a counter, the reader's own picture with a "+", or none; a
 * second line under the names; few items spread over the width on iOS, more scroll sideways.
 */
export const Strip = docsDemo(function Strip() {
  const [firstItem, setFirstItem] = useState<(typeof FIRSTS)[number]>('own');
  const [sublabel, setSublabel] = useState(false);
  const [count, setCount] = useState<(typeof COUNTS)[number]>('4');
  const [pressed, setPressed] = useState<string | null>(null);
  const names = ['Anna', 'Sam Rivera', 'Mia', 'Leo', 'Kai', 'Nora', 'Ola', 'Marco', 'Lena'].slice(0, Number(count) - (firstItem === 'none' ? 0 : 1));
  const lead: StripItem[] =
    firstItem === 'tile' ? [{ key: 'moments', label: 'Moments', icon: CameraPhoto, count: 3 }] : firstItem === 'own' ? [{ key: 'me', label: 'My story', name: 'Alex Morgan', add: true }] : [];
  const items: StripItem[] = [
    ...lead,
    ...names.map((name, index) => ({ key: name, label: name, sublabel: sublabel ? `${index + 1}d left` : undefined, seen: index >= 2 })),
  ].map((item) => ({ ...item, onPress: () => setPressed(item.label) }));
  return (
    <>
      <RNScreen screen minHeight={280}>
        <StripFrame pressed={pressed}>
          <AvatarStrip items={items} accessibilityLabel="Stories" />
        </StripFrame>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="first" options={FIRSTS} value={firstItem} onChange={setFirstItem} />
        <DemoControlBoolean name="sublabel" value={sublabel} onChange={setSublabel} />
        <Segments name="items" options={COUNTS} value={count} onChange={setCount} />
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
