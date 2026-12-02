import { Avatar, Composer, Message, NavigationButton, ThemeProvider, Toolbar, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset, type MessageGroup } from "@plexui/react-native"
import { Clip } from "@plexui/react-native/icons"
import Sticker from "@plexui/react-native/icons/lucide/Sticker"
import { useContext, useEffect, useRef, useState, type ComponentRef } from "react"
import { Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native"
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg"
import leo from "../../assets/people/leo.jpg"
import mia from "../../assets/people/mia.jpg"
import nora from "../../assets/people/nora.jpg"
import sam from "../../assets/people/sam.jpg"
import { LeaveContext } from "../settings"

type Who = "me" | "mia" | "leo" | "nora" | "sam"
type Said = { from: Who; text: string; time: string }
type Entry = Said | { day: string }

/** The others and their pictures; each name keys to one of the messenger's seven colors, four different ones here. */
const PEOPLE = {
  mia: { name: "Mia Chen", photo: mia },
  leo: { name: "Leo Brandt", photo: leo },
  nora: { name: "Nora Kim", photo: nora },
  sam: { name: "Sam Reyes", photo: sam },
} as const

/** What was said before the reader opened the room: read up to READ, the rest come since they last looked. */
const HISTORY: Entry[] = [
  { day: "Yesterday" },
  { from: "mia", text: "Who's up for the lake on Saturday?", time: "18:02" },
  { from: "mia", text: "The forecast says 24° and sunny", time: "18:02" },
  { from: "leo", text: "Count me in", time: "18:05" },
  { from: "me", text: "Me too", time: "18:06" },
  { from: "me", text: "I can bring the boat", time: "18:06" },
  { from: "nora", text: "I'll drive. Leaving at 8 from the station, two seats left", time: "18:10" },
  { from: "sam", text: "Has anyone checked whether the pier is open this weekend? Last time the gate was shut until ten", time: "18:14" },
  { from: "sam", text: "I can call them tomorrow morning", time: "18:14" },
  { from: "mia", text: "That would help, thanks", time: "18:15" },
  { day: "Today" },
  { from: "leo", text: "Morning! Any news about the pier?", time: "08:31" },
  { from: "sam", text: "Called them. Open from seven", time: "09:02" },
  { from: "sam", text: "And parking is free before nine", time: "09:02" },
  { from: "sam", text: "So the earlier the better", time: "09:03" },
  { from: "me", text: "Great, see you at 8 then", time: "09:05" },
  { from: "nora", text: "Two seats are still free in my car", time: "09:10" },
  // Unread from here
  { from: "mia", text: "I'll take one", time: "09:20" },
  { from: "mia", text: "Can I bring my sister?", time: "09:20" },
  { from: "nora", text: "Sure, the last seat is hers", time: "09:22" },
  { from: "leo", text: "I'll bring snacks and the speaker", time: "09:30" },
  { from: "leo", text: "And the big umbrella", time: "09:30" },
  { from: "sam", text: "Don't forget the sunscreen, it'll be 24° all day", time: "09:41" },
  { from: "mia", text: "Who has the cooler box?", time: "09:44" },
  { from: "nora", text: "It's in my trunk already", time: "09:45" },
  { from: "leo", text: "Perfect", time: "09:46" },
  { from: "sam", text: "What about lunch? The kiosk by the pier closes at two", time: "10:02" },
  { from: "mia", text: "Let's grill on the beach", time: "10:05" },
  { from: "mia", text: "I'll bring the small grill and some charcoal", time: "10:05" },
  { from: "leo", text: "Veggie skewers from me", time: "10:08" },
  { from: "nora", text: "Bread and the salad", time: "10:11" },
  { from: "sam", text: "Drinks then", time: "10:12" },
  { from: "sam", text: "Lemonade and plenty of water", time: "10:12" },
  { from: "mia", text: "And something for the evening?", time: "10:15" },
  { from: "leo", text: "The guitar, if there's room in a car", time: "10:16" },
  { from: "nora", text: "There's room in mine", time: "10:18" },
  { from: "nora", text: "But nobody sings before the sun is down", time: "10:18" },
  { from: "sam", text: "Deal", time: "10:20" },
]
/** The first entry not read when the room was opened: the unread band stands over it. */
const READ = HISTORY.findIndex((entry) => "text" in entry && entry.text === "I'll take one")

/** The others write on while the reader is in the room: who and what, in turn. */
const LATER: { from: Exclude<Who, "me">; text: string }[] = [
  { from: "nora", text: "I'll drive. Leaving at 8 from the station" },
  { from: "nora", text: "Be there five minutes early please" },
  { from: "leo", text: "Has anyone got a pump for the boat?" },
  { from: "sam", text: "I have one" },
  { from: "mia", text: "See you all on Saturday!" },
]

/**
 * The messenger's palette over a wallpaper (its themes other than the plain day one): the day's pill black at 20%
 * under white words; by day others' bubbles white and the unread band white at 90%, ruled above and below by black at
 * 20%. By night the wallpaper darkens and the bubbles and band keep the kit's dark colors, their words light on them.
 */
const PILLS = { "--message-pill-background": "rgba(0, 0, 0, 0.2)", "--message-pill-color": "#ffffff", "--message-service-background": "rgba(0, 0, 0, 0.2)" }
const WALLPAPER_TOKENS = {
  light: {
    ...PILLS,
    "--message-incoming-background": "#ffffff",
    "--message-unread-background": "rgba(255, 255, 255, 0.9)",
    "--message-unread-color": "rgb(134, 134, 141)",
    "--message-unread-border": "rgba(0, 0, 0, 0.2)",
  },
  dark: PILLS,
}

/**
 * A group conversation that fills the window, as a messenger's: its bar over the transcript, the composer floating
 * at its foot (in a phone's browser over the browser's own keyboard), the transcript on a wallpaper. Each author's
 * messages stand in runs (2 apart, the name in the first, the picture and the tail by the last). The room opens where
 * the unread messages start, their band at the top: as the messenger's, the band stands where they started when the
 * room was opened until the reader leaves, and messages that come in meanwhile get none. Scrolled back, a button over
 * the composer takes the transcript to its end, counting the messages not yet seen.
 */
export function RoomScreen() {
  const theme = useTheme()
  const room = (
    <ToolbarInsetProvider>
      <Room />
    </ToolbarInsetProvider>
  )
  // Android's is Google Messages' plain page; iOS's on the wallpaper, in the messenger's colors for one
  return theme.isAndroid ? room : <ThemeProvider brand={{ tokens: WALLPAPER_TOKENS[theme.scheme === "dark" ? "dark" : "light"] }}>{room}</ThemeProvider>
}

/**
 * Each message's place in its author's run: one entry and the next are of a run when both are messages from the same
 * author with nothing between them (a day's pill or the unread band breaks a run, as another author does).
 */
function runs(entries: Entry[], unreadAt: number): MessageGroup[] {
  const joined = (index: number) => {
    const one = entries[index]
    const next = entries[index + 1]
    return !!one && !!next && "text" in one && "text" in next && one.from === next.from && index + 1 !== unreadAt
  }
  return entries.map((_, index) => {
    const before = joined(index - 1)
    const after = joined(index)
    return before && after ? "middle" : before ? "last" : after ? "first" : "single"
  })
}

/** The group's pinned messages, the first pinned first. */
const PINNED = ["Lake Saturday: the plan and who brings what", "Bring cash for the boat rental, the kiosk takes no cards", "Leaving at 8 from the station"]

/** A box in a browser's page, as react-native-web gives a view: its place there and its parent's. */
type PageBox = { parentElement: PageBox | null; getBoundingClientRect(): { top: number; height: number } }

function Room() {
  const theme = useTheme()
  const wall = WALLS[theme.scheme === "dark" ? "dark" : "light"]
  // The pinned message shown, the latest first; a press on it shows the one pinned before it, as the messenger's
  const [pinned, setPinned] = useState(PINNED.length - 1)
  const android = theme.isAndroid
  const canvas = messageCanvasColor(theme)
  const inset = useToolbarInset()
  const leave = useContext(LeaveContext)
  const [draft, setDraft] = useState("")
  // The transcript after the history, in the order it came: the others' messages and the reader's own
  const [later, setLater] = useState<Said[]>([])
  const scroller = useRef<ScrollViewInstance>(null)
  // The room opens at its unread messages, scrolled back from its end
  const [away, setAway] = useState(true)
  // While the reader is scrolled back, the others write on: a message every 2 seconds
  const [written, setWritten] = useState(0)
  useEffect(() => {
    if (!away) return
    const timer = setInterval(() => setWritten((count) => Math.min(count + 1, 99)), 2000)
    return () => clearInterval(timer)
  }, [away])
  const [arrived, setArrived] = useState(0)
  if (written > arrived) {
    const come = Array.from({ length: written - arrived }, (_, index) => {
      const next = LATER[(arrived + index) % LATER.length]
      return { from: next.from, text: next.text, time: "09:5" + Math.min(9, arrived + index) }
    })
    setLater((was) => [...was, ...come])
    setArrived(written)
  }
  const entries: Entry[] = [...HISTORY, ...later]
  const groups = runs(entries, READ)
  // Where each entry stands in the transcript, and the last one the reader has seen whole: those after the unread
  // band's start not yet seen are counted on the button down
  const places = useRef<{ y: number; height: number }[]>([])
  const nodes = useRef<(ComponentRef<typeof View> | null)[]>([])
  // An entry's box in the transcript: from its layout on a phone, read off the page in a browser (which reports a
  // box's layout on its size only, not when what is over it grows)
  const placeOf = (index: number) => {
    const node = nodes.current[index] as unknown as PageBox | null
    if (Platform.OS === "web" && node?.parentElement) {
      const box = node.getBoundingClientRect()
      return { y: box.top - node.parentElement.getBoundingClientRect().top, height: box.height }
    }
    return places.current[index]
  }
  const [seen, setSeen] = useState(READ - 1)
  const view = useRef({ top: 0, height: 0 })
  const look = () => {
    const bottom = view.current.top + view.current.height - inset.bottom
    let last = seen
    for (let index = Math.max(seen + 1, 0); index < entries.length; index++) {
      const place = placeOf(index)
      if (!place || place.y + place.height > bottom + 1) break
      last = index
    }
    if (last > seen) setSeen(last)
  }
  // At the end, all of it is seen
  if (!away && seen < entries.length - 1) setSeen(entries.length - 1)
  const unread = entries.slice(READ).filter((entry, index) => "text" in entry && entry.from !== "me" && READ + index > seen).length
  // The room opens with the unread band at the top, under the bars, as the messenger's; then the transcript stays at
  // its end as the bars and the composer take their room (and the keys theirs), unless scrolled back
  const band = useRef<number | null>(null)
  const opened = useRef(false)
  const awayRef = useRef(away)
  useEffect(() => {
    awayRef.current = away
  })
  // The messages over the band settle their sizes over the first frames (their times measured, pictures in): the band
  // is put back at the top as they do, until the reader scrolls or a moment has passed
  const openedAt = useRef(0)
  const bandView = useRef<ComponentRef<typeof View>>(null)
  // Where the band stands in the transcript now: a browser reports a box's layout on its size only, not on its place,
  // so there it is read off the page
  const bandAt = () => {
    const node = bandView.current as unknown as PageBox | null
    if (Platform.OS === "web" && node?.parentElement) return node.getBoundingClientRect().top - node.parentElement.getBoundingClientRect().top
    return band.current
  }
  const open = () => {
    const at = bandAt()
    if (at == null || inset.top === 0) return
    if (opened.current && Date.now() - openedAt.current > 800) return
    if (!opened.current) openedAt.current = Date.now()
    opened.current = true
    const to = Math.max(0, at - inset.top)
    requestAnimationFrame(() => scroller.current?.scrollTo({ y: to, animated: false }))
  }
  const toEnd = () => {
    if (!opened.current || Date.now() - openedAt.current <= 800) return open()
    if (!awayRef.current) requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: false }))
  }
  // The bar's and the composer's room come in after the first layout: the transcript takes its place again then
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(toEnd, [inset.top, inset.bottom])
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
    view.current = { top: contentOffset.y, height: layoutMeasurement.height }
    setAway(contentSize.height - contentOffset.y - layoutMeasurement.height > 160)
    look()
  }
  const place = (index: number) => (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout
    places.current[index] = { y, height }
  }
  return (
    <View style={[styles.room, { backgroundColor: android ? canvas : wall.bottom }]} testID="room">
      {android ? null : <Wallpaper wall={wall} />}
      <ScrollView
        ref={scroller}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          openedAt.current = -Infinity
        }}
        scrollEventThrottle={32}
        onContentSizeChange={toEnd}
        onLayout={(event) => {
          view.current = { ...view.current, height: event.nativeEvent.layout.height }
        }}
        contentContainerStyle={{ paddingTop: inset.top + 8, paddingBottom: inset.bottom + 8 }}
        testID="room-transcript"
      >
        {entries.map((entry, index) => {
          const unreadBand =
            index === READ ? (
              <View
                key="unread"
                ref={bandView}
                onLayout={(event) => {
                  band.current = event.nativeEvent.layout.y
                  open()
                }}
              >
                <Message.Unread testID="room-unread" />
              </View>
            ) : null
          if (!("text" in entry)) return [unreadBand, <Message.Time key={`day-${index}`} day={entry.day} />]
          const mine = entry.from === "me"
          const who = entry.from === "me" ? null : PEOPLE[entry.from]
          const group = groups[index]
          return [
            unreadBand,
            <View
              key={index}
              ref={(node) => {
                nodes.current[index] = node
              }}
              onLayout={place(index)}
            >
              <Message
                direction={mine ? "outgoing" : "incoming"}
                group={group}
                author={who && (group === "first" || group === "single") ? who.name : undefined}
                avatar={who ? <Avatar source={who.photo} name={who.name} /> : undefined}
                time={entry.time}
                receipt={mine ? "read" : undefined}
                testID={`room-message-${index}`}
              >
                {entry.text}
              </Message>
            </View>,
          ]
        })}
      </ScrollView>
      {/* The messenger's 16 from the sides on every phone, a wide one too */}
      <Toolbar floating background={android ? "hard" : undefined} canvasColor={android ? canvas : wall.top} gutter={android ? undefined : 16} testID="room-bar">
        <Toolbar.Leading>
          <NavigationButton action="back" onPress={leave} testID="room-back" />
        </Toolbar.Leading>
        <Toolbar.Title avatar={<Avatar name="Lake Saturday" variant="gradient" />} avatarPlacement={android ? undefined : "end"} subtitle="5 members">
          Lake Saturday
        </Toolbar.Title>
        <Toolbar.Row>
          <Message.Pinned
            title={pinned === PINNED.length - 1 ? "Pinned Message" : `Pinned Message #${pinned + 1}`}
            count={PINNED.length}
            index={pinned}
            onPress={() => setPinned((at) => (at + PINNED.length - 1) % PINNED.length)}
            onList={() => undefined}
            testID="room-pinned"
          >
            {PINNED[pinned]}
          </Message.Pinned>
        </Toolbar.Row>
      </Toolbar>
      <Composer
        floating
        testID="room-composer"
        value={draft}
        onChangeText={setDraft}
        onSend={() => {
          const text = draft.trim()
          if (text) setLater((was) => [...was, { from: "me", text, time: "09:59" }])
          setDraft("")
          // The reader's own message takes the transcript to its end, as the messenger's
          if (text) {
            // No longer held at the band: the transcript follows to its end as the message comes in
            openedAt.current = -Infinity
            awayRef.current = false
            setAway(false)
            requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: true }))
          }
        }}
        canvasColor={android ? canvas : wall.bottom}
        addIcon={<Clip />}
        addLabel="Attach"
        onAdd={() => undefined}
        endAdornment={<Composer.Adornment icon={<Sticker />} accessibilityLabel="Stickers" onPress={() => undefined} testID="room-stickers" />}
        onVoice={() => undefined}
        scrollButton={
          away
            ? {
                onPress: () => {
                  // On the way to the end: what comes in meanwhile is followed there too
                  openedAt.current = -Infinity
                  awayRef.current = false
                  setAway(false)
                  scroller.current?.scrollToEnd({ animated: true })
                },
                count: unread,
              }
            : undefined
        }
      />
    </View>
  )
}

/**
 * The room's wallpaper: a soft gradient from a yellow green at the top to a deeper green at the foot, as a messenger's
 * default wallpaper is a gradient under its pattern (here without one), darker by night. It runs down only, so the
 * bar's and the composer's soft edges fade into its color at each end.
 */
const WALLS = { light: { top: "#CDD58E", middle: "#A9C78F", bottom: "#86AE86" }, dark: { top: "#2E3520", middle: "#24321F", bottom: "#1A2A1D" } }

function Wallpaper({ wall }: { wall: (typeof WALLS)["light"] }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Defs>
        <LinearGradient id="room-wallpaper" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={wall.top} />
          <Stop offset="0.5" stopColor={wall.middle} />
          <Stop offset="1" stopColor={wall.bottom} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#room-wallpaper)" />
    </Svg>
  )
}

const styles = StyleSheet.create({
  room: { flex: 1 },
})
