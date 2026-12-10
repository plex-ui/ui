import { cloneElement, createContext, isValidElement, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from "react"
import {
  Animated,
  Easing,
  Platform,
  Text as NativeText,
  TextInput,
  View,
  StyleSheet,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import ArrowUpLg from "../../icons/plex/ArrowUpLg"
import ChevronDownLg from "../../icons/plex/ChevronDownLg"
import Mic from "../../icons/plex/Mic"
import Clip from "../../icons/plex/Clip"
import PlusLg from "../../icons/plex/PlusLg"
import { SoftBottomEdge, useAndroidGlass } from "../../internal/BarBackdrop"
import { Glass } from "../../internal/Glass"
import { MentionFieldContext } from "../../internal/mentionField"
import { useBrowserKeyboard, useKeyboardHeight, useKeyboardInset, useKeyboardPanel, useKeyboardPanelShown, useKeyboardRise } from "../../internal/keyboard"
import { Pressable } from "../../internal/Pressable"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Badge } from "../Badge/Badge"
import { formatConversationCount } from "../ConversationList/ConversationList"
import { BarItemContext, Button, type BarItemStyle, type ButtonProps } from "../Button/Button"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { Menu } from "../Menu/Menu"
import { textColor } from "../Text/Text"
import { useToolbarInsetSetter } from "../Toolbar/Toolbar"
import { OWN_FOOT_PARTS } from "../BottomSheet/context"

export type ComposerProps = {
  /** The text being written. */
  value: string
  onChangeText: (text: string) => void
  /** Sends the text: the send button, shown once there is text, and the keyboard's return on the web. */
  onSend?: () => void
  /**
   * Whether there is something to send, by default once the field has text: `true` sends a message of attachments
   * alone (the send shows, in place of the voice button, with the field empty), `false` holds it (while they upload).
   */
  canSend?: boolean
  /** @default "Message" */
  placeholder?: string
  /**
   * The "+": iOS's glass circle before the field; on Android Telegram's paperclip inside the field's end, before the
   * microphone, going while the field holds text as Telegram's makes room for the words. A press calls `onAdd`; with
   * `addMenu` (Menu items) it opens a menu, as Messages's "+" does.
   */
  onAdd?: () => void
  addMenu?: ReactNode
  /**
   * The "+"'s menu open, to set it from the app (controlled), with `onAddMenuOpenChange`: a screen restored with its
   * menu open opens it, and one the app leaves closes it. Without it the menu opens and closes on its own.
   */
  addMenuOpen?: boolean
  /** Called as the "+"'s menu opens or closes: a press on the "+", an item chosen, a press outside. */
  onAddMenuOpenChange?: (open: boolean) => void
  /** The name of the "+" for assistive technologies. @default "Add" */
  addLabel?: string
  /**
   * The "+" off alone, the rest of the composer on: drawn as the kit's disabled button, in its place, the field keeping
   * its width (a message that holds as many pictures as it can). `disabled` turns the whole composer off.
   */
  addDisabled?: boolean
  /**
   * The add button's icon instead of the plus (iOS) or the paperclip (Android): at the composer's one icon size
   * (`--composer-icon-size`: 20 on iOS, 24 on Android), so it matches the microphone in size and stroke; on iOS it is
   * the kit's glass Button, as a bar's.
   */
  addIcon?: ReactNode
  /**
   * A voice message: while the field is empty a microphone stands at the end, the kit's glass Button of 40 after the
   * field on iOS with the microphone at the composer's icon size, Telegram's microphone in the send's place in the field
   * on Android. Text turns it into send: on iOS the bar's prominent Button in the accent, and send leaves the field, so
   * the field keeps its width; on Android Telegram's filled circle. Without it an empty field shows no send on either.
   */
  onVoice?: () => void
  /** The microphone's name for assistive technologies. @default "Record Audio" */
  voiceLabel?: string
  /** The name of the send button. @default "Send" */
  sendLabel?: string
  /**
   * The send button's glyph: iOS's arrow up on both by default (on Android in Telegram's 36 circle, at iOS's glyph
   * size, the owner's: one chat on both). An app's own (a paper plane) at the same size.
   */
  sendIcon?: ReactNode
  /** Controls inside the field at its end, before the send button (Android: an emoji or a gallery button). */
  endAdornment?: ReactNode
  /** Content over the field, within the composer: a reply or an edit the message belongs to. */
  accessory?: ReactNode
  /**
   * The button that scrolls the transcript to its end, over the composer's end: on iOS the messenger's glass circle of
   * 40 with a chevron down, its end in line with the row's last button and 12 over the row; on Android a tonal icon
   * button of 40dp there. Pass it while the transcript is scrolled up from its end (it comes and goes with a fade), and
   * scroll there in its `onPress`. `count`, the messages come in while scrolled up, stands on it as the messenger's
   * unread badge: the kit's counter in the accent, centered over it on iOS with its top 7 over the button's (as the
   * messenger's, measured), at its top end corner on Android as Material's badge; a long count shortened as the
   * messenger's (1.5K, 12K). A screen reader reads it whole after the label ("Scroll to the End, 3"), so the label
   * leaves it out.
   */
  scrollButton?: { onPress: () => void; accessibilityLabel?: string; count?: number }
  /** The lines the field grows to before its text scrolls. @default 6 */
  maxLines?: number
  /**
   * Over the end of the screen: the transcript runs on under it, and its room is the bottom of `useToolbarInset`
   * (inside a `ToolbarInsetProvider`), as a floating bar's. Off, it takes its room at the end of the screen.
   * @default false
   */
  floating?: boolean
  /**
   * The screen's color under a floating composer: on iOS the transcript fades into it behind the composer, as the
   * messenger's edge does, and on Android it fills the composer's row, as Google Messages's (its conversation's
   * canvas: `messageCanvasColor`). Under a phone browser's keys it fills the page on down to its foot.
   * @default the screen's background
   */
  canvasColor?: string
  disabled?: boolean
  autoFocus?: boolean
  /** The field takes the focus: an EmojiKeyboard in the keyboard's place gives way to the keyboard. */
  onFocus?: () => void
  inputRef?: Ref<ComponentRef<typeof TextInput>>
  style?: StyleProp<ViewStyle>
  testID?: string
}

type Metrics = {
  /** The composer's sides and its gap under the field, with the keyboard up and without it. */
  side: number
  bottom: number
  gap: number
  height: number
  radius: number
  fontSize: number
  lineHeight: number
  textStart: number
  textEnd: number
}

/**
 * On iOS the messenger's composer, from its code: a glass circle of 40 before the field (and one after it, `onVoice`),
 * the kit's Buttons as a bar's items at the field's height, and a glass field capsule of 40, 6 apart; 26 from the
 * screen's sides and 28 from its bottom edge without the keyboard (its rest over a home indicator of 20: 18 in and 8
 * over it), 8 from the sides and over the keyboard with it; 17pt text 12 in, on lines of 20 with 1 between them (21),
 * 9.5 from the field's top and foot; its hint black at 40%. The send button in the field, there once there is text, a
 * 40×34 accent capsule 3 in from the field's end and foot (the bar's prominent Button at 34). Android takes iOS's
 * structure in Telegram's sizes and glass (its ChatActivityEnterView and ChatInputViewsContainer): the add a glass
 * circle of 44 before the field, the field a glass capsule 44 tall with corners of 22, 6 apart, 7 from the screen's
 * sides and 9 over the keyboard or the navigation bar; the text 18 on Roboto's line of 21.33, 16 in; the send a 36
 * circle in the primary 4 in from the field's end and foot once there is text, the microphone a glass circle of 44
 * after the field while it is empty.
 */
function metrics(theme: Theme, keyboard: boolean): Metrics {
  if (theme.isAndroid) {
    return { side: 7, bottom: 9, gap: 6, height: 44, radius: 22, fontSize: 18, lineHeight: 64 / 3, textStart: 16, textEnd: 16 }
  }
  return {
    side: keyboard ? 8 : 26,
    bottom: keyboard ? 8 : 28,
    gap: 6,
    height: 40,
    radius: 20,
    fontSize: 17,
    lineHeight: 21,
    textStart: 12,
    textEnd: 8,
  }
}

/** The room between what stands over the field (`accessory`, a reply or an edit) and the field. */
const ACCESSORY_GAP = 8

/** Where a Composer stands its parts, for a part of the app's own beside it: `useComposerMetrics`. */
export type ComposerMetrics = {
  /** From the screen's sides to the composer's row. */
  side: number
  /**
   * From the screen's bottom edge to the row's foot at rest, the safe area in it (iOS 28 over a home indicator of 34;
   * Android 9 over the navigation bar), or from the keyboard's top with it up (8 on iOS, 9 on Android).
   */
  bottom: number
  /** Between the row's circles and the field. */
  gap: number
  /** The field's height on one line, and its buttons'. */
  height: number
  /** The field's corner radius: a reply or an edit of the app's own over it takes it, as the field's own outline. */
  radius: number
  /** From what stands over the field (`accessory`) to the field. */
  accessoryGap: number
}

/**
 * From the screen's bottom edge to the composer's row with no keyboard: on iOS 6 into a home indicator's inset (28 over
 * its 34), 16 at the least, as a bottom bar; on Android 9 over the navigation bar
 */
const restBottomOf = (theme: Theme, inset: number) => (theme.isAndroid ? metrics(theme, false).bottom + inset : Math.max(16, inset - 6))

/**
 * A Composer's measures, for a part of the app's own that stands with it (a reply quoted over the field, as
 * `accessory`): iOS 26 from the sides and 28 from the bottom edge over a home indicator (8 and 8 with the keyboard up),
 * the circles 6 from the field, which is 40 tall with corners of 20; Android in Telegram's sizes, 7 from the sides
 * and 9 over the navigation bar or the keyboard, the circles 6 from the field, which is 44 tall with corners of 22.
 * `accessoryGap`: 8 between the accessory and the field on both.
 */
export function useComposerMetrics({ keyboard = false }: { keyboard?: boolean } = {}): ComposerMetrics {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { side, bottom, gap, height, radius } = metrics(theme, keyboard)
  return { side, bottom: keyboard ? bottom : restBottomOf(theme, insets.bottom), gap, height, radius, accessoryGap: ACCESSORY_GAP }
}

const SEND_IOS = { width: 40, height: 34, inset: 3 }
/**
 * The messenger's edge under its composer: the canvas at 85% (a wallpaper of one color) from 20 over the composer
 * down to the screen's end, fading in over its first 60 on its own curve (its alpha 0.287 at 24, 0.458 at 29.3, 0.745 at
 * 37.8, 0.898 at 44.7: here every 6), so nothing of the transcript shows through the field's glass.
 */
const EDGE_IOS = { over: 20, tail: 60, alpha: 0.85, stops: [0, 0.072, 0.144, 0.215, 0.287, 0.482, 0.684, 0.838, 0.92, 0.96, 1] }
/** The messenger's controls in the field's end: 32 wide, the last 4 from its end. */
const ADORNMENT_IOS = { width: 32, end: 4 }
/** The composer's disabled state, for the controls inside its field. */
const ComposerContext = createContext({ disabled: false })
/** Android's send: a circle of 36 4 in from the field's end and foot, in a slot of 44 (48 with its slop). */
const ANDROID_SEND = { size: 36, inset: 4, slop: 2 } as const

/**
 * A message's composer at the end of a chat screen, as iOS 27's Messages draws it: a "+" that adds (or opens a menu),
 * a field that grows with its text, and a send button in it once there is text. The "+" and the field are glass over
 * the transcript, on Android in its glass and Telegram's sizes, the send a circle in the primary color. Between its
 * parts touches reach what is under it.
 */
function ComposerRoot({
  value,
  onChangeText,
  onSend,
  canSend: ready,
  placeholder = "Message",
  onAdd,
  addMenu,
  addMenuOpen,
  onAddMenuOpenChange,
  addLabel = "Add",
  addDisabled = false,
  addIcon,
  onVoice,
  voiceLabel = "Record Audio",
  sendLabel = "Send",
  sendIcon,
  endAdornment,
  accessory,
  scrollButton,
  maxLines = 6,
  floating = false,
  canvasColor,
  disabled = false,
  autoFocus,
  onFocus,
  inputRef,
  style,
  testID,
}: ComposerProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  // In a MentionList: it hears the text, the caret and the keys, and the list stands over what the composer holds
  const mention = useContext(MentionFieldContext)
  const ownInput = useRef<ComponentRef<typeof TextInput> | null>(null)
  const setInput = (node: ComponentRef<typeof TextInput> | null) => {
    ownInput.current = node
    if (typeof inputRef === "function") inputRef(node)
    else if (inputRef) (inputRef as { current: ComponentRef<typeof TextInput> | null }).current = node
  }
  const changeText = useRef(onChangeText)
  changeText.current = onChangeText
  // A disabled composer takes no option's text, whatever reaches it
  const locked = useRef(disabled)
  locked.current = disabled
  const attachMention = mention?.attach
  useEffect(() => {
    if (!attachMention) return
    attachMention({ setText: (next) => (locked.current ? undefined : changeText.current(next)), input: () => ownInput.current, hostsPanel: true })
    return () => attachMention(null)
  }, [attachMention])
  const tellMention = mention?.text
  useEffect(() => {
    tellMention?.(value)
  }, [tellMention, value])
  const stateMention = mention?.state
  useEffect(() => {
    stateMention?.({ editable: !disabled })
  }, [stateMention, disabled])
  const insets = useSafeAreaInsets()
  // The keyboard: up, it moves the composer in to its own sides; a floating composer stands over it
  const keyboardHeight = useKeyboardHeight(true)
  const drawnKeyboard = useKeyboardInset()
  const web = Platform.OS === "web"
  // A panel in the keyboard's place (EmojiKeyboard) under it counts as the keyboard: its sides and gap over it
  const panel = useKeyboardPanel()
  // A phone browser's own keys (Safari's, Chrome's) count too: the composer takes its sides and its gap over them
  const browser = useBrowserKeyboard()
  const keyboard = keyboardHeight > 0 || panel > 0 || browser.height > 0
  const m = metrics(theme, keyboard)
  const icon = iconSize(theme)
  // The composer's buttons are the kit's Button, as a bar's items: on iOS 26's glass circles at the field's height for
  // the add and the microphone, the send the bar's prominent one in the accent, every glyph at the one icon size
  const barItem = useMemo<BarItemStyle>(
    () => ({ height: m.height, fontSize: m.fontSize, lineHeight: m.lineHeight, weight: "regular", prominentWeight: "semibold", iconSize: icon, gutter: (m.height - icon) / 2 }),
    [m.height, m.fontSize, m.lineHeight, icon],
  )
  // The messenger's send in the field: the prominent Button at 34, its icon in the middle of its 40
  const fieldSend = useMemo<BarItemStyle>(() => ({ ...barItem, height: SEND_IOS.height, gutter: (SEND_IOS.width - icon) / 2 }), [barItem, icon])
  // The keyboard drawn on the web (iOS): the composer moves with it, as a phone animates it with its keyboard, its sides
  // from their place at rest to their place over the keys as the keys rise (at once, it jumped at the first and the last
  // of the keyboard's frames)
  const rise = useKeyboardRise()
  const riding = web && !android && panel === 0 && drawnKeyboard > 0
  // A panel in the keyboard's place rises as the keys would: the composer rides it as it rides them
  const panelShown = useKeyboardPanelShown()
  const panelRising = panel > 0 && panelShown < panel
  const rest = metrics(theme, false)
  const side = riding ? rest.side + (m.side - rest.side) * rise : panelRising ? rest.side + (m.side - rest.side) * (panelShown / panel) : m.side
  const hasText = value.trim().length > 0
  // Something to send: the text, or what the app says (an attachment alone, or nothing while it uploads)
  const sendable = ready ?? hasText
  const canSend = sendable && !disabled && onSend != null

  // The field's lines: as many as its text takes (a hidden copy of it measures them), up to `maxLines`. On a phone the
  // copy's own lines give their count and height, as larger text scales them (on Android 14 not in proportion to the
  // font scale); a browser counts them by its height
  const { fontScale } = useWindowDimensions()
  const [textLayout, setTextLayout] = useState<{ count: number; line: number } | null>(null)
  const [measured, setMeasured] = useState(0)
  // The "+"'s menu open on its own (uncontrolled), so Android's paperclip stays while it is
  // At a larger text size (ThemeProvider `textScale`) the field's text and its lines grow with it
  const line = textLayout?.line ?? theme.textSize(m.lineHeight) * (web ? 1 : fontScale)
  const counted = textLayout ? textLayout.count : measured > 0 ? Math.round(measured / line) : 1
  const lines = Math.min(Math.max(1, maxLines), Math.max(1, counted))
  const fieldHeight = Math.max(m.height + theme.lineGrowth(m.lineHeight), lines * line + (m.height - m.lineHeight))

  // Under the field: the keyboard's own room, else the screen's end (iOS stands it 28 from the edge of a phone with a
  // home indicator, as a bottom bar; Android over its navigation bar). A docs stage ends the screen over its drawn
  // keyboard with the safe area still under it, as a bar keeps its inset over the keys, so there it stays under the
  // composer too
  const restBottom = restBottomOf(theme, insets.bottom)
  const bottom = !keyboard
    ? restBottom
    : riding
      ? // Over the drawn keyboard: it stays at its place at rest until the keys pass it, then rides its gap over them
        Math.max(restBottom, drawnKeyboard + m.bottom) - Math.max(0, drawnKeyboard - insets.bottom)
      : panelRising
        ? Math.max(restBottom, panelShown + m.bottom) - panelShown
        : m.bottom + (web && drawnKeyboard > 0 ? insets.bottom : 0)
  // Floating on iOS, it stands over the keyboard: the window does not resize for it (an Android window does, and a
  // docs stage ends its screen over the drawn one). In a phone's browser the page does not resize either: it stands
  // over the visible window's foot, by as much as the keys reach over its own container (the whole page, or a box
  // that ends above them, as a docs stage or a screen sized to the visible window)
  const root = useRef<ComponentRef<typeof View>>(null)
  const [over, setOver] = useState(0)
  const lift = !floating ? 0 : Platform.OS === "ios" ? keyboardHeight : web && browser.height > 0 ? over : 0
  // A phone's browser pans the whole page up to the field as its keys come up, the screen's bar and the transcript's
  // top going off the screen. A floating composer stands over the keys itself, so the page goes back where it was, as
  // a messenger's screen stays put over its keyboard; not a page that scrolls by itself. The keys' reach over the
  // container is read again as the container resizes with them
  useEffect(() => {
    if (!web || !floating || browser.height === 0) return
    const page = globalThis as unknown as {
      scrollY: number
      scrollTo(x: number, y: number): void
      visualViewport?: { offsetTop: number; height: number }
      ResizeObserver?: new (callback: () => void) => { observe(target: unknown): void; disconnect(): void }
      requestAnimationFrame(callback: () => void): number
      cancelAnimationFrame(frame: number): void
      document: {
        activeElement: unknown
        documentElement: { scrollHeight: number; clientHeight: number }
        addEventListener(type: string, listener: () => void, options: { capture: boolean; passive: boolean }): void
        removeEventListener(type: string, listener: () => void, options: { capture: boolean }): void
      }
    }
    const node = root.current as unknown as { contains?: (other: unknown) => boolean; parentElement?: { getBoundingClientRect(): { bottom: number } } | null } | null
    const { scrollHeight, clientHeight } = page.document.documentElement
    if (page.scrollY > 0 && scrollHeight <= clientHeight + 1 && node?.contains?.(page.document.activeElement)) page.scrollTo(0, 0)
    const container = node?.parentElement
    const measure = () => {
      const view = page.visualViewport
      const foot = container?.getBoundingClientRect().bottom
      setOver(view && foot != null ? Math.max(0, Math.round(foot - view.offsetTop - view.height)) : browser.lift)
    }
    // Once a frame at most: the container's resizing, and any scroll round it (the page's, a box it stands in) that
    // moves it over the keys without resizing it
    let frame: number | null = null
    const later = () => {
      if (frame == null) frame = page.requestAnimationFrame(() => {
        frame = null
        measure()
      })
    }
    later()
    const watch = container && page.ResizeObserver ? new page.ResizeObserver(later) : null
    if (container) watch?.observe(container)
    page.document.addEventListener("scroll", later, { capture: true, passive: true })
    return () => {
      watch?.disconnect()
      page.document.removeEventListener("scroll", later, { capture: true })
      if (frame != null) page.cancelAnimationFrame(frame)
    }
  }, [web, floating, browser])
  // Its room at the screen's end, for the transcript to end clear of it: its height and, raised, the keyboard under it
  const setInset = useToolbarInsetSetter()
  const [height, setHeight] = useState(0)
  useEffect(() => {
    if (!floating || !setInset || !height) return
    setInset("bottom", height + lift)
  }, [floating, setInset, height, lift])
  useEffect(() => {
    if (!floating || !setInset) return
    return () => setInset("bottom", 0)
  }, [floating, setInset])
  const onLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)

  const send = () => {
    if (canSend) onSend?.()
  }
  // On the web a press on its buttons took the focus from the field as it began: the keyboard went, the composer moved
  // from under the pointer and the press was lost. They leave the field its focus, as a phone's buttons leave its
  // keyboard up
  const keepFocus = (event: { target: unknown; preventDefault: () => void }) => {
    const tag = (event.target as { tagName?: string } | null)?.tagName
    if (tag !== "TEXTAREA" && tag !== "INPUT") event.preventDefault()
  }
  const textStyle = { fontSize: theme.textSize(m.fontSize), lineHeight: theme.textSize(m.lineHeight), ...theme.font("regular") }
  // Disabled, its glass and its field stay as they are and only what is in them dims, as a disabled control's content
  // does: iOS's tertiary label (the kit's disabled button label), Material's on-surface at 38%
  const dimmed = disabledInk(theme)
  const textColorValue = disabled ? dimmed : android ? theme.material.onSurface : theme.colors.text
  // Android's field: Telegram's glass island over the screen (the bar controls' glass), unless a brand sets the field's
  // own fill (a screen of that gray, grouped, would hide it: the field takes its cards' color there)
  const androidGlass = useAndroidGlass("bar", canvasColor ?? theme.material.surface)
  const fieldFill = android ? theme.color("--composer-field-background", androidGlass.backgroundColor as string) : undefined
  // Android's hint in the secondary label, as Telegram's light hint and Android's other secondary words; a brand's own on both
  const placeholderColor = disabled ? dimmed : theme.color("--composer-placeholder-color", android ? theme.colors.labelSecondary : withAlpha(theme.colors.text, 0.4))
  // The add's and the microphone's glyphs in the ink on both, as iOS's glass circles (the owner's: Android as iOS; it
  // was Telegram's light gray, chat_messagePanelIcons)
  const iconColor = disabled ? dimmed : theme.colors.text
  // The send's glyph at iOS's size on both (`--control-icon-size-lg`, 20): Material's plane at 24 nearly filled
  // Telegram's 36 circle
  // (a brand's `--composer-icon-size` first, as iOS's send takes it: Codex on 0.187.0)
  const sendGlyph = theme.length("--composer-icon-size", theme.length("--control-icon-size-lg", 20))

  const addButton = (() => {
    if (!onAdd && addMenu == null) return null
    const addOff = disabled || addDisabled
    const addColor = addOff ? dimmed : iconColor
    const button = android ? (
      // A glass circle of its own before the field, as iOS's "+"
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={addLabel}
        accessibilityState={{ disabled: addOff }}
        onPress={addMenu == null ? onAdd : undefined}
        disabled={addOff}
        style={[styles.androidCircle, androidGlass, { width: m.height, height: m.height, borderRadius: m.height / 2, backgroundColor: fieldFill }]}
        testID={testID ? `${testID}-add` : undefined}
      >
        {addIcon != null ? (
          <IconDefaultsProvider size={icon} color={addColor}>
            {addIcon}
          </IconDefaultsProvider>
        ) : (
          <Clip size={icon} color={addColor} />
        )}
      </Pressable>
    ) : (
      <ComposerButton
        bar={barItem}
        uniform
        variant="ghost"
        accessibilityLabel={addLabel}
        onPress={addMenu == null ? onAdd : undefined}
        disabled={addOff}
        style={styles.end}
        testID={testID ? `${testID}-add` : undefined}
      >
        {addIcon ?? <PlusLg />}
      </ComposerButton>
    )
    if (addMenu == null) return button
    return (
      <Menu
        open={addMenuOpen}
        onOpenChange={(open) => {
          onAddMenuOpenChange?.(open)
        }}
      >
        <Menu.Trigger>{button}</Menu.Trigger>
        <Menu.Content align="start">
          {addMenu}
        </Menu.Content>
      </Menu>
    )
  })()

  const input = (
    <View style={styles.inputBox}>
      {/* Under the field's text, it lets touches through to the field */}
      <View
        pointerEvents="none"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.mirror}
      >
        <NativeText
          onLayout={web ? (event) => setMeasured(event.nativeEvent.layout.height) : undefined}
          onTextLayout={
            web
              ? undefined
              : (event) => {
                  const shown = event.nativeEvent.lines
                  if (!shown.length) return
                  const next = { count: shown.length, line: shown[0].height }
                  setTextLayout((current) => (current && current.count === next.count && current.line === next.line ? current : next))
                }
          }
          style={textStyle}
        >
          {/* A last empty line keeps its height: Text drops a trailing line break */}
          {`${value || placeholder || " "}​`}
        </NativeText>
      </View>
      <TextInput
        ref={setInput}
        value={value}
        onChangeText={onChangeText}
        onSelectionChange={mention ? (event) => mention.select(event.nativeEvent.selection) : undefined}
        placeholder={placeholder}
        placeholderTextColor={placeholderColor}
        multiline
        editable={!disabled}
        autoFocus={autoFocus}
        onFocus={() => {
          mention?.state({ focused: true })
          onFocus?.()
        }}
        onBlur={mention ? () => mention.state({ focused: false }) : undefined}
        accessibilityLabel={placeholder}
        // The web's return sends, as a desktop chat's; a phone's return is a new line
        onKeyPress={
          Platform.OS === "web"
            ? (event) => {
                const native = event.nativeEvent as unknown as { key: string; shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; isComposing?: boolean; keyCode?: number }
                // The return that ends an input method's composition picks its word; it does not send
                if (native.isComposing || native.keyCode === 229) return
                // An open mention list takes its keys (↑ ↓ ↩ ⇥ Esc): ↩ takes an option, it does not send
                if (mention?.keyDown(native.key, native)) {
                  ;(event as unknown as { preventDefault: () => void }).preventDefault()
                  return
                }
                if (native.key === "Enter" && !native.shiftKey && canSend) {
                  ;(event as unknown as { preventDefault: () => void }).preventDefault()
                  send()
                }
              }
            : undefined
        }
        style={[
          styles.input,
          textStyle,
          { color: textColorValue, height: lines * line, paddingVertical: 0 },
          Platform.OS === "web" ? ({ outlineStyle: "none", resize: "none" } as unknown as ViewStyle) : null,
        ]}
        testID={testID ? `${testID}-input` : undefined}
      />
    </View>
  )

  // A voice message while the field is empty: a glass circle after the field; with text it goes, as the messenger's
  // slides off the screen, and the field runs on to the composer's end, the send in it
  const voice = onVoice != null && !hasText && !sendable
  const voiceButton = !voice ? null : android ? (
    // The microphone in the icons' ink, in a glass circle of 44 as the add's
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={voiceLabel}
      onPress={onVoice}
      disabled={disabled}
      style={[styles.androidCircle, androidGlass, { width: m.height, height: m.height, borderRadius: m.height / 2, backgroundColor: fieldFill }]}
      testID={testID ? `${testID}-voice` : undefined}
    >
      <Mic size={icon} color={iconColor} />
    </Pressable>
  ) : (
    <ComposerButton bar={barItem} uniform variant="ghost" accessibilityLabel={voiceLabel} onPress={onVoice} disabled={disabled} style={styles.end} testID={testID ? `${testID}-voice` : undefined}>
      <Mic />
    </ComposerButton>
  )

  // The send only while there is something to send, as iOS's; on Android Telegram's circle
  const sendButton = android ? !sendable ? null : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sendLabel}
      accessibilityState={{ disabled: !canSend }}
      onPress={send}
      disabled={!canSend}
      // Its touch is a slot of 44, as Telegram's, 48 with its slop, and not the circle's 36 alone (Codex on 0.164.0)
      hitSlop={ANDROID_SEND.slop}
      style={[styles.androidSend, { width: m.height, height: m.height }]}
      testID={testID ? `${testID}-send` : undefined}
    >
      <View
        style={[
          styles.androidSend,
          // Telegram's send: a circle of 36 in the primary, 4 in from the field's end and foot; in a composer turned off,
          // Material's disabled filled button: the container in the text color at 12%, the icon at 38%
          {
            width: ANDROID_SEND.size,
            height: ANDROID_SEND.size,
            borderRadius: ANDROID_SEND.size / 2,
            backgroundColor: canSend ? theme.material.primary : withAlpha(theme.material.onSurface, 0.12),
          },
        ]}
      >
        <IconDefaultsProvider size={sendGlyph} color={canSend ? theme.material.onPrimary : withAlpha(theme.material.onSurface, 0.38)}>
          {sendIcon ?? <ArrowUpLg />}
        </IconDefaultsProvider>
      </View>
    </Pressable>
  ) : sendable ? (
    <ComposerButton
      bar={fieldSend}
      variant="solid"
      accessibilityLabel={sendLabel}
      onPress={send}
      disabled={!canSend}
      style={[styles.end, { margin: SEND_IOS.inset }]}
      testID={testID ? `${testID}-send` : undefined}
    >
      {sendIcon ?? <ArrowUpLg />}
    </ComposerButton>
  ) : null

  const fieldContent = (
    <>
      <View style={[styles.fieldText, { paddingStart: m.textStart, paddingEnd: endAdornment || sendable ? 0 : m.textEnd }]}>
        <View style={{ paddingVertical: (m.height - m.lineHeight) / 2 }}>{input}</View>
      </View>
      {endAdornment != null ? (
        <View style={[styles.adornment, { height: m.height, marginEnd: android ? 0 : ADORNMENT_IOS.end }]}>
          <ComposerContext.Provider value={{ disabled }}>{endAdornment}</ComposerContext.Provider>
        </View>
      ) : null}
      {/* The send in the field's end */}
      {sendButton}
    </>
  )
  const field = android ? (
    <View style={[styles.field, androidGlass, { minHeight: fieldHeight, borderRadius: m.radius, backgroundColor: fieldFill }]}>
      {fieldContent}
    </View>
  ) : (
    <Glass radius={m.radius} style={[styles.field, { minHeight: fieldHeight, borderRadius: m.radius }]}>
      {fieldContent}
    </Glass>
  )

  return (
    <View
      ref={root}
      testID={testID}
      pointerEvents="box-none"
      onLayout={onLayout}
      {...(web ? ({ onMouseDown: keepFocus } as object) : null)}
      style={[
        styles.root,
        { paddingHorizontal: side, paddingBottom: bottom, paddingTop: android ? 8 : 0 },
        floating ? [styles.floating, { bottom: lift }] : null,
        style,
      ]}
    >
      {floating && !android ? (
        // The canvas over the transcript behind the composer, fading in from 20 over it (a dimmed composer keeps it)
        <SoftBottomEdge
          fill={withAlpha(canvasColor ?? theme.colors.background, EDGE_IOS.alpha)}
          top={EDGE_IOS.tail - EDGE_IOS.over}
          tail={EDGE_IOS.tail}
          blur={0}
          stops={EDGE_IOS.stops}
        />
      ) : null}
      {floating && web && lift > 0 ? (
        // Over a phone browser's keys the page runs on under the browser's own see-through bars to its foot: the canvas
        // fills it whole, as a messenger's composer stands on its keys with nothing of the transcript under it
        <View pointerEvents="none" style={[styles.under, { height: lift, backgroundColor: canvasColor ?? theme.colors.background }]} />
      ) : null}
      {mention?.panel != null && !disabled ? (
        <View pointerEvents="box-none" style={styles.accessory}>
          {mention.panel}
        </View>
      ) : null}
      {accessory != null ? (
        <View pointerEvents="box-none" style={[styles.accessory, disabled ? styles.disabled : null]}>
          {accessory}
        </View>
      ) : null}
      <View pointerEvents="box-none" style={[styles.row, { gap: m.gap }]}>
        {addButton}
        {field}
        {voiceButton}
      </View>
      <ScrollButton
        shown={scrollButton != null}
        onPress={scrollButton?.onPress}
        label={scrollButton?.accessibilityLabel ?? "Scroll to the End"}
        count={scrollButton?.count}
        bar={barItem}
        style={{ end: side, marginBottom: SCROLL_BUTTON.over - (android ? 8 : 0) }}
        testID={testID ? `${testID}-scroll` : undefined}
      />
    </View>
  )
}
ComposerRoot.displayName = "Composer"

