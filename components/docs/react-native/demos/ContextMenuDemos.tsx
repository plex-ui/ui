import { useState } from "react";
import {
  ContextMenu,
  List,
  ListItem,
  Text,
  Toolbar,
  useTheme,
} from "@plexui/react-native";
import { Copy, Reply, RemoveTrash, Share } from "@plexui/react-native/icons";
import { Pressable, ScrollView, View } from "react-native";
import { RNScreen, docsDemo } from "../RNScreen";
import data from "./emoji-groups.json";

type Emoji = { symbol: string; name: string; group: string };

/** Sample data: Unicode's emoji in Unicode's groups (an app brings its own, with keywords). */
const GROUPS = (data as { group: string }[]).map(({ group }) => ({
  id: group,
  label: group,
}));
const EMOJIS: Emoji[] = (
  data as { group: string; emojis: [string, string][] }[]
).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group })),
);

const NOTES = [
  { id: "groceries", title: "Groceries", detail: "Milk, eggs, bread" },
  { id: "trip", title: "Trip to Lisbon", detail: "Flights on Friday" },
  { id: "ideas", title: "Gift ideas", detail: "A book, a plant" },
  { id: "books", title: "Books to read", detail: "Three on the list" },
];

/**
 * The notes of an app: a touch and hold on a note opens its menu (Copy, Share, Delete), the note lifted over the
 * dimmed screen on iOS; a tap still opens the note. Delete takes the note off the list.
 */
export const Overview = docsDemo(function Overview() {
  const [notes, setNotes] = useState(NOTES);
  return (
    <RNScreen screen grouped minHeight={520}>
      <View style={{ flex: 1 }}>
        <Toolbar>
          <Toolbar.Title>Notes</Toolbar.Title>
        </Toolbar>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
          <List>
            {notes.map((note) => (
              <ContextMenu key={note.id}>
                <ContextMenu.Trigger>
                  <ListItem
                    label={note.title}
                    description={note.detail}
                    onPress={() => {}}
                  />
                </ContextMenu.Trigger>
                <ContextMenu.Content aria-label={note.title}>
                  <ContextMenu.Item icon={<Copy />} onSelect={() => {}}>
                    Copy
                  </ContextMenu.Item>
                  <ContextMenu.Item icon={<Share />} onSelect={() => {}}>
                    Share
                  </ContextMenu.Item>
                  <ContextMenu.Separator />
                  <ContextMenu.Item
                    icon={<RemoveTrash />}
                    danger
                    onSelect={() =>
                      setNotes((rest) =>
                        rest.filter((item) => item.id !== note.id),
                      )
                    }
                  >
                    Delete
                  </ContextMenu.Item>
                </ContextMenu.Content>
              </ContextMenu>
            ))}
          </List>
        </ScrollView>
      </View>
    </RNScreen>
  );
});

const MESSAGES = [
  { id: "m1", mine: false, text: "Are we still on for Friday?" },
  { id: "m2", mine: true, text: "Yes, 7 at the usual place" },
  { id: "m3", mine: false, text: "Great, see you there" },
];

/**
 * A chat: a touch and hold on a bubble opens its menu. The bubble draws its own shape, so it lifts as it is
 * (`shape="element"`, `radius={18}`): no card behind it on iOS, the dimming cut at its corners on Android.
 */
export const OwnShape = docsDemo(function OwnShape() {
  return (
    <RNScreen screen minHeight={420}>
      <Chat />
    </RNScreen>
  );
});

const REACTIONS = [
  ["\u2764\uFE0F", "Heart"],
  ["\u{1F44D}", "Thumbs Up"],
  ["\u{1F44E}", "Thumbs Down"],
  ["\u{1F602}", "Ha Ha"],
  ["\u203C\uFE0F", "Exclamation Marks"],
  ["\u2753", "Question Mark"],
] as const;

/**
 * A chat with reactions: a touch and hold lifts the bubble between a bar of reactions over it
 * (`ContextMenu.Accessory`) and its menu under it, as Tapback in Messages. A reaction marks the bubble and closes
 * the menu; the one chosen is marked in the bar the next time. The bar's chevron opens it into a panel of every emoji
 * (`ContextMenu.AccessoryEmojiPanel`), the menu going: a pick reacts and joins the recent ones, first in the panel.
 */
