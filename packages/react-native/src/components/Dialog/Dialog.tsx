import { createContext, useContext, useId, useState, type ReactNode } from "react"
import { Animated, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Glass } from "../../internal/Glass"
import { useRipple } from "../../internal/ripple"
import { buttonColors } from "../Button/Button"
import { useKeyboardHeight, useKeyboardInset } from "../../internal/keyboard"
import { androidDialogMotion, canTransformGlass, glassOpacity, iosDim, OpenedOnce, Overlay, ANDROID_DIALOG, ANDROID_DIM } from "../../internal/Overlay"
import { withAlpha, dangerText } from "../../theme/material"
import { ThemeProvider, useTheme } from "../../theme/ThemeProvider"
import type { Theme } from "../../theme/types"
import { Text } from "../Text/Text"

export type DialogAction = {
  label: string
  onPress?: () => void
  /** `cancel` stands first of two side by side on iOS (a stack keeps the order written, as the web); `destructive` in red. */
  variant?: "default" | "cancel" | "destructive"
  /** The preferred action: semibold on the accent with a white label on iOS (UIAlertController `preferredAction`); on Android it stands last, at the end. */
  preferred?: boolean
  disabled?: boolean
  /** Keep the dialog open after the action. @default false */
  keepOpen?: boolean
  testID?: string
}

export type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * The title. Without one the dialog is its message alone: an iOS alert with only a message, a Material 3 dialog
   * with only its supporting text.
   */
  title?: ReactNode
  /** The message under the title, or the whole text of a dialog without one. */
  description?: ReactNode
  /**
   * A picture that leads the text, as iOS 26's alert when an app changes its icon: on iOS the app's icon at the start,
   * 60 across in its rounded square (`--dialog-alert-image-size`, `--dialog-alert-image-radius` 13.5), the title and
   * the message in a column 12 beside it (`--dialog-alert-image-gap`), the actions under both. A picture of your own
   * (an Image, a View) at its own size, in the middle of the square. Android has no such dialog: it stands over the
   * text, at the start, 16 above it.
   */
  image?: ReactNode
  /** The actions; two stand side by side on iOS, three or more stack. */
  actions?: DialogAction[]
  /** Content between the text and the actions, as a text field. */
  children?: ReactNode
  /**
   * `stacked` stacks the actions, `inline` keeps them in a row, on iOS and Android. @default iOS: two side by side
   * while their labels fit on one line, three or more stacked; Android: in a row while they fit, else stacked
   */
  mobileLayout?: "inline" | "stacked"
  /** A tap outside, Android's back and Escape close it: Android's dialogs do, an iOS alert does not. @default Android true, iOS false */
  dismissible?: boolean
  /**
   * The colors of the main action: `accent`, as iOS fills an alert's preferred action and Android writes its dialog
   * buttons; `primary`, the main button's own (the solid primary button's fill and label on iOS, the primary ghost
   * button's text on Android), for an app whose main actions are in its ink. @default "accent"
   */
  actionColor?: "accent" | "primary"
  /**
   * `system`: the look of the system's own prompt (a permission's: location, notifications, the camera). On Android the
   * prompt of Android 12 and later (GrantPermissionsActivity): `image` (the permission's icon) 32 in the accent in the
   * middle over a centered 20 Medium title, the answers top to bottom in the order given as one rounded group of
   * full-width tonal buttons (56 tall, 4 apart, corners 12 at the group's ends and 4 between), 28 corners. On iOS the
   * alert, as iOS draws its own prompts. @default "default"
   */
  variant?: "default" | "system"
  testID?: string
}

/** The dialog's `actionColor`, for its action buttons. */
const ActionColorContext = createContext<"accent" | "primary">("accent")

/**
 * A dialog that asks for a decision: on iOS the alert of iOS 26 (UIAlertController `.alert`: 320 wide, glass, radius
 * 34, capsule actions 48 tall, `--dialog-alert-*`, Dialog.module.css), on Android a flat alert (at most 356 wide,
 * radius 21, a Medium 20 title over 16 text, text buttons in the accent at the end, Android's dialog animation). The
 * web Dialog's `mobileVariant="alert"` as one call; a sheet is `BottomSheet`.
 */
