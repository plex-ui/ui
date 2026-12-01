import { useState } from 'react';
import { ContextMenu, List, ListItem, Toolbar, ToolbarInsetProvider } from '@plexui/react-native';
import { Copy, RemoveTrash, Share } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { GroupChat } from './chatScreen';

/** What the menu opens from: a chat's message (the Message component, its menu built in) or a list's row. */
const ELEMENTS = ['message', 'row'] as const;
type MenuElement = (typeof ELEMENTS)[number];

const NOTES = [
  { id: 'groceries', title: 'Groceries', detail: 'Milk, eggs, bread' },
  { id: 'trip', title: 'Trip to Lisbon', detail: 'Flights on Friday' },
  { id: 'ideas', title: 'Gift ideas', detail: 'A book, a plant' },
  { id: 'books', title: 'Books to read', detail: 'Three on the list' },
];

/**
 * The notes of an app: a touch and hold on a note opens its menu (Copy, Share, Delete), the note lifted over the
 * dimmed screen on iOS as a card; a tap still opens the note. Delete takes the note off the list.
 */
function Notes() {
  const [notes, setNotes] = useState(NOTES);
  return (
    <View style={{ flex: 1 }}>
      <Toolbar>
        <Toolbar.Title>Notes</Toolbar.Title>
      </Toolbar>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
        <List>
          {notes.map((note) => (
            <ContextMenu key={note.id}>
              <ContextMenu.Trigger>
                <ListItem label={note.title} description={note.detail} onPress={() => {}} />
              </ContextMenu.Trigger>
              <ContextMenu.Content aria-label={note.title}>
                <ContextMenu.Item icon={<Copy />} onSelect={() => {}}>
                  Copy
                </ContextMenu.Item>
                <ContextMenu.Item icon={<Share />} onSelect={() => {}}>
                  Share
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item icon={<RemoveTrash />} danger onSelect={() => setNotes((rest) => rest.filter((other) => other.id !== note.id))}>
                  Delete
                </ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu>
          ))}
        </List>
      </ScrollView>
    </View>
  );
}

/**
 * One example with every setting: the menu from a message of the conversation pages' one chat (Message's group chat:
 * every message holds for the Message's own menu, its bar of reactions with the tail and the panel of every emoji),
 * or from a list's row.
 */
export const Overview = docsDemo(function Overview() {
  const [element, setElement] = useState<MenuElement>('message');
  // The bar of reactions over the lifted message (ContextMenu.Accessory), and its More opening into every emoji
  const [reactions, setReactions] = useState(true);
  const [emojiPanel, setEmojiPanel] = useState(true);
  const message = element === 'message';
  return (
    <>
      <RNScreen screen fixed grouped={!message} minHeight={720}>
        {message ? (
          <ToolbarInsetProvider>
            <GroupChat reactions={reactions} emojiPanel={emojiPanel} />
          </ToolbarInsetProvider>
        ) : (
          <Notes />
        )}
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="element" options={ELEMENTS} value={element} onChange={setElement} />
        {message ? <DemoControlBoolean name="reactions" value={reactions} onChange={setReactions} /> : null}
        {message && reactions ? <DemoControlBoolean name="emojiPanel" value={emojiPanel} onChange={setEmojiPanel} /> : null}
      </DemoControlsBottom>
    </>
  );
});
