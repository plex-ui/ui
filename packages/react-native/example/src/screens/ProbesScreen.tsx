import { useState } from "react"
import { View } from "react-native"
import { Badge, BottomSheet, Button, List, ListItem, ListStack, NavigationButton, Text, Toolbar } from "@plexui/react-native"

/**
 * Measured probes, outside the screenshots: a ListStack with a block between its sections, a pressable label badge, a
 * close in clear glass in a bar over a color, and a sheet whose bar has a word for its action.
 */
export function ProbesScreen() {
  const [presses, setPresses] = useState(0)
  const [sheet, setSheet] = useState(false)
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
        </Toolbar>
        <Badge variant="label" mobileMaterial="clear" onPress={() => setPresses((count) => count + 1)} accessibilityLabel="7 days left" testID="badge-press">
          7d left
        </Badge>
      </View>
      <Text variant="footnote" color="secondary" testID="badge-presses">
        {`Pressed ${presses}`}
      </Text>
      <Button onPress={() => setSheet(true)} testID="open-select-sheet">
        Choose genders
      </Button>
      <BottomSheet
        open={sheet}
        onOpenChange={setSheet}
        title="Genders"
        action={
          <Button variant="ghost" color="primary" testID="select-all">
            Select All
          </Button>
        }
        testID="select-sheet"
      >
        <List>
          <ListItem label="Woman" />
          <ListItem label="Man" />
        </List>
      </BottomSheet>
    </View>
  )
}
