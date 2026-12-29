import { memo, useContext, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from "react"
import { Animated, Image, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from "react-native"
import anna from "../../assets/people/anna.jpg"
import { setToastPlacement, useToastPlacement } from "../toastPlacement"
import mia from "../../assets/people/mia.jpg"
import Svg, { Circle } from "react-native-svg"
import { PictureChoice, TextLink, ActionSheet, ActionTiles, useActionTilesMetrics, useSheetScrim, robotoFonts, createTheme, Alert, Attachment, AttachmentGroup, CommentPin, ReactionChip, MentionList, Textarea, ImageViewer, IntroHeader, ProgressSteps, cardMetrics, ContextMenu, pageControlMetrics, Avatar, AvatarGroup, AvatarStrip, Badge, BottomActions, BottomSheet, Button, Card, useCardMetrics, Checkbox, RadioGroup, Chip, Composer, ConversationList, DatePicker, Dialog, ElasticScrollView, Field, InputGroup, EmojiKeyboard, EmptyMessage, FieldNote, FieldSuccess, IconButton, Input, List, ListItem, OTPInput, Pager, ListStack, Menu, Message, NavigationButton, OverlayRestore, PageControl, ScrollEdge, SegmentedControl, Spoiler, SectionHeading, Select, Skeleton, Slider, Switch, SystemKeyboard, TabBar, Text, ThemeProvider, Tip, Toolbar, Tooltip, useToolbarMetrics, useBottomActionsMetrics, usePageMetrics, useListMetrics, useChipMetrics, useComposerMetrics, SCROLL_EDGE, useTabBarMetrics, useKeyboardInset, useSheetBounds, useSheetInset, useSheetScroll, useSheetSide, useTipSpotlightScrim, useTheme, toast, FloatingLabelInput, TextField, LoadingIndicator, type DialogAccuracy, type DialogPermission } from "@plexui/react-native"
import { SafeAreaInsetsContext } from "react-native-safe-area-context"
import TablerFlameFilled from "@plexui/react-native/icons/tabler/FlameFilled"
import { Bell, Bolt, Chat, MapPin, CheckCircle, Clip, DotsHorizontal, EditPencil, Filter, Folder, Heart, Home, Keyboard, Phone, RemoveTrash, Search, SettingsCog, Share, SimpleSmile, ThumbDown, ThumbUp, VerifiedFilled, VideoGrid } from "@plexui/react-native/icons"
import { EMOJI_GROUPS, EMOJIS } from "../emoji"
import lake from "../../assets/lake.jpg"
import appIcon from "../../assets/icon.png"
import { createTokenResolver, tokenLayers } from "@plexui/styles/tokens"

/** The kit's own tracking expression, as a brand may set it again to keep it on Roboto. */
const KIT_TRACKING = String(createTokenResolver(tokenLayers, { width: 393, highDensity: true, reducedMotion: false }).get("--font-sans-tracking", "light"))

/** Android's tracking under Roboto in a theme made by hand whose resolver sets its own (-0.02em, at 16). */
const FACTORY_TRACKING = createTheme({
  resolver: createTokenResolver(tokenLayers, { width: 393, highDensity: true, reducedMotion: false }, { "--font-sans-tracking": "-0.02em" }),
  scheme: "light",
  platform: "android",
  fonts: robotoFonts,
}).tracking(16)

const ALERTS = [
  { value: "messages", label: "Messages" },
  { value: "mentions", label: "Mentions" },
  { value: "reactions", label: "Reactions" },
  { value: "calls", label: "Calls" },
]
const LOOK = [
  { value: "light", label: "Light", group: "theme" },
  { value: "dark", label: "Dark", group: "theme" },
  { value: "automatic", label: "Automatic", group: "theme" },
  { value: "small", label: "Small", group: "size" },
  { value: "default", label: "Default", group: "size" },
  { value: "large", label: "Large", group: "size" },
  { value: "en", label: "English", group: "language" },
  { value: "fr", label: "Français", group: "language" },
  { value: "de", label: "Deutsch", group: "language" },
]
const LOOK_GROUPS = [
  { key: "size", label: "Text size" },
  { key: "language", label: "Language", submenu: true },
]
const CURRENCIES = [
  { value: "usd", label: "US Dollar" },
  { value: "eur", label: "Euro" },
]

/**
 * Measured probes, outside the screenshots: a ListStack with a block between its sections, a pressable label badge, a
 * close and a group in clear glass in a bar over a color, a sheet whose bar has a word for its action, and popover
 * tips at floating bars of one side (one at a button by the screen's side), over a page and over a color.
 */
/**
 * A count at the end of the line under a section (`footerAction`) whatever the section says at its start, and the same
 * line under content that is not a list (FieldNote); a theme nested later reads Reduce Motion on its first frame.
 */
type KeyProbeKind = "code" | "mirror-mount" | "mirror-later" | "standing" | "mirror-hidden"

/** A drawn keyboard with a code to offer, or a linked view's field to stand up for, and its inset as it publishes it */
function KeyboardProbe({ kind }: { kind: KeyProbeKind }) {
  const [done, setDone] = useState("")
  const [mirror, setMirror] = useState<{ kind: "text" } | null>(kind === "mirror-mount" || kind === "mirror-hidden" ? { kind: "text" } : null)
  const inset = useKeyboardInset()
  return (
    <View testID="kbd-probe" style={{ gap: 8 }}>
      {kind === "code" ? <OTPInput testID="kbd-otp" onComplete={setDone} /> : null}
      <Text testID="kbd-done">{done || "none"}</Text>
      <Text testID="kbd-inset">{String(Math.round(inset))}</Text>
      {/* A save with the keys up: the toast stands over them */}
      <Button size="sm" onPress={() => toast.success("Saved", { description: "Your profile is up to date" })} testID="kbd-toast">
        Save
      </Button>
      {kind === "code" ? null : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button size="sm" onPress={() => setMirror({ kind: "text" })} testID="kbd-mirror-on">
            Mirror on
          </Button>
          <Button size="sm" onPress={() => setMirror(null)} testID="kbd-mirror-off">
            Mirror off
          </Button>
          <Input placeholder="Own" accessibilityLabel="Own field" testID="kbd-own" />
        </View>
      )}
      {/* A hidden keyboard mounted with a mirrored one, before it: the page wants none, so the mirror draws none */}
      {kind === "mirror-hidden" ? <SystemKeyboard mode="hidden" /> : null}
      <SystemKeyboard oneTimeCode={kind === "code" ? "482913" : undefined} mirror={mirror} rise={kind !== "standing"} />
    </View>
  )
}

/** An inline link held down: its press layer behind the words while held, on the web too (react-native-web's Text). */
function TextLinkPressProbe() {
  return (
    <Text testID="text-link-press-line">
      Read the <TextLink onPress={() => {}} testID="text-link-press">community guidelines</TextLink> before you post.
    </Text>
  )
}

function FooterCountProbe() {
  const [nested, setNested] = useState(false)
  return (
    <View style={{ gap: 12 }}>
      <List header="Name" footer="As it shows on your profile, to everyone you match with and to people nearby." footerAction="5/15" testID="foot-count">
        <ListItem label="Grace" />
      </List>
      <List error="Keep it under 15 characters." footerAction="18/15" testID="foot-count-error">
        <ListItem label="Grace Brewster Hopper" />
      </List>
      <List footer={<FieldSuccess>Looks good</FieldSuccess>} footerAction="5/15" testID="foot-count-success">
        <ListItem label="Grace" />
      </List>
      <View style={{ paddingHorizontal: 16 }}>
        <View style={{ height: 40, borderRadius: 12, backgroundColor: "#d9d9de" }} testID="field-note-content" />
        <FieldNote action="2/6" testID="field-note">
          Work more than one angle – add at least 4 photos.
        </FieldNote>
        <FieldNote testID="field-note-success">
          <FieldSuccess>4/6 photos added</FieldSuccess>
        </FieldNote>
        {/* A result at the line's end is the action's own: it keeps its type */}
        <FieldNote action={<FieldSuccess>Synced</FieldSuccess>} testID="field-note-action-success">
          2 of 6 added
        </FieldNote>
      </View>
      <Button variant="soft" color="secondary" onPress={() => setNested(true)} testID="mount-nested-theme">
        Mount a nested theme
      </Button>
      {nested ? (
        <ThemeProvider scheme="dark">
          <FirstFrameMotion />
        </ThemeProvider>
      ) : null}
    </View>
  )
}

/** What a nested theme says of Reduce Motion on its first frame, kept as it was then. */
function FirstFrameMotion() {
  const theme = useTheme()
  const [first] = useState(theme.reducedMotion)
  return <Text testID="nested-theme-motion">{first ? "reduce" : "motion"}</Text>
}

export function ProbesScreen() {
  const [presses, setPresses] = useState(0)
  const [segment, setSegment] = useState("day")
  const [sheet, setSheet] = useState(false)
  // The sheet's title: one that stands in the middle, one that must move off it, one that must be cut
  const [sheetTitle, setSheetTitle] = useState("Albums")
  const [heroSheet, setHeroSheet] = useState<false | "closable" | "fixed" | "page" | "actions" | "rows" | "backdrop" | "symbol" | "backdrop-kept" | "symbol-kept" | "backdrop-padded" | "backdrop-percent" | "symbol-percent" | "backdrop-late">(false)
  // The share comes once the sheet is open, its bounds not changing then
  const [lateShare, setLateShare] = useState(false)
  useEffect(() => {
    if (heroSheet !== "backdrop-late") return
    const timer = setTimeout(() => setLateShare(true), 400)
    return () => clearTimeout(timer)
  }, [heroSheet])
  const heroBehind = heroSheet === "backdrop" || heroSheet === "backdrop-kept" || heroSheet === "backdrop-padded" || heroSheet === "backdrop-percent" || heroSheet === "backdrop-late"
  const heroSymbol = heroSheet === "symbol" || heroSheet === "symbol-kept" || heroSheet === "symbol-percent"
  // A sheet with a page inside it, as a NavigationStack in an iOS sheet: Close and confirm on its root, Back and
  // confirm on its page
  const [paged, setPaged] = useState(false)
  const [sortPage, setSortPage] = useState(false)
  const [notePage, setNotePage] = useState(false)
  // A sheet mounted only while it shows (mounted open each time), its list scrolling in a view of its own
  const [ownScroll, setOwnScroll] = useState(false)
  const [sort, setSort] = useState("Distance")
  const [on, setOn] = useState(false)
  const [sync, setSync] = useState(false)
  const [tip, setTip] = useState<"send" | "send-round" | "rate" | "ask" | "solid" | null>(null)
  // Inline tips one after another in one place, as a tour: the welcome, the next, then none
  // A slider that is a List's row, as Settings' Balance
  const [balance, setBalance] = useState(0)
  const [timer, setTimer] = useState(1)
  const [dense, setDense] = useState(40)
  const [theme, setTheme] = useState("Light")
  // Selects at a row's end: the picks written as labels, options in groups, and the pickers in a sheet
  const [alerts, setAlerts] = useState(["messages"])
  const [look, setLook] = useState(["automatic", "default", "en"])
  const [sheetAlerts, setSheetAlerts] = useState(["messages"])
  const [currency, setCurrency] = useState("usd")
  // A stack's bar held part way through a move, for the layers to be measured
  const [move] = useState(() => new Animated.Value(0.5))
  const [direction, setDirection] = useState<"push" | "back">("push")
  const [moving, setMoving] = useState(true)
  // The bar's own Favorite keeps its ref through a move and after it
  const favorite = useRef<ComponentRef<typeof View>>(null)
  const [held, setHeld] = useState("")
  // A bar whose title gives way to a search field over the move: the move fades its parts, the search swaps at once
  const [searchMove, setSearchMove] = useState(false)
  const [autoCode, setAutoCode] = useState("")
  const [keyProbe, setKeyProbe] = useState<KeyProbeKind | null>(null)
  const toastPlacement = useToastPlacement()
  // A large title's bar over a scroll held at a point, told as a number or as an animated value
  const [collapseY, setCollapseY] = useState(0)
  const [collapseAnimated, setCollapseAnimated] = useState(false)
  const [collapseValue] = useState(() => new Animated.Value(0))
  const [collapseInline, setCollapseInline] = useState(false)
  const [collapseSubtitle, setCollapseSubtitle] = useState(false)
  const scrollTo = (y: number) => {
    setCollapseY(y)
    collapseValue.setValue(y)
  }
  // A floating bar of one side's items, its padding gone as a floating bar sets it, in a box the tip stands at
  const bare = { paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0 }
  // A bar with the platform's gutter (16 on a phone under 414) the move of a bar that sets 16 comes from
  const plainBar = (
    <Toolbar safeArea={false}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title>Mail</Toolbar.Title>
    </Toolbar>
  )
  // A bar 16 from the sides the move of a bar at 20 comes from: their back buttons stand apart
  const narrowBar = (
    <Toolbar safeArea={false} gutter={16}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title>Mail</Toolbar.Title>
    </Toolbar>
  )
  // The bar the move comes from, its Share with a tooltip held open: drawn only as copies, which open no overlay
  const mailBar = (
    <Toolbar safeArea={false}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title>Mail</Toolbar.Title>
      <Toolbar.Trailing>
        <Tooltip content="Share the mailbox" forceOpen testID="copy-tooltip">
          <IconButton icon={<Share />} accessibilityLabel="Share" />
        </Tooltip>
      </Toolbar.Trailing>
    </Toolbar>
  )
  return (
    <View style={{ gap: 24 }}>
      <SectionRoomLine />
      <TextLimitsProbe />
      {/* A slider that is a List's row, as Settings' Balance: L, the value and R over the track, a dot at each step */}
      <List header="Balance" testID="balance-list">
        <Slider
          min={-1}
          max={1}
          step={0.5}
          ticks
          marks={[
            { value: -1, label: "L" },
            { value: 0, label: balance.toFixed(2) },
            { value: 1, label: "R" },
          ]}
          value={balance}
          onChange={setBalance}
          testID="balance"
        />
      </List>
      {/* A stepped slider with a word at each step, a List's row with its footer: Telegram's SlideChooseView on Android */}
      <List header="Set timer" footer="The photo goes once it has been seen this long" testID="timer-list">
        <Slider
          min={0}
          max={4}
          step={1}
          ticks
          marks={["Off", "3s", "10s", "30s", "1m"].map((label, value) => ({ value, label }))}
          value={timer}
          onChange={setTimer}
          aria-label="Timer"
          testID="timer"
        />
      </List>
      {/* Ticks too dense for a dot each: the plain track */}
      <List testID="dense-ticks-list">
        <Slider min={0} max={100} step={0.01} ticks value={dense} onChange={setDense} aria-label="Fine" testID="dense-ticks" />
      </List>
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
        {/* A verified photo's label: a short slanted light crosses its outline now and then, or runs round it */}
        <View style={{ backgroundColor: "#2b2224", padding: 12, borderRadius: 12, flexDirection: "row", gap: 12 }}>
          <Badge variant="label" mobileMaterial="clear" glint testID="badge-glint">
            Verified
          </Badge>
          <Badge variant="label" mobileMaterial="clear" glint={{ motion: "orbit" }} testID="badge-glint-orbit">
            Verified
          </Badge>
          <Badge variant="label" mobileMaterial="clear" glint={{ color: "#FFD37A", width: 2, glow: true, pause: 500 }} testID="badge-glint-sweep-look">
            Gold
          </Badge>
        </View>
        {/* A glint hidden and shown again goes on */}
        <GlintHidden />
        {/* A spectrum: the whole outline in colors flowing round it, as Spotify rings its Wrapped chip */}
        <View style={{ backgroundColor: "#121212", padding: 12, borderRadius: 12, flexDirection: "row", gap: 12 }}>
          <Badge variant="label" size="xl" weight="bold" glint={{ motion: "spectrum" }} testID="badge-glint-spectrum">
            Wrapped
          </Badge>
          <Badge variant="label" size="xl" glint={{ motion: "spectrum", colors: ["red", "rgba(0, 0, 255, 0.5)"], width: 2, glow: true }} testID="badge-glint-spectrum-look">
            Own
          </Badge>
          <Badge variant="label" size="xl" glint={{ motion: "spectrum", glow: false }} testID="badge-glint-spectrum-plain">
            Plain
          </Badge>
        </View>
        {/* A glass capsule lifts under the finger, as Maps' filters */}
        <View style={{ flexDirection: "row", padding: 8, backgroundColor: "#ECECF1", borderRadius: 8 }}>
          <Chip appearance="glass" menu onPress={() => {}} testID="glass-lift">
            All Cuisines
          </Chip>
          <Chip appearance="glass" onPress={() => {}} style={{ transform: [{ translateX: 24 }] }} testID="glass-lift-moved">
            Moved
          </Chip>
        </View>
        {/* A label's and a counter's sizes */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {(["sm", "md", "lg", "xl"] as const).map((size) => (
            <Badge key={size} variant="label" size={size} testID={`badge-label-${size}`}>
              New
            </Badge>
          ))}
          <Badge variant="counter" size="lg" testID="badge-counter-lg">
            8
          </Badge>
        </View>
        {/* The case and its optical centre, and a weight of its own */}
        <View style={{ flexDirection: "row", gap: 8, backgroundColor: "#FFFFFF", padding: 8, borderRadius: 8 }}>
          <Badge pill size="sm" testID="badge-case-none">
            Online
          </Badge>
          <Badge pill size="sm" textCase="lowercase" testID="badge-case-lower">
            Online
          </Badge>
          <Badge pill size="sm" textCase="uppercase" weight="bold" testID="badge-case-upper">
            Online
          </Badge>
        </View>
        <View style={{ backgroundColor: "#2b2224", padding: 12, borderRadius: 12 }}>
          <Badge variant="label" mobileMaterial="clear" glint={{ motion: "orbit", color: "#FFD37A", width: 2, glow: true }} testID="badge-glint-look">
            Gold
          </Badge>
        </View>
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
        {/* The send tip with its corners kept round, its arrow clear of them */}
        <Button size="sm" onPress={() => setTip("send-round")} testID="open-tip-send-round">
          Round tip
        </Button>
        {/* A popover tip with buttons: a soft secondary one on its glass takes the alert's fill */}
        <Tip.Popover
          open={tip === "ask"}
          onOpenChange={(open) => setTip(open ? "ask" : null)}
          title="Turn on notifications"
          description="Get a message when someone replies."
          mobileActions="buttons"
          actions={
            <>
              <Button color="secondary" variant="soft" testID="ask-later">
                Not now
              </Button>
              <Button color="accent" testID="ask-on">
                Turn on
              </Button>
            </>
          }
          testID="tip-ask"
        >
          <Button size="sm" onPress={() => setTip("ask")} testID="open-tip-ask">
            Ask tip
          </Button>
        </Tip.Popover>
      </View>
      <View style={{ height: 220, justifyContent: "flex-end", backgroundColor: "#C8966E" }} testID="tip-stage">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 8, paddingHorizontal: 16 }}>
          <Tip.Popover
            open={tip === "send" || tip === "send-round"}
            onOpenChange={(open) => setTip(open ? "send" : null)}
            side="top"
            keepCorners={tip === "send-round"}
            title="Send a copy"
            description="Share it with a friend."
            testID="tip-send"
          >
            <View testID="send-box">
              <Toolbar placement="bottom" background="none" safeArea={false} style={bare} testID="send-bar">
                <Toolbar.Leading>
                  <Button testID="send">Send</Button>
                </Toolbar.Leading>
              </Toolbar>
            </View>
          </Tip.Popover>
          {/* A solid tip over the color: the opaque elevated surface, nothing blurred under it */}
          <Tip.Popover open={tip === "solid"} onOpenChange={(open) => setTip(open ? "solid" : null)} side="top" material="solid" title="Pick a filter" description="Show only what you want to see." testID="tip-solid">
            <Button size="sm" onPress={() => setTip("solid")} testID="open-tip-solid">
              Solid
            </Button>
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
      {/* An inline tip with buttons: TipKit's card and its actions side by side, each its Button's own look */}
      <Tip
        title="Turn on notifications"
        description="Get a message when someone replies."
        mobileActions="buttons"
        actions={
          <>
            <Button color="secondary" variant="soft" testID="inline-later">
              Not now
            </Button>
            <Button color="accent" testID="inline-on">
              Turn on
            </Button>
          </>
        }
        testID="tip-inline"
      />
      {/* An arrow near the tip's start: TipKit's corner gives way to it; keepCorners keeps the corner round, the arrow
          clear of it */}
      {/* A brand's own tip fill, on Android too (one that reads on a plain page) */}
      <ThemeProvider brand={{ tokens: { "--tip-mobile-background": "#EEF0F3" } }}>
        <Tip title="Brand fill" description="A tip on the brand's own fill." testID="tip-brand-fill" />
      </ThemeProvider>
      <Tip arrowEdge="top" arrowOffset={12} title="Filter" description="Show only what you want to see." testID="tip-corner-yield" />
      <Tip arrowEdge="top" arrowOffset={12} keepCorners title="Filter" description="Show only what you want to see." testID="tip-corner-keep" />
      {/* A side arrow on a title-only tip: an edge too short for both corners whole and the arrow's foot */}
      <Tip arrowEdge="left" keepCorners title="Filter" testID="tip-corner-side" />
      {/* Compact actions: a Button's own size, across its share or at its own width */}
      <Tip
        title="Go further"
        description="See who liked you first."
        mobileActions="buttons"
        actions={
          <Button size="sm" color="accent" testID="compact-upgrade">
            Upgrade
          </Button>
        }
        testID="tip-compact"
      />
      <Tip
        title="Go further"
        description="See who liked you first."
        mobileActions="buttons"
        actions={
          <Button size="sm" block={false} color="accent" testID="compact-upgrade-own">
            Upgrade
          </Button>
        }
        testID="tip-compact-own"
      />
      {/* A compact action beside TipKit's capsule: each its own height */}
      <Tip
        title="Go further"
        description="See who liked you first."
        mobileActions="buttons"
        actions={
          <>
            <Button color="secondary" variant="soft" testID="mixed-later">
              Not now
            </Button>
            <Button size="sm" color="accent" testID="mixed-upgrade">
              Upgrade
            </Button>
          </>
        }
        testID="tip-compact-mixed"
      />
      {/* A stack's bar over a move from Mail to Inbox: the back stays, the trailing button crossfades, the titles move */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[0, 0.5, 1].map((value) => (
          <Button key={value} size="sm" onPress={() => move.setValue(value)} testID={`move-${value}`}>
            {`At ${value}`}
          </Button>
        ))}
        <Button size="sm" onPress={() => setDirection((old) => (old === "push" ? "back" : "push"))} testID="move-direction">
          {direction}
        </Button>
        <Button size="sm" onPress={() => setMoving((old) => !old)} testID="move-toggle">
          {moving ? "Moving" : "Still"}
        </Button>
        <Button size="sm" onPress={() => setHeld(favorite.current ? "ref held" : "ref lost")} testID="move-ref">
          {held || "Ref"}
        </Button>
      </View>
      {/* A menu over a ground a test colors: the tone of its clear glass over a color */}
      {/* The large control's glass and its thumb over a ground the test sets */}
      <View style={{ height: 150, backgroundColor: "#000000", paddingTop: 50, alignItems: "center" }} testID="seg-glass-stage">
        <SegmentedControl aria-label="Time of day" value={segment} onChange={setSegment} testID="seg-glass">
          <SegmentedControl.Tab value="day">Day</SegmentedControl.Tab>
          <SegmentedControl.Tab value="night">Night</SegmentedControl.Tab>
        </SegmentedControl>
      </View>
      {/* The trigger far from the stage's sides, so the glass blurs the ground alone; the menu stands on it and hides it */}
      <View style={{ height: 400, backgroundColor: "#000000", paddingTop: 80 }} testID="menu-glass-stage">
        <Menu>
          <Menu.Trigger style={{ alignSelf: "center" }}>
            <Button size="sm" testID="open-menu-glass">
              Glass menu
            </Button>
          </Menu.Trigger>
          <Menu.Content testID="menu-glass">
            <Menu.Item>Camera</Menu.Item>
            <Menu.Item>Photo Library</Menu.Item>
            <Menu.Item>Files</Menu.Item>
          </Menu.Content>
        </Menu>
      </View>
      {/* A menu over rows of words: its glass blurs them to its very edge, where Chrome's backdrop blur thins */}
      <View style={{ height: 300, backgroundColor: "#000000", paddingTop: 40 }} testID="menu-rows-stage">
        <View style={[StyleSheet.absoluteFill, { paddingTop: 30, paddingHorizontal: 16, gap: 12 }]} pointerEvents="none">
          {Array.from({ length: 8 }, (_, index) => (
            <Text key={index} color="#ffffff" numberOfLines={1}>
              Row {index + 1} and a long line of words that runs past the menu
            </Text>
          ))}
        </View>
        <Menu>
          <Menu.Trigger style={{ alignSelf: "center" }}>
            <Button size="sm" testID="open-menu-rows">
              Rows menu
            </Button>
          </Menu.Trigger>
          <Menu.Content testID="menu-rows">
            <Menu.Item>Rename</Menu.Item>
            <Menu.Item>Resend invite</Menu.Item>
            <Menu.Item danger>Delete</Menu.Item>
          </Menu.Content>
        </Menu>
      </View>
      {/* A full-width button that opens a menu: the menu stands on it and it is gone meanwhile, as iOS 27.2's */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 24 }} testID="menu-wide-stage">
        <Menu>
          <Menu.Trigger style={{ alignSelf: "stretch" }}>
            <Button block testID="open-menu-wide">
              Open email app
            </Button>
          </Menu.Trigger>
          <Menu.Content testID="menu-wide">
            <Menu.Item>Mail</Menu.Item>
            <Menu.Item>Gmail</Menu.Item>
            <Menu.Item>Outlook</Menu.Item>
          </Menu.Content>
        </Menu>
      </View>
      {/* A tour's inline tips in one place: each takes the one before's place, the last goes, the block under them moves */}
      <TipGroupProbe />
      <TipSpotlightGroupProbe />
      {/* A menu round the bar, its trigger in the bar: the bar's copies leave the trigger it measures alone */}
      <View style={{ height: 80, overflow: "hidden" }} testID="move-stage">
        <Menu>
          <Toolbar
            safeArea={false}
            testID="move-bar"
            transition={moving ? { from: mailBar, progress: move, direction } : undefined}
          >
            <Toolbar.Leading>
              <NavigationButton action="back" />
            </Toolbar.Leading>
            <Toolbar.Title>Inbox</Toolbar.Title>
            <Toolbar.Trailing>
              <Menu.Trigger>
                <IconButton ref={favorite} icon={<Heart />} accessibilityLabel="Favorite" />
              </Menu.Trigger>
            </Toolbar.Trailing>
          </Toolbar>
          <Menu.Content>
            <Menu.Item testID="move-menu-pin">Pin</Menu.Item>
          </Menu.Content>
        </Menu>
      </View>
      {/* A move between a bar that sets 16 and one that keeps the platform's 16: they share their back button */}
      <View style={{ height: 80, overflow: "hidden" }}>
        <Toolbar safeArea={false} gutter={16} testID="same-gutter-move-bar" transition={moving ? { from: plainBar, progress: move, direction } : undefined}>
          <Toolbar.Leading>
            <NavigationButton action="back" />
          </Toolbar.Leading>
          <Toolbar.Title>Inbox</Toolbar.Title>
        </Toolbar>
      </View>
      {/* A move between bars of other gutters: their back buttons cross-fade rather than jump sideways */}
      <View style={{ height: 80, overflow: "hidden" }}>
        <Toolbar safeArea={false} gutter={20} testID="gutter-move-bar" transition={moving ? { from: narrowBar, progress: move, direction } : undefined}>
          <Toolbar.Leading>
            <NavigationButton action="back" />
          </Toolbar.Leading>
          <Toolbar.Title>Inbox</Toolbar.Title>
        </Toolbar>
      </View>
      <View style={{ height: 80 }}>
        <Toolbar safeArea={false} testID="still-bar">
          <Toolbar.Leading>
            <NavigationButton action="back" />
          </Toolbar.Leading>
          <Toolbar.Title>Inbox</Toolbar.Title>
          <Toolbar.Trailing>
            <IconButton icon={<Heart />} accessibilityLabel="Favorite" />
          </Toolbar.Trailing>
        </Toolbar>
      </View>
      {/* A code field focused on opening with part of its code in it, then with all of it */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" onPress={() => setAutoCode("123")} testID="otp-autofocus-partial">
          Code 123
        </Button>
        <Button size="sm" onPress={() => setAutoCode("123456")} testID="otp-autofocus-full">
          Code 123456
        </Button>
      </View>
      {autoCode ? <OTPInput key={autoCode} value={autoCode} autoFocus testID="otp-autofocus" /> : null}
      {/* The drawn keyboard offering a code from the messages, and standing up for a linked view's field */}
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Button size="sm" onPress={() => setKeyProbe("code")} testID="kbd-code-open">
          Code keys
        </Button>
        <Button size="sm" onPress={() => setKeyProbe("mirror-mount")} testID="kbd-mirror-mount">
          Mirror at mount
        </Button>
        <Button size="sm" onPress={() => setKeyProbe("mirror-later")} testID="kbd-mirror-later">
          Mirror later
        </Button>
        <Button size="sm" onPress={() => setToastPlacement(toastPlacement === "top" ? "bottom" : "top")} testID="toast-placement">
          {toastPlacement === "top" ? "Toasts at the bottom" : "Toasts from the top"}
        </Button>
        <Button size="sm" onPress={() => toast("Saved to Photos")} testID="toast-probe">
          Toast
        </Button>
        {/* A toast with a picture: an app's new icon, as Telegram's bulletin confirms one */}
        <Button size="sm" onPress={() => toast("App icon changed to Plex", { image: appIcon })} testID="toast-image-probe">
          Toast with a picture
        </Button>
        <Button size="sm" onPress={() => setKeyProbe("standing")} testID="kbd-standing">
          Standing keys
        </Button>
        <Button size="sm" onPress={() => setKeyProbe("mirror-hidden")} testID="kbd-mirror-hidden">
          Mirror under a hidden keyboard
        </Button>
      </View>
      {keyProbe ? <KeyboardProbe key={keyProbe} kind={keyProbe} /> : null}
      <Button size="sm" onPress={() => setSearchMove((old) => !old)} testID="swap-toggle">
        {searchMove ? "Search" : "Title"}
      </Button>
      <View style={{ height: 80, overflow: "hidden" }}>
        <Toolbar
          safeArea={false}
          testID="swap-bar"
          transition={
            searchMove
              ? {
                  from: (
                    // A trigger whose menu the old screen set round its bar: the new screen has none
                    <Toolbar safeArea={false}>
                      <Toolbar.Title>Mail</Toolbar.Title>
                      <Toolbar.Trailing>
                        <Menu.Trigger>
                          <Button size="sm" variant="ghost">
                            Sort
                          </Button>
                        </Menu.Trigger>
                      </Toolbar.Trailing>
                    </Toolbar>
                  ),
                  progress: move,
                }
              : undefined
          }
        >
          {searchMove ? (
            <Toolbar.Content fill>
              <Input variant="soft" pill placeholder="Search" accessibilityLabel="Search mail" />
            </Toolbar.Content>
          ) : (
            <Toolbar.Title>Mail</Toolbar.Title>
          )}
        </Toolbar>
      </View>
      {/* A large title riding a scroll: up under the controls, its row stopping under them, the title turning inline */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[-20, 0, 30, 60, 200].map((y) => (
          <Button key={y} size="sm" onPress={() => scrollTo(y)} testID={`collapse-${y}`}>
            {`Y ${y}`}
          </Button>
        ))}
        <Button size="sm" onPress={() => setCollapseAnimated((old) => !old)} testID="collapse-kind">
          {collapseAnimated ? "Animated" : "Number"}
        </Button>
        <Button size="sm" onPress={() => setCollapseInline((old) => !old)} testID="collapse-style">
          {collapseInline ? "Inline" : "Large"}
        </Button>
        <Button size="sm" onPress={() => setCollapseSubtitle((old) => !old)} testID="collapse-subtitle">
          {collapseSubtitle ? "Subtitle" : "No subtitle"}
        </Button>
      </View>
      <View style={{ height: 240, overflow: "hidden" }} testID="collapse-stage">
        <Toolbar safeArea={false} titleStyle={collapseInline ? "inline" : "large"} scrollY={collapseAnimated ? collapseValue : collapseY} testID="collapse-bar">
          <Toolbar.Title subtitle={collapseSubtitle ? "24 orders" : undefined}>Orders</Toolbar.Title>
          <Toolbar.Trailing>
            <IconButton icon={<Share />} accessibilityLabel="Share" testID="collapse-share" />
          </Toolbar.Trailing>
          <Toolbar.Row>
            <Input variant="soft" pill placeholder="Search" accessibilityLabel="Search orders" testID="collapse-field" />
          </Toolbar.Row>
        </Toolbar>
      </View>
      <TitleShownProbe />
      <CardTitleProbe />
      <SkeletonStillProbe />
      <SectionHeadingProbe />
      <MetricsProbe />
      <ThemeProvider platform="android">
        <MetricsProbe android />
      </ThemeProvider>
      <CapInsetProbe />
      {/* A brand's own face says its metrics */}
      <ThemeProvider brand={{ tokens: { "--font-metrics-georgia": "0.917 0.219 0.692" } }}>
        <CapInsetProbe brand />
      </ThemeProvider>
      {/* The docs' face, a CSS variable; the system face under Android's look, which a Mac's browser draws in SF */}
      <ThemeProvider fonts={{ sans: "var(--font-sans)" }}>
        <CapInsetProbe kind="variable" />
      </ThemeProvider>
      <ThemeProvider platform="android" fonts={{ sans: "system-ui" }}>
        <CapInsetProbe kind="android" />
      </ThemeProvider>
      {/* Faces the page's own CSS sets: a variable alone, and one at the end of a stack */}
      <ThemeProvider fonts={{ sans: "System" }}>
        <CapInsetProbe kind="alias" />
      </ThemeProvider>
      <ThemeProvider fonts={{ sans: "var(--probe-face)" }}>
        <CapInsetProbe kind="page" />
        {/* An initial in a face a page's variable names keeps the variable, as its scope sets it */}
        <View testID="avatar-scoped-face" style={{ alignSelf: "flex-start" }}>
          <Avatar name="Ada Lovelace" size={40} />
        </View>
      </ThemeProvider>
      <ThemeProvider fonts={{ sans: "Inter_400Regular, var(--probe-fallback)" }}>
        <CapInsetProbe kind="stack" />
      </ThemeProvider>
      {/* Android's Roboto untracked (Telegram's), the kit's Inter tracked on Android too, a brand's own tracking kept */}
      <ThemeProvider platform="android" fonts={robotoFonts}>
        <Text testID="track-roboto">Roboto words</Text>
      </ThemeProvider>
      <ThemeProvider platform="android" fonts={{ sans: "system-ui" }}>
        <Text testID="track-system">System words</Text>
      </ThemeProvider>
      <ThemeProvider platform="android">
        <Text testID="track-inter">Inter words</Text>
      </ThemeProvider>
      <ThemeProvider platform="android" fonts={robotoFonts} brand={{ tokens: { "--font-sans-tracking": "-0.02em" } }}>
        <Text testID="track-own">Tracked words</Text>
      </ThemeProvider>
      {/* Inter first with Roboto as its fallback is drawn in Inter: tracked */}
      <ThemeProvider platform="android" fonts={{ sans: "Inter_400Regular, Roboto, sans-serif" }}>
        <Text testID="track-stack">Stacked words</Text>
      </ThemeProvider>
      {/* A brand that sets the kit's own tracking keeps it under Roboto */}
      <ThemeProvider platform="android" fonts={robotoFonts} brand={{ tokens: { "--font-sans-tracking": KIT_TRACKING } }}>
        <Text testID="track-kit">Kit-tracked words</Text>
      </ThemeProvider>
      {/* A theme made by hand with a tracking of its own keeps it under Roboto */}
      <Text testID="track-factory">{String(FACTORY_TRACKING)}</Text>
      <ListActionProbe />
      <PagerDragProbe />
      <PressCancelProbe />
      {/* Glass buttons floating over a tab bar, 118 to their top: the bottom edge raised to 46 above them */}
      <View style={{ height: 240, overflow: "hidden" }} testID="edge-reach-stage">
        {Array.from({ length: 12 }, (_, line) => (
          <Text key={line}>{`Line ${line + 1} under the floating buttons`}</Text>
        ))}
        <ScrollEdge edge="bottom" itemsTop={118} testID="edge-reach" />
      </View>
      <ElasticRowProbe />
      {/* A bar's two rows: the segments, and glass filters scrolling under them across the screen, as tall as they are */}
      <Toolbar safeArea={false} testID="rows-bar">
        <Toolbar.Title>Orders</Toolbar.Title>
        <Toolbar.Row>
          <SegmentedControl aria-label="Orders view" value="all" onChange={() => {}} block testID="rows-segments">
            <SegmentedControl.Tab value="all">All</SegmentedControl.Tab>
            <SegmentedControl.Tab value="paid">Paid</SegmentedControl.Tab>
          </SegmentedControl>
        </Toolbar.Row>
        <Toolbar.Row scroll testID="rows-filters">
          <Chip appearance="glass" icon={<Filter />} accessibilityLabel="Filters" testID="rows-filter" />
          <Chip appearance="glass" menu testID="rows-sort">
            Sort
          </Chip>
          {["Today", "Delivery", "Pickup", "Over $50"].map((name, index) => (
            <Chip key={name} appearance="glass" selected={index === 0} onSelectedChange={() => {}} testID={`rows-chip-${index}`}>
              {name}
            </Chip>
          ))}
          <Chip appearance="glass" size="sm" testID="rows-small">
            Small
          </Chip>
        </Toolbar.Row>
      </Toolbar>
      <PushedTabs />
      <MorphingTabs />
      <ZoomingSheet />
      <LateZoomSheet />
      {/* The same tabs with their labels and by their symbols alone */}
      {(["visible", "hidden"] as const).map((labels) => (
        <TabBar key={labels} labels={labels} background="none" safeArea={false} defaultValue="home" aria-label={`Tabs ${labels}`} testID={`tabs-${labels}`}>
          <TabBar.Item value="home" label="Home" icon={<Home />} testID={`tab-home-${labels}`} />
          <TabBar.Item value="alerts" label="Alerts" icon={<Bell />} badge={3} testID={`tab-alerts-${labels}`} />
          <TabBar.Item value="find" label="Find" icon={<Search />} testID={`tab-find-${labels}`} />
          <TabBar.Item value="settings" label="Settings" icon={<SettingsCog />} testID={`tab-settings-${labels}`} />
        </TabBar>
      ))}
      {/* Badges on icons the bar does not size: a kit icon at its own size, an icon of the app's own, a kit icon in a
          component of the app's, and a dot */}
      <TabBar background="none" safeArea={false} defaultValue="sized" aria-label="Own icons" testID="tabs-own-icons">
        <TabBar.Item value="sized" label="Sized" icon={<Heart size={22} />} badge={3} testID="tab-own-sized" />
        <TabBar.Item value="drawn" label="Drawn" icon={<OwnDot />} badge={12} testID="tab-own-drawn" />
        <TabBar.Item value="wrapped" label="Wrapped" icon={<WrappedChat />} badge={1} testID="tab-own-wrapped" />
        <TabBar.Item value="dot" label="Dot" icon={<Home />} badge testID="tab-own-dot" />
      </TabBar>
      <WheelProbes />
      <DateRowProbe />
      <LateFooterProbe />
      <BarMenusProbe />
      <RestoreProbe />
      <DisabledActionProbe />
      <GroupedToggleProbe />
      <FillStackProbe />
      <ClearOverColourProbe />
      <BarOverColourProbe />
      <ValueElementProbe />
      <TitledSheetProbe />
      <SystemPromptProbe />
      <PermissionPromptProbe />
      <DialogStackProbe />
      <DialogLongAnswerProbe />
      <SpinnerSizesProbe />
      <SpotlightProbe />
      <PersonRowsProbe />
      <AddonOffProbe />
      <ChecksAtStartProbe />
      <Button color="secondary" variant="soft" onPress={() => toast("Rules updated", { description: "Members now see the house rules before they join an event, and a host can add their own lines under them." })} testID="toast-described-plain">
        Toast with a description, no icon
      </Button>
      <RowEndsProbe />
      <CardFieldProbe />
      <FieldErrorsProbe />
      <HintActionsProbe />
      <Card variant="elevated" testID="elevated-card">
        <Card.Header>
          <Card.Title>Lifted card</Card.Title>
        </Card.Header>
      </Card>
      <TextLinesProbe />
      <IconPagesProbe />
      <SheetSearchProbe />
      <EmojiPanelProbe />
      <ComposerKeysProbe />
      {/* A long count on the button down keeps its digits, wider than the button */}
      <View style={{ paddingTop: 64 }} testID="probe-scroll-count">
        <Composer value="" onChangeText={() => undefined} onVoice={() => undefined} scrollButton={{ onPress: () => undefined, count: 12345 }} testID="probe-count" />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[
          ["Albums", "open-select-sheet"],
          ["Recently Deleted", "open-sheet-long"],
          ["Albums Shared With Your Family and Friends", "open-sheet-longer"],
        ].map(([name, id]) => (
          <Button
            key={id}
            size="sm"
            onPress={() => {
              setSheetTitle(name)
              setSheet(true)
            }}
            testID={id}
          >
            {name.split(" ")[0]}
          </Button>
        ))}
      </View>
      <BottomSheet
        open={sheet}
        onOpenChange={setSheet}
        title={sheetTitle}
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
      {/* A hero's media at the sheet's top, under Close, fading into the sheet: a red band as the picture */}
      <Button size="sm" onPress={() => setHeroSheet("closable")} testID="open-hero-sheet">
        {"What's New"}
      </Button>
      {/* Not dismissible: no Close, and on Android no bar at all over the media */}
      <Button size="sm" onPress={() => setHeroSheet("fixed")} testID="open-fixed-hero-sheet">
        {"What's New, kept"}
      </Button>
      {/* A page sheet led by its media: a distinct edge, the title and the description at the start */}
      <Button size="sm" onPress={() => setHeroSheet("page")} testID="open-page-hero-sheet">
        {"What's New, a page"}
      </Button>
      {/* The page's words on its action's line, a mark of the set over the media */}
      <Button size="sm" onPress={() => setHeroSheet("actions")} testID="open-actions-hero-sheet">
        {"What's New, by its action"}
      </Button>
      {/* A sheet of choices: the hero's words on its rows' line */}
      <Button size="sm" onPress={() => setHeroSheet("rows")} testID="open-rows-hero-sheet">
        {"What's New, over its rows"}
      </Button>
      {/* The media behind the symbol and the words, from the sheet's top, laid out as the symbol's hero */}
      <Button size="sm" onPress={() => setHeroSheet("backdrop")} testID="open-backdrop-hero-sheet">
        {"What's New, on its picture"}
      </Button>
      <Button size="sm" onPress={() => setHeroSheet("symbol")} testID="open-symbol-hero-sheet">
        {"What's New, a symbol"}
      </Button>
      {/* Not dismissible: on Android no bar, the grip's room over the picture */}
      <Button size="sm" onPress={() => setHeroSheet("backdrop-kept")} testID="open-backdrop-kept-hero-sheet">
        {"What's New, on its picture, kept"}
      </Button>
      <Button size="sm" onPress={() => setHeroSheet("symbol-kept")} testID="open-symbol-kept-hero-sheet">
        {"What's New, a symbol, kept"}
      </Button>
      {/* The app's contentStyle a padding shorthand: the backdrop still from the sheet's top */}
      <Button size="sm" onPress={() => setHeroSheet("backdrop-padded")} testID="open-backdrop-padded-hero-sheet">
        {"What's New, on its picture, padded"}
      </Button>
      {/* The app's contentStyle a percentage top: kept, the backdrop reaching over it */}
      <Button size="sm" onPress={() => setHeroSheet("backdrop-percent")} testID="open-backdrop-percent-hero-sheet">
        {"What's New, on its picture, a share"}
      </Button>
      <Button size="sm" onPress={() => setHeroSheet("symbol-percent")} testID="open-symbol-percent-hero-sheet">
        {"What's New, a symbol, a share"}
      </Button>
      <Button size="sm" onPress={() => {
          setLateShare(false)
          setHeroSheet("backdrop-late")
        }} testID="open-backdrop-late-hero-sheet">
        {"What's New, on its picture, a share later"}
      </Button>
      <BottomSheet
        open={heroSheet !== false}
        onOpenChange={(open) => setHeroSheet(open ? "closable" : false)}
        dismissible={heroSheet !== "fixed" && heroSheet !== "backdrop-kept" && heroSheet !== "symbol-kept"}
        hero={{
          media: heroSymbol ? undefined : <View testID="hero-picture" style={{ width: "100%", height: "100%", backgroundColor: "#E5484D" }} />,
          mediaPlacement: heroBehind ? "backdrop" : undefined,
          icon: heroBehind || heroSymbol || heroSheet === "rows" ? <Heart testID="hero-symbol" /> : undefined,
          // Over its rows the symbol large, iOS's 56 on both
          iconSize: heroSheet === "rows" ? "large" : undefined,
          // 4:3 on a 393 phone ends the media inside a pixel (294.75)
          mediaAspectRatio: 4 / 3,
          mediaEdge: heroSheet === "page" || heroSheet === "actions" ? "edge" : undefined,
          align: heroSheet === "page" || heroSheet === "actions" || heroSheet === "rows" ? "leading" : undefined,
          textInset: heroSheet === "actions" ? "actions" : heroSheet === "rows" ? "rows" : undefined,
          mediaIcon: heroSheet === "actions" ? <Heart testID="hero-mark" /> : undefined,
          title: "What's New",
          description: "Replies now quote the message they answer.",
        }}
        testID="hero-sheet"
        // A fixed height: the share coming later does not change the sheet's bounds
        detent={heroSheet === "backdrop-late" ? "large" : undefined}
        contentStyle={heroSheet === "backdrop-padded" ? { padding: 24 } : heroSheet === "backdrop-percent" || heroSheet === "symbol-percent" || (heroSheet === "backdrop-late" && lateShare) ? { paddingTop: "30%" } : undefined}
      >
        {heroSheet === "rows" ? (
          <List testID="hero-sheet-rows">
            <ListItem label="Replies" testID="hero-sheet-row" />
          </List>
        ) : (
          <Text testID="hero-sheet-body">Threads count their answers under each message.</Text>
        )}
        <BottomSheet.Footer>
          <Button block onPress={() => setHeroSheet(false)} testID="hero-sheet-done">
            Done
          </Button>
        </BottomSheet.Footer>
      </BottomSheet>
      <Button size="sm" onPress={() => setPaged(true)} testID="open-paged-sheet">
        Filters
      </Button>
      {/* The sheet's first opening on a page already open: the root under it live again once the page goes back */}
      <Button
        size="sm"
        onPress={() => {
          setSortPage(true)
          setPaged(true)
        }}
        testID="open-paged-sheet-on-page"
      >
        Filters on Sort
      </Button>
      <BottomSheet
        open={paged}
        onOpenChange={(next) => {
          setPaged(next)
          if (!next) {
            setSortPage(false)
            setNotePage(false)
          }
        }}
        title="Filters"
        detent="medium"
        action={<SideConfirm onPress={() => setPaged(false)} testID="paged-confirm" />}
        testID="paged-sheet"
      >
        <List>
          <ListItem label="Sort by" value={sort} onPress={() => setSortPage(true)} testID="paged-sort" />
          <ListItem label="Open now" />
          <ListItem label="Note" onPress={() => setNotePage(true)} testID="paged-note" />
        </List>
        {/* A page whose field takes the focus as it mounts keeps it there */}
        <BottomSheet.Page open={notePage} onOpenChange={setNotePage} title="Note" testID="paged-note-page">
          <Input autoFocus placeholder="A note" accessibilityLabel="Note" testID="paged-note-field" />
        </BottomSheet.Page>
        <BottomSheet.Page
          open={sortPage}
          onOpenChange={setSortPage}
          title="Sort by"
          action={<SideConfirm onPress={() => setPaged(false)} testID="paged-page-confirm" />}
          testID="paged-page"
        >
          <List>
            {["Distance", "Rating", "Price"].map((option) => (
              <ListItem key={option} label={option} selected={sort === option} onPress={() => setSort(option)} testID={`paged-${option.toLowerCase()}`} />
            ))}
          </List>
        </BottomSheet.Page>
      </BottomSheet>
      <Button size="sm" onPress={() => setOwnScroll(true)} testID="open-own-scroll-sheet">
        Own scroll
      </Button>
      {ownScroll ? (
        <BottomSheet open onOpenChange={(next) => setOwnScroll(next)} title="Places" detent="large" contentStyle={styles.ownScrollContent} testID="own-scroll-sheet">
          <OwnScrollList />
        </BottomSheet>
      ) : null}
      {/* Android: a selection in the ink, for a control the accent would stand out on; a brand's divider color */}
      <SegmentedControl aria-label="Results" value="all" onChange={() => {}} selectionColor="primary" testID="seg-ink">
        <SegmentedControl.Tab value="all">All</SegmentedControl.Tab>
        <SegmentedControl.Tab value="mine">Mine</SegmentedControl.Tab>
      </SegmentedControl>
      <ThemeProvider brand={{ tokens: { "--android-divider": "#8E7CC3" } }}>
        <List testID="divider-brand">
          <ListItem label="Lungs" />
          <ListItem label="Heart" />
        </List>
      </ThemeProvider>
      {/* A row whose menu picks an option is a picker (Select's chevrons on iOS); a menu of actions draws More */}
      <List testID="menu-rows">
        <ListItem
          label="Theme"
          value={theme}
          testID="picker-row"
          menu={
            <Menu.Content>
              {["Light", "Dark"].map((option) => (
                <Menu.Item key={option} checked={theme === option} onSelect={() => setTheme(option)}>
                  {option}
                </Menu.Item>
              ))}
            </Menu.Content>
          }
        />
        <ListItem
          label="Album"
          testID="actions-row"
          menu={
            <Menu.Content>
              <Menu.Item onSelect={() => undefined}>Rename</Menu.Item>
            </Menu.Content>
          }
        />
      </List>
      {/* Selects at a row's end: the picks as labels (under the label once they do not fit), groups, a sheet */}
      <List testID="select-rows">
        <ListItem
          label="Alerts"
          testID="alerts-row"
          trailing={
            <Select
              multiple
              aria-label="Alerts"
              options={ALERTS}
              value={alerts}
              onChange={(options) => setAlerts(options.map((option) => option.value))}
              valueDisplay="labels"
              placeholder="None"
              variant="ghost"
              block={false}
              testID="pick-alerts"
            />
          }
        />
        <ListItem
          label="Look"
          testID="look-row"
          trailing={
            <Select
              multiple
              aria-label="Look"
              options={LOOK}
              groups={LOOK_GROUPS}
              value={look}
              onChange={(options) => setLook(options.map((option) => option.value))}
              variant="ghost"
              block={false}
              testID="pick-look"
            />
          }
        />
        <ListItem
          label="Sheet"
          testID="sheet-row"
          trailing={
            <Select
              multiple
              picker="sheet"
              aria-label="Sheet alerts"
              title="Alerts"
              options={ALERTS}
              value={sheetAlerts}
              onChange={(options) => setSheetAlerts(options.map((option) => option.value))}
              variant="ghost"
              block={false}
              testID="pick-sheet"
            />
          }
        />
        <ListItem
          label="Currency"
          testID="currency-row"
          trailing={
            <Select
              picker="sheet"
              aria-label="Currency"
              options={CURRENCIES}
              value={currency}
              onChange={(option) => setCurrency(option.value)}
              variant="ghost"
              block={false}
              testID="pick-currency"
            />
          }
        />
      </List>
      {/* An app whose actions are its ink: the bar's prominent action takes --toolbar-prominent-* on both platforms */}
      <ThemeProvider
        brand={{ tokens: { "--toolbar-prominent-background": "#123456", "--toolbar-prominent-background-active": "#123456", "--toolbar-prominent-color": "#fedcba" } }}
      >
        <Toolbar safeArea={false}>
          <Toolbar.Title>Notes</Toolbar.Title>
          <Toolbar.Trailing>
            <IconButton variant="solid" icon={<Heart />} accessibilityLabel="Love" testID="prominent-ink" />
          </Toolbar.Trailing>
        </Toolbar>
      </ThemeProvider>
      {/* Counts in a color role of their own: a selection recolored to the ink through --color-background-accent-solid
          keeps the accent counts in the accent; the role's tokens color them apart */}
      <ThemeProvider brand={{ tokens: { "--color-background-accent-solid": "#111111" } }}>
        <SegmentedControl aria-label="View" value="day" onChange={() => {}} showBadges badgeColor="accent" testID="badge-role-accent">
          <SegmentedControl.Tab value="day" badge={3}>
            Day
          </SegmentedControl.Tab>
          <SegmentedControl.Tab value="week" badge={12}>
            Week
          </SegmentedControl.Tab>
        </SegmentedControl>
      </ThemeProvider>
      <ThemeProvider brand={{ tokens: { "--segmented-control-badge-background": "#123456", "--segmented-control-badge-color": "#fedcba" } }}>
        <SegmentedControl aria-label="View" value="day" onChange={() => {}} showBadges badgeColor="accent" testID="badge-role-own">
          <SegmentedControl.Tab value="day" badge={3}>
            Day
          </SegmentedControl.Tab>
          <SegmentedControl.Tab value="week" badge={12}>
            Week
          </SegmentedControl.Tab>
        </SegmentedControl>
      </ThemeProvider>
      {/* Tinted glass: chosen glass chips (the label's color and the accent) on white, the grouped gray and black, as
          iOS 27.2's .glassEffect(.regular.tint(_:)) capsules over the same grounds; a row that scrolls past its edge */}
      {(["#ffffff", "#f2f2f7", "#000000"] as const).map((ground, index) => (
        <ScrollView key={ground} horizontal testID={`tint-row-${index}`} style={{ backgroundColor: ground }} contentContainerStyle={{ padding: 12, gap: 8 }}>
          <Chip appearance="glass" selected selectionColor="primary" onSelectedChange={() => {}} testID={`tint-primary-${index}`}>
            Austin
          </Chip>
          <Chip appearance="glass" selected onSelectedChange={() => {}} testID={`tint-accent-${index}`}>
            Austin
          </Chip>
          <Chip appearance="glass" onSelectedChange={() => {}} testID={`tint-plain-${index}`}>
            Any
          </Chip>
          {["Nearby", "Open now", "Top rated", "Coffee", "Parking"].map((name) => (
            <Chip key={name} appearance="glass" onSelectedChange={() => {}}>
              {name}
            </Chip>
          ))}
        </ScrollView>
      ))}
      {/* Words of the other direction at a message's end: the time's room stays at the paragraph's end, where the time
          is drawn, rather than joining the Hebrew run at its left */}
      <View testID="probe-mixed">
        <Message time="09:41" testID="probe-mixed-message">
          {"Hello \u05E9\u05DC\u05D5\u05DD"}
        </Message>
      </View>
      {/* A see-through group whose avatars set their own sizes: each is cut where the one before it is */}
      <View testID="probe-cut">
        <AvatarGroup cutoutColor="transparent" spacing={-10} cutoutWidth={1.5}>
          <Avatar name="Anna" size={48} variant="gradient" />
          <Avatar name="Marco" size={32} variant="gradient" />
        </AvatarGroup>
      </View>
      {/* A count of the rest at the stand's 2xs, under the picture before it: its "+2" in the middle of what shows */}
      <View testID="probe-group-count" style={{ flexDirection: "row", gap: 16 }}>
        <AvatarGroup size={24} testID="probe-group-count-ring">
          <Avatar name="Anna" person={1} />
          <Avatar name="Marco" person={2} />
          <Avatar overflowCount={2} testID="probe-group-count-ring-more" />
        </AvatarGroup>
        <AvatarGroup size={24} cutoutColor="transparent" testID="probe-group-count-clear">
          <Avatar name="Anna" person={1} />
          <Avatar name="Marco" person={2} />
          <Avatar overflowCount={2} testID="probe-group-count-clear-more" />
        </AvatarGroup>
      </View>
      {/* Photos at a run's end with no tail drawn for them or a tail drawn to the size they are laid out at: a blurred
          one keeps its Image's own drawing, and one held to a bubble of 200 has its outline 200 wide */}
      <View testID="probe-photos">
        <Message media accessibilityLabel="Blurred photo" testID="probe-photo-blurred">
          <Image source={lake} blurRadius={1} style={{ width: 40, height: 30 }} accessibilityIgnoresInvertColors />
        </Message>
        <Message media accessibilityLabel="Held photo" bubbleStyle={{ width: 200 }} testID="probe-photo-held">
          <Image source={lake} style={{ width: 300, height: 225, maxWidth: "100%" }} accessibilityIgnoresInvertColors />
        </Message>
      </View>
      {/* A button among words: no span of them, its label in its own color and size, a name among them semibold in
          theirs */}
      <Text variant="footnote" color="secondary" testID="probe-words">
        <Text weight="semibold">Anna</Text> asks <Button size="sm" onPress={() => undefined} testID="probe-words-button">Join</Button>
      </Text>
      {/* A service line with a blank line in it: two capsules apart, the shape no taller than its box */}
      <Message.System testID="probe-service-blank">{"Anna pinned a message\n\nLeo joined the group"}</Message.System>
      {/* A disabled composer: its glass and field as they are, only their words and icons dimmed */}
      <Composer
        disabled
        value=""
        onChangeText={() => undefined}
        onSend={() => undefined}
        addIcon={<Clip />}
        onAdd={() => undefined}
        onVoice={() => undefined}
        endAdornment={<Composer.Adornment icon={<Heart />} accessibilityLabel="Like" onPress={() => undefined} testID="probe-composer-disabled-like" />}
        testID="probe-composer-disabled"
      />
      {/* A field's button disabled with an icon of its own color */}
      <View style={{ flexDirection: "row" }}>
        <Composer.Adornment disabled icon={<Heart color="#ff3b30" />} accessibilityLabel="Like" onPress={() => undefined} testID="probe-adornment-own" />
      </View>
      {/* The messenger's marks: a clock while sending; a message not sent keeps none, its mark beside it */}
      <Message direction="outgoing" time="09:41" receipt="sending" testID="probe-sending">
        On my way
      </Message>
      <Message direction="outgoing" time="09:41" receipt="read" failed onRetry={() => undefined} testID="probe-failed-receipt">
        Did it go?
      </Message>
      {/* The group's new photo under its line, then a line after it, as they stand in a conversation */}
      <View>
        <Message.System testID="probe-service-photo" photo={<Image source={lake} resizeMode="cover" style={{ width: "100%", height: "100%" }} accessibilityIgnoresInvertColors />}>
          <Text weight="semibold">Anna</Text> changed the group photo
        </Message.System>
        <Message.System testID="probe-service-after">
          <Text weight="semibold">Anna</Text> invited <Text weight="semibold">Leo</Text>
        </Message.System>
      </View>
      {/* A photo's caption in Hebrew, which starts at the right of a left to right app, its thumbnail with it; a group's
          long author over a photo, who gives way to the thumbnail and the caption */}
      {/* The strip at its small size, a messenger's stories */}
      <AvatarStrip
        size="sm"
        items={[
          { key: "moments", label: "Moments", icon: Heart, count: 3, onPress: () => {}, testID: "probe-strip-sm-tile" },
          { key: "anna", label: "Anna", source: anna, seen: false, onPress: () => {}, testID: "probe-strip-sm-anna" },
          { key: "mia", label: "Mia", source: mia, seen: true, onPress: () => {} },
        ]}
        testID="probe-strip-sm"
      />
      <ConversationList testID="probe-photo-rows">
        <ConversationList.Item title="Dana Levi" source={mia} media={lake} message="תמונה מהאגם" time="8:12" testID="probe-photo-rtl" />
        <ConversationList.Item title="Mia Chen" source={mia} media={lake} time="8:11" testID="probe-photo-only" />
        <ConversationList.Item title="Book club" source={lake} author="Bartholomew Montgomery-Wellington" media={lake} message="Photo" time="8:10" unreadCount={4} unreadTestID="probe-photo-author-count" testID="probe-photo-author" />
      </ConversationList>
      {/* Android: Telegram's three-line chat list (a 56 picture, the preview in two lines, an author's line of its own) */}
      <ConversationList lines={3} testID="probe-three-lines">
        <ConversationList.Item title="Lake trip" source={lake} message="The cabin is booked for Saturday, bring warm clothes and the board games please" time="9:41" unreadCount={3} unreadTestID="probe-three-count" testID="probe-three-two" />
        <ConversationList.Item title="Book club" source={lake} author="Anna" message="Who has the next book?" time="9:12" pinned testID="probe-three-author" />
        <ConversationList.Item title="Mia Chen" source={mia} message="See you" time="9:05" testID="probe-three-one" />
      </ConversationList>
      {/* A brand's step under the name holds in the three-line layout too, the row growing with it */}
      <ThemeProvider brand={{ tokens: { "--title-description-step-android": "10px" } }}>
        <ConversationList lines={3} testID="probe-three-step">
          <ConversationList.Item title="Lake trip" source={lake} message="The cabin is booked for Saturday, bring warm clothes and the board games please" time="9:41" testID="probe-three-step-row" />
        </ConversationList>
      </ThemeProvider>
      {/* A page's gutter: the chat list's picture and the strip's first picture 16 in */}
      <ThemeProvider brand={{ tokens: { "--conversation-start-android": "16px" } }}>
        <ConversationList testID="probe-start-16">
          <ConversationList.Item title="Mia Chen" source={mia} message="See you" time="9:05" testID="probe-start-16-a" />
          <ConversationList.Item title="Anna Berg" source={anna} message="Typing soon" time="9:01" testID="probe-start-16-b" />
        </ConversationList>
      </ThemeProvider>
      <AvatarStrip
        pictureInset={16}
        items={[
          { key: "anna", label: "Anna", source: anna, seen: false, onPress: () => {}, testID: "probe-strip-inset-anna" },
          { key: "mia", label: "Mia", source: mia, seen: true, onPress: () => {} },
        ]}
        testID="probe-strip-inset"
      />
      <IconDialogProbe />
      <NestedSheetProbe />
      <ThemeProvider brand={{ tokens: { "--color-text-danger-solid": "#123456" } }}>
        <ConversationList>
          <ConversationList.Item title="Mia Chen" source={mia} message="On my way" time="8:13" status="failed" testID="probe-conversation-failed-brand" />
        </ConversationList>
      </ThemeProvider>
      <LeadingTokensLine testID="leading-tokens" />
      <HeroTokensLine testID="hero-tokens" />
      <ThemeProvider brand={{ tokens: { "--alert-indicator-symbol-size": "30px" } }}>
        <LeadingTokensLine testID="leading-tokens-brand" />
      </ThemeProvider>
      {/* Larger leading pictures beside the text: a symbol of the kit's, and pictures of an app's own (one narrower
          than the image's size, one as wide; round marks that fill the symbol's square, by absoluteFill and by 100%) */}
      <View style={{ gap: 8 }}>
        {/* Small symbols keep each platform's frame, unless the brand sets its size or frame; an icon's own size wins. */}
        <Tip icon={<Bell testID="lead-tip-small-icon" />} title="Notifications" testID="lead-tip-small" />
        <Tip iconSize="small" icon={<Bell size={18} testID="lead-tip-small-own-icon" />} title="Notifications" testID="lead-tip-small-own" />
        <ThemeProvider brand={{ tokens: { "--tip-icon-size": "40px", "--tip-icon-frame-width": "48px", "--tip-icon-frame-height": "50px", "--tip-description-color": "#713fa7" } }}>
          <Tip icon={<Bell testID="lead-tip-small-brand-icon" />} title="Notifications" description="Get updates" testID="lead-tip-small-brand" />
          <Tip iconSize="small" icon={<Bell size={18} testID="lead-tip-small-brand-own-icon" />} title="Notifications" description="Get updates" testID="lead-tip-small-brand-own" />
        </ThemeProvider>
        <Alert color="info" variant="soft" indicatorSize="symbol" title="Family Sharing" description="Share your subscriptions with up to five people." onDismiss={() => {}} testID="lead-alert-symbol" />
        {/* A card of words alone that can be dismissed: on Android its close in the card's middle, on the end line */}
        <Alert
          indicator={false}
          variant="soft"
          description="Messages from people you don't follow go to requests. You can turn this off in your settings."
          onDismiss={() => {}}
          testID="alert-words-close"
        />
        <Alert
          variant="soft"
          indicatorSize="symbol"
          indicator={
            <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderRadius: 999, backgroundColor: "#34c759", alignItems: "center", justifyContent: "center" }} testID="lead-alert-mark">
              <Text style={{ color: "#ffffff" }}>A</Text>
            </View>
          }
          title="Anna joined"
          description="Say hello."
          testID="lead-alert-filled"
        />
        <Tip
          iconSize="symbol"
          icon={<View style={{ width: "100%", height: "100%", borderRadius: 999, backgroundColor: "#5856d6" }} testID="lead-tip-mark" />}
          title="Meet Ben"
          description="He is new here."
          testID="lead-tip-filled"
        />
        <Alert
          variant="soft"
          indicatorSize="image"
          indicator={<View style={{ width: 48, height: 48, borderRadius: 11, backgroundColor: "#ff9500" }} testID="lead-alert-picture" />}
          title="Back up this phone"
          description="Keep your photos safe."
          testID="lead-alert-image"
        />
        <Tip iconSize="symbol" icon={<Bell />} title="Turn on notifications" description="Get a message when someone replies." testID="lead-tip-symbol" />
        <Tip
          iconSize="image"
          icon={<View style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: "#ff3b30" }} testID="lead-tip-picture" />}
          title="Try the app"
          description="Open it from your home screen."
          onClose={() => {}}
          testID="lead-tip-image"
        />
      </View>
      {/* Last, so its heights move nothing above it */}
      <TitleStepProbe />
      <StripLinesProbe />
      <ActionTilesProbe />
      <EmptyTitleProbe />
      <HeroStepProbe />
      <TitleActionProbe />
      <ActionsMetricsProbe />
      <IntroHeaderProbe />
      <LiftProbe />
      <CardMetricsLine testID="card-metrics" />
      <ThemeProvider brand={{ tokens: { "--card-radius": "20px" } }}>
        <CardMetricsLine testID="card-metrics-brand" />
      </ThemeProvider>
      <PageMetricsLine testID="page-metrics" />
      {/* An app's own numbers through its brand: 8 under a bar, a heading 20 under it, 24 at the end, 12 over the tab bar */}
      <ThemeProvider
        brand={{
          tokens: {
            "--page-content-padding-top": "8px",
            "--page-content-padding-top-android": "8px",
            "--page-content-padding-bottom": "24px",
            "--page-heading-top": "20px",
            "--page-heading-top-android": "20px",
            "--page-intro-top-android": "28px",
            "--page-intro-top": "28px",
            "--page-intro-end": "20px",
            "--tab-bar-float-gap": "12px",
            "--page-gutter-android": "12px",
            "--page-list-gutter-android": "10px",
            "--tab-bar-float-gap-android": "20px",
          },
        }}
      >
        <PageMetricsLine testID="page-metrics-brand" />
      </ThemeProvider>
      <KitMetricsLine testID="kit-metrics" />
      {/* A Form's start under a bar: a first section with no header, one with a header */}
      <ListStack start end={false} testID="stack-start">
        <List>
          <ListItem label="About" testID="stack-start-row" />
        </List>
      </ListStack>
      <ListStack start end={false} testID="stack-start-header">
        <List header="Appearance">
          <ListItem label="Dark" testID="stack-start-header-row" />
        </List>
      </ListStack>
      {/* A brand's section gap: the metric and a ListStack's sections both take it */}
      <ThemeProvider brand={{ tokens: { "--field-group-gap": "30px", "--field-group-gap-android": "20px" } }}>
        <KitMetricsLine testID="kit-metrics-brand" />
      </ThemeProvider>
      <ReplyMediaProbe />
      <HiddenMediaProbe />
      {/* An initial in the system's face (no family of the app's): on the web it is not the page's serif */}
      <ThemeProvider fonts={{ ios: undefined, android: undefined }}>
        <Avatar name="Grace Hopper" size={40} testID="avatar-system-face" />
      </ThemeProvider>
      <MediaBarProbe />
      <ComposerSheetProbe />
      <LateProbes />
      {/* People in their own hues: in order, round the twelve, and by an id */}
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {[0, 1, 2, 7, 12].map((person) => (
          <Avatar key={`soft-${person}`} name="Ada" person={person} size={32} testID={`avatar-person-soft-${person}`} />
        ))}
        {[0, 7, 8].map((person) => (
          <Avatar key={`solid-${person}`} name="Ada" person={person} variant="solid" size={32} testID={`avatar-person-solid-${person}`} />
        ))}
        <Avatar name="Ada" person="user_42" size={32} testID="avatar-person-id" />
      </View>
      {/* Tabler's filled flame, in the danger color */}
      <View testID="tabler-filled" style={{ alignSelf: "flex-start" }}>
        <TablerFlameFilled size={48} color="#ff0000" />
      </View>
    </View>
  )
}

