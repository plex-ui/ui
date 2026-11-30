import { Composer, ContextMenu, EmojiPicker, Menu, Message } from "@plexui/react-native"
import { CameraPhoto, Copy, ImageSquare, Reply } from "@plexui/react-native/icons"
import { useState } from "react"
import { StyleSheet, View } from "react-native"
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

/** A conversation: runs of messages with their tails, the time and a system line, a status, a failed send, a menu. */
export function ChatScreen() {
  const [sent, setSent] = useState(false)
  const [last, setLast] = useState("None")
  // More opens the emoji picker; a pick from it joins the ones used lately
  const [picking, setPicking] = useState(false)
  const [recents, setRecents] = useState<string[]>(["❤️", "👍", "😂"])
  const [draft, setDraft] = useState("")
  const [sentText, setSentText] = useState("None")
  return (
    <>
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
            {/* Shapes stand in for a photo, so the screen draws the same every time */}
            <View style={styles.photo}>
              <View style={styles.sun} />
              <View style={styles.lake} />
            </View>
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
      <Section title="Composer" note={`A "+" with a menu, a field that grows, send once there is text. Sent: ${sentText}`}>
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
      </Section>
    </>
  )
}

const styles = StyleSheet.create({
  // The section's 16 aside: a conversation runs the screen's width, its messages keep their own insets
  bleed: { marginHorizontal: -16 },
  photo: { width: 240, height: 180, backgroundColor: "#6E8FB4" },
  sun: { position: "absolute", top: 34, end: 44, width: 52, height: 52, borderRadius: 26, backgroundColor: "#F2D27A" },
  lake: { position: "absolute", start: 0, end: 0, bottom: 0, height: 64, backgroundColor: "#3F5D7D" },
})
