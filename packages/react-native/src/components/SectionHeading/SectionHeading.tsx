import { isValidElement, type ComponentRef, type ReactNode } from "react"
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import ArrowRightLg from "../../icons/plex/ArrowRightLg"
import ChevronRightMd from "../../icons/plex/ChevronRightMd"
import { mirrored, useRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Text } from "../Text/Text"

export type SectionHeadingProps = {
  /**
   * The section's title. Words are set in the heading's type; an element of the app's own (a Text in its brand face,
   * with its own fallback) is drawn as it is, the heading setting no face, weight, size or line on it.
   */
  children: ReactNode
  /**
   * Opens the whole collection: the heading is a button, with a chevron after the title on iOS (Music's and the App
   * Store's) and an arrow at its end on Android.
   */
  onPress?: () => void
  /** Shows the chevron (the arrow on Android). @default true with `onPress` */
  chevron?: boolean
  /** Something at the heading's end, such as a "See All" button. */
  trailing?: ReactNode
  /** The heading starts the page: no room over it. @default false */
  first?: boolean
  /**
   * The room the content around the heading keeps inside its own frame, taken off the heading's space so that the 32
   * over it and the 12 under it run to what shows: `before`, the room under the last of the section above (a List
   * row's 8 under its picture); `after`, the room over what the content under it shows (a strip's over its circles).
   * @default { before: 0, after: 0 }
   */
  contentInsets?: { before?: number; after?: number }
  /** The button's name for screen readers; the title by default. */
  accessibilityLabel?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/** How far the target reaches over and under the words' 28 line, to 44. */
const REACH = 8

/** A token of the platform: Android's carries `-android`. */
const token = (theme: Theme, name: string) => (theme.isAndroid ? `${name}-android` : name)

/**
 * The heading of a page's section, as iOS 26's Music and App Store set one over a row of cards: the title in Title 2
 * bold (22/28; Material's Title Large on Android), in the brand's display face where it sets `--section-heading-font-family`
 * (and its weight, where it sets `--section-heading-font-weight`: a face of one weight is not made bold),
 * 32 under the section before it and 12 over its content (`--section-heading-space-before`, `--section-heading-space-after`,
 * and `-android` on Android), to what the content shows when it says the room it keeps inside its frame (`contentInsets`). With `onPress` it opens the whole collection, a chevron after the title (an arrow at the
 * end on Android). Announced as a header, or as a button when it opens something.
 */
export function SectionHeading({ children, onPress, chevron = onPress != null, trailing, first = false, contentInsets, accessibilityLabel, testID, style }: SectionHeadingProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  // The chevron and the arrow point the way the heading reads
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const fontSize = theme.length(token(theme, "--section-heading-font-size"), 22)
  const lineHeight = theme.length(token(theme, "--section-heading-line-height"), 28)
  const family = theme.token("--section-heading-font-family")
  const face = typeof family === "string" && family.trim() ? { fontFamily: family.trim().replace(/^["']|["']$/g, ""), fontWeight: android ? ("400" as const) : ("700" as const) } : null
  // The brand's weight for the heading: a display face of one weight is drawn in it, not in a synthesized bold
  const brandWeight = theme.token(token(theme, "--section-heading-font-weight"))
  const weight = brandWeight != null && String(brandWeight).trim() ? { fontWeight: String(brandWeight).trim() as TextStyle["fontWeight"] } : null
  // The space runs to what the content shows: the room it keeps inside its frame is taken off
  const space = {
    marginTop: first ? 0 : Math.max(0, theme.length(token(theme, "--section-heading-space-before"), 32) - (contentInsets?.before ?? 0)),
    marginBottom: Math.max(0, theme.length(token(theme, "--section-heading-space-after"), 12) - (contentInsets?.after ?? 0)),
  }
  // An element of the app's own is drawn as it is: the heading's face, weight, size and line are not set on it
  const title = isValidElement(children) ? (
    <View accessible={!onPress} accessibilityRole={onPress ? undefined : "header"} style={styles.own}>
      {children}
    </View>
  ) : (
    <Text
      accessibilityRole={onPress ? undefined : "header"}
      weight={android ? "regular" : "bold"}
      numberOfLines={2}
      style={[{ fontSize, lineHeight, flexShrink: 1 }, face, weight]}
    >
      {children}
    </Text>
  )
  // iOS: the chevron right after the words, in the secondary label; Android: the arrow at the row's end
  const mark = chevron ? (
    android ? (
      <View style={mirrored(rtl)}>
        <ArrowRightLg size={24} color={theme.material.onSurfaceVariant} />
      </View>
    ) : (
      <View style={[styles.chevron, mirrored(rtl)]}>
        <ChevronRightMd size={20} color={theme.colors.labelSecondary} />
      </View>
    )
  ) : null
  const words = (
    <View style={[styles.words, android ? styles.grow : null]}>
      {title}
      {android ? null : mark}
    </View>
  )
  const row = (pressed: boolean) => (
    <View style={[styles.row, pressed ? styles.pressed : null]}>
      {words}
      {android ? mark : null}
    </View>
  )
  const end = trailing != null ? <View style={styles.trailing}>{trailing}</View> : null
  return (
    <View ref={ref} testID={testID} style={[styles.heading, space, style]}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          // The words' line is 28: the target reaches 8 over and under it, to 44
          hitSlop={{ top: REACH, bottom: REACH }}
          style={styles.grow}
        >
          {({ pressed }) => (
            <>
              {/* A browser takes no hitSlop: the touch area is a clear layer reaching as far over and under the row; it
                  takes the pointer as the heading does, so an ancestor that turns the pointer off turns it off too */}
              {Platform.OS === "web" ? <View aria-hidden style={styles.reach} /> : null}
              {row(pressed)}
            </>
          )}
        </Pressable>
      ) : (
        <View style={styles.grow}>{row(false)}</View>
      )}
      {end}
    </View>
  )
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  words: { flexDirection: "row", alignItems: "center", flexShrink: 1, minWidth: 0 },
  grow: { flex: 1, minWidth: 0 },
  own: { flexShrink: 1, minWidth: 0 },
  chevron: { marginStart: 4 },
  trailing: { flexShrink: 0 },
  pressed: { opacity: 0.5 },
  reach: { position: "absolute", left: 0, right: 0, top: -REACH, bottom: -REACH },
})
