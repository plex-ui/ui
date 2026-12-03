import { Button, IconButton, SegmentedControl, Text, ThemeProvider, Toolbar, useTheme, type BrandTheme } from "@plexui/react-native"
import { ChatCompose, Menu, SearchLg, SettingsCog, Voice } from "@plexui/react-native/icons"
import { useState } from "react"
import { View } from "react-native"
import { Backdrop, Row, Section } from "../demo"

// An explicit empty font map resets the gallery's Inter faces to the platform's system font in this sample alone.
const SYSTEM_FONTS = {}
type MaterialProfile = "default" | "custom" | "opaque" | "brand"
const MATERIAL_OPTIONS: { value: MaterialProfile; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "custom", label: "Custom" },
  { value: "opaque", label: "Opaque" },
  { value: "brand", label: "Brand" },
]
const MATERIAL_PROFILES: Record<MaterialProfile, BrandTheme | undefined> = {
  default: undefined,
  custom: {
    tokens: {
      "--toolbar-prominent-background": "#123456",
      "--toolbar-prominent-color": "#fedcba",
      "--button-prominent-glass-opacity": "0.5",
      "--toolbar-prominent-glass-opacity": "0.4",
      "--button-prominent-glass-detail-filter": "blur(2px)",
      "--button-prominent-glass-backdrop-filter": "blur(8px)",
      "--button-prominent-glass-backdrop-opacity": "0.6",
      "--toolbar-prominent-sheen": "none",
      "--button-prominent-glass-sheen": "none",
    },
  },
  opaque: { tokens: { "--button-prominent-glass-opacity": "1", "--toolbar-prominent-glass-opacity": "1" } },
  brand: { tokens: { "--toolbar-prominent-background": "#545ec9", "--button-prominent-glass-background": "#545ec9" } },
}
const CONVERSATIONS = [
  "Project notes",
  "Design ideas",
  "Release checklist",
  "Meeting agenda",
  "Component feedback",
  "Project notes",
]

type ActionsProps = { id: string; onAction: (action: string) => void }

/** The same bottom controls on each backdrop, with the bar providing their sizes and materials. */
function BottomActions({ id, onAction }: ActionsProps) {
  return (
    <Toolbar placement="bottom" safeArea={false} background="none" testID={`${id}-toolbar`}>
      <Toolbar.Leading>
        <Button variant="solid" onPress={() => onAction(`${id}-new-chat`)} testID={`${id}-new-chat`}>
          <ChatCompose />
          New chat
        </Button>
      </Toolbar.Leading>
      <Toolbar.Trailing>
        <Toolbar.Group testID={`${id}-group`}>
          <IconButton icon={<SearchLg />} accessibilityLabel="Search" onPress={() => onAction(`${id}-search`)} testID={`${id}-search`} />
          <IconButton icon={<SettingsCog />} accessibilityLabel="Settings" onPress={() => onAction(`${id}-settings`)} testID={`${id}-settings`} />
        </Toolbar.Group>
      </Toolbar.Trailing>
    </Toolbar>
  )
}

/** Repeated text continues behind the controls so the glass can be compared over content. */
function ConversationBackdrop({ id, onAction }: ActionsProps) {
  return (
    <View testID={`${id}-stage`} style={{ height: 280, overflow: "hidden" }}>
      <View style={{ gap: 24, padding: 16 }}>
        {CONVERSATIONS.map((title, index) => <Text key={index} numberOfLines={1}>{title}</Text>)}
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <BottomActions id={id} onAction={onAction} />
      </View>
    </View>
  )
}