/**
 * The probes added last, mounted on a press: every frame a motion test samples reads the whole page's layout, so the
 * page drawn at the start stays as it was.
 */
function LateProbes() {
  const [shown, setShown] = useState(false)
  if (!shown)
    return (
      <Button size="sm" variant="soft" onPress={() => setShown(true)} testID="show-late-probes">
        More probes
      </Button>
    )
  return (
    <>
      <ComposerSheetInsetProbe />
      <TextLinkPressProbe />
      <FooterCountProbe />
      <ComposerAttachmentProbe />
      <AttachmentProbe />
      <CommentPinProbe />
        <CommentPinPaddedProbe />
        <ReactionChipProbe />
        {/* The app's own gutter on a chip it does not size (Codex on 0.160.0) */}
        <ReactionChip.Group style={{ marginBottom: 24, marginHorizontal: 16 }}>
          <ReactionChip emoji="❤️" count={3} testID="reaction-plain" />
          <ReactionChip emoji="❤️" count={3} gutterSize="xl" testID="reaction-own-gutter" />
        </ReactionChip.Group>
        <MentionListProbe />
        <MentionSheetProbe />
        <MentionRowSheetProbe />
        <AvatarPersonGradientProbe />
        <AvatarFillsProbe />
        <LiftedRowProbe />
        <ComposerAddOffProbe />
        <MessageRowsProbe />
        <UnreadRowsProbe />
        <PlainListProbe />
        <PlainSheetProbe />
        <EdgeSheetProbe top={0} />
        <EdgeSheetProbe top={47} />
        <ContentGapProbe />
        <PictureChoiceProbe />
    </>
  )
}

