import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react"
import { Animated, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native"
import { Pressable } from "../../internal/Pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { FloatingPanel } from "../../internal/FloatingPanel"
import { Glass } from "../../internal/Glass"
import { glassOpacity, iosDim, OpenedOnce, Overlay, useRestored } from "../../internal/Overlay"
import { useTheme } from "../../theme/ThemeProvider"
import { avatarColors } from "../Avatar/Avatar"
import { BottomSheetBase } from "../BottomSheet/BottomSheet"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { List, ListItem, useListMetrics } from "../List/List"
import { measure, type MenuAnchor, type Measurable } from "../Menu/Menu"
import { Text } from "../Text/Text"

export type ActionSheetAction = {
  label: string
  onPress?: () => void
  /** A symbol before the label; Android's list shows it, iOS leaves it out as UIAlertController does. */
  icon?: ReactNode
  destructive?: boolean
  disabled?: boolean
  testID?: string
}

export type ActionSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: ReactNode
  message?: ReactNode
  actions: ActionSheetAction[]
  /** The cancel action of iOS, the last of the panel. Android closes the sheet with a tap outside or Back. @default "Cancel" */
  cancelLabel?: string
  /**
   * The control the sheet opens from (a ref to a Button, a Pressable, a View). On iOS 26 the sheet then stands at it
   * as a glass panel, over or under it, with no Cancel: a tap anywhere else closes it (an iPhone's action sheet with a
   * `sourceItem`, WWDC25 "Build a UIKit app with the new design"). Android keeps its sheet from the bottom.
   */
  source?: RefObject<unknown>
  testID?: string
}

/**
 * A choice of actions (React Native only: the web has a Menu, a Popover or an alert Dialog). iOS 26 draws
 * UIAlertController's `.actionSheet` on an iPhone: with a `source`, a glass panel at that control (as the web's
 * Popover "Confirmation"), its 48pt capsule actions under the title and message, no Cancel, closed by a tap outside;
 * with no source, the same panel in the middle of the screen, Cancel its last capsule (as the web's alert Dialog with a
 * stacked footer). Android Telegram's sheet of choices: its gray sheet with the 36x4 grip 12 under its top, the items in
 * a white card 12 in with 16 corners (a destructive run a card of its own, as a screen's groups), List's rows: the words
 * 20 in, or a 42 round icon 16 in with the words at 72 in a 64 row. The title Telegram's big one (20 Medium in the text
 * color) over the card on its rows' words' line, with a message in 14 gray under it.
 */
export function ActionSheet(props: ActionSheetProps) {
  // An action sheet never opened renders nothing of its own: a screen holding several costs none of them until one opens
  return (
    <OpenedOnce open={props.open}>
      <ActionSheetView {...props} />
    </OpenedOnce>
  )
}

