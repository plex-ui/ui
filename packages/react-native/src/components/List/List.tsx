import { cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement, type ReactNode, type RefObject } from "react"
import { copied, inertAs } from "../../internal/copied"
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { NO_SHEET_INSET, SheetInsetContext } from "../BottomSheet/context"
import { Pressable } from "../../internal/Pressable"
import CheckMd from "../../icons/plex/CheckMd"
import Disclosure from "../../icons/plex/Disclosure"
import ExclamationMarkCircle from "../../icons/plex/ExclamationMarkCircle"
import DotsHorizontal from "../../icons/plex/DotsHorizontal"
import DotsVertical from "../../icons/plex/DotsVertical"
import ChevronUpDown from "../../icons/plex/ChevronUpDown"
import { describedBy, spaceToggles, useDescription, useHint } from "../../internal/a11y"
import { FieldDescription, FieldRowDescriptionContext } from "../../internal/fieldDescription"
import { FooterLine } from "../../internal/footerLine"
import { useRipple } from "../../internal/ripple"
import { flattenChildren, textOf } from "../../internal/children"
import { Slider, SliderCellContext } from "../Slider/Slider"
import { StackSlotContext, type SectionShape, type SlotEnds, type SlotNode } from "../../internal/stackSlot"
import { cssBox } from "../../internal/cssBox"
import { mirrored, useRTL } from "../../internal/direction"
import { LiftedCopyContext, ListLiftContext, PlainRowsContext, RowActionContext, RowEndContext, RowFrameContext, RowHoldContext, RowStartContext, holdProps, iosRowInset, usePlainRows, type RowEnd, type RowFrame } from "../../internal/row"
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg"
import { accentText, androidGray, controlHighlight, dangerText, divider, oklchFrom, oklchLightness, withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import { DYNAMIC_TYPE_SCALES } from "../../theme/typography"
import type { Theme } from "../../theme/types"
import { AvatarSizeContext } from "../Avatar/Avatar"
import { Button, ListActionContext, buttonColors, buttonMetrics } from "../Button/Button"
import { Checkbox, type CheckboxProps } from "../Checkbox/Checkbox"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { RadioContext, RadioGroup, type RadioGroupContext, type RadioGroupItemProps } from "../RadioGroup/RadioGroup"
import { Switch, SwitchTrack, type SwitchProps } from "../Switch/Switch"
import { Text, TextColorProvider } from "../Text/Text"
import { Menu, hasCheckedItems } from "../Menu/Menu"
import { MaterialExpandMore } from "../Icon/material"
import { stiffSpring } from "../../internal/motion"
import { rowDescriptionGap, titleDescriptionGap } from "../../internal/titleGap"

export type ListProps = {
  children: ReactNode
  /** The title over the section. */
  header?: ReactNode
  /** A line under the title, as the web's FieldGroup `description`: 15/20 in the secondary label on iOS. */
  description?: ReactNode
  /** A note under the section. */
  footer?: ReactNode
  /**
   * An error under the rows: it stands in the footer's place, in the footer's type (iOS 13/16, 8 under the section;
   * Android 14sp), only in the danger color, while it is set, and is announced when it appears.
   */
  error?: ReactNode
  /**
   * At the end of the footer's line: a count (`"80/1500"`, `"3/5"`), on its first line, in the footer's type and the
   * secondary label, as Material's counter at the end of its supporting row. It keeps its place whatever the footer
   * says: the note, the error or a FieldSuccess at the line's start, wrapping before it.
   */
  footerAction?: ReactNode
  /**
   * The canvas the section stands on. `grouped`: the gray grouped canvas of a settings screen, the section in the
   * grouped secondary surface (white in light). `plain`: a plain list, no card, the rows across the canvas (the screen
   * sets such a list at its edges): on iOS on the screen's own background, their text at the screen's margin (16) and
   * their hairlines to its edge, as Mail's and Messages' lists; on Android in the cards' color, the header a 32dp band
   * of the grouped gray. `inset`: a plain canvas with the section as a card in the plain secondary gray
   * (`--field-group-background`), as Health's lists of choices. @default "grouped"
   */
  surface?: "grouped" | "plain" | "inset"
  /**
   * Content at the end of the header, as the web's FieldGroup `action`: a ghost Button there is the list header's text
   * action (iOS: tinted 17/22 text on the title's line with a 44pt target; Android: 14sp Medium in its color). A string,
   * a number or a Text (a count such as "2/3") takes the header's type in the secondary label, on the title's line. With
   * no `header` the action stands alone at the header's end.
   */
  action?: ReactNode
  /**
   * How much the header stands out, as the web's FieldGroup `headerProminence`: `increased` is iOS's prominent list
   * header (20/25 Semibold in the primary label, 10 above the rows), and on Android a 16sp Medium title in the text
   * color in place of the accent's 14sp. @default "standard"
   */
  headerProminence?: "standard" | "increased"
  /**
   * Every row's value starts at one column, 40% into the row (`--field-row-column-width`), as the web's FieldGroup
   * `columns`: a form of typed details. Off, values end at the row's edge.
   */
  columns?: boolean
  "aria-label"?: string
  testID?: string
  style?: StyleProp<ViewStyle>
}

/** What a List tells its rows; null outside a List. */
const ListOptionsContext = createContext<{ columns: boolean } | null>(null)

/** Whether a control stands in a List's rows (a FloatingLabelInput is a row there, a List of its own elsewhere). */
export function useInList() {
  return useContext(ListOptionsContext) != null
}

/** The corners of Android's card of rows. */
const ANDROID_CARD_RADIUS = 16
/**
 * The end of an Android row (where its last thing ends: a switch, a value, a badge) and of its divider, and a message
 * row's start: 20dp in, the mirror of the text line, as iOS keeps one line on each side of a card (the owner's: one
 * vertical in every block, not Telegram's 21 and 22 at the end and its dividers to the card's edge).
 */
const ANDROID_INSET = 20
/**
 * Where an Android settings row's words, a field row's text, a section's header and the divider under a row start:
 * 20dp in from the card's edge, Telegram's TextCell and HeaderCell (`leftPadding`, `padding`).
 */
const ANDROID_TEXT_INSET = 20
/**
 * Android: a row's words 20 past its 24dp symbol, at 64 (Telegram's Power saving screen, LiteModeSettingsActivity's
 * cells; the owner chose it over TextCell's 26, at 70)
 */
const ANDROID_SYMBOL_GAP = 20
// A picture (an avatar, a round icon) on the text line, 20 in, the words 14 past it (Telegram's choice row's gap; its 16 in
// is the owner's one vertical's 20)
const ANDROID_PICTURE_INSET = 20
const ANDROID_PICTURE_GAP = 14
/**
 * A person's row on Android, as Telegram's: `person` its UserCell (58: the 46 picture 6 under the top, the name 16
 * Medium 11 after it and 10 under the top, the status 15 at 32), `member` a group's ManageChatUserCell (64: the picture
 * 8 under the top, the name 17 at 11.5, the status 14 at 34.5); each line a 20 box, as its SimpleTextViews. The picture
 * on the text line, 20 in (Telegram's 13 is the owner's one vertical's 20), so the name stands at 77.
 */
const ANDROID_PERSON = {
  person: { picture: 46, inset: 20, gap: 11, top: 6, bottom: 6, nameTop: 10, name: 16, status: 15, between: 2, foot: 6 },
  member: { picture: 46, inset: 20, gap: 11, top: 8, bottom: 10, nameTop: 11.5, name: 17, status: 14, between: 3, foot: 9.5 },
} as const
/**
 * A row's 13sp description on Android stands as Telegram's value line (TextCheckCell, TextDetailSettingsCell): its
 * lines 15.2 apart (Roboto's own line at 13), its first baseline as a TextView's with its font's padding, its box 0.7
 * taller over its first line than a 15.2 line box.
 */
const ANDROID_DESCRIPTION_LINE = 15.2
const ANDROID_DESCRIPTION_DROP = 0.7

/** A person's picture in a row: iOS 40 (`--list-person-picture`), Android 46 as Telegram's (`--list-person-picture-android`). */
function personPictureOf(theme: Theme) {
  return theme.isAndroid ? theme.length("--list-person-picture-android", ANDROID_PERSON.person.picture) : theme.length("--list-person-picture", 40)
}
/**
 * Where a person's picture stands in its row on iOS: on the row's inset, the line the list's header, its footer and its
 * other rows' words stand on (20 in a card; the owner's one vertical in every block, as Android's person row), where
 * Settings' Family list (iOS 26) stands it 16 from the card's side; 16 over and under it as Family's (the row growing to
 * fit: a one- or two-line row 72), the name 12 past it (the owner's; the plain row's photo keeps UIKit's 10 and 14).
 */
function iosPersonFrame(theme: Theme, rowInset: number) {
  return {
    inset: theme.length("--list-person-picture-inset", rowInset),
    block: theme.length("--list-person-picture-margin-block", 16),
    gap: theme.length("--list-person-picture-gap", 12),
  }
}
/** Telegram's HeaderCell in a card: a 40dp row, its 20dp line of words centered in the box from 7 under its top to its foot. */
const ANDROID_HEADER_ROW = 40
const ANDROID_HEADER_TOP = 7 + (ANDROID_HEADER_ROW - 7 - 20) / 2
const ANDROID_HEADER_FOOT = ANDROID_HEADER_ROW - ANDROID_HEADER_TOP - 20

/**
 * Rows to rows between two sections, as a ListStack spaces them: iOS `--field-group-gap` (35, SwiftUI's Form and the
 * web's stacked FieldGroups), Android `--field-group-gap-android` (12)
 */
const sectionGapOf = (theme: ReturnType<typeof useTheme>) =>
  theme.isAndroid ? theme.length("--field-group-gap-android", 12) : theme.length("--field-group-gap", 35)

/** A line of type: its size and the line it stands on. */
export type ListType = { fontSize: number; lineHeight: number }

/** A row's description type: Android's Telegram value line (13 on 15.2), iOS's `--field-row-description-*` (15 on 20). */
function descriptionTypeOf(theme: Theme): ListType {
  return theme.isAndroid
    ? { fontSize: 13, lineHeight: ANDROID_DESCRIPTION_LINE }
    : { fontSize: theme.length("--field-row-description-font-size", 15), lineHeight: theme.length("--field-row-description-line-height", 20) }
}

/** A person row's status (`layout`): Android's Telegram cells' (UserCell 15, ManageChatUserCell 14, on 20); iOS the row's description. */
function statusTypeOf(theme: Theme): { person: ListType; member: ListType } {
  if (!theme.isAndroid) {
    const description = descriptionTypeOf(theme)
    return { person: description, member: description }
  }
  return { person: { fontSize: ANDROID_PERSON.person.status, lineHeight: 20 }, member: { fontSize: ANDROID_PERSON.member.status, lineHeight: 20 } }
}

/**
 * Where a List's rows start their text inside the card, how round the card is and how far apart two sections stand, for
 * a card built beside a List that must line up with it or a block of the app's own spaced as a section: iOS
 * `--list-row-inset` (20), `--field-group-radius` (26) and `--field-group-gap` (35), Android 20, 16 and
 * `--field-group-gap-android` (12). `sectionGap` is rows to rows; a ListStack takes a header's or a footer's block out of
 * it on iOS and leaves none after a footer on Android. `top` and `headerTop`: where a Form's first section stands under a
 * navigation bar's foot on iOS, its card with no header (17.67) or its header's block (1.33), as ListStack's `start`;
 * on Android 4, Telegram's first card under its bar (9 under the bar's circles), its header inside the card.
 * `descriptionType` and `statusType`: a row's description and a person row's status, for a part set in their words'
 * flow (rings at the words' size).
 */
export function useListMetrics(): {
  rowInset: number
  radius: number
  sectionGap: number
  top: number
  headerTop: number
  personPicture: number
  /** A person row's picture from the card's side and its name from the picture (iOS 16 and 12, Android 20 and 11). */
  personInset: number
  personGap: number
  /**
   * A section's footer's color, its help under the rows: iOS the secondary label, Android Telegram's footer gray
   * (TextInfoPrivacyCell, #808080 by day), for a line of help set in the footer's look (under an error, a teammate's).
   */
  footerColor: string
  /** A row's description type, for a part set in its words' flow. */
  descriptionType: ListType
  /** A person row's status type, by its `layout`. */
  statusType: { person: ListType; member: ListType }
} {
  const theme = useTheme()
  const sectionGap = sectionGapOf(theme)
  // A Form's first card under an Android bar: the page's own first block's (`usePageMetrics().contentTop`)
  const androidTop = theme.length("--page-content-padding-top-android", 4)
  const type = { descriptionType: descriptionTypeOf(theme), statusType: statusTypeOf(theme) }
  return theme.isAndroid
    ? { rowInset: ANDROID_TEXT_INSET, radius: ANDROID_CARD_RADIUS, sectionGap, top: androidTop, headerTop: androidTop, personPicture: personPictureOf(theme), personInset: ANDROID_PERSON.person.inset, personGap: ANDROID_PERSON.person.gap, footerColor: androidGray(theme, "footer"), ...type }
    : { rowInset: theme.length("--list-row-inset", 20), radius: theme.length("--field-group-radius", 26), sectionGap, top: IOS_START.rows, headerTop: IOS_START.header, personPicture: personPictureOf(theme), personInset: iosPersonFrame(theme, theme.length("--list-row-inset", 20)).inset, personGap: iosPersonFrame(theme, 0).gap, footerColor: theme.colors.labelSecondary, ...type }
}

/**
 * Where a Form's first section stands under a navigation bar's foot on iOS (iOS 26 Settings, measured on a 430pt iPhone
 * under a standard bar 54 tall): a section with no header its card 17.67 under it (About), one with a header its header's
 * block 1.33 under it, the card 40.33 (Appearance); a prominent header's block 0.67 lower, as it is between sections
 */
const IOS_START = { rows: 17.67, header: 1.33, prominent: 2 }

/** A row's place in its section, and the radius of the corners it shares with the section's card (none in a plain list). */
type RowPlace = { first: boolean; last: boolean; top: number; bottom: number }
const PlaceContext = createContext<RowPlace>({ first: true, last: true, top: 0, bottom: 0 })

/** What a ListDisclosure tells its own row: the press opens or closes the group, the chevron turns with `turn` (0 to 1). */
type DisclosureRow = { expanded: boolean; toggle: () => void; turn: Animated.Value; accordion: boolean }
const DisclosureRowContext = createContext<DisclosureRow | null>(null)

/** How far a disclosure group's rows stand in from their section's: 20 on iOS (DisclosureGroup's), none on Android. */
const IndentContext = createContext(0)

/** A block in a ListStack that is not a section, spaced as a section with no header and no footer. */
const BLOCK: SectionShape = { header: false, footer: false, prominent: false }

const shapeOf = (props: Pick<ListProps, "header" | "description" | "action" | "footer" | "error" | "footerAction" | "headerProminence">): SectionShape => ({
  header: props.header != null || props.description != null || props.action != null,
  footer: props.footer != null || props.error != null || props.footerAction != null,
  prominent: props.headerProminence === "increased",
})
const sameShape = (a: SectionShape | null, b: SectionShape | null) =>
  a === b || (a != null && b != null && a.header === b.header && a.footer === b.footer && a.prominent === b.prominent)
let slotIds = 0
// The reports of one commit run together (its layout effects), so a slot learns the order its blocks render in now
let reportPass = 0
let passOpen = false
const currentPass = () => {
  if (!passOpen) {
    passOpen = true
    reportPass += 1
    void Promise.resolve().then(() => {
      passOpen = false
    })
  }
  return reportPass
}

/** Tells the ListStack slot around it its ends and its view after every render, so the slot keeps up with where it stands. */
function useStackSlot(ends: SlotEnds | null, host: RefObject<SlotNode | null>) {
  const slot = useContext(StackSlotContext)
  const [id] = useState(() => ++slotIds)
  const latest = useRef(ends)
  // Every commit, not only when the ends change: a block moved before another renders in its new place
  useLayoutEffect(() => {
    latest.current = ends
    slot?.(id, ends, host.current)
  })
  useLayoutEffect(() => (slot == null ? undefined : () => slot(id, null, null)), [slot, id])
  // A block moved without rendering (a memoized List of a reordered child) tells again when its view moves (on the web
  // the stack watches its views for that)
  const relayout = useCallback(() => slot?.(id, latest.current, host.current), [host, id, slot])
  return slot == null ? undefined : relayout
}

/** `Node.DOCUMENT_POSITION_FOLLOWING`: the other node comes after this one. */
const FOLLOWING = 4
type Block = [id: number, ends: SlotEnds, node: SlotNode | null]
type Told = Record<number, Block[]>
/** A slot's blocks in the order their views stand, where the views tell it (React Native 0.74+ and the web). */
const byPlace = (blocks: Block[]) =>
  blocks.length > 1 && blocks.every((entry) => entry[2]?.compareDocumentPosition != null)
    ? blocks.slice().sort((a, b) => ((a[2] as Required<SlotNode>).compareDocumentPosition(b[2] as never) & FOLLOWING ? -1 : 1))
    : null
/**
 * A slot's blocks after one tells its ends, in the order their views stand (React Native 0.74+ and the web place
 * views); without that, in the order they rendered when all of them rendered in one commit.
 */
function placeBlock(old: Told, index: number, id: number, ends: SlotEnds | null, node: SlotNode | null, order: number[]): Told {
  const was = old[index] ?? []
  const at = was.findIndex((entry) => entry[0] === id)
  if (ends == null) return at < 0 ? old : { ...old, [index]: was.filter((entry) => entry[0] !== id) }
  let next = was.slice()
  if (at >= 0) next[at] = [id, ends, node]
  else {
    // A new block goes after the one that rendered just before it, else last
    const before = order[order.indexOf(id) - 1]
    const after = before == null ? -1 : next.findIndex((entry) => entry[0] === before)
    next.splice(after < 0 ? next.length : after + 1, 0, [id, ends, node])
  }
  const placed = byPlace(next)
  if (placed != null) next = placed
  else if (next.length > 1 && next.every((entry) => order.includes(entry[0]))) next.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
  const same =
    at >= 0 &&
    was[at][2] === node &&
    sameShape(was[at][1].first, ends.first) &&
    sameShape(was[at][1].last, ends.last) &&
    next.every((entry, i) => entry[0] === was[i][0])
  return same ? old : { ...old, [index]: next }
}

/** Every slot's blocks put back in the order their views stand, after views moved without their blocks rendering. */
function resort(old: Told): Told {
  let next: Told | null = null
  for (const [key, blocks] of Object.entries(old)) {
    const placed = byPlace(blocks)
    if (placed != null && placed.some((entry, i) => entry[0] !== blocks[i][0])) {
      next ??= { ...old }
      next[Number(key)] = placed
    }
  }
  return next ?? old
}

/**
 * How far a line's baseline stands over the line's bottom: half the leading under the face's box, and its descent.
 * The kit's faces (Inter, SF Pro, Roboto) draw about 1.21 of the size from ascent to descent, 0.24 of it a descent.
 */
const baselineOverBottom = (fontSize: number, lineHeight: number) => (lineHeight - fontSize * 1.21) / 2 + fontSize * 0.24

/**
 * A header's action that is not a Button (a count such as "2/3") takes the header's type, so it stands on the title's
 * line: iOS 17/22 on its last line, Android the header's 15sp on its 40dp row. Its own style still wins; on iOS
 * (`onBaseline`) a Text in a type of its own is lifted onto the title's baseline.
 */
function headerAction(action: ReactNode, type: StyleProp<TextStyle>, color: string, onBaseline = false): ReactNode {
  if (typeof action === "string" || typeof action === "number") {
    return (
      <Text color={color} tabularNums style={type}>
        {action}
      </Text>
    )
  }
  if (isValidElement<{ style?: StyleProp<TextStyle> }>(action) && action.type === Text) {
    // A count in a type of its own (a 15/20 subheadline beside the 17/22 title) is lifted onto the title's baseline,
    // the row still set at its bottoms so the count stays on the title's last line
    const header = StyleSheet.flatten(type) ?? {}
    const own = StyleSheet.flatten([type, action.props.style]) ?? {}
    const lift =
      onBaseline && typeof header.fontSize === "number" && typeof header.lineHeight === "number" && typeof own.fontSize === "number" && typeof own.lineHeight === "number"
        ? baselineOverBottom(header.fontSize, header.lineHeight) - baselineOverBottom(own.fontSize, own.lineHeight)
        : 0
    return cloneElement(action, { style: [type, action.props.style, lift !== 0 ? { marginBottom: lift } : null] })
  }
  return action
}

/**
 * A section of rows. iOS 26: a section of an inset grouped list, as @plexui/ui's FieldGroup on a phone
 * (`--field-group-radius` 26, the grouped secondary surface, rows 20 in from its edges, hairlines between rows from
 * the text's start; the header 17/22 at 590 in the secondary label over its description 15/20, the footer 13/16, an
 * error in its place and type in the danger color). Android: a section of a settings screen: one card of the section's rows,
 * 16dp round, a 1px divider between rows from the text's start to the card's end; the header inside the card, a 40dp
 * row of 14sp Medium in the accent 20 in, centered under its top 7 (Telegram's HeaderCell), an action at its end in 13sp, its
 * description 14sp in the secondary label under it; the footer under the card, 14sp in the secondary label on the rows'
 * words' line, 20 into the card's width (32 from the screen's edge, as the screen insets the card 12), 10 above and 17
 * below (Telegram's TextInfoPrivacyCell),
 * an error the same in the error color. The screen sets the cards 12 from its edges and 12 apart. On a plain canvas
 * Android draws a plain list: the rows across the screen with no card, the header a 32dp band of the grouped gray,
 * the footer on that gray.
 */
export function List({
  children,
  header,
  description,
  footer,
  error,
  footerAction,
  surface = "grouped",
  action,
  headerProminence = "standard",
  columns = false,
  "aria-label": ariaLabel,
  testID,
  style,
}: ListProps) {
  const theme = useTheme()
  // In a sheet a plain list runs out to the sheet's sides, as a screen sets one at its edges: its rows' own inset sets
  // their words in and their lines reach the edge (a teammate's). What it holds frames its own content
  const sheetInset = useContext(SheetInsetContext)
  const edge = surface === "plain" && (sheetInset.start !== 0 || sheetInset.end !== 0) ? { marginStart: -sheetInset.start, marginEnd: -sheetInset.end } : null
  // Native text grows with the system's font size (the web's does not): an Android header's step reads its lines as drawn
  const { fontScale } = useWindowDimensions()
  const textScale = Platform.OS === "web" ? 1 : fontScale
  // In a ListStack the section tells its place its shape, so a List inside a component of the app's own is spaced too
  const shape = shapeOf({ header, description, action, footer, error, footerAction, headerProminence })
  const host = useRef<ComponentRef<typeof View>>(null)
  const relayout = useStackSlot({ first: shape, last: shape }, host as RefObject<SlotNode | null>)
  // A Button among the rows is an action row, as the web's ghost Button in a `[data-row]`; a Slider is a cell of its
  // own, named by the header when it is the only row
  const elements = flattenChildren(children).filter(isValidElement)
  const sliderName = elements.length === 1 ? ariaLabel ?? (textOf(header) || undefined) : undefined
  const rows = elements.map((row) =>
    row.type === Button ? (
      <ActionRow key={row.key ?? undefined}>{row}</ActionRow>
    ) : row.type === Slider ? (
      <SliderRow key={row.key ?? undefined} name={sliderName}>
        {row}
      </SliderRow>
    ) : (
      row
    ),
  )
  const options = useMemo(() => ({ columns }), [columns])
  const increased = headerProminence === "increased"
  // Android's footer on the rows' words' line, as the card's header: 20 into the card's width (32 from the screen's
  // edge); a token for a screen that keeps text at its gutter
  const footerInset = theme.length("--list-android-footer-inset", ANDROID_TEXT_INSET)
  const fill = surface === "grouped" ? theme.colors.groupedSurface : theme.color("--field-group-background", theme.colors.surfaceSecondary)
  // The card's corners: Android's 16dp card (a header or description inside it stands over the first row), iOS's group;
  // a plain list has no card
  const corner = surface === "plain" ? 0 : theme.isAndroid ? ANDROID_CARD_RADIUS : theme.length("--field-group-radius", 26)
  const opensCard = theme.isAndroid ? header == null && description == null : true
  // iOS's plain list tells its rows (and a nested list's rows hear their own list's)
  const plainRows = surface === "plain" && !theme.isAndroid
  const body = rows.map((row, index) => (
    <PlaceContext.Provider
      key={row.key ?? index}
      value={{
        first: index === 0,
        last: index === rows.length - 1,
        top: index === 0 && opensCard ? corner : 0,
        bottom: index === rows.length - 1 ? corner : 0,
      }}
    >
      {row}
    </PlaceContext.Provider>
  ))
  const label = ariaLabel ?? (textOf(header) || undefined)
  // A part of a row drawn over what stands above it (a MentionList's list): the card draws past its corners meanwhile
  const [lifts, setLifts] = useState(0)
  const lift = useCallback((up: boolean) => setLifts((count) => Math.max(0, count + (up ? 1 : -1))), [])
  const unclip = lifts > 0 ? styles.unclipped : null
  if (theme.isAndroid) {
    // A plain list has no card: its rows run across the screen in the cards' color (so a divider shows in dark mode
    // too), and its header is a band of the grouped canvas across them, 14sp Medium in the secondary label 16 in
    const plain = surface === "plain"
    const band = theme.colors.groupedBackground
    return (
      <IndentContext.Provider value={0}><SheetInsetContext.Provider value={NO_SHEET_INSET}>
      <View ref={host} onLayout={relayout} testID={testID} style={edge ? [edge, style] : style}>
        <View style={plain ? { backgroundColor: theme.colors.groupedSurface } : [styles.androidCard, { backgroundColor: fill }, unclip]}>
          {header == null && action == null ? null : plain ? (
            <View style={[styles.androidBand, action != null ? styles.androidBandRow : null, { backgroundColor: band }]}>
              {header != null ? (
                <Text accessibilityRole="header" color={theme.colors.labelSecondary} weight="medium" numberOfLines={1} style={[styles.androidBandText, action != null ? styles.grow : null]}>
                  {header}
                </Text>
              ) : (
                <View style={styles.grow} />
              )}
              {action != null ? <ListActionContext.Provider value="header">{headerAction(action, styles.androidBandText, theme.colors.labelSecondary)}</ListActionContext.Provider> : null}
            </View>
          ) : action != null ? (
            <View style={styles.androidHeaderRow}>
              {header != null ? (
                <Text accessibilityRole="header" color={increased ? theme.colors.text : accentText(theme)} weight="medium" style={[styles.androidHeaderTitle, increased ? styles.androidHeaderIncreased : null]}>
                  {header}
                </Text>
              ) : (
                <View style={styles.grow} />
              )}
              <ListActionContext.Provider value="header">{headerAction(action, styles.androidHeaderActionType, theme.colors.labelSecondary)}</ListActionContext.Provider>
            </View>
          ) : (
            <Text accessibilityRole="header" color={increased ? theme.colors.text : accentText(theme)} weight="medium" style={[styles.androidHeader, increased ? styles.androidHeaderIncreased : null]}>
              {header}
            </Text>
          )}
          {description != null ? (
            <Text
              color={theme.colors.labelSecondary}
              style={[
                styles.androidDescriptionLine,
                plain ? styles.androidDescriptionPlain : header == null ? styles.androidDescriptionAlone : null,
                // Under the header by its padding (6; a plain list's band header centred in its 32 band, 10 more), further
                // only by a step a brand sets (titleDescriptionGap), the lines as large as the system's text draws them
                header != null
                  ? {
                      marginTop: plain
                        ? headerStep(theme, styles.androidBandText, (32 - styles.androidBandText.lineHeight * textScale) / 2 + 10, textScale)
                        : headerStep(theme, increased ? styles.androidHeaderIncreased : styles.androidHeaderTitleType, 6, textScale),
                    }
                  : null,
              ]}
            >
              {description}
            </Text>
          ) : null}
          <View accessibilityRole="list" aria-label={label}>
            <PlainRowsContext.Provider value={false}>
              <ListLiftContext.Provider value={lift}>
                <ListOptionsContext.Provider value={options}>{body}</ListOptionsContext.Provider>
              </ListLiftContext.Provider>
            </PlainRowsContext.Provider>
          </View>
        </View>
        {footerAction != null ? (
          <FooterLine
            said={error ?? footer}
            error={error != null}
            action={footerAction}
            type={styles.androidFooterType}
            color={error != null ? dangerText(theme) : androidGray(theme, "footer")}
            actionColor={androidGray(theme, "footer")}
            style={[styles.androidFooterLayout, { paddingHorizontal: footerInset }, plain ? [styles.androidFooterPlain, { backgroundColor: band }] : null]}
          />
        ) : error != null ? (
          <Text color={dangerText(theme)} accessibilityLiveRegion="polite" style={[styles.androidFooterType, styles.androidFooterLayout, { paddingHorizontal: footerInset }, plain ? [styles.androidFooterPlain, { backgroundColor: band }] : null]}>
            {error}
          </Text>
        ) : footer != null ? (
          <FieldDescription
            color={androidGray(theme, "footer")}
            style={[styles.androidFooterType, styles.androidFooterLayout, { paddingHorizontal: footerInset }, plain ? [styles.androidFooterPlain, { backgroundColor: band }] : null]}
            containerStyle={[styles.androidFooterLayout, { paddingHorizontal: footerInset }, plain ? [styles.androidFooterPlain, { backgroundColor: band }] : null]}
          >
            {footer}
          </FieldDescription>
        ) : null}
      </View>
      </SheetInsetContext.Provider></IndentContext.Provider>
    )
  }
  const inset = iosRowInset(theme, plainRows)
  // A plain list's header and footer at its rows' text, the screen's margin
  const footerSides = cssBox(theme, "--field-group-footer-padding", [8, inset, 6, inset])
  const footerBox = plainRows ? { ...footerSides, left: inset, right: inset } : footerSides
  // The words under the section, and an error in their place: iOS's footnote (13/16); Android's 14, Telegram's
  // TextInfoPrivacyCell
  const footerType = theme.isAndroid
    ? { fontSize: 14, lineHeight: 18 }
    : { fontSize: theme.length("--field-group-footer-font-size", 13), lineHeight: theme.length("--field-group-footer-line-height", 16) }
  const groupTitleType = increased
    ? { fontSize: 20, lineHeight: 25 }
    : { fontSize: theme.length("--field-group-title-font-size", 17), lineHeight: theme.length("--field-group-title-line-height", 22) }
  const groupDescriptionType = { fontSize: theme.length("--field-group-description-font-size", 15), lineHeight: theme.length("--field-group-description-line-height", 20) }
  return (
    // A list starts at its own edge, also one in a sheet opened from a disclosure group's row
    <IndentContext.Provider value={0}><SheetInsetContext.Provider value={NO_SHEET_INSET}>
    <View ref={host} onLayout={relayout} testID={testID} style={edge ? [edge, style] : style}>
      {header != null || description != null || action != null ? (
        <View
          style={{
            // The prominent header: 20/25 Semibold in the primary label, 10 above and below (45 at least), as the kit's
            // Prominent list header
            minHeight: increased ? 45 : theme.length("--field-group-header-min-height", 39),
            justifyContent: "flex-end",
            paddingTop: increased ? 10 : theme.length("--field-group-header-padding-top", 11),
            paddingBottom: increased ? 10 : theme.length("--field-group-header-padding-bottom", 6),
            paddingHorizontal: plainRows ? inset : theme.length("--field-group-title-padding-inline", inset),
          }}
        >
          {header != null || action != null ? (
            <View style={action != null ? styles.iosHeaderRow : null}>
              {header == null ? <View style={styles.grow} /> : null}
              {header == null ? null : <Text
                accessibilityRole="header"
                weight="semibold"
                color={increased ? theme.colors.text : theme.colors.labelSecondary}
                style={[groupTitleType, action != null ? styles.grow : null]}
              >
                {header}
              </Text>}
              {/* On the title's last line, its target reaching over and under the line without making the header taller */}
              {action != null ? (
                <ListActionContext.Provider value="header">
                  {headerAction(
                    action,
                    { fontSize: theme.length("--field-group-title-font-size", 17), lineHeight: theme.length("--field-group-title-line-height", 22) },
                    theme.colors.labelSecondary,
                    true,
                  )}
                </ListActionContext.Provider>
              ) : null}
            </View>
          ) : null}
          {description != null ? (
            <Text
              color={theme.colors.labelSecondary}
              style={[
                groupDescriptionType,
                // As far under the header's words as under its own first line's at least (titleDescriptionGap)
                header != null ? { marginTop: titleDescriptionGap(theme, groupTitleType, groupDescriptionType, 0) } : null,
              ]}
            >
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View
        accessibilityRole="list"
        aria-label={label}
        // A plain list's rows on the screen's own background, no card
        style={plainRows ? null : [styles.iosGroup, { borderRadius: corner, backgroundColor: fill }, unclip]}
      >
        <PlainRowsContext.Provider value={plainRows}>
          <ListLiftContext.Provider value={lift}>
            <ListOptionsContext.Provider value={options}>{body}</ListOptionsContext.Provider>
          </ListLiftContext.Provider>
        </PlainRowsContext.Provider>
      </View>
      {footerAction != null ? (
        // A count at the end of the footer's line, what the section says at its start
        <FooterLine
          said={error ?? footer}
          error={error != null}
          action={footerAction}
          type={footerType}
          color={error != null ? errorColor(theme) : theme.colors.labelSecondary}
          actionColor={theme.colors.labelSecondary}
          style={{ paddingTop: footerBox.top, paddingEnd: footerBox.right, paddingBottom: footerBox.bottom, paddingStart: footerBox.left }}
        />
      ) : error != null || footer != null ? (
        // An error takes the footer's place and type (iOS 13/16, 8 under the section; Android 14), only in the danger color
        <FieldDescription
          color={error != null ? errorColor(theme) : theme.colors.labelSecondary}
          accessibilityLiveRegion={error != null ? "polite" : undefined}
          containerStyle={{ paddingTop: footerBox.top, paddingEnd: footerBox.right, paddingBottom: footerBox.bottom, paddingStart: footerBox.left }}
          style={{
            ...footerType,
            paddingTop: footerBox.top,
            paddingEnd: footerBox.right,
            paddingBottom: footerBox.bottom,
            paddingStart: footerBox.left,
          }}
        >
          {error ?? footer}
        </FieldDescription>
      ) : null}
    </View>
    </SheetInsetContext.Provider></IndentContext.Provider>
  )
}

export type ListDisclosureProps = {
  /** The row's text. */
  label: ReactNode
  /** A line under it, in the secondary label. */
  description?: ReactNode
  /** A symbol or a tile before the text, as a ListItem's. */
  leading?: ReactNode
  /** The fill of the leading tile; the symbol turns white on it. */
  leadingColor?: string
  /** A value at the end, before the chevron. */
  value?: ReactNode
  /** Whether the group is open, when the app holds it (with `onExpandedChange`); else the row holds its own. */
  expanded?: boolean
  /**
   * The chevron on iOS: `disclosure` is DisclosureGroup's, as iOS 27.2 draws it, pointing right in the label's color and
   * a quarter turn down when open; `accordion` points down in the drill-in's tertiary gray and turns a half turn up past
   * the start side, with the rows (as the web's Accordion).
   * Android ends in expand_more either way. @default "disclosure"
   */
  chevron?: "disclosure" | "accordion"
  /** Whether the group starts open, when the row holds its own. @default false */
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  disabled?: boolean
  /** The rows it opens (ListItem), in the same section. */
  children: ReactNode
  accessibilityLabel?: string
  accessibilityHint?: string
  testID?: string
}

/** The springs of a group opening, as each platform runs them (critically damped). */
const disclosureSprings = (android: boolean, accordion: boolean) =>
  android
    ? // Compose's AnimatedVisibility: expandVertically and fadeIn on a spring of stiffness 400 (MediumLow); the icon's
      // half turn on animateFloatAsState's default, 1500 (Medium)
      { height: stiffSpring(400), fade: stiffSpring(400), turn: stiffSpring(1500) }
    : // Measured on iOS 27.2 (DisclosureGroup in a List, filmed): the rows under it move at ω 20, its rows fade in where
      // they stand at ω 22, the chevron turns on SwiftUI's default spring (0.5s, ω 12.6). The accordion's half turn
      // goes with the rows, as the web's Accordion turns its chevron on the content's curve: on ω 12.6 it ended
      // 300ms after them (owner, 28.11: «ускорение вращения немного странное»).
      { height: stiffSpring(400), fade: stiffSpring(484), turn: stiffSpring(accordion ? 400 : 158) }

/**
 * A row of a List that opens more rows under it, in the same section: SwiftUI's DisclosureGroup in a list on iOS,
 * Material 3's expanding list item on Android. The row is a ListItem with a chevron at its end: on iOS the drill-in's
 * glyph and size in the label's color (not the tertiary), a quarter turn down when open; on Android expand_more in
 * onSurfaceVariant, a half turn. Its rows stand 20 further in on iOS, their hairlines with them, as iOS 27.2 draws a
 * group's rows; on Android in line with the section's. They fade in where they stand while the rows under the group
 * move down (iOS 27.2 measured: ω 20, the fade ω 22; Android Compose's expandVertically and fadeIn), at once with
 * reduced motion. A screen reader reads the row as a button and its state as expanded or collapsed (`aria-expanded`
 * on the web).
 */
export function ListDisclosure({ children, expanded: expandedProp, defaultExpanded = false, onExpandedChange, chevron = "disclosure", ...row }: ListDisclosureProps) {
  const theme = useTheme()
  const place = useContext(PlaceContext)
  const indent = useContext(IndentContext)
  const [own, setOwn] = useState(defaultExpanded)
  const expanded = expandedProp ?? own
  const toggle = useCallback(() => {
    if (expandedProp === undefined) setOwn(!expanded)
    onExpandedChange?.(!expanded)
  }, [expanded, expandedProp, onExpandedChange])
  const rows = flattenChildren(children).filter(isValidElement)
  const accordion = chevron === "accordion"
  const springs = disclosureSprings(theme.isAndroid, accordion)
  const web = Platform.OS === "web"
  const [turn] = useState(() => new Animated.Value(expanded ? 1 : 0))
  const [fade] = useState(() => new Animated.Value(expanded ? 1 : 0))
  const [height] = useState(() => new Animated.Value(0))
  // The rows are drawn while open or closing; while the group moves its height is held, else it takes the rows'
  const [shown, setShown] = useState(expanded)
  const [moving, setMoving] = useState(false)
  const measured = useRef(0)
  const pending = useRef(false)
  const run = useCallback(
    (open: boolean, to: number) => {
      Animated.parallel([
        Animated.spring(height, { toValue: to, ...springs.height, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5, useNativeDriver: false }),
        Animated.spring(fade, { toValue: open ? 1 : 0, ...springs.fade, restDisplacementThreshold: 0.005, restSpeedThreshold: 0.005, useNativeDriver: false }),
      ]).start(({ finished }) => {
        if (!finished) return
        setMoving(false)
        if (!open) setShown(false)
      })
    },
    [fade, height, springs.fade, springs.height],
  )
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (theme.reducedMotion) {
      turn.setValue(expanded ? 1 : 0)
      height.stopAnimation()
      fade.setValue(expanded ? 1 : 0)
      pending.current = false
      setMoving(false)
      setShown(expanded)
      return
    }
    Animated.spring(turn, { toValue: expanded ? 1 : 0, ...springs.turn, restDisplacementThreshold: 0.002, restSpeedThreshold: 0.002, useNativeDriver: !web }).start()
    if (expanded) {
      setMoving(true)
      if (shown && !pending.current) run(true, measured.current)
      else {
        // The rows are measured once drawn, then the group opens to them
        height.setValue(0)
        fade.setValue(0)
        pending.current = true
        setShown(true)
      }
    } else {
      pending.current = false
      if (!moving) height.setValue(measured.current)
      setMoving(true)
      run(false, 0)
    }
    // Only a change of `expanded` moves the group
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded])
  const onRowsLayout = (event: LayoutChangeEvent) => {
    measured.current = event.nativeEvent.layout.height
    if (pending.current) {
      pending.current = false
      run(true, measured.current)
    }
  }
  const disclosureRow = useMemo<DisclosureRow>(() => ({ expanded, toggle, turn, accordion }), [accordion, expanded, toggle, turn])
  const headPlace = useMemo<RowPlace>(
    () => ({ first: place.first, last: place.last && !shown, top: place.top, bottom: shown ? 0 : place.bottom }),
    [place.bottom, place.first, place.last, place.top, shown],
  )
  return (
    <>
      <PlaceContext.Provider value={headPlace}>
        <DisclosureRowContext.Provider value={disclosureRow}>
          <ListItem {...row} />
        </DisclosureRowContext.Provider>
      </PlaceContext.Provider>
      {shown ? (
        <Animated.View style={moving ? { height, overflow: "hidden" } : null}>
          <Animated.View onLayout={onRowsLayout} style={{ opacity: fade }}>
            <DisclosureRowContext.Provider value={null}>
              <IndentContext.Provider value={indent + (theme.isAndroid ? 0 : 20)}>
                {rows.map((child, index) => {
                  const end = index === rows.length - 1
                  return (
                    <PlaceContext.Provider key={child.key ?? index} value={{ first: false, last: place.last && end, top: 0, bottom: end ? place.bottom : 0 }}>
                      {child}
                    </PlaceContext.Provider>
                  )
                })}
              </IndentContext.Provider>
            </DisclosureRowContext.Provider>
          </Animated.View>
        </Animated.View>
      ) : null}
    </>
  )
}

/** Android's expand_more at the end of an expanding item: 24, onSurfaceVariant, a half turn when open. */
function ExpandMark({ turn, disabled }: { turn: Animated.Value; disabled: boolean }) {
  const theme = useTheme()
  const color = theme.material.onSurfaceVariant
  return (
    <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }) }] }}>
      <MaterialExpandMore size={24} color={disabled ? withAlpha(color, 0.5) : color} />
    </Animated.View>
  )
}

