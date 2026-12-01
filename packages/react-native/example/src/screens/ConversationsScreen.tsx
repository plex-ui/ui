import { Avatar, AvatarStrip, Button, ContextMenu, ConversationList, IconButton, Toolbar, useTheme, type AvatarStripItem } from "@plexui/react-native"
import { BookmarkSaved, ComposeEditSquare, Pin, RemoveTrash, SoundOffSpeaker } from "@plexui/react-native/icons"
import { useState } from "react"
import { StyleSheet, View } from "react-native"
import alex from "../../assets/people/alex.jpg"
import anna from "../../assets/people/anna.jpg"
import leo from "../../assets/people/leo.jpg"
import mia from "../../assets/people/mia.jpg"
import nora from "../../assets/people/nora.jpg"
import ola from "../../assets/people/ola.jpg"
import sam from "../../assets/people/sam.jpg"
import lake from "../../assets/lake.jpg"
import { Section } from "../demo"

/** The people over the list, as a photo app's stories: the reader's own picture with a "+", then rings unseen and seen. */
const STRIP: AvatarStripItem[] = [
  { key: "me", label: "Your story", name: "Alex Morgan", source: alex, add: true, testID: "strip-me" },
  { key: "anna", label: "Anna", name: "Anna Berg", source: anna, seen: false, testID: "strip-anna" },
  { key: "sam", label: "Sam Rivera", source: sam, seen: false, testID: "strip-sam" },
  { key: "kai", label: "Kai", name: "Kai Tanaka", seen: false, testID: "strip-kai" },
  { key: "mia", label: "Mia", name: "Mia Chen", source: mia, seen: true, testID: "strip-mia" },
  { key: "leo", label: "Leo", name: "Leo Park", source: leo, seen: true },
  { key: "nora", label: "Nora", name: "Nora Lind", source: nora, seen: false, disabled: true, testID: "strip-nora" },
]

/**
 * A messenger's chats as people have them: the bar (Edit, the title, a compose action), the stories over the list and a
 * row of every kind: pinned, online, typing, unread, muted, a group's author, the reader's own last message sending,
 * sent, read and failed, a photo, a voice message, a sticker, a long title, the saved messages.
 */
export function ConversationsScreen() {
  const theme = useTheme()
  const android = theme.isAndroid
  const [opened, setOpened] = useState("none")
  const [held, setHeld] = useState("none")
  const [strip, setStrip] = useState("none")
  const [composed, setComposed] = useState(0)
  const open = (name: string) => () => setOpened(name)
  return (
    <Section title="Chats" note={`Opened: ${opened}. Held: ${held}. Strip: ${strip}. Compose: ${composed}`}>
      <View style={[styles.bleed, { backgroundColor: theme.colors.background }]} testID="chats">
        <Toolbar safeArea={false} titleAlign={android ? "start" : undefined} testID="chats-bar">
          {android ? null : (
            <Toolbar.Leading>
              <Button variant="ghost">Edit</Button>
            </Toolbar.Leading>
          )}
          <Toolbar.Title>Chats</Toolbar.Title>
          <Toolbar.Trailing>
            <IconButton variant="solid" color="primary" icon={<ComposeEditSquare />} accessibilityLabel="New message" onPress={() => setComposed((count) => count + 1)} testID="chats-compose" />
          </Toolbar.Trailing>
        </Toolbar>
        <AvatarStrip items={STRIP.map((item) => ({ ...item, onPress: () => setStrip(item.label) }))} accessibilityLabel="Stories" testID="strip" />
        <ConversationList testID="conversations">
          <ConversationList.Item
            title="Lake trip"
            author="Anna"
            message="The cabin is booked for Saturday, bring warm socks"
            time="9:41"
            unreadCount={3}
            pinned
            onPress={open("Lake trip")}
            testID="row-pinned-group"
          />
          <ConversationList.Item title="Mia Chen" source={mia} online message="See you at the station 🚉" time="9:12" status="read" pinned onPress={open("Mia Chen")} testID="row-pinned-read" />
          <ConversationList.Item title="Anna Berg" source={anna} online typing message="Did you get the photos?" time="9:05" unreadCount={1} onPress={open("Anna Berg")} testID="row-typing" />
          <ContextMenu>
            <ContextMenu.Trigger>
              <ConversationList.Item
                title="Sam Rivera"
                source={sam}
                message="Did you see the photos from the lake? The water was so still in the morning that the hills stood twice"
                time="8:57"
                unreadCount={12}
                onPress={open("Sam Rivera")}
                onLongPress={() => setHeld("Sam Rivera")}
                longPressLabel="Show actions"
                testID="row-unread"
                unreadTestID="row-unread-count"
              />
            </ContextMenu.Trigger>
            <ContextMenu.Content aria-label="Sam Rivera">
              <ContextMenu.Item icon={<Pin />} onSelect={() => setHeld("Pin")}>
                Pin
              </ContextMenu.Item>
              <ContextMenu.Item icon={<SoundOffSpeaker />} onSelect={() => setHeld("Mute")}>
                Mute
              </ContextMenu.Item>
              <ContextMenu.Separator />
              <ContextMenu.Item icon={<RemoveTrash />} danger onSelect={() => setHeld("Delete")}>
                Delete
              </ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu>
          <ConversationList.Item title="Climbing club" author="Leo" message="Who has the long rope?" time="8:30" unreadCount={1280} muted onPress={open("Climbing club")} testID="row-muted" />
          <ConversationList.Item title="Nora Lind" source={nora} media={lake} message="Photo" time="8:12" onPress={open("Nora Lind")} testID="row-photo" />
          <ConversationList.Item title="Kai Tanaka" message="Running 10 minutes late, order me a flat white" time="8:02" status="sending" onPress={open("Kai Tanaka")} testID="row-sending" />
          <ConversationList.Item title="Ola Nowak" source={ola} message="Happy birthday! 🎉" time="Mon" status="sent" onPress={open("Ola Nowak")} testID="row-sent" />
          <ConversationList.Item title="Leo Park" source={leo} message="Voice Message" time="Sun" onPress={open("Leo Park")} testID="row-voice" />
          <ConversationList.Item
            title="Weekend plans with everyone from the old flat"
            author="You"
            message="Sticker 😂"
            time="12.05.26"
            status="failed"
            muted
            onPress={open("Weekend plans")}
            testID="row-failed"
          />
          <ConversationList.Item
            title="Saved Messages"
            avatar={<Avatar Icon={BookmarkSaved} color="primary" variant="gradient" />}
            message=""
            time="11.05.26"
            onPress={open("Saved Messages")}
            testID="row-empty"
          />
        </ConversationList>
      </View>
    </Section>
  )
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
})