/** The messenger's button over its composer's end: 12 over the row; it comes and goes in 200ms. */
const SCROLL_BUTTON = { over: 12, duration: 200 }

/**
 * The button that scrolls the transcript to its end: the composer's glass circle with a chevron down on iOS, a tonal
 * icon button on Android; it fades and grows in from 80% while it comes, and the other way as it goes, touches passing
 * through it once it is gone. Its last press keeps working through its fade out.
 */
function ScrollButton({
  shown,
  onPress,
  label,
  count,
  bar,
  style,
  testID,
}: {
  shown: boolean
  onPress?: () => void
  label: string
  count?: number
  bar: BarItemStyle
  style: ViewStyle
  testID?: string
}) {
  const theme = useTheme()
  const reduceMotion = theme.reducedMotion
  const [progress] = useState(() => new Animated.Value(shown ? 1 : 0))
  const [scale] = useState(() => progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }))
  const [present, setPresent] = useState(shown)
  const last = useRef(onPress)
  useEffect(() => {
    if (onPress) last.current = onPress
  })
  if (shown && !present) setPresent(true)
  // Its count, kept through its fade out as its press is
  const [kept, setKept] = useState(count)
  if (shown && count !== kept) setKept(count)
  const unread = kept != null && kept > 0 ? Math.round(kept) : 0
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: shown ? 1 : 0,
      duration: reduceMotion ? 0 : SCROLL_BUTTON.duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    })
    animation.start(({ finished }) => {
      if (finished && !shown) setPresent(false)
    })
    return () => animation.stop()
  }, [shown, progress, reduceMotion])
  if (!present) return null
  const press = () => last.current?.()
  const named = unread > 0 ? `${label}, ${unread}` : label
  return (
    <Animated.View
      pointerEvents={shown ? "box-none" : "none"}
      style={[
        styles.scroll,
        style,
        { opacity: progress, transform: [{ scale }] },
      ]}
    >
      {theme.isAndroid ? (
        <Button uniform variant="soft" color="secondary" size="md" accessibilityLabel={named} onPress={press} testID={testID}>
          <ChevronDownLg />
        </Button>
      ) : (
        <ComposerButton bar={bar} uniform variant="ghost" accessibilityLabel={named} onPress={press} testID={testID}>
          <ChevronDownLg />
        </ComposerButton>
      )}
      {unread > 0 ? (
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={[styles.scrollBadge, theme.isAndroid ? styles.scrollBadgeEnd : styles.scrollBadgeTop]}
          testID={testID ? `${testID}-count` : undefined}
        >
          <Badge variant="counter">{formatConversationCount(unread)}</Badge>
        </View>
      ) : null}
    </Animated.View>
  )
}