export type ListStackProps = {
  /** The sections (`List`) and any blocks between them (a note, a button). */
  children: ReactNode
  /** The space between two blocks that are neither of them a section, as the screen's own. @default 0 */
  gap?: number
  /**
   * The room under the last block, as a Form ends (iOS 27.2 measured: 20 under the rows, none past a footer, whose
   * block takes it; Android 16), over the home indicator or the system's bar (`true`: iOS 20 + the inset, Android at
   * least 16 over it). `"room"` keeps the room alone, for a screen that already stands its content over the inset (a
   * scroll view or a floating action that pads it). Off for a stack that is not the screen's end, such as one inside
   * another ListStack. @default true
   */
  end?: boolean | "room"
  /**
   * The room over the first block, as a Form starts under a navigation bar (iOS 26 Settings measured): a section with no
   * header (or a block that is not a section) its card 17.67 under the bar's foot, a header's block 1.33 under it (its
   * card 40.33), a prominent header's 2. Android adds none. For a stack that stands right under a bar; off where the
   * screen spaces its top itself. @default false
   */
  start?: boolean
  /**
   * The stack takes the room its parent leaves it (a sheet's content at a detent, a screen's), and its last block the
   * room under the blocks before it: an EmptyMessage there centers in the room under a search field, as iOS's
   * ContentUnavailableView.search and Telegram's empty search. @default false
   */
  fill?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * Sections one under another, as SwiftUI's Form and the web's stacked FieldGroups space them: on iOS 35 rows to rows,
 * less what a footer's block (17.33) and a header's (18.67, a prominent one 18, after a footer 11.33) take; on Android
 * 12 apart, none after a footer. A header counts with its description or its action alone (a Select all over the rows).
 * Each List tells the stack its shape, so a List inside a component of the app's own is spaced as a direct one (a
 * child holding several Lists takes its first's header and its last's footer, in the order they render; space them
 * inside it with a ListStack of their own and `end={false}`, which tells the outer stack its ends).
 * A block that is not a section (a note, a button, a picture) beside a section is spaced as a section with no header
 * and no footer, as a Form sets a view outside a Section in a section of its own (iOS 27.2: 35 from its neighbors);
 * two such blocks keep `gap`. The stack ends with the room of a Form (`end`).
 */
