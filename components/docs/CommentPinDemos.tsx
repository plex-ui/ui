'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { Avatar, AvatarGroup } from '@plexui/ui/components/Avatar';
import { Button } from '@plexui/ui/components/Button';
import { CommentPin, CommentPinLeader, commentPinCursor, type CommentPinTone } from '@plexui/ui/components/CommentPin';

type Thread = { id: string; x: number; y: number; tone: CommentPinTone; people: string[]; time: string; text: string; replies: number };
type Spot = { x: number; y: number };

/** Three threads on a phone's screen: one new to the reader at its top, one read at its right edge, one resolved */
const THREADS: Thread[] = [
  { id: 'title', x: 0.3, y: 0.04, tone: 'new', people: ['Ada Lovelace', 'Ben Ito', 'Chloé Martin', 'Dev Patel'], time: '2m', text: 'The title wraps on a small phone. Could it take a step down before it wraps, as the settings screen does?', replies: 3 },
  { id: 'button', x: 0.94, y: 0.5, tone: 'read', people: ['Ben Ito'], time: '1h', text: 'This button reads as a link.', replies: 0 },
  { id: 'list', x: 0.42, y: 0.78, tone: 'resolved', people: ['Chloé Martin', 'Ada Lovelace'], time: 'Yesterday', text: 'The list lost its separators. Fixed in the last build.', replies: 1 },
];

/** The screen's measure, and the room between it and the thread beside it */
const SCREEN = { width: 240, height: 420 };
const GAP = 24;

/** A thread's people in its pin: two, then how many more */
function People({ people, most }: { people: string[]; most?: number }) {
  const shown = most ? people.slice(0, most) : people;
  const more = people.length - shown.length;
  return (
    <AvatarGroup size="2xs">
      {shown.map((person) => (
        <Avatar key={person} name={person} person={person} />
      ))}
      {more > 0 ? <Avatar overflowCount={more} /> : null}
    </AvatarGroup>
  );
}

/** A phone's screen in comment mode: its pins, a press on an empty spot leaving a new one, the open thread beside it */
export function CommentPinOverviewDemo() {
  const [open, setOpen] = useState<string | null>('title');
  const [draft, setDraft] = useState<Spot | null>(null);
  const [cursor, setCursor] = useState<string>();
  const chosen = open === 'draft' ? draft : THREADS.find((thread) => thread.id === open);
  const thread = THREADS.find((one) => one.id === open);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(null);
      setDraft(null);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  const leave = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setDraft({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
    setOpen('draft');
  };

  return (
    <div className="flex w-full justify-center overflow-x-auto py-6">
      <div className="relative shrink-0" style={{ width: SCREEN.width + GAP + 224 }}>
        <div
          className="relative"
          style={{ width: SCREEN.width, height: SCREEN.height, cursor }}
          onPointerEnter={(event) => setCursor(commentPinCursor(event.currentTarget))}
          onClick={leave}
        >
          {/* The screen: its bar, a title, a button and a list */}
          <div className="absolute inset-0 flex flex-col gap-3 overflow-hidden rounded-[28px] border border-default bg-[var(--color-surface)] p-4 pt-10" aria-hidden="true">
            <div className="h-6 w-3/4 rounded-md bg-[var(--color-background-secondary-soft)]" />
            <div className="h-3 w-1/2 rounded-sm bg-[var(--color-background-secondary-soft-alpha)]" />
            <div className="mt-auto ml-auto h-9 w-24 rounded-full bg-[var(--color-background-secondary-soft)]" style={{ marginTop: 120 }} />
            <div className="mt-4 flex flex-col gap-2">
              {[0, 1, 2].map((row) => (
                <div key={row} className="h-8 rounded-md bg-[var(--color-background-secondary-soft-alpha)]" />
              ))}
            </div>
          </div>
          {chosen ? <CommentPinLeader x={chosen.x} y={chosen.y} side="right" overhang={GAP} /> : null}
          {THREADS.map((one) => (
            <CommentPin
              key={one.id}
              x={one.x}
              y={one.y}
              tone={one.tone}
              selected={open === one.id}
              dimmed={open != null && open !== one.id}
              aria-label={`Comment by ${one.people[0]}: ${one.text}`}
              card={{
                people: <People people={one.people} />,
                author: one.people[0],
                time: one.time,
                text: one.text,
                replies: one.replies ? (one.replies === 1 ? '1 reply' : `${one.replies} replies`) : undefined,
              }}
              onClick={(event) => {
                // A pin opens its thread; it is not a new spot
                event.stopPropagation();
                setDraft(null);
                setOpen(open === one.id ? null : one.id);
              }}
            >
              <People people={one.people} most={2} />
            </CommentPin>
          ))}
          {draft ? <CommentPin x={draft.x} y={draft.y} tone="new" selected={open === 'draft'} aria-label="The new comment's spot" /> : null}
        </div>
        {/* The open thread beside the screen, its head at the pin's height */}
        {chosen ? (
          <div
            className="absolute flex w-56 -translate-y-5 flex-col gap-2 rounded-xl border border-default bg-[var(--color-surface)] p-3 text-sm shadow-md"
            style={{ left: SCREEN.width + GAP, top: chosen.y * SCREEN.height }}
          >
            {thread ? (
              <>
                <div className="flex items-center gap-2">
                  <Avatar size="2xs" name={thread.people[0]} person={thread.people[0]} />
                  <span className="font-semibold">{thread.people[0]}</span>
                  <span className="text-secondary">{thread.time}</span>
                </div>
                <p className="m-0">{thread.text}</p>
              </>
            ) : (
              <p className="m-0 text-secondary">A new comment, here</p>
            )}
            <Button
              color="secondary"
              variant="soft"
              size="sm"
              className="self-end"
              onClick={() => {
                setOpen(null);
                setDraft(null);
              }}
            >
              Close
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