export const Accessory = docsDemo(function Accessory() {
  return (
    <RNScreen screen minHeight={480}>
      <Chat reactions />
    </RNScreen>
  );
});

/** Under RNScreen's ThemeProvider, so the bubbles take the preview's theme. */
function Chat({ reactions = false }: { reactions?: boolean }) {
  const theme = useTheme();
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [recents, setRecents] = useState<string[]>(
    REACTIONS.map(([emoji]) => emoji),
  );
  return (
    // With reactions a run leaves room over each bubble for its reaction on the corner
    <View
      style={{
        flex: 1,
        padding: 16,
        gap: reactions ? 20 : 8,
        justifyContent: "center",
      }}
    >
      {MESSAGES.map((message) => (
        <View
          key={message.id}
          style={{ alignItems: message.mine ? "flex-end" : "flex-start" }}
        >
          {/* Hugs the bubble, so the reaction stands on its corner */}
          <View>
            <ContextMenu>
              <ContextMenu.Trigger radius={18} shape="element">
                <Pressable
                  onLongPress={() => {}}
                  style={{
                    maxWidth: 260,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderRadius: 18,
                    backgroundColor: message.mine
                      ? theme.color(
                          "--color-background-accent-solid",
                          theme.colors.accent,
                        )
                      : theme.color(
                          "--input-soft-background-color",
                          theme.colors.surfaceSecondary,
                        ),
                  }}
                >
                  <Text
                    style={{
                      color: message.mine
                        ? theme.color("--color-text-accent-solid", "#fff")
                        : theme.colors.text,
                    }}
                  >
                    {message.text}
                  </Text>
                </Pressable>
              </ContextMenu.Trigger>
              {reactions ? (
                <ContextMenu.Accessory accessibilityLabel="Reactions">
                  {REACTIONS.map(([emoji, name]) => (
                    <ContextMenu.AccessoryItem
                      key={name}
                      accessibilityLabel={name}
                      selected={chosen[message.id] === emoji}
                      onPress={() =>
                        setChosen((all) => ({
                          ...all,
                          [message.id]: all[message.id] === emoji ? "" : emoji,
                        }))
                      }
                    >
                      {emoji}
                    </ContextMenu.AccessoryItem>
                  ))}
                  <ContextMenu.AccessoryItem
                    more
                    accessibilityLabel="More Reactions"
                  />
                  <ContextMenu.AccessoryEmojiPanel
                    emojis={EMOJIS}
                    groups={GROUPS}
                    recents={recents}
                    onSelect={(emoji: Emoji) => {
                      setChosen((all) => ({ ...all, [message.id]: emoji.symbol }));
                      setRecents((was) =>
                        [
                          emoji.symbol,
                          ...was.filter((symbol) => symbol !== emoji.symbol),
                        ].slice(0, 24),
                      );
                    }}
                  />
                </ContextMenu.Accessory>
              ) : null}
              <ContextMenu.Content aria-label="Message">
                <ContextMenu.Item icon={<Reply />} onSelect={() => {}}>
                  Reply
                </ContextMenu.Item>
                <ContextMenu.Item icon={<Copy />} onSelect={() => {}}>
                  Copy
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item
                  icon={<RemoveTrash />}
                  danger
                  onSelect={() => {}}
                >
                  Delete
                </ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu>
            {chosen[message.id] ? (
              // The reaction on the bubble's top corner, away from its side, as Tapback: no room of its own
              <View
                accessibilityLabel={`Reacted ${EMOJIS.find((emoji) => emoji.symbol === chosen[message.id])?.name ?? REACTIONS.find(([emoji]) => emoji === chosen[message.id])?.[1] ?? ""}`}
                accessible
                style={{
                  position: "absolute",
                  top: -14,
                  ...(message.mine ? { left: -10 } : { right: -10 }),
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.color(
                    "--input-soft-background-color",
                    theme.colors.surfaceSecondary,
                  ),
                  borderWidth: 2,
                  borderColor: theme.colors.background,
                }}
              >
                <Text style={{ fontSize: 14, lineHeight: 18 }}>
                  {chosen[message.id]}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}
