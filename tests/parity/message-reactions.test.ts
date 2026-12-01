import { describe, expect, it } from 'vitest';
import {
  formatReactionCount,
  messageReactionItems,
  messageReactionSummary,
  NO_MESSAGE_REACTIONS,
  setMessageReactions,
  toggleMessageReaction,
  type MessageReactions,
} from '../../packages/react-native/src/components/Message/reactions';

const HEART = '❤️';
const THUMB = '\u{1F44D}';
const FIRE = '\u{1F525}';

/** Sam's heart, as a message in a group keeps it. */
const SAM_HEART: MessageReactions = { results: [{ emoji: HEART, count: 1 }], recent: [{ emoji: HEART, peer: 'Sam' }] };

describe('the messenger reactions: one capsule per emoji', () => {
  it('joins a reaction already given: one capsule, one more, the reader first in it', () => {
    const next = toggleMessageReaction(SAM_HEART, HEART, 'You');
    expect(next.results).toEqual([{ emoji: HEART, count: 2, chosenOrder: 1 }]);
    expect(messageReactionItems(next)).toEqual([{ emoji: HEART, count: 2, selected: true, peers: ['You', 'Sam'] }]);
  });

  it('takes the reader’s own back on a second pick, leaving the others’', () => {
    const joined = toggleMessageReaction(SAM_HEART, HEART, 'You');
    expect(toggleMessageReaction(joined, HEART, 'You')).toEqual(SAM_HEART);
  });

  it('adds a new emoji at the end, and a second pick of the reader replaces the first (one each)', () => {
    const thumb = toggleMessageReaction(SAM_HEART, THUMB, 'You');
    expect(thumb.results.map((result) => result.emoji)).toEqual([HEART, THUMB]);
    const heart = toggleMessageReaction(thumb, HEART, 'You');
    expect(heart.results).toEqual([{ emoji: HEART, count: 2, chosenOrder: 2 }]);
    expect(heart.recent).toEqual([
      { emoji: HEART, peer: 'Sam' },
      { emoji: HEART, peer: 'You', mine: true },
    ]);
  });

  it('keeps up to `max` of the reader’s, dropping the oldest', () => {
    let reactions = NO_MESSAGE_REACTIONS;
    for (const emoji of [HEART, THUMB, FIRE, HEART]) reactions = toggleMessageReaction(reactions, emoji, 'You', { max: 3 });
    // The heart is taken back on its second pick
    expect(reactions.results.map((result) => result.emoji)).toEqual([THUMB, FIRE]);
    reactions = toggleMessageReaction(reactions, HEART, 'You', { max: 2 });
    expect(reactions.results.map((result) => result.emoji)).toEqual([FIRE, HEART]);
  });

  it('keeps who reacted last for three', () => {
    const many: MessageReactions = {
      results: [{ emoji: FIRE, count: 3 }],
      recent: ['Anna', 'Marco', 'Nora'].map((peer) => ({ emoji: FIRE, peer })),
    };
    const next = toggleMessageReaction(many, FIRE, 'You');
    expect(next.recent.map((peer) => peer.peer)).toEqual(['Marco', 'Nora', 'You']);
    expect(setMessageReactions(next, [], 'You')).toEqual({ results: [{ emoji: FIRE, count: 3 }], recent: many.recent.slice(1) });
  });

  it('keeps the reader\'s order as set, so the oldest goes next', () => {
    const two = setMessageReactions(NO_MESSAGE_REACTIONS, ['A', 'B'], 'You');
    const swapped = setMessageReactions(two, ['B', 'A'], 'You');
    // Past two, the oldest of the order given goes: B, not A
    expect(toggleMessageReaction(swapped, 'C', 'You', { max: 2 }).results.map((result) => result.emoji)).toEqual(['A', 'C']);
  });
});

describe('the capsules drawn', () => {
  it('shows pictures while the reactions are three at most, counts in every capsule past that', () => {
    const three: MessageReactions = {
      results: [{ emoji: THUMB, count: 2 }, { emoji: HEART, count: 1 }],
      recent: [{ emoji: THUMB, peer: 'Anna' }, { emoji: HEART, peer: 'Nora' }, { emoji: THUMB, peer: 'Marco' }],
    };
    expect(messageReactionItems(three).map((item) => item.peers)).toEqual([['Anna', 'Marco'], ['Nora']]);
    const four = toggleMessageReaction(three, HEART, 'You');
    expect(messageReactionItems(four)).toEqual([
      { emoji: THUMB, count: 2, selected: false, peers: null },
      { emoji: HEART, count: 2, selected: true, peers: null },
    ]);
  });

  it('orders by count without the reader’s own, the reader’s before an equal other’s', () => {
    const reactions: MessageReactions = {
      results: [{ emoji: HEART, count: 1 }, { emoji: FIRE, count: 5 }, { emoji: THUMB, count: 2, chosenOrder: 1 }],
      recent: [],
    };
    // The thumb counts 1 without the reader's: before the heart's 1, after the fire's 5
    expect(messageReactionItems(reactions).map((item) => item.emoji)).toEqual([FIRE, THUMB, HEART]);
  });

  it('draws both people of a one-to-one conversation, and no one in a channel', () => {
    const joined = toggleMessageReaction(SAM_HEART, HEART, 'You');
    expect(messageReactionItems(joined, { partner: 'Sam', me: 'You' })[0]!.peers).toEqual(['You', 'Sam']);
    expect(messageReactionItems(SAM_HEART, { channel: true })[0]!.peers).toBeNull();
  });

  it('sums the menu row and its pictures, each once', () => {
    const reactions: MessageReactions = {
      results: [{ emoji: FIRE, count: 7 }, { emoji: HEART, count: 2 }],
      recent: [{ emoji: FIRE, peer: 'Anna' }, { emoji: HEART, peer: 'Anna' }, { emoji: FIRE, peer: 'Nora' }],
    };
    expect(messageReactionSummary(reactions)).toEqual({ total: 9, peers: ['Anna', 'Nora'] });
  });

  it('shortens counts as the messenger: decimals cut, thousands’ in 102s', () => {
    expect([999, 1000, 1099, 1250, 12_400, 999_999, 3_456_789, 2_000_000_000].map(formatReactionCount)).toEqual([
      '999',
      '1K',
      '1K',
      '1.2K',
      '12.3K',
      '999.9K',
      '3.4M',
      '2T',
    ]);
  });
});
