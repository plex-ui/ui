import { Button, TabView, Text, useTabViewScreen, useTheme } from "@plexui/react-native"
import { Grid, Home, Music, PlayCircle, Pulse, Stack } from "@plexui/react-native/icons"
import { useState } from "react"
import { Modal, Platform, ScrollView, View } from "react-native"

const HUES = [0, 30, 60, 120, 180, 210, 260, 300, 330, 20, 90, 200, 280, 350]

/** A tab's screen: a title over colored rows, for the glass to show what passes under it. */
function Page({ title, onClose }: { title: string; onClose: () => void }) {
  const { scrollProps, bottom } = useTabViewScreen()
  return (
    <ScrollView {...scrollProps} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: bottom + 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: Platform.OS === "ios" ? 0 : 48 }}>
        <Text variant="largeTitle" weight="bold">
          {title}
        </Text>
        <Button variant="soft" onPress={onClose} testID="tab-view-close">
          Close
        </Button>
      </View>
      {HUES.map((hue) => (
        <View key={hue} style={{ height: 72, borderRadius: 16, backgroundColor: `hsl(${hue}, 70%, 60%)` }} />
      ))}
    </ScrollView>
  )
}

/** A mini player: the accessory over the tabs, beside them once they minimize. */
function NowPlaying({ placement }: { placement: "regular" | "inline" }) {
  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 }}>
      <Music size={20} />
      <Text variant="subheadline" weight="medium" numberOfLines={1} style={{ flex: 1 }}>
        {placement === "inline" ? "Blinding Lights" : "Blinding Lights · The Weeknd"}
      </Text>
      <PlayCircle size={24} />
    </View>
  )
}

/** A tab view on the whole screen: the system's tab bar on an iPhone, or the kit's. */
export function TabViewSample() {
  const theme = useTheme()
  const [open, setOpen] = useState<"system" | "kit" | null>(null)
  const [tab, setTab] = useState("home")
  const close = () => setOpen(null)
  return (
    <View style={{ gap: 12 }}>
      <Button onPress={() => setOpen("system")} testID="tab-view-system">
        {theme.isIOS && Platform.OS === "ios" ? "System tab bar" : "Tab view"}
      </Button>
      {theme.isIOS && Platform.OS === "ios" ? (
        <Button variant="soft" onPress={() => setOpen("kit")} testID="tab-view-kit">
          Kit tab bar
        </Button>
      ) : null}
      <Modal visible={open != null} presentationStyle="fullScreen" animationType="slide" onRequestClose={close}>
        <TabView
          value={tab}
          onValueChange={setTab}
          system={open === "system"}
          minimizeBehavior="onScrollDown"
          accessory={(placement) => <NowPlaying placement={placement} />}
        >
          <TabView.Tab value="home" label="Home" icon={<Home />}>
            <Page title="Home" onClose={close} />
          </TabView.Tab>
          <TabView.Tab value="new" label="New" icon={<Grid />} badge={3}>
            <Page title="New" onClose={close} />
          </TabView.Tab>
          <TabView.Tab value="radio" label="Radio" icon={<Pulse />}>
            <Page title="Radio" onClose={close} />
          </TabView.Tab>
          <TabView.Tab value="library" label="Library" icon={<Stack />}>
            <Page title="Library" onClose={close} />
          </TabView.Tab>
          <TabView.Tab value="search" label="Search" role="search">
            <Page title="Search" onClose={close} />
          </TabView.Tab>
        </TabView>
      </Modal>
    </View>
  )
}