export function ListStack({ children, gap = 0, end = true, start = false, fill = false, style, testID }: ListStackProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const items = flattenChildren(children)
  // Each child's blocks as they told their ends (in the order they render in), else a List child as its props say
  const [told, setTold] = useState<Told>({})
  // Each child's place, to tell a section in it from one that only shares its context (a list an app's own Modal holds)
  const places = useRef<Array<SlotNode | null>>([])
  // Stable, so a re-render keeps each place set while the sections in it report (an inline ref is unset and set again)
  const placeRefs = useMemo(
    () =>
      items.map((_, index) => (node: SlotNode | null) => {
        places.current[index] = node
      }),
    // A place per child's place
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items.length],
  )
  const slots = useMemo(
    () =>
      items.map((_, index) => {
        // The blocks that told their ends in this commit, in the order they rendered
        let pass = -1
        let order: number[] = []
        return (id: number, told: SlotEnds | null, node: SlotNode | null) => {
          const place = places.current[index]
          const ends = told != null && node != null && place?.contains != null && !place.contains(node as never) ? null : told
          if (ends != null) {
            const now = currentPass()
            if (now !== pass || order.includes(id)) {
              pass = now
              order = []
            }
            order.push(id)
          }
          const rendered = order.slice()
          setTold((old) => placeBlock(old, index, id, ends, node, rendered))
        }
      }),
    // A slot per child's place
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items.length],
  )
  // A section that told its slot before the places were set (the stack's first commit) and stands outside its place,
  // in an app's own Modal, leaves the slot once they are
  useLayoutEffect(() => {
    const outside = new Set<number>()
    for (const [key, blocks] of Object.entries(told)) {
      const place = places.current[Number(key)]
      if (place?.contains == null) continue
      for (const block of blocks) if (block[2] != null && !place.contains(block[2] as never)) outside.add(block[0])
    }
    if (outside.size > 0) setTold((old) => Object.fromEntries(Object.entries(old).map(([key, blocks]) => [key, blocks.filter((block) => !outside.has(block[0]))])))
  }, [told])
  // A child's first and last sections: the space over it takes the first's header, the space under it the last's footer
  const ends = (index: number): SlotEnds | null => {
    const blocks = told[index]
    if (blocks != null && blocks.length > 0) return { first: blocks[0][1].first, last: blocks[blocks.length - 1][1].last }
    const node = items[index]
    if (isValidElement(node) && node.type === List) {
      const shape = shapeOf(node.props as ListProps)
      return { first: shape, last: shape }
    }
    return null
  }
  const space = (before: SectionShape | null, after: SectionShape | null) => {
    if (before == null && after == null) return gap
    // A block beside a section: a section of its own, with no header and no footer
    before ??= BLOCK
    after ??= BLOCK
    // Rows to rows, a brand's where it sets `--field-group-gap` (`--field-group-gap-android`), as the web's groups read it
    const rows = sectionGapOf(theme)
    if (theme.isAndroid) return before.footer ? 0 : rows
    return rows - (before.footer ? 17.33 : 0) - (after.header ? (after.prominent ? 18 : before.footer ? 11.33 : 18.67) : 0)
  }
  // A stack inside another's child tells the outer stack its own ends (`end={false}` leaves the room under it to the outer one)
  const head = items.length > 0 ? (ends(0)?.first ?? null) : null
  const last = items.length > 0 ? (ends(items.length - 1)?.last ?? null) : null
  const host = useRef<ComponentRef<typeof View>>(null)
  const relayout = useStackSlot(head == null && last == null ? null : { first: head, last }, host as RefObject<SlotNode | null>)
  // On the web a block moved without rendering is seen in the views (native tells it by its layout): the slots sort again
  useEffect(() => {
    const Observer = (globalThis as { MutationObserver?: new (callback: () => void) => { observe: (node: unknown, options: object) => void; disconnect: () => void } })
      .MutationObserver
    if (Platform.OS !== "web" || Observer == null || host.current == null) return
    const observer = new Observer(() => setTold(resort))
    observer.observe(host.current, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])
  // A Form's end (iOS 27.2: 20 from the last rows to the content's end, a footer's block in it; Android 16), over the
  // inset unless the screen stands it already
  const room = items.length === 0 ? 0 : theme.isAndroid ? 16 : last?.footer ? 0 : 20
  const bottom = !end ? 0 : end === "room" ? room : theme.isAndroid ? Math.max(room, insets.bottom) : room + insets.bottom
  // A Form's start under a bar (`start`): by the first section's header, a block that is not a section as one with none
  const top = !start || items.length === 0 ? 0 : theme.isAndroid ? theme.length("--page-content-padding-top-android", 4) : head?.header ? (head.prominent ? IOS_START.prominent : IOS_START.header) : IOS_START.rows
  return (
    // Set only when it is some, so a padding of the app's own (`padding` in `style`) keeps the top without `start`
    <View ref={host} onLayout={relayout} style={[{ paddingBottom: bottom }, top > 0 ? { paddingTop: top } : null, fill ? styles.stackFill : null, style]} testID={testID}>
      {items.map((child, index) => (
        <View
          key={isValidElement(child) && child.key != null ? child.key : index}
          ref={placeRefs[index] as never}
          style={[index > 0 ? { marginTop: space(ends(index - 1)?.last ?? null, ends(index)?.first ?? null) } : null, fill && index === items.length - 1 ? styles.stackFill : null]}
        >
          <StackSlotContext.Provider value={slots[index]}>{child}</StackSlotContext.Provider>
        </View>
      ))}
    </View>
  )
}

