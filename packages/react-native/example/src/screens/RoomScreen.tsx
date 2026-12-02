import { Avatar, Composer, Message, NavigationButton, Toolbar, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset } from "@plexui/react-native"
import { Clip } from "@plexui/react-native/icons"
import { useContext, useEffect, useRef, useState } from "react"
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native"
import { LeaveContext } from "../settings"

const WORDS = [
  "Who's up for the lake on Saturday?",
  "The forecast says 24° and sunny",
  "Count me in",
  "I can bring the boat",
  "I'll drive. Leaving at 8 from the station, two seats left",
  "I'll bring snacks and the speaker",
  "Don't forget the sunscreen, it'll be 24° all day",
  "Has anyone checked whether the pier is open this weekend? Last time the gate was shut until ten",
]

/**
 * A conversation that fills the window, as a messenger's: its bar over the transcript, the composer floating at its
 * foot over the transcript's end, and in a phone's browser over the browser's own keyboard; scrolled back, a button
 * over the composer takes the transcript to its end. Checked on the iOS Simulator's Safari with its keyboard up.
 */
export function RoomScreen() {
  return (
    <ToolbarInsetProvider>
      <Room />
    </ToolbarInsetProvider>
  )
}

function Room() {
  const theme = useTheme()
  const canvas = messageCanvasColor(theme)
  const inset = useToolbarInset()
  const leave = useContext(LeaveContext)
  const [draft, setDraft] = useState("")
  // The transcript after the first 24, in the order it came: the others' messages and the reader's own
  const [later, setLater] = useState<{ text: string; outgoing: boolean }[]>([])
  const scroller = useRef<ScrollViewInstance>(null)
  const [away, setAway] = useState(false)
  // While the reader is scrolled back, the others write on: a message every 2 seconds, counted on the button down
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    if (!away) return
    const timer = setInterval(() => setUnread((count) => Math.min(count + 1, 99)), 2000)
    return () => clearInterval(timer)
  }, [away])
  // Each one that comes joins the transcript at once (the reader sees it on going down); the count on the button falls
  // to none at the end
  const [arrived, setArrived] = useState(0)
  if (unread > arrived) {
    const come = Array.from({ length: unread - arrived }, (_, index) => ({ text: WORDS[(later.length + index + 3) % WORDS.length], outgoing: false }))
    setLater((was) => [...was, ...come])
    setArrived(unread)
  }
  if (!away && unread > 0) {
    setUnread(0)
    setArrived(0)
  }
  const messages = [...Array.from({ length: 24 }, (_, index) => ({ text: WORDS[index % WORDS.length], outgoing: index % 3 === 2 })), ...later]
  // The transcript stays at its end as the bars and the composer take their room (and the keys theirs), unless scrolled up
  const awayRef = useRef(away)
  useEffect(() => {
    awayRef.current = away
  })
  const toEnd = () => {
    if (!awayRef.current) requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: false }))
  }
  useEffect(toEnd, [inset.top, inset.bottom])
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
    setAway(contentSize.height - contentOffset.y - layoutMeasurement.height > 160)
  }
  return (
    <View style={[styles.room, { backgroundColor: canvas }]} testID="room">
      <ScrollView
        ref={scroller}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onContentSizeChange={toEnd}
        contentContainerStyle={{ paddingTop: inset.top + 8, paddingBottom: inset.bottom + 8 }}
        testID="room-transcript"
      >
        {messages.map(({ text, outgoing }, index) => {
          return (
            <Message
              key={index}
              direction={outgoing ? "outgoing" : "incoming"}
              avatar={outgoing ? undefined : <Avatar name="Anna" variant="gradient" />}
              time="09:41"
              receipt={outgoing ? "read" : undefined}
            >
              {text}
            </Message>
          )
        })}
      </ScrollView>
      <Toolbar floating background={theme.isAndroid ? "hard" : undefined} canvasColor={canvas} testID="room-bar">
        <Toolbar.Leading>
          <NavigationButton action="back" onPress={leave} testID="room-back" />
        </Toolbar.Leading>
        <Toolbar.Title avatar={<Avatar name="Lake Saturday" variant="gradient" />} avatarPlacement={theme.isAndroid ? undefined : "end"} subtitle="12 members">
          Lake Saturday
        </Toolbar.Title>
      </Toolbar>
      <Composer
        floating
        testID="room-composer"
        value={draft}
        onChangeText={setDraft}
        onSend={() => {
          const text = draft.trim()
          if (text) setLater((was) => [...was, { text, outgoing: true }])
          setDraft("")
        }}
        canvasColor={canvas}
        addIcon={<Clip />}
        addLabel="Attach"
        onAdd={() => undefined}
        onVoice={() => undefined}
        scrollButton={away ? { onPress: () => scroller.current?.scrollToEnd({ animated: true }), count: unread } : undefined}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  room: { flex: 1 },
})