export function Dialog({ actionColor = "accent", ...props }: DialogProps) {
  // A dialog never opened renders nothing of its own: a screen holding several costs none of them until one opens
  return (
    <OpenedOnce open={props.open}>
      <ActionColorContext.Provider value={actionColor}>
        <DialogView {...props} />
      </ActionColorContext.Provider>
    </OpenedOnce>
  )
}

function DialogView({ open, onOpenChange, title, description, image, actions = [], children, mobileLayout, dismissible, variant = "default", testID }: Omit<DialogProps, "actionColor">) {
  const theme = useTheme()
  const close = () => onOpenChange(false)
  const run = (action: DialogAction) => {
    // A closing dialog runs nothing: a second tap while it fades does not repeat the action
    if (action.disabled || !open) return
    action.onPress?.()
    if (!action.keepOpen) close()
  }
  const scrim = iosDim(theme)
  const insets = useSafeAreaInsets()
  // Android's modal window draws edge to edge and does not resize for the keyboard: the dialog rises by its height
  // (the Android look rises in its own frame)
  const keyboard = useKeyboardHeight(open && ((Platform.OS === "android" && !theme.isAndroid) || Platform.OS === "web"))
  // Centred in the whole screen, as the web's alert (16 from the edges of the viewport): the larger inset on both
  // sides, so the status bar and the home indicator do not move it off the middle
  const edge = Math.max(insets.top, insets.bottom) + 16
  const ids = { title: useId(), description: useId() }
  // The web names the alert dialog by its title and describes it by its message; a phone keeps the modal view
  const a11y =
    Platform.OS === "web"
      ? {
          role: "alertdialog" as const,
          "aria-modal": true,
          // A dialog without a title is named by its message
          "aria-labelledby": title != null ? ids.title : description != null ? ids.description : undefined,
          "aria-describedby": title != null && description != null ? ids.description : undefined,
        }
      : { accessibilityRole: "alert" as const, accessibilityViewIsModal: true }
  if (theme.isAndroid) {
    return (
      <AndroidFrame open={open} onClose={close} dismissible={dismissible ?? true} a11y={a11y} testID={testID}>
        {variant === "system" ? (
          <AndroidSystemPrompt theme={theme} title={title} description={description} image={image} actions={actions} run={run} ids={ids}>
            {children}
          </AndroidSystemPrompt>
        ) : (
          <AndroidDialog theme={theme} title={title} description={description} image={image} actions={actions} run={run} ids={ids} layout={mobileLayout}>
            {children}
          </AndroidDialog>
        )}
      </AndroidFrame>
    )
  }
  // With reduced motion it fades in place (Dialog.module.css): no scale
  const scale = !theme.reducedMotion && canTransformGlass
  return (
    <Overlay open={open} onDismiss={close} scrim={scrim} dismissible={dismissible ?? false} motion="dialog" testID={testID}>
      {(progress, opening, focus) => (
        // The dialog rises over the keyboard, and its text scrolls when the screen is short
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          pointerEvents="box-none"
          style={[styles.center, { paddingTop: edge, paddingBottom: edge + keyboard }]}
        >
          <Animated.View
            {...a11y}
            // On the web the alert itself takes the first focus: not its field (a phone's keyboard) nor a ringed button
            tabIndex={focus.tabIndex}
            onBlur={focus.onBlur}
            style={[
              {
                flexShrink: 1,
                opacity: glassOpacity(progress, opening),
                transform: scale ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1.1, 1] }) }] : undefined,
              },
              focus.style,
            ]}
          >
            <IOSAlert theme={theme} title={title} description={description} image={image} actions={actions} run={run} ids={ids} layout={mobileLayout}>
              {children}
            </IOSAlert>
          </Animated.View>
        </KeyboardAvoidingView>
      )}
    </Overlay>
  )
}

type FrameProps = {
  open: boolean
  onClose: () => void
  dismissible: boolean
  /** The role and names of the dialog's element. */
  a11y: Record<string, unknown>
  testID?: string
  children: ReactNode
}

/**
 * The window of an Android dialog: centred over a 50% dim, rising over the keyboard, and moving as Android's dialog
 * animation (Animation.Dialog, which the alert keeps as it is): the scale 0.9 to 1 over 220ms on a decelerate quint
 * and the fade over 150ms on a decelerate cubic, the same curves both ways. The dim fades on its own, at an even
 * pace over 110ms both ways (the window's dim). With reduced motion it only fades, with the dim.
 */