/** A comment's row held in a list: its copy lifts without its chevron, a card as tall as the copy, no separator in it */
function LiftedRowProbe() {
  const [said, setSaid] = useState("")
  return (
    <View style={{ marginVertical: 24 }}>
      <List>
        <ListItem label="Ada Lovelace" description="The title wraps on a small phone." onPress={() => setSaid("Ada")} testID="lift-row-first" />
        <ContextMenu>
          <ContextMenu.Trigger>
            <ListItem
              label="Ben Ito"
              // Two lines beside the chevron on an iPhone 393 wide, one without it
              description="This button reads as a link; could it be a filled one, as on the settings screen, with the words a step"
              onPress={() => setSaid("Ben")}
              testID="lift-row"
            />
          </ContextMenu.Trigger>
          <ContextMenu.Content aria-label="Ben Ito">
            <ContextMenu.Item onSelect={() => setSaid("Resolve")}>Resolve</ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu>
        <ListItem label="Chloé Martin" description="The list lost its separators." onPress={() => setSaid("Chloé")} testID="lift-row-last" />
      </List>
      <Text size="sm" color="secondary" testID="lift-row-said">{said}</Text>
    </View>
  )
}

/** Comments new to the reader: Mail's dot in the margin on iOS, Gmail's semibold and dot on Android; one read */
function UnreadRowsProbe() {
  return (
    <View style={{ marginVertical: 24 }}>
      <List>
        <ListItem
          unread
          leading={<Avatar name="Ada Lovelace" person={0} variant="gradient" size={40} />}
          leadingSize={40}
          label="Ada Lovelace"
          description="The title wraps on a small phone. Could it take a step down before it wraps, as the settings screen does?"
          onPress={() => undefined}
          testID="unread-row"
        />
        <ListItem unread label="Ben Ito" value="1h" onPress={() => undefined} testID="unread-row-short" />
        <ListItem leading={<Avatar name="Chloé Martin" person={2} variant="gradient" size={40} />} leadingSize={40} label="Chloé Martin" description="Read already." onPress={() => undefined} testID="read-row" />
        <ListItem unread layout="message" leading={<Avatar name="Dev Patel" person={3} variant="gradient" size={32} />} label="Dev Patel" value="2m" description="A new message in a thread." menu={<Menu.Content><Menu.Item onSelect={() => undefined}>Edit</Menu.Item></Menu.Content>} testID="unread-message" />
      </List>
      <UnreadLaterProbe />
    </View>
  )
}

/**
 * A plain list in a sheet runs out to the sheet's sides by itself, its rows' own inset setting their words in (a
 * teammate's); a grouped list and a plain one in a card keep their places, and a sheet that sets its own sides gives its
 * list those. The line reads useSheetInset.
 */
function PlainSheetProbe() {
  const [open, setOpen] = useState<false | "sheet" | "bare" | "share" | "padding" | "inline">(false)
  // Codex on 0.193.0: an app's `padding` under the sheet's own side, which outlasts it; a logical `paddingInline`
  const contentStyle = { sheet: undefined, bare: { paddingHorizontal: 0 }, share: { paddingHorizontal: "10%" }, padding: { padding: 40 }, inline: { paddingInline: 0 } }
  return (
    <View style={{ gap: 8, marginVertical: 12 }}>
      <Button size="sm" onPress={() => setOpen("sheet")} testID="open-plain-sheet">
        Comments, a plain list in a sheet
      </Button>
      <Button size="sm" onPress={() => setOpen("bare")} testID="open-plain-sheet-bare">
        Comments, the sheet's sides set to 0
      </Button>
      <Button size="sm" onPress={() => setOpen("share")} testID="open-plain-sheet-share">
        Comments, the sheet's sides a share of it
      </Button>
      <Button size="sm" onPress={() => setOpen("padding")} testID="open-plain-sheet-padding">
        Comments, the sheet's padding 40
      </Button>
      <Button size="sm" onPress={() => setOpen("inline")} testID="open-plain-sheet-inline">
        Comments, the sheet's inline padding 0
      </Button>
      <BottomSheet
        open={open !== false}
        onOpenChange={(next: boolean) => (next ? undefined : setOpen(false))}
        title="Comments"
        testID="plain-sheet"
        contentStyle={open === false ? undefined : (contentStyle[open] as ViewStyle | undefined)}
      >
        <SheetInsetLine />
        <List surface="plain" header="Today" testID="plain-sheet-list">
          <ListItem leading={<Avatar name="Ada Lovelace" person={0} variant="solid" size={40} />} leadingSize={40} label="Ada Lovelace" description="Could the title take a step down?" onPress={() => undefined} testID="plain-sheet-row-1" />
          <ListItem label="Ben Ito" value="1h" onPress={() => undefined} testID="plain-sheet-row-2" />
        </List>
        <List testID="plain-sheet-grouped">
          <ListItem label="Notify me" testID="plain-sheet-grouped-row" />
        </List>
        <Card testID="plain-sheet-card">
          <List surface="plain" testID="plain-sheet-carded">
            <ListItem label="In a card" />
          </List>
        </Card>
      </BottomSheet>
    </View>
  )
}

// Five icons of plain colors, a white one with a ring of its own (a light edge)
const ICONS = [
  { value: "coral", label: "Coral", color: "#E8505B" },
  { value: "amber", label: "Amber", color: "#F5A623" },
  { value: "white", label: "Paper", color: "#FFFFFF", bordered: true },
  { value: "ocean", label: "Ocean", color: "#4A90E2" },
  { value: "violet", label: "Violet", color: "#9013FE" },
]

/** An app's icons to choose from, in a list's card under its header (Telegram's App Icon) */
function PictureChoiceProbe() {
  const [icon, setIcon] = useState("coral")
  return (
    <List header="App icon">
      <PictureChoice
        aria-label="App icon"
        value={icon}
        onChange={setIcon}
        testID="icons"
        options={ICONS.map(({ value, label, color, bordered }) => ({ value, label, bordered, picture: <View style={{ flex: 1, backgroundColor: color }} /> }))}
      />
      {/* Three that fit spread across the width; four with a long name don't, and scroll (Codex on 0.198.1) */}
      <PictureChoice
        aria-label="Few icons"
        defaultValue="coral"
        testID="icons-few"
        options={ICONS.slice(0, 3).map(({ value, label, color }) => ({ value, label, picture: <View style={{ flex: 1, backgroundColor: color }} /> }))}
      />
      {/* A chosen value no option has: every option stays in the Tab order (Codex on 0.198.2) */}
      <PictureChoice
        aria-label="Missing icon"
        value="gone"
        testID="icons-missing"
        options={ICONS.slice(0, 2).map(({ value, label, color }) => ({ value, label, picture: <View style={{ flex: 1, backgroundColor: color }} /> }))}
      />
      <PictureChoice
        aria-label="Long icons"
        defaultValue="coral"
        testID="icons-long"
        options={ICONS.slice(0, 4).map(({ value, label, color }, index) => ({ value, label: index === 3 ? "The ocean at its deepest" : label, picture: <View style={{ flex: 1, backgroundColor: color }} /> }))}
      />
    </List>
  )
}

/** A sheet's first block at the app's own room under the bar's row, with a Save in the bar and without, and at the kit's */
function ContentGapSheet({ name, save }: { name: string; save?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" onPress={() => setOpen(true)} testID={`open-gap-${name}`}>
        {`Gap ${name}`}
      </Button>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={`Gap ${name}`}
        detent="medium"
        action={save ? <NavigationButton action="confirm" accessibilityLabel="Save" onPress={() => setOpen(false)} /> : undefined}
        testID={`gap-sheet-${name}`}
      >
        <View style={{ height: 40 }} testID={`gap-first-${name}`} />
      </BottomSheet>
    </>
  )
}

function ContentGapProbe() {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <ThemeProvider brand={{ tokens: { "--bottom-sheet-content-gap": "24px" } }}>
        <ContentGapSheet name="set" />
        <ContentGapSheet name="set-save" save />
      </ThemeProvider>
      <ContentGapSheet name="kit" />
    </View>
  )
}

/**
 * Limits of growth at a text size (Codex on 0.196.0): words in a text that grows no further than 1.3 keep the limit, a
 * field keeps its own, and a menu opened from a bar's item grows again as the bar's words keep their size.
 */
function TextLimitsProbe() {
  const [open, setOpen] = useState(false)
  return (
    <View style={{ gap: 8 }}>
      <Text testID="limit-outer" maxFontSizeMultiplier={1.3}>
        Outer <Text testID="limit-inner">inner</Text>
      </Text>
      {/* A chip is no span of the words: in words that keep their size its label grows as one alone */}
      <Text allowFontScaling={false} testID="fixed-words">
        Fixed <Chip testID="chip-in-fixed">Tag</Chip>
      </Text>
      <Chip testID="chip-alone">Tag</Chip>
      <Input placeholder="Limited" maxFontSizeMultiplier={1.3} testID="limit-input" />
      <Input placeholder="Fixed" allowFontScaling={false} testID="fixed-input" />
      <Toolbar safeArea={false}>
        <Toolbar.Title>Limits</Toolbar.Title>
        <Toolbar.Trailing>
          <Menu open={open} onOpenChange={setOpen}>
            <Menu.Trigger>
              <Button color="secondary" variant="soft" testID="bar-menu-open">
                More
              </Button>
            </Menu.Trigger>
            <Menu.Content aria-label="More" testID="bar-menu">
              <Menu.Item onSelect={() => setOpen(false)} testID="bar-menu-item">
                Rename
              </Menu.Item>
            </Menu.Content>
          </Menu>
        </Toolbar.Trailing>
      </Toolbar>
    </View>
  )
}

/** A section's room as the kit's lengths give it, by the names SectionHeading reads on the platform (a teammate's). */
function SectionRoomLine() {
  const theme = useTheme()
  const suffix = theme.isAndroid ? "-android" : ""
  return <Text testID="section-room">{`${theme.length(`--section-heading-space-before${suffix}`)} ${theme.length(`--section-heading-space-after${suffix}`)}`}</Text>
}

function SheetInsetLine() {
  const inset = useSheetInset()
  // The sheet's own side whatever the content sets, and Android's side token with no fallback (a teammate's)
  const side = useSheetSide()
  const token = useTheme().length("--bottom-sheet-android-padding-inline")
  return (
    <>
      <Text testID="plain-sheet-inset">{`${inset.start} ${inset.end}`}</Text>
      <Text testID="plain-sheet-side">{`${side} ${token}`}</Text>
    </>
  )
}

