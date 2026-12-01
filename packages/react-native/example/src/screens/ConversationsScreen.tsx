import { Avatar, AvatarStrip, Button, ContextMenu, ConversationList, IconButton, Text, Toolbar, useTheme, type AvatarStripItem } from "@plexui/react-native"
import { CameraPhoto, ComposeEditSquare, ImageSquare, Pin, RemoveTrash, SoundOffSpeaker } from "@plexui/react-native/icons"
import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { Section } from "../demo"
import lake from "../../assets/lake.jpg"
import photo from "../../assets/photo.jpg"

/** The people over the list: a tile with a count, the reader's own with a "+", then rings unseen and seen. */
const STRIP: AvatarStripItem[] = [
  { key: "camera", label: "Moments", icon: CameraPhoto, count: 3, testID: "strip-tile" },
  { key: "me", label: "My story", add: true, testID: "strip-me" },
  { key: "anna", label: "Anna", sublabel: "2d left", seen: false, testID: "strip-anna" },
  { key: "sam", label: "Sam Rivera", seen: false, source: lake, testID: "strip-sam" },
  { key: "mia", label: "Mia", seen: true, testID: "strip-mia" },
  { key: "leo", label: "Leo", seen: true },
  { key: "kai", label: "Kai", seen: false },
]

/**
 * A messenger's chats: the bar (Edit, the title, a compose action), the people over the list and a row of every kind:
 * pinned, unread, muted, a group's author, the reader's own last message sending, sent, read and failed, a picture in
 * the preview, a long title.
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
          <ConversationList.Item title="Mia Chen" message="See you at the station 🚉" time="9:12" status="read" pinned onPress={open("Mia Chen")} testID="row-pinned-read" />
          <ContextMenu>
            <ContextMenu.Trigger>
              <ConversationList.Item
                title="Sam Rivera"
                message="Did you see the photos from the lake? The water was so still in the morning that the hills stood twice"
                time="8:57"
                unreadCount={12}
                onPress={open("Sam Rivera")}
                onLongPress={() => setHeld("Sam Rivera")}
                longPressLabel="Show actions"
                testID="row-unread"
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
          <ConversationList.Item title="Kai" message="Sending the tickets now" time="8:02" status="sending" onPress={open("Kai")} testID="row-sending" />
          <ConversationList.Item title="Ola" message="On my way" time="Mon" status="sent" onPress={open("Ola")} testID="row-sent" />
          <ConversationList.Item
            title="Photo club"
            author="Nora"
            avatar={<Avatar name="Photo club" source={photo} />}
            message={
              <View style={styles.media}>
                <ImageSquare size={17} color={theme.colors.labelSecondary} />
                <Text style={[styles.mediaText, { color: theme.colors.labelSecondary }]} numberOfLines={1}>
                  Photo
                </Text>
              </View>
            }
            time="Sun"
            onPress={open("Nora")}
            testID="row-photo"
          />
          <ConversationList.Item title="Weekend plans with everyone from the old flat" message="The draft is attached" time="12.05.26" status="failed" muted onPress={open("Weekend plans")} testID="row-failed" />
          <ConversationList.Item title="Saved Messages" message="" time="11.05.26" onPress={open("Saved Messages")} testID="row-empty" />
        </ConversationList>
      </View>
    </Section>
  )
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
  media: { flexDirection: "row", alignItems: "center", gap: 4 },
  mediaText: { fontSize: 15, lineHeight: 19 },
})
