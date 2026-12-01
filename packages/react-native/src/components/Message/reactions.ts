/**
 * A message's reactions kept as the messenger keeps them (its open-source code's reactions attribute): each emoji
 * given, with how many gave it and, for the reader's own, the order they chose it in; and who reacted last, three at
 * most, the newest at the end, the reader's marked `mine`. One capsule per emoji: a reaction someone has given already
 * is joined, not drawn again.
 */
export type MessageReactionCount = {
  emoji: string
  count: number
  /** Set when the reader gave it: the order they chose it in (their latest has the highest). */
  chosenOrder?: number
}
export type MessageReactionPeer = { emoji: string; peer: string; mine?: boolean }
export type MessageReactions = { results: readonly MessageReactionCount[]; recent: readonly MessageReactionPeer[] }

/**
 * The messenger's limits: who reacted last is kept for three, and a reader gives one reaction to a message (its
 * subscribers more, `max`).
 */
export const MESSAGE_REACTIONS = { recent: 3, max: 1 } as const

/**
 * The reactions a messenger's panel offers after the bar's own and those used lately, in its order: its usual set, the
 * most given first. The panel's first rows, with no heading (`ContextMenu.AccessoryEmojiPanel`'s `recents`), are the
 * bar's, the reader's recent ones and then these, at most six rows of eight.
 */
export const POPULAR_REACTIONS: readonly string[] = [
  "\u{1F44D}", "\u{1F601}", "\u{1F525}", "\u2764\uFE0F\u200D\u{1F525}", "\u{1F92F}", "\u{1F622}", "\u{1F60D}", "\u{1F4AF}",
  "\u2764\uFE0F", "\u{1F631}", "\u{1F44E}", "\u{1F970}", "\u{1F44F}", "\u{1F914}", "\u{1F92C}", "\u{1F389}",
  "\u{1F929}", "\u{1F92E}", "\u{1F4A9}", "\u{1F64F}", "\u{1F44C}", "\u{1F54A}\uFE0F", "\u{1F921}", "\u{1F971}",
  "\u{1F974}", "\u{1F433}", "\u{1F31A}", "\u{1F32D}", "\u{1F923}", "\u26A1", "\u{1F34C}", "\u{1F3C6}",
  "\u{1F494}", "\u{1F928}", "\u{1F610}", "\u{1F353}", "\u{1F37E}", "\u{1F48B}", "\u{1F608}", "\u{1F634}",
  "\u{1F62D}", "\u{1F913}", "\u{1F47B}", "\u{1F440}", "\u{1F383}", "\u{1F648}", "\u{1F607}", "\u{1F628}",
  "\u{1F91D}", "\u270D", "\u{1F917}", "\u{1F385}", "\u{1F384}", "\u2603\uFE0F", "\u{1F485}", "\u{1F92A}",
  "\u{1F5FF}", "\u{1F192}", "\u{1F498}", "\u{1F649}", "\u{1F984}", "\u{1F618}", "\u{1F48A}", "\u{1F64A}",
  "\u{1F60E}", "\u{1F47E}", "\u{1F937}", "\u{1F621}",
]

/** No reactions. */
export const NO_MESSAGE_REACTIONS: MessageReactions = { results: [], recent: [] }

/**
 * The reader picks `emoji`, from the reactions bar or a capsule, as the messenger's code does it: their own is taken
 * back; any other is theirs, joining the capsule of that emoji (its count one more) or a new one at the end; past
 * `max` of theirs (1) the oldest goes, so a second reaction replaces the first.
 */
export function toggleMessageReaction(reactions: MessageReactions, emoji: string, me: string, options: { max?: number } = {}): MessageReactions {
  const max = Math.max(1, options.max ?? MESSAGE_REACTIONS.max)
  const chosen = reactions.results
    .filter((result) => result.chosenOrder != null)
    .sort((a, b) => a.chosenOrder! - b.chosenOrder!)
    .map((result) => result.emoji)
  const next = chosen.includes(emoji) ? chosen.filter((value) => value !== emoji) : [...chosen, emoji]
  return setMessageReactions(reactions, next.slice(Math.max(0, next.length - max)), me)
}

/**
 * The reader's reactions set to `chosen` (oldest first, the order they then keep), merged into the others' as the
 * messenger merges its pending ones: one already given is joined (one more, the reader's), a new one is added at the end with one; one of the
 * reader's left out loses theirs (and goes with it when it was theirs alone). The reader stands last among who
 * reacted, which keeps three.
 */