/**
 * The paged sheet's Done, the root's and the Sort page's one item (so it stays as it is over the push), which reads the
 * sheet's side: its copy moving over a page's push reads it too (Codex on 0.195.0).
 */
function SideConfirm({ onPress, testID }: { onPress: () => void; testID: string }) {
  const side = useSheetSide()
  return <NavigationButton action="confirm" onPress={onPress} testID={side === 0 ? `${testID}-unsided` : testID} />
}

/** iOS's plain list across the screen (Mail's, Messages'), and the inset card on a plain screen (Health's) */
function PlainListProbe() {
  return (
    <View style={{ marginVertical: 24 }} testID="plain-lists">
      <List surface="plain" header="Today" footer="Three comments" testID="plain-list">
        <ListItem leading={<Avatar name="Ada Lovelace" person={0} variant="solid" size={40} />} leadingSize={40} label="Ada Lovelace" description="Could the title take a step down?" onPress={() => undefined} testID="plain-row-1" />
        <ListItem label="Ben Ito" value="1h" onPress={() => undefined} testID="plain-row-2" />
        <ListItem label="Chloé Martin" value="2h" onPress={() => undefined} testID="plain-row-3" />
        <Button variant="ghost" onPress={() => undefined} testID="plain-load">
          Load earlier
        </Button>
      </List>
      <List surface="inset" header="Common Forms" testID="inset-list">
        <ListItem label="Capsule" onPress={() => undefined} />
        <ListItem label="Tablet" onPress={() => undefined} />
      </List>
    </View>
  )
}

/** Unread rows a screen reader reaches through their control, or as words only, and a row that turns unread later */
function UnreadLaterProbe() {
  const [later, setLater] = useState(false)
  return (
    <>
      <Button size="sm" onPress={() => setLater(true)} testID="unread-later-on">
        Eve unread
      </Button>
      <List>
        <ListItem unread={later} label="Eve Adams" value="1h" onPress={() => undefined} testID="unread-later" />
        <ListItem unread layout="message" label="Fay Ng" value="3m" description="A message with a box to tick." trailing={<Checkbox />} testID="unread-message-check" />
        <ListItem layout="message" label="Ivo Pak" value="2m" description="Words that stay clear of the box." trailing={<Checkbox label="Keep" description="Pinned on top" />} testID="message-tall-check" />
        <ListItem unread label="Gil Roy" selection={{ defaultChecked: false }} testID="unread-select" />
        <ListItem unread label="Hana Ko" value="Yesterday" testID="unread-still" />
      </List>
    </>
  )
}

/** A large sheet in a phone's browser (no status bar of the page's own, nothing over the sheet): its top corners square
    at the window's top; over a status bar's room they stay round */
function EdgeSheetProbe({ top }: { top: number }) {
  const [open, setOpen] = useState(false)
  return (
    <SafeAreaInsetsContext.Provider value={{ top, left: 0, right: 0, bottom: 0 }}>
      <Button size="sm" onPress={() => setOpen(true)} testID={`open-edge-sheet-${top}`}>
        {`Comments, ${top} over`}
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title={`Comments ${top}`} detent="large" testID={`edge-sheet-${top}`}>
        <Text>Three comments</Text>
      </BottomSheet>
    </SafeAreaInsetsContext.Provider>
  )
}

/** A thread's messages as rows: the name and when, the words at full length, the picture and the More at the head */
function MessageRowsProbe() {
  const [said, setSaid] = useState("")
  const more = (
    <Menu.Content>
      <Menu.Item onSelect={() => setSaid("Edit")}>Edit</Menu.Item>
      <Menu.Item onSelect={() => setSaid("Delete")}>Delete</Menu.Item>
    </Menu.Content>
  )
  return (
    <View style={{ marginVertical: 24 }}>
      <List>
        <ListItem
          layout="message"
          leading={<Avatar name="Ada Lovelace" person={0} variant="gradient" size={32} testID="msg-avatar" />}
          label="Ada Lovelace"
          value="2m"
          description="The title wraps on a small phone. Could it take a step down before it wraps, as the settings screen does, and keep its weight?"
          menu={more}
          footer={
            <ReactionChip.Group>
              <ReactionChip emoji="👍" count={2} testID="msg-reaction" />
            </ReactionChip.Group>
          }
          testID="msg-row"
        />
        <ListItem
          layout="message"
          leading={<Avatar name="Ben Ito" person={1} variant="gradient" size={32} />}
          label="Ben Ito"
          value="1h"
          description="Two pictures of it."
          trailing={<View style={{ width: 32, height: 32, borderRadius: 6, backgroundColor: "#8e8e93" }} testID="msg-pictures" />}
          menu={more}
          testID="msg-row-pictures"
        />
        <ListItem
          layout="message"
          leading={<Avatar name="Chloé Martin" person={2} variant="gradient" size={32} testID="msg-select-avatar" />}
          label="Chloé Martin"
          value="Yesterday"
          description="The list lost its separators."
          selection={{ defaultChecked: false }}
          testID="msg-row-select"
        />
      </List>
      <Text size="sm" color="secondary" testID="msg-said">{said}</Text>
    </View>
  )
}

/** A reply that holds four pictures: its add off alone, the field keeping its width */
function ComposerAddOffProbe() {
  const [text, setText] = useState("")
  const [full, setFull] = useState(false)
  const [added, setAdded] = useState(0)
  return (
    <View style={{ gap: 8, marginVertical: 24 }}>
      <Composer value={text} onChangeText={setText} onSend={() => undefined} onAdd={() => setAdded((count) => count + 1)} addLabel="Attach images" addDisabled={full} testID="add-off" />
      <Button size="sm" variant="ghost" onPress={() => setFull((was) => !was)} testID="add-off-toggle">
        {full ? "Three pictures" : "Four pictures"}
      </Button>
      <Text size="sm" color="secondary" testID="add-off-added">{`Added ${added}`}</Text>
    </View>
  )
}

/** Comment pins on a phone's screen: three threads (one new at its top, one read at its right edge, one resolved), the new comment's spot and a pin held open */
const PIN_THREADS = [
  { id: "title", x: 0.3, y: 0.04, tone: "new" as const, people: ["Ada Lovelace", "Ben Ito", "Chloé Martin", "Dev Patel"], text: "The title wraps on a small phone." },
  { id: "button", x: 0.94, y: 0.5, tone: "read" as const, people: ["Ben Ito"], text: "This button reads as a link." },
  { id: "list", x: 0.42, y: 0.78, tone: "resolved" as const, people: ["Chloé Martin", "Ada Lovelace"], text: "The list lost its separators." },
]

function PinPeople({ people, most }: { people: string[]; most?: number }) {
  const shown = most ? people.slice(0, most) : people
  const more = people.length - shown.length
  return (
    <AvatarGroup size={24}>
      {shown.map((person) => (
        <Avatar key={person} name={person} person={person} />
      ))}
      {more > 0 ? <Avatar overflowCount={more} /> : null}
    </AvatarGroup>
  )
}

/** A message's reactions: one's own pressed, a press giving or taking it back, the count a messenger's, who gave it held */
const MENTION_PEOPLE = [
  { id: "ada", label: "Ada Lovelace", description: "Design", avatar: { person: "ada" } },
  { id: "ben", label: "Ben Ito", description: "Engineering", avatar: { person: "ben" } },
  { id: "chloe", label: "Chloé Martin", description: "Product", avatar: { person: "chloe" } },
  { id: "dev", label: "Dev Patel", description: "Research", avatar: { person: "dev" } },
  { id: "eli", label: "Eli Novak", description: "Engineering", avatar: { person: "eli" } },
]
const MENTION_CHANNELS = [
  { id: "design", label: "design", description: "Reviews and critiques", start: <Chat /> },
  { id: "launch", label: "launch", description: "The release on Friday", start: <Chat /> },
]

/** The messenger's gradient by a person's place: the first three people apart, the eighth the first's again */
function AvatarPersonGradientProbe() {
  return (
    <View testID="person-gradients" style={{ flexDirection: "row", gap: 8, marginHorizontal: 16, marginVertical: 24 }}>
      {[0, 1, 2, 7].map((person) => (
        <Avatar key={person} name="Ann Lee" person={person} variant="gradient" size={40} testID={`person-gradient-${person}`} />
      ))}
      {/* A brand that gives red iOS's own ends keeps them on Android too */}
      <ThemeProvider brand={{ tokens: { "--avatar-gradient-red-top": "#FF885E", "--avatar-gradient-red-bottom": "#FF516A" } }}>
        <Avatar name="Ann Lee" person={0} variant="gradient" size={40} testID="person-gradient-brand" />
      </ThemeProvider>
    </View>
  )
}

/** Every fill an avatar takes for a person: soft and solid, flat and a gradient, one initial and two, at 40 and 2xs */
function AvatarFillsProbe() {
  return (
    <View testID="avatar-fills" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginHorizontal: 16, marginVertical: 24 }}>
      <Avatar name="Ada Lovelace" person={2} size={40} testID="avatar-fill-soft" />
      <Avatar name="Ada Lovelace" person={2} variant="solid" size={40} testID="avatar-fill-solid" />
      <Avatar name="Ada Lovelace" person={2} gradient size={40} testID="avatar-fill-soft-gradient" />
      <Avatar name="Ada Lovelace" person={2} variant="solid" gradient size={40} testID="avatar-fill-solid-gradient" />
      <Avatar name="Ada King Lovelace" person={2} variant="solid" initials={2} size={40} testID="avatar-fill-two" />
      <Avatar name="Ada" person={2} initials={2} size={40} testID="avatar-fill-two-one-word" />
      <Avatar name="Ada Lovelace" person={2} variant="solid" initials={2} size={16} testID="avatar-fill-2xs" />
    </View>
  )
}

/** A comment field with the people after @ and the channels after #, and a composer with the people over its field */
function MentionListProbe() {
  const [note, setNote] = useState("")
  const [message, setMessage] = useState("")
  const [taken, setTaken] = useState<string[]>([])
  const [sent, setSent] = useState(0)
  const [short, setShort] = useState("")
  const [locked, setLocked] = useState(false)
  const [card, setCard] = useState("")
  return (
    <View style={{ gap: 16, marginVertical: 24 }}>
      <View style={{ marginHorizontal: 16, gap: 16 }}>
        {/* A field that takes 12 at most: an option's text is cut to the room left */}
        <MentionList items={MENTION_PEOPLE} testID="mention-short-list">
          <Input value={short} onChangeText={setShort} maxLength={12} placeholder="Short" testID="mention-short" />
        </MentionList>
        <MentionList items={MENTION_PEOPLE} onSelect={(item) => setTaken((was) => [...was, item.id])} testID="mention-people">
          <MentionList trigger="#" items={MENTION_CHANNELS} accessibilityLabel="Channels" testID="mention-channels">
            <Textarea value={note} onChangeText={setNote} placeholder="Add a comment" testID="mention-note" />
          </MentionList>
        </MentionList>
      </View>
      <Text variant="footnote" color="secondary" style={{ marginHorizontal: 16 }} testID="mention-taken">{`Taken ${taken.join(" ")}`}</Text>
      {/* A new comment's field in a list's card: the list over the rows above it, the field staying where it is */}
      <List header="Thread" testID="mention-card-list">
        <ListItem label="Ada Lovelace" value="2m" />
        <ListItem label="Ben Ito" value="1m" />
        <MentionList items={MENTION_PEOPLE} testID="mention-card">
          <Textarea variant="ghost" value={card} onChangeText={setCard} placeholder="Add a comment" testID="mention-card-field" />
        </MentionList>
      </List>
      <MentionList items={MENTION_PEOPLE} testID="mention-composer-list">
        <Composer value={message} onChangeText={setMessage} onSend={() => setSent((count) => count + 1)} onVoice={() => {}} disabled={locked} testID="mention-composer" />
      </MentionList>
      <Button size="sm" variant="ghost" onPress={() => setLocked((was) => !was)} testID="mention-composer-lock">
        {locked ? "Unlock" : "Lock"}
      </Button>
      <Text variant="footnote" color="secondary" style={{ marginHorizontal: 16 }} testID="mention-sent">{`Sent ${sent}`}</Text>
    </View>
  )
}

/** A reply's Composer in a MentionList, in a sheet's Footer: it stands by its own measures, as a Composer alone. */
function MentionSheetProbe() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  return (
    <>
      <Button size="sm" onPress={() => setOpen(true)} testID="open-mention-sheet">
        Reply with mentions
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="Thread" detent="medium" testID="mention-sheet">
        <Text>Replies</Text>
        <BottomSheet.Footer>
          <MentionList items={MENTION_PEOPLE} testID="mention-sheet-list">
            <Composer value={text} onChangeText={setText} testID="mention-sheet-composer" />
          </MentionList>
        </BottomSheet.Footer>
      </BottomSheet>
    </>
  )
}

/** A new comment as a grouped sheet at the medium detent, its field the first row of a list under the bar */
function MentionRowSheetProbe() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  return (
    <>
      <Button size="sm" onPress={() => setOpen(true)} testID="open-mention-row-sheet">
        New comment
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="New comment" detent="medium" grouped testID="mention-row-sheet">
        <List>
          <MentionList items={MENTION_PEOPLE} testID="mention-row-list">
            <Textarea variant="ghost" value={text} onChangeText={setText} placeholder="Add a comment" testID="mention-row-field" />
          </MentionList>
        </List>
        <List header="In this thread">
          <ListItem label="Ada Lovelace" value="2m" />
        </List>
      </BottomSheet>
    </>
  )
}

function ReactionChipProbe() {
  const [mine, setMine] = useState<string[]>(["👍"])
  const others: Record<string, string[]> = { "👍": ["Ada", "Ben"], "🔥": ["Chloé"], "🎉": Array.from({ length: 1234 }, (_, at) => `Guest ${at}`) }
  return (
    <ReactionChip.Group testID="reaction-group" style={{ marginVertical: 24, marginHorizontal: 16 }}>
      {Object.entries(others).map(([emoji, people]) => {
        const pressed = mine.includes(emoji)
        const all = pressed ? [...people, "You"] : people
        return (
          <ReactionChip
            key={emoji}
            emoji={emoji}
            count={all.length}
            pressed={pressed}
            people={all.length < 5 ? all : undefined}
            onPressedChange={(next) => setMine((was) => (next ? [...was, emoji] : was.filter((one) => one !== emoji)))}
            testID={`reaction-${emoji}`}
          />
        )
      })}
      <ReactionChip.Add testID="reaction-add" />
    </ReactionChip.Group>
  )
}

/** A box with padding: the spot is a fraction of its whole box, the padding too, whichever corner is sharp; a caller's stacking holds */
function CommentPinPaddedProbe() {
  const theme = useTheme()
  return (
    <View testID="pin-pad-box" style={{ width: 240, height: 200, padding: 16, alignSelf: "center", marginVertical: 24, borderWidth: 1, borderColor: theme.colors.border }}>
      <CommentPin x={0.5} y={0.5} corner="bottom-left" accessibilityLabel="Comment by Ada" card={{ author: "Ada", text: "Stacked." }} style={{ zIndex: 10 }} testID="pin-pad-left">
        <PinPeople people={["Ada Lovelace"]} />
      </CommentPin>
      <CommentPin x={0.5} y={0.5} corner="top-right" accessibilityLabel="Comment by Ben" onPress={() => {}} testID="pin-pad-right">
        <PinPeople people={["Ben Ito"]} />
      </CommentPin>
    </View>
  )
}

function CommentPinProbe() {
  const theme = useTheme()
  const [open, setOpen] = useState<string | null>("title")
  return (
    <View testID="pin-box" style={{ width: 240, height: 420, alignSelf: "center", marginVertical: 24, borderRadius: 28, borderWidth: 1, borderColor: theme.colors.border }}>
      {PIN_THREADS.map((thread) => (
        <CommentPin
          key={thread.id}
          x={thread.x}
          y={thread.y}
          tone={thread.tone}
          selected={open === thread.id}
          dimmed={open != null && open !== thread.id}
          accessibilityLabel={`Comment by ${thread.people[0]}: ${thread.text}`}
          card={{ people: <PinPeople people={thread.people} />, author: thread.people[0], time: "2m", text: thread.text, replies: "1 reply" }}
          onPress={() => setOpen(open === thread.id ? null : thread.id)}
          testID={`pin-${thread.id}`}
        >
          <PinPeople people={thread.people} most={2} />
        </CommentPin>
      ))}
      <CommentPin x={0.5} y={0.5} tone="new" accessibilityLabel="The new comment's spot" testID="pin-draft" />
      {/* A card narrower than its people: open, the pin keeps their size under the pointer */}
      <CommentPin x={0.55} y={0.3} accessibilityLabel="Comment by Ada Lovelace: Ok" card={{ author: "Al", text: "Ok" }} onPress={() => {}} testID="pin-narrow">
        <PinPeople people={["Ada Lovelace", "Ben Ito", "Chloé Martin", "Dev Patel", "Eli Moss"]} most={2} />
      </CommentPin>
      <CommentPin x={0.08} y={0.62} expanded accessibilityLabel="Comment by Dev Patel" card={{ author: "Dev Patel", text: "Held open." }} testID="pin-held">
        <PinPeople people={["Dev Patel"]} />
      </CommentPin>
    </View>
  )
}

/**
 * A composer's attachments over its field (two pictures and a file, each with its remove), a press on a picture opening
 * the viewer; a sent message's gallery of three and of one.
 */
function AttachmentProbe() {
  const [attached, setAttached] = useState(["lake", "mia", "brief"])
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const pictures = [
    { key: "lake", source: lake, alt: "Lake", width: 900, height: 675 },
    { key: "mia", source: mia, alt: "Mia" },
  ].filter((picture) => attached.includes(picture.key))
  const remove = (key: string) => setAttached((was) => was.filter((one) => one !== key))
  return (
    <View style={{ gap: 12 }}>
      <Composer
        value=""
        onChangeText={() => {}}
        canSend
        onSend={() => {}}
        accessory={
          <AttachmentGroup accessibilityLabel="Attached files" testID="attachment-row">
            {pictures.map((picture, place) => (
              <Attachment
                key={picture.key}
                source={picture.source}
                name={picture.alt}
                onPress={() => (setIndex(place), setOpen(true))}
                onRemove={() => remove(picture.key)}
                testID={`attachment-${picture.key}`}
              />
            ))}
            {attached.includes("brief") ? <Attachment name="Brief.pdf" fileSize={245760} onRemove={() => remove("brief")} testID="attachment-brief" /> : null}
          </AttachmentGroup>
        }
        testID="attachment-composer"
      />
      <Text variant="footnote" color="secondary" testID="attachment-state">{`${attached.join(",")} ${open ? `open ${index}` : "closed"}`}</Text>
      <ImageViewer images={pictures} open={open} onOpenChange={setOpen} index={index} onIndexChange={setIndex} testID="attachment-viewer" />
      <AttachmentGroup layout="gallery" accessibilityLabel="Pictures" testID="attachment-gallery">
        <Attachment source={lake} name="Lake" />
        <Attachment source={mia} name="Mia" />
        <Attachment source={anna} name="Anna" />
      </AttachmentGroup>
      <AttachmentGroup layout="gallery" accessibilityLabel="Picture" testID="attachment-alone">
        <Attachment source={lake} name="Lake" width={900} height={675} />
      </AttachmentGroup>
      <AttachmentGroup layout="gallery" accessibilityLabel="Picture" testID="attachment-alone-unsized">
        <Attachment source={lake} name="Lake" />
      </AttachmentGroup>
    </View>
  )
}

/** A message of a picture alone: the send shows with the field empty, in place of the voice button; held while it uploads. */
function ComposerAttachmentProbe() {
  const [text, setText] = useState("")
  const [sent, setSent] = useState(0)
  return (
    <View style={{ gap: 8 }}>
      <Composer value={text} onChangeText={setText} canSend onSend={() => setSent((count) => count + 1)} onVoice={() => {}} testID="composer-attachment" />
      <Composer value="Caption" onChangeText={() => {}} canSend={false} onSend={() => setSent((count) => count + 100)} onVoice={() => {}} testID="composer-uploading" />
      <Text variant="footnote" color="secondary" testID="composer-attachment-sent">{`Sent ${sent}`}</Text>
    </View>
  )
}

/** The same sheet over a 24 safe area and the keyboard drawn in the browser: the Composer stands 8 over the keys. */
function ComposerSheetInsetProbe() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const insets = useContext(SafeAreaInsetsContext)
  return (
    <SafeAreaInsetsContext.Provider value={{ top: insets?.top ?? 0, left: insets?.left ?? 0, right: insets?.right ?? 0, bottom: 24 }}>
      <Button size="sm" onPress={() => setOpen(true)} testID="open-composer-inset-sheet">
        Thread over an inset
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="Thread" detent="medium" testID="composer-inset-sheet">
        <Text>Replies</Text>
        <BottomSheet.Footer>
          <Composer value={text} onChangeText={setText} testID="composer-inset-composer" />
        </BottomSheet.Footer>
      </BottomSheet>
      {open ? <SystemKeyboard /> : null}
    </SafeAreaInsetsContext.Provider>
  )
}

/** A sheet answered as a conversation: a Composer in its Footer stands by its own measures, as at a screen's foot. */
function ComposerSheetProbe() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [undone, setUndone] = useState(false)
  // A toast whose action closes the sheet it stands over: it leaves once, its dismissal told once
  const [archive, setArchive] = useState({ opened: 0, dismissed: 0 })
  return (
    <>
      <Text testID="composer-sheet-archive">{`opened ${archive.opened}, dismissed ${archive.dismissed}`}</Text>
      <Button size="sm" onPress={() => setOpen(true)} testID="open-composer-sheet">
        Thread
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="Thread" detent="medium" testID="composer-sheet">
        <ComposerMetricsText testID="composer-sheet-metrics" />
        {/* A toast shown while the sheet is open stands over it, its action in reach */}
        <Button size="sm" onPress={() => toast("Resolved", { action: { label: "Undo", onClick: () => setUndone(true) } })} testID="composer-sheet-resolve">
          Resolve
        </Button>
        <Text testID="composer-sheet-undone">{undone ? "Undone" : "Resolved"}</Text>
        <Button
          size="sm"
          onPress={() =>
            toast("Archived", {
              duration: Infinity,
              action: { label: "Open archive", onClick: () => (setOpen(false), setArchive((was) => ({ ...was, opened: was.opened + 1 }))) },
              onDismiss: () => setArchive((was) => ({ ...was, dismissed: was.dismissed + 1 })),
            })
          }
          testID="composer-sheet-archive-toast"
        >
          Archive
        </Button>
        <BottomSheet.Footer>
          <Composer value={text} onChangeText={setText} testID="composer-sheet-composer" />
        </BottomSheet.Footer>
      </BottomSheet>
    </>
  )
}

/** A bar over a white photo: Android's protection over it and past it, nothing on iOS; an app's own color through its brand. */
function MediaBarProbe() {
  const bar = (testID: string) => (
    <View style={{ height: 120, overflow: "hidden", backgroundColor: "#ffffff" }}>
      <Toolbar background="media" safeArea={false} testID={testID}>
        <Toolbar.Leading>
          <NavigationButton action="close" mobileMaterial="clear" accessibilityLabel={`Close ${testID}`} />
        </Toolbar.Leading>
      </Toolbar>
    </View>
  )
  return (
    <>
      {bar("media-bar")}
      <ThemeProvider brand={{ tokens: { "--toolbar-media-protection": "rgba(0, 0, 0, 0.6)" } }}>{bar("media-bar-brand")}</ThemeProvider>
    </>
  )
}

/**
 * A bar's title with an action after it (a filter for the list it names), short, cut short, and kept unseen by
 * `titleShown`; and the bar's metrics as a header of an app's own reads them, beside bars that draw them.
 */
function TitleActionProbe() {
  const [shown, setShown] = useState(false)
  const [pressed, setPressed] = useState("none")
  const [largeY, setLargeY] = useState(0)
  const hard = useToolbarMetrics({ background: "hard", safeArea: false })
  const soft = useToolbarMetrics({ safeArea: false })
  if (!shown)
    return (
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="open-title-action">
        Show title actions
      </Button>
    )
  const line = (metrics: typeof hard) => `${metrics.height} ${metrics.rowHeight} ${metrics.paddingTop} ${metrics.paddingBottom} ${metrics.gutter}`
  const bar = (id: string, words: string, titleShown?: boolean, subtitle?: string) => (
    <Toolbar background="hard" safeArea={false} titleShown={titleShown} testID={id}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title subtitle={subtitle} action={<IconButton icon={<Filter />} accessibilityLabel={`Filter ${id}`} onPress={() => setPressed(id)} testID={`${id}-action`} />}>
        {words}
      </Toolbar.Title>
      <Toolbar.Trailing>
        <IconButton icon={<Search />} accessibilityLabel="Search" testID={`${id}-search`} />
      </Toolbar.Trailing>
    </Toolbar>
  )
  return (
    <View style={{ gap: 8 }}>
      {bar("title-action-short", "Matches")}
      {bar("title-action-long", "Matches near you this weekend and the one after it")}
      {bar("title-action-hidden", "Hidden matches", false)}
      {bar("title-action-sub", "Likes", undefined, "This week")}
      {bar("title-action-sub-long", "Likes", undefined, "Everyone who liked you this week and the week before it")}
      {/* A large title riding the scroll (iOS): the action of the copy that shows takes the press */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" onPress={() => setLargeY(0)} testID="title-action-large-top">
          Top
        </Button>
        <Button size="sm" onPress={() => setLargeY(200)} testID="title-action-large-down">
          Down
        </Button>
      </View>
      <View style={{ height: 200, overflow: "hidden" }}>
        <Toolbar safeArea={false} titleStyle="large" scrollY={largeY} testID="title-action-large">
          <Toolbar.Title action={<IconButton icon={<Filter />} accessibilityLabel="Filter large" onPress={() => setPressed(`large-${largeY}`)} testID="title-action-large-action" />}>
            Orders
          </Toolbar.Title>
        </Toolbar>
      </View>
      <Toolbar safeArea={false} testID="metrics-soft-bar">
        <Toolbar.Leading>
          <NavigationButton action="back" />
        </Toolbar.Leading>
        <Toolbar.Title>Soft</Toolbar.Title>
      </Toolbar>
      <Text testID="toolbar-metrics-hard">{line(hard)}</Text>
      <Text testID="toolbar-metrics-soft">{line(soft)}</Text>
      <Text testID="title-action-pressed">{pressed}</Text>
    </View>
  )
}

/** Android's opaque bar lifting on scroll beside one that does not, at rest and with content under them. */
function LiftProbe() {
  const theme = useTheme()
  const [lifted, setLifted] = useState(false)
  // A scroll's offset, as a number and as an animated value, read by bars told nothing else
  const [offset, setOffset] = useState(0)
  const [animatedOffset] = useState(() => new Animated.Value(0))
  // A move held at its start, from a bar at rest
  const [held] = useState(() => new Animated.Value(0))
  // A grouped screen of its own: the bar at rest takes its color
  const bar = (id: string, lift: boolean) => (
    <Toolbar background="hard" safeArea={false} liftOnScroll={lift} scrolled={lifted} canvasColor={theme.colors.groupedBackground} testID={id}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title>Matches</Toolbar.Title>
    </Toolbar>
  )
  return (
    <View style={{ gap: 24, paddingBottom: 24, backgroundColor: theme.colors.groupedBackground }}>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setLifted((old) => !old)} testID="lift-toggle">
        {lifted ? "Lifted" : "At rest"}
      </Button>
      {bar("lift-bar", true)}
      {bar("lift-plain", false)}
      <Button
        size="sm"
        color="secondary"
        variant="soft"
        onPress={() => {
          const next = offset > 0 ? 0 : 40
          setOffset(next)
          animatedOffset.setValue(next)
        }}
        testID="lift-scroll"
      >
        {offset > 0 ? "Scrolled 40" : "Scroll 0"}
      </Button>
      {[
        ["lift-number", offset],
        ["lift-animated", animatedOffset],
      ].map(([id, y]) => (
        <Toolbar key={id as string} background="hard" safeArea={false} liftOnScroll scrollY={y as number | Animated.Value} canvasColor={theme.colors.groupedBackground} testID={id as string}>
          <Toolbar.Title>Matches</Toolbar.Title>
        </Toolbar>
      ))}
      <Toolbar
        background="hard"
        safeArea={false}
        canvasColor={theme.colors.groupedBackground}
        testID="lift-move"
        transition={{
          from: (
            <Toolbar background="hard" safeArea={false} liftOnScroll canvasColor={theme.colors.groupedBackground}>
              <Toolbar.Title>Matches</Toolbar.Title>
            </Toolbar>
          ),
          progress: held,
        }}
      >
        <Toolbar.Title>Matches</Toolbar.Title>
      </Toolbar>
    </View>
  )
}

