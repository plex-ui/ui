import { useState } from "react"
import { View } from "react-native"
import { Button, Composer, Menu, Message, Text, ThemeProvider } from "@plexui/react-native"

/**
 * Composers for the app's own hold on them: one whose "+" menu the app opens and closes (addMenuOpen), and on Android
 * one whose field takes a brand's fill (--composer-field-background), the cards' color on a grouped screen; and a
 * message's reactions in a brand's colors (--message-reaction-*), the reader's capsule light under its dark accent; and
 * the reader's own bubble a brand's (--message-outgoing-*), whose reactions keep to its colors whatever the brand's
 * capsules are, so none fades into the bubble.
 */
const REACTION_TOKENS = {
  "--message-reaction-selected-background": "#D9DCF7",
  "--message-reaction-selected-color": "#1B2366",
  "--message-reaction-background": "#EEF0FB",
  "--message-reaction-color": "#394ACB",
}
const OWN_BUBBLE_TOKENS = {
  "--message-outgoing-background": "#394ACB",
  "--message-outgoing-color": "#FFFFFF",
  "--message-reaction-selected-background": "#394ACB",
  "--message-reaction-selected-color": "#FFFFFF",
}
export function ComposerScreen() {
  const [draft, setDraft] = useState("")
  const [open, setOpen] = useState(false)
  const [said, setSaid] = useState("None")
  return (
    <View style={{ gap: 16, paddingVertical: 16 }}>
      <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16 }}>
        <Button size="sm" color="secondary" variant="soft" onPress={() => setOpen(true)} testID="composer-menu-open">
          Open the menu
        </Button>
        <Text testID="composer-menu-state">{`${open ? "Open" : "Closed"}, chose ${said}`}</Text>
      </View>
      <Composer
        value={draft}
        onChangeText={setDraft}
        onSend={() => setDraft("")}
        addMenu={
          <>
            <Menu.Item onSelect={() => setSaid("Camera")}>Camera</Menu.Item>
            <Menu.Item onSelect={() => setSaid("Photos")}>Photos</Menu.Item>
          </>
        }
        addMenuOpen={open}
        onAddMenuOpenChange={setOpen}
        testID="composer-menu"
      />
      <ThemeProvider brand={{ tokens: { "--composer-field-background": "var(--color-surface-secondary)" } }}>
        <Composer value="" onChangeText={() => {}} onSend={() => {}} testID="composer-filled" />
      </ThemeProvider>
      <ThemeProvider brand={{ tokens: REACTION_TOKENS }}>
        <Message
          time="09:41"
          reacted={
            <>
              <Message.Reaction emoji={"\u{1F4AF}"} count={2} selected testID="reaction-brand-mine" />
              <Message.Reaction emoji={"\u{1F44D}"} count={1} testID="reaction-brand-other" />
            </>
          }
        >
          In a brand's colors
        </Message>
      </ThemeProvider>
      <ThemeProvider brand={{ tokens: OWN_BUBBLE_TOKENS }}>
        <Message
          direction="outgoing"
          time="09:42"
          reacted={
            <>
              <Message.Reaction emoji={"\u{1F4AF}"} count={2} selected testID="reaction-own-mine" />
              <Message.Reaction emoji={"\u{1F44D}"} count={1} testID="reaction-own-other" />
            </>
          }
        >
          In a brand's own bubble
        </Message>
      </ThemeProvider>
      <Message time="09:41" reacted={<Message.Reaction emoji={"\u{1F4AF}"} count={2} selected testID="reaction-default-mine" />}>
        In the accent
      </Message>
    </View>
  )
}
