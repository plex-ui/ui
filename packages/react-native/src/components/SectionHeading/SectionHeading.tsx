import type { ComponentRef, ReactNode } from "react"
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import ChevronRightMd from "../../icons/plex/ChevronRightMd"
import { MaterialChevronRight } from "../Icon/material"
import { mirrored, useRTL } from "../../internal/direction"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import type { FontWeightName, Theme } from "../../theme/types"
import { Text } from "../Text/Text"

export type SectionHeadingProps = {
  /**
   * The section's title, set in the heading's type. React Native's Text in it sets its own face or weight over the
   * heading's (a system face where the brand's lacks a glyph), keeping the heading's size and line.
   */
  children: ReactNode
  /**
   * Opens the whole collection: the heading is a button, with a chevron after the title (iOS's, as Music's and the
   * App Store's; on Android Material's chevron).
   */
  onPress?: () => void
  /** Shows the chevron. @default true with `onPress` */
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

/** A brand face's weight, by the kit's name for it. */
const WEIGHT = { regular: "400", medium: "500", semibold: "600", bold: "700" } as const

/** How far the target reaches over and under the words' 28 line, to 44. */
const REACH = 8

/** A CSS weight (`400`, `700`) or a named one, as the kit names its weights; none for anything else. */
function weightName(value: unknown): FontWeightName | null {
  const text = value == null ? "" : String(value).trim().toLowerCase()
  if (text === "regular" || text === "normal") return "regular"
  if (text === "medium" || text === "semibold" || text === "bold") return text
  const weight = Number(text)
  if (!text || !Number.isFinite(weight)) return null
  return weight < 450 ? "regular" : weight < 550 ? "medium" : weight < 650 ? "semibold" : "bold"
}

/** A token of the platform: Android's carries `-android`. */
const token = (theme: Theme, name: string) => (theme.isAndroid ? `${name}-android` : name)

/**
 * The heading of a page's section, as iOS 26's Music and App Store set one over a row of cards: the title in Title 2
 * bold (22/28; Material's Title Large on Android), in the brand's display face where it sets `--section-heading-font-family`
 * (and its weight, where it sets `--section-heading-font-weight`: a face of one weight is not made bold; untracked, or
 * as `--section-heading-letter-spacing` says),
 * 32 under the section before it and 12 over its content (`--section-heading-space-before`, `--section-heading-space-after`,
 * and `-android` on Android), to what the content shows when it says the room it keeps inside its frame (`contentInsets`). With `onPress` it opens the whole collection, a chevron after the title (Material's on
 * Android), its middle on the capitals' middle in the system face and in a brand's (`--font-metrics-<family>`). Announced
 * as a header, or as a button when it opens something.
 */
export function SectionHeading({ children, onPress, chevron = onPress != null, trailing, first = false, contentInsets, accessibilityLabel, testID, style }: SectionHeadingProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  // The chevron points the way the heading reads
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const fontSize = theme.length(token(theme, "--section-heading-font-size"), 22)
  const lineHeight = theme.length(token(theme, "--section-heading-line-height"), 28)
  const family = theme.token("--section-heading-font-family")
  // The brand's weight for the heading (a display face of one weight is drawn in it, not in a synthesized bold): through
  // the theme's faces, where each weight may be a family of its own, or in the brand's face as the token says (300, 800)
  const brandWeight = theme.token(token(theme, "--section-heading-font-weight"))
  const weight = weightName(brandWeight) ?? (android ? "regular" : "bold")
  const numeric = brandWeight != null && /^[1-9]00$/.test(String(brandWeight).trim()) ? (String(brandWeight).trim() as TextStyle["fontWeight"]) : null
  const face = typeof family === "string" && family.trim() ? { fontFamily: family.trim().replace(/^["']|["']$/g, ""), fontWeight: numeric ?? WEIGHT[weight] } : null
  // The tracking: the brand's (`--section-heading-letter-spacing`), none in its own face (a display face is drawn as it
  // is, not tracked as the system's at this size), the system face's at this size otherwise; in points, or in `em` of
  // the heading's size
  const spacingToken = String(theme.token(token(theme, "--section-heading-letter-spacing")) ?? "").trim()
  const spacing = parseFloat(spacingToken) * (/em$/i.test(spacingToken) && !/rem$/i.test(spacingToken) ? fontSize : 1)
  const tracking = Number.isFinite(spacing) ? { letterSpacing: spacing } : face ? { letterSpacing: 0 } : null
  // The space runs to what the content shows: the room it keeps inside its frame is taken off
  const space = {
    marginTop: first ? 0 : Math.max(0, theme.length(token(theme, "--section-heading-space-before"), 32) - (contentInsets?.before ?? 0)),
    marginBottom: Math.max(0, theme.length(token(theme, "--section-heading-space-after"), 12) - (contentInsets?.after ?? 0)),
  }
  const title = (
    <Text
      accessibilityRole={onPress ? undefined : "header"}
      weight={weight}
      numberOfLines={2}
      style={[{ fontSize, lineHeight, flexShrink: 1 }, face, tracking]}
    >
      {children}
    </Text>
  )
  // The chevron right after the words, on the title's (last) line, in the secondary label: iOS's own, and on Android
  // Material's chevron_right (24, its glyph 8 in from its start, so it stands 8 after the words), as Native Android keeps
  // iOS's structure with the platform's control. Its middle on the capitals' middle, as iOS sets a symbol beside words,
  // not on the line box's: a brand's display face may set its capitals high in the line (its metrics as the theme reads
  // them, a brand saying its face's with `--font-metrics-<family>`)
  const titleFamily = face?.fontFamily ?? (theme.font(weight).fontFamily as string | undefined)
  const capMiddle = theme.capInset({ fontSize, lineHeight, fontFamily: titleFamily }) + theme.capHeight({ fontSize, fontFamily: titleFamily }) / 2
  const mark = chevron ? (
    <View style={[styles.mark, { height: lineHeight, transform: [{ translateY: capMiddle - lineHeight / 2 }] }, android ? null : styles.chevron]}>
      <View style={mirrored(rtl)}>
        {android ? <MaterialChevronRight size={24} color={theme.colors.labelSecondary} /> : <ChevronRightMd size={20} color={theme.colors.labelSecondary} />}
      </View>
    </View>
  ) : null
  const words = (
    <View style={styles.words}>
      {title}
      {mark}
    </View>
  )
  const row = (pressed: boolean) => <View style={[styles.row, pressed ? styles.pressed : null]}>{words}</View>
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
  chevron: { marginStart: 4 },
  // The line's height at the words' foot: on the last line, the row no taller for it
  mark: { alignSelf: "flex-end", justifyContent: "center" },
  trailing: { flexShrink: 0 },
  pressed: { opacity: 0.5 },
  reach: { position: "absolute", left: 0, right: 0, top: -REACH, bottom: -REACH },
})