/**
 * IntroHeaders: the kit's own (a symbol, its title and description), an app's own title told by its line with steps
 * over it, a body description and a hint under it, and a symbol a brand stands further over the title
 */
function IntroHeaderProbe() {
  return (
    <View style={{ gap: 24 }}>
      <IntroHeader testID="intro-plain" media={<View testID="intro-plain-media" style={{ width: 80, height: 80 }} />} title={<Text testID="intro-plain-title">Add Email</Text>} description={<Text testID="intro-plain-description">One you check often.</Text>} />
      <IntroHeader
        testID="intro-own"
        steps={<View testID="intro-own-steps"><ProgressSteps variant="minimal" current={2} total={4} /></View>}
        titleLine={{ fontSize: 32, lineHeight: 32 }}
        title={<Text testID="intro-own-title" style={{ fontSize: 32, lineHeight: 32, fontWeight: "800" }}>Your name</Text>}
        descriptionVariant="body"
        description={<Text testID="intro-own-description">As it will show on your profile.</Text>}
      >
        <Text testID="intro-own-hint" variant="footnote" color="secondary">You can change it later.</Text>
      </IntroHeader>
      {/* Media in the middle on either platform, a kit icon at its size there, its color the one it sets */}
      <IntroHeader testID="intro-center" mediaAlign="center" media={<EditPencil color="#ff2d55" />} title={<Text testID="intro-center-title">Two-step verification</Text>} />
      <ThemeProvider brand={{ tokens: { "--intro-header-media-gap": "40px", "--intro-header-media-gap-android": "40px", "--intro-header-steps-gap": "12px" } }}>
        <IntroHeader
          testID="intro-brand"
          steps={<View testID="intro-brand-steps" style={{ height: 4 }} />}
          media={<View testID="intro-brand-media" style={{ width: 80, height: 80 }} />}
          title={<Text testID="intro-brand-title">Why we ask</Text>}
        />
      </ThemeProvider>
    </View>
  )
}

/** A screen's bottom actions as a screen of its own reads them (useBottomActionsMetrics), beside the actions drawn. */
function ActionsMetricsProbe() {
  const metrics = useBottomActionsMetrics({ count: 2 })
  const one = useBottomActionsMetrics()
  return (
    <View>
      <Text testID="actions-metrics">{[metrics.side, metrics.height, metrics.gap, metrics.paddingTop, metrics.bottom, metrics.top].join(" ")}</Text>
      {/* The soft edge one floating action stands on, and where the metrics say it starts and how far it eases in */}
      <Text testID="actions-edge-metrics">{`${one.edge.top} ${one.edge.fade} ${metrics.edge.top}`}</Text>
      <View testID="actions-edge-frame" style={{ height: 200 }}>
        <BottomActions floating testID="actions-edge">
          <Button>Continue</Button>
        </BottomActions>
      </View>
      <BottomActions testID="actions-metrics-box">
        <Button testID="actions-metrics-first">Continue</Button>
        <Button testID="actions-metrics-second">Not now</Button>
      </BottomActions>
      {/* An app that chooses pills once (ThemeProvider's buttonShape): a Button with words that sets no shape is round */}
      <ThemeProvider buttonShape="round">
        <Button testID="button-shape-round">Continue</Button>
        <Button shape="square" testID="button-shape-own">Continue</Button>
      </ThemeProvider>
      {/* A pill where the Button asks for one (Android's round shape; iOS's capsule anyway) */}
      <BottomActions testID="actions-pill">
        <Button pill testID="actions-pill-button">Continue</Button>
        <Button size="sm" shape="round" variant="solid" testID="actions-pill-small">Later</Button>
      </BottomActions>
      {/* The side on a phone 440pt wide: the kit's 36, and an app's that follows its words' line (40 there) */}
      <ThemeProvider viewportWidth={440}>
        <ActionsSideLine testID="actions-side-wide" />
        <ThemeProvider brand={{ tokens: { "--bottom-actions-side": "calc(var(--page-gutter) + var(--list-row-inset))" } }}>
          <ActionsSideLine testID="actions-side-wide-line" />
        </ThemeProvider>
      </ThemeProvider>
      <ThemeProvider brand={{ tokens: { "--bottom-actions-side": "calc(var(--page-gutter) + var(--list-row-inset))" } }}>
        <ActionsSideLine testID="actions-side-line" />
      </ThemeProvider>
      {/* Android's side keeps to the page's gutter an app sets, or to its own token */}
      <ThemeProvider brand={{ tokens: { "--page-gutter-android": "24px" } }}>
        <ActionsSideLine testID="actions-side-gutter" />
        <ThemeProvider brand={{ tokens: { "--bottom-actions-side-android": "20px" } }}>
          <ActionsSideLine testID="actions-side-own" />
        </ThemeProvider>
      </ThemeProvider>
    </View>
  )
}

function ActionsSideLine({ testID }: { testID: string }) {
  const { side } = useBottomActionsMetrics()
  return <Text testID={testID}>{String(side)}</Text>
}

/**
 * A sheet's hero under a brand's step (20 on each platform, past iOS's 4 and Android's 16): the description further
 * under the title's words than its own lines are apart; and the kit's, as it was. Under the same step, the hero's own
 * in its place: 30, and 0 (the platform's gap again).
 */
function HeroStepProbe() {
  type Which = "plain" | "step" | "own" | "none"
  const [open, setOpen] = useState<false | Which>(false)
  const sheet = (which: Which) => (
    <BottomSheet
      open={open === which}
      onOpenChange={(next) => setOpen(next ? which : false)}
      hero={{ icon: <Heart />, title: "What's New", description: "Replies now quote the message they answer." }}
      testID={`hero-step-${which}`}
    >
      <Text>Threads count their answers under each message.</Text>
    </BottomSheet>
  )
  const step = { "--title-description-step": "20px", "--title-description-step-android": "20px" }
  const hero = (px: string) => ({ ...step, "--bottom-sheet-hero-title-description-step": px, "--bottom-sheet-hero-title-description-step-android": px })
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setOpen("plain")} testID="open-hero-step-plain">
        Hero gap
      </Button>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setOpen("step")} testID="open-hero-step">
        Hero step
      </Button>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setOpen("own")} testID="open-hero-step-own">
        Hero's own
      </Button>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setOpen("none")} testID="open-hero-step-none">
        Hero's 0
      </Button>
      {sheet("plain")}
      <ThemeProvider brand={{ tokens: step }}>{sheet("step")}</ThemeProvider>
      <ThemeProvider brand={{ tokens: hero("30px") }}>{sheet("own")}</ThemeProvider>
      <ThemeProvider brand={{ tokens: hero("0px") }}>{sheet("none")}</ThemeProvider>
    </View>
  )
}

/**
 * An empty message under a title of the app's own (a display face, 40/34): the message's title, the app's Text with
 * and without `titleLine`, and the message's title taking it; each in the default size and the compact one.
 */
function EmptyTitleProbe() {
  const [shown, setShown] = useState(false)
  if (!shown)
    return (
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="open-empty-title">
        Show empty titles
      </Button>
    )
  const display = { fontSize: 40, lineHeight: 34 }
  const message = (prefix: string, own: boolean, line: boolean, size: "sm" | "md" = "md") => (
    <EmptyMessage fill="none" size={size} titleLine={line ? display : undefined} testID={prefix}>
      {own ? (
        <Text accessibilityRole="header" weight="bold" style={[display, { textAlign: "center" }]}>
          No matches
        </Text>
      ) : (
        <EmptyMessage.Title>No matches</EmptyMessage.Title>
      )}
      <EmptyMessage.Description>Try another word.</EmptyMessage.Description>
    </EmptyMessage>
  )
  return (
    <View>
      {message("empty-kit", false, false)}
      {message("empty-own", true, false)}
      {message("empty-own-line", true, true)}
      {message("empty-kit-line", false, true)}
      {message("empty-kit-sm", false, false, "sm")}
      {message("empty-own-sm", true, false, "sm")}
      {message("empty-own-line-sm", true, true, "sm")}
      {message("empty-kit-line-sm", false, true, "sm")}
    </View>
  )
}

/**
 * A profile's actions: two in the middle a pitch apart, four sharing the width, a brand's own button in a tile's place,
 * a label in two lines, and right to left. Drawn on a press, and every press counted.
 */
function ActionTilesProbe() {
  const [shown, setShown] = useState(false)
  const [pressed, setPressed] = useState<string[]>([])
  if (!shown)
    return (
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="open-action-tiles">
        Show action tiles
      </Button>
    )
  const press = (key: string) => () => setPressed((now) => [...now, key])
  return (
    <View style={{ gap: 16 }}>
      <ActionTiles
        testID="tiles-two"
        items={[
          { key: "message", label: "Message", icon: <Chat />, count: 3, onPress: press("message"), testID: "tile-message" },
          { key: "call", label: "Call", icon: <Phone />, onPress: press("call"), testID: "tile-call" },
        ]}
      />
      <ActionTiles
        testID="tiles-many"
        items={[
          { key: "message", label: "Message", icon: <Chat />, onPress: press("four-message"), testID: "tile-many-message" },
          { key: "call", label: "Call", icon: <Phone />, onPress: press("four-call") },
          { key: "video", label: "Video", icon: <VideoGrid />, onPress: press("four-video") },
          { key: "share", label: "Share", icon: <Share />, onPress: press("four-share") },
          { key: "like", label: "Like", icon: <Heart />, onPress: press("four-like"), testID: "tile-many-like" },
        ]}
      />
      <ActionTiles
        testID="tiles-brand"
        items={[
          { key: "chat", label: "Message", icon: <Chat />, testID: "tile-plain" },
          {
            key: "uplift",
            label: "Uplift",
            count: 2,
            control: (button) => <IconButton {...button} icon={<Bolt />} color="accent" variant="solid" />,
            onPress: press("uplift"),
            testID: "tile-uplift",
          },
          // An app's button that keeps the look it is given: as the tile's own
          { key: "spread", label: "Chat", control: (button) => <IconButton {...button} icon={<Chat />} />, testID: "tile-spread" },
        ]}
      />
      <ActionTiles
        testID="tiles-long"
        items={[
          { key: "message", label: "Envoyer un message privé", icon: <Chat />, testID: "tile-long" },
          { key: "call", label: "Appeler", icon: <Phone /> },
          { key: "video", label: "Vidéo", icon: <VideoGrid /> },
        ]}
      />
      <View style={{ direction: "rtl" }}>
        <ActionTiles
          testID="tiles-rtl"
          items={[
            { key: "message", label: "Message", icon: <Chat />, count: 3, testID: "tile-rtl-message" },
            { key: "call", label: "Call", icon: <Phone />, testID: "tile-rtl-call" },
          ]}
        />
      </View>
      {/* A brand's pitch of 0: the row's width shared, on iOS too */}
      <ThemeProvider brand={{ tokens: { "--action-tiles-pitch": "0px" } }}>
        <ActionTiles
          testID="tiles-shared"
          items={[
            { key: "message", label: "Message", icon: <Chat />, testID: "tile-shared-message" },
            { key: "call", label: "Call", icon: <Phone />, testID: "tile-shared-call" },
          ]}
        />
      </ThemeProvider>
      {/* Loading: each place in the tiles' own shape, and the measures a screen of its own reads */}
      <ActionTiles testID="tiles-loading" loading items={["one", "two", "three"].map((key) => ({ key, label: "" }))} />
      {/* At a larger text size, loading and loaded: the label's line grows, and the placeholder's with it */}
      <ThemeProvider textScale={1.5}>
        <ActionTiles testID="tiles-loading-scaled" loading items={["one", "two"].map((key) => ({ key, label: "" }))} />
        <ActionTiles
          testID="tiles-loaded-scaled"
          items={[
            { key: "message", label: "Chat", icon: <Chat /> },
            { key: "call", label: "Call", icon: <Phone /> },
          ]}
        />
        {/* A brand's taller Android tile (64): its height takes the label's growth, loading or loaded */}
        <ThemeProvider brand={{ tokens: { "--action-tiles-tile-height": "64px" } }}>
          <ActionTiles testID="tiles-loading-tall" loading items={["one", "two"].map((key) => ({ key, label: "" }))} />
          <ActionTiles
            testID="tiles-loaded-tall"
            items={[
              { key: "message", label: "Chat", icon: <Chat /> },
              { key: "call", label: "Call", icon: <Phone /> },
            ]}
          />
        </ThemeProvider>
      </ThemeProvider>
      {/* A smaller text size under a brand's shorter Android tile (52): the label's line shrinks, loading or loaded */}
      <ThemeProvider textScale={0.8} brand={{ tokens: { "--action-tiles-tile-height": "52px" } }}>
        <ActionTiles testID="tiles-loading-small" loading items={["one", "two"].map((key) => ({ key, label: "" }))} />
        <ActionTiles
          testID="tiles-loaded-small"
          items={[
            { key: "message", label: "Chat", icon: <Chat /> },
            { key: "call", label: "Call", icon: <Phone /> },
          ]}
        />
      </ThemeProvider>
      <TilesMetricsLine />
      <Text testID="tiles-pressed">{pressed.join(" ")}</Text>
    </View>
  )
}

function TilesMetricsLine() {
  const metrics = useActionTilesMetrics()
  return <Text testID="tiles-metrics">{[metrics.shape, metrics.height, metrics.radius, metrics.pitch, metrics.gap, metrics.labelGap, metrics.labelLine].join(" ")}</Text>
}

/**
 * A strip's label on two lines: a count and its noun in French, in a strip with a sublabel and in one without, beside
 * the same strips whose labels keep one line. Drawn on a press.
 */
function StripLinesProbe() {
  const [shown, setShown] = useState(false)
  if (!shown)
    return (
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="open-strip-lines">
        Show strip lines
      </Button>
    )
  const strip = (prefix: string, lines: 1 | 2, sublabel: boolean) => (
    <AvatarStrip
      items={[
        { key: "likes", label: "7 mentions J'aime", icon: Heart, labelLines: lines, onPress: () => {}, testID: `${prefix}-likes` },
        { key: "anna", label: "Anna", sublabel: sublabel ? "2 j restants" : undefined, seen: false, onPress: () => {}, testID: `${prefix}-anna` },
        { key: "mia", label: "Mia", seen: true, onPress: () => {} },
      ]}
      testID={prefix}
    />
  )
  return (
    <View>
      {strip("strip-one-sub", 1, true)}
      {strip("strip-two-sub", 2, true)}
      {strip("strip-one", 1, false)}
      {strip("strip-two", 2, false)}
    </View>
  )
}

/**
 * A tab bar on a screen pushed aside and back, as a stack pushes a page over it (the screen under the page moves 30% of
 * its width to the leading side): glass measured while the screen stood aside must measure again once it is back.
 */