function GlassButtonsContent({ material, onMaterialChange }: { material: MaterialProfile; onMaterialChange: (value: MaterialProfile) => void }) {
  const theme = useTheme()
  const ownFill = theme.color("--color-background-success-solid")
  const [pressed, setPressed] = useState({ action: "None", count: 0 })
  const record = (action: string) => setPressed((value) => ({ action, count: value.count + 1 }))
  return (
    <View testID="glass-buttons-sample" style={{ backgroundColor: theme.colors.background }}>
      <Section title="Top bar">
        <Toolbar safeArea={false} background="none" testID="glass-buttons-top-toolbar">
          <Toolbar.Leading>
            <IconButton icon={<Menu />} accessibilityLabel="Menu" onPress={() => record("top-menu")} testID="glass-buttons-top-menu" />
          </Toolbar.Leading>
          <Toolbar.Trailing>
            <Toolbar.Group testID="glass-buttons-top-group">
              <IconButton icon={<Voice />} accessibilityLabel="Voice" onPress={() => record("top-voice")} testID="glass-buttons-top-voice" />
              <IconButton icon={<SettingsCog />} accessibilityLabel="Settings" onPress={() => record("top-settings")} testID="glass-buttons-top-settings" />
            </Toolbar.Group>
          </Toolbar.Trailing>
        </Toolbar>
      </Section>
      <Section title="Bottom bar over text">
        <ConversationBackdrop id="glass-buttons-plain" onAction={record} />
      </Section>
      <Section title="Bottom bar over color">
        <Backdrop>
          <ConversationBackdrop id="glass-buttons-color" onAction={record} />
        </Backdrop>
      </Section>
      <Section title="Standalone glass" note="The same solid accent button outside a toolbar.">
        <Row>
          <Button color="accent" variant="solid" mobileMaterial="glass" size="xl" onPress={() => record("standalone")} testID="glass-buttons-standalone">
            <ChatCompose />
            New chat
          </Button>
        </Row>
        <Backdrop>
          <Row>
            <Button color="accent" variant="solid" mobileMaterial="glass" size="xl" onPress={() => record("standalone-color")} testID="glass-buttons-standalone-color">
              <ChatCompose />
              New chat
            </Button>
          </Row>
        </Backdrop>
      </Section>
      <Section title="Material">
        <SegmentedControl
          aria-label="Material profile"
          value={material}
          onChange={(value) => {
            onMaterialChange(value)
            record(`material-${value}`)
          }}
        >
          {MATERIAL_OPTIONS.map(({ value, label }) => (
            <SegmentedControl.Tab key={value} value={value} testID={`glass-buttons-material-${value}`}>
              {label}
            </SegmentedControl.Tab>
          ))}
        </SegmentedControl>
      </Section>
      <Section title="Exclusions">
        <Toolbar safeArea={false} background="none" testID="glass-buttons-exclusions-toolbar">
          <Toolbar.Leading>
            <Button variant="solid" mobileMaterial="flat" onPress={() => record("toolbar-flat")} testID="glass-buttons-toolbar-flat">Flat</Button>
          </Toolbar.Leading>
          <Toolbar.Content>
            <Button variant="solid" disabled onPress={() => record("toolbar-disabled")} testID="glass-buttons-toolbar-disabled">Disabled</Button>
          </Toolbar.Content>
          <Toolbar.Trailing>
            <Toolbar.Group testID="glass-buttons-solid-group">
              <Button variant="solid" onPress={() => record("group-solid")} testID="glass-buttons-group-solid">Group</Button>
            </Toolbar.Group>
          </Toolbar.Trailing>
        </Toolbar>
        <Row>
          <Button color="accent" variant="solid" mobileMaterial="glass" size="xl" disabled onPress={() => record("standalone-disabled")} testID="glass-buttons-standalone-disabled">New chat</Button>
        </Row>
      </Section>
      {/* These explicit surface styles exercise the public override contract, not the sample's default materials. */}
      <Section title="Surface overrides">
        <Toolbar safeArea={false} background="none" testID="glass-buttons-style-toolbar">
          <Toolbar.Leading>
            <Button variant="solid" style={{ backgroundColor: ownFill }} onPress={() => record("style-fill")} testID="glass-buttons-style-fill">Own fill</Button>
          </Toolbar.Leading>
          <Toolbar.Trailing>
            <Button variant="solid" style={{ borderRadius: 0, borderTopLeftRadius: theme.length("--radius-xl") }} onPress={() => record("style-corners")} testID="glass-buttons-style-corners">Own corners</Button>
          </Toolbar.Trailing>
        </Toolbar>
        <View testID="glass-buttons-style-fill-reference" style={{ backgroundColor: ownFill }}>
          <Text color={theme.color("--color-text-success-solid")}>Reference fill</Text>
        </View>
      </Section>
      <Section title="Actions">
        <Text testID="glass-buttons-action">Last action: {pressed.action}</Text>
        <Text testID="glass-buttons-count">Presses: {pressed.count}</Text>
      </Section>
    </View>
  )
}

/** Open with `screen=bars&open=glass-buttons`; the ordinary bars gallery and its snapshots keep their own layout. */
export function GlassButtonsSample() {
  const [material, setMaterial] = useState<MaterialProfile>("default")
  return (
    <ThemeProvider fonts={SYSTEM_FONTS} brand={MATERIAL_PROFILES[material]}>
      <GlassButtonsContent material={material} onMaterialChange={setMaterial} />
    </ThemeProvider>
  )
}
