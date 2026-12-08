import { cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react"
import { Dimensions, Platform, View, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from "react-native"
import { isTypingElement } from "../../internal/a11y"
import { childrenOfType } from "../../internal/children"
import { useStillCopy } from "../../internal/stillCopy"
import { useTheme } from "../../theme/ThemeProvider"
import { ContextMenuAccessoryEmojiPanel } from "./AccessoryEmojiPanel"
import { Menu, MenuAccessoryItem, MenuSurface, hasCheckedItems, measure, type MenuAccessory, type MenuAnchor, type MenuContentProps, type Measurable } from "../Menu/Menu"

/** A touch and hold opens the menu after half a second, as the web's ContextMenu (CONTEXT_MENU_LONG_PRESS). */
export const CONTEXT_MENU_LONG_PRESS = 500

type ContextMenuState = {
  open: boolean
  setOpen: (next: boolean) => void
  anchor: MenuAnchor | null
  /** Whether the element is measured for this opening: the menu stands on it only then. */
  measured: boolean
  preview: ReactNode
  look: PreviewLook
  setTarget: (node: Measurable | null, preview: ReactNode, look: PreviewLook) => void
  accessory: MenuAccessory | null
}

/** How the held element lifts: its own corner radius, and whether it stands on the preview's card or on its own. */
type PreviewLook = { radius?: number; shape: ContextMenuPreviewShape; outline?: ContextMenuTriggerProps["outline"] }

/**
 * `card`: the element on the preview's card (a grouped surface, clipped to the kit's 30 or half the element's height).
 * `element`: an element that draws its own shape, such as a chat bubble, lifts as it is, with no card, no clip and no
 * shadow, as the messenger lifts a message (its box is not its shape: a shadow of it drew a plate beside a photo's
 * reactions).
 */
export type ContextMenuPreviewShape = "card" | "element"

const CARD: PreviewLook = { shape: "card" }

const ContextMenuContext = createContext<ContextMenuState | null>(null)

function useContextMenu(part: string) {
  const context = useContext(ContextMenuContext)
  if (!context) throw new Error(`${part} must be inside a ContextMenu`)
  return context
}

export type ContextMenuProps = {
  children: ReactNode
  /** Holds the menu open or closed. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/**
 * A menu of actions for an element, opened by a touch and hold (and a right click on the web): on iOS 27 the screen
 * dims and blurs, the element stays clear over it as a lifted preview, and the glass menu stands 16 from it by the
 * third of the screen it is in, over it when it stands in the lower half; on Android Material's popup under the
 * element, the screen dimmed around it. Parts as @plexui/ui: `ContextMenu.Trigger`, `ContextMenu.Content`, and the
 * items of Menu (`ContextMenu.Item`, `ContextMenu.Separator`, `ContextMenu.Label`). A `ContextMenu.Accessory` among
 * its parts sets a bar of `ContextMenu.AccessoryItem`s over the lifted element (a row of reactions).
 */
function ContextMenuRoot({ children, open: openProp, onOpenChange }: ContextMenuProps) {
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null)
  const [measured, setMeasured] = useState(false)
  const target = useRef<{ node: Measurable | null; preview: ReactNode; look: PreviewLook }>({ node: null, preview: null, look: CARD })
  const [preview, setPreview] = useState<ReactNode>(null)
  const [look, setLook] = useState<PreviewLook>(CARD)
  const apply = useCallback(
    (next: boolean) => {
      if (openProp === undefined) setOwn(next)
      onOpenChange?.(next)
    },
    [openProp, onOpenChange],
  )
  const setOpen = apply
  const applyRef = useRef(apply)
  useLayoutEffect(() => {
    applyRef.current = apply
  })
  // The element is measured as the menu opens, by a touch and hold or by `open`: the menu and its preview stand where
  // it is. Until then nothing is drawn. As it closes the last measure stays, so the preview goes back from where it
  // stood (cleared, it went to the middle of the screen at no size)
  // Closed, the next opening is measured again
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (!open) setMeasured(false)
  }
  useEffect(() => {
    if (!open) return
    let live = true
    measure(target.current.node, (box) => {
      if (!live) return
      setAnchor(box)
      setPreview(target.current.preview)
      setLook(target.current.look)
      setMeasured(true)
    })
    // A turn of the screen moves the element: the menu closes, as iOS dismisses a context menu on rotation
    const sub = Dimensions.addEventListener("change", () => applyRef.current(false))
    return () => {
      live = false
      sub.remove()
    }
  }, [open])
  const setTarget = useCallback((node: Measurable | null, next: ReactNode, nextLook: PreviewLook) => {
    target.current = { node, preview: next, look: nextLook }
  }, [])
  // The accessory is a part of the menu's own (its element draws nothing): read from the children as they render
  const accessory = childrenOfType<ContextMenuAccessoryProps>(children, ContextMenuAccessory)[0]?.props ?? null
  return <ContextMenuContext.Provider value={{ open, setOpen, anchor, measured, preview, look, setTarget, accessory }}>{children}</ContextMenuContext.Provider>
}
ContextMenuRoot.displayName = "ContextMenu"

type Holdable = {
  onLongPress?: (...args: unknown[]) => void
  onPress?: unknown
  accessibilityActions?: ReadonlyArray<{ name: string; label?: string }>
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void
}

/**
 * The element the menu is for: a ListItem, a Pressable, a Button, anything with `onLongPress`. Its own press still
 * runs; a touch and hold opens the menu, and so does a right click on the web. The lifted preview on iOS is the
 * element drawn again from its props, so state the element keeps inside itself is not in it.
 */
export type ContextMenuTriggerProps = {
  children: ReactElement<Holdable>
  style?: StyleProp<ViewStyle>
  /**
   * The element's own corner radius. On iOS the lifted preview keeps these corners; on Android the dimming is cut
   * around the element at them. Unset: a card at the kit's 30
   * (half the element's height at most) on iOS, square on Android.
   */
  radius?: number
  /**
   * Android: the element's own outline where it is not a rounded rectangle (a chat bubble's tail): an SVG path in the
   * window's points for the box the element is measured at, which the dimming is cut around. Unset: the box at `radius`.
   */
  outline?: (box: { x: number; y: number; width: number; height: number }) => string | null | undefined
  /** `card` (default) lifts the element on the preview's card; `element` lifts an element that draws its own shape as it is. */
  shape?: ContextMenuPreviewShape
}

/** Whether this part stands in a still copy of a moving bar without its menu (set round the old screen's bar). */
function useUnwired() {
  const copy = useStillCopy()
  const context = useContext(ContextMenuContext)
  return copy && context == null
}

function ContextMenuTrigger(props: ContextMenuTriggerProps) {
  // Without its menu a still copy draws the element, wired to nothing
  return useUnwired() ? <View style={props.style}>{props.children}</View> : <WiredContextMenuTrigger {...props} />
}

function WiredContextMenuTrigger({ children, style, radius, outline, shape = "card" }: ContextMenuTriggerProps) {
  const theme = useTheme()
  const { setOpen, setTarget, open, measured } = useContextMenu("ContextMenu.Trigger")
  // A still copy of a moving bar draws the element and tells the menu nothing: the live element is its target
  const copy = useStillCopy()
  const child = isValidElement<Holdable>(children) ? children : null
  const own = child?.props
  // The element's own long press gets its event, then the menu opens
  const hold = (...args: unknown[]) => {
    own?.onLongPress?.(...args)
    setOpen(true)
  }
  // VoiceOver and TalkBack open it through the element's long-press action (ListItem names it itself)
  const actions = own?.accessibilityActions ?? []
  const a11y = actions.some((action) => action.name === "longpress")
    ? null
    : {
        accessibilityActions: [...actions, { name: "longpress" }],
        onAccessibilityAction: (event: AccessibilityActionEvent) => {
          if (event.nativeEvent.actionName === "longpress") hold()
          else own?.onAccessibilityAction?.(event)
        },
      }
  // The preview is the element drawn again over the dimming, taking no presses
  const preview = child ? cloneElement(child, { onLongPress: undefined, onPress: undefined }) : null
  const web = Platform.OS === "web"
  return (
    <View
      ref={copy ? undefined : (next: unknown) => setTarget(next as Measurable | null, preview, { radius, shape, outline })}
      collapsable={false}
      // The element hides under its lifted preview while the menu is open, so it is not drawn twice; Android lifts an
      // element that draws its own shape (a message) and keeps any other lit in its place
      style={[{ opacity: open && measured && (!theme.isAndroid || shape === "element") ? 0 : 1 }, style]}
      {...(web
        ? {
            onContextMenu: (event: { preventDefault: () => void }) => {
              event.preventDefault()
              setOpen(true)
            },
            // A press on the element leaves a text field its focus, as a hold on iOS keeps the keyboard up: the menu
            // it opens keeps it there too
            onMouseDown: (event: { preventDefault: () => void }) => {
              if (isTypingElement((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement)) event.preventDefault()
            },
            // The keyboard's menu key and Shift+F10 on the focused element, as a right click
            onKeyDown: (raw: unknown) => {
              const event = raw as { key: string; shiftKey: boolean; preventDefault: () => void }
              if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return
              event.preventDefault()
              setOpen(true)
            },
          }
        : null)}
    >
      {child ? cloneElement(child, { onLongPress: hold, ...a11y }) : children}
    </View>
  )
}
ContextMenuTrigger.displayName = "ContextMenu.Trigger"

export type ContextMenuContentProps = Omit<MenuContentProps, "align">

/** The menu: Menu's items, 250 wide on iOS. */
function ContextMenuContent(props: ContextMenuContentProps) {
  // A still copy opens nothing: without its menu it draws nothing either
  return useUnwired() ? null : <WiredContextMenuContent {...props} />
}

function WiredContextMenuContent(props: ContextMenuContentProps) {
  const theme = useTheme()
  const { open, setOpen, anchor, measured, preview, look, accessory } = useContextMenu("ContextMenu.Content")
  // The preview keeps a row's corners to half its height, else the kit's 30 (--context-menu-preview-radius); a
  // Trigger's `radius` is the element's own corners
  // Items that say `checked` make a set of options, with the checkmark's column, as in Menu
  const check = hasCheckedItems(props.children)
  const half = (anchor?.height ?? 60) / 2
  const radius = Math.min(look.radius ?? theme.length("--context-menu-preview-radius", 30), half)
  if (theme.isAndroid) {
    // Android: Telegram's popup under the element at its end, 200 wide at the least, the screen dimmed 20% around it; an
    // element that draws its own shape (a message) lifts as on iOS, its copy over the blurred dim, the bar over it and
    // the popup under it, moved up together to fit (the owner's)
    const lift = look.shape === "element" ? { preview, radius, bare: true } : undefined
    return <MenuSurface {...props} check={check} open={open && measured && anchor != null} anchor={anchor} row={anchor ? { box: anchor, radius: { top: look.radius ?? 0, bottom: look.radius ?? 0 }, outline: look.outline?.(anchor) ?? undefined } : null} cover={false} hold context={lift} accessory={accessory} onClose={() => setOpen(false)} />
  }
  return <MenuSurface {...props} check={check} open={open && measured && anchor != null} anchor={anchor} context={{ preview, radius, bare: look.shape === "element" }} accessory={accessory} onClose={() => setOpen(false)} />
}
ContextMenuContent.displayName = "ContextMenu.Content"

export type ContextMenuAccessoryProps = {
  /**
   * Its items: `ContextMenu.AccessoryItem`s, the bar's More last; and a `ContextMenu.AccessoryEmojiPanel` the bar's
   * More opens it into.
   */
  children: ReactNode
  /** The bar's name for assistive technologies ("Reactions"). */
  accessibilityLabel?: string
  /**
   * On iOS, a messenger's reactions bar: a tail of two drops of its glass toward the element, the bar on the side of
   * the element with more room past it and 8 over it (ACCESSORY_TAIL). Message sets it on iOS. @default false
   */
  tail?: boolean
  testID?: string
}

/**
 * A bar of items over the lifted element, coming and going with the menu: a row of reactions with More at its end, as
 * Tapback over a message on iOS 27. On iOS a glass capsule 46 tall, 7 over the element, set by the third of the screen
 * it is in as the menu, the menu under the element (the element moves down if the bar would not fit over it); on
 * Android Telegram's glass pill 48dp tall 8dp over the element, the popup menu (200 wide at the least) under it and
 * the screen dimmed 20% around both. A part
 * of the ContextMenu, beside its Trigger and Content; it draws nothing in place. A press of an item closes the menu.
 */
function ContextMenuAccessory(_props: ContextMenuAccessoryProps) {
  return null
}
ContextMenuAccessory.displayName = "ContextMenu.Accessory"

export type { MenuAccessoryItemProps as ContextMenuAccessoryItemProps } from "../Menu/Menu"
export { ACCESSORY_EMOJI_PANEL, type ContextMenuAccessoryEmojiPanelProps } from "./AccessoryEmojiPanel"
export { ACCESSORY_PANEL, ACCESSORY_TAIL } from "../Menu/Menu"

export const ContextMenu = Object.assign(ContextMenuRoot, {
  Trigger: ContextMenuTrigger,
  Content: ContextMenuContent,
  Accessory: ContextMenuAccessory,
  AccessoryItem: MenuAccessoryItem,
  AccessoryEmojiPanel: ContextMenuAccessoryEmojiPanel,
  Item: Menu.Item,
  Separator: Menu.Separator,
  Label: Menu.Label,
})
