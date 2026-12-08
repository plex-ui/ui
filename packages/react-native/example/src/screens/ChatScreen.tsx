import {
  Avatar,
  AvatarGroup,
  Button,
  Composer,
  ContextMenu,
  EmojiKeyboard,
  EmojiPicker,
  IconButton,
  Menu,
  Message,
  messageCanvasColor,
  messageReactionSummary,
  NavigationButton,
  NO_MESSAGE_REACTIONS,
  Text,
  Toolbar,
  toggleMessageReaction,
  useTheme,
  type EmojiPickerGroup,
  type MessageReactions,
} from "@plexui/react-native"
import {
  Apple,
  CameraPhoto,
  Chat,
  CheckCircle,
  Clip,
  ConfettiParty,
  Copy,
  DotsVertical,
  DotsHorizontal,
  Download,
  ExclamationMarkCircle,
  Flag,
  Heart,
  ImageSquare,
  Keyboard,
  Lightbulb,
  Paw,
  Phone,
  Pin,
  Plane,
  Redo,
  RemoveTrash,
  Reply,
  SimpleSmile,
  User,
  Video,
} from "@plexui/react-native/icons"
import { useRef, useState, type ComponentRef, type ReactElement } from "react"
import { Image, StyleSheet, TextInput, View } from "react-native"
import { Section } from "../demo"
import { EMOJI_GROUPS, EMOJIS } from "../emoji"
import lake from "../../assets/lake.jpg"

/** A messenger's seven over a message in a group, then its chevron to every emoji. */
const GROUP_REACTIONS = [
  ["\u{1F44D}", "Thumbs Up"],
  ["\u{1F601}", "Grinning"],
  ["\u{1F525}", "Fire"],
  ["\u2764\uFE0F\u200D\u{1F525}", "Heart on Fire"],
  ["\u{1F92F}", "Exploding Head"],
  ["\u{1F622}", "Crying"],
  ["\u{1F60D}", "Heart Eyes"],
] as const

/** The reader, as the group's reactions name them. */
const ME = "You"

/**
 * Reactions as a message keeps them: each emoji with who gave it, in the order they did (the reader's own counted as
 * theirs), or how many when more gave it than a message keeps by name (who reacted last, three).
 */
function given(...entries: [emoji: string, people: string[] | number][]): MessageReactions {
  let order = 0
  const results = entries.map(([emoji, people]) =>
    typeof people === "number"
      ? { emoji, count: people }
      : { emoji, count: people.length, ...(people.includes(ME) ? { chosenOrder: ++order } : null) },
  )
  const recent = entries.flatMap(([emoji, people]) => (typeof people === "number" ? [] : people.map((peer) => ({ emoji, peer, ...(peer === ME ? { mine: true } : null) }))))
  return { results, recent: recent.slice(Math.max(0, recent.length - 3)) }
}

/**
 * The group's reactions, one message each: one person's; two on one emoji with the reader's; more than a message keeps
 * by name, so counts; three people on two; two under the photo; four emoji on a message liked by many.
 */
const GROUP_GIVEN: Record<string, MessageReactions> = {
  "group-anna-1": given(["\u{1F525}", ["Marco"]]),
  "group-anna-2": given(["\u{1F44D}", ["Marco", ME]]),
  "group-out-2": given(["\u{1F525}", 7], ["\u{1F44D}", 3], ["\u{1F601}", 1]),
  "group-marco": given(["\u{1F44D}", ["Anna", "Nora"]], ["\u{1F601}", ["Leo"]]),
  "group-nora-photo": given(["\u2764\uFE0F", ["Anna", "Marco"]]),
  "group-mia": given(["\u{1F601}", 12], ["\u2764\uFE0F\u200D\u{1F525}", 4], ["\u{1F44D}", 2], ["\u{1F92F}", 1]),
}

/** A picture of who reacted: the reader's in green. */
const groupAvatar = (peer: string) => <Avatar name={peer} variant="gradient" color={peer === ME ? "success" : undefined} />

/** The emoji the reader used lately, first in a reactions sheet: the ones used, not the bar's own. */
const RECENT_REACTIONS = ["\u2764\uFE0F", "\u{1F602}", "\u{1F525}", "\u{1F44D}", "\u{1F973}"]