export type ListItemProps = {
  /** The row's text, as @plexui/ui's NavigationRow `label`. */
  label: ReactNode
  description?: ReactNode
  /**
   * A symbol at the start, plain or in a tile of `leadingColor` (the Settings look). Or, inside a RadioGroup, an
   * option with no text of its own: the row is a choice with its mark first (a language list), and its press chooses it.
   */
  leading?: ReactNode
  /**
   * The fill of the leading tile; the symbol turns white on it. On Android the tile runs from a lighter tone of it at
   * its top down to the color itself, as Telegram's settings tiles.
   */
  leadingColor?: string
  /**
   * The leading picture's size when it is not a symbol (a 40 photo, a 32 avatar): the row takes its height from the
   * first frame. Without it the row reads the picture's size before its first frame where the element can tell it (the
   * web, React Native's new architecture), else on layout.
   */
  leadingSize?: number
  /** A value at the end, in the secondary label on iOS (`Wi-Fi … Home`) and the accent on Android. */
  value?: ReactNode
  /**
   * The value's color, and a select's at the row's end: `secondary`, the secondary label, as iOS draws it; `accent`, as
   * an Android value row draws it. @default "secondary" on iOS, "accent" on Android
   */
  valueColor?: "secondary" | "accent"
  /**
   * Where the value stands: at the `end` of the row, `below` the label at the full width of the text, or `auto`: at
   * the end while the label and the value fit beside each other on one line, otherwise below (as Calendar sets a long
   * value; the web's NavigationRow). Below the label it is in the secondary label, before the description; on Android
   * it is the 13sp gray second line of a detail row. The chosen labels of a Select at the row's end
   * (`valueDisplay="labels"`) are the row's value, placed `auto` unless the row sets a placement, the select keeping its
   * mark at the row's end. @default "end"
   */
  valuePlacement?: "end" | "below" | "auto"
  /**
   * A small mark that belongs to the value, after it at the row's end (a plan's badge, a lock): 6 after the value on
   * Android, as Telegram sets a cell's lock after its words (`TextCell`'s drawable padding), where a control at the
   * end keeps Material's 16; on iOS the row's 8, as anything after the value. Without a value at the end it stands
   * where the value would.
   */
  valueMark?: ReactNode
  /**
   * A control at the end: a Badge, a Checkbox, an Input (on iOS a field fills the room after the label, its text at the
   * row's end, as the web's form row). For a switch give `checked` and `onCheckedChange` instead. A Switch or a
   * Checkbox here, in a row without `onPress`, toggles on a press anywhere on the row, as the web's phone rows; the
   * control stays the one element for a screen reader, named by the label when it has no name of its own.
   */
  trailing?: ReactNode
  /**
   * A button of the row's own at its end, after `trailing`, beside the row's press: the App Store's Get at the end of an
   * app's row, a Follow at the end of a person's. It keeps its own press, and a screen reader reaches it as an element of
   * its own after the row's (the row is then a button of the rest, named by its label and value, its description its
   * hint); the web keeps the two buttons apart, the row's not around the action's. Give it a Button or an IconButton.
   */
  action?: ReactNode
  /**
   * A row of a list to pick one from (countries with their codes, a sound): `true` draws the check at its end (the
   * accent's checkmark), `false` keeps the check's room, so the values of every row stand in one column and a pick
   * moves no text. Read as selected. Leave `trailing` out.
   */
  selected?: boolean
  /**
   * An error under the row, as the web's FieldError in a form row: on iOS a line of its own across the row, 4 under the
   * label, 15/20 in the danger color after a 16pt exclamation mark; on Android under the label, 13sp in the error color.
   * It is announced when it appears.
   */
  error?: ReactNode
  /**
   * Makes the row a switch row: a switch at its end, and the whole row the switch, one stop for a screen reader that
   * toggles on a press anywhere (Settings' SwitchPreference; the web's label of a Switch).
   */
  checked?: boolean
  /** The switch row's state when it holds its own. */
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  /**
   * Makes the row one of a list to pick several from, as a list in edit mode: on iOS the selection circle (the 22
   * Checkbox) leads the row at its inset and the row's content moves 40.67 in after it, as iOS 27.2's List in edit mode
   * moves its text (from 36 to 76.67 off the screen's edge), so a 40 picture stands 18.67 after the circle; on Android
   * the Checkbox stands at the row's end (leading a row with no `leading`), as before. The whole row toggles it (an
   * `onPress` or a `menu` of the row gives way to it; a `disabled` row's box is disabled), and the circle is the row's
   * one element for a screen reader: a checkbox
   * named by the label, checked while the row is selected. `checked` with `onCheckedChange` holds the state in the
   * app, `defaultChecked` lets the row hold its own.
   */
  selection?: { checked?: boolean; defaultChecked?: boolean; onCheckedChange?: (checked: boolean) => void }
  /**
   * A menu the row opens: a `Menu.Content` with its items. The row is the menu's one button (a press anywhere opens
   * it), and its end draws More as a mark, not a second button: iOS's ellipsis, Android's vertical dots, in a
   * secondary ghost IconButton's box and color. On iOS a menu of actions lifts the row over the dimmed, blurred screen
   * on a card of its own, as iOS's context menu over a row (Phone's recents, Files), the menu 16 under it or over it near
   * the screen's end, with no title. The lifted copy is drawn from the row's props: a control in the row that keeps its
   * own state shows the state it was written with, so hold it in the app's state for the copy to match. On Android the
   * menu stands under the row at its end, the screen dimmed around the row. A `trailing` takes the More's place.
   * A menu of options (items with `checked`) is a picker, as a Select at the row's end: iOS draws the menu picker's
   * chevrons (`chevron.up.chevron.down`) after the row's `value`, Android the value alone, in the accent.
   */
  menu?: ReactElement
  /** Whether the row's menu shows, when the app holds it (with `onMenuOpenChange`); else the row holds its own. */
  menuOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
  /** The chevron of a row that opens a page. @default true when the row has `onPress`, no `trailing` and is not `destructive` */
  disclosure?: boolean
  onPress?: () => void
  /** A touch and hold on the row (half a second): a ContextMenu around the row sets it. */
  onLongPress?: () => void
  /**
   * The name a screen reader gives the hold's action ("Show meaning"), or it reads the bare action. A control at the
   * row's end that takes the row's focus (a checkbox, a switch, a choice) carries the action and holds for the row.
   */
  longPressLabel?: string
  disabled?: boolean
  /** A row in red, as a destructive action row. */
  destructive?: boolean
  /**
   * `message`: a message's row, as a thread lists them (a design tool's comments, Mail): the writer's name (`label`)
   * semibold with when (`value`) after it in the secondary label, the words (`description`) at full length in the
   * primary label under them, `footer` under the words. The picture (`leading`) and what ends the row (`trailing`,
   * `action`, the `menu`'s More, which stands after a `trailing` here) keep to the head's line, so a long message leaves
   * them at its top. `person` and `member`: a person's row (a contact, a chat's members), the picture's size the
   * platform's (`useListMetrics().personPicture`), given to an Avatar in `leading` with no size of its own and taken as
   * `leadingSize`: on iOS a 40 picture on the row's inset, the line the list's header and footer stand on (the owner's
   * one vertical), with 16 over and under it and the name 12 past it, so a one- or two-line row is 72 (`--list-person-picture-inset`,
   * `--list-person-picture-margin-block`, `--list-person-picture-gap`); on Android as Telegram's, `person` its UserCell
   * (58 tall, the 46 picture 20 in, the name 16 77 in over a 15 status), `member` a group's ManageChatUserCell
   * (64 tall, the name 17 over a 14 status); the name in the rows' Regular, as iOS's (Telegram sets it Medium). @default "row"
   */
  layout?: "row" | "message" | "person" | "member"
  /**
   * Where a lone checkbox (no words of its own) at a row's end stands on Android: `auto` leads the row with it, as
   * Android's multi-select rows; `end` keeps it at the end, as a radio and as iOS's, so a list's choices mark in one
   * place (the owner's). iOS keeps it at the end either way. @default "auto"
   */
  controlPlacement?: "auto" | "end"
  /** Under a message row's words: the message's reactions (a ReactionChip.Group), its pictures. */
  footer?: ReactNode
  /**
   * Something new for the reader, as Mail marks an unread message: on iOS a dot in the accent in the row's leading
   * margin, on its first line (Apple Mail's); on Android the label semibold with a dot at the row's end (Gmail's). A
   * screen reader hears `unreadLabel` before the row's name.
   */
  unread?: boolean
  /** What a screen reader hears before an unread row's name. @default "Unread" */
  unreadLabel?: string
  accessibilityLabel?: string
  /** What a press does, read after the name ("Edit date of birth"): on the row, or on the control that takes its focus. */
  accessibilityHint?: string
  testID?: string
}

/**
 * A row of a List: the label (17/22, `--field-row-*`: 52 tall, 62 with a description, 12 above and below the text at
 * least) with a description, a leading symbol, a value (wrapping within 60% of the row, or under the label: `valuePlacement`) or a control, and the chevron
 * of a drill-in (`Disclosure`, in the tertiary label, turned over right to left). A row with `checked` is a switch
 * row. On Android a row of a settings screen: 50dp tall at least (64 with a description, its text 12 from the row's
 * top and bottom), the label 16sp, the description 13sp in the secondary label under it, the value 16sp in the accent
 * at the end, 14 from it, no chevron (Telegram's TextCell); the text 20 in, or 64 after a 24dp symbol at 20, or 65
 * after a 28dp tile of `leadingColor` at 18 with a 24dp symbol (the tile's corners 10, a lighter tone of the color at its
 * top running down to it, a lit 1dp rim at night: Telegram's settings tile), or 64 after a RadioGroup
 * option's 20dp ring at 22; a lone Checkbox at the end of a row with no `leading` leads it instead, its 20dp circle 22
 * in (a multi-select list); a 1px divider from the text's start to the card's end, none under a row on a tile (Telegram's
 * settings menu draws none between its tiled rows).
 */