function AndroidFrame({ open, onClose, dismissible, a11y, testID, children }: FrameProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  // Android's modal window draws edge to edge and does not resize for the keyboard: the dialog rises by its height
  const raised = useKeyboardHeight(open && (Platform.OS === "android" || Platform.OS === "web"))
  // The keyboard drawn on the web over Android's frame is cleared whole, from the screen's edge, to the end of its way
  // down (its inset passes under the navigation bar first)
  const drawn = useKeyboardInset()
  const keyboard = open ? Math.max(raised, drawn) : raised
  const edge = Math.max(insets.top, insets.bottom) + 16
  const reduced = theme.reducedMotion
  return (
    <Overlay
      open={open}
      onDismiss={onClose}
      scrim={ANDROID_DIM.dialog}
      dismissible={dismissible}
      motion="dialog"
      scrimOpacity={reduced ? undefined : androidDim}
      testID={testID}
    >
      {(progress, opening, focus) => {
        const motion = reduced ? null : androidDialogMotion(progress, opening)
        return (
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            pointerEvents="box-none"
            style={[styles.center, { paddingTop: edge, paddingBottom: edge + keyboard }]}
          >
            <Animated.View
              {...a11y}
              tabIndex={focus.tabIndex}
              onBlur={focus.onBlur}
              style={[{ flexShrink: 1, opacity: motion ? motion.opacity : progress, transform: motion ? [{ scale: motion.scale }] : undefined }, focus.style]}
            >
              {children}
            </Animated.View>
          </KeyboardAvoidingView>
        )
      }}
    </Overlay>
  )
}

/** The share of the dialog animation's even 220ms the dim takes, from its start: 110ms. */
const DIM_END = 110 / ANDROID_DIALOG.scale

/** The dim of an Android dialog from the overlay's even progress: in over the first 110ms, out over the first 110 of the exit. */
function androidDim(progress: Animated.Value, opening: boolean) {
  return opening
    ? progress.interpolate({ inputRange: [0, DIM_END], outputRange: [0, 1], extrapolate: "clamp" })
    : progress.interpolate({ inputRange: [1 - DIM_END, 1], outputRange: [0, 1], extrapolate: "clamp" })
}

export type ChoiceDialogProps = {
  open: boolean
  onClose: () => void
  /** The setting's name, over the rows. */
  title?: ReactNode
  /** The button that closes the dialog with no change (the one button of a single choice). */
  cancelLabel: string
  /** A multiple choice's button after Cancel, which applies the rows checked (`onOk`) and closes the dialog. */
  okLabel?: string
  onOk?: () => void
  /** The rows, across the dialog's whole width; they scroll under the title when the screen is short. */
  children: ReactNode
  /** Props for the element that holds the rows (its role and name). */
  listProps?: Record<string, unknown>
  testID?: string
}

/**
 * Android's choice alert: the dialog's panel, its title and rows across its width; one Cancel button for a single
 * choice (a row picks and closes), Cancel and OK at the end, 8 apart, for a multiple one (the rows check, OK applies).
 * Select's picker on Android; not part of the public API.
 */
export function ChoiceDialog({ open, onClose, title, cancelLabel, okLabel, onOk, children, listProps, testID }: ChoiceDialogProps) {
  const theme = useTheme()
  const ids = { title: useId(), description: useId() }
  const a11y =
    Platform.OS === "web"
      ? { role: "dialog" as const, "aria-modal": true, "aria-labelledby": title != null ? ids.title : undefined }
      : { accessibilityViewIsModal: true }
  const run = (action: DialogAction) => {
    if (!open) return
    action.onPress?.()
    onClose()
  }
  return (
    <AndroidFrame open={open} onClose={onClose} dismissible a11y={a11y} testID={testID}>
      <AndroidDialog
        theme={theme}
        title={title}
        actions={
          okLabel != null
            ? [
                { label: cancelLabel, variant: "cancel", testID: testID ? `${testID}-cancel` : undefined },
                { label: okLabel, preferred: true, onPress: onOk, testID: testID ? `${testID}-ok` : undefined },
              ]
            : [{ label: cancelLabel, testID: testID ? `${testID}-cancel` : undefined }]
        }
        run={run}
        ids={ids}
        list={<View {...listProps}>{children}</View>}
      />
    </AndroidFrame>
  )
}

