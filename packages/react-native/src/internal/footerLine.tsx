import { type ReactNode } from "react"
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import { Text } from "../components/Text/Text"
import { FieldDescription } from "./fieldDescription"

type FooterLineProps = {
  /** What the line says at its start: a note, an error, or a FieldSuccess with its own type and check. */
  said?: ReactNode
  /** The words are an error: announced as they appear. */
  error?: boolean
  /** At the line's end on its first line, the words wrapping before it: a count (`"80/1500"`). */
  action?: ReactNode
  type: TextStyle
  color: string
  actionColor: string
  style?: StyleProp<ViewStyle>
  nativeID?: string
  testID?: string
}

/**
 * The line under a section or a content (List's footer with `footerAction`, FieldNote): what it says at its start, one
 * thing at a time, and a count at its end that keeps its place whatever is said, as Material's counter at the end of
 * its supporting row. Not part of the API.
 */
export function FooterLine({ said, error, action, type, color, actionColor, style, nativeID, testID }: FooterLineProps) {
  const words =
    said == null || said === "" ? null : (
      <FieldDescription nativeID={nativeID} color={color} accessibilityLiveRegion={error ? "polite" : undefined} style={type}>
        {said}
      </FieldDescription>
    )
  if (action == null)
    return (
      <View style={style} testID={testID}>
        {words}
      </View>
    )
  const end =
    typeof action === "string" || typeof action === "number" ? (
      <Text color={actionColor} style={[type, styles.count]} testID={testID ? `${testID}-action` : undefined}>
        {action}
      </Text>
    ) : (
      action
    )
  return (
    <View style={[styles.row, style]} testID={testID}>
      <View style={styles.said}>{words}</View>
      {end}
    </View>
  )
}

const styles = StyleSheet.create({
  // Its first line's: the words and the count share a line height, so their tops are their baselines
  row: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  said: { flex: 1, minWidth: 0 },
  count: { fontVariant: ["tabular-nums"], flexShrink: 0 },
})
