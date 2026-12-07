export type Reaction = { emoji: string; people: string[] };

/** A message's reactions as it opens: one's own among the first */
export const START_REACTIONS: Reaction[] = [
  { emoji: '👍', people: ['Ada', 'Ben', 'You'] },
  { emoji: '🔥', people: ['Chloé'] },
  { emoji: '🎉', people: Array.from({ length: 12 }, (_, at) => `Guest ${at + 1}`) },
];

/** What the add gives, in turn */
export const MORE_REACTIONS = ['👀', '❤️', '😂', '🙏'];