function ActionSheetView({ open, onOpenChange, title, message, actions, cancelLabel = "Cancel", source, testID }: ActionSheetProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { height: screen } = useWindowDimensions()
  const close = () => onOpenChange(false)
  const run = (action: ActionSheetAction) => {
    // A closing sheet runs nothing: a second tap while it leaves does not repeat the action
    if (action.disabled || !open) return
    action.onPress?.()
    close()
  }
  // Android: an item's tap takes the sheet away faster (180ms on its ease-out, Back and a tap outside keep the sheet's
  // 250) and runs the item once the sheet has gone. An item still waiting when the sheet opens again or goes with its
  // screen runs then, so a tap is never lost
  const picked = useRef<ActionSheetAction | null>(null)
  const [quick, setQuick] = useState(false)
  if (open && quick) setQuick(false)
  const runPicked = useCallback(() => {
    const action = picked.current
    picked.current = null
    action?.onPress?.()
  }, [])
  useEffect(() => {
    if (open) runPicked()
  }, [open, runPicked])
  useEffect(() => runPicked, [runPicked])
  const pick = (action: ActionSheetAction) => {
    if (action.disabled || !open || picked.current) return
    picked.current = action
    setQuick(true)
    close()
  }
  const ids = { title: useId(), message: useId() }
  const list = useListMetrics()
  // The source's place, measured as the sheet opens (and again when the window turns)
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null)
  // A source that measures to nothing (no view yet, or one with no size): the sheet stands in the middle instead
  const [unplaced, setUnplaced] = useState(false)
  const { width: windowWidth } = useWindowDimensions()
  const sourced = !theme.isAndroid && source != null && !unplaced
  // At its source it opens once its anchor is measured: whether it was restored is read from its own `open`
  const restored = useRestored(open)
  // A new opening (or the window turning while open) measures again: the panel never shows at the source's last place
  // first. Closed, the next opening tries its source again
  const measuring = theme.isAndroid || source == null ? null : open ? `open ${windowWidth} ${screen}` : "closed"
  const [measured, setMeasured] = useState({ measuring, source })
  if (measured.measuring !== measuring || measured.source !== source) {
    setMeasured({ measuring, source })
    if (measuring === "closed") setUnplaced(false)
    else if (measuring != null) setAnchor(null)
  }
  useEffect(() => {
    if (theme.isAndroid || source == null || !open) return
    let live = true
    // A frame at a time: a sheet open as its screen appears waits for its source's layout, up to 120 frames (2s), then
    // stands in the middle
    let frame = 0
    const attempt = (left: number) => {
      frame = requestAnimationFrame(() =>
        measure(source.current as Measurable | null, (box) => {
          if (!live) return
          const placed = box.width > 0 || box.height > 0
          if (!placed && left > 0) return attempt(left - 1)
          setAnchor(placed ? box : null)
          setUnplaced(!placed)
        }),
      )
    }
    attempt(120)
    return () => {
      live = false
      cancelAnimationFrame(frame)
    }
  }, [open, theme.isAndroid, source, windowWidth, screen])
  if (theme.isAndroid) {
    const m = theme.material
    const icons = actions.some((action) => action.icon)
    // The items in cards, as a screen's groups: a run of destructive ones a card of its own
    const groups: { action: ActionSheetAction; index: number }[][] = []
    actions.forEach((action, index) => {
      const last = groups[groups.length - 1]
      if (last != null && !!last[0].action.destructive === !!action.destructive) last.push({ action, index })
      else groups.push([{ action, index }])
    })
    return (
      <BottomSheetBase
        open={open}
        onOpenChange={onOpenChange}
        testID={testID}
        grouped
        aria-label={typeof title === "string" ? title : undefined}
        // With reduced motion the exit is at once either way
        exit={quick && !theme.reducedMotion ? ANDROID_PICK_EXIT : undefined}
        onExited={runPicked}
        androidClose={false}
      >
        {/* Telegram's big sheet title (BottomSheet's bigTitle): 20 Medium in the text color, on the rows' words' line, in
            a 48dp row 6 under the grip's room; a message under it in 14 gray; the card 24 under them, as a sheet's first block */}
        {title != null || message != null ? (
          <View style={[styles.androidHeader, { paddingHorizontal: list.rowInset }]}>
            {title != null ? (
              <Text nativeID={ids.title} accessibilityRole="header" color={m.onSurface} weight="medium" style={styles.androidTitle}>
                {title}
              </Text>
            ) : null}
            {message != null ? (
              <Text nativeID={ids.message} color={theme.colors.labelSecondary} style={styles.androidMessage}>
                {message}
              </Text>
            ) : null}
          </View>
        ) : null}
        <View style={{ gap: list.sectionGap }}>
          {groups.map((group) => (
            <List key={group[0].index}>
              {group.map(({ action, index }) => {
                // Telegram's choice with a round icon: the symbol in a 42 circle of the soft fill (the danger's for a
                // destructive one); an item with none keeps the circle's room, so the words stay on one line
                const circle = avatarColors(theme, action.destructive ? "danger" : "secondary", "soft")
                return (
                  <ListItem
                    // Two actions may share a label: each keeps its place in `actions`
                    key={index}
                    label={action.label}
                    destructive={action.destructive}
                    disabled={action.disabled}
                    onPress={() => pick(action)}
                    testID={action.testID}
                    leadingSize={icons ? ANDROID_ICON_CIRCLE : undefined}
                    leading={
                      icons ? (
                        // A disabled action fades whole, its circle with its words
                        <View style={[styles.androidCircle, action.icon ? { backgroundColor: circle.background } : null, action.disabled ? styles.androidDisabled : null]}>
                          {action.icon ? (
                            <IconDefaultsProvider size={24} color={circle.text}>
                              {action.icon}
                            </IconDefaultsProvider>
                          ) : null}
                        </View>
                      ) : undefined
                    }
                  />
                )
              })}
            </List>
          ))}
        </View>
      </BottomSheetBase>
    )
  }
  const height = theme.length("--dialog-alert-action-height", 48)
  const action = (item: ActionSheetAction, key: number | string, preferred = false) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!item.disabled }}
      disabled={item.disabled}
      onPress={() => (preferred ? close() : run(item))}
      testID={item.testID}
      style={({ pressed }) => [
        styles.iosAction,
        {
          minHeight: height,
          borderRadius: height / 2,
          backgroundColor: theme.color("--dialog-alert-fill"),
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {/* iOS 27's action sheet: every action one weight, 17/22, a destructive one in the native red (the danger
          solid). The kit's SF Semibold draws as heavy as Inter's Medium, so Medium, Cancel too */}
      <Text
        weight="medium"
        color={item.disabled ? theme.color("--mobile-label-tertiary") : item.destructive ? theme.color("--color-background-danger-solid") : theme.colors.text}
        style={styles.iosLabel}
      >
        {item.label}
      </Text>
    </Pressable>
  )
  const header =
    title != null || message != null ? (
      <View style={styles.iosHeader}>
        {title != null ? (
          <Text nativeID={ids.title} weight="semibold" accessibilityRole="header" style={styles.iosHeaderText}>
            {title}
          </Text>
        ) : null}
        {message != null ? (
          <Text nativeID={ids.message} style={styles.iosHeaderText}>
            {message}
          </Text>
        ) : null}
      </View>
    ) : null
  if (sourced) {
    // At its source: the phone popover's glass and corners (the web's Popover "Confirmation"), no Cancel
    return (
      <FloatingPanel
        open={open && anchor != null}
        restored={restored}
        onDismiss={close}
        anchor={anchor}
        side="top"
        align="center"
        sideOffset={8}
        collisionPadding={{ top: Math.max(insets.top, 8), bottom: Math.max(insets.bottom, 8), left: 8, right: 8 }}
        glass
        role="dialog"
        aria-label={typeof title === "string" ? title : undefined}
        testID={testID}
        style={{ width: Math.min(windowWidth - 16, theme.length("--action-sheet-source-width", 300)), maxHeight: screen - insets.top - insets.bottom - 16 }}
      >
        {() => (
          <Glass
            radius={theme.length("--popover-radius", 34)}
            elevation="raised"
            fillToken="--popover-mobile-background"
            shadowToken="--menu-shadow"
            style={styles.iosPanel}
          >
            <ScrollView style={styles.scroll} contentContainerStyle={styles.iosList} bounces={false}>
              {header}
              {actions.map((item, index) => action(item, index))}
            </ScrollView>
          </Glass>
        )}
      </FloatingPanel>
    )
  }
  // The web names the sheet by its title and describes it by its message; a phone keeps the modal view
  const a11y =
    Platform.OS === "web"
      ? {
          role: "dialog" as const,
          "aria-modal": true,
          "aria-labelledby": title != null ? ids.title : undefined,
          "aria-describedby": message != null ? ids.message : undefined,
        }
      : { accessibilityViewIsModal: true }
  return (
    <Overlay open={open} onDismiss={close} scrim={iosDim(theme)} testID={testID}>
      {(progress, opening, focus) => (
        <View pointerEvents="box-none" style={styles.center}>
          <Animated.View
            {...a11y}
            // On the web the sheet itself takes the first focus, not its first action with a ring
            tabIndex={focus.tabIndex}
            onBlur={focus.onBlur}
            style={[
              focus.style,
              styles.iosStack,
              {
                maxHeight: screen - insets.top - insets.bottom - 16,
                opacity: glassOpacity(progress, opening),
                // An alert's entrance: it grows from 1.1 as it fades in; with reduced motion it fades in place. A
                // transform would stop the glass's blur on the web, so the web only fades
                transform: theme.reducedMotion || Platform.OS === "web" ? undefined : [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1.1, 1] }) }],
              },
            ]}
          >
            <Glass radius={theme.length("--dialog-alert-radius", 34)} elevation="raised" fillToken="--dialog-alert-background" style={[styles.iosPanel, styles.shrink]}>
              {/* Many actions scroll inside the panel; Cancel stays in view at its end */}
              <ScrollView style={styles.scroll} contentContainerStyle={styles.iosList} bounces={false}>
                {header}
                {actions.map((item, index) => action(item, index))}
              </ScrollView>
              {action(
                {
                  label: cancelLabel,
                  testID: testID ? `${testID}-cancel` : undefined,
                },
                "cancel",
                true,
              )}
            </Glass>
          </Animated.View>
        </View>
      )}
    </Overlay>
  )
}