/**
 * The composer's icons at one size, so at one stroke (the kit draws its icons with a stroke of 2 on 24): the control
 * scale's lg (20) on iOS, where iOS 27.2's plus stands 14.7pt tall in its circle (PlusLg at 20), and its 2xl (24) on
 * Android, Material's; `--composer-icon-size`. A messenger's paperclip and microphone are taller (23 and 24pt) but
 * thinner: the kit's set draws them at the plus's size and stroke rather than thicker. The iOS buttons take it as their
 * bar's icon size.
 */
function iconSize(theme: Theme): number {
  return theme.length("--composer-icon-size", theme.isAndroid ? theme.length("--control-icon-size-2xl", 24) : theme.length("--control-icon-size-lg", 20))
}

/**
 * A button of the composer: the kit's Button as a bar's item (BarItemContext), so it draws as the Toolbar's do, glass
 * for a ghost one and the prominent accent for a solid one, at the bar's height and icon size. A Menu.Trigger gives
 * it its press and its popup state through its props.
 */
function ComposerButton({ bar, ...props }: ButtonProps & { bar: BarItemStyle }) {
  return (
    <BarItemContext.Provider value={bar}>
      <Button {...props} />
    </BarItemContext.Provider>
  )
}

export type ComposerAdornmentProps = {
  /** The icon, at the field's icon size. */
  icon: ReactNode
  /** Its name for assistive technologies. */
  accessibilityLabel: string
  onPress?: () => void
  disabled?: boolean
  testID?: string
}