export type PickerDialogProps = {
  open: boolean
  onClose: () => void
  /** Applies the choice and closes the dialog. */
  onOk: () => void
  cancelLabel: string
  okLabel: string
  /** The dialog's name for a screen reader. */
  label?: string
  /** The picker, across the dialog's whole width (its own header in it). */
  children: ReactNode
  testID?: string
}

/**
 * Android's picker dialog: the dialog's panel holding a picker of its own (Material 3's date picker or time picker
 * dial), Cancel and OK at the end. DatePicker's dialog on Android; not part of the public API.
 */
export function PickerDialog({ open, onClose, onOk, cancelLabel, okLabel, label, children, testID }: PickerDialogProps) {
  const theme = useTheme()
  const ids = { title: useId(), description: useId() }
  const a11y =
    Platform.OS === "web"
      ? { role: "dialog" as const, "aria-modal": true, "aria-label": label }
      : { accessibilityViewIsModal: true, accessibilityLabel: label }
  const run = (action: DialogAction) => {
    if (!open) return
    action.onPress?.()
    onClose()
  }
  return (
    <AndroidFrame open={open} onClose={onClose} dismissible a11y={a11y} testID={testID}>
      <AndroidDialog
        theme={theme}
        actions={[
          { label: cancelLabel, variant: "cancel", testID: testID ? `${testID}-cancel` : undefined },
          { label: okLabel, preferred: true, onPress: onOk, testID: testID ? `${testID}-ok` : undefined },
        ]}
        run={run}
        ids={ids}
        list={children}
      />
    </AndroidFrame>
  )
}

type PanelProps = {
  theme: Theme
  title?: ReactNode
  description?: ReactNode
  /** A picture that leads the text (Dialog's `image`). */
  image?: ReactNode
  actions: DialogAction[]
  run: (action: DialogAction) => void
  /** The ids of the title and the message, which the web's dialog points at. */
  ids: { title: string; description: string }
  children?: ReactNode
}

type AndroidPanelProps = PanelProps & {
  /** Rows across the panel's width under the title, in place of the text (an Android dialog with a list of rows). */
  list?: ReactNode
  /** The buttons in a row or stacked; by default in a row while they fit. */
  layout?: "inline" | "stacked"
}

/** An iOS alert action's label inset from its capsule's ends. */
const IOS_ACTION_INSET = 16

