import { useState } from 'react';
import { Avatar, AvatarGroup, CommentPin, Text, useTheme } from '@plexui/react-native';
import { View } from 'react-native';
import { RNScreen, docsDemo } from '../RNScreen';

type Thread = { id: string; x: number; y: number; tone: 'new' | 'read' | 'resolved'; people: string[]; time: string; text: string; replies: number };

/** Three threads on a screen: one new to the reader at its top, one read at its right edge, one resolved */
const THREADS: Thread[] = [
  { id: 'title', x: 0.3, y: 0.06, tone: 'new', people: ['Ada Lovelace', 'Ben Ito', 'Chloé Martin', 'Dev Patel'], time: '2m', text: 'The title wraps on a small phone. Could it take a step down before it wraps?', replies: 3 },
  { id: 'button', x: 0.94, y: 0.5, tone: 'read', people: ['Ben Ito'], time: '1h', text: 'This button reads as a link.', replies: 0 },
  { id: 'list', x: 0.42, y: 0.8, tone: 'resolved', people: ['Chloé Martin', 'Ada Lovelace'], time: 'Yesterday', text: 'The list lost its separators. Fixed in the last build.', replies: 1 },
];

/** A thread's people in its pin: two, then how many more */
function People({ people, most }: { people: string[]; most?: number }) {
  const shown = most ? people.slice(0, most) : people;
  const more = people.length - shown.length;
  return (
    <AvatarGroup size={24}>
      {shown.map((person) => (
        <Avatar key={person} name={person} person={person} />
      ))}
      {more > 0 ? <Avatar overflowCount={more} /> : null}
    </AvatarGroup>
  );
}

/** A screen under review: its pins, a press opening a thread (its ring, the others faded), a pointer opening a card */
export const Overview = docsDemo(function Overview() {
  const theme = useTheme();
  const [open, setOpen] = useState<string | null>('title');
  const thread = THREADS.find((one) => one.id === open);
  return (
    <RNScreen screen minHeight={560}>
      <View style={{ flex: 1, padding: 16, gap: 16, backgroundColor: theme.colors.groupedBackground }}>
        {/* The screen the comments are on */}
        <View style={{ flex: 1, borderRadius: 24, backgroundColor: theme.colors.surface, padding: 16, paddingTop: 40, gap: 12 }}>
          <View style={{ height: 24, width: '75%', borderRadius: 6, backgroundColor: theme.colors.surfaceSecondary }} />
          <View style={{ height: 12, width: '50%', borderRadius: 4, backgroundColor: theme.colors.surfaceSecondary }} />
          <View style={{ height: 36, width: 96, borderRadius: 18, alignSelf: 'flex-end', marginTop: 96, backgroundColor: theme.colors.surfaceSecondary }} />
          {THREADS.map((one) => (
            <CommentPin
              key={one.id}
              x={one.x}
              y={one.y}
              tone={one.tone}
              selected={open === one.id}
              dimmed={open != null && open !== one.id}
              accessibilityLabel={`Comment by ${one.people[0]}: ${one.text}`}
              card={{
                people: <People people={one.people} />,
                author: one.people[0],
                time: one.time,
                text: one.text,
                replies: one.replies ? (one.replies === 1 ? '1 reply' : `${one.replies} replies`) : undefined,
              }}
              onPress={() => setOpen(open === one.id ? null : one.id)}
            >
              <People people={one.people} most={2} />
            </CommentPin>
          ))}
        </View>
        {/* The open thread under the screen */}
        <View style={{ minHeight: 72, borderRadius: 16, padding: 12, gap: 4, backgroundColor: theme.colors.surface }}>
          {thread ? (
            <>
              <Text size="sm" weight="semibold">{`${thread.people[0]} · ${thread.time}`}</Text>
              <Text size="sm">{thread.text}</Text>
            </>
          ) : (
            <Text size="sm" color="secondary">
              Press a pin to open its thread
            </Text>
          )}
        </View>
      </View>
    </RNScreen>
  );
});
