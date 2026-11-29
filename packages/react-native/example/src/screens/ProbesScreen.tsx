import { useState } from "react"
import { View } from "react-native"
import { Badge, BottomSheet, Button, IconButton, List, ListItem, ListStack, NavigationButton, Switch, Text, ThemeProvider, Toolbar } from "@plexui/react-native"
import { Heart, Share } from "@plexui/react-native/icons"

/**
 * Measured probes, outside the screenshots: a ListStack with a block between its sections, a pressable label badge, a
 * close and a group in clear glass in a bar over a color, and a sheet whose bar has a word for its action.
 */
export function ProbesScreen() {
  const [presses, setPresses] = useState(0)
  const [sheet, setSheet] = useState(false)
  const [on, setOn] = useState(false)
  const [sync, setSync] = useState(false)
  return (
    <View style={{ gap: 24 }}>
      <ListStack gap={10} testID="stack">
        <List testID="stack-a">
          <ListItem label="Wi-Fi" />
        </List>
        <Text variant="footnote" color="secondary" testID="stack-note">
          A note between the sections
        </Text>
        <Text variant="footnote" color="secondary" testID="stack-note-2">
          A second note
        </Text>
        <List header="Display" footer="Applies to every screen." testID="stack-b">
          <ListItem label="Brightness" />
        </List>
      </ListStack>
      <ListStack end="room" testID="stack-room">
        <List testID="stack-room-a">
          <ListItem label="Sounds" />
        </List>
      </ListStack>
      <View style={{ padding: 16, backgroundColor: "#2E5CD1", gap: 16, alignItems: "flex-start" }}>
        <Toolbar background="none">
          <Toolbar.Leading>
            <NavigationButton action="close" mobileMaterial="clear" testID="close-clear" />
          </Toolbar.Leading>
          <Toolbar.Trailing>
            <Toolbar.Group mobileMaterial="clear" testID="group-clear">
              <Toolbar.Label>3 of 10</Toolbar.Label>
              <IconButton icon={<Share />} accessibilityLabel="Share" testID="group-clear-share" />
              <IconButton icon={<Heart />} accessibilityLabel="Favorite" selected testID="group-clear-selected" />
            </Toolbar.Group>
          </Toolbar.Trailing>
        </Toolbar>
        <Badge variant="label" mobileMaterial="clear" onPress={() => setPresses((count) => count + 1)} accessibilityLabel="7 days left" testID="badge-press">
          7d left
        </Badge>
      </View>
      <View style={{ width: 300 }}>
        <Toolbar placement="bottom" background="none" testID="narrow-bar">
          <Toolbar.Leading>
            <NavigationButton action="close" testID="narrow-close" />
          </Toolbar.Leading>
          <Toolbar.Content>
            <Button variant="soft" color="secondary" testID="narrow-middle">
              Configurar el temporizador de la foto
            </Button>
          </Toolbar.Content>
          <Toolbar.Trailing>
            <NavigationButton action="confirm" testID="narrow-confirm" />
          </Toolbar.Trailing>
        </Toolbar>
      </View>
      <Text variant="footnote" color="secondary" testID="badge-presses">
        {`Pressed ${presses}`}
      </Text>
      <ThemeProvider brand={{ tokens: { "--switch-android-style": "material3" } }}>
        <View style={{ flexDirection: "row", gap: 16 }}>
          <Switch checked={on} onCheckedChange={setOn} accessibilityLabel="Confirm" testID="switch-m3" />
          <Switch checked color="primary" accessibilityLabel="Confirmed" testID="switch-m3-primary" />
        </View>
        <List>
          <ListItem label="Sync" checked={sync} onCheckedChange={setSync} testID="switch-row-m3" />
        </List>
      </ThemeProvider>
      <Button onPress={() => setSheet(true)} testID="open-select-sheet">
        Choose albums
      </Button>
      <BottomSheet
        open={sheet}
        onOpenChange={setSheet}
        title="Albums"
        action={
          <Button variant="ghost" color="primary" testID="select-all">
            Select All
          </Button>
        }
        testID="select-sheet"
      >
        <List>
          <ListItem label="Recents" />
          <ListItem label="Favorites" />
        </List>
      </BottomSheet>
    </View>
  )
}