function IOSAlert({ theme, title, description, image, actions, run, ids, layout, children }: PanelProps & { layout?: "inline" | "stacked" }) {
  const { width: screen } = useWindowDimensions()
  const width = Math.min(theme.length("--dialog-alert-width", 320), screen - 32)
  const radius = theme.length("--dialog-alert-radius", 34)
  const padding = theme.length("--dialog-alert-padding", 16)
  const gap = theme.length("--dialog-alert-action-gap", 8)
  const alertField = `${theme.length("--dialog-alert-field-height", 48)}px`
  // Two actions stand side by side while each label fits its half on one line; iOS never wraps an alert button's
  // label, so a longer one stacks them at the full width (UIAlertController). Each label is measured on one line
  const [labels, setLabels] = useState<number[]>([])
  const half = (width - padding * 2 - gap) / 2 - IOS_ACTION_INSET * 2
  const fits = actions.every((_, index) => labels[index] == null || labels[index] <= half + 0.5)
  const inline = layout === "inline" || (layout !== "stacked" && actions.length <= 2 && fits)
  // The cancel action stands first of two side by side, as UIAlertController; a stack keeps the order written, as the
  // web's alert footer does. Each keeps its place in `actions` as its key, since two actions may share a label
  const indexed = actions.map((action, index) => ({ action, index }))
  const cancel = indexed.filter(({ action }) => action.variant === "cancel")
  const others = indexed.filter(({ action }) => action.variant !== "cancel")
  // Two stacked because their labels do not fit: Cancel last, at the bottom, as UIAlertController stacks them
  const autoStacked = !inline && layout == null && actions.length === 2
  const ordered = inline ? [...cancel, ...others] : autoStacked ? [...others, ...cancel] : indexed
  // Until both labels are measured the alert is unseen: its first frame shows the actions as they stay
  const ready = !(layout == null && actions.length === 2) || actions.every((_, index) => labels[index] != null)
  const type = { fontSize: theme.length("--dialog-mobile-type-size", 17), lineHeight: theme.length("--dialog-mobile-type-leading", 22) }
  // A leading picture: an app's icon in its rounded square
  const imageSize = theme.length("--dialog-alert-image-size", 60)
  const imageRadius = theme.length("--dialog-alert-image-radius", 13.5)
  const imageGap = theme.length("--dialog-alert-image-gap", 12)
  return (
    <Glass radius={radius} elevation="raised" fillToken="--dialog-alert-background" style={{ width, flexShrink: 1, padding, gap: 10, opacity: ready ? 1 : 0 }}>
      {layout == null && actions.length === 2 ? (
        // The labels on one line, unseen, to tell whether two fit side by side
        <View pointerEvents="none" aria-hidden style={styles.measure}>
          {actions.map((action, index) => (
            <Text
              key={index}
              weight={action.preferred ? "semibold" : "medium"}
              numberOfLines={1}
              style={type}
              onLayout={(event) => {
                const next = event.nativeEvent.layout.width
                setLabels((current) => (current[index] === next ? current : Object.assign([...current], { [index]: next })))
              }}
            >
              {action.label}
            </Text>
          ))}
        </View>
      ) : null}
      <ScrollView style={styles.scroll} contentContainerStyle={{ gap: 10 }} bounces={false}>
        {/* The text 31 from the sides: 16 of padding and 15 of the header's own; a picture at its start, the text in a
            column beside it, in the picture's middle */}
        <View style={[{ paddingTop: 5, paddingHorizontal: 15, paddingBottom: 5.5 }, image != null ? [styles.row, { alignItems: "center", columnGap: imageGap }] : null]}>
          {image != null ? (
            <View style={[styles.alertImage, { width: imageSize, height: imageSize, borderRadius: imageRadius }]}>
              {image}
            </View>
          ) : null}
          <View style={[{ gap: 5.67 }, image != null ? styles.alertImageText : null]}>
          {title != null ? (
            <Text nativeID={ids.title} weight="semibold" style={[type, { textAlign: description == null && image == null ? "center" : "auto" }]} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {description != null ? (
            // Without a title the message is the alert's whole text, in the label color (UIAlertController with a nil title)
            <Text
              nativeID={ids.description}
              color={title != null ? theme.color("--dialog-alert-message-color") : undefined}
              style={{ fontSize: 15, lineHeight: 20 }}
            >
              {description}
            </Text>
          ) : null}
          </View>
        </View>
        {children != null ? (
          // A field fills the alert as its actions do: the largest control size is the alert's 48 there
          // (Dialog.module.css sets --control-size-3xl to --dialog-alert-field-height in the alert's body), a capsule
          // too (not a step's 52)
          <ThemeProvider brand={{ tokens: { "--control-size-3xl": alertField, "--input-capsule-height": alertField } }}>
            <View style={{ paddingBottom: 10, marginHorizontal: -1 }}>{children}</View>
          </ThemeProvider>
        ) : null}
      </ScrollView>
      {ordered.length ? (
        <View style={[{ gap, marginTop: children != null ? 0 : 4 }, inline ? styles.row : null]}>
          {ordered.map(({ action, index }) => (
            <IOSAction key={index} theme={theme} action={action} run={run} type={type} grow={inline} />
          ))}
        </View>
      ) : null}
    </Glass>
  )
}

function IOSAction({ theme, action, run, type, grow }: { theme: Theme; action: DialogAction; run: (action: DialogAction) => void; type: { fontSize: number; lineHeight: number }; grow: boolean }) {
  // The preferred action is the accent with a white label, one flat color with no sheen and no edge, as native draws
  // a preferredAction (iOS 27.2: 0082f7 on every row); disabled, the phone's disabled fill (Button.module.css). A
  // destructive one keeps the alert's fill and its red label
  const accent = action.preferred && action.variant !== "destructive"
  const primary = useContext(ActionColorContext) === "primary"
  const height = theme.length("--dialog-alert-action-height", 48)
  const fill = accent
    ? action.disabled
      ? theme.color("--button-mobile-disabled-background", theme.color("--color-background-disabled"))
      : primary
        ? theme.color("--color-background-primary-solid")
        : theme.color("--toolbar-prominent-background")
    : theme.color("--dialog-alert-fill")
  const text = action.disabled
    ? theme.color("--mobile-label-tertiary")
    : action.variant === "destructive"
      ? theme.color("--color-text-danger")
      : accent
        ? primary
          ? theme.color("--color-text-primary-solid")
          : theme.color("--toolbar-prominent-color")
        : theme.colors.text
  const lit = accent && !action.disabled
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!action.disabled }}
      disabled={action.disabled}
      onPress={() => run(action)}
      testID={action.testID}
      style={({ pressed }) => [
        styles.iosAction,
        {
          minHeight: height,
          borderRadius: height / 2,
          backgroundColor: lit && pressed ? theme.color(primary ? "--color-background-primary-solid-active" : "--toolbar-prominent-background-active") : fill,
          opacity: pressed && !lit ? 0.7 : 1,
        },
        grow ? styles.grow : null,
      ]}
    >
      <Text color={text} weight={action.preferred ? "semibold" : "medium"} style={[type, styles.centered]}>
        {action.label}
      </Text>
    </Pressable>
  )
}