/**
 * A control inside the field's end (`endAdornment`): Google Messages' emoji and gallery, a 24dp icon in the variant
 * gray in a 48dp target; on iOS the messenger's emoji button, an icon in the secondary gray (black at 50%) 32 wide and
 * the field's height, the last 4 from the field's end (before the send once there is text); at the composer's one icon
 * size (20 on iOS, 24 on Android).
 */
function ComposerAdornment({ icon, accessibilityLabel, onPress, disabled: ownDisabled, testID }: ComposerAdornmentProps) {
  const theme = useTheme()
  // A disabled composer stops the controls in its field too, their icons dimmed as its own
  const composer = useContext(ComposerContext)
  const disabled = ownDisabled || composer.disabled
  const android = theme.isAndroid
  const size = iconSize(theme)
  // The secondary label on both, as Telegram's composer icons
  const color = disabled ? disabledInk(theme) : textColor(theme, "secondary")
  const slot = (
    <IconSlot size={size} color={color}>
      {icon}
    </IconSlot>
  )
  // An icon in a color of its own (or drawn by the app) is dimmed as a whole, by the disabled ink's alpha: Material's
  // 38%, iOS's tertiary label's 30%
  const ownInk = !isValidElement<{ color?: string }>(icon) || icon.props.color != null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      hitSlop={android ? undefined : 4}
      style={[styles.adornmentButton, android ? { width: 48, height: 56 } : { width: ADORNMENT_IOS.width, height: 40 }]}
      testID={testID}
    >
      {disabled && ownInk ? <View style={{ opacity: android ? 0.38 : 0.3 }}>{slot}</View> : slot}
    </Pressable>
  )
}
ComposerAdornment.displayName = "Composer.Adornment"