function PushedTabs() {
  const [shift] = useState(() => new Animated.Value(0))
  const [width, setWidth] = useState(0)
  const move = (to: number) => Animated.timing(shift, { toValue: to * width, duration: 350, useNativeDriver: false }).start()
  return (
    <View style={{ gap: 8 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View style={{ overflow: "hidden" }}>
        <Animated.View style={{ transform: [{ translateX: shift }] }} testID="pushed-tabs">
          <TabBar background="none" safeArea={false} defaultValue="home" aria-label="Pushed tabs">
            <TabBar.Item value="home" label="Home" icon={<Home />} />
            <TabBar.Item value="alerts" label="Alerts" icon={<Bell />} />
            <TabBar.Item value="find" label="Find" icon={<Search />} />
            <TabBar.Item value="settings" label="Settings" icon={<SettingsCog />} />
          </TabBar>
        </Animated.View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" onPress={() => move(-0.3)} testID="push-aside">
          Push
        </Button>
        <Button size="sm" onPress={() => move(0)} testID="push-back">
          Back
        </Button>
      </View>
    </View>
  )
}

/**
 * A list in a scroll view of its own in a sheet, from under the sheet's bar: scrolled, it shows the bar's edge. A strip
 * at the sheet's foot scrolls apart: the drag reads each view's scroll by itself.
 */
function OwnScrollList() {
  const sheetScroll = useSheetScroll()
  return (
    <>
      <ScrollView {...sheetScroll} style={styles.ownScroll} contentContainerStyle={styles.ownScrollList} testID="own-scroll-list">
        {Array.from({ length: 60 }, (_, index) => (
          <Text key={index} style={styles.ownScrollRow}>
            Place {index + 1}
          </Text>
        ))}
      </ScrollView>
      <OwnScrollStrip />
    </>
  )
}

function OwnScrollStrip() {
  const sheetScroll = useSheetScroll()
  return (
    <ScrollView {...sheetScroll} style={styles.ownScrollStrip} contentContainerStyle={styles.ownScrollStripList} testID="own-scroll-strip">
      {Array.from({ length: 8 }, (_, index) => (
        <Text key={index} style={styles.ownScrollRow}>
          Nearby {index + 1}
        </Text>
      ))}
    </ScrollView>
  )
}

/**
 * The rows of each bar menu: as the ref app's, a check, a grid and a destructive one after a separator, given to the
 * menu as its own children (a fragment), so a menu opened up can list them from its button.
 */
function barMenuItems() {
  return (
    <>
      <Menu.Item icon={<CheckCircle />} onSelect={() => {}}>Select</Menu.Item>
      <Menu.Item icon={<VideoGrid />} onSelect={() => {}}>View as Gallery</Menu.Item>
      <Menu.Separator />
      <Menu.Item icon={<RemoveTrash />} danger onSelect={() => {}}>Delete All</Menu.Item>
    </>
  )
}

const NOTES = Array.from({ length: 12 }, (_, index) => `Note ${index + 1}`)
const TEMPLATES = Array.from({ length: 12 }, (_, index) => `Template ${index + 1}`)

/**
 * A menu taller than the screen, in sections each begun by a label alone (no separator between them): it scrolls, and
 * opened up it lists each label's items under it and starts at its foot, its first item nearest the button.
 */
function longMenuItems() {
  return (
    <>
      <Menu.Label>Recent</Menu.Label>
      {NOTES.map((note) => (
        <Menu.Item key={note} onSelect={() => {}}>{note}</Menu.Item>
      ))}
      <Menu.Label>Templates</Menu.Label>
      {TEMPLATES.map((template) => (
        <Menu.Item key={template} onSelect={() => {}}>{template}</Menu.Item>
      ))}
    </>
  )
}

/** A bar button that opens a menu. */
function BarMenu({ id, label, icon, items = barMenuItems() }: { id: string; label: string; icon: ComponentProps<typeof IconButton>["icon"]; items?: ReactNode }) {
  return (
    <Menu>
      <Menu.Trigger>
        <IconButton icon={icon} accessibilityLabel={label} testID={id} />
      </Menu.Trigger>
      <Menu.Content aria-label={label} testID={`${id}-menu`}>
        {items}
      </Menu.Content>
    </Menu>
  )
}

/**
 * Menus from the four corners of a screen, as the ref app's menus-bar4: a top bar's leading and trailing buttons and a
 * bottom bar's, over the whole viewport (fixed in a browser, a Modal on a phone, where nothing stands fixed).
 */
function BarMenusProbe() {
  const theme = useTheme()
  const [shown, setShown] = useState(false)
  return (
    <>
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="bar-menus-open">Bar menus</Button>
      {shown && (
        <BarMenusLayer onClose={() => setShown(false)}>
          <View style={[styles.barMenus, { position: Platform.OS === "web" ? ("fixed" as "absolute") : "absolute", backgroundColor: theme.colors.groupedBackground }]} testID="bar-menus">
            <Toolbar>
              <Toolbar.Leading>
                <BarMenu id="bar-menu-tl" label="Filter" icon={<Filter />} />
              </Toolbar.Leading>
              <Toolbar.Title>Bar menus</Toolbar.Title>
              <Toolbar.Trailing>
                <BarMenu id="bar-menu-tr" label="More" icon={<DotsHorizontal />} />
              </Toolbar.Trailing>
            </Toolbar>
            <View style={styles.barMenusMiddle}>
              <Button color="secondary" variant="soft" onPress={() => setShown(false)} testID="bar-menus-close">Close</Button>
            </View>
            <Toolbar placement="bottom">
              <Toolbar.Leading>
                <BarMenu id="bar-menu-bl" label="Folders" icon={<Folder />} />
              </Toolbar.Leading>
              <Toolbar.Trailing>
                <BarMenu id="bar-menu-br" label="Compose" icon={<EditPencil />} items={longMenuItems()} />
              </Toolbar.Trailing>
            </Toolbar>
          </View>
        </BarMenusLayer>
      )}
    </>
  )
}

/** The probe's layer over the viewport: in a browser the page itself, on a phone a Modal. */
function BarMenusLayer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  if (Platform.OS === "web") return <>{children}</>
  return (
    <Modal visible animationType="none" onRequestClose={onClose}>
      {children}
    </Modal>
  )
}

/**
 * Overlays drawn again as they stood: Redraw makes the probe's part of the screen again with its dialog, its sheet or
 * its action sheet at its source open, as a change of language makes an Android Activity again. In an OverlayRestore
 * they stand in place, with no entrance; one opened afterwards comes in as usual. An action sheet's actions close it:
 * in a browser `window.restoreRedraw()` draws the screen again under it.
 */
/**
 * A page's icon in place of its dot (indicatorIcon), as UIPageControl's setIndicatorImage(_:forPage:) on iOS 27.2: a
 * seal on the first of five pages, the current page away from it and on it, a column, and plain dots beside for the
 * capsule's thickness.
 */
/** The cities a searchable sheet lists, filtered by its field */
const CITIES = ["Amsterdam", "Athens", "Barcelona", "Berlin", "Brussels", "Budapest", "Copenhagen", "Dublin", "Helsinki", "Lisbon", "London", "Madrid", "Milan", "Oslo", "Paris", "Prague", "Reykjavik", "Riga", "Rome", "Stockholm", "Tallinn", "Vienna", "Vilnius", "Warsaw", "Zurich"]

/**
 * A search at the foot of a sheet (BottomSheet.Toolbar), as iOS 27.2's .searchable in a sheet: a large sheet of
 * cities and a sheet as tall as its content (six), the field filtering them; while the search is active (focused or
 * holding a query) an X after the field ends it.
 */
function SheetSearchProbe() {
  const [open, setOpen] = useState<"large" | "content" | "footer" | "sharp" | null>(null)
  const [query, setQuery] = useState("")
  const [focused, setFocused] = useState(false)
  const field = useRef<ComponentRef<typeof Input>>(null)
  const active = focused || query.length > 0
  const shown = CITIES.slice(0, open === "content" ? 6 : CITIES.length).filter((city) => city.toLowerCase().includes(query.trim().toLowerCase()))
  const end = () => {
    setQuery("")
    setFocused(false)
    field.current?.blur()
  }
  return (
    <View style={styles.restore}>
      <Button size="sm" onPress={() => setOpen("large")} testID="sheet-search-open">
        Search sheet
      </Button>
      <Button size="sm" onPress={() => setOpen("content")} testID="sheet-search-short-open">
        Short search
      </Button>
      <Button size="sm" onPress={() => setOpen("footer")} testID="sheet-search-footer-open">
        Search and apply
      </Button>
      <Button size="sm" onPress={() => setOpen("sharp")} testID="sheet-search-sharp-open">
        Sharp search
      </Button>
      <BottomSheet
        open={open != null}
        onOpenChange={(next) => {
          if (next) return
          setOpen(null)
          end()
        }}
        detent={open === "content" ? "content" : "large"}
        title="Cities"
        testID="sheet-search"
      >
        <List testID="sheet-search-list">
          {shown.map((city) => (
            <ListItem key={city} label={city} testID={`sheet-search-row-${city}`} />
          ))}
        </List>
        <BottomSheet.Toolbar active={active} edge={open === "sharp" ? "none" : undefined} testID="sheet-search-bar">
          <Toolbar.Content fill>
            <Input
              ref={field}
              variant="soft"
              pill
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Search"
              accessibilityLabel="Search cities"
              startAdornment={<Search />}
              testID="sheet-search-field"
            />
          </Toolbar.Content>
          {active ? (
            <Toolbar.Trailing>
              <NavigationButton action="close" onPress={end} testID="sheet-search-end" />
            </Toolbar.Trailing>
          ) : null}
        </BottomSheet.Toolbar>
        {/* A search over an action: the bar stands on the footer's actions */}
        {open === "footer" ? (
          <BottomSheet.Footer>
            <Button onPress={() => setOpen(null)} testID="sheet-search-apply">
              Apply
            </Button>
          </BottomSheet.Footer>
        ) : null}
      </BottomSheet>
      {/* The phone's keyboard, drawn in the browser while the field has focus: the sheet and its bar stand on it */}
      {open != null ? <SystemKeyboard /> : null}
    </View>
  )
}

/**
 * The emoji panel at a window's end over the phone's keyboard, drawn in the browser: the window ends over the keys as a
 * phone's screen does, and a search in the panel keeps one row of finds over them.
 */
function EmojiPanelProbe() {
  const theme = useTheme()
  const [shown, setShown] = useState(false)
  const inset = useKeyboardInset()
  return (
    <>
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="emoji-panel-open">Emoji panel over the keys</Button>
      {/* A Modal over the whole window, in a browser too: the screen's scroller is a transformed box, which a fixed
          layer would stand in rather than the window, and the drawn keys stand at the window's foot */}
      <Modal visible={shown} transparent animationType="none" onRequestClose={() => setShown(false)}>
        <View style={[styles.barMenus, { position: "absolute", backgroundColor: theme.colors.background, justifyContent: "flex-end", paddingBottom: inset }]} testID="emoji-panel-window">
          <View style={styles.barMenusMiddle}>
            <Button color="secondary" variant="soft" onPress={() => setShown(false)} testID="emoji-panel-close">Close</Button>
          </View>
          <EmojiKeyboard emojis={EMOJIS} groups={EMOJI_GROUPS} recents={["😂", "❤️"]} onSelect={() => undefined} testID="probe-panel" />
          <SystemKeyboard />
        </View>
      </Modal>
    </>
  )
}

/**
 * A chat's composer over the phone's keyboard, drawn in the browser: a press on its buttons leaves the field its focus
 * and the keys up, its menu opens over the keys, and it goes down with the keys as they go. Its emoji button swaps the
 * keys for the emoji panel and back.
 */
function ComposerKeysProbe() {
  const theme = useTheme()
  const [shown, setShown] = useState(false)
  const [draft, setDraft] = useState("")
  const [said, setSaid] = useState("None")
  const [panel, setPanel] = useState(false)
  const field = useRef<ComponentRef<typeof TextInput>>(null)
  const inset = useKeyboardInset()
  return (
    <>
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="composer-keys-open">Composer over the keys</Button>
      <Modal visible={shown} transparent animationType="none" onRequestClose={() => setShown(false)}>
        <View style={[styles.barMenus, { position: "absolute", backgroundColor: theme.colors.background, justifyContent: "flex-end", paddingBottom: inset }]} testID="composer-keys-window">
          <View style={styles.barMenusMiddle}>
            <Button color="secondary" variant="soft" onPress={() => setShown(false)} testID="composer-keys-close">Close</Button>
            <Text testID="composer-keys-said">{`Chose: ${said}`}</Text>
          </View>
          {/* A message held while the field types: its bar's plus opens every emoji in a sheet, in the keys' place */}
          <Message
            direction="incoming"
            testID="composer-keys-message"
            reactions={
              <>
                <ContextMenu.AccessoryItem accessibilityLabel="Heart" onPress={() => setSaid("Heart")}>
                  ❤️
                </ContextMenu.AccessoryItem>
                <ContextMenu.AccessoryItem more accessibilityLabel="More Reactions" testID="composer-keys-more" />
                <ContextMenu.AccessoryEmojiPanel emojis={EMOJIS} groups={EMOJI_GROUPS} recents={["😂", "❤️"]} onSelect={(emoji) => setSaid(emoji.name)} testID="composer-keys-emoji" />
              </>
            }
            menu={<ContextMenu.Item onSelect={() => setSaid("Reply")}>Reply</ContextMenu.Item>}
          >
            Hold me while typing
          </Message>
          <Composer
            value={draft}
            onChangeText={setDraft}
            onSend={() => setDraft("")}
            addIcon={<Clip />}
            addLabel="Attach"
            addMenu={
              <>
                <Menu.Item onSelect={() => setSaid("Camera")}>Camera</Menu.Item>
                <Menu.Item onSelect={() => setSaid("Photos")}>Photos</Menu.Item>
              </>
            }
            onVoice={() => setSaid("Voice")}
            onFocus={() => setPanel(false)}
            inputRef={field}
            endAdornment={
              <Composer.Adornment
                icon={panel ? <Keyboard /> : <SimpleSmile />}
                accessibilityLabel={panel ? "Keyboard" : "Emoji"}
                onPress={() => {
                  if (panel) field.current?.focus()
                  else {
                    field.current?.blur()
                    setPanel(true)
                  }
                }}
                testID="composer-keys-toggle"
              />
            }
            testID="composer-keys"
          />
          {panel ? <EmojiKeyboard emojis={EMOJIS} groups={EMOJI_GROUPS} onSelect={() => undefined} onKeyboard={() => field.current?.focus()} testID="composer-keys-panel" /> : null}
          <SystemKeyboard />
        </View>
      </Modal>
    </>
  )
}

function IconPagesProbe() {
  const [page, setPage] = useState(2)
  const seal = (index: number) => (index === 0 ? <VerifiedFilled /> : undefined)
  return (
    <View style={styles.iconPages}>
      <PageControl count={5} value={page} onChange={setPage} indicatorIcon={seal} testID="icon-pages" />
      <PageControl count={5} defaultValue={2} background="prominent" indicatorIcon={seal} testID="icon-pages-prominent" />
      <PageControl count={5} defaultValue={2} background="prominent" testID="plain-pages-prominent" />
      <PageControl count={5} defaultValue={0} direction="vertical" background="prominent" indicatorIcon={seal} testID="icon-pages-column" />
    </View>
  )
}

/** Android's words that start a block stand on one line: a menu's label on its items' words, a list's footer on its rows'. */
function TextLinesProbe() {
  return (
    <View style={{ gap: 8 }}>
      <Menu>
        <Menu.Trigger>
          <Button color="secondary" variant="soft" testID="open-label-menu">Label menu</Button>
        </Menu.Trigger>
        <Menu.Content aria-label="Label menu" testID="label-menu">
          <Menu.Label>Open with</Menu.Label>
          <Menu.Item onSelect={() => {}}>Gmail</Menu.Item>
          <Menu.Item onSelect={() => {}}>Outlook</Menu.Item>
        </Menu.Content>
      </Menu>
      {/* Each label on its own group's words: a group of icons (62), then one with none, its first icon hidden (18) */}
      <Menu>
        <Menu.Trigger>
          <Button color="secondary" variant="soft" testID="open-mixed-menu">Mixed menu</Button>
        </Menu.Trigger>
        <Menu.Content aria-label="Mixed menu" testID="mixed-menu">
          <Menu.Label>Edit</Menu.Label>
          <Menu.Item icon={<EditPencil />} onSelect={() => {}}>Rename</Menu.Item>
          <Menu.Separator />
          <Menu.Label>Send with</Menu.Label>
          <Menu.Item icon={false} onSelect={() => {}}>Gmail</Menu.Item>
          <Menu.Item onSelect={() => {}}>Outlook</Menu.Item>
          <Menu.Separator />
          <Menu.Label>Organize</Menu.Label>
          <Menu.Sub>
            <Menu.SubTrigger icon={<Folder />}>Move to</Menu.SubTrigger>
            <Menu.SubContent>
              <Menu.Item onSelect={() => {}}>Archive</Menu.Item>
            </Menu.SubContent>
          </Menu.Sub>
        </Menu.Content>
      </Menu>
      <List footer="Footer words" testID="footer-line">
        <ListItem label="Row words" />
      </List>
    </View>
  )
}

/** What stands at a row's end (a value, a badge after a value, a select's value, a switch): on Android on one line. */
function RowEndsProbe() {
  const [role, setRole] = useState("admin")
  return (
    <List testID="row-ends">
      <ListItem label="Distance" value="50 km" testID="end-value" />
      <ListItem label="Plan" value="Free" trailing={<Badge testID="end-badge">New</Badge>} />
      <Field row label="Role">
        <Select value={role} options={[{ label: "Admin", value: "admin" }, { label: "Editor", value: "editor" }]} onChange={(option) => setRole(option.value)} testID="end-select" />
      </Field>
      <Field row label="Alerts">
        <Switch defaultChecked testID="end-switch" />
      </Field>
    </List>
  )
}

/** An app's own wrapper of Input in a card's row (not Plex UI's Input itself), with a clear button and a footer. */
function WrappedField(props: ComponentProps<typeof Input>) {
  return <Input {...props} />
}

function CardFieldProbe() {
  const [text, setText] = useState("")
  return (
    <List footer="Shown on your profile." testID="card-field">
      <Field row hideLabel label="Bio">
        <WrappedField value={text} onChangeText={setText} onClear={() => setText("")} placeholder="Bio" testID="card-field-input" />
      </Field>
    </List>
  )
}

/** Android's page fields with errors: a short one in the label's place, a long one under the field, a FloatingLabelInput's. */
function FieldErrorsProbe() {
  return (
    <View style={{ gap: 12, paddingHorizontal: 16 }}>
      <TextField label="Code" defaultValue="12" errorMessage="Too short" testID="error-short" />
      <TextField
        label="Password"
        defaultValue="abc"
        errorMessage="Use at least 12 characters, with a number, a capital letter and a sign, and no part of your name"
        testID="error-long"
      />
      <FloatingLabelInput label="Nickname" defaultValue="x" errorMessage="Taken" testID="error-floating" />
    </View>
  )
}

/**
 * Android's popover tips: one with the app's Buttons (one loading) and a symbol-sized picture, the inline tip's card;
 * one of words alone, Telegram's dark hint.
 */
function HintActionsProbe() {
  const [open, setOpen] = useState(false)
  const [went, setWent] = useState(0)
  const [barOpen, setBarOpen] = useState(false)
  const [wordsOpen, setWordsOpen] = useState(false)
  return (
    <View style={{ alignItems: "flex-start" }}>
      <Tip.Popover open={wordsOpen} onOpenChange={setWordsOpen} side="bottom" title="Swipe a chat to the left to pin it at the top of the list, over the others" testID="tip-hint-words">
        <Button color="secondary" variant="soft" onPress={() => setWordsOpen(true)} testID="open-hint-words">
          Hint words
        </Button>
      </Tip.Popover>
      <Tip.Popover
        open={open}
        onOpenChange={setOpen}
        side="bottom"
        icon={<Bell />}
        iconSize="symbol"
        title="Turn on alerts"
        description="Hear about replies at once."
        actions={
          <>
            <Button loading onPress={() => setWent((count) => count + 100)} testID="hint-loading">
              Saving
            </Button>
            <Button onPress={() => setWent((count) => count + 1)} testID="hint-go">
              Go
            </Button>
          </>
        }
        testID="tip-hint-actions"
      >
        <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-hint-actions">
          Hint actions
        </Button>
      </Tip.Popover>
      <Text testID="hint-went">{`went ${went}`}</Text>
      {/* A hint opened from a bar's slot: its actions keep the hint's look, not the bar's */}
      <Toolbar placement="bottom" background="none" safeArea={false} testID="hint-bar">
        <Toolbar.Trailing>
          <Tip.Popover open={barOpen} onOpenChange={setBarOpen} side="top" title="From the bar" description="Its actions are the hint's." actions={<Button testID="hint-bar-go">Go</Button>} testID="tip-hint-bar">
            <IconButton icon={<Bell />} accessibilityLabel="Bar hint" onPress={() => setBarOpen(true)} testID="open-hint-bar" />
          </Tip.Popover>
        </Toolbar.Trailing>
      </Toolbar>
    </View>
  )
}

/**
 * A system prompt that names its permission: on Android the group's Material icon over the question (Android 17's
 * prompt), on iOS none, as iOS's own prompts
 */
function PermissionPromptProbe() {
  const [permission, setPermission] = useState<DialogPermission | null>(null)
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setPermission("notifications")} testID="open-permission-notifications">Notifications permission</Button>
      <Button color="secondary" variant="soft" onPress={() => setPermission("location")} testID="open-permission-location">Location permission</Button>
      <Button color="secondary" variant="soft" onPress={() => setPermission("camera")} testID="open-permission-camera">Camera permission</Button>
      <Dialog
        open={permission != null}
        onOpenChange={(open) => (open ? null : setPermission(null))}
        variant="system"
        permission={permission ?? undefined}
        appName="Plex"
        title={permission === "location" ? "Allow Plex to access this device's location?" : permission === "camera" ? "Allow Plex to take pictures and record video?" : "Allow Plex to send you notifications?"}
        actions={[
          { label: "Allow", testID: "permission-allow" },
          { label: "Don't allow", variant: "cancel", testID: "permission-deny" },
        ]}
        testID="permission-prompt"
      />
    </View>
  )
}

/**
 * A tour's popover tip with a spotlight: the dim over the screen, a circle round Pass (the tip's own control) and one
 * round Like (another control's ref); a tap on the dim closes it, a tap in a hole too, or with `reach` runs its control
 */
function SpotlightProbe() {
  const [open, setOpen] = useState(false)
  const [reach, setReach] = useState(false)
  const [last, setLast] = useState("none")
  const like = useRef<ComponentRef<typeof View>>(null)
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 24, alignItems: "center", justifyContent: "center", paddingVertical: 8 }}>
        <Tip.Popover
          open={open}
          onOpenChange={setOpen}
          title="Pass or like"
          description="Pass with the thumb down, like with the thumb up."
          spotlight={{ targets: [{ shape: "circle" }, { target: like, shape: "circle", onPress: () => setLast("like") }], reach }}
          testID="spotlight-tip"
        >
          <IconButton icon={<ThumbDown />} accessibilityLabel="Pass" onPress={() => setLast("pass")} testID="spotlight-pass" />
        </Tip.Popover>
        <View ref={like} collapsable={false}>
          <IconButton icon={<ThumbUp />} accessibilityLabel="Like" onPress={() => setLast("like")} testID="spotlight-like" />
        </View>
      </View>
      <Button color="secondary" variant="soft" onPress={() => { setReach(false); setOpen(true) }} testID="open-spotlight">Spotlight tip</Button>
      <Button color="secondary" variant="soft" onPress={() => { setReach(true); setOpen(true) }} testID="open-spotlight-reach">Spotlight tip, its holes reaching</Button>
      <Text testID="spotlight-last">{last}</Text>
    </View>
  )
}

/**
 * The spinner's own sizes: small 20 on both, large 35 on iOS and 40 on Android (Telegram's 3 stroke at both). Shown on
 * a press: a turning spinner on the screen would keep its other probes from standing still (renders.spec)
 */
function SpinnerSizesProbe() {
  const [shown, setShown] = useState(false)
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setShown((was) => !was)} testID="show-spinner-sizes">Spinner sizes</Button>
      {shown ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 24, paddingVertical: 8 }} testID="spinner-sizes">
          <LoadingIndicator size="small" testID="spinner-small" />
          <LoadingIndicator size="large" testID="spinner-large" />
        </View>
      ) : null}
    </View>
  )
}

/**
 * Answers that do not fit a row: on Android Android 16's pills stacked across the dialog, the preferred one first and
 * filled in the ink (`actionColor="primary"`), a destructive one red, the cancel last
 */
function DialogStackProbe() {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-dialog-stack">Discard changes?</Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        actionColor="primary"
        title="Discard changes?"
        description="Your profile has changes that are not saved."
        actions={[
          { label: "Save changes", preferred: true, testID: "stack-save" },
          { label: "Keep editing", variant: "cancel", testID: "stack-keep" },
          { label: "Discard changes", variant: "destructive", testID: "stack-discard" },
        ]}
        testID="dialog-stack"
      />
    </View>
  )
}

/** A dialog whose long answer wraps in its stacked pill, then turns short 3s after opening: back in a row. */
function DialogLongAnswerProbe() {
  const [open, setOpen] = useState(false)
  const [short, setShort] = useState(false)
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setShort(true), 3000)
    return () => clearTimeout(timer)
  }, [open])
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-dialog-long">Delete account?</Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setShort(false)
        }}
        title="Delete account?"
        actions={[
          { label: "Cancel", variant: "cancel", testID: "long-cancel" },
          { label: short ? "OK" : "Delete this account and all associated data permanently", variant: "destructive", testID: "long-delete" },
        ]}
        testID="dialog-long"
      />
    </View>
  )
}

/**
 * A system prompt: on Android the permission prompt of Android 12 and later, the answers in the order given; the
 * location one with its choice of accuracy over two cards, the chosen one written under the button.
 */
function SystemPromptProbe() {
  const [open, setOpen] = useState(false)
  const [location, setLocation] = useState(false)
  const [accuracy, setAccuracy] = useState<DialogAccuracy>("precise")
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-system-prompt">System prompt</Button>
      <Button color="secondary" variant="soft" onPress={() => setLocation(true)} testID="open-location-prompt">Location prompt</Button>
      <Text testID="location-accuracy">{accuracy}</Text>
      <Dialog
        open={location}
        onOpenChange={setLocation}
        variant="system"
        permission="location"
        appName="Plex"
        title="Allow Plex to access this device's location?"
        accuracy={accuracy}
        onAccuracyChange={setAccuracy}
        actions={[
          { label: "While using the app", testID: "location-while" },
          { label: "Only this time", testID: "location-once" },
          { label: "Don't allow", variant: "cancel", testID: "location-deny" },
        ]}
        testID="location-prompt"
      />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        variant="system"
        image={<Bell />}
        title="Allow Plex to send you notifications?"
        actions={[
          { label: "Allow", testID: "system-allow" },
          { label: "Only this time", testID: "system-once" },
          { label: "Don't allow", variant: "cancel", testID: "system-deny" },
        ]}
        testID="system-prompt"
      />
    </View>
  )
}

/**
 * Android's clear control over a colour (Telegram's header buttons): over a mid one, a light one, a photo (no colour),
 * an orange glow and a dark one.
 */
function ClearOverColourProbe() {
  return (
    <View style={{ flexDirection: "row" }}>
      <View style={{ backgroundColor: "#5E2B97", padding: 12 }}>
        <IconButton icon={<Share />} mobileMaterial="clear" overColor="#5E2B97" accessibilityLabel="Share" testID="clear-over-purple" />
      </View>
      <View style={{ backgroundColor: "#F4E3A1", padding: 12 }}>
        <IconButton icon={<Share />} mobileMaterial="clear" overColor="#F4E3A1" accessibilityLabel="Share" testID="clear-over-light" />
      </View>
      <View style={{ backgroundColor: "#5E2B97", padding: 12 }}>
        <IconButton icon={<Share />} mobileMaterial="clear" accessibilityLabel="Share" testID="clear-over-none" />
      </View>
      <View style={{ backgroundColor: "#F05A35", padding: 12 }}>
        <IconButton icon={<Share />} mobileMaterial="clear" overColor="#F05A35" accessibilityLabel="Share" testID="clear-over-glow" />
      </View>
      <View style={{ backgroundColor: "#1B1540", padding: 12 }}>
        <IconButton icon={<Share />} mobileMaterial="clear" overColor="#1B1540" accessibilityLabel="Share" testID="clear-over-dark" />
      </View>
      {/* The token at 1: an opaque circle, its press the label's at 10% (Codex on 0.179.0) */}
      <ThemeProvider brand={{ tokens: { "--mobile-glass-clear-over-alpha-android": "1" } }}>
        <View style={{ backgroundColor: "#5E2B97", padding: 12 }}>
          <IconButton icon={<Share />} mobileMaterial="clear" overColor="#5E2B97" accessibilityLabel="Share" testID="clear-over-opaque" />
        </View>
      </ThemeProvider>
    </View>
  )
}

/**
 * A soft bar over a page of a colour of its own, its cards scrolled under it: the bar's clear circles over the colour
 * (Telegram's profile header buttons), over a mid colour (the probe's purple), an orange glow, a dark and a light one.
 */
function BarOverColourProbe() {
  return (
    <View style={{ gap: 8 }}>
      {[
        ["purple", "#5E2B97"],
        ["glow", "#F05A35"],
        ["dark", "#1B1540"],
        ["light", "#F4E3A1"],
      ].map(([name, colour]) => (
        <View key={name} style={{ height: 150, backgroundColor: colour, overflow: "hidden" }} testID={`bar-over-${name}`}>
          <View style={{ position: "absolute", top: 18, left: 16, right: 16, gap: 8 }}>
            {["Be kind and respectful to everyone here", "Keep what is shared here to yourself"].map((line) => (
              <View key={line} style={{ backgroundColor: "rgba(255, 255, 255, 0.92)", borderRadius: 16, padding: 14 }}>
                <Text style={{ color: "#111111" }}>{line}</Text>
              </View>
            ))}
          </View>
          <Toolbar safeArea={false} background="soft" scrolled canvasColor={colour} overColor={colour} style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
            <Toolbar.Leading>
              <NavigationButton action="back" mobileMaterial="clear" testID={`bar-over-${name}-back`} />
            </Toolbar.Leading>
            <Toolbar.Title>Rules</Toolbar.Title>
            <Toolbar.Trailing>
              <IconButton icon={<Share />} mobileMaterial="clear" accessibilityLabel="Share" />
            </Toolbar.Trailing>
          </Toolbar>
        </View>
      ))}
      {/* A clear group in a scrolled bar with no colour of its own, an item naming one: the item follows the group's
          dark capsule, its glyph light (Codex on 0.179.0) */}
      <View style={{ height: 80, backgroundColor: "#F4E3A1" }}>
        <Toolbar safeArea={false} background="soft" scrolled style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
          <Toolbar.Trailing>
            <Toolbar.Group mobileMaterial="clear">
              <IconButton icon={<Share />} mobileMaterial="clear" overColor="#F4E3A1" accessibilityLabel="Share" testID="bar-group-own-colour" />
            </Toolbar.Group>
          </Toolbar.Trailing>
        </Toolbar>
      </View>
    </View>
  )
}

/** Android's titled sheet (Telegram's birthday picker): the title at the start, no bar, Save and Delete at its foot. */
function TitledSheetProbe() {
  const [open, setOpen] = useState(false)
  const [day, setDay] = useState(() => new Date(1994, 4, 17))
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-titled-sheet">Titled sheet</Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="Your birthday" header="title" testID="titled-sheet">
        <DatePicker display="wheels" value={day} onChange={setDay} locale="en-US" testID="titled-wheels" />
        <BottomSheet.Footer>
          {/* In a fragment, as a pair shown together: each still takes the foot's defaults */}
          <>
            <Button onPress={() => setOpen(false)} testID="titled-save">Save</Button>
            <Button variant="ghost" color="accent" onPress={() => setOpen(false)} testID="titled-delete">Delete</Button>
          </>
        </BottomSheet.Footer>
      </BottomSheet>
    </View>
  )
}

/** A row's value given as an element takes the row's value color, as a value given as words. */
function ValueElementProbe() {
  return (
    <List testID="value-element">
      <ListItem label="Monthly" value="€9.99" valueColor="secondary" testID="value-element-words" />
      <ListItem label="Yearly" value={<Text>€79.99</Text>} valueColor="secondary" testID="value-element-node" />
      {/* A plan's badge after the value: 6 after it on Android, the row's 8 on iOS; a switch keeps its own gap */}
      <ListItem label="Distance" value="Any" valueColor="secondary" valueMark={<View testID="value-mark-dot" style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: "#7A5AF8" }} />} testID="value-mark-row" />
      <ListItem label="Only verified" value="On" valueColor="secondary" valueMark={<View testID="value-mark-dot-switch" style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: "#7A5AF8" }} />} trailing={<Switch defaultChecked accessibilityLabel="Only verified" testID="value-mark-switch" />} testID="value-mark-switch-row" />
    </List>
  )
}

/** A large sheet whose search finds nothing: the ListStack fills, its empty message centered in the room under the field. */
function FillStackProbe() {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-fill-stack">Fill stack</Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="Places" detent="large" testID="fill-stack-sheet">
        <ListStack fill end={false} testID="fill-stack">
          <Input variant="soft" startAdornment={<Search />} placeholder="Search places" defaultValue="Zzz" testID="fill-stack-field" />
          <EmptyMessage testID="fill-stack-empty">
            <EmptyMessage.Title>No results</EmptyMessage.Title>
          </EmptyMessage>
        </ListStack>
      </BottomSheet>
    </View>
  )
}

/** A sheet turned grouped and back keeps its content: a field's text stays (a color changes, nothing remounts). */
function GroupedToggleProbe() {
  const [open, setOpen] = useState(false)
  const [grouped, setGrouped] = useState(false)
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-grouped-toggle">Grouped toggle</Button>
      {/* With Android's grip asked for (a sheet of the app's own that moves between heights) */}
      <BottomSheet open={open} onOpenChange={setOpen} title="Countries" grouped={grouped} grip testID="grouped-toggle-sheet">
        <Input placeholder="Search" accessibilityLabel="Search countries" testID="grouped-toggle-field" />
        <Button color="secondary" variant="soft" onPress={() => setGrouped((was) => !was)} testID="grouped-toggle">
          {grouped ? "Plain" : "Grouped"}
        </Button>
        <List testID="grouped-toggle-list">
          <ListItem label="France" />
        </List>
        {/* A part's own brand inside the sheet keeps the sheet's cards */}
        <ThemeProvider brand={{ tokens: { "--color-text-accent": "#D9480F" } }}>
          <List testID="grouped-toggle-branded">
            <ListItem label="Spain" />
          </List>
        </ThemeProvider>
      </BottomSheet>
    </View>
  )
}

/** An Android action sheet's disabled action with an icon: it fades whole, its circle with its words. */
function DisabledActionProbe() {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="open-actions-disabled">Disabled action</Button>
      <ActionSheet
        open={open}
        onOpenChange={setOpen}
        title="Share"
        actions={[
          { label: "Send as file", icon: <Folder />, disabled: true, testID: "action-disabled" },
          { label: "Share link", icon: <Share />, testID: "action-enabled" },
        ]}
      />
    </View>
  )
}

function RestoreProbe() {
  const [drawn, setDrawn] = useState(0)
  const [dialog, setDialog] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [actions, setActions] = useState(false)
  const source = useRef<ComponentRef<typeof View>>(null)
  const redraw = () => setDrawn((count) => count + 1)
  useEffect(() => {
    if (Platform.OS === "web") (globalThis as unknown as { restoreRedraw?: () => void }).restoreRedraw = () => setDrawn((count) => count + 1)
  }, [])
  return (
    <OverlayRestore active={drawn > 0}>
      <View key={drawn} style={styles.restore}>
        <Button color="secondary" variant="soft" onPress={() => setDialog(true)} testID="restore-dialog-open">Restored dialog</Button>
        <Button color="secondary" variant="soft" onPress={() => setSheet(true)} testID="restore-sheet-open">Restored sheet</Button>
        <View ref={source} collapsable={false}>
          <Button color="secondary" variant="soft" onPress={() => setActions(true)} testID="restore-actions-open">Restored actions</Button>
        </View>
        <ActionSheet
          open={actions}
          onOpenChange={setActions}
          title="Language"
          source={source}
          actions={[{ label: "Español", testID: "restore-actions-redraw" }]}
          testID="restore-actions"
        />
        <Dialog
          open={dialog}
          onOpenChange={setDialog}
          title="Language"
          description="The screen is drawn again in another language."
          actions={[
            { label: "Close", variant: "cancel" },
            { label: "Redraw", preferred: true, keepOpen: true, onPress: redraw, testID: "restore-dialog-redraw" },
          ]}
          testID="restore-dialog"
        />
        <BottomSheet open={sheet} onOpenChange={setSheet} title="Language" testID="restore-sheet">
          <Button onPress={redraw} testID="restore-sheet-redraw">Redraw</Button>
        </BottomSheet>
      </View>
    </OverlayRestore>
  )
}