function AndroidDialog({ theme, title, description, image, actions, run, ids, children, list, layout }: AndroidPanelProps) {
  const m = theme.material
  const { width: screen } = useWindowDimensions()
  // Android's alert: 48 from the screen's sides, at most 356 wide
  const width = Math.min(screen - 48, 356)
  // The positive action: the preferred one, else the last that is not a cancel. The row reads the neutral actions at
  // the start, a space, then the negative and the positive at the end; stacked, the positive comes first
  const positive = actions.find((action) => action.preferred) ?? [...actions].reverse().find((action) => action.variant !== "cancel")
  const negative = actions.filter((action) => action !== positive && action.variant === "cancel")
  const neutral = actions.filter((action) => action !== positive && action.variant !== "cancel")
  const bar = [...neutral, ...negative, ...(positive ? [positive] : [])]
  // Each button's own width, measured in either layout (their content's, never stretched), and the row's: they stack
  // when they do not fit side by side
  const [room, setRoom] = useState(0)
  // Kept by each button's key (its place in `actions`), which stays with it when the row reorders: a button that moves
  // in the row keeps its element and is not measured again
  const [widths, setWidths] = useState<Record<number, number>>({})
  const keys = bar.map((action) => actions.indexOf(action))
  const measured = keys.every((key) => widths[key] != null)
  const needed = keys.reduce((sum, key) => sum + (widths[key] ?? 0), 0) + GAP * Math.max(0, bar.length - 1)
  // Until the buttons and the row are measured the panel is unseen: its first frame shows them as they stay
  const ready = layout != null || bar.length === 0 || (room > 0 && measured)
  const stacked = layout === "stacked" || (layout !== "inline" && room > 0 && measured && needed > room + 0.5)
  const order = stacked ? [...bar.keys()].reverse() : [...bar.keys()]
  const button = (index: number) => {
    const action = bar[index]
    const key = keys[index]
    return (
      <AndroidDialogButton
        key={key}
        theme={theme}
        action={action}
        run={run}
        onWidth={(next) => setWidths((current) => (current[key] === next ? current : { ...current, [key]: next }))}
      />
    )
  }
  return (
    <View style={[styles.android, { width, backgroundColor: androidDialogBackground(theme), opacity: ready ? 1 : 0 }]}>
      {list != null ? (
        // A list: the title stays, 14 over the rows, and the rows scroll under it (AlertDialog with a custom view)
        <>
          {title != null ? (
            <Text nativeID={ids.title} color={m.onSurface} accessibilityRole="header" style={[styles.androidTitle, styles.androidListTitle, theme.font("medium")]}>
              {title}
            </Text>
          ) : null}
          <ScrollView style={styles.scroll} contentContainerStyle={title != null ? null : styles.androidListTop} bounces={false}>
            {list}
          </ScrollView>
        </>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.androidText} bounces={false}>
          {/* Android has no dialog with a leading picture: it stands over the text, at the start */}
          {image != null ? (
            <View style={styles.androidImage}>
              {image}
            </View>
          ) : null}
          {title != null ? (
            <Text nativeID={ids.title} color={m.onSurface} accessibilityRole="header" style={[styles.androidTitle, theme.font("medium")]}>
              {title}
            </Text>
          ) : null}
          {description != null ? (
            // Material 3's dialog with no headline: the supporting text alone, in onSurfaceVariant
            <Text nativeID={ids.description} color={title != null ? m.onSurface : m.onSurfaceVariant} style={styles.androidMessage}>
              {description}
            </Text>
          ) : null}
          {children != null ? <View style={styles.androidContent}>{children}</View> : null}
        </ScrollView>
      )}
      {bar.length ? (
        <View onLayout={(event) => setRoom(event.nativeEvent.layout.width - 16)} style={stacked ? styles.androidStack : styles.androidActions}>
          {order.map((index) =>
            // The neutral actions at the start, a space, then the negative and the positive
            !stacked && index === neutral.length && neutral.length ? [<View key="space" style={styles.grow} />, button(index)] : button(index),
          )}
        </View>
      ) : null}
    </View>
  )
}

