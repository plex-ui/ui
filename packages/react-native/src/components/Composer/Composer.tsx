import { cloneElement, createContext, isValidElement, useContext, useEffect, useState, type ComponentRef, type ReactNode, type Ref } from "react"
import {
  Platform,
  Text as NativeText,
  TextInput,
  View,
  StyleSheet,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import ArrowUpLg from "../../icons/plex/ArrowUpLg"
import Mic from "../../icons/plex/Mic"
import PlusCircle from "../../icons/plex/PlusCircle"
import PlusLg from "../../icons/plex/PlusLg"
import { Glass } from "../../internal/Glass"
import { useKeyboardHeight, useKeyboardInset, useKeyboardPanel, useKeyboardRise } from "../../internal/keyboard"
import { Pressable } from "../../internal/Pressable"
import { withAlpha } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { MaterialSend } from "../Icon/material"
import { Menu } from "../Menu/Menu"
import { textColor } from "../Text/Text"
import { useToolbarInsetSetter } from "../Toolbar/Toolbar"

export type ComposerProps = {
  /** The text being written. */
  value: string
  onChangeText: (text: string) => void
  /** Sends the text: the send button, shown once there is text, and the keyboard's return on the web. */
  onSend?: () => void
  /** @default "Message" */
  placeholder?: string
  /**
   * The "+": iOS's glass circle before the field, Android's add inside the field's start. A press calls `onAdd`;
   * with `addMenu` (Menu items) it opens a menu, as Messages's "+" does.
   */
  onAdd?: () => void
  addMenu?: ReactNode
  /** The name of the "+" for assistive technologies. @default "Add" */
  addLabel?: string
  /**
   * The add button's icon instead of the plus: a paperclip, as a messenger attaches. iOS draws it at 28 (a messenger's
   * paperclip stands 23pt tall in its circle of 40), Android at 24.
   */
  addIcon?: ReactNode
  /**
   * A voice message: while the field is empty a microphone stands at the end, a glass circle of 40 after the field on
   * iOS with the microphone at 30, 24pt tall (as a messenger's), the end button in the primary container on Android
   * (Google Messages'). Text turns it into
   * send: on iOS the circle fills with the accent and send leaves the field, so the field keeps its width.
   */
  onVoice?: () => void
  /** The microphone's name for assistive technologies. @default "Record Audio" */
  voiceLabel?: string
  /** The name of the send button. @default "Send" */
  sendLabel?: string
  /** Controls inside the field at its end, before the send button (Android: an emoji or a gallery button). */
  endAdornment?: ReactNode
  /** Content over the field, within the composer: a reply or an edit the message belongs to. */
  accessory?: ReactNode
  /** The lines the field grows to before its text scrolls. @default 6 */
  maxLines?: number
  /**
   * Over the end of the screen: the transcript runs on under it, and its room is the bottom of `useToolbarInset`
   * (inside a `ToolbarInsetProvider`), as a floating bar's. Off, it takes its room at the end of the screen.
   * @default false
   */
  floating?: boolean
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
 * On iOS a messenger's composer measured at 3x: a glass circle of 40 before the field (and one after it, `onVoice`) and
 * a glass field capsule of 40, 6 apart; 26 from the screen's sides and 28 from its bottom edge without the keyboard (a
 * bottom bar's place), 8 from the sides and over the keyboard with it; 17pt text 12 in. The send button in the field is
 * Messages' (iOS 27.2), a 38×28 accent capsule 6 in from the field's end, there once there is text. Google Messages on
 * Android: a field capsule of 56 in the surface container, its add 24 from its start and the text at 49.5, 16sp on
 * 24; the send button a 56dp circle in the primary 8 from it; 8 from the screen's sides and over the keyboard or the
 * navigation bar.
 */
function metrics(theme: Theme, keyboard: boolean): Metrics {
  if (theme.isAndroid) {
    return { side: 8, bottom: 8, gap: 8, height: 56, radius: 28, fontSize: 16, lineHeight: 24, textStart: 20, textEnd: 16 }
  }
  return {
    side: keyboard ? 8 : 26,
    bottom: keyboard ? 8 : 28,
    gap: 6,
    height: 40,
    radius: 20,
    fontSize: 17,
    lineHeight: 22,
    textStart: 12,
    textEnd: 8,
  }
}

const SEND_IOS = { width: 38, height: 28, inset: 6 }
/** The composer's disabled state, for the controls inside its field. */
const ComposerContext = createContext({ disabled: false })
/** Google Messages' text after its add: 49.5 from the field's start, the add's slot 48. */
const ANDROID_TEXT_AFTER_ADD = 1.5

/**
 * A message's composer at the end of a chat screen, as iOS 27's Messages and Google Messages draw it: a "+" that adds
 * (or opens a menu), a field that grows with its text, and a send button once there is text. On iOS the "+" and the
 * field are glass over the transcript; on Android the field is Material's surface container with the add inside it and
 * the send button a circle in the primary color. Between its parts touches reach what is under it.
 */
function ComposerRoot({
  value,
  onChangeText,
  onSend,
  placeholder = "Message",
  onAdd,
  addMenu,
  addLabel = "Add",
  addIcon,
  onVoice,
  voiceLabel = "Record Audio",
  sendLabel = "Send",
  endAdornment,
  accessory,
  maxLines = 6,
  floating = false,
  disabled = false,
  autoFocus,
  onFocus,
  inputRef,
  style,
  testID,
}: ComposerProps) {
  const theme = useTheme()
  const android = theme.isAndroid
  const insets = useSafeAreaInsets()
  // The keyboard: up, it moves the composer in to its own sides; a floating composer stands over it
  const keyboardHeight = useKeyboardHeight(true)
  const drawnKeyboard = useKeyboardInset()
  const web = Platform.OS === "web"
  // A panel in the keyboard's place (EmojiKeyboard) under it counts as the keyboard: its sides and gap over it
  const panel = useKeyboardPanel()
  const keyboard = keyboardHeight > 0 || panel > 0
  const m = metrics(theme, keyboard)
  // The keyboard drawn on the web (iOS): the composer moves with it, as a phone animates it with its keyboard, its sides
  // from their place at rest to their place over the keys as the keys rise (at once, it jumped at the first and the last
  // of the keyboard's frames)
  const rise = useKeyboardRise()
  const riding = web && !android && panel === 0 && drawnKeyboard > 0
  const rest = metrics(theme, false)
  const side = riding ? rest.side + (m.side - rest.side) * rise : m.side
  const hasText = value.trim().length > 0
  const canSend = hasText && !disabled && onSend != null

  // The field's lines: as many as its text takes (a hidden copy of it measures them), up to `maxLines`. On a phone the
  // copy's own lines give their count and height, as larger text scales them (on Android 14 not in proportion to the
  // font scale); a browser counts them by its height
  const { fontScale } = useWindowDimensions()
  const [textLayout, setTextLayout] = useState<{ count: number; line: number } | null>(null)
  const [measured, setMeasured] = useState(0)
  const line = textLayout?.line ?? m.lineHeight * (web ? 1 : fontScale)
  const counted = textLayout ? textLayout.count : measured > 0 ? Math.round(measured / line) : 1
  const lines = Math.min(Math.max(1, maxLines), Math.max(1, counted))
  const fieldHeight = Math.max(m.height, lines * line + (m.height - m.lineHeight))

  // Under the field: the keyboard's own room, else the screen's end (iOS stands it 28 from the edge of a phone with a
  // home indicator, as a bottom bar; Android over its navigation bar). A docs stage ends the screen over its drawn
  // keyboard with the safe area still under it, as a bar keeps its inset over the keys, so there it stays under the
  // composer too
  const restBottom = android ? m.bottom + insets.bottom : Math.max(16, insets.bottom - 6)
  const bottom = !keyboard
    ? restBottom
    : riding
      ? // Over the drawn keyboard: it stays at its place at rest until the keys pass it, then rides its gap over them
        Math.max(restBottom, drawnKeyboard + m.bottom) - Math.max(0, drawnKeyboard - insets.bottom)
      : m.bottom + (web && drawnKeyboard > 0 ? insets.bottom : 0)
  // Floating on iOS, it stands over the keyboard: the window does not resize for it (an Android window does, and a
  // docs stage ends its screen over the drawn one)
  const lift = floating && Platform.OS === "ios" ? keyboardHeight : 0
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
  const textStyle = { fontSize: m.fontSize, lineHeight: m.lineHeight, ...theme.font("regular") }
  const textColorValue = android ? theme.material.onSurface : theme.colors.text
  const placeholderColor = android ? theme.material.onSurfaceVariant : textColor(theme, "tertiary")
  const iconColor = android ? theme.material.onSurfaceVariant : theme.colors.text

  const addButton = (() => {
    if (!onAdd && addMenu == null) return null
    const button = android ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={addLabel}
        onPress={addMenu == null ? onAdd : undefined}
        disabled={disabled}
        style={[styles.androidAdd, { height: m.height }]}
        testID={testID ? `${testID}-add` : undefined}
      >
        {addIcon != null ? (
          <IconDefaultsProvider size={24} color={iconColor}>
            {addIcon}
          </IconDefaultsProvider>
        ) : (
          <PlusCircle size={24} color={iconColor} />
        )}
      </Pressable>
    ) : (
      <AddCircle label={addLabel} icon={addIcon} onPress={addMenu == null ? onAdd : undefined} disabled={disabled} color={iconColor} testID={testID ? `${testID}-add` : undefined} />
    )
    if (addMenu == null) return button
    return (
      <Menu>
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
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={placeholderColor}
        multiline
        editable={!disabled}
        autoFocus={autoFocus}
        onFocus={onFocus}
        accessibilityLabel={placeholder}
        // The web's return sends, as a desktop chat's; a phone's return is a new line
        onKeyPress={
          Platform.OS === "web"
            ? (event) => {
                const native = event.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean; keyCode?: number }
                // The return that ends an input method's composition picks its word; it does not send
                if (native.isComposing || native.keyCode === 229) return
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

  // A voice message while the field is empty: the end button on Android, a glass circle after the field on iOS that
  // turns into send with text, as a messenger's, so the field keeps its width as one types
  const voice = onVoice != null && !hasText
  const endCircle = onVoice != null && !android
  const voiceButton = !endCircle && !voice ? null : android ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={voiceLabel}
      onPress={onVoice}
      disabled={disabled}
      style={[styles.androidSend, { width: m.height, height: m.height, borderRadius: m.height / 2, backgroundColor: theme.material.primaryContainer }]}
      testID={testID ? `${testID}-voice` : undefined}
    >
      <Mic size={24} color={theme.material.onPrimaryContainer} />
    </Pressable>
  ) : hasText ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sendLabel}
      accessibilityState={{ disabled: !canSend }}
      onPress={send}
      disabled={!canSend}
      style={[styles.iosAdd, styles.iosSend, { backgroundColor: theme.colors.accent }, canSend ? null : styles.dim]}
      testID={testID ? `${testID}-send` : undefined}
    >
      <ArrowUpLg size={20} color={theme.color("--color-text-accent-solid", "#ffffff")} />
    </Pressable>
  ) : (
    <Glass radius={20} interactive style={styles.iosAdd}>
      <Pressable accessibilityRole="button" accessibilityLabel={voiceLabel} onPress={onVoice} disabled={disabled} style={styles.fill} testID={testID ? `${testID}-voice` : undefined}>
        <Mic size={30} color={iconColor} />
      </Pressable>
    </Glass>
  )

  const sendButton = voice && android ? voiceButton : android ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sendLabel}
      accessibilityState={{ disabled: !canSend }}
      onPress={send}
      disabled={!canSend}
      style={[
        styles.androidSend,
        // Material's disabled filled button with no text: the container in the text color at 12%, the icon at 38%
        { width: m.height, height: m.height, borderRadius: m.height / 2, backgroundColor: canSend ? theme.material.primary : withAlpha(theme.material.onSurface, 0.12) },
      ]}
      testID={testID ? `${testID}-send` : undefined}
    >
      <MaterialSend size={24} color={canSend ? theme.material.onPrimary : withAlpha(theme.material.onSurface, 0.38)} />
    </Pressable>
  ) : hasText && !endCircle ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sendLabel}
      accessibilityState={{ disabled: !canSend }}
      onPress={send}
      disabled={!canSend}
      style={[
        styles.iosSend,
        {
          width: SEND_IOS.width,
          height: SEND_IOS.height,
          borderRadius: SEND_IOS.height / 2,
          margin: SEND_IOS.inset,
          backgroundColor: theme.colors.accent,
        },
        canSend ? null : styles.dim,
      ]}
      testID={testID ? `${testID}-send` : undefined}
    >
      <ArrowUpLg size={18} color={theme.color("--color-text-accent-solid", "#ffffff")} />
    </Pressable>
  ) : null

  const fieldContent = (
    <>
      {android ? addButton : null}
      <View style={[styles.fieldText, { paddingStart: android && addButton ? ANDROID_TEXT_AFTER_ADD : m.textStart, paddingEnd: endAdornment || (!android && hasText && !endCircle) ? 0 : m.textEnd }]}>
        <View style={{ paddingVertical: (m.height - m.lineHeight) / 2 }}>{input}</View>
      </View>
      {endAdornment != null ? (
        <View style={[styles.adornment, { height: m.height }]}>
          <ComposerContext.Provider value={{ disabled }}>{endAdornment}</ComposerContext.Provider>
        </View>
      ) : null}
      {android ? null : sendButton}
    </>
  )
  const field = android ? (
    <View
      style={[styles.field, { minHeight: fieldHeight, borderRadius: lines > 1 ? m.radius : fieldHeight / 2, backgroundColor: theme.material.surfaceContainer }]}
    >
      {fieldContent}
    </View>
  ) : (
    <Glass radius={m.radius} style={[styles.field, { minHeight: fieldHeight, borderRadius: m.radius }]}>
      {fieldContent}
    </Glass>
  )

  return (
    <View
      testID={testID}
      pointerEvents="box-none"
      onLayout={onLayout}
      {...(web ? ({ onMouseDown: keepFocus } as object) : null)}
      style={[
        styles.root,
        { paddingHorizontal: side, paddingBottom: bottom, paddingTop: android ? 8 : 0 },
        floating ? [styles.floating, { bottom: lift }] : null,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      {accessory != null ? (
        <View pointerEvents="box-none" style={styles.accessory}>
          {accessory}
        </View>
      ) : null}
      <View pointerEvents="box-none" style={[styles.row, { gap: m.gap }]}>
        {android ? null : addButton}
        {field}
        {android ? sendButton : voiceButton}
      </View>
    </View>
  )
}
ComposerRoot.displayName = "Composer"

/**
 * iOS 27.2's "+": a glass circle of 40 (no button size is 40 on iOS) with its 14.7pt plus, PlusLg at 20; an app's own
 * icon at 28, as a messenger's paperclip stands 23pt tall in its circle. A Menu.Trigger gives it its press and its
 * popup state.
 */
function AddCircle({
  label,
  icon,
  onPress,
  disabled,
  color,
  testID,
  ...aria
}: { label: string; icon?: ReactNode; onPress?: (event: GestureResponderEvent) => void; disabled: boolean; color: string; testID?: string; "aria-haspopup"?: string; "aria-expanded"?: boolean }) {
  return (
    <Glass radius={20} interactive style={styles.iosAdd}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={styles.fill} testID={testID} {...aria}>
        {icon != null ? (
          <IconDefaultsProvider size={28} color={color}>
            {icon}
          </IconDefaultsProvider>
        ) : (
          <PlusLg size={20} color={color} />
        )}
      </Pressable>
    </Glass>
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
 * gray in a 48dp target; on iOS a 22pt icon in the secondary gray, its target the field's height.
 */
function ComposerAdornment({ icon, accessibilityLabel, onPress, disabled: ownDisabled, testID }: ComposerAdornmentProps) {
  const theme = useTheme()
  // A disabled composer stops the controls in its field too (it dims them itself)
  const composer = useContext(ComposerContext)
  const disabled = ownDisabled || composer.disabled
  const android = theme.isAndroid
  const size = android ? 24 : 22
  const color = android ? theme.material.onSurfaceVariant : textColor(theme, "secondary")
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      hitSlop={android ? undefined : 4}
      style={[styles.adornmentButton, android ? { width: 48, height: 56 } : { width: 36, height: 40 }, ownDisabled ? styles.dim : null]}
      testID={testID}
    >
      <IconSlot size={size} color={color}>
        {icon}
      </IconSlot>
    </Pressable>
  )
}
ComposerAdornment.displayName = "Composer.Adornment"

/** An icon element at a size and color, unless it sets its own. */
function IconSlot({ size, color, children }: { size: number; color: string; children: ReactNode }) {
  if (!isValidElement<{ size?: number; color?: string }>(children)) return <>{children}</>
  return cloneElement(children, { size: children.props.size ?? size, color: children.props.color ?? color })
}

export const Composer = Object.assign(ComposerRoot, { Adornment: ComposerAdornment })

const styles = StyleSheet.create({
  root: { alignSelf: "stretch" },
  floating: { position: "absolute", left: 0, right: 0 },
  disabled: { opacity: 0.5 },
  accessory: { marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "flex-end" },
  field: { flex: 1, flexDirection: "row", alignItems: "flex-end", borderCurve: "continuous", overflow: "hidden" },
  fieldText: { flex: 1, minWidth: 0 },
  inputBox: { position: "relative" },
  mirror: { position: "absolute", start: 0, end: 0, top: 0, opacity: 0 },
  input: { margin: 0, padding: 0, textAlignVertical: "top" },
  adornment: { flexDirection: "row", alignItems: "center" },
  iosSend: { alignItems: "center", justifyContent: "center", borderCurve: "continuous" },
  androidAdd: { width: 48, alignItems: "center", justifyContent: "center" },
  iosAdd: { width: 40, height: 40, borderRadius: 20 },
  fill: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 20 },
  androidSend: { alignItems: "center", justifyContent: "center" },
  dim: { opacity: 0.38 },
  adornmentButton: { alignItems: "center", justifyContent: "center" },
})