export function setMessageReactions(reactions: MessageReactions, chosen: readonly string[], me: string): MessageReactions {
  const results = reactions.results.map((result) => ({ ...result }))
  const recent = [...reactions.recent]
  const isMine = (peer: MessageReactionPeer, emoji: string) => peer.emoji === emoji && (peer.peer === me || peer.mine === true)
  let order = Math.max(0, ...results.map((result) => result.chosenOrder ?? 0)) + 1
  for (const emoji of chosen) {
    const index = results.findIndex((result) => result.emoji === emoji)
    if (index < 0) {
      results.push({ emoji, count: 1, chosenOrder: order++ })
    } else if (results[index]!.chosenOrder == null) {
      results[index] = { ...results[index]!, count: results[index]!.count + 1, chosenOrder: order++ }
    } else {
      // Already the reader's: it takes its place in the order given, so the oldest is the one that goes next
      results[index] = { ...results[index]!, chosenOrder: order++ }
    }
    const was = recent.findIndex((peer) => isMine(peer, emoji))
    if (was >= 0) recent.splice(was, 1)
    recent.push({ emoji, peer: me, mine: true })
  }
  for (let index = results.length - 1; index >= 0; index--) {
    const result = results[index]!
    if (result.chosenOrder == null || chosen.includes(result.emoji)) continue
    const was = recent.findIndex((peer) => isMine(peer, result.emoji))
    if (was >= 0) recent.splice(was, 1)
    if (result.count <= 1) results.splice(index, 1)
    else results[index] = { emoji: result.emoji, count: result.count - 1 }
  }
  return { results, recent: recent.slice(Math.max(0, recent.length - MESSAGE_REACTIONS.recent)) }
}

/** A capsule to draw: the emoji, how many gave it, whether one is the reader's, and who gave it when that is shown. */
export type MessageReactionItem = { emoji: string; count: number; selected: boolean; peers: string[] | null }

export type MessageReactionItemsOptions = {
  /**
   * A one-to-one conversation: its two people stand in each capsule, the reader first when they gave it, the other
   * person when they did (`count` 2, or 1 not the reader's), as the messenger draws a private chat's.
   */
  partner?: string
  /** The reader, in a one-to-one conversation. */
  me?: string
  /** A channel's post: counts alone, no one's picture. */
  channel?: boolean
}

/**
 * The capsules in the messenger's order, each with the pictures of who gave it or its count. Pictures stand only when
 * every reaction's giver is known: the reactions three at most in all (who reacted last is kept for three); a group
 * with more shows counts in every capsule. The reader's picture comes first. The order: by count without the reader's
 * own (so giving one never moves a capsule), the reader's before an equal other's, the reader's own in the order they
 * chose them; else as given.
 */
export function messageReactionItems(reactions: MessageReactions, options: MessageReactionItemsOptions = {}): MessageReactionItem[] {
  const total = reactions.results.reduce((sum, result) => sum + result.count, 0)
  const items = reactions.results.map((result) => {
    const selected = result.chosenOrder != null
    let peers: string[] | null = null
    if (options.partner != null) {
      peers = []
      if (selected && options.me != null) peers.push(options.me)
      if (!selected || result.count >= 2) peers.push(options.partner)
    } else if (!options.channel) {
      const givers = reactions.recent.filter((peer) => peer.emoji === result.emoji)
      if (givers.length === result.count && total === reactions.recent.length) {
        const mine = givers.findIndex((peer) => peer.mine === true)
        if (mine > 0) givers.unshift(...givers.splice(mine, 1))
        peers = givers.map((peer) => peer.peer)
      }
    }
    return { item: { emoji: result.emoji, count: result.count, selected, peers: peers != null && peers.length > 0 ? peers : null }, order: result.chosenOrder }
  })
  items.sort((a, b) => {
    const own = (entry: (typeof items)[number]) => entry.item.count - (entry.order != null ? 1 : 0)
    if (own(a) !== own(b)) return own(b) - own(a)
    if ((a.order != null) !== (b.order != null)) return a.order != null ? -1 : 1
    if (a.order != null && b.order != null) return a.order - b.order
    return 0
  })
  return items.map((entry) => entry.item)
}

/**
 * The menu's first row: how many reactions in all ("3 Reactions") and the pictures of who reacted last, three at most,
 * each once, as the messenger's menu shows them in a group; none in a one-to-one conversation or a channel.
 */
export function messageReactionSummary(reactions: MessageReactions): { total: number; peers: string[] } {
  const total = reactions.results.reduce((sum, result) => sum + result.count, 0)
  const peers: string[] = []
  for (const peer of reactions.recent) {
    if (!peers.includes(peer.peer)) peers.push(peer.peer)
    if (peers.length === MESSAGE_REACTIONS.recent) break
  }
  return { total, peers }
}

/**
 * A count as the messenger shortens it in a capsule: whole up to 999, then thousands with one decimal cut, not
 * rounded (1.2K for 1,250; 12K; the decimal of a thousand is its hundreds counted in 102s), millions (3.4M) and its
 * billions, which its code writes with a T.
 */
export function formatReactionCount(count: number): string {
  const value = Math.max(0, Math.floor(count))
  const step = (unit: number, tenth: number, suffix: string) => {
    const decimal = Math.floor((value % unit) / tenth)
    return `${Math.floor(value / unit)}${decimal !== 0 ? `.${decimal}` : ""}${suffix}`
  }
  if (value >= 1e9) return step(1e9, 1e8, "T")
  if (value >= 1e6) return step(1e6, 1e5, "M")
  if (value >= 1e3) return step(1e3, 102, "K")
  return String(value)
}