/** A large sheet and one opened over it: the first right under the status bar, the second 10 lower. */
function NestedSheetProbe() {
  const [first, setFirst] = useState(false)
  const [second, setSecond] = useState(false)
  return (
    <>
      <Button color="secondary" variant="soft" onPress={() => setFirst(true)} testID="nested-sheet-open">Nested sheets</Button>
      {/* Both at once, as a restored state mounts them: the inner one's effects run first */}
      <Button
        color="secondary"
        variant="soft"
        onPress={() => {
          setFirst(true)
          setSecond(true)
        }}
        testID="nested-sheet-both-open"
      >
        Both sheets
      </Button>
      <BottomSheet open={first} onOpenChange={setFirst} title="Settings" detent="large" testID="nested-sheet-first">
        <Button onPress={() => setSecond(true)} testID="nested-sheet-more">More</Button>
        <SheetBoundsLine testID="nested-sheet-first-bounds" />
        <BottomSheet open={second} onOpenChange={setSecond} title="More" detent="large" testID="nested-sheet-second">
          <SheetBoundsLine testID="nested-sheet-second-bounds" />
        </BottomSheet>
      </BottomSheet>
    </>
  )
}

/** The leading pictures' lengths as a screen of an app's own reads them from the theme, with no fallback. */
function LeadingTokensLine({ testID }: { testID: string }) {
  const theme = useTheme()
  const names = ["--alert-indicator-symbol-size", "--alert-indicator-image-size", "--tip-icon-symbol-size", "--tip-icon-image-gap"]
  return <Text testID={testID}>{names.map((name) => theme.length(name)).join(" ")}</Text>
}

/** A sheet hero's lengths as a screen of an app's own reads them from the theme, with no fallback. */
function HeroTokensLine({ testID }: { testID: string }) {
  const theme = useTheme()
  return <Text testID={testID}>{["--bottom-sheet-hero-icon-size", "--bottom-sheet-hero-media-icon-size", "--bottom-sheet-hero-icon-size-large"].map((name) => theme.length(name)).join(" ")}</Text>
}

/** A card's measures as a screen of an app's own reads them (useCardMetrics), and a card drawn with them. */
function CardMetricsLine({ testID }: { testID: string }) {
  const { inset, gap, radius } = useCardMetrics()
  return (
    <View style={{ gap: 8 }}>
      <Text testID={testID}>{`${inset} ${gap} ${radius}`}</Text>
      <Card testID={`${testID}-card`}>
        <Card.Header>
          <Card.Title>Card</Card.Title>
        </Card.Header>
      </Card>
    </View>
  )
}

/**
 * A page's metrics as a screen of an app's own reads them: alone, over a tab bar, over two floating actions; with the
 * tab bar's and the actions' own metrics beside them to add up
 */
function PageMetricsLine({ testID }: { testID: string }) {
  const alone = usePageMetrics()
  const tab = usePageMetrics({ tabBar: true })
  const actions = usePageMetrics({ actions: 2 })
  const bar = useTabBarMetrics()
  const two = useBottomActionsMetrics({ count: 2 })
  const line = (m: ReturnType<typeof usePageMetrics>) => `${m.gutter} ${m.contentTop} ${m.contentEnd} ${m.bottom} ${m.floatGap} ${m.floatBottom} ${m.headingTop} ${m.introTop} ${m.introEnd} ${m.listGutter}`
  return (
    <View>
      <Text testID={testID}>{line(alone)}</Text>
      <Text testID={`${testID}-tab`}>{line(tab)}</Text>
      <Text testID={`${testID}-actions`}>{line(actions)}</Text>
      <Text testID={`${testID}-under`}>{`${bar.top} ${bar.floatGap} ${two.top}`}</Text>
      <Text testID={`${testID}-side`}>{`${alone.floatSide}`}</Text>
      <Text testID={`${testID}-text`}>{`${alone.textBlockGap}`}</Text>
    </View>
  )
}

/**
 * The kit's measures a screen of an app's own lines its parts up with: a list's (and two sections a ListStack spaces by
 * its gap), a chip's (tag, glass, small), a composer's (at rest, over the keyboard) and a scroll edge's progress
 */
function KitMetricsLine({ testID }: { testID: string }) {
  const list = useListMetrics()
  const chips = [useChipMetrics(), useChipMetrics({ appearance: "glass" }), useChipMetrics({ size: "sm" })]
  return (
    <View>
      <Text testID={`${testID}-list`}>{`${list.rowInset} ${list.radius} ${list.sectionGap} ${list.top} ${list.headerTop}`}</Text>
      <Text testID={`${testID}-chip`}>{chips.map((m) => `${m.height} ${m.target} ${m.gap}`).join(" ")}</Text>
      {/* At rest over a home indicator's 34, over a bottom inset of 24, over none, and over the keyboard */}
      {[34, 24, 0].map((bottom) => (
        <SafeAreaInsetsContext.Provider key={bottom} value={{ top: 0, left: 0, right: 0, bottom }}>
          <ComposerMetricsText testID={`${testID}-composer-${bottom}`} />
        </SafeAreaInsetsContext.Provider>
      ))}
      <ComposerMetricsText testID={`${testID}-composer-keys`} keyboard />
      <Text testID={`${testID}-edge`}>{`${SCROLL_EDGE.progress}`}</Text>
      <ListStack end={false}>
        <List testID={`${testID}-a`}>
          <ListItem label="One" />
        </List>
        <List testID={`${testID}-b`}>
          <ListItem label="Two" />
        </List>
      </ListStack>
    </View>
  )
}

function ComposerMetricsText({ testID, keyboard }: { testID: string; keyboard?: boolean }) {
  const m = useComposerMetrics({ keyboard })
  return <Text testID={testID}>{`${m.side} ${m.bottom} ${m.gap} ${m.height} ${m.radius} ${m.accessoryGap}`}</Text>
}

/**
 * Replies with pictures: a quote with the thumbnail of what it answers (an element of the app's own, an image source),
 * a quote over a picture alone in and out, and a timed picture's marks, its seconds at a corner and its control in the
 * middle on the time's fill
 */
function ReplyMediaProbe() {
  const blue = <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0050ff" }]} />
  const picture = (id: string, marks = false) => (
    <View testID={id} style={{ width: 200, height: 120, backgroundColor: "#00a050" }}>
      {marks ? (
        <>
          <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
            <Message.MediaButton icon={<TablerFlameFilled />} accessibilityLabel="Open" testID="media-button" />
          </View>
          <Message.MediaBadge testID="media-badge">0:10</Message.MediaBadge>
          <Message.MediaBadge corner="bottom-end" testID="media-badge-end">
            1:05
          </Message.MediaBadge>
          <Message.MediaBadge corner="bottom-start" testID="media-badge-icon">
            <TablerFlameFilled />
          </Message.MediaBadge>
        </>
      ) : null}
    </View>
  )
  return (
    <View style={{ gap: 8, paddingHorizontal: 16 }}>
      <Message reply={{ author: "Anna", text: "Photo", picture: blue }} time="09:41" testID="reply-thumb">
        Where is this?
      </Message>
      <Message direction="outgoing" reply={{ author: "Sam", text: "Photo", picture: lake }} time="09:42" testID="reply-thumb-source">
        The lake
      </Message>
      <Message media reply={{ author: "Anna", text: "Where is this?" }} time="09:43" accessibilityLabel="Photo" testID="reply-media">
        {picture("reply-media-picture")}
      </Message>
      <Message direction="outgoing" group="first" media reply={{ author: "Sam", text: "A long reply that runs past the picture's width" }} time="09:44" accessibilityLabel="Photo" testID="reply-media-out">
        {picture("reply-media-out-picture")}
      </Message>
      <Message media accessibilityLabel="Timed photo" testID="media-marks">
        {picture("media-marks-picture", true)}
      </Message>
    </View>
  )
}

/**
 * Hidden media: a picture under the spoiler's dust over the whole of it, and clear glass over a message's picture (a
 * clear IconButton and a clear Badge), which must draw no box round itself
 */
function HiddenMediaProbe() {
  const [corner, setCorner] = useState<"top-start" | "top-end">("top-start")
  return (
    <View style={{ gap: 8, paddingHorizontal: 16 }}>
      <View testID="spoiler-cover-box" style={{ width: 200, height: 120, backgroundColor: "#203040" }}>
        <Spoiler cover style={StyleSheet.absoluteFill} testID="spoiler-cover" />
      </View>
      {/* Over a picture inside a message's media, with a press and a menu, as a chat's */}
      <Message media accessibilityLabel="Photo" onPress={() => undefined} menu={<ContextMenu.Item onSelect={() => undefined}>Reply</ContextMenu.Item>} testID="clear-in-media">
        <View testID="clear-in-media-picture" style={{ width: 200, height: 120, backgroundColor: "#00a050" }}>
          <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
            <View>
              <IconButton icon={<Heart />} size="2xl" iconSize="2xl" mobileMaterial="clear" accessibilityLabel="Like" testID="clear-in-media-button" />
            </View>
          </View>
          <View style={{ position: "absolute", top: 8, start: 8 }}>
            <Badge mobileMaterial="clear" testID="clear-in-media-badge">
              0:10
            </Badge>
          </View>
        </View>
      </Message>
      {/* Hidden media in a message: the dust keeps out from under its marks, which blur what is under them (white
          stripes under the seconds' capsule); with --message-media-blur 0 the fill alone */}
      <Message media time="09:45" accessibilityLabel="Hidden photo" testID="hidden-marks">
        <HiddenMarksPicture id="hidden-marks" />
      </Message>
      <ThemeProvider brand={{ tokens: { "--message-media-blur": "0px" } }}>
        <Message media time="09:46" accessibilityLabel="Hidden photo" testID="hidden-marks-flat">
          <HiddenMarksPicture id="hidden-marks-flat" />
        </Message>
      </ThemeProvider>
      {/* Scaled down, as a context menu's fitted preview, its seconds moved to the other corner on a press */}
      <Button size="sm" onPress={() => setCorner((last) => (last === "top-start" ? "top-end" : "top-start"))} testID="hidden-marks-corner">
        Move the seconds
      </Button>
      <View style={{ transform: [{ scale: 0.8 }] }}>
        <Message media time="09:47" accessibilityLabel="Hidden photo" testID="hidden-marks-scaled">
          <HiddenMarksPicture id="hidden-marks-scaled" corner={corner} />
        </Message>
      </View>
      {/* A mark of the app's shape: 32 tall, corners of 4, its fill and the dust's gap in that shape */}
      <Message media accessibilityLabel="Hidden photo" testID="hidden-marks-square">
        <View style={{ width: 240, height: 120, backgroundColor: "#203040" }}>
          <Spoiler cover style={StyleSheet.absoluteFill} testID="hidden-marks-square-spoiler" />
          <Message.MediaBadge corner="bottom-start" style={{ height: 32, borderRadius: 4 }} testID="hidden-marks-square-badge">
            0:10
          </Message.MediaBadge>
          {/* One corner of its own, the others the button's round */}
          <View style={{ position: "absolute", top: 8, end: 8 }}>
            <Message.MediaButton icon={<TablerFlameFilled />} accessibilityLabel="Open" style={{ borderTopLeftRadius: 12 }} testID="hidden-marks-square-button" />
          </View>
        </View>
      </Message>
      {/* Clear glass in the accent in a box with round corners that cuts what is past them: moved by a transform (a
          sheet's panel), still, and square; Chromium drew a masked backdrop filter under such a clip as a gray square */}
      {(["moved", "still", "square"] as const).map((kind) => (
        <View
          key={kind}
          testID={`glass-clip-${kind}`}
          style={{
            height: 72,
            borderTopLeftRadius: kind === "square" ? 0 : 38,
            borderTopRightRadius: kind === "square" ? 0 : 38,
            overflow: "hidden",
            transform: kind === "still" ? undefined : [{ translateY: 0 }],
            backgroundColor: "#ffffff",
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingHorizontal: 16,
          }}
        >
          <Button color="primary" mobileMaterial="clear" testID={`glass-clip-${kind}-button`}>
            Continue
          </Button>
          <IconButton icon={<Heart />} mobileMaterial="clear" accessibilityLabel="Like" testID={`glass-clip-${kind}-icon`} />
          {/* A bar's prominent action: its blur at the bar's backdrop opacity */}
          <View style={{ flex: 1 }}>
            <Toolbar placement="bottom" safeArea={false} background="none">
              <Toolbar.Trailing>
                <Button variant="solid" testID={`glass-clip-${kind}-prominent`}>
                  Go
                </Button>
              </Toolbar.Trailing>
            </Toolbar>
          </View>
        </View>
      ))}
      {/* Over plain white: the capsule's fill as it is, to its edge */}
      <Message media accessibilityLabel="Photo" testID="white-marks">
        <View style={{ width: 120, height: 60, backgroundColor: "#ffffff" }}>
          <Message.MediaBadge testID="white-marks-badge">0:10</Message.MediaBadge>
        </View>
      </Message>
    </View>
  )
}

function HiddenMarksPicture({ id, corner = "top-start" }: { id: string; corner?: "top-start" | "top-end" }) {
  return (
    <View testID={`${id}-picture`} style={{ width: 240, height: 160, backgroundColor: "#203040" }}>
      <View style={{ position: "absolute", top: 6, start: 6, width: 64, height: 18, flexDirection: "row" }}>
        {Array.from({ length: 16 }, (_, index) => (
          <View key={index} style={{ width: 2, marginEnd: 2, backgroundColor: "#ffffff" }} />
        ))}
      </View>
      <Spoiler cover style={StyleSheet.absoluteFill} testID={`${id}-spoiler`} />
      <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <Message.MediaButton icon={<TablerFlameFilled />} accessibilityLabel="Open" testID={`${id}-button`} />
      </View>
      <Message.MediaBadge corner={corner} testID={`${id}-badge`}>
        0:10
      </Message.MediaBadge>
    </View>
  )
}

/** The sheet's bounds as useSheetBounds reads them. */
function SheetBoundsLine({ testID }: { testID: string }) {
  const bounds = useSheetBounds()
  return <Text testID={testID}>{bounds ? `top ${bounds.top} max ${bounds.maxHeight}` : "none"}</Text>
}

/** An alert led by an app's icon, as iOS's when an app changes its icon: the message beside it, OK under both. */
function IconDialogProbe() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button color="secondary" variant="soft" onPress={() => setOpen(true)} testID="icon-dialog-open">Icon dialog</Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        image={<View style={{ width: 60, height: 60, backgroundColor: "#ff9500" }} testID="icon-dialog-picture" />}
        description="You have changed the icon for the app."
        actions={[{ label: "OK", testID: "icon-dialog-ok" }]}
        testID="icon-dialog"
      />
    </>
  )
}

