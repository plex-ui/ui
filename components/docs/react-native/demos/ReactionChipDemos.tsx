import { useState } from 'react';
import { ReactionChip, Text, useTheme } from '@plexui/react-native';
import { View } from 'react-native';
import { RNScreen, docsDemo } from '../RNScreen';
import { MORE_REACTIONS, START_REACTIONS, type Reaction } from './reactionChipData';

const ME = 'You';

/** A message's reactions: a press gives one's own or takes it back, a long press shows who gave it, the add gives another */
export const Overview = docsDemo(function Overview() {
  const theme = useTheme();
  const [reactions, setReactions] = useState<Reaction[]>(START_REACTIONS);
  const toggle = (emoji: string, pressed: boolean) =>
    setReactions((all) => {
      const has = all.some((one) => one.emoji === emoji);
      const next = has ? all : [...all, { emoji, people: [] }];
      return next
        .map((one) => (one.emoji !== emoji ? one : { ...one, people: pressed ? [...one.people.filter((person) => person !== ME), ME] : one.people.filter((person) => person !== ME) }))
        .filter((one) => one.people.length > 0);
    });
  const unused = MORE_REACTIONS.find((emoji) => !reactions.some((one) => one.emoji === emoji));
  return (
    <RNScreen minHeight={240}>
      <View style={{ padding: 16, gap: 12 }}>
        <View style={{ alignSelf: 'flex-start', maxWidth: '85%', padding: 12, borderRadius: 18, backgroundColor: theme.colors.surfaceSecondary }}>
          <Text>The new build is up. Anything look off?</Text>
        </View>
        <ReactionChip.Group>
          {reactions.map((reaction) => (
            <ReactionChip
              key={reaction.emoji}
              emoji={reaction.emoji}
              count={reaction.people.length}
              pressed={reaction.people.includes(ME)}
              people={reaction.people}
              onPressedChange={(pressed: boolean) => toggle(reaction.emoji, pressed)}
            />
          ))}
          {unused ? <ReactionChip.Add onPress={() => toggle(unused, true)} /> : null}
        </ReactionChip.Group>
      </View>
    </RNScreen>
  );
});