/**
 * Android's dialog button: Medium 16 in the accent, red for a destructive one, half faded when disabled; its press the
 * ripple of the label's color at 10% from the touch point, clipped to its 20dp pill (the platform's on a device).
 */
function AndroidDialogButton({ theme, action, run, onWidth }: { theme: Theme; action: DialogAction; run: (action: DialogAction) => void; onWidth: (width: number) => void }) {
  const primary = useContext(ActionColorContext) === "primary"
  const color = action.variant === "destructive" ? dangerText(theme) : primary ? buttonColors(theme, "primary", "ghost", false, false).text : theme.material.primary
  const press = withAlpha(color, 0.1)
  const nativeRipple = Platform.OS === "android"
  const ripple = useRipple(press, !nativeRipple, theme.reducedMotion)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!action.disabled }}
      disabled={action.disabled}
      onPress={() => run(action)}
      onPressIn={nativeRipple ? undefined : ripple.start}
      onPressOut={nativeRipple ? undefined : ripple.end}
      android_ripple={nativeRipple ? { color: press, foreground: true } : undefined}
      onLayout={(event) => onWidth(event.nativeEvent.layout.width)}
      testID={action.testID}
      style={[styles.androidButton, { opacity: action.disabled ? 0.5 : 1 }]}
    >
      {ripple.layer}
      <Text color={color} style={[styles.androidLabel, { ...theme.font("medium") }]}>
        {action.label}
      </Text>
    </Pressable>
  )
}

/**
 * Android's own permission prompt (12 and later, PermissionController's grant_permissions_material3): 24 inside, the
 * icon 32 in the accent 12 over the centered title (the window title's 20, Medium), an app's words 18 under it in 16; the
 * answers top to bottom, each full width 24 in, at least 56 tall, 4 apart (2 over and under each), Medium 14 in the
 * text color on the tonal accent, the group's ends rounded 12 and its joins 4, 22 under the last; the window's 28 corners.
 */
