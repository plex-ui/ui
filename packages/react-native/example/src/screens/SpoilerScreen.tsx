import { useState } from "react"
import { View } from "react-native"
import { Spoiler, Text } from "@plexui/react-native"

/** Hidden lines as invisible ink: two lines by points, two by shares of the width, and one a press reveals. */
export function SpoilerScreen() {
  const [shown, setShown] = useState(false)
  return (
    <View style={{ gap: 16, padding: 16 }}>
      <Spoiler lines={[220, 160]} testID="spoiler" />
      <Spoiler lines={["100%", "60%"]} variant="subheadline" tone="secondary" testID="spoiler-share" />
      {shown ? (
        <Text testID="spoiler-revealed">The ending was a dream</Text>
      ) : (
        <Spoiler lines={[190]} onPress={() => setShown(true)} aria-label="Hidden ending" testID="spoiler-reveal" />
      )}
    </View>
  )
}
