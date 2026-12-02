import { useState } from "react"
import { View } from "react-native"
import { Button, Composer, Menu, Text, ThemeProvider } from "@plexui/react-native"

/**
 * Composers for the app's own hold on them: one whose "+" menu the app opens and closes (addMenuOpen), and on Android
 * one whose field takes a brand's fill (--composer-field-background), the cards' color on a grouped screen.
 */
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
    </View>
  )
}