function AndroidSystemPrompt({ theme, title, description, image, actions, run, ids, children }: PanelProps) {
  const m = theme.material
  const { width: screen } = useWindowDimensions()
  // The dialog window's 95% of a phone's width, less its insets: 16 from the screen's sides, at most 560
  const width = Math.min(screen - 32, 560)
  return (
    <View style={[styles.android, styles.system, { width, backgroundColor: androidDialogBackground(theme) }]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.systemText} bounces={false}>
        {image != null ? (
          <View style={styles.systemIcon}>
            <IconDefaultsProvider size={32} color={m.primary}>
              {image}
            </IconDefaultsProvider>
          </View>
        ) : null}
        {title != null ? (
          <Text nativeID={ids.title} color={m.onSurface} accessibilityRole="header" style={[styles.systemTitle, theme.font("medium")]}>
            {title}
          </Text>
        ) : null}
        {description != null ? (
          <Text nativeID={ids.description} color={m.onSurfaceVariant} style={[styles.systemMessage, title == null ? null : { marginTop: 18 }]}>
            {description}
          </Text>
        ) : null}
        {children != null ? <View style={styles.androidContent}>{children}</View> : null}
      </ScrollView>
      {actions.length ? (
        <View style={styles.systemActions}>
          {actions.map((action, index) => (
            <AndroidSystemAnswer key={index} theme={theme} action={action} run={run} first={index === 0} last={index === actions.length - 1} />
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** One answer of Android's permission prompt: a full-width tonal button, its corners by its place in the group. */
function AndroidSystemAnswer({ theme, action, run, first, last }: { theme: Theme; action: DialogAction; run: (action: DialogAction) => void; first: boolean; last: boolean }) {
  const m = theme.material
  const press = withAlpha(m.onSurface, 0.1)
  const nativeRipple = Platform.OS === "android"
  const ripple = useRipple(press, !nativeRipple, theme.reducedMotion)
  const outer = 12
  const inner = 4
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!action.disabled }}
      disabled={action.disabled}
      onPress={() => run(action)}
      onPressIn={nativeRipple ? undefined : ripple.start}
      onPressOut={nativeRipple ? undefined : ripple.end}
      android_ripple={nativeRipple ? { color: press, foreground: true } : undefined}
      testID={action.testID}
      style={[
        styles.systemAnswer,
        {
          backgroundColor: m.primaryContainer,
          opacity: action.disabled ? 0.5 : 1,
          borderTopLeftRadius: first ? outer : inner,
          borderTopRightRadius: first ? outer : inner,
          borderBottomLeftRadius: last ? outer : inner,
          borderBottomRightRadius: last ? outer : inner,
        },
      ]}
    >
      {ripple.layer}
      <Text color={m.onSurface} style={[styles.systemLabel, theme.font("medium")]}>
        {action.label}
      </Text>
    </Pressable>
  )
}

/** The space between dialog buttons, in a row and stacked. */
const GAP = 8

/** The background of an Android dialog: white, a dark gray in dark mode. */
export const androidDialogBackground = (theme: Theme) => (theme.scheme === "dark" ? theme.material.surfaceContainer : theme.material.surfaceContainerLowest)

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: "row" },
  grow: { flex: 1, flexBasis: 0 },
  centered: { textAlign: "center" },
  iosAction: { alignItems: "center", justifyContent: "center", paddingVertical: 13, paddingHorizontal: IOS_ACTION_INSET, borderCurve: "continuous" },
  measure: { position: "absolute", top: 0, left: 0, width: 2000, alignItems: "flex-start", opacity: 0 },
  // Android's alert: Telegram's 20dp corners (AlertDialog's outline); the text 24 in. Measured on the reference's alerts: the title's
  // baseline 40 under the top, the message's first 33 under it in lines 18.75 apart (16sp Roboto's), its last 59
  // over the buttons' (Roboto's font padding sets these 2 to 3 lower than the layout's 19, 10 and 20 would)
  android: { flexShrink: 1, borderRadius: 20, overflow: "hidden" },
  androidText: { paddingHorizontal: 24, paddingTop: 21, paddingBottom: 21, gap: 13 },
  androidImage: { alignSelf: "flex-start", marginBottom: 3 },
  alertImage: { flexShrink: 0, overflow: "hidden", borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  alertImageText: { flex: 1, minWidth: 0 },
  androidTitle: { fontSize: 20, lineHeight: 24 },
  // Over a list the title keeps its 24 at the sides, its line 21 under the panel's top (its capitals 25 under it and
  // its baseline 40, as the reference's) and 11 over the rows, which start 56 under the top (the first radio at 71), as
  // the web's
  androidListTitle: { paddingHorizontal: 24, paddingTop: 21, paddingBottom: 11 },
  // A list with no title starts 8 under the panel's top
  androidListTop: { paddingTop: 8 },
  androidMessage: { fontSize: 16, lineHeight: 18.75 },
  androidContent: { marginTop: 6 },
  // The button row: 56 tall (8 over and under its 40dp buttons, measured on the reference's alerts), 8 in from the sides
  androidActions: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: GAP, paddingHorizontal: 8, paddingVertical: 8 },
  // Stacked: 8 over and under the 40dp buttons (two make 96)
  androidStack: { alignItems: "flex-end", paddingHorizontal: 8, paddingVertical: 8 },
  // Android's dialog button: 40 tall, at least 64 wide, 12 at the sides; at least 40, so a larger font grows it
  androidButton: {
    minHeight: 40,
    minWidth: 64,
    maxWidth: "100%",
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  androidLabel: { fontSize: 16, lineHeight: 20, textAlign: "center" },
  system: { borderRadius: 28 },
  systemText: { padding: 24, alignItems: "stretch" },
  systemIcon: { alignSelf: "center", width: 32, height: 32, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  systemTitle: { fontSize: 20, lineHeight: 24, textAlign: "center" },
  systemMessage: { fontSize: 16, lineHeight: 20, textAlign: "center" },
  systemActions: { paddingBottom: 22 },
  systemAnswer: { minHeight: 56, marginHorizontal: 24, marginVertical: 2, paddingHorizontal: 16, paddingVertical: 8, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  systemLabel: { fontSize: 14, lineHeight: 20, textAlign: "center" },
})
