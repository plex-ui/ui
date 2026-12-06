'use client';

import { useState } from 'react';
import { Chats } from '@plexui/ui/components/Icon';
import { InputGroup } from '@plexui/ui/components/InputGroup';
import { MentionList } from '@plexui/ui/components/MentionList';

/** The people a comment can mention, each in their own hue. */
export const MENTION_PEOPLE = [
  { id: 'ada', label: 'Ada Lovelace', description: 'Design', avatar: { person: 'ada' } },
  { id: 'ben', label: 'Ben Ito', description: 'Engineering', avatar: { person: 'ben' } },
  { id: 'chloe', label: 'Chloé Martin', description: 'Product', avatar: { person: 'chloe' } },
  { id: 'dev', label: 'Dev Patel', description: 'Research', avatar: { person: 'dev' } },
  { id: 'eli', label: 'Eli Novak', description: 'Engineering', avatar: { person: 'eli' } },
];

/** The channels a comment can link, after #. */
export const MENTION_CHANNELS = [
  { id: 'design', label: 'design', description: 'Reviews and critiques' },
  { id: 'launch', label: 'launch', description: 'The release on Friday' },
  { id: 'research', label: 'research', description: 'Interviews and notes' },
];

/**
 * The Overview: a comment field that lists the people after @ and the channels after #, under the caret, the field
 * keeping the focus.
 */
export function MentionListOverviewDemo() {
  const [text, setText] = useState('Looks good, ');
  const channels = MENTION_CHANNELS.map((channel) => ({ ...channel, start: <Chats /> }));

  return (
    <div data-demo-stage className="flex-1 flex items-start justify-center py-12 w-full">
      <MentionList items={MENTION_PEOPLE}>
        <MentionList trigger="#" items={channels} aria-label="Channels">
          <InputGroup className="w-full max-w-96">
            <InputGroup.Textarea aria-label="Comment" rows={3} value={text} onChange={(event) => setText(event.target.value)} placeholder="Type @ to mention, # for a channel" />
          </InputGroup>
        </MentionList>
      </MentionList>
    </div>
  );
}