export function ListItem(props: ListItemProps) {
  const {
  label,
  description,
  leading,
  leadingColor,
  leadingSize,
  value,
  valuePlacement: placement,
  valueColor,
  valueMark,
  trailing: trailingProp,
  action,
  selected,
  error,
  checked: checkedProp,
  defaultChecked,
  onCheckedChange,
  selection,
  disclosure,
  menu: menuProp,
  menuOpen,
  onMenuOpenChange,
  onPress: onPressProp,
  onLongPress,
  longPressLabel,
  disabled = false,
  destructive = false,
  layout = "row",
  controlPlacement = "auto",
  footer,
  unread: fresh = false,
  unreadLabel = "Unread",
  accessibilityLabel,
  accessibilityHint,
  testID,
  } = props
  const theme = useTheme()
  // A row to pick several from: its Checkbox is the row's control, at its start on iOS and at its end on Android, and
  // the row's press is the toggle, over a press or a menu of the row's own; a disabled row's box is disabled too
  const selectionBox =
    selection == null ? null : (
      <Checkbox checked={selection.checked} defaultChecked={selection.defaultChecked} onCheckedChange={selection.onCheckedChange} disabled={disabled} />
    )
  const leadSelection = selectionBox != null && !theme.isAndroid
  const onPress = selectionBox != null ? undefined : onPressProp
  const menu = selectionBox != null ? undefined : menuProp
  const place = useContext(PlaceContext)
  const { top, bottom } = place
  // A context menu's lifted copy of the row: its card as tall as the copy, no separator across it
  const lifted = useContext(LiftedCopyContext)
  useLayoutEffect(() => {
    if (!lifted) return
    lifted(true)
    return () => lifted(false)
  }, [lifted])
  const last = place.last || lifted != null
  // The row of a ListDisclosure opens and closes its group, and says so to a screen reader as its state
  const disclosureRow = useContext(DisclosureRowContext)
  const indent = useContext(IndentContext)
  // A menu opened from the row finds the row (Android lights it over the dim of the screen)
  const frameNode = useRef<unknown>(null)
  const frame = useMemo<RowFrame>(() => ({ node: frameNode, radius: { top, bottom } }), [top, bottom])
  // A row's menu: the row opens it, its More (or `trailing`) is where it stands
  const [ownMenu, setOwnMenu] = useState(false)
  const menuShown = menuOpen ?? ownMenu
  const showMenu = (next: boolean) => {
    if (menuOpen === undefined) setOwnMenu(next)
    onMenuOpenChange?.(next)
  }
  // A menu of options is a picker, marked as a Select at the row's end; a menu of actions draws More
  const message = layout === "message"
  // A person's row (`person`, `member`): the picture's size is the platform's, given to an Avatar with none of its own
  const person = layout === "person" || layout === "member" ? layout : null
  const personPicture = personPictureOf(theme)
  const pictureSize = leadingSize ?? (person && leading != null ? personPicture : undefined)
  const picker = menu != null && hasCheckedItems((menu.props as { children?: ReactNode }).children)
  const more = menu == null ? null : picker ? <PickerMark disabled={disabled} /> : <MoreMark disabled={disabled} slot={theme.isAndroid && !message} />
  // A message row's own `trailing` (its pictures), measured: centred on the head's line, what overhangs the line is
  // room the words under it keep clear of
  const [trailingHeight, setTrailingHeight] = useState(0)
  const measureEnd = (event: LayoutChangeEvent) => setTrailingHeight(event.nativeEvent.layout.height)
  // A control there stays itself, so the row still finds it (its press toggles it, its label names it): it is measured
  // where it is drawn, once found
  const endIsControl = isValidElement(trailingProp) && (trailingProp.type === Switch || trailingProp.type === Checkbox || trailingProp.type === RadioGroup.Item)
  const messageTrailing = message && trailingProp != null && !endIsControl ? <View onLayout={measureEnd}>{trailingProp}</View> : trailingProp
  // A message row's More stands after its `trailing` (the message's pictures); elsewhere a `trailing` takes its place
  const trailingOwn =
    message && trailingProp != null && more != null ? (
      <View style={[styles.pair, { gap: theme.isAndroid ? 16 : theme.length("--field-row-disclosure-gap", 8) }]}>
        {messageTrailing}
        {more}
      </View>
    ) : (
      ((selectionBox != null && theme.isAndroid ? selectionBox : messageTrailing) ?? more ?? (selected === undefined ? undefined : <CheckSlot selected={selected} />))
    )
  // iOS: a menu of actions lifts the row over the dim, as iOS's context menu over a row (Phone's recents, Files; a
  // teammate's, the owner's). Its copy is the row drawn again from its props, its end as it was (the menu's More drawn
  // as the row's own mark, not as a trailing of the app's, so a message's lines stand as they stood), its parts without
  // their refs and no field focused, its menu shut; inert, out of the pointer's, the keyboard's and the screen reader's
  // way (Codex on 0.190.0). The row hides under it while it is lifted
  const [liftedOut, setLiftedOut] = useState(false)
  const preview =
    menu != null && !picker && !theme.isAndroid && lifted == null ? (
      <View ref={INERT} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ListItem {...(copiedProps(props) as ListItemProps)} menuOpen={false} onMenuOpenChange={undefined} onPress={undefined} onLongPress={undefined} testID={undefined} />
      </View>
    ) : undefined
  const rowFrame = preview != null ? { ...frame, preview, setLifted: setLiftedOut } : frame
  const trailing =
    menu != null ? (
      <Menu open={menuShown} onOpenChange={showMenu}>
        <Menu.Anchor>{trailingOwn}</Menu.Anchor>
        {menu}
      </Menu>
    ) : (
      trailingOwn
    )
  const switchRow = checkedProp !== undefined || defaultChecked !== undefined || onCheckedChange !== undefined
  const [own, setOwn] = useState(defaultChecked ?? false)
  const checked = checkedProp ?? own
  const toggle = () => {
    if (disabled) return
    if (checkedProp === undefined) setOwn(!checked)
    onCheckedChange?.(!checked)
  }
  // A Switch, a Checkbox or a RadioGroup option at the end of a row with no press of its own: a press anywhere on the
  // row toggles or chooses it, as Android's switch, checkbox and radio rows and the web's phone rows. The
  // row holds the state of a control that would hold its own, so the row's press and the control's change the same
  // state; an option's state is its group's
  const radios = useContext(RadioContext)
  const atEnd = !switchRow && !onPress ? rowControl(leadSelection ? selectionBox : trailing, radios != null) : null
  // An option may lead the row instead, its mark first
  const atStart =
    !switchRow && !onPress && !atEnd && radios != null && isValidElement(leading) && leading.type === RadioGroup.Item
      ? { kind: "radio" as const, element: leading as ReactElement<RadioGroupItemProps> }
      : null
  // Android's multi-select row: a lone checkbox (no text of its own) at the end of a row with no symbol leads the row,
  // unless the row keeps it at the end (`controlPlacement`)
  const checkLeads =
    theme.isAndroid && controlPlacement !== "end" && atEnd?.kind === "checkbox" && leading == null && atEnd.element.props.label == null && atEnd.element.props.description == null
  const found = atEnd ?? atStart
  const [controlOwn, setControlOwn] = useState<boolean | "indeterminate">(() => (found && found.kind !== "radio" ? (found.element.props.defaultChecked ?? false) : false))
  const rowName = textOf(label) || undefined
  // An unread row whose control takes its focus (a selection circle, a switch or a checkbox at its end) says so there
  const unreadFirst = fresh ? unreadLabel : undefined
  const control = !found
    ? null
    : found.kind === "radio"
      ? radioControl(found.element, radios!, disabled, rowName, unreadFirst)
      : endControl(found, controlOwn, setControlOwn, disabled, rowName, unreadFirst)
  // A control at the end that opens from the row (`RowEnd.press`) gets the row's press, as it gets a toggle's; it stays
  // the one element for a screen reader and the keyboard
  const [endPress, setEndPress] = useState<(() => void) | null>(null)
  // Once a control has handed the row its press the row stays a pressable frame, so taking the press back (a select
  // disabled) does not swap the frame and remount the row's contents with their state
  const [endHands, setEndHands] = useState(false)
  const handPress = useCallback((open: (() => void) | null) => {
    setEndPress(() => open)
    if (open != null) setEndHands(true)
  }, [])
  const handed = !switchRow && !onPress && !control && !disabled ? endPress : null
  // A row with no value of its own takes the chosen labels of a select at its end as its value, placed `auto` unless
  // the row says otherwise: beside the label while they fit, else under it (a row set to `end` leaves them to the select)
  const [endValue, setEndValue] = useState<string | null>(null)
  const takesValue = placement !== "end" && value == null
  const handValue = takesValue ? setEndValue : undefined
  const rowValue = value ?? (takesValue && endValue != null ? endValue : undefined)
  const valuePlacement = placement ?? (rowValue != null && value == null ? "auto" : "end")
  const menuPress = menu != null && !disabled ? () => showMenu(!menuShown) : undefined
  const press = disclosureRow != null ? disclosureRow.toggle : switchRow ? toggle : (menuPress ?? onPress ?? control?.toggle ?? handed ?? undefined)
  const hinted = useHint(accessibilityHint)
  // On the web the hint is an unseen text the row's element, or the control that takes its focus, is described by
  const hintNode = hinted.id != null ? <Text nativeID={hinted.id} style={styles.unseen}>{accessibilityHint}</Text> : null
  const endOwnsFocus = control != null || handed != null || (endHands && press == null)
  // A row with a button of its own at its end (`action`) is two elements: the row's, a clear layer over the row under
  // its content, and the action's. The pressable frame is neither, so it is not a button around a button
  // A message row with something under its words (reactions a screen reader reaches one by one) is apart the same way
  const apart = (action != null || (message && footer != null)) && !switchRow && !endOwnsFocus && (press != null || onLongPress != null)
  // The hint goes to the control at the end only when it takes the row's focus: a switch of its own beside a row that
  // opens a page keeps to its own words
  const controlHint = endOwnsFocus ? accessibilityHint : undefined
  const rowAction = useMemo(
    () => (onLongPress == null && controlHint == null ? null : { run: disabled ? undefined : onLongPress, label: longPressLabel, hint: controlHint, hintId: hinted.id }),
    [controlHint, disabled, hinted.id, longPressLabel, onLongPress],
  )
  // A destructive row is an action, not a page (Settings' Sign Out has no chevron)
  const chevron = disclosureRow == null && (disclosure ?? (!!onPress && !switchRow && trailing == null && action == null && !destructive))
  const ownName = accessibilityLabel ?? ([textOf(label), textOf(value)].filter(Boolean).join(", ") || undefined)
  const name = fresh && ownName != null ? `${unreadLabel}, ${ownName}` : ownName
  // A pressable row reads its description after its name, as a hint (a row that toggles its control is no element)
  const described = useDescription(press && !endOwnsFocus ? description : undefined)
  const nativeRipple = theme.isAndroid && Platform.OS === "android"
  // iOS lights a held choice row, not a switch row, as the web's phone rows
  const lit = !switchRow && control?.kind !== "switch"
  const plainRows = usePlainRows()
  const row = message
    ? messageRow(theme, last, indent, plainRows)
    : theme.isAndroid
      ? styles.androidRow
      : iosRow(theme, last, description != null || error != null, indent, plainRows)
  // A finger on the control at the end holds the row, as one on the row's text does
  const [held, setHeld] = useState(false)
  // Android's press is the list selector's ripple from the touch point, clipped to the row (and the card's corners):
  // the platform's on a device; drawn here on the web, and for a row held through the control at its end
  const ripple = useRipple(controlHighlight(theme.scheme), theme.isAndroid, theme.reducedMotion)
  const hold = (next: boolean, event?: GestureResponderEvent) => {
    setHeld(next)
    if (!theme.isAndroid) return
    if (next) ripple.start(event)
    else ripple.end()
  }
  const content = (pressed: boolean) => {
    // The row's switch is drawn only: the row is the control
    const track = <SwitchTrack checked={checked} disabled={disabled} pressed={pressed} />
    const ownEnd = control?.node ?? trailing
    // A message row's control at its end, measured as its pictures are: a taller one (a box with its own label and
    // description) keeps the words under the head clear of it
    const shownEnd = message && endIsControl && ownEnd != null ? <View onLayout={measureEnd}>{ownEnd}</View> : ownEnd
    const end = !switchRow ? (
      atStart || leadSelection ? trailing : checkLeads ? null : shownEnd
    ) : trailing != null ? (
      <View style={[styles.pair, { gap: theme.isAndroid ? 16 : theme.length("--field-row-disclosure-gap", 8) }]}>
        {trailing}
        {track}
      </View>
    ) : (
      track
    )
    const start =
      (atStart || checkLeads) && control ? (
        <RowStartContext.Provider value>{control.node}</RowStartContext.Provider>
      ) : person && leading != null ? (
        <AvatarSizeContext.Provider value={personPicture}>{leading}</AvatarSizeContext.Provider>
      ) : (
        leading
      )
    // The row's own button after what ends it
    const ends = action == null ? end : end == null ? action : (
      <View style={[styles.pair, { gap: theme.isAndroid ? 16 : theme.length("--field-row-disclosure-gap", 8) }]}>
        {end}
        {action}
      </View>
    )
    // Android's expanding item ends in expand_more, a half turn open
    const androidOwnEnd = disclosureRow != null && theme.isAndroid ? <ExpandMark turn={disclosureRow.turn} disabled={disabled} /> : ends
    // Android's unread row: Gmail's dot at its end, before what ends it
    const androidEnd =
      fresh && theme.isAndroid ? (
        androidOwnEnd == null ? (
          <UnreadDot />
        ) : (
          <View style={[styles.pair, { gap: 16 }]}>
            <UnreadDot />
            {androidOwnEnd}
          </View>
        )
      ) : (
        androidOwnEnd
      )
    const startColor = atStart || checkLeads ? undefined : leadingColor
    // iOS's selection circle, before the row's own picture
    const mark = leadSelection && control ? <RowStartContext.Provider value>{control.node}</RowStartContext.Provider> : undefined
    if (message)
      return (
        <RowFrameContext.Provider value={rowFrame}>
          <MessageContent theme={theme} label={label} value={rowValue} description={description} descriptionId={described.id} mark={mark} leading={start} end={theme.isAndroid ? androidEnd : ends} endHeight={trailingProp != null ? trailingHeight : 0} footer={footer} last={last} quiet={apart} disabled={disabled} fresh={fresh} indent={indent} />
        </RowFrameContext.Provider>
      )
    return (
      <RowFrameContext.Provider value={rowFrame}>
        {theme.isAndroid ? (
          <AndroidContent fresh={fresh} handPress={handPress} handValue={handValue} valueColor={valueColor ?? "accent"} theme={theme} label={label} description={description} descriptionId={described.id} leading={start} leadingColor={startColor} leadingSize={atStart || checkLeads ? undefined : pictureSize} leadingMark={atStart != null ? "radio" : checkLeads ? "checkbox" : false} person={person} value={rowValue} valuePlacement={valuePlacement} valueMark={valueMark} trailing={androidEnd} quiet={apart} edgeControl={found != null || switchRow} error={error} disabled={disabled} destructive={destructive} last={last} />
        ) : (
          <IOSContent fresh={fresh} indent={indent} personRow={person != null} handPress={handPress} handValue={handValue} valueColor={valueColor ?? "secondary"} theme={theme} label={label} description={description} descriptionId={described.id} mark={mark} leading={start} leadingColor={startColor} leadingSize={atStart || checkLeads ? undefined : pictureSize} value={rowValue} valuePlacement={valuePlacement} valueMark={valueMark} trailing={ends} quiet={apart} edgeControl={(found != null && !leadSelection) || switchRow} error={error} chevron={chevron} turn={disclosureRow?.turn} accordion={disclosureRow?.accordion} disabled={disabled} destructive={destructive} last={last} />
        )}
      </RowFrameContext.Provider>
    )
  }
  if (press || onLongPress || endHands) {
    // Android's rows press in the list selector: the native ripple on a device, the drawn one on the web
    const highlight = controlHighlight(theme.scheme)
    const drawn = theme.isAndroid && !nativeRipple
    return (
      <Pressable
        ref={frameNode as never}
        collapsable={false}
        {...(apart ? null : described.props)}
        // The hint over the description's (a phone's one hint), or beside it on the web
        {...(endOwnsFocus || apart || accessibilityHint == null
          ? null
          : Platform.OS === "web"
            ? { "aria-describedby": describedBy(described.id, hinted.id) }
            : hinted.props)}
        {...(switchRow ? spaceToggles(toggle) : null)}
        // A row that toggles its control is not a second element for a screen reader or a Tab stop: the control is
        accessible={endOwnsFocus || apart ? false : undefined}
        focusable={endOwnsFocus || apart ? false : undefined}
        tabIndex={endOwnsFocus || apart ? -1 : undefined}
        accessibilityRole={endOwnsFocus || apart ? undefined : switchRow ? "switch" : "button"}
        accessibilityLabel={endOwnsFocus || apart ? undefined : name}
        accessibilityState={
          endOwnsFocus || apart
            ? undefined
            : switchRow
              ? { checked, disabled }
              : { disabled, ...(selected !== undefined ? { selected } : null), ...(disclosureRow != null ? { expanded: disclosureRow.expanded } : null) }
        }
        aria-checked={switchRow ? checked : undefined}
        {...(menu != null && !apart ? ({ "aria-haspopup": "menu", "aria-expanded": menuShown } as object) : null)}
        {...(disclosureRow != null && !apart ? ({ "aria-expanded": disclosureRow.expanded } as object) : null)}
        // React Native Web drops a button's selected state: the web reads a chosen row as a pressed button
        {...(Platform.OS === "web" && !endOwnsFocus && !apart && !switchRow && selected !== undefined ? ({ "aria-pressed": selected } as object) : null)}
        disabled={disabled || (press == null && onLongPress == null)}
        onPress={press}
        {...holdProps({ run: onLongPress, label: longPressLabel }, null)}
        onPressIn={drawn ? ripple.start : undefined}
        onPressOut={drawn ? ripple.end : undefined}
        android_ripple={nativeRipple ? { color: highlight, foreground: true } : undefined}
        testID={testID}
        style={liftedOut ? [row, styles.liftedOut] : row}
      >
        {({ pressed }) => (
          <RowHoldContext.Provider value={disabled ? null : theme.isAndroid ? hold : setHeld}>
            <RowActionContext.Provider value={rowAction}>
              {hintNode}
              {fresh && endOwnsFocus && control == null ? <Text color="transparent" style={styles.unreadWord}>{unreadLabel}</Text> : null}
              {ripple.layer}
              {theme.isAndroid ? null : <RowHighlight on={(pressed || held) && lit} last={last} />}
              {apart ? (
                // The row's element: under the content, so a touch and a click reach the frame and the action through it;
                // Enter and Space on the web press the frame, which takes them as a press of its own
                <View
                  pointerEvents="none"
                  accessible
                  focusable={!disabled}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  accessibilityState={{ disabled, ...(selected !== undefined ? { selected } : null), ...(disclosureRow != null ? { expanded: disclosureRow.expanded } : null) }}
                  {...described.props}
                  {...(accessibilityHint == null ? null : Platform.OS === "web" ? { "aria-describedby": describedBy(described.id, hinted.id) } : hinted.props)}
                  {...(menu != null ? ({ "aria-haspopup": "menu", "aria-expanded": menuShown } as object) : null)}
                  {...(Platform.OS === "web" && selected !== undefined ? ({ "aria-pressed": selected } as object) : null)}
                  accessibilityActions={[{ name: "activate" }, ...(onLongPress != null ? [{ name: "longpress", ...(longPressLabel != null ? { label: longPressLabel } : null) }] : [])]}
                  onAccessibilityAction={(event: AccessibilityActionEvent) => {
                    if (disabled) return
                    if (event.nativeEvent.actionName === "activate") press?.()
                    else if (event.nativeEvent.actionName === "longpress") onLongPress?.()
                  }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              {content(pressed || held)}
            </RowActionContext.Provider>
          </RowHoldContext.Provider>
        )}
      </Pressable>
    )
  }
  // A row that only shows (a detail, a value) is one element named by `accessibilityLabel` when it has one; with a
  // control at its end it stays a group, so the control is still reached
  const named = accessibilityLabel != null && trailing == null && action == null && found == null
  return (
    <View
      ref={frameNode as never}
      collapsable={false}
      testID={testID}
      accessible={named || undefined}
      accessibilityLabel={named && fresh ? `${unreadLabel}, ${accessibilityLabel}` : accessibilityLabel}
      {...(named ? hinted.props : null)}
      accessibilityRole={named && Platform.OS !== "web" ? "text" : undefined}
      role={named && Platform.OS === "web" ? "group" : undefined}
      style={liftedOut ? [row, styles.liftedOut] : row}
    >
      {named ? hintNode : null}
      {fresh && !named && control == null ? <Text color="transparent" style={styles.unreadWord}>{unreadLabel}</Text> : null}
      {content(false)}
    </View>
  )
}

/** The check of a choice row, or its empty room: the accent's checkmark, 20 on iOS (a 17pt symbol), 24 on Android. */
/**
 * The More at the end of a row that opens a menu: the platform's dots in a secondary ghost IconButton's box and color,
 * drawn only, since the row is the button
 */
function MoreMark({ disabled, slot = false }: { disabled: boolean; slot?: boolean }) {
  const theme = useTheme()
  const box = buttonMetrics(theme, "md", "round", true)
  const color = buttonColors(theme, "secondary", "ghost", disabled, false).text
  const Dots = theme.isAndroid ? DotsVertical : DotsHorizontal
  // Android's row (Telegram's member row, ManageChatUserCell): a 60 slot at the card's end, out to its edge over the
  // row's 21, the dots 24 in its middle, 30 from the edge
  const style = slot ? { width: ANDROID_MORE_SLOT, marginEnd: -ANDROID_INSET } : { width: box.height }
  return (
    <View pointerEvents="none" style={[style, { height: box.height, alignItems: "center", justifyContent: "center" }]}>
      <Dots size={slot ? 24 : box.iconSize} color={color} />
    </View>
  )
}

/** Telegram's slot for a row's More at its end: 60 wide, the dots in its middle. */
const ANDROID_MORE_SLOT = 60

/**
 * The mark of a row whose menu picks one of its options, as a Select at a row's end: iOS's menu picker chevrons, 8.5
 * by 22 with the 17 symbol overflowing them, 2 inside the row's end; Android none (its value in the accent says it)
 */
function PickerMark({ disabled }: { disabled: boolean }) {
  const theme = useTheme()
  if (theme.isAndroid) return <View pointerEvents="none" style={styles.pickerAnchor} />
  const color = disabled ? theme.colors.labelTertiary : theme.color("--mobile-accessory-secondary", theme.colors.labelSecondary)
  return (
    <View pointerEvents="none" style={styles.pickerChevrons}>
      <ChevronUpDown size={17} color={color} />
    </View>
  )
}

function CheckSlot({ selected }: { selected: boolean }) {
  const theme = useTheme()
  const size = theme.isAndroid ? 24 : 20
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {selected ? <CheckMd size={size} color={theme.isAndroid ? theme.material.primary : theme.colors.accent} /> : null}
    </View>
  )
}

/** The hairline under a row that draws none of its own, from the text's start (iOS: to 20 before the group's end). */
function RowLine() {
  const theme = useTheme()
  const { last } = useContext(PlaceContext)
  const plain = usePlainRows()
  return last ? null : (
    <View
      pointerEvents="none"
      style={[styles.actionSeparator, theme.isAndroid ? { start: ANDROID_TEXT_INSET, end: ANDROID_INSET } : { start: iosRowInset(theme, plain), end: plain ? 0 : iosRowInset(theme, plain) }, { backgroundColor: theme.isAndroid ? divider(theme) : theme.colors.separator }]}
    />
  )
}

/** A Button among a List's rows: the row is the button (`ListActionContext`), the hairline under it from the text's start. */
function ActionRow({ children }: { children: ReactNode }) {
  return (
    <View style={styles.actionRow}>
      <ListActionContext.Provider value="row">{children}</ListActionContext.Provider>
      <RowLine />
    </View>
  )
}

/**
 * A Slider among a List's rows: the slider lays itself out as the cell (`SliderCellContext`: the row's insets, the
 * row's 52, Balance's 81 with marks on iOS), the hairline under it as the other rows'.
 */
function SliderRow({ name, children }: { name?: string; children: ReactNode }) {
  const cell = useMemo(() => ({ name }), [name])
  return (
    <View style={styles.actionRow}>
      <SliderCellContext.Provider value={cell}>{children}</SliderCellContext.Provider>
      <RowLine />
    </View>
  )
}

export type StackedRowProps = {
  /** The label over the value; none for a row whose placeholder names the field (`hideLabel`). */
  label?: ReactNode
  /** Words under the value (a label-hidden field's description). */
  description?: ReactNode
  error?: ReactNode
  disabled?: boolean
  /** A control at the end of the label's line. */
  action?: ReactNode
  /** The field: drawn bare, its text from the row's text start, as tall as its lines. */
  children: ReactNode
  testID?: string
}

/**
 * A field row whose value is a line of its own, as the web's `Field row` with `orientation="vertical"` or `hideLabel`
 * on a phone. iOS: the label 15/20 in the secondary label (`--field-row-above-*`), the value under it in the row's
 * 17/22, 13 above and below (68 for one line); with no label the value alone, centred in the row's 52. The error 4
 * under the value, as a row's. Android: the label 13sp in the secondary label, 4 over the bare value (17sp, as a card's
 * text field), 10 above and below, 21 in; with no label the value alone 17 above and below and 22 in, a 54dp row (the
 * reference's card input), the line above the row starting there too.
 */
export function ListStackedRow({ label, description, error, disabled = false, action, children, testID }: StackedRowProps) {
  const theme = useTheme()
  const fieldDescription = useContext(FieldRowDescriptionContext)
  const { last } = useContext(PlaceContext)
  const rowEnd = useMemo<RowEnd>(() => ({ fill: () => {}, stacked: true }), [])
  const android = theme.isAndroid
  const hidden = label == null
  const rowLine = theme.length("--field-row-label-line-height", 22)
  // iOS: a row with words under its value (a description or an error) keeps the insets of a row with text, 12, as
  // the web's phone rows do; an error stands 4 under the value and the value 4 under the label
  const texted = description != null || error != null
  // Android: a field alone in its row (no label, no words under it) is the reference's card input, 17 above and below;
  // with words under it 15 above and below. Its text stands on the rows' text line, 20 in, as the card's header and
  // the words under the card (Telegram's EditTextCell and TextInfoPrivacyCell on one line)
  const alone = android && hidden && !texted
  const plain = usePlainRows()
  const inset = android ? ANDROID_TEXT_INSET : iosRowInset(theme, plain)
  const padding = android
    ? alone ? 17 : hidden ? 15 : 10
    : texted ? theme.length("--field-row-text-padding-block", 12) : hidden ? (theme.length("--field-row-min-height", 52) - rowLine) / 2 : theme.length("--field-row-above-padding-block", 13)
  const secondary = disabled ? (android ? withAlpha(theme.colors.labelSecondary, 0.5) : theme.colors.labelTertiary) : theme.colors.labelSecondary
  const labelType = android
    ? styles.androidDescription
    : { fontSize: theme.length("--field-row-above-font-size", 15), lineHeight: theme.length("--field-row-above-line-height", 20) }
  const labelText = hidden ? null : (
    <Text color={secondary} style={[labelType, action != null ? styles.grow : null, !android && error != null && action == null ? { marginBottom: theme.length("--mobile-field-error-offset", 4) } : null]}>
      {label}
    </Text>
  )
  const errorOffset = theme.length("--mobile-field-error-offset", 4)
  const errorLine = theme.length("--mobile-field-error-line-height", 20)
  const iconSize = theme.length("--mobile-field-error-icon-size", 16)
  return (
    <View testID={testID} style={[styles.stackedRow, { paddingStart: inset }]}>
      <View style={[styles.stackedColumn, { paddingEnd: inset, paddingVertical: padding, gap: android ? 4 : 0 }]}>
        {/* iOS stops the line 20 before the group's end, as its rows' text (Settings, iOS 26 and 27); Android on its end line */}
        {last ? null : <View pointerEvents="none" style={[styles.iosSeparator, { backgroundColor: android ? divider(theme) : theme.colors.separator }, android ? { end: ANDROID_INSET } : { end: plain ? 0 : inset }]} />}
        {labelText != null && action != null ? (
          <View style={[styles.pair, { gap: 8 }, !android && error != null ? { marginBottom: theme.length("--mobile-field-error-offset", 4) } : null]}>
            {labelText}
            {action}
          </View>
        ) : (
          labelText
        )}
        <RowEndContext.Provider value={rowEnd}>{children}</RowEndContext.Provider>
        {description != null ? (
          <FieldDescription
            nativeID={fieldDescription?.descriptionId}
            color={secondary}
            style={android ? styles.androidDescription : { fontSize: theme.length("--field-row-description-font-size", 15), lineHeight: theme.length("--field-row-description-line-height", 20) }}
            containerStyle={disabled ? { opacity: 0.5 } : undefined}
          >
            {description}
          </FieldDescription>
        ) : null}
        {error == null ? null : android ? (
          <Text nativeID={fieldDescription?.errorId} color={dangerText(theme)} accessibilityLiveRegion="polite" style={styles.androidDescription}>
            {error}
          </Text>
        ) : (
          <View nativeID={fieldDescription?.errorId} accessibilityLiveRegion="polite" style={[styles.iosError, { marginTop: errorOffset, gap: theme.length("--mobile-field-error-icon-gap", 4) }]}>
            <ExclamationMarkCircle size={iconSize} color={errorColor(theme)} style={{ marginTop: (errorLine - iconSize) / 2 }} />
            <Text color={errorColor(theme)} style={[styles.shrink, { fontSize: theme.length("--mobile-field-error-font-size", 15), lineHeight: errorLine }]}>
              {error}
            </Text>
          </View>
        )}
      </View>
    </View>
  )
}

type FoundControl =
  | { kind: "switch"; element: ReactElement<SwitchProps> }
  | { kind: "checkbox"; element: ReactElement<CheckboxProps> }
  | { kind: "radio"; element: ReactElement<RadioGroupItemProps> }

/** A Switch, a Checkbox or (inside its RadioGroup) an option given as a row's `trailing`, which the row's press toggles. */
function rowControl(trailing: ReactNode, inGroup: boolean): FoundControl | null {
  if (!isValidElement(trailing)) return null
  if (trailing.type === Switch) return { kind: "switch", element: trailing as ReactElement<SwitchProps> }
  if (trailing.type === Checkbox) return { kind: "checkbox", element: trailing as ReactElement<CheckboxProps> }
  if (inGroup && trailing.type === RadioGroup.Item) return { kind: "radio", element: trailing as ReactElement<RadioGroupItemProps> }
  return null
}

/**
 * An option at a row's end: the row's press chooses it, as the option's own press does (a chosen option stays
 * chosen), and the row's label names it when it has no name. No press while the row, the option or its group is
 * disabled.
 */
function radioControl(element: ReactElement<RadioGroupItemProps>, group: RadioGroupContext, rowDisabled: boolean, name: string | undefined, first?: string) {
  const props = element.props
  const own = props["aria-label"] ?? (props.children == null ? name : textOf(props.children) || undefined)
  const label = first != null && own != null ? `${first}, ${own}` : props["aria-label"] == null ? name : undefined
  const node = label != null ? cloneElement(element, { "aria-label": label }) : element
  const off = rowDisabled || props.disabled || group.disabled
  return { kind: "radio" as const, node, toggle: off ? undefined : () => group.value !== props.value && group.select(props.value) }
}

/**
 * The control at a row's end, with the row's copy of its state: `checked` and `onCheckedChange` keep the state of a
 * control that would hold its own, the row's label names it when it has no name, and the row's press flips it as the
 * control's own press does (a mixed checkbox checks). No press while the row or the control is disabled.
 */
function endControl(
  found: Exclude<FoundControl, { kind: "radio" }>,
  own: boolean | "indeterminate",
  setOwn: (next: boolean) => void,
  rowDisabled: boolean,
  name: string | undefined,
  first?: string,
) {
  const props = found.element.props
  const state = props.checked ?? own
  const change = (next: boolean) => {
    if (props.checked === undefined) setOwn(next)
    props.onCheckedChange?.(next)
  }
  const named = props.accessibilityLabel ?? (props.label == null ? name : undefined)
  // Said first (an unread row's word) before the control's name, its own words when it shows them
  const said = named ?? (textOf(props.label) || undefined)
  const accessibilityLabel = first != null && said != null ? `${first}, ${said}` : named
  const node =
    found.kind === "switch"
      ? cloneElement(found.element, { checked: state === true, onCheckedChange: change, accessibilityLabel })
      : cloneElement(found.element, { checked: state, onCheckedChange: change, accessibilityLabel })
  return { kind: found.kind, node, toggle: rowDisabled || props.disabled ? undefined : () => change(state !== true) }
}

/** A row's least height: 52, 62 with a description (as Settings, iOS 26 and 27) (`--field-row-description-min-height`), as the web's NavigationRow. */
const iosMinHeight = (theme: Theme, described: boolean) =>
  described ? theme.length("--field-row-description-min-height", 62) : theme.length("--field-row-min-height", 52)

function iosRow(theme: Theme, last: boolean, described: boolean, indent = 0, plain = false): ViewStyle {
  const inset = iosRowInset(theme, plain)
  const radius = last && !plain ? theme.length("--field-group-radius", 26) : 0
  return {
    flexDirection: "row",
    alignItems: "center",
    minHeight: iosMinHeight(theme, described),
    // A disclosure group's rows stand further in, their hairline with them
    paddingStart: inset + indent,
    // The press is RowHighlight's, under the content; the row's rounded end clips it to the group's
    borderBottomLeftRadius: radius,
    borderBottomRightRadius: radius,
  }
}

/**
 * An unread row's dot: on iOS Mail's, 10 in the accent; on Android 8 in the primary, at the row's end
 * (`--list-row-unread-size`, `--list-row-unread-color`).
 */
function UnreadDot({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme()
  const size = theme.length("--list-row-unread-size", theme.isAndroid ? 8 : 10)
  const color = theme.color("--list-row-unread-color", theme.isAndroid ? theme.material.primary : theme.colors.accent)
  return <View pointerEvents="none" {...unread(true)} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />
}

/** A message row's frame: the picture and the text from the row's top, its press and its corners as a row's */
function messageRow(theme: Theme, last: boolean, indent = 0, plain = false): ViewStyle {
  const inset = theme.isAndroid ? ANDROID_INSET : iosRowInset(theme, plain)
  const radius = !theme.isAndroid && last && !plain ? theme.length("--field-group-radius", 26) : 0
  return { flexDirection: "row", alignItems: "flex-start", paddingStart: inset + indent, borderBottomLeftRadius: radius, borderBottomRightRadius: radius }
}

type MessageContentProps = {
  theme: Theme
  label: ReactNode
  value?: ReactNode
  description?: ReactNode
  descriptionId?: string
  /** iOS's selection circle, before the picture */
  mark?: ReactNode
  leading?: ReactNode
  end?: ReactNode
  /** The height of the row's own `trailing` in `end` (its pictures): what overhangs the head's line pushes the words down */
  endHeight?: number
  footer?: ReactNode
  last: boolean
  quiet: boolean
  disabled: boolean
  /** Unread: iOS's dot in the leading margin on the head's line; Android's name semibold (its dot is in `end`) */
  fresh?: boolean
  indent?: number
}

/**
 * A message's row: the picture at the row's top, then the head (the name semibold, when after it in the secondary
 * label, what ends the row on its line), the words in the primary label at full length, what goes under them. On iOS
 * the description's 15/20 and the row's 10 over and under its text; on Android 14/20 (Material's body medium), 12.
 */
function MessageContent({ theme, label, value, description, descriptionId, mark, leading, end, endHeight = 0, footer, last, quiet, disabled, fresh = false, indent = 0 }: MessageContentProps) {
  const fieldDescription = useContext(FieldRowDescriptionContext)
  const android = theme.isAndroid
  const plain = usePlainRows()
  const inset = android ? ANDROID_INSET : iosRowInset(theme, plain)
  const type = android ? { fontSize: 14, lineHeight: 20 } : { fontSize: theme.length("--field-row-description-font-size", 15), lineHeight: theme.length("--field-row-description-line-height", 20) }
  const when = android ? { fontSize: 12, lineHeight: 16 } : type
  const padding = android ? 12 : theme.length("--field-row-description-padding-block", 10)
  const ink = disabled ? theme.colors.labelTertiary : android ? theme.material.onSurface : theme.colors.text
  const secondary = disabled ? theme.colors.labelTertiary : android ? theme.material.onSurfaceVariant : theme.colors.labelSecondary
  const gap = android ? 16 : theme.length("--field-row-disclosure-gap", 8)
  const dot = theme.length("--list-row-unread-size", 10)
  const circle = theme.length("--checkbox-indicator-size", 22)
  const circleReach = (theme.length("--checkbox-target-size", 44) - circle) / 2
  const selectionShift = theme.length("--list-row-selection-shift", 40.67)
  return (
    <>
      {fresh && !android ? <UnreadDot style={{ position: "absolute", start: (inset + indent - dot) / 2, top: padding + (type.lineHeight - dot) / 2 }} /> : null}
      {/* Mail's selection circle, at the row's middle */}
      {mark != null ? (
        <View {...unread(quiet)} style={{ alignSelf: "center", marginStart: -circleReach, marginEnd: selectionShift - circle - circleReach }}>
          {mark}
        </View>
      ) : null}
      {leading != null ? (
        <View {...unread(quiet)} style={{ marginTop: padding, marginEnd: android ? 16 : theme.length("--field-row-icon-gap", 14) }}>
          <IconDefaultsProvider size={24} color={disabled ? theme.colors.labelTertiary : theme.colors.accent}>
            {leading}
          </IconDefaultsProvider>
        </View>
      ) : null}
      <View style={[styles.messageText, { paddingVertical: padding, paddingEnd: inset }]}>
        {/* From the text's start to the row's inset, on Android its end line 20 short of the card's end, as the rows' own */}
        {last ? null : <View pointerEvents="none" style={[styles.iosSeparator, { backgroundColor: android ? divider(theme) : theme.colors.separator, end: android ? ANDROID_INSET : plain ? 0 : inset }]} />}
        <View style={[styles.messageHead, { gap, marginBottom: Math.max(0, (endHeight - type.lineHeight) / 2) }]}>
          <View {...unread(quiet)} style={styles.messageWho}>
            <Text color={ink} weight={android && !fresh ? "medium" : "semibold"} numberOfLines={1} style={[type, styles.shrink]}>
              {label}
            </Text>
            {value != null ? (
              <Text color={secondary} numberOfLines={1} style={when}>
                {value}
              </Text>
            ) : null}
          </View>
          {/* On the head's line, whatever its height: a More's box reaches over and under the line */}
          {end != null ? <View style={[styles.messageEnd, { height: type.lineHeight }]}>{end}</View> : null}
        </View>
        {description != null ? (
          <View {...unread(quiet)}>
            <FieldDescription nativeID={fieldDescription?.descriptionId ?? descriptionId} color={ink} style={type} containerStyle={{ opacity: disabled ? 0.5 : 1 }}>
              {description}
            </FieldDescription>
          </View>
        ) : null}
        {/* What goes under the words stays reachable when the row is apart: its own elements, the row's beside them */}
        {footer != null ? <View style={{ marginTop: 8 }}>{footer}</View> : null}
      </View>
    </>
  )
}

/**
 * iOS's press on a row: the row lights at once under a finger and, when it lifts, the light fades out over 0.3s, as
 * UIKit deselects a cell (the system gray 4 of `--field-row-press-background`, or a list's own `color`); at once with
 * reduced motion.
 */
export function RowHighlight({ on, last, color }: { on: boolean; last: boolean; color?: string }) {
  const theme = useTheme()
  const [opacity] = useState(() => new Animated.Value(0))
  // Whether the light was last put on: a row that mounts unlit has nothing to fade
  const lit = useRef(false)
  useEffect(() => {
    if (on || theme.reducedMotion) {
      lit.current = on
      opacity.stopAnimation()
      opacity.setValue(on ? 1 : 0)
      return
    }
    if (!lit.current) return
    lit.current = false
    const fade = Animated.timing(opacity, { toValue: 0, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" })
    fade.start()
    return () => fade.stop()
  }, [on, opacity, theme.reducedMotion])
  // A plain list's row has no card's corner to keep to
  const plain = usePlainRows()
  const radius = last && !plain ? theme.length("--field-group-radius", 26) : 0
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { opacity, backgroundColor: color ?? theme.color("--field-row-press-background"), borderBottomLeftRadius: radius, borderBottomRightRadius: radius },
      ]}
    />
  )
}

type ContentProps = Pick<ListItemProps, "label" | "description" | "leading" | "leadingSize" | "value" | "valueMark" | "trailing" | "error"> & {
  theme: Theme
  /** The end is a switch, a checkbox or a radio: with `columns` it stays at the row's edge. */
  edgeControl?: boolean
  /** The row's words are read by an element of their own (a row with an `action`): its text, symbol and value are not. */
  quiet?: boolean
  disabled: boolean
  destructive: boolean
  descriptionId?: string
  valuePlacement: NonNullable<ListItemProps["valuePlacement"]>
  /** Offered to a select at the row's end when the row places its value itself (`RowEnd.value`) */
  handValue?: RowEnd["value"]
  /** Unread: iOS's dot in the leading margin on the label's first line, Android's label semibold */
  fresh?: boolean
}

type Widths = { row: number; label: number; value: number; mark: number; trailing: number }

/**
 * Whether a row's value goes under its label: `below`, or `auto` when the label and the value do not fit beside each
 * other on one line. As the web's NavigationRow measures them unwrapped in the end layout's limits, a hidden probe
 * lays the two out on one line each; `fits` judges those widths against the row's.
 */
function useValueBelow(
  placement: ContentProps["valuePlacement"],
  label: ReactNode,
  value: ReactNode,
  type: { label: StyleProp<TextStyle>; value: StyleProp<TextStyle> },
  fits: (widths: Widths) => boolean,
  watch = false,
) {
  const [widths, setWidths] = useState<Widths>({ row: 0, label: 0, value: 0, mark: 0, trailing: 0 })
  // iOS's rows at an accessibility text size set the value under the label, as a value cell does there
  const theme = useTheme()
  const stacked = theme.isIOS && theme.textScale >= DYNAMIC_TYPE_SCALES.accessibility1
  const measure = (key: keyof Widths) => (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width
    setWidths((old) => (old[key] === width ? old : { ...old, [key]: width }))
  }
  const auto = placement === "auto" && value != null
  const below = value != null && (placement === "below" || stacked || (auto && widths.row > 0 && !fits(widths)))
  const probe = auto ? (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.probe}>
      <Text numberOfLines={1} style={type.label} onLayout={measure("label")}>
        {label}
      </Text>
      <Text numberOfLines={1} style={type.value} onLayout={measure("value")}>
        {value}
      </Text>
    </View>
  ) : null
  // A row a select may hand its value to (`watch`) measures itself from its first frame: a layout handler set once the
  // value comes hears nothing until the row's size changes, and the row would read 0 wide
  const measuring = auto || watch
  return { below, probe, onRowLayout: measuring ? measure("row") : undefined, onMarkLayout: measuring ? measure("mark") : undefined, onTrailingLayout: measuring ? measure("trailing") : undefined }
}

/**
 * The leading picture's size before the row's first frame, where the element tells it at once: the web's box, React
 * Native's new architecture (`getBoundingClientRect`). Elsewhere the picture's `onLayout` tells it a frame later.
 */
function usePictureFrame(leading: ReactNode, onSize: (width: number, height: number) => void) {
  const ref = useRef<ComponentRef<typeof View>>(null)
  useLayoutEffect(() => {
    const element = ref.current as unknown as { offsetWidth?: number; offsetHeight?: number; getBoundingClientRect?: () => { width: number; height: number } } | null
    if (!element || leading == null) return
    if (typeof element.offsetWidth === "number" && typeof element.offsetHeight === "number") onSize(element.offsetWidth, element.offsetHeight)
    else if (typeof element.getBoundingClientRect === "function") {
      const box = element.getBoundingClientRect()
      onSize(box.width, box.height)
    }
  }, [leading, onSize])
  return ref
}

/**
 * Android's tile, as Telegram's settings draw theirs (IconBackgroundColors): a lighter tone at its top running down to
 * the color at its foot, the top 0.075 lighter in Oklch with the color's chroma and hue (Telegram's pairs differ by
 * 0.056 to 0.094, 0.075 on average: its blue #1CA5ED over #1488E1, its red #F45255 over #DF3955). A color that cannot
 * be read stays flat. Its corners 10 (SettingCell.Background); at night a 1dp rim inside its edge, white at 30% along
 * the top fading out by the middle and back to 10% at the foot, as Telegram's dark themes draw it.
 */
function TileGradient({ color, rim = false }: { color: string; rim?: boolean }) {
  const id = `tile${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const lightness = oklchLightness(color)
  if (lightness == null) return null
  const top = oklchFrom(color, { lightness: Math.min(1, lightness + ANDROID_TILE_LIFT), chroma: 1 })
  return (
    // The drawing fills the tile's box: a box of its own over it, the svg as large as that box
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={color} />
          </LinearGradient>
          {rim ? (
            <LinearGradient id={`${id}rim`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.3} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.1} />
            </LinearGradient>
          ) : null}
        </Defs>
        <Rect width="100%" height="100%" rx={10} ry={10} fill={`url(#${id})`} />
        {rim ? <Rect x={0.5} y={0.5} width={27} height={27} rx={10} ry={10} fill="none" stroke={`url(#${id}rim)`} strokeWidth={1} /> : null}
      </Svg>
    </View>
  )
}

/** How much lighter Android's tile is at its top than at its foot, in Oklch lightness */
const ANDROID_TILE_LIFT = 0.075

function IOSContent({ handPress, handValue, valueColor, theme, label, description, descriptionId, mark, leading, leadingColor, leadingSize, value, valuePlacement, valueMark, trailing, edgeControl = false, quiet = false, error, chevron: drillIn, turn, accordion = false, disabled, destructive, last, fresh = false, indent = 0, personRow = false }: ContentProps & { mark?: ReactNode; leadingColor?: string; chevron: boolean; turn?: Animated.Value; accordion?: boolean; last: boolean; handPress: RowEnd["press"]; valueColor: "secondary" | "accent"; indent?: number; personRow?: boolean }) {
  const fieldDescription = useContext(FieldRowDescriptionContext)
  const chevron = drillIn || turn != null
  // A plain list's rows: the text at the screen's margin, the hairline to the screen's edge
  const plain = usePlainRows()
  const inset = iosRowInset(theme, plain)
  const tile = theme.length("--field-row-icon-size", 28)
  const gap = theme.length("--field-row-gap", 16)
  const disclosureGap = theme.length("--field-row-disclosure-gap", 8)
  // A disabled row greys all of it in the tertiary label, as the web's phone row (its button's disabled ink)
  const labelColor = disabled ? theme.colors.labelTertiary : destructive ? theme.color("--color-text-danger") : theme.colors.text
  const secondary = disabled ? theme.colors.labelTertiary : theme.colors.labelSecondary
  // The disclosure points the way the row reads: it turns over in a right-to-left row, as the web's
  const { ref, rtl } = useRTL<ComponentRef<typeof View>>()
  const labelType = { fontSize: theme.length("--field-row-label-font-size", 17), lineHeight: theme.length("--field-row-label-line-height", 22) }
  const descriptionLine = theme.length("--field-row-description-line-height", 20)
  const descriptionType = { fontSize: theme.length("--field-row-description-font-size", 15), lineHeight: descriptionLine }
  // Settings' label and description touch, line box to line box (`--list-row-description-gap`, 0); the description
  // stands as far under the label's words as under its own first line's at least (titleDescriptionGap), that room taken
  // from the row's padding, so a two-line row stays 62; a gap a brand sets past it makes the row taller
  const rowGap = description != null ? rowDescriptionGap(theme, labelType, descriptionType) : { gap: 0, settled: 0 }
  const descriptionGap = rowGap.gap
  // A label alone stands centred in the row's 52; one that wraps keeps 13.83 above and below, as an iOS 27.2 List row
  // whose label wraps (71.67 for two lines, with a checkmark at its end, a chevron or nothing; filmed 28.11). It was 4
  // beside a control, so two lines filled a 52 row edge to edge (owner, 28.11: «сломана высота»).
  const formRow = trailing != null
  // A two-line row keeps 10 over its label and under its description, as Settings (62 in all)
  const descriptionPadding = theme.length("--field-row-description-padding-block", 10)
  const textPadding =
    description != null
      ? (formRow ? descriptionPadding : Math.max(descriptionPadding, (iosMinHeight(theme, true) - labelType.lineHeight - descriptionLine) / 2)) - rowGap.settled / 2
      : Math.max(theme.length("--field-row-text-padding-block", 12), 83 / 6)
  // A field at the end fills the room after the label (`RowEnd.fill`)
  const [fill, setFill] = useState(false)
  // A picture wider than the tile (a photo, an avatar) keeps its own size: it starts at the row's inset, where the
  // header and the footer stand, and the text follows 14 past it, as UIKit's image to text padding
  const [wide, setWide] = useState(() => leadingColor == null && leadingSize != null && leadingSize > tile + 0.5)
  // A picture taller than the tile (a 40 photo) keeps the cell's margins over and under it, 10 as UIKit's content
  // configuration keeps them: a 40 photo makes a 60 row. A person's picture (iosPersonFrame) stands on the row's inset
  // (after a selection circle, where it follows the circle), 16 over and under it, the name 12 past it
  const personFrame = personRow && leading != null && leadingColor == null ? iosPersonFrame(theme, inset) : null
  const personShift = personFrame != null && mark == null ? personFrame.inset - inset : 0
  const [tall, setTall] = useState(() => leadingColor == null && leadingSize != null && leadingSize > tile + 0.5)
  const picture = usePictureFrame(
    leading,
    useCallback(
      (width: number, height: number) => {
        setWide(width > tile + 0.5)
        setTall(height > tile + 0.5)
      },
      [tile],
    ),
  )
  // In a List with `columns` a field's value starts at one column, 40% into the row (`--field-row-column-width`)
  // A switch, a checkbox and a radio stay at the row's edge
  const columns = useContext(ListOptionsContext)?.columns === true && trailing != null
  const startsColumn = columns && !edgeControl
  const rowEnd = useMemo<RowEnd>(() => ({ fill: setFill, press: handPress, align: startsColumn ? "start" : "end", valueColor, value: handValue }), [handPress, startsColumn, valueColor, handValue])
  const errorOffset = theme.length("--mobile-field-error-offset", 4)
  const errorLine = theme.length("--mobile-field-error-line-height", 20)
  // With an error the label and the control stand on a line of their own over it
  const line = (parts: ReactNode) => (error != null ? <View onLayout={place("line")} style={[styles.iosLine, { gap: below ? disclosureGap : gap }]}>{parts}</View> : parts)
  // The end holds the value, the control and the chevron (its 20pt glyph 5 into each side), within 60% of the row
  const { below, probe, onRowLayout, onMarkLayout, onTrailingLayout } = useValueBelow(valuePlacement, label, value, { label: labelType, value: labelType }, (widths) => {
    const room = widths.row - inset
    const end = widths.value + (valueMark != null ? disclosureGap + widths.mark : 0) + (trailing != null ? disclosureGap + widths.trailing : 0) + (chevron ? disclosureGap + 10 : 0)
    return end <= room * 0.6 + 0.5 && widths.label + gap + end <= room + 0.5
  }, handValue != null)
  // The selection circle at the row's inset, its 44 target reaching past it, the content 40.67 in from the inset
  const circle = theme.length("--checkbox-indicator-size", 22)
  const circleReach = (theme.length("--checkbox-target-size", 44) - circle) / 2
  const selectionShift = theme.length("--list-row-selection-shift", 40.67)
  // An unread row's dot: in the row's leading margin, centred on the label's first line wherever the row's height puts
  // it (the text, its line and the label each measured in their own box)
  const at = useRef({ main: 0, line: 0, text: 0, label: 0 })
  const [labelTop, setLabelTop] = useState<number | null>(null)
  // Measured from the start, unread or not: a row that turns unread has no new layout to measure (react-native-web
  // observes an element from its mount), so it reads the places it has
  const freshNow = useRef(fresh)
  freshNow.current = fresh
  const settle = useCallback(() => {
    const { main, line: lineY, text, label: labelY } = at.current
    const next = main + lineY + text + labelY
    setLabelTop((was) => (was != null && Math.abs(was - next) < 0.25 ? was : next))
  }, [])
  const place = (part: keyof typeof at.current) => (event: LayoutChangeEvent) => {
    at.current[part] = event.nativeEvent.layout.y
    if (freshNow.current) settle()
  }
  useLayoutEffect(() => {
    if (fresh) settle()
  }, [fresh, settle])
  const dot = theme.length("--list-row-unread-size", 10)
  return (
    <>
      {fresh ? (
        <UnreadDot
          style={{ position: "absolute", start: (inset + personShift + indent - dot) / 2, top: (labelTop ?? 0) + (labelType.lineHeight - dot) / 2, opacity: labelTop == null ? 0 : 1 }}
        />
      ) : null}
      {mark != null ? (
        <View {...unread(quiet)} style={{ marginStart: -circleReach, marginEnd: selectionShift - circle - circleReach }}>
          {mark}
        </View>
      ) : null}
      {leading != null ? (
        <View
          {...unread(quiet)}
          style={[
            styles.tile,
            { minWidth: tile, minHeight: tile, marginStart: personFrame != null ? personShift : wide ? 0 : theme.length("--field-row-icon-offset", -2), marginEnd: personFrame?.gap ?? theme.length("--field-row-icon-gap", 14) },
            tall || personFrame != null ? { marginVertical: personFrame?.block ?? theme.length("--field-row-picture-margin-block", 10) } : null,
            leadingColor ? { backgroundColor: leadingColor, borderRadius: theme.length("--field-row-icon-radius", 7) } : null,
          ]}
          ref={picture}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.width > tile + 0.5
            if (next !== wide) setWide(next)
            const taller = event.nativeEvent.layout.height > tile + 0.5
            if (taller !== tall) setTall(taller)
          }}
        >
          {/* A tile's symbol 24 in its 28, about two thirds of it as Settings' own tiles draw theirs and as Telegram's
              (the owner's: one share on both; `--field-row-tile-symbol-size`) */}
          <IconDefaultsProvider size={leadingColor ? theme.length("--field-row-tile-symbol-size", 24) : theme.length("--field-row-icon-symbol-size", 24)} color={leadingColor ? "#ffffff" : disabled ? theme.colors.labelTertiary : theme.colors.accent}>
            {leading}
          </IconDefaultsProvider>
        </View>
      ) : null}
      {/* The text and what ends the row share the hairline: it starts at the text, as UIKit's separator inset. With an
          error the row is a column: the line of the label and the control, then the error across the row (the web's
          row grid: 12 above and below, the error 4 under the line) */}
      <View
        ref={ref}
        onLayout={
          fresh
            ? (event: LayoutChangeEvent) => {
                onRowLayout?.(event)
                place("main")?.(event)
              }
            : onRowLayout
        }
        style={[
          error != null ? styles.iosColumn : styles.iosMain,
          { minHeight: iosMinHeight(theme, description != null || error != null), paddingEnd: inset },
          error != null
            ? { paddingVertical: Math.max(descriptionPadding, (iosMinHeight(theme, true) - labelType.lineHeight - errorOffset - errorLine) / 2) }
            : { gap: below ? disclosureGap : gap },
        ]}
      >
        {/* Over the row's bottom edge, not under it: the row keeps its height, as the web's separator. It runs from the
            text to 20 before the group's end (the row's end inset), as Settings draws it on iOS 26 and 27 */}
        {last ? null : <View pointerEvents="none" style={[styles.iosSeparator, { backgroundColor: theme.colors.separator, end: plain ? 0 : inset }]} />}
        {probe}
        {line(
          <>
        <View {...unread(quiet)} onLayout={place("text")} style={[columns ? styles.column : fill ? styles.iosTextHug : styles.iosText, { paddingVertical: error != null ? 0 : textPadding }]}>
          <Text color={labelColor} style={labelType} onLayout={place("label")}>
            {label}
          </Text>
          {below ? (
            // Under the label, the lines touching as a subtitle cell's, at the text's start
            <Text color={secondary} style={labelType}>
              {value}
            </Text>
          ) : null}
          {description != null ? (
            <FieldDescription
              nativeID={fieldDescription?.descriptionId ?? descriptionId}
              color={secondary}
              style={[descriptionType, { marginTop: descriptionGap }]}
              containerStyle={{ marginTop: descriptionGap, opacity: disabled ? 0.5 : 1 }}
            >
              {description}
            </FieldDescription>
          ) : null}
        </View>
        {(value != null && !below) || valueMark != null || trailing != null || chevron ? (
          <View style={[fill || columns ? styles.endFill : styles.end, columns && !startsColumn ? styles.endAtEdge : null, { gap: disclosureGap }]}>
            {value != null && !below ? (
              // A long value wraps within the 60% the end takes, as the web's, rather than losing its end; set at the
              // row's end (a phone turns "right" over in a right-to-left layout itself, the web does not)
              <TextColorProvider value={valueColor === "accent" && !disabled ? theme.colors.accent : secondary}>
                <Text {...unread(quiet)} color={valueColor === "accent" && !disabled ? theme.colors.accent : secondary} style={[labelType, styles.shrink, { textAlign: Platform.OS === "web" && rtl ? "left" : "right" }]}>
                  {value}
                </Text>
              </TextColorProvider>
            ) : null}
            {valueMark != null ? (
              // The row's 8 after its value, as anything at the end
              <View style={styles.keep} onLayout={onMarkLayout}>
                {valueMark}
              </View>
            ) : null}
            {trailing != null ? (
              <View style={fill ? styles.grow : startsColumn ? styles.keepStart : styles.keep} onLayout={onTrailingLayout}>
                <RowEndContext.Provider value={rowEnd}>{trailing}</RowEndContext.Provider>
              </View>
            ) : null}
            {turn != null ? (
              // DisclosureGroup's chevron, as iOS 27.2 draws it in a list: the drill-in's glyph and size in the label's
              // color, a quarter turn down when open on SwiftUI's spring (0.5s, ω 12.6); or, as an accordion, down in
              // the drill-in's gray, a half turn up past the start side with the rows (the web Accordion's turn). It stands on the drill-ins' vertical, turning about it, so open it
              // ends where a switch does (native sets it 1.67 further out)
              <Animated.View
                style={[
                  styles.disclosure,
                  {
                    transform: [
                      {
                        rotate: turn.interpolate({
                          inputRange: [0, 1],
                          outputRange: accordion ? (rtl ? ["-90deg", "-270deg"] : ["90deg", "270deg"]) : ["0deg", rtl ? "-90deg" : "90deg"],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Disclosure size={20} color={disabled || accordion ? theme.colors.labelTertiary : theme.colors.text} style={mirrored(rtl)} />
              </Animated.View>
            ) : chevron ? (
              <Disclosure size={20} color={theme.colors.labelTertiary} style={[styles.disclosure, mirrored(rtl)]} />
            ) : null}
          </View>
        ) : null}
          </>,
        )}
        {error != null ? (
          <View nativeID={fieldDescription?.errorId} accessibilityLiveRegion="polite" style={[styles.iosError, { marginTop: errorOffset, gap: theme.length("--mobile-field-error-icon-gap", 4) }]}>
            <ExclamationMarkCircle
              size={theme.length("--mobile-field-error-icon-size", 16)}
              color={errorColor(theme)}
              style={{ marginTop: (errorLine - theme.length("--mobile-field-error-icon-size", 16)) / 2 }}
            />
            <Text color={errorColor(theme)} style={[styles.shrink, { fontSize: theme.length("--mobile-field-error-font-size", 15), lineHeight: errorLine }]}>
              {error}
            </Text>
          </View>
        ) : null}
      </View>
    </>
  )
}

/** Out of a screen reader's reach when the row's own element reads it (`quiet`). */
const unread = (quiet: boolean) => (quiet ? ({ accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants", "aria-hidden": true } as const) : null)

/** The danger ink of a form's error, as the web's FieldError (`--field-error-color`). */
const errorColor = (theme: Theme) => theme.color("--field-error-color", theme.color("--color-text-danger-outline", theme.color("--color-text-danger")))

function AndroidContent({
  handPress,
  handValue,
  valueColor,
  theme,
  label,
  description,
  descriptionId,
  leading,
  leadingColor,
  leadingSize,
  leadingMark = false,
  person = null,
  value,
  valuePlacement,
  valueMark,
  trailing,
  edgeControl = false,
  quiet = false,
  error,
  disabled,
  destructive,
  last,
  fresh = false,
}: ContentProps & {
  leadingColor?: string
  leadingMark?: false | "radio" | "checkbox"
  person?: "person" | "member" | null
  last: boolean
  handPress: RowEnd["press"]
  valueColor: "secondary" | "accent"
}) {
  const fieldDescription = useContext(FieldRowDescriptionContext)
  const who = person ? ANDROID_PERSON[person] : null
  // The description 4 under the label (the column's gap), or what a brand sets (`--list-row-description-gap-android`);
  // a person's status in its own box under the name
  const androidDescriptionGap = who ? 0 : description != null ? rowDescriptionGap(theme, styles.androidLabel, styles.androidDescription).gap - 4 : 0
  // A disabled row fades to half, as Android's rows do
  const dim = (color: string) => (disabled ? withAlpha(color, 0.5) : color)
  const danger = dangerText(theme)
  const ink = dim(destructive ? danger : theme.colors.text)
  // Android's row symbols are the text's ink over a light card and a gray over a dark one
  const symbol = dim(destructive ? danger : theme.scheme === "dark" ? theme.colors.labelSecondary : theme.colors.text)
  const tile = leading != null && !!leadingColor
  // A picture wider than the symbol's 24 (a photo, an avatar) keeps its own size 16 in, the text 14 past it, as
  // Telegram's choice row with a round icon (a 42 at 16, the words at 72); 0 for a symbol
  const [wide, setWide] = useState(() => (!tile && leadingSize != null && leadingSize > 24.5 ? leadingSize : 0))
  // A picture taller than the symbol's 24 keeps 8 over and under it; one of 40 or more (an avatar) makes Telegram's 64
  // row, centred in it (a 42 with 11 over and under)
  const [tall, setTall] = useState(() => (!tile && leadingSize != null && leadingSize > 24.5 ? leadingSize : 0))
  const picture = usePictureFrame(
    tile || leadingMark ? null : leading,
    useCallback((width: number, height: number) => {
      setWide((was) => {
        const next = width > 24.5 ? width : 0
        return Math.abs(next - was) > 0.5 ? next : was
      })
      setTall((was) => {
        const next = height > 24.5 ? height : 0
        return Math.abs(next - was) > 0.5 ? next : was
      })
    }, []),
  )
  // The row's first thing on the text line, 20 in (the owner's one vertical), the words (and the divider) after it at
  // its own gap: 64 after a symbol (20 past its 24, as Telegram's Power saving cells; the owner's, over TextCell's 26),
  // 67 after a tile (19 past its 28), 14 after a
  // picture (a person's 11), 62 after a radio's mark (22 past its 20) or 59 after a round checkbox's (19), as Telegram's
  // CheckBoxCell's; 20 with none
  const textStart =
    leading == null
      ? ANDROID_TEXT_INSET
      : wide > 0 && !tile && !leadingMark
        ? who
          ? who.inset + wide + who.gap
          : ANDROID_PICTURE_INSET + wide + ANDROID_PICTURE_GAP
        : tile
          ? ANDROID_TEXT_INSET + 28 + 19
          : leadingMark === "checkbox"
            ? ANDROID_TEXT_INSET + 20 + 19
            : leadingMark
              ? ANDROID_TEXT_INSET + 20 + 22
              : ANDROID_TEXT_INSET + 24 + ANDROID_SYMBOL_GAP
  // A value that ends the row ends on the row's end line, 20 in, as a select's value, a badge and a switch's track do
  // (Telegram's value at 17 and its switch at 22 differ; one line for all of them reads as one column)
  const valueEnd = ANDROID_INSET
  // At the end the value takes half the row at most, 16 from the label and from a control
  const { below, probe, onRowLayout, onMarkLayout, onTrailingLayout } = useValueBelow(valuePlacement, label, value, { label: styles.androidLabel, value: styles.androidLabel }, (widths) => {
    const end = 16 + widths.value + (valueMark != null ? 6 + widths.mark : 0) + (trailing != null ? 16 + widths.trailing : 0)
    return widths.value <= (widths.row - ANDROID_TEXT_INSET - ANDROID_INSET) * 0.5 + 0.5 && widths.label + end <= widths.row - textStart - valueEnd + 0.5
  }, handValue != null)
  // A field at the end fills the room after the label, as on iOS; a select opens from the whole row
  const [fill, setFill] = useState(false)
  const columns = useContext(ListOptionsContext)?.columns === true && trailing != null
  const startsColumn = columns && !edgeControl
  const rowEnd = useMemo<RowEnd>(() => ({ fill: setFill, press: handPress, align: startsColumn ? "start" : "end", valueColor, value: handValue }), [handPress, startsColumn, valueColor, handValue])
  const parts = (
    <>
      {leading == null ? null : leadingMark ? (
        <View {...unread(quiet)} style={[styles.androidMark, leadingMark === "checkbox" ? styles.androidMarkCheck : null]}>
          {leading}
        </View>
      ) : (
        <View
          {...unread(quiet)}
          ref={tile ? undefined : picture}
          style={tile ? [styles.androidTile, { backgroundColor: leadingColor, opacity: disabled ? 0.5 : 1 }] : [styles.androidIcon, wide > 0 ? (who ? { marginStart: who.inset - ANDROID_TEXT_INSET, marginEnd: who.gap } : styles.androidWide) : null, who && tall > 0 ? { marginTop: who.top, marginBottom: who.bottom } : tall > 0 ? { marginVertical: tall >= 40 ? Math.max(8, (64 - tall) / 2) : 8 } : null]}
          onLayout={
            tile
              ? undefined
              : (event) => {
                  const width = event.nativeEvent.layout.width
                  const next = width > 24.5 ? width : 0
                  if (Math.abs(next - wide) > 0.5) setWide(next)
                  const height = event.nativeEvent.layout.height
                  const taller = height > 24.5 ? height : 0
                  if (Math.abs(taller - tall) > 0.5) setTall(taller)
                }
          }
        >
          {tile && leadingColor ? <TileGradient color={leadingColor} rim={theme.scheme === "dark"} /> : null}
          <IconDefaultsProvider size={24} color={tile ? "#ffffff" : symbol}>
            {/* Over the gradient: a box of its own, as the browser paints a placed box over a bare drawing */}
            {tile && leadingColor ? <View>{leading}</View> : leading}
          </IconDefaultsProvider>
        </View>
      )}
      <View
        {...unread(quiet)}
        style={[
          columns ? [styles.androidTextHug, styles.column] : fill ? styles.androidTextHug : styles.androidText,
          // One line centred in the 50dp row (54 beside a text field: a card's input row); with a second line 12 above
          // and below (a 64dp row); a person's name and status in Telegram's boxes
          who
            ? { paddingTop: description != null ? who.nameTop : 0, paddingBottom: description != null ? who.foot : 0, gap: who.between }
            : { paddingVertical: error != null ? 0 : description != null || below ? 12 : fill ? 17 : 15 },
        ]}
      >
        {/* A person's name Regular, as the rows' labels beside it and iOS's (the owner's; Telegram sets it Medium) */}
        <Text color={ink} weight={fresh ? "semibold" : undefined} style={who ? { fontSize: who.name, lineHeight: 20 } : styles.androidLabel}>
          {label}
        </Text>
        {below ? (
          // A detail row: the value a 13sp gray line under the label
          <Text color={dim(theme.colors.labelSecondary)} style={[styles.androidDescription, styles.androidDescriptionDrop]}>
            {value}
          </Text>
        ) : null}
        {description != null ? (
          // 4 under the label (`--list-row-description-gap-android`), as far under its words as under its own first line's
          // at least (titleDescriptionGap); a larger gap a brand sets makes the row taller
          <FieldDescription
            nativeID={fieldDescription?.descriptionId ?? descriptionId}
            color={dim(theme.colors.labelSecondary)}
            style={[who ? { fontSize: who.status, lineHeight: 20 } : [styles.androidDescription, styles.androidDescriptionDrop], { marginTop: androidDescriptionGap }]}
            containerStyle={{ marginTop: androidDescriptionGap, opacity: disabled ? 0.5 : 1 }}
          >
            {description}
          </FieldDescription>
        ) : null}
      </View>
      {value != null && !below ? (
        // A value given as an element (a Text of the app's own) takes the value's color too, as iOS's
        // "secondary" is the secondary label, as iOS's and Android's other secondary words (a description, a chat's
        // preview), not Material's darker on-surface-variant
        <TextColorProvider value={dim(valueColor === "accent" ? accentText(theme) : theme.colors.labelSecondary)}>
          <Text {...unread(quiet)} color={dim(valueColor === "accent" ? accentText(theme) : theme.colors.labelSecondary)} numberOfLines={1} style={[styles.androidLabel, styles.androidValue, { marginEnd: valueEnd - ANDROID_INSET }]}>
            {value}
          </Text>
        </TextColorProvider>
      ) : null}
      {valueMark != null ? (
        // 6 after its value, as Telegram's lock after a cell's words; where no value ends the row, 16 after the label
        <View style={[styles.androidValueMark, { marginStart: value != null && !below ? 6 : 16 }]} onLayout={onMarkLayout}>
          {valueMark}
        </View>
      ) : null}
      {trailing != null ? (
        <View
          style={
            // A switch or a checkbox stays at the row's edge after the label's column (it stretches in a column cell)
            fill || startsColumn ? [styles.androidEndFill, startsColumn ? styles.androidEndStart : null] : columns ? [styles.androidEnd, styles.androidEndEdge] : styles.androidEnd
          }
          onLayout={onTrailingLayout}
        >
          <RowEndContext.Provider value={rowEnd}>{trailing}</RowEndContext.Provider>
        </View>
      ) : null}
    </>
  )
  return (
    <>
      {onRowLayout ? <View pointerEvents="none" onLayout={onRowLayout} style={styles.androidSpan} /> : null}
      {probe}
      {error != null ? (
        // The error a 13sp line of its own across the row, under the label and the field
        <View style={styles.androidColumn}>
          <View style={styles.androidLine}>{parts}</View>
          <Text nativeID={fieldDescription?.errorId} color={danger} accessibilityLiveRegion="polite" style={[styles.androidDescription, { marginTop: 4 }]}>
            {error}
          </Text>
        </View>
      ) : (
        parts
      )}
      {/* Android's divider; none under a row on a tile, as Telegram's settings menu (SettingCell draws none) */}
      {last || tile ? null : <View pointerEvents="none" style={[styles.androidDivider, { start: textStart, backgroundColor: divider(theme) }]} />}
    </>
  )
}

/** An Android section's description line under its header: 14 on an 18 line. */
const ANDROID_GROUP_DESCRIPTION = { fontSize: 14, lineHeight: 18 }

/**
 * What an Android section's description adds to the gap its header already leaves (`kept`), for a brand's step: the
 * lines `scale` times their size, as the system's font size draws them.
 */
const headerStep = (theme: Theme, header: { fontSize: number; lineHeight: number }, kept: number, scale: number) => {
  const grown = (line: { fontSize: number; lineHeight: number }) => ({ fontSize: line.fontSize * scale, lineHeight: line.lineHeight * scale })
  return Math.max(0, titleDescriptionGap(theme, grown(header), grown(ANDROID_GROUP_DESCRIPTION), kept) - kept)
}

/** A lifted row's copy: inert on the web, as a bar's copy (`copied`). */
const INERT = inertAs(true)

/** A row's props for its lifted copy: each element in them without its ref, no field focused and no menu open. */
function copiedProps(props: ListItemProps) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) out[key] = isValidElement(value) || Array.isArray(value) ? copied(value as ReactNode) : value
  return out
}

const styles = StyleSheet.create({
  // A row lifted as its menu's preview (iOS): hidden under its copy
  liftedOut: { opacity: 0 },
  // A ListStack that fills: the stack takes its parent's room, its last block the room left
  stackFill: { flexGrow: 1 },
  // Select's row chevrons (Select.tsx rowChevrons)
  pickerChevrons: { width: 8.5, height: 22, marginStart: -2, marginEnd: 2, alignItems: "center", justifyContent: "center", overflow: "visible" },
  // Android's picker row draws no mark: the menu's anchor at the row's end, the row placing the menu
  pickerAnchor: { width: 0, height: 22 },
  iosGroup: { overflow: "hidden", borderCurve: "continuous" },
  unclipped: { overflow: "visible", zIndex: 1 },
  iosMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  iosText: { flex: 1, minWidth: 0 },
  // Beside a field that fills the end the label keeps its own width
  iosTextHug: { flexShrink: 1, minWidth: 0 },
  iosColumn: { flex: 1, minWidth: 0, alignSelf: "stretch", justifyContent: "center" },
  iosLine: { flexDirection: "row", alignItems: "center" },
  iosError: { flexDirection: "row", alignItems: "flex-start" },
  iosSeparator: { position: "absolute", start: 0, end: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  messageText: { flex: 1, minWidth: 0, alignSelf: "stretch" },
  messageHead: { flexDirection: "row", alignItems: "flex-start" },
  messageWho: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "baseline", gap: 6 },
  // A column the head line's height, centring what ends the row along it: a taller box (a More's, a menu's anchor that
  // keeps to its own start) reaches as far over the line as under it
  messageEnd: { justifyContent: "center" },
  tile: { alignItems: "center", justifyContent: "center" },
  end: { flexDirection: "row", alignItems: "center", flexShrink: 1, maxWidth: "60%" },
  endFill: { flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0 },
  disclosure: { marginHorizontal: -5 },
  // Android's section: one card, 16 round; the header a 40dp row inside it (a header row), the footer under it
  // (a footer: 24 from the screen's edge, 10 above, 17 below)
  androidCard: { borderRadius: ANDROID_CARD_RADIUS, overflow: "hidden" },
  // The header: 15/20 Medium 14 under the card's top and 21 in, 6 under it to close its 40dp line
  // Telegram's HeaderCell at a card's top: a 40dp row, its words (a 20 line) centered in the box from 7 under the row's
  // top to its foot, their middle 23.5 under the card's top
  androidHeader: { minHeight: ANDROID_HEADER_ROW, paddingHorizontal: ANDROID_TEXT_INSET, paddingTop: ANDROID_HEADER_TOP, paddingBottom: ANDROID_HEADER_FOOT, fontSize: 14, lineHeight: 20 },
  androidDescriptionLine: { paddingHorizontal: ANDROID_TEXT_INSET, paddingBottom: 6, ...ANDROID_GROUP_DESCRIPTION },
  androidDescriptionAlone: { paddingTop: 14 },
  androidFooterType: { fontSize: 14, lineHeight: 18 },
  androidFooterLayout: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 17 },
  // A plain list's header band (32dp, its text 16 in), its description and its footer 20 in as the rows' text, the
  // footer on the band's gray as the space between sections
  androidBand: { height: 32, justifyContent: "center", paddingHorizontal: 16 },
  androidBandText: { fontSize: 14, lineHeight: 18 },
  androidDescriptionPlain: { paddingTop: 10 },
  androidFooterPlain: { paddingHorizontal: ANDROID_TEXT_INSET },
  androidRow: { flexDirection: "row", alignItems: "center", minHeight: 50, paddingStart: ANDROID_TEXT_INSET, paddingEnd: ANDROID_INSET },
  // A 24dp symbol at 20, a 28dp tile at 18 with a 24dp symbol, or a choice's 20dp mark at 22: the text at 64
  androidIcon: { minWidth: 24, minHeight: 24, alignItems: "center", justifyContent: "center", marginEnd: ANDROID_SYMBOL_GAP },
  androidWide: { marginStart: ANDROID_PICTURE_INSET - ANDROID_TEXT_INSET, marginEnd: ANDROID_PICTURE_GAP },
  androidMark: { width: 20, alignItems: "center", justifyContent: "center", marginEnd: 22 },
  // A round checkbox's words 60 in, as Telegram's CheckBoxCell (its 21 box at 21, the words 18 after it)
  androidMarkCheck: { marginEnd: 19 },
  androidTile: { width: 28, height: 28, borderRadius: 10, alignItems: "center", justifyContent: "center", marginEnd: 19 },
  androidText: { flex: 1, minWidth: 0, gap: 4 },
  androidTextHug: { flexShrink: 1, minWidth: 0, gap: 4 },
  androidColumn: { flex: 1, minWidth: 0, paddingVertical: 10 },
  androidLine: { flexDirection: "row", alignItems: "center" },
  androidLabel: { fontSize: 16, lineHeight: 20 },
  androidDescription: { fontSize: 13, lineHeight: ANDROID_DESCRIPTION_LINE },
  // Its first line as a TextView's with its font's padding: the box 0.7 taller over it
  androidDescriptionDrop: { paddingTop: ANDROID_DESCRIPTION_DROP },
  androidValue: { flexShrink: 1, maxWidth: "50%", marginStart: 16, textAlign: "right" },
  androidValueMark: { flexShrink: 0, alignItems: "center", justifyContent: "center" },
  androidEnd: { flexDirection: "row", alignItems: "center", justifyContent: "center", flexShrink: 0, marginStart: 16 },
  // A field that fills the end stretches across it
  androidEndFill: { flex: 1, minWidth: 0, justifyContent: "center", marginStart: 16 },
  // Android's divider from the words to the end line, 20 short of the card's end, as iOS's
  androidDivider: { position: "absolute", end: ANDROID_INSET, bottom: 0, height: StyleSheet.hairlineWidth },
  // The row's full width, for `auto` to measure against (an absolute child spans the padding box)
  androidSpan: { position: "absolute", start: 0, end: 0, top: 0, height: 0 },
  // Off to the side and unseen: the label and the value on one line each, at their own widths
  probe: { position: "absolute", top: 0, start: 0, width: 10000, alignItems: "flex-start", opacity: 0 },
  pair: { flexDirection: "row", alignItems: "center" },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  grow: { flex: 1, minWidth: 0 },
  // The label's column of a List with `columns`, the value starting after it
  column: { width: "40%", flexGrow: 0, flexShrink: 0 },
  keepStart: { flexShrink: 1, minWidth: 0, alignItems: "flex-start" },
  androidEndStart: { alignItems: "flex-start" },
  androidEndEdge: { marginStart: "auto" },
  endAtEdge: { justifyContent: "flex-end" },
  iosHeaderRow: { flexDirection: "row", alignItems: "flex-end", gap: 16 },
  unseen: { display: "none" },
  // Read, not seen: out of the row's flow, clipped to a point, in no color
  unreadWord: { position: "absolute", width: 1, height: 1, overflow: "hidden" },
  androidHeaderRow: { flexDirection: "row", alignItems: "flex-start", minHeight: ANDROID_HEADER_ROW, paddingHorizontal: ANDROID_TEXT_INSET, paddingTop: ANDROID_HEADER_TOP, paddingBottom: ANDROID_HEADER_FOOT, gap: 16 },
  androidHeaderTitle: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20 },
  androidHeaderTitleType: { fontSize: 14, lineHeight: 20 },
  // A header's action at its end: 13sp, as a HeaderCell's second text
  androidHeaderActionType: { fontSize: 13, lineHeight: 20 },
  // A prominent header: the title 16sp in the text color
  androidHeaderIncreased: { fontSize: 16, lineHeight: 20 },
  androidBandRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  // A row that is a Button: the button fills it, the hairline under it from the text's start
  actionRow: { alignSelf: "stretch" },
  actionSeparator: { position: "absolute", end: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  // A field row whose value is a line of its own
  stackedRow: { alignSelf: "stretch", flexDirection: "row", alignItems: "center" },
  stackedColumn: { flex: 1, minWidth: 0, alignSelf: "stretch" },
})