/** Telegram's round icon in a sheet of choices, in dp. */
const ANDROID_ICON_CIRCLE = 42

/** How fast Android's menu sheet leaves after an item's tap, in ms. */
const ANDROID_PICK_EXIT = 180

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  // An alert's width at most (the kit's 300), 8 from the screen's edges on a narrow phone
  iosStack: { width: "100%", maxWidth: 316, paddingHorizontal: 8 },
  // iOS 27's action sheet (the iOS kit): 14 around, the actions 8 apart
  iosPanel: { padding: 14, gap: 8 },
  iosList: { gap: 8 },
  shrink: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  // The title Semibold and the message Regular, both Body 17/22 in the label color at the start, 8 in, 24 over the actions
  iosHeader: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 16, gap: 10 },
  iosHeaderText: { fontSize: 17, lineHeight: 22 },
  iosAction: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderCurve: "continuous",
  },
  iosLabel: { fontSize: 17, lineHeight: 22, textAlign: "center" },
  // The title's row under the grip's room (the content's 4 and 2 more), 8 over the card
  androidHeader: { minHeight: 48, justifyContent: "center", paddingTop: 2, paddingBottom: 24, gap: 4 },
  androidTitle: { fontSize: 20, lineHeight: 24 },
  androidMessage: { fontSize: 14, lineHeight: 18 },
  androidCircle: { width: ANDROID_ICON_CIRCLE, height: ANDROID_ICON_CIRCLE, borderRadius: ANDROID_ICON_CIRCLE / 2, alignItems: "center", justifyContent: "center" },
  androidDisabled: { opacity: 0.5 },
})