/** Tapback's six, then More. */
const REACTIONS = [
  ["\u2764\uFE0F", "Heart"],
  ["\u{1F44D}", "Thumbs Up"],
  ["\u{1F44E}", "Thumbs Down"],
  ["\u{1F602}", "Ha Ha"],
  ["\u203C\uFE0F", "Exclamation Marks"],
  ["\u2753", "Question Mark"],
] as const

/** The emoji panel's strip: an icon for each of Unicode's groups. */
const GROUP_ICONS: Record<string, ReactElement> = {
  "Smileys & Emotion": <SimpleSmile />,
  "People & Body": <User />,
  "Animals & Nature": <Paw />,
  "Food & Drink": <Apple />,
  "Travel & Places": <Plane />,
  Activities: <ConfettiParty />,
  Objects: <Lightbulb />,
  Symbols: <Heart />,
  Flags: <Flag />,
}
const PANEL_GROUPS: EmojiPickerGroup[] = EMOJI_GROUPS.map((group) => ({ ...group, icon: GROUP_ICONS[group.id] }))

/**
 * The characters a reader sees, where a runtime has no Intl.Segmenter: an emoji with its variation selector, skin tone,
 * keycap or tags, the code points a zero width joiner ties, and a flag's two regional indicators, each as one.
 */
function emojiGraphemes(text: string) {
  const out: string[] = []
  const points = Array.from(text)
  const regional = (point: string) => /[\u{1F1E6}-\u{1F1FF}]/u.test(point)
  const extends_ = (point: string) => /[︎️⃣\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]/u.test(point) || /\p{M}/u.test(point)
  for (let index = 0; index < points.length; index++) {
    const point = points[index]
    const last = out.length - 1
    const previous = index > 0 ? points[index - 1] : ""
    const pairs = regional(point) && last >= 0 && Array.from(out[last]).length === 1 && regional(out[last])
    if (last >= 0 && (extends_(point) || point === "‍" || previous === "‍" || pairs)) out[last] += point
    else out.push(point)
  }
  return out
}

/** The text less its last character as a reader sees it (an emoji of several code points, a flag), as a backspace takes it. */
function dropLast(text: string) {
  const Segmenter = (Intl as { Segmenter?: new (locale?: string, options?: { granularity: "grapheme" }) => { segment: (text: string) => Iterable<{ segment: string }> } }).Segmenter
  const parts = Segmenter ? Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment) : emojiGraphemes(text)
  return parts.slice(0, -1).join("")
}

