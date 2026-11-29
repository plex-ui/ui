import { useState } from "react"
import { View } from "react-native"
import { Badge, BottomSheet, Button, IconButton, List, ListItem, ListStack, NavigationButton, Switch, TabBar, Text, ThemeProvider, Tip, Toolbar } from "@plexui/react-native"
import { Bell, Heart, Home, Search, SettingsCog, Share, ThumbDown, ThumbUp } from "@plexui/react-native/icons"

/**
 * Measured probes, outside the screenshots: a ListStack with a block between its sections, a pressable label badge, a
 * close and a group in clear glass in a bar over a color, a sheet whose bar has a word for its action, and popover
 * tips at floating bars of one side (one at a button by the screen's side), over a page and over a color.
 */
export function ProbesScreen() {
  const [presses, setPresses] = useState(0)
  const [sheet, setSheet] = useState(false)
  const [on, setOn] = useState(false)
  const [sync, setSync] = useState(false)
  const [tip, setTip] = useState<"send" | "rate" | null>(null)
  // A floating bar of one side's items, its padding gone as a floating bar sets it, in a box the tip stands at
  const bare = { paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0 }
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
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" onPress={() => setTip("send")} testID="open-tip-send">
          Send tip
        </Button>
        <Button size="sm" onPress={() => setTip("rate")} testID="open-tip-rate">
          Rate tip
        </Button>
      </View>
      <View style={{ height: 220, justifyContent: "flex-end", backgroundColor: "#C8966E" }} testID="tip-stage">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 8, paddingHorizontal: 16 }}>
          <Tip.Popover open={tip === "send"} onOpenChange={(open) => setTip(open ? "send" : null)} side="top" title="Send a copy" description="Share it with a friend." testID="tip-send">
            <View testID="send-box">
              <Toolbar placement="bottom" background="none" safeArea={false} style={bare} testID="send-bar">
                <Toolbar.Leading>
                  <Button testID="send">Send</Button>
                </Toolbar.Leading>
              </Toolbar>
            </View>
          </Tip.Popover>
          <Tip.Popover open={tip === "rate"} onOpenChange={(open) => setTip(open ? "rate" : null)} side="top" title="Rate this track" description="Tap a thumb to say what you think." testID="tip-rate">
            <View testID="rate-box">
              <Toolbar placement="bottom" background="none" safeArea={false} style={bare} testID="rate-bar">
                <Toolbar.Trailing>
                  <IconButton icon={<ThumbDown />} accessibilityLabel="Thumbs down" testID="thumb-down" />
                  <IconButton icon={<ThumbUp />} accessibilityLabel="Thumbs up" testID="thumb-up" />
                </Toolbar.Trailing>
              </Toolbar>
            </View>
          </Tip.Popover>
        </View>
      </View>
      {/* The same tabs with their labels and by their symbols alone */}
      {(["visible", "hidden"] as const).map((labels) => (
        <TabBar key={labels} labels={labels} background="none" safeArea={false} defaultValue="home" aria-label={`Tabs ${labels}`} testID={`tabs-${labels}`}>
          <TabBar.Item value="home" label="Home" icon={<Home />} testID={`tab-home-${labels}`} />
          <TabBar.Item value="alerts" label="Alerts" icon={<Bell />} badge={3} testID={`tab-alerts-${labels}`} />
          <TabBar.Item value="find" label="Find" icon={<Search />} testID={`tab-find-${labels}`} />
          <TabBar.Item value="settings" label="Settings" icon={<SettingsCog />} testID={`tab-settings-${labels}`} />
        </TabBar>
      ))}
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