/** "2006-02-28 11:59": a picker's value as the probes read it. */
function stamp(date: Date) {
  const two = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`
}

/** The last day one may choose: a date's wheels at their latest, and how they run on past it. */
const FIELD_DAY = new Date(2026, 0, 15)
const WHEELS_MAX = new Date(2006, 1, 28, 12, 0)
/** The first day one may choose: on Android the day and month spinners stop there, and turn round off it. */
const WHEELS_MIN = new Date(2005, 0, 1, 12, 0)
/** A 12-hour time between 9:00 and 12:30: the 12 under 11 is noon, in range. */
const NOON_MIN = new Date(2026, 10, 13, 9, 0)
const NOON_MAX = new Date(2026, 10, 13, 12, 30)

/** A sheet whose footer comes once something is typed, as a filter's Clear: the field keeps its own words and focus. */
function LateFooterProbe() {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false)
  return (
    <>
      <Button size="sm" onPress={() => setOpen(true)} testID="open-late-footer">
        A footer that comes later
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="Search">
        <Input accessibilityLabel="Query" onChangeText={(text) => setTyped(text !== "")} testID="late-footer-input" />
        {typed ? (
          <BottomSheet.Footer>
            <Button testID="late-footer-clear">Clear</Button>
          </BottomSheet.Footer>
        ) : null}
      </BottomSheet>
    </>
  )
}

/** A time's field at the end of a row, as a filter's "Open at": on Android a press on the row opens it. */
function DateRowProbe() {
  const [time, setTime] = useState(() => new Date(2026, 10, 13, 10, 0))
  return (
    <List>
      <ListItem label="Open at" action={<DatePicker mode="time" value={time} onChange={setTime} locale="en-US" hour12 testID="row-time" />} testID="time-row" />
    </List>
  )
}

/**
 * Wheels at their ends: a date at its latest (28 February 2006), a date in no range at a month's last day (31 January
 * 2005), a 12-hour time at 11:59, a date at its earliest (1 January 2005) and a 12-hour time at 11:30 between 9:00 and
 * 12:30, each with its value written under it.
 */
// Drawn once: the screen's own state (a tip, a sheet) changing leaves the wheels as they are
const WheelProbes = memo(function WheelProbes() {
  const [latest, setLatest] = useState(WHEELS_MAX)
  const [free, setFree] = useState(() => new Date(2005, 0, 31, 12, 0))
  const [time, setTime] = useState(() => new Date(2026, 10, 13, 11, 59))
  const [earliest, setEarliest] = useState(WHEELS_MIN)
  const [noon, setNoon] = useState(() => new Date(2026, 10, 13, 11, 30))
  return (
    <View style={{ gap: 8 }}>
      {/* A date's field alone in a column: on Android the outlined field, its words in from its start */}
      <DatePicker value={FIELD_DAY} onChange={() => undefined} locale="en-US" testID="field-alone" />
      <DatePicker display="wheels" value={latest} onChange={setLatest} max={WHEELS_MAX} locale="en-US" testID="wheels-max" />
      <Text testID="wheels-max-value">{stamp(latest)}</Text>
      <DatePicker display="wheels" value={free} onChange={setFree} locale="en-US" testID="wheels-free" />
      <Text testID="wheels-free-value">{stamp(free)}</Text>
      <DatePicker display="wheels" mode="time" value={time} onChange={setTime} locale="en-US" hour12 testID="wheels-12h" />
      <Text testID="wheels-12h-value">{stamp(time)}</Text>
      <DatePicker display="wheels" value={earliest} onChange={setEarliest} min={WHEELS_MIN} locale="en-US" testID="wheels-min" />
      <Text testID="wheels-min-value">{stamp(earliest)}</Text>
      <DatePicker display="wheels" mode="time" value={noon} onChange={setNoon} min={NOON_MIN} max={NOON_MAX} locale="en-US" hour12 testID="wheels-noon" />
      <Text testID="wheels-noon-value">{stamp(noon)}</Text>
    </View>
  )
})

const styles = StyleSheet.create({
  barMenus: { left: 0, top: 0, right: 0, bottom: 0, zIndex: 100, justifyContent: "space-between" },
  barMenusMiddle: { alignItems: "center" },
  restore: { flexDirection: "row", gap: 8 },
  iconPages: { alignItems: "center", gap: 24, paddingVertical: 12 },
  // The sheet's content gives its room to the list, which starts at the sheet's top and scrolls under its bar
  ownScrollContent: { flexGrow: 1, paddingTop: 0, paddingBottom: 0, paddingHorizontal: 0 },
  // Over the whole content, so the list's own height is the sheet's and it scrolls within it
  ownScroll: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 },
  ownScrollList: { paddingTop: 106, paddingHorizontal: 20, paddingBottom: 40 },
  ownScrollRow: { paddingVertical: 12 },
  ownScrollStrip: { position: "absolute", bottom: 0, left: 0, right: 0, height: 88 },
  ownScrollStripList: { paddingHorizontal: 20 },
})

/** An icon of the app's own, not the kit's: a filled disc 16 across in a 24 box, drawn at 28 (19 across). */
/**
 * A tab bar a button minimizes and expands, with an accessory whose words are shorter in the row: the bar morphs
 * between its looks on one spring and the words cross-fade.
 */
function MorphingTabs() {
  const [minimized, setMinimized] = useState(false)
  // The app's ref on its accessory's words, which the copy fading out must leave to it
  const words = useRef<ComponentRef<typeof View>>(null)
  const [held, setHeld] = useState("")
  return (
    <View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" variant="soft" onPress={() => setMinimized((now) => !now)} testID="morph-toggle">
          {minimized ? "Expand" : "Minimize"}
        </Button>
        <Button size="sm" variant="soft" onPress={() => setHeld(words.current ? "held" : "lost")} testID="morph-ref">
          {held || "Ref"}
        </Button>
      </View>
      <TabBar
        minimized={minimized}
        onMinimizedChange={setMinimized}
        background="none"
        safeArea={false}
        defaultValue="inbox"
        search={{ value: "find" }}
        accessory={
          <View ref={words} style={{ flex: 1, paddingHorizontal: 16 }} testID={minimized ? "morph-words-inline" : "morph-words"}>
            <Text variant="subheadline" weight="medium" numberOfLines={1}>
              {minimized ? "Blinding Lights" : "Blinding Lights · The Weeknd"}
            </Text>
          </View>
        }
        aria-label="Morphing tabs"
        testID="morph-bar"
      >
        <TabBar.Item value="home" label="Home" icon={<Home />} />
        <TabBar.Item value="inbox" label="Inbox" icon={<Chat />} badge={2} />
        <TabBar.Item value="settings" label="Settings" icon={<SettingsCog />} />
      </TabBar>
    </View>
  )
}

/** A mini player whose sheet zooms out of it and back into it, as iOS 18's zoom transition. */
function ZoomingSheet() {
  const source = useRef<ComponentRef<typeof View>>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable
        ref={source}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        testID="zoom-source"
        style={{ height: 48, borderRadius: 24, marginHorizontal: 24, paddingHorizontal: 16, justifyContent: "center", backgroundColor: "rgba(120, 120, 128, 0.16)" }}
      >
        <Text variant="subheadline" weight="medium">
          Now Playing
        </Text>
      </Pressable>
      <BottomSheet open={open} onOpenChange={setOpen} title="Now Playing" detent="large" zoomFrom={source} testID="zoom-sheet">
        <Text>Blinding Lights</Text>
      </BottomSheet>
    </>
  )
}

/** A sheet whose view comes only as it opens (an accessory turned on after the sheet mounted): its content mounts once. */
function LateZoomSheet() {
  const source = useRef<ComponentRef<typeof View>>(null)
  const [open, setOpen] = useState(false)
  const [mounts, setMounts] = useState(0)
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" testID="zoom-late" style={{ height: 44, marginHorizontal: 24, justifyContent: "center" }}>
        <Text variant="subheadline">{`Open late, mounted ${mounts}`}</Text>
      </Pressable>
      {open ? <View ref={source} style={{ height: 48, borderRadius: 24, marginHorizontal: 24, backgroundColor: "rgba(120, 120, 128, 0.16)" }} /> : null}
      <BottomSheet open={open} onOpenChange={setOpen} title="Late" detent="large" zoomFrom={source} testID="zoom-late-sheet">
        <Mounted onMount={() => setMounts((count) => count + 1)} />
      </BottomSheet>
    </>
  )
}

function Mounted({ onMount }: { onMount: () => void }) {
  // Once a mount, whatever the parent passes
  const mounted = useRef(onMount)
  useEffect(() => mounted.current(), [])
  return <Text>Mounted</Text>
}

function OwnDot() {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={8} fill="#8E8E93" />
    </Svg>
  )
}

/** A kit icon inside a component of the app's own: the bar sees the component, not the icon. */
function WrappedChat() {
  return <Chat />
}

/** A bar whose inline title comes and goes by `titleShown` (a section's heading gone under the bar), its "+" in place. */
function TitleShownProbe() {
  const [shown, setShown] = useState(false)
  return (
    <View>
      <Button size="sm" onPress={() => setShown((old) => !old)} testID="title-shown-toggle">
        {shown ? "Shown" : "Hidden"}
      </Button>
      <Toolbar safeArea={false} titleShown={shown} testID="title-shown-bar">
        <Toolbar.Title>Recent</Toolbar.Title>
        <Toolbar.Trailing>
          <IconButton icon={<Share />} accessibilityLabel="Add" testID="title-shown-add" />
        </Toolbar.Trailing>
      </Toolbar>
    </View>
  )
}

/**
 * A card that opens on a tap and keeps its own controls (`pressTarget="title"`): its title the button, two round
 * buttons at its end on the middle of its words, a Save button of its own.
 */
function CardTitleProbe() {
  const [opened, setOpened] = useState(0)
  const [saved, setSaved] = useState(0)
  return (
    <View>
      <Card onPress={() => setOpened((count) => count + 1)} pressTarget="title" accessibilityLabel="Open the Lisbon guide" testID="card-opens">
        <Card.Header align="center" testID="card-opens-header">
          <Card.Title>Lisbon guide</Card.Title>
          <Card.Description>12 places to see</Card.Description>
          <Card.Description>Updated today</Card.Description>
          <Card.Action testID="card-opens-actions">
            <IconButton icon={<Heart />} accessibilityLabel="Like" testID="card-opens-like" />
            <IconButton icon={<Share />} accessibilityLabel="Share" testID="card-opens-share" />
          </Card.Action>
        </Card.Header>
        <Card.Content>
          <Button size="sm" onPress={() => setSaved((count) => count + 1)} testID="card-opens-save">
            Save
          </Button>
          <PageControl count={3} testID="card-opens-pages" />
        </Card.Content>
      </Card>
      <Text variant="footnote" color="secondary" testID="card-opens-state">{`Opened ${opened}, saved ${saved}`}</Text>
    </View>
  )
}

/** Words long enough to wrap: lines with ascenders and descenders, under a title with descenders. */
const STEP_WORDS = "Replies, likes and new matches show up here right away, with a sound and a badge on the app's icon."
/** A brand's step (2 on each platform): each pair's description further under its title's words than its own lines apart. */
const STEP_TOKENS = { "--title-description-step": "2px", "--title-description-step-android": "2px" }
/** A brand's row gap (6 on each platform): a list row's label 6 over its description's line box. */
const ROW_GAP_TOKENS = { "--list-row-description-gap": "6px", "--list-row-description-gap-android": "6px" }

/**
 * Titles over descriptions, as the kit sets them and under a brand's step (in Inter and in a fallback face), and list
 * rows under a brand's own gap.
 */
function TitleStepProbe() {
  // Drawn on a press, so the screen's other probes keep their frames
  const [shown, setShown] = useState(false)
  const pairs = (prefix: string) => (
    <View style={{ gap: 8 }}>
      <List testID={`${prefix}-list`}>
        <ListItem label="Typography gap" description={STEP_WORDS} />
      </List>
      <View testID={`${prefix}-checkbox`}>
        <Checkbox label="Typography gap" description={STEP_WORDS} />
      </View>
      <View testID={`${prefix}-switch`}>
        <Switch label="Typography gap" description={STEP_WORDS} labelPosition="start" />
      </View>
      <Card testID={`${prefix}-card`}>
        <Card.Header>
          <Card.Title>Typography gap</Card.Title>
          <Card.Description>{STEP_WORDS}</Card.Description>
        </Card.Header>
      </Card>
      <View testID={`${prefix}-tip`}>
        <Tip title="Typography gap" description={STEP_WORDS} />
      </View>
      <View testID={`${prefix}-alert`}>
        <Alert title="Typography gap" description={STEP_WORDS} />
      </View>
      <View testID={`${prefix}-message`}>
        <Message author="Typography gap">{STEP_WORDS}</Message>
      </View>
    </View>
  )
  const rows = (prefix: string) => (
    <List testID={`${prefix}-rows`}>
      <ListItem label="Row gap" description="One line" testID={`${prefix}-row`} />
      <ListItem label="Row gap" description="One line" trailing={<Switch accessibilityLabel="Row gap" />} testID={`${prefix}-row-switch`} />
    </List>
  )
  // A section's header over its description and a chat's name over its message, under a step of 10
  const reach = (prefix: string) => (
    <View style={{ gap: 8 }}>
      <List header="Typography gap" description="Who can see your profile" testID={`${prefix}-section`}>
        <ListItem label="Everyone" />
      </List>
      <ConversationList testID={`${prefix}-conversation`}>
        <ConversationList.Item title="Typography gap" source={mia} message="On my way" time="8:13" />
      </ConversationList>
      <List surface="plain" header="Plain band" description="Who can see your profile" testID={`${prefix}-plain`}>
        <ListItem label="Everyone" />
      </List>
      <ConversationList>
        <ConversationList.Item title="Title alone" source={mia} time="8:13" testID={`${prefix}-title-alone`} />
      </ConversationList>
    </View>
  )
  if (!shown)
    return (
      <Button color="secondary" variant="soft" onPress={() => setShown(true)} testID="open-title-step">
        Show title steps
      </Button>
    )
  return (
    <View style={{ gap: 8 }}>
      {pairs("step-off")}
      <ThemeProvider brand={{ tokens: STEP_TOKENS }}>{pairs("step-on")}</ThemeProvider>
      {/* A fallback face, shorter than Inter over and under its words */}
      <ThemeProvider brand={{ tokens: STEP_TOKENS }} fonts={{ sans: "Arial" }}>
        {pairs("step-face")}
      </ThemeProvider>
      {rows("row-gap-off")}
      <ThemeProvider brand={{ tokens: ROW_GAP_TOKENS }}>{rows("row-gap-on")}</ThemeProvider>
      {reach("reach-off")}
      <ThemeProvider brand={{ tokens: { "--title-description-step": "10px", "--title-description-step-android": "10px" } }}>{reach("reach-on")}</ThemeProvider>
    </View>
  )
}

/** A still skeleton (kept back, not loading) and a redacted run of words in a line. */
function SkeletonStillProbe() {
  return (
    <View style={{ gap: 8 }}>
      <Skeleton animated={false} width={120} testID="skeleton-still" />
      <Text testID="skeleton-line" accessibilityLabel="Total hidden a month">
        Total <Skeleton.Text testID="skeleton-words">$0,000.00</Skeleton.Text> a month
      </Text>
    </View>
  )
}

/** A page's section headings over their content: one that only names its section, one that opens the collection. */
/** Where the capitals of a line start under its top, for a gap to run to them: the theme's face, the system's, a brand's. */
function CapInsetProbe({ brand = false, kind }: { brand?: boolean; kind?: "variable" | "android" | "page" | "stack" | "alias" }) {
  const theme = useTheme()
  const at = (fontFamily?: string) => Math.round(theme.capInset({ fontSize: 17, lineHeight: 22, fontFamily }) * 1000) / 1000
  const title = Math.round(theme.capInset({ fontSize: 34, lineHeight: 41 }) * 1000) / 1000
  const insets = kind ? { title } : brand ? { georgia: at("Georgia") } : { sans: at(), system: at("system-ui"), title }
  return (
    <Text variant="caption2" color="tertiary" testID={kind ? `cap-inset-${kind}` : brand ? "cap-inset-brand" : "cap-inset"}>
      {JSON.stringify(insets)}
    </Text>
  )
}

/** A small page control and a card beside the measures their helpers give, to set room round them by. */
function MetricsProbe({ android = false }: { android?: boolean }) {
  const theme = useTheme()
  const id = android ? "metrics-android" : "metrics"
  return (
    <View style={{ gap: 8 }}>
      <View style={{ alignItems: "center" }}>
        <PageControl count={3} defaultValue={0} size="sm" background="minimal" testID={`${id}-pages`} />
      </View>
      <Card testID={`${id}-card`}>
        <Card.Header testID={`${id}-card-header`}>
          <Card.Title>Weekly summary</Card.Title>
        </Card.Header>
        <Card.Content testID={`${id}-card-content`}>
          <View style={{ height: 20 }} />
        </Card.Content>
      </Card>
      <Text variant="caption2" color="tertiary" testID={`${id}-values`}>
        {JSON.stringify({ pages: pageControlMetrics(theme, "sm"), card: cardMetrics(theme, "md") })}
      </Text>
    </View>
  )
}

function SectionHeadingProbe() {
  const [opened, setOpened] = useState(0)
  return (
    <View testID="headings">
      <SectionHeading first testID="heading-plain">
        Recently played
      </SectionHeading>
      <View testID="heading-plain-content" style={{ height: 40, borderRadius: 12, backgroundColor: "rgba(120, 120, 128, 0.16)" }} />
      <SectionHeading onPress={() => setOpened((count) => count + 1)} testID="heading-opens">
        Top picks for you
      </SectionHeading>
      <View testID="heading-opens-content" style={{ height: 40, borderRadius: 12, backgroundColor: "rgba(120, 120, 128, 0.16)" }} />
      {/* Content that keeps 8 under its last picture before the heading and 9 over its circles after it */}
      <SectionHeading contentInsets={{ before: 8, after: 9 }} testID="heading-inset">
        People
      </SectionHeading>
      <View testID="heading-inset-content" style={{ height: 40, borderRadius: 12, backgroundColor: "rgba(120, 120, 128, 0.16)" }} />
      {/* A brand's weight for the heading: regular, as a display face of one weight */}
      <ThemeProvider brand={{ tokens: { "--section-heading-font-weight": "400" } }}>
        <SectionHeading testID="heading-weight">Regular weight</SectionHeading>
      </ThemeProvider>
      {/* The brand's own face: not tracked as the system's at this size */}
      <ThemeProvider brand={{ tokens: { "--section-heading-font-family": "Georgia" } }}>
        <SectionHeading testID="heading-brand">In the brand's face</SectionHeading>
      </ThemeProvider>
      {/* A display face whose capitals stand high in a tight line (24 on 26, a whole line so the probes under it keep
          their pixels): the chevron on the capitals' middle, not the line's */}
      <ThemeProvider
        brand={{
          tokens: {
            "--section-heading-font-family": "Georgia",
            "--font-metrics-georgia": "0.917 0.219 0.692",
            "--section-heading-font-size": "24px",
            "--section-heading-line-height": "26px",
            "--section-heading-font-size-android": "24px",
            "--section-heading-line-height-android": "26px",
          },
        }}
      >
        <SectionHeading onPress={() => setOpened((count) => count + 1)} testID="heading-brand-opens">
          Connections
        </SectionHeading>
      </ThemeProvider>
      <Text variant="footnote" color="secondary" testID="heading-state">{`Opened ${opened}`}</Text>
    </View>
  )
}

/** A person's row that opens the person, and a Follow of its own at its end. */
function ListActionProbe() {
  const [opened, setOpened] = useState(0)
  const [followed, setFollowed] = useState(0)
  return (
    <View>
      <List>
        <ListItem
          label="Anna Petrova"
          description="Designer"
          onPress={() => setOpened((count) => count + 1)}
          action={
            <Button size="sm" pill color="secondary" variant="soft" onPress={() => setFollowed((count) => count + 1)} testID="row-action-follow">
              Follow
            </Button>
          }
          testID="row-action"
        />
      </List>
      <Text variant="footnote" color="secondary" testID="row-action-state">{`Opened ${opened}, followed ${followed}`}</Text>
    </View>
  )
}

/** A row of buttons wider than the screen in an ElasticScrollView: a mouse drags it, it glides, its ends stretch. */
function ElasticRowProbe() {
  const [pressed, setPressed] = useState(0)
  const [turned, setTurned] = useState(true)
  const [centered, setCentered] = useState(false)
  const [momentum, setMomentum] = useState(true)
  return (
    <View>
      <ElasticScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} testID="elastic-row">
        {Array.from({ length: 14 }, (_, index) => (
          <Button key={index} size="sm" color="secondary" variant="soft" onPress={() => setPressed((count) => count + 1)} testID={`elastic-row-${index}`}>
            {`Filter ${index + 1}`}
          </Button>
        ))}
      </ElasticScrollView>
      <Text variant="footnote" color="secondary" testID="elastic-row-state">{`Pressed ${pressed}`}</Text>
      {/* Content that fits: across, down, and across with alwaysBounceHorizontal */}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        {(["fit-row", "fit-bounce"] as const).map((id) => (
          <ElasticScrollView key={id} horizontal alwaysBounceHorizontal={id === "fit-bounce"} style={{ width: 120, height: 32 }} testID={`elastic-${id}`}>
            {[0, 1, 2].map((index) => (
              <View key={index} style={{ width: 36, height: 32, marginEnd: 6, backgroundColor: "rgba(120, 120, 128, 0.24)" }} />
            ))}
          </ElasticScrollView>
        ))}
        <ElasticScrollView style={{ width: 60, height: 80 }} testID="elastic-fit-column">
          <View style={{ height: 60, backgroundColor: "rgba(120, 120, 128, 0.24)" }} />
        </ElasticScrollView>
      </View>
      {/* A row 85 longer than its view, as a row of chips a little too wide: a swipe crosses it and stretches its ends */}
      <ElasticScrollView horizontal style={{ width: 300, height: 32, marginTop: 8 }} testID="elastic-short">
        <View style={{ width: 385, height: 32, backgroundColor: "rgba(120, 120, 128, 0.24)" }} />
      </ElasticScrollView>
      {/* Pages 200 wide that snap, their content turned over (a transform of the caller's own, kept under a stretch) until
          the switch turns it back */}
      <Button onPress={() => setTurned((value) => !value)} testID="elastic-pages-turn">
        {turned ? "Turned" : "Upright"}
      </Button>
      <ElasticScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width: 200, height: 48, marginTop: 8 }}
        contentContainerStyle={turned ? { transform: [{ scaleY: -1 }] } : null}
        testID="elastic-pages"
      >
        {["A", "B", "C"].map((name) => (
          <View key={name} style={{ width: 200, height: 48, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(120, 120, 128, 0.16)" }}>
            <Text>{`Page ${name}`}</Text>
          </View>
        ))}
      </ElasticScrollView>
      {/* Five cards 260 wide, 12 apart, that rest on every 272: at the view's start, or its middle; the fast rate's glide
          picks the card, or (no momentum) the next from where it is let go */}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        <Button onPress={() => setCentered((value) => !value)} testID="elastic-cards-align">
          {centered ? "Center" : "Start"}
        </Button>
        <Button onPress={() => setMomentum((value) => !value)} testID="elastic-cards-momentum">
          {momentum ? "Momentum" : "Next"}
        </Button>
      </View>
      <ElasticScrollView
        horizontal
        snapToInterval={272}
        snapToAlignment={centered ? "center" : "start"}
        disableIntervalMomentum={!momentum}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        style={{ width: 340, height: 56, marginTop: 8 }}
        contentContainerStyle={{ gap: 12 }}
        testID="elastic-cards"
      >
        {[1, 2, 3, 4, 5].map((card) => (
          <View key={card} style={{ width: 260, height: 56, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(120, 120, 128, 0.16)" }}>
            {/* A field on the first card: a finger's drag that starts on it drags the cards all the same */}
            {card === 1 ? <TextInput placeholder="Field" testID="elastic-cards-field" style={{ position: "absolute", start: 8, top: 12, width: 64, height: 32 }} /> : null}
            <Text>{`Card ${card}`}</Text>
          </View>
        ))}
      </ElasticScrollView>
    </View>
  )
}

/** Three pages a mouse drags across; each page's button counts its presses. */
function PagerDragProbe() {
  const [page, setPage] = useState(0)
  const [pressed, setPressed] = useState(0)
  const [level, setLevel] = useState(50)
  return (
    <View>
      <Pager page={page} onPageChange={setPage} testID="pager-drag" style={{ height: 120 }}>
        {["One", "Two", "Three"].map((name) => (
          <View key={name} style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(120, 120, 128, 0.16)" }}>
            <Button onPress={() => setPressed((count) => count + 1)} testID={`pager-drag-${name}`}>
              {`Page ${name}`}
            </Button>
            {/* A control that drags itself: its drag is not the pager's */}
            {name === "One" ? <Slider value={level} onChange={setLevel} style={{ width: 200 }} testID="pager-drag-slider" /> : null}
            {/* A row that scrolls across on its own page: a wheel over it scrolls the row, not the pages */}
            {name === "Two" ? (
              <ScrollView horizontal style={{ alignSelf: "stretch", flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} testID="pager-drag-row">
                {Array.from({ length: 12 }, (_, index) => (
                  <Text key={index} style={{ width: 64 }}>{`Item ${index}`}</Text>
                ))}
              </ScrollView>
            ) : null}
          </View>
        ))}
      </Pager>
      <Text variant="footnote" color="secondary" testID="pager-drag-state">{`Page ${page}, pressed ${pressed}, level ${Math.round(level)}`}</Text>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setPage(2)} testID="pager-drag-last">
        Show the last page
      </Button>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setPage(0)} testID="pager-drag-first">
        Show the first page
      </Button>
    </View>
  )
}

/** A card that presses with a pager in it, as a profile's photos: a mouse press on a page that moves, any way, is the pager's. */
function PressCancelProbe() {
  const [page, setPage] = useState(0)
  const [cards, setCards] = useState(0)
  const [buttons, setButtons] = useState(0)
  const [held, setHeld] = useState(false)
  const [segment, setSegment] = useState("day")
  const [pulled, setPulled] = useState(0)
  const [pressIns, setPressIns] = useState(0)
  const [singles, setSingles] = useState(0)
  const [longs, setLongs] = useState(0)
  const [field, setField] = useState("")
  // A sheet around the card that a drag down pulls, as one that closes by a swipe down takes it (a drag up is nobody's)
  const [sheet] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) => gesture.dy > 6 && gesture.dy > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => setPulled(Math.round(gesture.dy)),
    }),
  )
  return (
    <View {...sheet.panHandlers}>
      <Pressable
        onPress={() => setCards((count) => count + 1)}
        onPressIn={() => {
          setHeld(true)
          setPressIns((count) => count + 1)
        }}
        onPressOut={() => setHeld(false)}
        onLongPress={() => setLongs((count) => count + 1)}
        testID="press-cancel-card"
        style={{ padding: 8 }}
      >
        <Pager page={page} onPageChange={setPage} testID="press-cancel-pager" style={{ height: 100 }}>
          {["A", "B"].map((name) => (
            <View key={name} style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(120, 120, 128, 0.16)" }}>
              <Button onPress={() => setButtons((count) => count + 1)} testID={`press-cancel-${name}`}>
                {`Button ${name}`}
              </Button>
              {/* A control that takes a drag along it (its lens): that drag is its own, not the pages' */}
              {name === "A" ? (
                <SegmentedControl aria-label="Time of day" size="sm" value={segment} onChange={setSegment} testID="press-cancel-segments" style={{ marginTop: 8, width: 200 }}>
                  <SegmentedControl.Tab value="day">Day</SegmentedControl.Tab>
                  <SegmentedControl.Tab value="night">Night</SegmentedControl.Tab>
                </SegmentedControl>
              ) : null}
            </View>
          ))}
        </Pager>
      </Pressable>
      <Text variant="footnote" color="secondary" testID="press-cancel-state">{`${held ? "Held" : "Free"}, card ${cards}, button ${buttons}, page ${page}, ${segment}`}</Text>
      <Text variant="footnote" color="secondary" testID="press-cancel-sheet">{`Pulled ${pulled}, pressed in ${pressIns}, long ${longs}`}</Text>
      {/* A card round a pager of one photo: a drag on it is the pager's still */}
      <Pressable onPress={() => setSingles((count) => count + 1)} testID="press-cancel-single-card" style={{ padding: 8 }}>
        <Pager page={0} onPageChange={() => {}} testID="press-cancel-single" style={{ height: 60 }}>
          <View style={{ flex: 1, backgroundColor: "rgba(120, 120, 128, 0.16)" }} />
        </Pager>
      </Pressable>
      <Text variant="footnote" color="secondary" testID="press-cancel-single-state">{`Single card ${singles}`}</Text>
      {/* A field in a pager: its clear button keeps the field's focus, a press held back or not */}
      <Pager page={0} onPageChange={() => {}} testID="press-cancel-field-pager" style={{ height: 64 }}>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 8 }}>
          <Input value={field} onChangeText={setField} onClear={() => {}} placeholder="Search" accessibilityLabel="Pager field" />
        </View>
      </Pager>
    </View>
  )
}

/**
 * A tour's inline tips in one place: each takes the one before's place, the last goes, the block under them moves. Its
 * step is its own, so a step renders the tour and not the whole probes screen (whose frames the motion tests sample).
 */
function TipGroupProbe() {
  const [tourStep, setTourStep] = useState(0)
  // The stage keeps its tallest height, so the long screen under it stays still while the group moves: a browser that
  // reflows and redraws all of it each frame draws the frames the tests measure few and late
  const [tallest, setTallest] = useState(0)
  return (
    <View
      style={{ paddingHorizontal: 16, paddingVertical: 24, minHeight: tallest }}
      onLayout={(event) => {
        const height = event.nativeEvent.layout.height
        setTallest((was) => Math.max(was, height))
      }}
      testID="tip-group-stage"
    >
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
        <Button size="sm" testID="tip-group-next" onPress={() => setTourStep((step) => step + 1)}>
          Next tip
        </Button>
        <Button size="sm" variant="outline" testID="tip-group-reset" onPress={() => setTourStep(0)}>
          Start again
        </Button>
      </View>
      <Tip.Group testID="tip-group" spacing={12}>
        {/* In a fragment and keyed with a slash, as an app's tour may write them */}
        {tourStep === 0 ? (
          <>
            <Tip
              key="tour/welcome"
              testID="tip-group-welcome"
              icon={<Heart />}
              title="Welcome"
              description="Swipe through the cards to see what is new. Tap one to learn more about it."
              onClose={() => setTourStep((step) => step + 1)}
            />
          </>
        ) : tourStep === 1 ? (
          <Tip key="tour/explore" testID="tip-group-explore" icon={<Search />} title="Explore the cards" onClose={() => setTourStep((step) => step + 1)} />
        ) : null}
      </Tip.Group>
      <View testID="tip-group-below" style={{ height: 120, borderRadius: 12, backgroundColor: "#ff3b30" }} />
    </View>
  )
}

/**
 * A tour's inline tips over its dim (a teammate's, the owner's: Current's cards over a dimmed screen): the dim over the
 * whole screen while the group shows a tip, the tip lit where it stands, the next step keeping the dim; a tap on the
 * dim skips the rest. The line reads useTipSpotlightScrim.
 */
function TipSpotlightGroupProbe() {
  const [step, setStep] = useState<number | null>(null)
  const [skipped, setSkipped] = useState(0)
  // Codex on 0.194.0: the group's own logical padding, and its parent narrowed while the tip is lit
  const [narrow, setNarrow] = useState<"no" | "soon" | "yes">("no")
  useEffect(() => {
    if (narrow !== "soon") return
    const timer = setTimeout(() => setNarrow("yes"), 600)
    return () => clearTimeout(timer)
  }, [narrow])
  const scrim = useTipSpotlightScrim()
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 24, gap: 12 }} testID="tip-spot-stage">
      <Button size="sm" testID="tip-spot-start" onPress={() => (setNarrow("no"), setStep(0))}>
        Start the tour over its dim
      </Button>
      <Button size="sm" variant="outline" testID="tip-spot-start-narrow" onPress={() => (setNarrow("soon"), setStep(0))}>
        Start it, the page narrowing under it
      </Button>
      <Text testID="tip-spot-scrim">{`${scrim} ${skipped}`}</Text>
      <View style={{ paddingHorizontal: narrow === "yes" ? 32 : 0 }}>
      <Tip.Group testID="tip-spot" spacing={12} style={narrow === "no" ? undefined : { paddingInline: 8 }} spotlight={{ onPress: () => (setSkipped((count) => count + 1), setStep(null)) }}>
        {step === 0 ? (
          <Tip
            key="welcome"
            testID="tip-spot-welcome"
            icon={<Heart />}
            title="Welcome to the feed"
            description="Swipe through the cards to see who is around."
            actions={
              <Button testID="tip-spot-next" onPress={() => setStep(1)}>
                Next
              </Button>
            }
            mobileActions="buttons"
          />
        ) : step === 1 ? (
          <Tip key="filters" testID="tip-spot-filters" icon={<Search />} title="Set your filters" description="Who you see is yours to choose." onClose={() => setStep(null)} />
        ) : null}
      </Tip.Group>
      </View>
      <View testID="tip-spot-below" style={{ height: 60, borderRadius: 12, backgroundColor: "#0a84ff" }} />
    </View>
  )
}

/** Badges with a glint that a button hides (`display: none`, as a screen pushed over them) and shows again. */
function GlintHidden() {
  const [hidden, setHidden] = useState(false)
  return (
    <View style={{ backgroundColor: "#2b2224", padding: 12, borderRadius: 12, gap: 8, alignItems: "flex-start" }}>
      <View style={{ display: hidden ? "none" : "flex", flexDirection: "row", gap: 12 }}>
        <Badge variant="label" mobileMaterial="clear" glint={{ pause: 0 }} testID="badge-glint-hidden">
          Verified
        </Badge>
        <Badge variant="label" mobileMaterial="clear" glint={{ motion: "orbit" }} testID="badge-glint-hidden-orbit">
          Verified
        </Badge>
      </View>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setHidden((value) => !value)} testID="badge-glint-hide">
        {hidden ? "Show" : "Hide"}
      </Button>
    </View>
  )
}

/**
 * A group off dims its addons with its value: a button of the reader's own before the number (a phone's country) and
 * the group's own button after it in a form's row, a prefix in a framed field and in Android's soft (search) field,
 * each at the value's 0.5, once
 */
function AddonOffProbe() {
  return (
    <View style={{ gap: 12 }}>
      <List>
        <Field row label="Phone">
          <InputGroup disabled testID="addon-off-row">
            <InputGroup.Input defaultValue="555 0100" inputMode="tel" />
            <InputGroup.Addon>
              <Pressable accessibilityRole="button" accessibilityLabel="Country" disabled testID="addon-off-country">
                <Text>+1</Text>
              </Pressable>
            </InputGroup.Addon>
            <InputGroup.Addon align="inline-end">
              <InputGroup.Text>mobile</InputGroup.Text>
              <InputGroup.Button uniform accessibilityLabel="Call">
                <Phone />
              </InputGroup.Button>
            </InputGroup.Addon>
          </InputGroup>
        </Field>
      </List>
      <InputGroup variant="soft" disabled testID="addon-off-soft">
        <InputGroup.Input defaultValue="anna" />
        <InputGroup.Addon>
          <InputGroup.Text>@</InputGroup.Text>
        </InputGroup.Addon>
      </InputGroup>
      <InputGroup disabled testID="addon-off-frame">
        <InputGroup.Input defaultValue="12.00" inputMode="decimal" />
        <InputGroup.Addon>
          <InputGroup.Text>$</InputGroup.Text>
        </InputGroup.Addon>
      </InputGroup>
    </View>
  )
}

/**
 * A person's rows take the platform's picture (an Avatar with no size of its own): Telegram's UserCell and
 * ManageChatUserCell on Android; a row's two lines of description as Telegram's value lines; a lone checkbox leading
 * an Android row, its words 60 in; the sheet's dim, the platform's record red
 */
function PersonRowsProbe() {
  const { personPicture, personInset, personGap, descriptionType, statusType } = useListMetrics()
  return (
    <View style={{ gap: 12 }}>
      <List testID="person-rows">
        <ListItem layout="person" label="Anna Berg" description="last seen recently" leading={<Avatar name="Anna Berg" variant="gradient" />} testID="row-person" />
        <ListItem layout="member" label="Mia Chen" description="online" leading={<Avatar name="Mia Chen" variant="gradient" />} testID="row-member" />
        <ListItem layout="member" label="You" leading={<Avatar name="Ivo Pak" variant="gradient" />} testID="row-member-one" />
        <ListItem label="Quiet hours" description="Notifications wait until the morning, then come in one summary with what you missed" testID="row-described-two" />
        <ListItem label="Read receipts" description="Others see when you read" testID="row-described-one" />
        <ListItem label="Muted" trailing={<Checkbox defaultChecked accessibilityLabel="Muted" />} testID="row-check-leads" />
        <ListItem label="Pinned" controlPlacement="end" trailing={<Checkbox defaultChecked accessibilityLabel="Pinned" />} testID="row-check-end" />
      </List>
      {/* Rows led by a plain symbol: on Android the words 20 past its 24, at 64 (the owner's) */}
      <List testID="symbol-rows">
        <ListItem label="Notifications" leading={<Bell />} onPress={() => {}} testID="symbol-row" />
        <ListItem label="Chats" leading={<Chat />} onPress={() => {}} />
      </List>
      {/* A radio row over a checkbox row: on Android the ring and the circle share one middle at the card's end */}
      <RadioGroup aria-label="Plan" defaultValue="monthly">
        <List testID="mark-column">
          <ListItem label="Monthly" trailing={<RadioGroup.Item value="monthly" aria-label="Monthly" />} testID="mark-radio" />
          <ListItem label="Archived" controlPlacement="end" trailing={<Checkbox accessibilityLabel="Archived" />} testID="mark-check" />
        </List>
      </RadioGroup>
      <Text testID="person-picture">{`${personPicture}`}</Text>
      <Text testID="person-frame">{`${personInset} ${personGap}`}</Text>
      <Text testID="list-types">{[descriptionType, statusType.person, statusType.member].map((type) => `${type.fontSize}/${type.lineHeight}`).join(" ")}</Text>
      <SheetScrimLine />
      <Badge color="record" variant="solid" testID="badge-record">
        REC 0:12
      </Badge>
    </View>
  )
}

function SheetScrimLine() {
  return <Text testID="sheet-scrim">{useSheetScrim()}</Text>
}

/** Checked items in an Android popup: with no icon the check leads the row (Telegram's addChecked), beside an icon it ends it */
function ChecksAtStartProbe() {
  const [sort, setSort] = useState("Newest")
  const [view, setView] = useState("Cards")
  return (
    <List testID="check-start-rows">
      <ListItem
        label="Sort"
        value={sort}
        testID="checks-plain-row"
        menu={
          <Menu.Content>
            {["Newest", "Nearest"].map((option) => (
              <Menu.Item key={option} checked={sort === option} onSelect={() => setSort(option)} testID={`checks-plain-${option.toLowerCase()}`}>
                {option}
              </Menu.Item>
            ))}
          </Menu.Content>
        }
      />
      <ListItem
        label="View"
        value={view}
        testID="checks-icon-row"
        menu={
          <Menu.Content>
            {[
              ["Cards", <Home key="cards" />],
              ["Map", <MapPin key="map" />],
            ].map(([option, icon]) => (
              <Menu.Item key={option as string} icon={icon} checked={view === option} onSelect={() => setView(option as string)} testID={`checks-icon-${(option as string).toLowerCase()}`}>
                {option}
              </Menu.Item>
            ))}
          </Menu.Content>
        }
      />
    </List>
  )
}