/**
 * What a disabled composer draws its words and icons in: iOS's tertiary label, the kit's disabled button label
 * (`--button-mobile-disabled-color`), and Material's on-surface at 38%.
 */
function disabledInk(theme: Theme): string {
  return theme.isAndroid ? withAlpha(theme.material.onSurface, 0.38) : theme.color("--button-mobile-disabled-color", theme.colors.labelTertiary)
}

/** An icon element at a size and color, unless it sets its own. */
function IconSlot({ size, color, children }: { size: number; color: string; children: ReactNode }) {
  if (!isValidElement<{ size?: number; color?: string }>(children)) return <>{children}</>
  return cloneElement(children, { size: children.props.size ?? size, color: children.props.color ?? color })
}

export const Composer = Object.assign(ComposerRoot, { Adornment: ComposerAdornment })
// In a sheet's Footer the composer stands by its own measures, as at a screen's foot
OWN_FOOT_PARTS.add(ComposerRoot)

const styles = StyleSheet.create({
  root: { alignSelf: "stretch" },
  scroll: { position: "absolute", bottom: "100%" },
  // The count over the button: centered on its top edge (a counter of 20.666), as the messenger's; on Android over its
  // top end corner, as Material's badge on an icon
  scrollBadge: { position: "absolute" },
  // Boxes wider than the button, so a long count keeps its digits: centered over it on iOS, from its end on Android
  scrollBadgeTop: { top: -7, left: -100, right: -100, flexDirection: "row", justifyContent: "center" },
  scrollBadgeEnd: { top: -4, end: -4, width: 200, flexDirection: "row", justifyContent: "flex-end" },
  under: { position: "absolute", top: "100%", left: 0, right: 0 },
  floating: { position: "absolute", left: 0, right: 0 },
  disabled: { opacity: 0.5 },
  accessory: { marginBottom: ACCESSORY_GAP },
  row: { flexDirection: "row", alignItems: "flex-end" },
  field: { flex: 1, flexDirection: "row", alignItems: "flex-end", borderCurve: "continuous", overflow: "hidden" },
  fieldText: { flex: 1, minWidth: 0 },
  inputBox: { position: "relative" },
  mirror: { position: "absolute", start: 0, end: 0, top: 0, opacity: 0 },
  input: { margin: 0, padding: 0, textAlignVertical: "top" },
  adornment: { flexDirection: "row", alignItems: "center" },
  androidCircle: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  // A button stands on the row's foot and the field's, as the field grows (a Button stands at its top by default)
  end: { alignSelf: "flex-end" },
  androidSend: { alignItems: "center", justifyContent: "center" },
  adornmentButton: { alignItems: "center", justifyContent: "center" },
})
