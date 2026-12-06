'use client';

import { useState } from 'react';
import { controlsTableStyle, Segments } from './ButtonDemos';
import { Button } from '@plexui/ui/components/Button';
import { Popover } from '@plexui/ui/components/Popover';
import { ReactionChip } from '@plexui/ui/components/ReactionChip';

type ReactionChipSize = '3xs' | '2xs' | 'xs' | 'sm';
type Reaction = { emoji: string; people: string[] };

/** The reader, among the people of a reaction once they gave it. */
const ME = 'You';
const START: Reaction[] = [
  { emoji: '🔥', people: ['Ada Lovelace', ME] },
  { emoji: '👀', people: ['Ben Ito', 'Chloé Martin', 'Dev Patel'] },
  { emoji: '🎉', people: ['Ada Lovelace'] },
];
/** The quick reactions the add offers, before an app's full emoji picker. */
const QUICK = [
  { emoji: '👍', name: 'Thumbs up' },
  { emoji: '❤️', name: 'Heart' },
  { emoji: '😂', name: 'Laughing' },
  { emoji: '🔥', name: 'Fire' },
  { emoji: '🎉', name: 'Party' },
  { emoji: '👀', name: 'Eyes' },
];

/** One's own reaction added to an emoji or taken back from it: a reaction no one gives any more goes. */
const toggle = (reactions: Reaction[], emoji: string, pressed: boolean): Reaction[] => {
  const known = reactions.some((reaction) => reaction.emoji === emoji);
  const next = known ? reactions : [...reactions, { emoji, people: [] }];
  return next
    .map((reaction) =>
      reaction.emoji !== emoji
        ? reaction
        : { ...reaction, people: pressed ? [...reaction.people.filter((person) => person !== ME), ME] : reaction.people.filter((person) => person !== ME) },
    )
    .filter((reaction) => reaction.people.length > 0);
};

/**
 * The Overview: a message's reactions as a design tool's thread draws them, a press on a chip adding one's own or
 * taking it back, the add offering the quick reactions in a popover, in each size.
 */
export function ReactionChipOverviewDemo() {
  const [size, setSize] = useState<ReactionChipSize>('2xs');
  const [reactions, setReactions] = useState(START);
  const [picking, setPicking] = useState(false);

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="size" options={['3xs', '2xs', 'xs', 'sm'] as const} value={size} onChange={setSize} />
      </div>
      <div data-demo-stage className="flex-1 flex items-center justify-center py-12 w-full">
        <ReactionChip.Group size={size} className="max-w-80">
          {reactions.map((reaction) => (
            <ReactionChip
              key={reaction.emoji}
              emoji={reaction.emoji}
              count={reaction.people.length}
              pressed={reaction.people.includes(ME)}
              people={reaction.people}
              onPressedChange={(pressed) => setReactions((list) => toggle(list, reaction.emoji, pressed))}
            />
          ))}
          <Popover open={picking} onOpenChange={setPicking}>
            <Popover.Trigger>
              <ReactionChip.Add />
            </Popover.Trigger>
            <Popover.Content side="bottom" align="start" minWidth="auto">
              <div className="flex gap-1 p-1.5">
                {QUICK.map((quick) => (
                  <Button
                    key={quick.emoji}
                    color="secondary"
                    variant="ghost"
                    size="sm"
                    uniform
                    aria-label={quick.name}
                    onClick={() => {
                      setReactions((list) => toggle(list, quick.emoji, true));
                      setPicking(false);
                    }}
                  >
                    <span aria-hidden>{quick.emoji}</span>
                  </Button>
                ))}
              </div>
            </Popover.Content>
          </Popover>
        </ReactionChip.Group>
      </div>
    </>
  );
}