/** A conversation: runs of messages with their tails, the time and a system line, a status, a failed send, a menu. */
export function ChatScreen() {
  const [sent, setSent] = useState(false)
  const [last, setLast] = useState("None")
  const [quoted, setQuoted] = useState(0)
  // More opens the emoji picker; a pick from it joins the ones used lately
  const [picking, setPicking] = useState(false)
  const [recents, setRecents] = useState<string[]>(["❤️", "👍", "😂"])
  const [draft, setDraft] = useState("")
  const [sentText, setSentText] = useState("None")
  // The emoji panel in the keyboard's place: its button in the field swaps them, the field's focus brings the keys back
  // Closed at first: like the keyboard, the panel moves every composer on the page, and this screen has two
  const [panel, setPanel] = useState(false)
  const [note, setNote] = useState("")
  const [noteRecents, setNoteRecents] = useState<string[]>(["😂", "❤️", "👍", "🔥", "🥳", "😅"])
  const noteField = useRef<ComponentRef<typeof TextInput>>(null)
  const theme = useTheme()
  const android = theme.isAndroid
  // The conversation's canvas: others' white bubbles stand on its gray on iOS, the bar's and the composer's edge fade
  // into it
  const canvas = messageCanvasColor(theme)
  const [typing, setTyping] = useState(false)
  const [details, setDetails] = useState(0)
  const [more, setMore] = useState(0)
  // The reader's own reaction in the bubble, Sam's heart beside it; a press on the reader's takes it back
  const [mine, setMine] = useState<string | null>("\u{1F44D}")
  const [voiceDraft, setVoiceDraft] = useState("")
  const [voiced, setVoiced] = useState(0)
  // The bar's plus brings up the emoji sheet, its first group the ones used lately (not the bar's): a pick reacts and
  // joins them
  const [panelLast, setPanelLast] = useState("None")
  const [panelRecents, setPanelRecents] = useState<string[]>(RECENT_REACTIONS)
  // The group chat: each message's reactions, kept as the messenger keeps them (a pick joins the capsule of its emoji or
  // takes the reader's back; a second replaces the first); what the reader sends joins their last run
  const [groupReactions, setGroupReactions] = useState(GROUP_GIVEN)
  const groupPick = (id: string, emoji: string) => setGroupReactions((was) => ({ ...was, [id]: toggleMessageReaction(was[id] ?? NO_MESSAGE_REACTIONS, emoji, ME) }))
  const groupMine = (id: string) => groupReactions[id]?.results.find((result) => result.chosenOrder != null)?.emoji ?? null
  const [groupDraft, setGroupDraft] = useState("")
  const [groupSent, setGroupSent] = useState<string[]>([])
  const groupRun = ["Can't wait!", ...groupSent]
  const [groupLast, setGroupLast] = useState("None")
  const [groupRecents, setGroupRecents] = useState<string[]>(RECENT_REACTIONS)
  // A messenger's menu on a message of the group: its reactions bar (the reader's own in its circle, the plus to
  // every emoji) over it, and under it who reacted, then its items; Report on the others' messages only
  const groupBar = (mine: string | null, pick: (emoji: string) => void, id: string) => (
    <>
      {GROUP_REACTIONS.map(([emoji, name]) => (
        <ContextMenu.AccessoryItem key={name} accessibilityLabel={name} selected={mine === emoji} onPress={() => pick(emoji)} testID={`${id}-${name}`}>
          {emoji}
        </ContextMenu.AccessoryItem>
      ))}
      <ContextMenu.AccessoryItem more accessibilityLabel="More Reactions" testID={`${id}-more`} />
      <ContextMenu.AccessoryEmojiPanel
        emojis={EMOJIS}
        groups={EMOJI_GROUPS}
        recents={groupRecents}
        onSelect={(emoji) => {
          pick(emoji.symbol)
          setGroupRecents((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 32))
        }}
      />
    </>
  )
  const groupMenu = (message: string, own: boolean, photo: boolean) => {
    const id = `${message}-menu`
    const { total, peers } = messageReactionSummary(groupReactions[message] ?? NO_MESSAGE_REACTIONS)
    return (
    <>
      {total > 0 ? (
        <>
          <ContextMenu.Item
            icon={<Heart />}
            trailing={
              <AvatarGroup size={24} spacing={-10} cutoutWidth={1.5} cutoutColor="transparent" testID={`${id}-who`}>
                {peers.map((peer) => (
                  <Avatar key={peer} name={peer} variant="gradient" color={peer === ME ? "success" : undefined} />
                ))}
              </AvatarGroup>
            }
            onSelect={() => setGroupLast("Reactions")}
            testID={`${id}-reacted`}
          >
            {`${total} ${total === 1 ? "Reaction" : "Reactions"}`}
          </ContextMenu.Item>
          <ContextMenu.Separator />
        </>
      ) : null}
      <ContextMenu.Item icon={<Reply />} onSelect={() => setGroupLast("Reply")}>
        Reply
      </ContextMenu.Item>
      <ContextMenu.Item icon={<Copy />} onSelect={() => setGroupLast("Copy")}>
        Copy
      </ContextMenu.Item>
      {/* A photo's menu saves it where a text's speaks it, as the messenger's */}
      {photo ? (
        <ContextMenu.Item icon={<Download />} onSelect={() => setGroupLast("Save Photo")} testID={`${id}-save`}>
          Save Photo
        </ContextMenu.Item>
      ) : (
        <ContextMenu.Item icon={<Chat />} onSelect={() => setGroupLast("Speak")}>
          Speak
        </ContextMenu.Item>
      )}
      <ContextMenu.Item icon={<Pin />} onSelect={() => setGroupLast("Pin")}>
        Pin
      </ContextMenu.Item>
      <ContextMenu.Item icon={<Redo />} onSelect={() => setGroupLast("Forward")}>
        Forward
      </ContextMenu.Item>
      {own ? null : (
        <ContextMenu.Item icon={<ExclamationMarkCircle />} onSelect={() => setGroupLast("Report")}>
          Report
        </ContextMenu.Item>
      )}
      <ContextMenu.Item icon={<RemoveTrash />} danger onSelect={() => setGroupLast("Delete")}>
        Delete
      </ContextMenu.Item>
      <ContextMenu.Separator />
      <ContextMenu.Item icon={<CheckCircle />} onSelect={() => setGroupLast("Select")}>
        Select
      </ContextMenu.Item>
    </>
    )
  }
  // Every message of the group holds for its menu: the bar, who reacted, the items; its reactions in the bubble, each
  // a press that gives or takes back the reader's
  const groupHold = (id: string, own = false, photo = false) => ({
    testID: id,
    reactions: groupBar(groupMine(id), (emoji: string) => groupPick(id, emoji), `${id}-bar`),
    menu: groupMenu(id, own, photo),
    reacted: groupReactions[id]?.results.length ? <Message.Reactions reactions={groupReactions[id]!} avatar={groupAvatar} onPress={(emoji) => groupPick(id, emoji)} testID={`${id}-reacted`} /> : undefined,
  })
  return (
    <>
      <Section
        title="Group chat"
        note={`A messenger's group: the day, a service line, names in the bubbles in their colors, the pictures by the last of a run, times and checks, a photo; reactions as the messenger keeps them, one capsule per emoji, pictures while three at most, else counts; a touch and hold on any message: the bar with its tail, who reacted, the items. Sent: ${groupSent.length}. Menu: ${groupLast}`}
      >
        <View style={[styles.bleed, { backgroundColor: canvas }]} testID="group">
          <Toolbar safeArea={false} background={android ? "hard" : undefined} canvasColor={canvas} testID="group-bar">
            <Toolbar.Leading>
              <NavigationButton action="back" />
            </Toolbar.Leading>
            <Toolbar.Title avatar={<Avatar name="Lake Saturday" variant="gradient" />} avatarPlacement={android ? undefined : "end"} subtitle="12 members">
              Lake Saturday
            </Toolbar.Title>
            {android ? (
              <Toolbar.Trailing>
                <IconButton icon={<Phone />} accessibilityLabel="Call" />
                <IconButton icon={<DotsVertical />} accessibilityLabel="More" />
              </Toolbar.Trailing>
            ) : null}
          </Toolbar>
          <Message.Time day="Today" testID="group-day" />
          <Message.System testID="group-service">
            <Text weight="semibold">Anna</Text> created the group
          </Message.System>
          <Message.System testID="group-service-renamed">
            <Text weight="semibold">Anna</Text> changed the group name to “Saturday ride, 7 at the usual place”
          </Message.System>
          <Message author="Anna" avatar={<Avatar name="Anna" variant="gradient" />} group="first" time="09:12" {...groupHold("group-anna-1")}>
            Who's up for the lake on Saturday?
          </Message>
          <Message avatar={<Avatar name="Anna" variant="gradient" />} group="last" time="09:12" {...groupHold("group-anna-2")}>
            The forecast says 24° and sunny
          </Message>
          <Message direction="outgoing" group="first" time="09:14" receipt="read" {...groupHold("group-out-1", true)}>
            Count me in
          </Message>
          <Message direction="outgoing" group="last" time="09:14" receipt="read" {...groupHold("group-out-2", true)}>
            I can bring the boat
          </Message>
          <Message.Unread testID="group-unread" />
          <Message author="Marco" avatar={<Avatar name="Marco" variant="gradient" />} time="09:20" {...groupHold("group-marco")}>
            I'll drive. Leaving at 8 from the station, two seats left
          </Message>
          <Message author="Leo" avatar={<Avatar name="Leo" variant="gradient" />} time="09:24" {...groupHold("group-leo")}>
            I'll bring snacks and the speaker
          </Message>
          <Message author="Nora" avatar={<Avatar name="Nora" variant="gradient" />} group="first" time="09:31" {...groupHold("group-nora-1")}>
            Last year's view from the pier
          </Message>
          <Message avatar={<Avatar name="Nora" variant="gradient" />} group="last" media accessibilityLabel="Photo" time="09:31" {...groupHold("group-nora-photo", false, true)}>
            <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors />
          </Message>
          <Message author="Mia" avatar={<Avatar name="Mia" variant="gradient" />} time="09:36" {...groupHold("group-mia")}>
            Don't forget the sunscreen, it'll be 24° all day
          </Message>
          {groupRun.map((text, index) => (
            <Message
              key={index}
              direction="outgoing"
              group={groupRun.length === 1 ? "single" : index === 0 ? "first" : index === groupRun.length - 1 ? "last" : "middle"}
              time="09:41"
              receipt={index === 0 ? "read" : "sent"}
              {...groupHold(`group-out-run-${index}`, true)}
            >
              {text}
            </Message>
          ))}
          <Composer
            testID="group-composer"
            value={groupDraft}
            onChangeText={setGroupDraft}
            onSend={() => {
              const text = groupDraft.trim()
              if (text) setGroupSent((was) => [...was, text])
              setGroupDraft("")
            }}
            canvasColor={canvas}
            addIcon={<Clip />}
            addLabel="Attach"
            onAdd={() => undefined}
            onVoice={() => undefined}
          />
        </View>
      </Section>
      <Section title="Bar" note={`A conversation's picture and name: Messages', Telegram's and Google Messages'. Details opened: ${details}. More opened: ${more}`}>
        <View style={styles.bleed}>
          <Toolbar safeArea={false} background={android ? "hard" : undefined} testID="chat-bar">
            <Toolbar.Leading>
              <NavigationButton action="back" testID="chat-bar-back" />
            </Toolbar.Leading>
            <Toolbar.Title avatar={<Avatar name="Lake trip" variant="gradient" />} onPress={() => setDetails((count) => count + 1)}>
              Lake trip
            </Toolbar.Title>
            {android ? (
              <Toolbar.Trailing>
                <IconButton icon={<Phone />} accessibilityLabel="Call" />
                <IconButton icon={<DotsVertical />} accessibilityLabel="More" />
              </Toolbar.Trailing>
            ) : null}
          </Toolbar>
        </View>
        {/* Android in a glass bar, Telegram's chat: the picture, the name and its status in one capsule between Back and the actions */}
        {android ? (
          <>
            <View style={styles.bleed}>
              <Toolbar safeArea={false} testID="chat-bar-telegram">
                <Toolbar.Leading>
                  <NavigationButton action="back" testID="chat-bar-telegram-back" />
                </Toolbar.Leading>
                <Toolbar.Title
                  avatar={<Avatar name="Lake trip" variant="gradient" />}
                  subtitle="3 members"
                  typing={typing ? "Sam" : undefined}
                  onPress={() => setDetails((count) => count + 1)}
                >
                  Lake trip
                </Toolbar.Title>
                <Toolbar.Trailing>
                  <Toolbar.Group aria-label="Conversation actions">
                    <IconButton icon={<Phone />} accessibilityLabel="Call" />
                    <IconButton icon={<DotsVertical />} accessibilityLabel="More" onPress={() => setMore((count) => count + 1)} />
                  </Toolbar.Group>
                </Toolbar.Trailing>
              </Toolbar>
            </View>
            <View style={styles.bleed}>
              <Toolbar safeArea={false} testID="chat-bar-telegram-long">
                <Toolbar.Leading>
                  <NavigationButton action="back" />
                </Toolbar.Leading>
                <Toolbar.Title avatar={<Avatar name="Saturday ride" variant="gradient" />} onPress={() => setDetails((count) => count + 1)}>
                  Saturday ride to the lake, everyone
                </Toolbar.Title>
                <Toolbar.Trailing>
                  <IconButton icon={<DotsVertical />} accessibilityLabel="More" onPress={() => setMore((count) => count + 1)} />
                </Toolbar.Trailing>
              </Toolbar>
            </View>
          </>
        ) : null}
        {/* A messenger's bar: the name over its status in a capsule, the picture at the end (iOS; Android keeps its bar) */}
        {android ? null : (
          <View style={styles.bleed}>
            <Toolbar safeArea={false} testID="chat-bar-end">
              <Toolbar.Leading>
                <NavigationButton action="back" testID="chat-bar-end-back" />
              </Toolbar.Leading>
              <Toolbar.Title
                avatar={<Avatar name="Lake trip" variant="gradient" />}
                avatarPlacement="end"
                subtitle="3 members"
                typing={typing ? "Sam" : undefined}
                onPress={() => setDetails((count) => count + 1)}
              >
                Lake trip
              </Toolbar.Title>
            </Toolbar>
          </View>
        )}
        {/* A bar from the start: the picture and the name after Back, More (or a group) keeping its room at the end (iOS) */}
        {android ? null : (
          <View style={styles.bleed}>
            <Toolbar safeArea={false} testID="chat-bar-start">
              <Toolbar.Leading>
                <NavigationButton action="back" testID="chat-bar-start-back" />
              </Toolbar.Leading>
              <Toolbar.Title
                avatar={<Avatar name="Lake trip" variant="gradient" />}
                avatarPlacement="start"
                subtitle="3 members"
                typing={typing ? "Sam" : undefined}
                onPress={() => setDetails((count) => count + 1)}
              >
                Lake trip
              </Toolbar.Title>
              <Toolbar.Trailing>
                <IconButton icon={<DotsHorizontal />} accessibilityLabel="More" onPress={() => setMore((count) => count + 1)} testID="chat-bar-start-more" />
              </Toolbar.Trailing>
            </Toolbar>
          </View>
        )}
        {android ? null : (
          <View style={styles.bleed}>
            <Toolbar safeArea={false} testID="chat-bar-start-group">
              <Toolbar.Leading>
                <NavigationButton action="back" />
              </Toolbar.Leading>
              <Toolbar.Title avatar={<Avatar name="Saturday ride" variant="gradient" />} avatarPlacement="start" onPress={() => setDetails((count) => count + 1)}>
                Saturday ride to the lake, everyone
              </Toolbar.Title>
              <Toolbar.Trailing>
                <Toolbar.Group aria-label="Conversation actions">
                  <IconButton icon={<Video />} accessibilityLabel="Video call" />
                  <IconButton icon={<Phone />} accessibilityLabel="Call" />
                  <IconButton icon={<DotsHorizontal />} accessibilityLabel="More" onPress={() => setMore((count) => count + 1)} />
                </Toolbar.Group>
              </Toolbar.Trailing>
            </Toolbar>
          </View>
        )}
        {/* Android's structure in iOS's glass: the picture, the name and its status in one capsule between Back and More (iOS) */}
        {android ? null : (
          <View style={styles.bleed}>
            <Toolbar safeArea={false} testID="chat-bar-capsule">
              <Toolbar.Leading>
                <NavigationButton action="back" />
              </Toolbar.Leading>
              <Toolbar.Title
                avatar={<Avatar name="Lake trip" variant="gradient" />}
                avatarPlacement="capsule"
                subtitle="3 members"
                typing={typing ? "Sam" : undefined}
                onPress={() => setDetails((count) => count + 1)}
              >
                Lake trip
              </Toolbar.Title>
              <Toolbar.Trailing>
                <IconButton icon={<DotsHorizontal />} accessibilityLabel="More" onPress={() => setMore((count) => count + 1)} />
              </Toolbar.Trailing>
            </Toolbar>
          </View>
        )}
        <Button variant="soft" size="sm" onPress={() => setTyping((was) => !was)} testID="chat-bar-typing">
          {typing ? "Stop typing" : "Sam types"}
        </Button>
      </Section>
      <Section title="Conversation" note="Runs from one sender, the time between them, a status under the last outgoing">
        <View style={[styles.bleed, { backgroundColor: canvas }]} testID="chat">
          <Message.System>You're connected</Message.System>
          <Message.Time day="Today" time="09:41" />
          <Message direction="outgoing" testID="chat-out-1">
            Hi! Is the lake in your photo as cold as it looks?
          </Message>
          <Message group="first" testID="chat-in-1">
            Colder. I swam anyway
          </Message>
          <Message group="last" testID="chat-in-2">
            It was great
          </Message>
          <Message direction="outgoing" group="first" testID="chat-out-2">
            Respect
          </Message>
          <Message direction="outgoing" group="last" status="Seen" testID="chat-out-3">
            I need a warm-up lake first.
          </Message>
          <Message.System>Message deleted</Message.System>
        </View>
      </Section>
      <Section title="Failed, author, photo" note="A send that failed retries; a group chat names the sender; a photo fills its bubble">
        <View style={[styles.bleed, { backgroundColor: canvas }]}>
          <Message
            direction="outgoing"
            failed={!sent}
            status={sent ? "Delivered" : undefined}
            onRetry={() => setSent(true)}
            testID="chat-failed"
          >
            Coffee this week?
          </Message>
          <Message author="Sam" group="first" testID="chat-author">
            I know a place with good cake
          </Message>
          <Message group="last" media accessibilityLabel="Photo" testID="chat-photo">
            <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors />
          </Message>
        </View>
      </Section>
      <Section title="Menu" note={`A touch and hold lifts the bubble with its tail, reactions over it. Last: ${last}`}>
        <View style={[styles.bleed, { backgroundColor: canvas }]}>
          <Message
            direction="outgoing"
            testID="chat-menu"
            reactions={
              <>
                {REACTIONS.map(([emoji, name]) => (
                  <ContextMenu.AccessoryItem key={name} accessibilityLabel={name} selected={last === name} onPress={() => setLast(name)} testID={`chat-reaction-${name}`}>
                    {emoji}
                  </ContextMenu.AccessoryItem>
                ))}
                <ContextMenu.AccessoryItem more accessibilityLabel="More Reactions" onPress={() => setPicking(true)} testID="chat-reaction-more" />
              </>
            }
            menu={
              <>
                <ContextMenu.Item icon={<Reply />} onSelect={() => setLast("Reply")}>
                  Reply
                </ContextMenu.Item>
                <ContextMenu.Item icon={<Copy />} onSelect={() => setLast("Copy")}>
                  Copy
                </ContextMenu.Item>
              </>
            }
          >
            Hold me
          </Message>
        </View>
        <EmojiPicker
          open={picking}
          onOpenChange={setPicking}
          emojis={EMOJIS}
          groups={EMOJI_GROUPS}
          recents={recents}
          onSelect={(emoji) => {
            setLast(emoji.name)
            setRecents((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 16))
          }}
          testID="chat-emoji"
        />
      </Section>
      <Section title="Reactions panel" note={`The bar's plus brings up a sheet of every emoji, the menu going. Last: ${panelLast}`}>
        <View style={[styles.bleed, { backgroundColor: canvas }]}>
          <Message
            direction="outgoing"
            testID="chat-reactions"
            reactions={
              <>
                {REACTIONS.map(([emoji, name]) => (
                  <ContextMenu.AccessoryItem key={name} accessibilityLabel={name} selected={panelLast === name} onPress={() => setPanelLast(name)}>
                    {emoji}
                  </ContextMenu.AccessoryItem>
                ))}
                <ContextMenu.AccessoryItem more accessibilityLabel="More Reactions" testID="chat-reactions-more" />
                <ContextMenu.AccessoryEmojiPanel
                  emojis={EMOJIS}
                  groups={EMOJI_GROUPS}
                  recents={panelRecents}
                  onSelect={(emoji) => {
                    setPanelLast(emoji.name)
                    setPanelRecents((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 32))
                  }}
                  testID="chat-reactions-emoji"
                />
              </>
            }
            menu={
              <>
                <ContextMenu.Item icon={<Reply />} onSelect={() => setPanelLast("Reply")}>
                  Reply
                </ContextMenu.Item>
                <ContextMenu.Item icon={<Copy />} onSelect={() => setPanelLast("Copy")}>
                  Copy
                </ContextMenu.Item>
              </>
            }
          >
            Hold me for every emoji
          </Message>
        </View>
      </Section>
      <Section title="Reacted" note={`Reactions in the bubble, with who gave them or a count, the time at the row's end; under a photo outside it. Mine: ${mine ?? "None"}`}>
        <View style={[styles.bleed, { backgroundColor: canvas }]}>
          <Message time="09:40" testID="chat-time-line">
            See you at the lake
          </Message>
          <Message
            time="09:41"
            testID="chat-reacted-in"
            menu={
              <ContextMenu.Item icon={<Reply />} onSelect={() => setLast("Reply")}>
                Reply
              </ContextMenu.Item>
            }
            reacted={
              <>
                <Message.Reaction emoji="❤️" avatars={<Avatar name="Sam" variant="gradient" />} testID="chat-reacted-heart" />
                {mine ? <Message.Reaction emoji={mine} selected avatars={<Avatar name="You" variant="gradient" color="success" />} onPress={() => setMine(null)} testID="chat-reacted-mine" /> : null}
              </>
            }
          >
            Hello
          </Message>
          <Message
            direction="outgoing"
            time="09:42"
            testID="chat-reacted-out"
            reacted={
              <>
                <Message.Reaction emoji={"\u{1F525}"} count={3} testID="chat-reacted-count" />
                <Message.Reaction emoji={"\u{1F602}"} selected avatars={
                    <>
                      <Avatar name="You" variant="gradient" color="success" />
                      <Avatar name="Sam" variant="gradient" />
                    </>
                  } testID="chat-reacted-two" />
              </>
            }
          >
            The lake was colder than it looks
          </Message>
          <Message
            media
            accessibilityLabel="Photo"
            time="09:43"
            testID="chat-reacted-photo"
            reacted={
              <Message.Reaction
                emoji={"\u{1F602}"}
                avatars={
                  <>
                    <Avatar name="Sam" variant="gradient" />
                    <Avatar name="Kim" variant="gradient" color="success" />
                  </>
                }
                testID="chat-reacted-photo-laugh"
              />
            }
          >
            <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors />
          </Message>
        </View>
      </Section>
      <Section title="Replies" note={`A quote of the message answered, a role by the name, an edited mark and a thread's count by the time. Quote pressed: ${quoted}`}>
        <View style={styles.bleed}>
          <Message
            author="Sam"
            role="admin"
            reply={{ author: "Anna", text: "Who's up for the lake on Saturday? The forecast says 24° and sunny", onPress: () => setQuoted((n) => n + 1) }}
            replies={3}
            edited
            time="09:44"
            menu={
              <ContextMenu.Item icon={<Copy />} onSelect={() => setLast("Copy")}>
                Copy
              </ContextMenu.Item>
            }
            testID="chat-reply-in"
          >
            Me, if the boat has room
          </Message>
          <Message reply={{ author: "Sam", text: "Me, if the boat has room" }} time="09:45" testID="chat-reply-plain">
            It does
          </Message>
          <Message direction="outgoing" reply={{ author: "Sam", text: "Me, if the boat has room" }} edited time="09:46" receipt="read" testID="chat-reply-out">
            Two seats left
          </Message>
          <Message author="Leo" role="owner" replies={1200} time="09:47" accessibilityLabel="Leo's plan" testID="chat-reply-named">
            Leaving at 8
          </Message>
        </View>
      </Section>
      <Section title="Composer" note={`A "+" with a menu, a field that grows, send once there is text; a paperclip and a microphone, as a messenger's. Sent: ${sentText}. Voice: ${voiced}`}>
        <View style={styles.bleed}>
          <Composer
            testID="chat-composer"
            value={draft}
            onChangeText={setDraft}
            onSend={() => {
              setSentText(draft.trim())
              setDraft("")
            }}
            addMenu={
              <>
                <Menu.Item icon={<CameraPhoto />} onSelect={() => setSentText("Camera")}>
                  Camera
                </Menu.Item>
                <Menu.Item icon={<ImageSquare />} onSelect={() => setSentText("Photos")}>
                  Photos
                </Menu.Item>
              </>
            }
          />
        </View>
        <View style={styles.bleed}>
          <Composer
            testID="chat-voice"
            value={voiceDraft}
            onChangeText={setVoiceDraft}
            onSend={() => {
              setSentText(voiceDraft.trim())
              setVoiceDraft("")
            }}
            addIcon={<Clip />}
            onAdd={() => setSentText("Attach")}
            addLabel="Attach"
            onVoice={() => setVoiced((count) => count + 1)}
          />
        </View>
      </Section>
      <Section title="Emoji keyboard" note={`In the keyboard's place under the composer. Draft: ${note || "None"}`}>
        <View style={styles.bleed} testID="chat-panel">
          <Message group="single">Send me something nice</Message>
          <Composer
            testID="chat-panel-composer"
            value={note}
            onChangeText={setNote}
            onSend={() => setNote("")}
            onFocus={() => setPanel(false)}
            inputRef={noteField}
            endAdornment={
              <Composer.Adornment
                icon={panel ? <Keyboard /> : <SimpleSmile />}
                accessibilityLabel={panel ? "Keyboard" : "Emoji"}
                onPress={() => {
                  if (panel) noteField.current?.focus()
                  else {
                    noteField.current?.blur()
                    setPanel(true)
                  }
                }}
                testID="chat-panel-toggle"
              />
            }
          />
          {panel ? (
            <EmojiKeyboard
              emojis={EMOJIS}
              groups={PANEL_GROUPS}
              recents={noteRecents}
              onSelect={(emoji) => {
                setNote((was) => was + emoji.symbol)
                setNoteRecents((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 30))
              }}
              onClearRecents={() => setNoteRecents([])}
              onBackspace={() => setNote(dropLast)}
              onKeyboard={() => noteField.current?.focus()}
              testID="chat-panel-emoji"
            />
          ) : null}
        </View>
      </Section>
    </>
  )
}

/** A lake's photo, a real one (Unsplash, 900 by 675), bundled so the chat draws it with no network. */
const LAKE = lake

const styles = StyleSheet.create({
  // The section's 16 aside: a conversation runs the screen's width, its messages keep their own insets
  bleed: { marginHorizontal: -16 },
  // A 4:3 photo as wide as the messenger shows one (300, the most its code gives a photo)
  photo: { width: 300, height: 225 },
})
