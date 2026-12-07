'use client';

import { useState } from 'react';
import { controlsTableStyle, Segments } from './ButtonDemos';
import { Avatar } from '@plexui/ui/components/Avatar';
import { Button } from '@plexui/ui/components/Button';
import { Bell } from '@plexui/ui/components/Icon';
import { UnreadDot } from '@plexui/ui/components/UnreadDot';

const COMMENTS = [
  { name: 'Ada Lovelace', person: 0, text: 'The title wraps on a small phone.', unread: true },
  { name: 'Ben Ito', person: 1, text: 'This button reads as a link.', unread: true },
  { name: 'Chloé Martin', person: 2, text: 'The list lost its separators.', unread: false },
];

/** Comments, the new ones marked at their end, and a bar's button with the same mark */
export function UnreadDotOverviewDemo() {
  const [size, setSize] = useState<'sm' | 'md' | 'lg'>('md');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="size" options={['sm', 'md', 'lg'] as const} value={size} onChange={setSize} />
      </div>
      <div data-demo-stage className="flex-1 flex flex-col items-center justify-center gap-4 py-12 w-full">
        <Button color="secondary" variant="ghost" uniform size={size} dot aria-label="Comments, 2 new">
          <Bell />
        </Button>
        <ul className="m-0 flex w-72 list-none flex-col p-0">
          {COMMENTS.map((comment) => (
            <li key={comment.name} className="flex items-center gap-3 rounded-lg px-3 py-2">
              <Avatar size={28} name={comment.name} person={comment.person} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{comment.name}</span>
                <span className="truncate text-sm text-secondary">{comment.text}</span>
              </span>
              {comment.unread ? <UnreadDot size={size} aria-label="Unread" /> : null}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
