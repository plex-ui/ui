import { Avatar, Composer, ContextMenu, EmojiKeyboard, EmojiPicker, IconButton, Menu, Message, NavigationButton, Toolbar, useTheme, type EmojiPickerGroup } from "@plexui/react-native"
import {
  Apple,
  CameraPhoto,
  Clip,
  ConfettiParty,
  Copy,
  DotsVertical,
  Flag,
  Heart,
  ImageSquare,
  Keyboard,
  Lightbulb,
  Paw,
  Phone,
  Plane,
  Reply,
  SimpleSmile,
  User,
} from "@plexui/react-native/icons"
import { useRef, useState, type ComponentRef, type ReactElement } from "react"
import { Image, StyleSheet, TextInput, View } from "react-native"
import { Section } from "../demo"
import { EMOJI_GROUPS, EMOJIS } from "../emoji"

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
  const android = useTheme().isAndroid
  const [details, setDetails] = useState(0)
  // The reader's own reaction in the bubble, Sam's heart beside it; a press on the reader's takes it back
  const [mine, setMine] = useState<string | null>("\u{1F44D}")
  const [voiceDraft, setVoiceDraft] = useState("")
  const [voiced, setVoiced] = useState(0)
  // The bar's chevron opens it into the emoji panel; a pick reacts and joins the recent ones, first in the panel
  const [panelLast, setPanelLast] = useState("None")
  const [panelRecents, setPanelRecents] = useState<string[]>(REACTIONS.map(([emoji]) => emoji))
  // The group chat: the reader's thumbs up on Anna's message, what the reader sends joins their last run
  const [groupThumb, setGroupThumb] = useState(true)
  const [groupDraft, setGroupDraft] = useState("")
  const [groupSent, setGroupSent] = useState<string[]>([])
  const groupRun = ["Can't wait!", ...groupSent]
  return (
    <>
      <Section
        title="Group chat"
        note={`A messenger's group: the day, a service line, names in the bubbles in their colors, the pictures by the last of a run, times and checks, reactions, a photo. Sent: ${groupSent.length}`}
      >
        <View style={styles.bleed} testID="group">
          <Toolbar safeArea={false} background={android ? "hard" : undefined} testID="group-bar">
            <Toolbar.Leading>
              <NavigationButton action="back" />
            </Toolbar.Leading>
            <Toolbar.Title avatar={<Avatar name="Lake Saturday" variant="gradient" />} avatarPlacement={android ? undefined : "end"} subtitle="4 members">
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
          <Message.System testID="group-service">Anna created the group</Message.System>
          <Message author="Anna" avatar={<Avatar name="Anna" variant="gradient" />} group="first" time="09:12" testID="group-anna-1">
            Who's up for the lake on Saturday?
          </Message>
          <Message
            avatar={<Avatar name="Anna" variant="gradient" />}
            group="last"
            time="09:12"
            testID="group-anna-2"
            reacted={
              <Message.Reaction
                emoji={"\u{1F44D}"}
                selected={groupThumb}
                avatars={
                  groupThumb ? (
                    <>
                      <Avatar name="You" variant="gradient" color="success" />
                      <Avatar name="Marco" variant="gradient" />
                    </>
                  ) : (
                    <Avatar name="Marco" variant="gradient" />
                  )
                }
                onPress={() => setGroupThumb((was) => !was)}
                testID="group-thumb"
              />
            }
          >
            The forecast says 24° and sunny
          </Message>
          <Message direction="outgoing" group="first" time="09:14" receipt="read" testID="group-out-1">
            Count me in
          </Message>
          <Message
            direction="outgoing"
            group="last"
            time="09:14"
            receipt="read"
            testID="group-out-2"
            reacted={<Message.Reaction emoji={"\u{1F525}"} count={3} testID="group-fire" />}
          >
            I can bring the boat
          </Message>
          <Message author="Marco" avatar={<Avatar name="Marco" variant="gradient" />} time="09:20" testID="group-marco">
            I'll drive. Leaving at 8 from the station, two seats left
          </Message>
          <Message author="Nora" avatar={<Avatar name="Nora" variant="gradient" />} group="first" time="09:31" testID="group-nora-1">
            Last year's view from the pier
          </Message>
          <Message
            avatar={<Avatar name="Nora" variant="gradient" />}
            group="last"
            media
            accessibilityLabel="Photo"
            time="09:31"
            testID="group-nora-photo"
            reacted={
              <Message.Reaction
                emoji={"\u2764\uFE0F"}
                avatars={
                  <>
                    <Avatar name="Anna" variant="gradient" />
                    <Avatar name="Marco" variant="gradient" />
                  </>
                }
                testID="group-heart"
              />
            }
          >
            <Image source={LAKE} style={styles.photo} accessibilityIgnoresInvertColors />
          </Message>
          {groupRun.map((text, index) => (
            <Message
              key={index}
              direction="outgoing"
              group={groupRun.length === 1 ? "single" : index === 0 ? "first" : index === groupRun.length - 1 ? "last" : "middle"}
              time="09:41"
              receipt={index === 0 ? "read" : "sent"}
              testID={`group-out-run-${index}`}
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
            addIcon={<Clip />}
            addLabel="Attach"
            onAdd={() => undefined}
            onVoice={() => undefined}
          />
        </View>
      </Section>
      <Section title="Bar" note={`A conversation's picture and name, Messages' and Google Messages'. Details opened: ${details}`}>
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
                onPress={() => setDetails((count) => count + 1)}
              >
                Lake trip
              </Toolbar.Title>
            </Toolbar>
          </View>
        )}
      </Section>
      <Section title="Conversation" note="Runs from one sender, the time between them, a status under the last outgoing">
        <View style={styles.bleed} testID="chat">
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
        <View style={styles.bleed}>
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
        <View style={styles.bleed}>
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
      <Section title="Reactions panel" note={`The bar's chevron opens it into every emoji, the menu going. Last: ${panelLast}`}>
        <View style={styles.bleed}>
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
                    setPanelRecents((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 24))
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
        <View style={styles.bleed}>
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

/** A lake's photo, a real one (Unsplash), as a conversation would carry it. */
const LAKE = { uri: "https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=900&q=70" }

const styles = StyleSheet.create({
  // The section's 16 aside: a conversation runs the screen's width, its messages keep their own insets
  bleed: { marginHorizontal: -16 },
  // A 4:3 photo as wide as the messenger shows one (300, the most its code gives a photo)
  photo: { width: 300, height: 225 },
})
