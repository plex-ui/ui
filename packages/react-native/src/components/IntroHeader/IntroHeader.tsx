import type { ComponentRef, ReactNode } from "react"
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import { useRTL } from "../../internal/direction"
import { titleDescriptionGap, type TextLine } from "../../internal/titleGap"
import { useTheme } from "../../theme/ThemeProvider"
import { typeStyle } from "../../theme/typography"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Text } from "../Text/Text"

export type IntroHeaderAlign = "cells" | "text"

/** The description's text style: iOS's steps' Title 2, or body (iOS 17/22, Android's Body Large 16/24). */
export type IntroHeaderDescriptionVariant = "title2" | "body"

/** Where an intro header's media stands: in the middle, large, or at the title's start, small. */
export type IntroHeaderMediaAlign = "center" | "start"

export type IntroHeaderProps = {
  /** The step's title: Title 2 bold on iOS (22/28), Headline Small on Android (24/32). Read as a header. */
  title: ReactNode
  /**
   * The size and line of a title the app sets itself (its own display face, a Text of its own in `title`): the title
   * takes them, and the description stands under it by the pair's gap (`titleDescriptionGap`), its words as far under
   * the title's as its own lines are apart, as under EmptyMessage's title told so.
   */
  titleLine?: TextLine
  /** An optional line or two under the title: Title 2 in the secondary label on iOS, Body Large on Android. */
  description?: ReactNode
  /** The description's text style. @default "title2" on iOS, "body" on Android */
  descriptionVariant?: IntroHeaderDescriptionVariant
  /** Optional steps over everything else (a minimal ProgressSteps), `--intro-header-steps-gap` (16) over the rest. */
  steps?: ReactNode
  /**
   * Optional content under the description (a hint, a line of links), as far under it as the description is under the
   * title (`--intro-header-children-gap` where a brand sets it).
   */
  children?: ReactNode
  /**
   * An optional symbol or picture over the title, in the middle on iOS, at the start on Android (`mediaAlign`). A kit
   * icon takes the accent on iOS and the primary on Android, unless it sets its own color; in the middle it is 80 (its
   * drawing about 67) and its box stands `--intro-header-media-gap` over the title (24, the drawing about 31 over the
   * title's line), at the start 40 and `--intro-header-media-gap-android` (16) over it.
   */
  media?: ReactNode
  /**
   * Where the media stands. `center`: in the middle over the title, large, as iOS's steps and Telegram's own intro pages
   * on Android (Two-Step Verification, Passcode Lock) stand their artwork; `start`: at the title's start, small, as
   * Android's setup wizard. @default "center" on iOS, "start" on Android
   */
  mediaAlign?: IntroHeaderMediaAlign
  /**
   * What the title and description line up with. `cells`: the column the content under them stands on, the edge of
   * the fields, cards and buttons (a step with a field or a few rows, as Apple Account or Set Up eSIM); `text`: the text
   * inside the cells, the row inset (20pt, 21dp) in, over a long grouped list (as Health's Choose the Medication Type).
   * @default "cells"
   */
  align?: IntroHeaderAlign
  testID?: string
  style?: StyleProp<ViewStyle>
}

/**
 * The header of a step in a sheet or a setup flow: an optional symbol, the step's title and what it asks, as iOS 27's
 * own steps set them (Apple Account, Add Email Address, Recovery Key, Pair Hearing Device, Set Up eSIM, Health's
 * medication steps). Measured on a 430pt phone: the symbol's drawing about 70pt, in the middle, its bottom about 31pt
 * over the title's line; the title in Title 2 bold and the description in Title 2 in the secondary label right under
 * it, both at the start of the column. The header keeps no space round it: the screen sets it under its bar and the
 * content under it (`usePageMetrics`' `introTop`, `headingTop` and `introEnd`). Android: the setup wizard's header, a
 * 40dp symbol in the primary at the start 16 over a Headline Small title, the description in Body Large 16 under it in
 * onSurfaceVariant. An app's own title (`titleLine`), steps over it and a hint under the description take the same
 * header, each gap a token a brand can set.
 */
export function IntroHeader({
  title,
  titleLine,
  description,
  descriptionVariant,
  steps,
  children,
  media,
  mediaAlign,
  align = "cells",
  testID,
  style,
}: IntroHeaderProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const platformVariant: IntroHeaderDescriptionVariant = android ? "body" : "title2"
  const variant = descriptionVariant ?? platformVariant
  const line = typeStyle(theme.platform, variant)
  // Under the title: the platform's (Android's 16, iOS's Title 2 right under its Title 2) for the header's own pair, the
  // pair's gap for a title of the app's own or another description
  const descriptionGap =
    titleLine != null
      ? titleDescriptionGap(theme, titleLine, line)
      : variant === platformVariant
        ? android
          ? 16
          : 0
        : titleDescriptionGap(theme, typeStyle(theme.platform, "title2"), line)
  const childrenGap = theme.length("--intro-header-children-gap", descriptionGap)
  const centered = (mediaAlign ?? (android ? "start" : "center")) === "center"
  const mediaGap = centered ? theme.length("--intro-header-media-gap", 24) : theme.length("--intro-header-media-gap-android", 16)
  // On the rows' text: Android's list rows keep their text 20 in (List's ANDROID_TEXT_INSET), iOS's the row inset
  const inset = align === "text" ? (android ? 20 : theme.length("--list-row-inset", 20)) : 0
  // The text at the start: React Native turns `left` to the right in a right-to-left layout on a phone, the web keeps
  // it left, so there the side is read from the header's direction
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const start: TextStyle = { textAlign: Platform.OS === "web" && rtl ? "right" : "left" }
  return (
    <View ref={ref} testID={testID} style={[{ paddingHorizontal: inset }, style]}>
      {steps != null ? <View style={{ marginBottom: theme.length("--intro-header-steps-gap", 16) }}>{steps}</View> : null}
      {media != null ? (
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          // A symbol's box keeps about 7 round its drawing at 80: 24 under the box is the drawing's 31 over the title
          style={[styles.media, { alignSelf: centered ? "center" : "flex-start", marginBottom: mediaGap }]}
        >
          <IconDefaultsProvider size={centered ? 80 : 40} color={android ? theme.material.primary : theme.colors.accent}>
            {media}
          </IconDefaultsProvider>
        </View>
      ) : null}
      <Text
        variant="title2"
        weight={android ? "regular" : "bold"}
        accessibilityRole="header"
        style={[start, titleLine != null ? { fontSize: titleLine.fontSize, lineHeight: titleLine.lineHeight } : null]}
      >
        {title}
      </Text>
      {description != null ? (
        <Text variant={variant} color="secondary" style={[start, { marginTop: descriptionGap }]}>
          {description}
        </Text>
      ) : null}
      {children != null ? <View style={{ marginTop: childrenGap }}>{children}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  media: { alignItems: "center", justifyContent: "center" },
})
