import {
  cloneVNode,
  Comment as CommentVNode,
  computed,
  createCommentVNode,
  defineComponent,
  Fragment as FragmentVNode,
  h,
  inject,
  isVNode,
  markRaw,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  watch,
  watchEffect,
  withCtx,
  type ComputedRef,
  type InjectionKey,
  type PropType,
  type ShallowRef,
  type VNode,
  type VNodeArrayChildren,
} from "vue"
import {
  DropdownMenuContent as RekaDropdownMenuContent,
  DropdownMenuPortal as RekaDropdownMenuPortal,
  DropdownMenuRoot as RekaDropdownMenuRoot,
  Presence,
  injectDropdownMenuRootContext,
  useDirection,
  useId,
} from "reka-ui"
import { useEscCloseStack } from "../../composables/useEscCloseStack.js"
import { isHoverPointer } from "../../lib/inputMode.js"
import { hasContent } from "../../lib/slotContent.js"
import { firstElementChild } from "../Tooltip/slot.js"
import { keepMovedFocus, preventDefaultHandler, toCssVariables } from "../../lib/helpers.js"
import { Button } from "../Button/index.js"
import { Check, ChevronDown, ChevronRight } from "../Icon/index.js"
import { useLinkComponent } from "../PlexUIProvider/internal.js"
import { composeEventHandlers, mergeSlotProps } from "../Tooltip/slot.js"
import type { LinkComponent } from "../PlexUIProvider/index.js"
import { TransitionGroup } from "../Transition/index.js"
import { createExitGuard, overlayTiming, overlayTimingQuick, reducedMotionEnter } from "../Transition/shared.js"
import { growsFromButton, MENU_SPRING_MS, sourceScale } from "../../lib/presentMotion.js"
import {
  MenuLevelKey,
  MenuRootInternalsKey,
  MenuSubInternalsKey,
  SUB_CLOSE_KEYS,
  SUB_OPEN_KEYS,
  box,
  compose,
  getCheckedState,
  getOpenState,
  isIndeterminate,
  provideMenuContentContext,
  selectableItemListeners,
  splitListeners,
  trackKeyboardUse,
  useMenuItemImpl,
  useMenuItemSelect,
  useMenuLevel,
  useMenuRootInternals,
  useMenuSubInternals,
  whenMouse,
  type CheckedState,
  type GraceIntent,
  type ItemImplHandlers,
  type MenuLevel,
  type MenuSubInternals,
} from "./internal.js"
import { useFloatingBoundary } from "../../composables/useFloatingBoundary.js"
import { PHONE_LAYOUT } from "../PhoneLayout/PhoneLayout.js"
import { usePhoneSubmenu } from "../../composables/usePhoneSubmenu.js"
import { focusPhoneSubmenuEntry } from "../../lib/menuSubmenuPlacement.js"
import { ignoreReleaseOverTrigger, markCoveredMenuTrigger, observeMenuTriggerCover, type MenuTriggerCover } from "../../lib/menuTriggerCover.js"
import { completeInitialPhoneSubmenuFocus, deferInitialPhoneSubmenuFocus, delegateInitialPhoneSubmenuFocus } from "../../lib/menuInitialFocus.js"
import s from "@plexui/styles/components/Menu/Menu.module.css"
import { HOLD_PRESSES_CLASS, holdEnteringPresses } from "../../lib/holdEnteringPresses.js"

// Presses that start while a dialog or menu comes in are held, as on iOS (lib/holdEnteringPresses)
holdEnteringPresses()

// A touch listener lets iOS Safari apply :active, which draws the pressed capsule of a phone row (Menu.module.css).
// React listens for touchstart at its root already.
const pressListeners = { onTouchstartPassive: () => {} }

// Vue port of packages/ui/src/components/Menu/Menu.tsx. Exports are flat
// (`Menu`, `MenuTrigger`, `MenuContent`, ...) because runtime-compiled
// templates cannot resolve `Menu.Trigger` from the `components` option.
//
// Reka UI provides the root state, positioning, the dismissable layer, the
// focus scope and the portal. Where Reka's menu differs from Radix's, this
// port follows Radix so the DOM and behaviour match React:
// - The trigger opens on pointerdown (Reka: click) and runs after the child's
//   own handlers, skipped when one called preventDefault().
// - Items, their roving focus (tabindex 0 on the current item,
//   data-orientation, data-highlighted on focus), typeahead, selection and
//   the submenu pointer grace area are Radix's (see ./internal.ts). Labels
//   get no generated id and groups no aria-labelledby.
// - Tab is held in the menu whether or not it is modal; focus returns to the
//   trigger synchronously on close; Escape closes one level at a time
//   (Reka's submenu closes the whole menu).
// - Submenus are a nested Reka root, so the submenu's Escape and outside
//   interactions follow Radix's submenu rules.
// - Open changes are reported only when the state changes, like Radix's
//   controlled state.
// - The content keeps the custom property names the shared CSS reads
//   (`--radix-dropdown-menu-content-*`), pointing at Reka's
//   `--reka-popper-*` values.

// ---------------------------------------------------------------------------
// Plex contexts (React's MenuContext and SubmenuContext)

// A delayed programmatic restore may inherit focus-visible from the menu.
// Keep the focus, but suppress the Button ring only for this pointer restore.
const markPointerFocusRestore = (trigger: HTMLElement) => {
  const doc = trigger.ownerDocument
  let active = true
  let restoring = true
  const clear = () => {
    active = false
    trigger.removeAttribute("data-menu-pointer-focus")
    trigger.removeEventListener("blur", clear)
    trigger.removeEventListener("focus", onFocus)
    doc.removeEventListener("keydown", clear, true)
  }
  const onFocus = () => {
    if (!restoring) clear()
  }
  trigger.setAttribute("data-menu-pointer-focus", "")
  trigger.addEventListener("blur", clear)
  trigger.addEventListener("focus", onFocus)
  doc.addEventListener("keydown", clear, true)
  queueMicrotask(() => {
    if (!active) return
    restoring = false
    // Radix can skip its restore after an outside interaction.
    if (doc.activeElement !== trigger) clear()
  })
  return clear
}

type MenuContextValue = {
  open: ComputedRef<boolean>
  setOpen: (next: boolean) => void
  prepareFocusRestore: (trigger: HTMLElement) => void
}

const MenuContextKey: InjectionKey<MenuContextValue> = Symbol("PlexUIMenu")

/** @internal The open state of the enclosing Menu, for ContextMenu. Not exported from the package index. */
export const useMenuContext = () => {
  const context = inject(MenuContextKey, null)
  if (!context) throw new Error("Menu components must be wrapped in <Menu />")
  return context
}

type SubmenuContextValue = {
  open: ComputedRef<boolean>
  setOpen: (next: boolean) => void
  triggerRef: ShallowRef<HTMLElement | null>
}

const SubmenuContextKey: InjectionKey<SubmenuContextValue> = Symbol("PlexUISubmenu")

const useSubmenuContext = () => {
  const context = inject(SubmenuContextKey, null)
  if (!context) throw new Error("Submenu components must be wrapped in <Sub />")
  return context
}

// React's blur events from a submenu bubble through the React tree to the
// parent menus, which clear their typeahead buffer
type ParentContent = { resetSearch: () => void }
const ParentContentKey: InjectionKey<ParentContent> = Symbol("PlexUIMenuParentContent")

type ItemIndicatorContextValue = { checked: () => CheckedState }
const ItemIndicatorKey: InjectionKey<ItemIndicatorContextValue> = Symbol("PlexUIMenuItemIndicator")

type RadioGroupContextValue = { value: () => string | undefined; onValueChange: (value: string) => void }
const RadioGroupKey: InjectionKey<RadioGroupContextValue> = Symbol("PlexUIMenuRadioGroup")

const resolveElement = (el: unknown): HTMLElement | null => {
  const node = el && typeof el === "object" && "$el" in el ? (el as { $el: unknown }).$el : el
  // A multi-root component's $el is the text node opening its fragment; the
  // element follows it (as in Reka)
  const element = node instanceof Text ? node.nextElementSibling : node
  return element instanceof HTMLElement ? element : null
}

// ---------------------------------------------------------------------------
// Menu

/** Dropdown menu root. Open state is internal; `forceOpen` overrides it. */
export const Menu = defineComponent({
  name: "Menu",
  // Like React, only the declared props are used
  inheritAttrs: false,
  props: {
    /** Force the menu to remain open or closed */
    forceOpen: { type: Boolean, default: undefined },
    /**
     * When set to `true`, interaction with outside elements will be disabled and only menu content will be visible to screen readers.
     * @default false
     */
    modal: { type: Boolean, default: false },
  },
  emits: {
    /** The menu opened */
    open: () => true,
    /** The menu closed */
    close: () => true,
  },
  setup(props, { slots, emit }) {
    const open = ref(false)
    const isOpen = computed(() => props.forceOpen ?? open.value)

    const handleOpenChange = (nextState: boolean) => {
      open.value = nextState
      if (nextState) emit("open")
      else emit("close")
    }

    useEscCloseStack(
      () => open.value,
      () => handleOpenChange(false),
    )

    // Radix's controlled root reports a change only when it differs from the
    // rendered state (two changes before the next render both report)
    let renderedOpen = isOpen.value
    const setOpen = (nextState: boolean) => {
      if (nextState !== renderedOpen) handleOpenChange(nextState)
    }

    const isUsingKeyboard = box(false)
    let clearPointerFocus: (() => void) | undefined
    const prepareFocusRestore = (trigger: HTMLElement) => {
      clearPointerFocus?.()
      clearPointerFocus = undefined
      if (!isUsingKeyboard.current && trigger.isConnected) {
        clearPointerFocus = markPointerFocusRestore(trigger)
      }
    }
    provide(MenuContextKey, { open: isOpen, setOpen: handleOpenChange, prepareFocusRestore })
    // Radix's Menu root: an open menu closes when the window loses focus, to another app or another frame of the page.
    let stopBlur: (() => void) | undefined
    const closeOnBlur = (nextOpen: boolean) => {
      stopBlur?.()
      stopBlur = undefined
      if (!nextOpen) return
      const handleBlur = () => setOpen(false)
      window.addEventListener("blur", handleBlur)
      stopBlur = () => window.removeEventListener("blur", handleBlur)
    }
    watch(isOpen, closeOnBlur, { flush: "post" })
    let stopTracking: (() => void) | undefined
    onMounted(() => {
      stopTracking = trackKeyboardUse(isUsingKeyboard)
      closeOnBlur(isOpen.value)
    })
    onBeforeUnmount(() => {
      stopTracking?.()
      stopBlur?.()
      clearPointerFocus?.()
    })

    const level: MenuLevel = { open: () => isOpen.value, onOpenChange: setOpen, content: shallowRef(null) }
    provide(MenuLevelKey, level)
    provide(MenuRootInternalsKey, {
      onClose: () => setOpen(false),
      isUsingKeyboard,
      dir: useDirection(),
      modal: () => props.modal,
      trigger: shallowRef(null),
    })

    return () => {
      renderedOpen = isOpen.value
      return h(
        RekaDropdownMenuRoot,
        { "open": renderedOpen, "modal": props.modal, "onUpdate:open": setOpen },
        { default: () => slots.default?.() },
      )
    }
  },
})

// ---------------------------------------------------------------------------
// Trigger

/**
 * Renders its child as the menu's trigger (Radix's `asChild`). Other
 * attributes and listeners reach the child too, merged as Radix's Slot does.
 */
export const MenuTrigger = defineComponent({
  name: "MenuTrigger",
  inheritAttrs: false,
  props: {
    /** Prevents the menu from opening */
    disabled: { type: Boolean, default: false },
  },
  setup(props, { slots, attrs }) {
    const rootContext = injectDropdownMenuRootContext()
    const internals = useMenuRootInternals()
    const level = useMenuLevel()
    rootContext.triggerId ||= useId(undefined, "reka-dropdown-menu-trigger")
    // Set here so the trigger's aria-controls is ready when the content opens
    rootContext.contentId ||= useId(undefined, "reka-dropdown-menu-content")

    const setRef = (el: unknown) => {
      const element = resolveElement(el)
      internals.trigger.value = element
      // Reka leaves pointer-downs on its trigger to the trigger
      rootContext.triggerElement.value = element ?? undefined
    }

    let handledClick = false

    // After the child's own handlers, skipped when one called preventDefault()
    const onPointerdown = (event: PointerEvent) => {
      handledClick = false
      if (event.defaultPrevented) {
        handledClick = true
        return
      }
      if (event.pointerType === "pen" || !isHoverPointer(event)) return
      // only call handler if it's the left button (mousedown gets triggered by all mouse buttons)
      // but not when the control key is pressed (avoiding MacOS right click)
      if (!props.disabled && event.button === 0 && event.ctrlKey === false) {
        handledClick = true
        const wasOpen = level.open()
        level.onOpenChange(!wasOpen)
        // prevent trigger focusing when opening
        // this allows the content to be given focus without competition
        if (wasOpen) return
        event.preventDefault()
        ignoreReleaseOverTrigger(event.currentTarget as HTMLElement, event.pointerId)
      }
    }

    const onClick = (event: MouseEvent) => {
      const handled = handledClick
      handledClick = false
      if (event.defaultPrevented || props.disabled || event.button !== 0 || event.ctrlKey) return
      if (handled && event.detail !== 0) return
      level.onOpenChange(!level.open())
    }

    const onKeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return
      if (props.disabled) return
      if (["Enter", " "].includes(event.key)) level.onOpenChange(!level.open())
      if (event.key === "ArrowDown") level.onOpenChange(true)
      // prevent keydown from scrolling window / first focused item to execute
      // that keydown (inadvertently closing the menu)
      if (["Enter", " ", "ArrowDown"].includes(event.key)) event.preventDefault()
    }

    return () => {
      const open = level.open()
      // Looks through fragments, so a child forwarded with `<slot />` works too
      const child = firstElementChild(slots.default?.())
      if (!child) return null
      // Radix's trigger props, then the caller's (React's Menu.Trigger
      // forwards them), with its handlers after the caller's
      const { onPointerdown: callerPointerdown, onPointercancel: callerPointercancel, onClick: callerClick, onKeydown: callerKeydown, ...restAttrs } = attrs
      const triggerProps = {
        "type": "button",
        "id": rootContext.triggerId,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? rootContext.contentId : undefined,
        "data-state": getOpenState(open),
        "data-disabled": props.disabled ? "" : undefined,
        // React leaves `disabled={false}` off an element, so an element that is not a button gets no attribute; a
        // component child still receives false, as Radix passes it.
        "disabled": typeof child.type === "string" ? props.disabled || undefined : props.disabled,
        ...restAttrs,
        "onPointerdown": (event: PointerEvent) => {
          handledClick = false
          composeEventHandlers(callerPointerdown, onPointerdown)(event)
          if (event.defaultPrevented) handledClick = true
        },
        "onPointercancel": (event: PointerEvent) => {
          handledClick = false
          composeEventHandlers(callerPointercancel, () => {})(event)
        },
        "onClick": (event: MouseEvent) => {
          composeEventHandlers(callerClick, onClick)(event)
          handledClick = false
        },
        "onKeydown": composeEventHandlers(callerKeydown, onKeydown),
      }
      return cloneVNode(mergeSlotProps(child, triggerProps), { ref: setRef }, true)
    }
  },
})

// ---------------------------------------------------------------------------
// Content

const COLLISION_PADDING = { bottom: 30, top: 30, left: 12, right: 12 }

// Inside a PhoneLayout a menu opens in its box, laid out as on a phone and kept within it; in a Dialog laid out as on a
// phone outside one it opens over the window, in a phone scope of its own (plan 176)
export const useMenuPhoneLayout = () => {
  const phoneLayout = inject(PHONE_LAYOUT, null)
  const container = computed(() => phoneLayout?.container.value ?? null)
  return {
    container,
    scoped: computed(() => !!phoneLayout?.phone.value && !container.value),
  }
}

export const useMenuBoundary = (active: () => boolean) => {
  const footerBoundary = useFloatingBoundary(active, COLLISION_PADDING)
  const { container } = useMenuPhoneLayout()
  return computed(() => {
    const box = container.value
    const footer = footerBoundary.value.collisionBoundary
    // The footer of a Page or Dialog in the box keeps the menu clear of it; one around the box does not hold it, and
    // the box clips what passes its edges
    return box && !(footer && box.contains(footer)) ? { collisionBoundary: box, collisionPadding: COLLISION_PADDING } : footerBoundary.value
  })
}

// The portal of a menu panel: into the PhoneLayout box, or a phone scope of its own around the transition
const menuPortal = (phoneLayout: ReturnType<typeof useMenuPhoneLayout>, group: () => VNode) =>
  h(RekaDropdownMenuPortal, { to: phoneLayout.container.value ?? undefined }, {
    default: () => [phoneLayout.scoped.value ? h("div", { "class": s.PhoneScope, "data-plex-layout": "phone" }, [group()]) : group()],
  })
const AUTOFOCUS_ON_UNMOUNT = "focusScope.autoFocusOnUnmount"

// Radix's names for the content custom properties (read by the shared CSS),
// in place of Reka's
const contentVariables = {
  "--radix-dropdown-menu-content-transform-origin": "var(--reka-popper-transform-origin)",
  "--radix-dropdown-menu-content-available-width": "var(--reka-popper-available-width)",
  "--radix-dropdown-menu-content-available-height": "var(--reka-popper-available-height)",
  "--radix-dropdown-menu-trigger-width": "var(--reka-popper-anchor-width)",
  "--radix-dropdown-menu-trigger-height": "var(--reka-popper-anchor-height)",
  "--reka-dropdown-menu-content-transform-origin": null,
  "--reka-dropdown-menu-content-available-width": null,
  "--reka-dropdown-menu-content-available-height": null,
  "--reka-dropdown-menu-trigger-width": null,
  "--reka-dropdown-menu-trigger-height": null,
}

type InteractOutsideEvent = CustomEvent<{ originalEvent: PointerEvent | FocusEvent }>
type MenuSide = "top" | "right" | "bottom" | "left"
type MenuAlign = "start" | "center" | "end"
type SizeValue = number | "auto"

const sizeProp = [Number, String] as PropType<SizeValue>

// The element Reka's content renders (`as`), without the `forceMount` Reka
// forwards down to it. Raw: Reka passes `as` through reactive props, and Vue
// warns about a component made reactive.
const MenuContentElement = markRaw(
  defineComponent({
    name: "MenuContentElement",
    inheritAttrs: false,
    setup(_props, { slots, attrs }) {
      return () => {
        const rest = { ...attrs }
        delete rest.forceMount
        return h("div", rest, slots.default?.())
      }
    },
  }),
)

/** Content of the root menu, mounted while it is open (Radix's DropdownMenuContent). */
const MenuRootContentImpl = defineComponent({
  name: "MenuRootContentImpl",
  props: {
    side: String as PropType<MenuSide>,
    sideOffset: Number,
    align: String as PropType<MenuAlign>,
    alignOffset: Number,
    width: sizeProp,
    minWidth: sizeProp,
    maxHeight: Number,
    layout: { type: String as PropType<"vertical" | "horizontal">, required: true },
    size: String as PropType<"sm" | "md" | "lg">,
    pill: Boolean,
    onCloseAutoFocus: { type: Function as PropType<(event: Event) => void>, required: true },
    onOpenAutoFocus: { type: Function as PropType<(event: Event) => void>, required: true },
    exitGuard: { type: Object as PropType<ReturnType<typeof createExitGuard>>, required: true },
    /** Whether the open menu grows out of its button: its timers wait for the spring then */
    onGrows: { type: Function as PropType<(grows: boolean) => void>, required: true },
  },
  setup(props, { slots }) {
    const rootContext = injectDropdownMenuRootContext()
    const internals = useMenuRootInternals()
    const level = useMenuLevel()
    const floatingBoundary = useMenuBoundary(level.open)
    const { prepareFocusRestore } = useMenuContext()
    rootContext.contentId ||= useId(undefined, "reka-dropdown-menu-content")

    const { contentHandlers, resetSearch } = provideMenuContentContext(() => level.content.value)
    provide(ParentContentKey, { resetSearch })
    // On a phone a menu without its own offset grows out of its trigger, covers it and opens toward the larger part
    // of the screen (menuTriggerCover.ts); one that opens to a side keeps its gap
    const coversTrigger = () => props.sideOffset === undefined && props.side !== "left" && props.side !== "right"
    const triggerCover = shallowRef<MenuTriggerCover | null>(null)
    watchEffect((onCleanup) => {
      const trigger = internals.trigger.value
      if (!coversTrigger() || !trigger) return
      onCleanup(observeMenuTriggerCover(trigger, (value) => { triggerCover.value = value }))
    })
    // A trigger the panel covers whole is hidden while it is open, as iOS turns a bar button into its menu
    watchEffect((onCleanup) => {
      const trigger = internals.trigger.value
      const content = level.content.value
      const cover = level.open() && coversTrigger() ? triggerCover.value : null
      if (!cover || !trigger || !content) return
      onCleanup(markCoveredMenuTrigger(trigger, content))
    })
    // A menu that covers its button grows out of it and shrinks back into it, as an iOS 27.2 menu does, on SwiftUI's
    // spring(duration: 0.21, bounce: 0.2), --spring-menu. Decided while it is open: a closing menu covers nothing,
    // yet goes back into its button.
    watchEffect(() => {
      if (!level.open()) return
      const trigger = internals.trigger.value
      const content = level.content.value
      const grows = coversTrigger() && triggerCover.value !== null && growsFromButton(trigger)
      props.onGrows(grows)
      if (!content) return
      const scale = grows ? sourceScale(content, trigger) : null
      if (scale) {
        content.style.setProperty("--menu-source-transform", scale)
        content.setAttribute("data-presented-from", "")
      } else {
        content.style.removeProperty("--menu-source-transform")
        content.removeAttribute("data-presented-from")
      }
    }, { flush: "post" })
    onMounted(() => {
      level.content.value = document.getElementById(rootContext.contentId)
    })
    onBeforeUnmount(() => {
      level.content.value = null
    })

    let hasInteractedOutside = false
    // Radix's focus scope announces the unmount a task later, on the detached
    // content; Reka's does it at once and refocuses a task later, so that is
    // cancelled and Radix's event dispatched instead
    const onCloseAutoFocus = (rekaEvent: Event) => {
      rekaEvent.preventDefault()
      const container = (rekaEvent.target as HTMLElement | null) ?? level.content.value
      setTimeout(() => {
        const event = new CustomEvent(AUTOFOCUS_ON_UNMOUNT, { bubbles: false, cancelable: true })
        const handleCloseAutoFocus = (closeEvent: Event) => {
          props.onCloseAutoFocus(closeEvent)
          keepMovedFocus(closeEvent)
          if (closeEvent.defaultPrevented) return
          const trigger = internals.trigger.value
          if (!hasInteractedOutside && trigger) {
            prepareFocusRestore(trigger)
            // Without scrolling: a plain focus() scrolls every scrolling ancestor to the trigger, the page around a
            // frame that holds the menu too
            trigger.focus({ preventScroll: true })
          }
          hasInteractedOutside = false
          // Always prevent auto focus because we either focus manually or want user agent focus
          closeEvent.preventDefault()
        }
        if (!container) return handleCloseAutoFocus(event)
        container.addEventListener(AUTOFOCUS_ON_UNMOUNT, handleCloseAutoFocus)
        container.dispatchEvent(event)
        container.removeEventListener(AUTOFOCUS_ON_UNMOUNT, handleCloseAutoFocus)
      }, 0)
    }
    const onInteractOutside = (event: InteractOutsideEvent) => {
      props.exitGuard.onInteractOutside(event)
      if (event.defaultPrevented) return
      const originalEvent = event.detail.originalEvent as PointerEvent
      const ctrlLeftClick = originalEvent.button === 0 && originalEvent.ctrlKey === true
      const isRightClick = originalEvent.button === 2 || ctrlLeftClick
      if (!internals.modal() || isRightClick) hasInteractedOutside = true
      // Reka keeps the menu open when the interaction is on its trigger;
      // Radix dismisses it like any other outside interaction
      const target = event.target as Node | null
      if (target && internals.trigger.value?.contains(target)) level.onOpenChange(false)
    }

    const handlers = contentHandlers(internals.isUsingKeyboard)

    return () => {
      const isHorizontal = props.layout === "horizontal"
      const cover = coversTrigger() ? triggerCover.value : null
      return h(
        RekaDropdownMenuContent,
        {
          "forceMount": true,
          "as": MenuContentElement,
          "side": props.side ?? cover?.side,
          "sideOffset": cover ? cover.sideOffset : props.sideOffset ?? 5,
          "align": props.align,
          "alignOffset": props.alignOffset ?? (cover || props.align === "center" ? 0 : -5),
          "avoidCollisions": true,
          ...floatingBoundary.value,
          "reference": internals.trigger.value ?? undefined,
          "class": s.MenuList,
          ...pressListeners,
          "data-pill": props.pill ? "" : undefined,
          "data-layout": isHorizontal ? "horizontal" : undefined,
          "data-size": isHorizontal && props.size ? props.size : undefined,
          "style": {
            ...toCssVariables({
              "menu-width": props.width,
              "menu-min-width": isHorizontal ? "auto" : props.minWidth,
              "menu-max-height": props.maxHeight,
            }),
            ...contentVariables,
          },
          "onEscapeKeyDown": preventDefaultHandler,
          "onOpenAutoFocus": (event: Event) => {
            props.onOpenAutoFocus(event)
            delegateInitialPhoneSubmenuFocus(event, level.content.value)
          },
          onCloseAutoFocus,
          onInteractOutside,
          ...handlers,
        },
        // The items of a vertical menu lie in the panel itself; a phone menu scrolls them and fades them at its edges
        { default: () => (isHorizontal ? slots.default?.() : h("div", { class: s.Items }, slots.default?.())) },
      )
    }
  },
})

/** The menu panel. Positioned against the trigger and portalled to `<body>`. */
export const MenuContent = defineComponent({
  name: "MenuContent",
  inheritAttrs: false,
  props: {
    /**
     * The preferred side of the trigger to render against when open. Will be reversed when collisions occur. Without
     * it a menu on a phone opens toward the larger part of the screen: upward from a trigger in the lower half.
     * @default bottom
     */
    side: String as PropType<MenuSide>,
    /**
     * The distance in pixels from the trigger. Without it a menu on a phone covers its trigger, as iOS menus grow out
     * of the control that opens them.
     * @default 5
     */
    sideOffset: { type: Number, default: undefined },
    /**
     * The preferred alignment against the trigger. May change when collisions occur.
     * @default center
     */
    align: String as PropType<MenuAlign>,
    /**
     * An offset in pixels from the "start" or "end" alignment options. Without it a menu on a phone that covers its
     * trigger keeps the trigger's edge.
     * @default -5 with "start" or "end", 0 with "center"
     */
    alignOffset: Number,
    /**
     * Defines the `width` property of the content. Without it the menu fits its content, or with `touch.css` on a phone
     * is the 250px panel of an iOS menu; `"auto"` fits its content there too.
     */
    width: sizeProp,
    /**
     * Defines the `min-width` property of the content, in pixels.
     * @default 300
     */
    minWidth: sizeProp,
    /** Defines the `max-height` property of the content, in pixels. */
    maxHeight: Number,
    /**
     * Layout direction of menu items. Use `"horizontal"` for icon-based toolbars (iOS-style).
     * @default "vertical"
     */
    layout: { type: String as PropType<"vertical" | "horizontal">, default: "vertical" },
    /**
     * Size of horizontal menu items. Controls icon size and padding. Only applies when `layout="horizontal"`.
     * @default "md"
     */
    size: String as PropType<"sm" | "md" | "lg">,
    /**
     * Rounder list with fully rounded rows, for menus that sit beside pill controls.
     * @default false
     */
    pill: { type: Boolean, default: false },
  },
  emits: {
    /**
     * Focus is about to return to the trigger after the menu closes. Call
     * `event.preventDefault()` to keep the trigger from regaining focus (and
     * its focus-visible ring).
     */
    closeAutoFocus: (event: Event) => typeof event.type === "string",
    /**
     * Focus is about to move into the menu as it opens. Call `event.preventDefault()` to leave focus where it is, as
     * for a menu that stands open when its screen appears.
     */
    openAutoFocus: (event: Event) => typeof event.type === "string",
  },
  setup(props, { slots, emit }) {
    const { open } = useMenuContext()
    const grows = shallowRef(false)
    const onGrows = (value: boolean) => { grows.value = value }
    const onCloseAutoFocus = (event: Event) => emit("closeAutoFocus", event)
    const onOpenAutoFocus = (event: Event) => emit("openAutoFocus", event)
    const exitGuard = createExitGuard()
    const phoneLayout = useMenuPhoneLayout()

    return () =>
      menuPortal(phoneLayout, () =>
        h(
          TransitionGroup,
          {
            class: [s.Menu, HOLD_PRESSES_CLASS],
            ...(grows.value ? { enterDuration: MENU_SPRING_MS, exitDuration: MENU_SPRING_MS } : overlayTiming),
            reducedMotionEnterDuration: reducedMotionEnter.menu,
            ...exitGuard.transition,
            overlay: true,
          },
          {
            default: () => [
              open.value
                ? h(
                    MenuRootContentImpl,
                    { key: "dropdown", ...props, onCloseAutoFocus, onOpenAutoFocus, exitGuard, onGrows },
                    { default: () => slots.default?.() },
                  )
                : createCommentVNode(),
            ],
          },
        ),
      )
  },
})

// ---------------------------------------------------------------------------
// Items

/** The focusable branch of `MenuItem`: a Radix menu item. */
const MenuItemInteractive = defineComponent({
  name: "MenuItemInteractive",
  props: {
    className: [String, Array, Object] as PropType<unknown>,
    disabled: Boolean,
    danger: Boolean,
    inset: Boolean,
    onSelect: Function as PropType<(event: Event) => void>,
    onItemClick: { type: Function as PropType<(event: MouseEvent) => void>, required: true },
  },
  setup(props, { slots }) {
    const { open } = useMenuContext()
    const impl = useMenuItemImpl(() => props.disabled)
    const select = useMenuItemSelect(impl, () => props.disabled, () => props.onSelect)

    // This handler patches over focus races with core Radix primitives
    // https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/Menu.tsx#L712-L734
    const handlePreventAfterClose = (evt: PointerEvent) => {
      // Prevent default behavior when we're always known to be closing
      if (!open.value) evt.preventDefault()
    }

    const listeners = selectableItemListeners(
      impl,
      select,
      { onClick: (event: MouseEvent) => props.onItemClick(event) },
      { onPointermove: handlePreventAfterClose, onPointerleave: handlePreventAfterClose },
    )

    return () =>
      h(
        "div",
        {
          ...impl.attrs(),
          "class": [s.MenuItem, props.className],
          "data-danger": props.danger ? "" : undefined,
          "data-inset": props.inset ? "" : undefined,
          "ref": impl.setElement,
          ...listeners,
        },
        [h("div", { class: s.PressableInner }, slots.default?.())],
      )
  },
})

// A row's own children, with the fragments of a passed-through slot opened up, as React's Children.toArray does.
const flattenRow = (nodes: VNodeArrayChildren): unknown[] =>
  nodes.flatMap((node) =>
    Array.isArray(node) ? flattenRow(node)
    : isVNode(node) && node.type === FragmentVNode && Array.isArray(node.children) ? flattenRow(node.children as VNodeArrayChildren)
    : [node])

// An icon is a component, an svg or an img; text and text elements (strong, kbd) belong to the label. A v-if
// placeholder is neither.
const isLeadingIcon = (part: unknown) =>
  isVNode(part) && (typeof part.type === "object" || typeof part.type === "function" || part.type === "svg" || part.type === "img")
const isPlaceholder = (part: unknown) => part == null || typeof part === "boolean" || (isVNode(part) && part.type === CommentVNode)

// A description counts when it renders something: a non-empty string, or a slot with content.
const describes = (description: unknown) =>
  Array.isArray(description) ? hasContent(description as VNodeArrayChildren) : description != null && description !== ""

/**
 * A described row: the label over its description. Icons that lead the label stay beside the two lines, centred on
 * both, as iOS draws Sort By with its order under it (Reminders); a row of icons alone stacks whole.
 */
const describedRow = (children: VNode[] | undefined, description: unknown): VNodeArrayChildren => {
  const parts = flattenRow(children ?? [])
  const label = parts.findIndex((part) => !isLeadingIcon(part) && !isPlaceholder(part))
  const lead = label > 0 && parts.slice(0, label).some(isLeadingIcon) ? parts.slice(0, label) : []
  return [
    ...(lead as VNodeArrayChildren),
    h("div", { class: s.ItemLeading }, [
      h("div", null, lead.length > 0 ? (parts.slice(label) as VNodeArrayChildren) : children),
      // Not part of the label a phone submenu heads itself with
      h("div", { class: s.ItemDescription, "data-menu-description": "" }, description as VNodeArrayChildren),
    ]),
  ]
}

/**
 * A menu item. Interactive (focusable, selectable) when it has a `@select` or
 * a `@click` handler; read-only content otherwise.
 */
export const MenuItem = defineComponent({
  name: "MenuItem",
  inheritAttrs: false,
  props: {
    /**
     * Second line under the item's label: what this action does, or which
     * value it carries. The label goes semibold on its own, the same way a
     * Select option with a description does. Also a `description` slot.
     */
    description: String,
    /** Disables the menu item */
    disabled: { type: Boolean, default: false },
    /** Marks a destructive action (delete, remove, leave): the item is drawn in the danger color */
    danger: { type: Boolean, default: false },
    /**
     * Keeps a check's room before the label, so a plain item's text stands on a checkbox or radio item's in a menu that
     * has them (their indicator at the start): the indicator's size and its gap (`--menu-indicator-gap`)
     */
    inset: { type: Boolean, default: false },
    /**
     * Called when the item is selected (`@select`). Without it or `@click`
     * the item is read-only content. Call `event.preventDefault()` to keep
     * the menu open.
     */
    onSelect: Function as PropType<(event: Event) => void>,
    /** Called when the item is clicked (`@click`); also makes the item interactive */
    onClick: Function as PropType<(event: MouseEvent) => void>,
  },
  setup(props, { slots, attrs }) {
    const onItemClick = (event: MouseEvent) => {
      if (!props.disabled) props.onClick?.(event)
    }

    return () => {
      const description = slots.description ? slots.description() : props.description
      // A described item stacks its two lines; without a description the item
      // keeps the plain flex row that icons and ItemActions rely on.
      const content = describes(description) ? describedRow(slots.default?.(), description) : slots.default?.()

      // Custom click handlers: either callback makes the item interactive
      if (props.onSelect || props.onClick) {
        return h(
          MenuItemInteractive,
          { className: attrs.class, disabled: props.disabled, danger: props.danger, inset: props.inset, onSelect: props.onSelect, onItemClick },
          { default: () => content },
        )
      }

      // Read-only content - will not appear interactive.
      return h("div", { "class": [s.MenuItemContent, attrs.class], "data-inset": props.inset ? "" : undefined }, content)
    }
  },
})

/** Hover actions at the end of an item. */
export const MenuItemActions = defineComponent({
  name: "MenuItemActions",
  inheritAttrs: false,
  setup(_props, { slots, attrs }) {
    return () => h("div", { class: [s.ItemActions, attrs.class] }, slots.default?.())
  },
})

/** A small ghost button inside `MenuItemActions`. Closes the menu and emits `click`. */
export const MenuItemAction = defineComponent({
  name: "MenuItemAction",
  inheritAttrs: false,
  props: {
    /** Accessible name; the action is an icon-only button */
    ariaLabel: String,
  },
  emits: {
    click: (event: MouseEvent) => typeof event.type === "string",
  },
  setup(props, { slots, emit }) {
    const { setOpen } = useMenuContext()

    return () =>
      h(
        Button,
        {
          class: "rounded-sm",
          color: "secondary",
          size: "xs",
          uniform: true,
          iconSize: "sm",
          variant: "ghost",
          "aria-label": props.ariaLabel,
          onClick: (evt: MouseEvent) => {
            evt.stopPropagation()
            setOpen(false)
            emit("click", evt)
          },
        },
        { default: () => slots.default?.() },
      )
  },
})

type RouteTarget = string | Record<string, unknown>

// Drops undefined entries so a router link's own `href` is not overridden
const defined = (props: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined))

/**
 * A menu item that navigates. Internal paths render the provider's link
 * component; absolute URLs open in a new tab.
 */
export const MenuLink = defineComponent({
  name: "MenuLink",
  inheritAttrs: false,
  props: {
    href: String,
    /** Router link destination (internal) */
    to: [String, Object] as PropType<RouteTarget>,
    /** Disables the menu item */
    disabled: { type: Boolean, default: false },
    /** Marks a destructive destination: the item is drawn in the danger color */
    danger: { type: Boolean, default: false },
    /**
     * Override the default component used for the link. This is useful for
     * using a routing library, or SSR rendering.
     * @default 'a'
     */
    as: [String, Object, Function] as PropType<LinkComponent>,
  },
  setup(props, { slots, attrs }) {
    const { open } = useMenuContext()
    const DefaultComponent = useLinkComponent()
    const impl = useMenuItemImpl(() => props.disabled)
    const select = useMenuItemSelect(impl, () => props.disabled, () => undefined)

    // This handler patches over focus races with core Radix primitives
    // https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/Menu.tsx#L712-L734
    const handlePreventAfterClose = (evt: PointerEvent) => {
      // Prevent default behavior when we're always known to be closing
      if (!open.value) evt.preventDefault()
    }

    return () => {
      const { href, to } = props
      const propPath = href || to
      // When a path is not provided, default to an anchor
      const isExternal = propPath ? /^https?:\/\//.test(propPath as string) : true
      const Component = props.as || (isExternal ? "a" : DefaultComponent.value)

      // The link's own attributes and listeners come first, as the slot
      // child's do in React
      const { listeners, rest } = splitListeners(attrs)
      // A disabled item is not selected; its link must not navigate either.
      // Canceled in the capture phase, before a router link's own handler
      // (vue-router's runs ahead of the listeners passed to it)
      if (props.disabled) listeners.onClickCapture = [listeners.onClickCapture ?? [], preventDefaultHandler].flat()
      const { class: className, ...restProps } = rest
      const linkProps = isExternal ? { target: "_blank", rel: "noopener noreferrer", href: href ?? to } : { href, to }

      const itemProps = defined({
        ...impl.attrs(),
        ...linkProps,
        ...restProps,
        "class": [s.MenuItem, className],
        "data-danger": props.danger ? "" : undefined,
        "ref": impl.setElement,
        ...selectableItemListeners(
          impl,
          select,
          listeners,
          isExternal ? {} : { onPointermove: handlePreventAfterClose, onPointerleave: handlePreventAfterClose },
          typeof Component !== "string",
        ),
      })
      const inner = () => [h("span", { class: s.PressableInner }, slots.default?.())]

      return typeof Component === "string" ? h(Component, itemProps, inner()) : h(Component, itemProps, { default: inner })
    }
  },
})

/** A divider between items. */
export const MenuSeparator = defineComponent({
  name: "MenuSeparator",
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () => h("div", { "role": "separator", "aria-orientation": "horizontal", "class": [s.Separator, attrs.class] })
  },
})

/** A non-interactive label for a group of items. */
export const MenuLabel = defineComponent({
  name: "MenuLabel",
  inheritAttrs: false,
  setup(_props, { slots, attrs }) {
    return () => h("div", { class: [s.MenuLabel, attrs.class] }, slots.default?.())
  },
})

/** Groups related items. */
export const MenuGroup = defineComponent({
  name: "MenuGroup",
  inheritAttrs: false,
  setup(_props, { slots, attrs }) {
    return () => h("div", { role: "group", class: attrs.class }, slots.default?.())
  },
})

/**
 * Names what the menu acts on, above its items: the picture, name and kind of a file in the iOS Files menu, with a
 * round action at its end. Not an item itself; its action is. The default slot is the title; `media` is a picture
 * before it (a thumbnail image, an icon or an Avatar, in a square of 32px, 40px on a phone: an image or icon fills
 * the square, an image gets small rounded corners), and `action` a `MenuHeaderAction` at the end.
 */
export const MenuHeader = defineComponent({
  name: "MenuHeader",
  inheritAttrs: false,
  props: {
    /** A line under the title: what it is, such as its kind and size ("Folder · 382 KB"). Also a `description` slot. */
    description: String,
  },
  setup(props, { slots, attrs }) {
    return () => {
      // A slot that renders nothing (a v-if placeholder) leaves no box, as a null or false node does in React
      const media = slots.media?.()
      const description = slots.description ? slots.description() : props.description
      return h("div", { "class": [s.MenuHeader, attrs.class], "data-menu-header": "" }, [
        hasContent(media) ? h("div", { class: s.MenuHeaderMedia }, media) : null,
        h("div", { class: s.MenuHeaderText }, [
          h("div", { class: s.MenuHeaderTitle }, slots.default?.()),
          hasContent([description] as VNodeArrayChildren) ? h("div", { class: s.MenuHeaderDescription }, description) : null,
        ]),
        slots.action?.(),
      ])
    }
  },
})

/** The round action at the end of a `MenuHeader`, such as Share: a menu item, reached with the arrow keys too. */
export const MenuHeaderAction = defineComponent({
  name: "MenuHeaderAction",
  inheritAttrs: false,
  props: {
    /** Accessible name; the action is an icon-only button */
    ariaLabel: { type: String, required: true },
    /** Disables the action */
    disabled: { type: Boolean, default: false },
  },
  emits: {
    /** The action was pressed; the menu then closes. `event.preventDefault()` keeps it open. */
    select: (event: Event) => typeof event.type === "string",
  },
  setup(props, { slots, attrs, emit }) {
    const impl = useMenuItemImpl(() => props.disabled)
    const select = useMenuItemSelect(
      impl,
      () => props.disabled,
      () => (event: Event) => emit("select", event),
    )

    return () => {
      const { listeners, rest } = splitListeners(attrs)
      const { class: className, ...restProps } = rest
      return h(
        Button,
        {
          ...impl.attrs(),
          ...restProps,
          "class": [s.MenuHeaderAction, className],
          "color": "secondary",
          "variant": "soft",
          "size": "md",
          "uniform": true,
          "pill": true,
          "aria-label": props.ariaLabel,
          "disabled": props.disabled,
          "ref": impl.setElement,
          ...selectableItemListeners(impl, select, listeners),
        },
        { default: () => slots.default?.() },
      )
    }
  },
})

// ---------------------------------------------------------------------------
// Submenus

/** A nested menu: `MenuSubTrigger` plus `MenuSubContent`. */
export const MenuSub = defineComponent({
  name: "MenuSub",
  inheritAttrs: false,
  props: {
    /** Force the menu to remain open or closed */
    forceOpen: { type: Boolean, default: undefined },
  },
  emits: {
    /** The submenu opened */
    open: () => true,
    /** The submenu closed */
    close: () => true,
  },
  setup(props, { slots, emit }) {
    const parentLevel = useMenuLevel()
    const open = ref(false)
    const triggerRef = shallowRef<HTMLElement | null>(null)
    const isOpen = computed(() => props.forceOpen ?? open.value)

    const handleOpenChange = (nextState: boolean) => {
      open.value = nextState
      if (nextState) emit("open")
      else emit("close")
    }

    useEscCloseStack(
      () => open.value,
      () => {
        handleOpenChange(false)
        // Ensure trigger is focused
        triggerRef.value?.focus()
      },
    )

    provide(SubmenuContextKey, { open: isOpen, setOpen: handleOpenChange, triggerRef })

    // Radix's controlled submenu reports a change only when it differs from
    // the rendered state
    let renderedOpen = isOpen.value
    const setOpen = (nextState: boolean) => {
      if (nextState !== renderedOpen) handleOpenChange(nextState)
    }

    // Radix's MenuSub closes with its parent menu, and when it unmounts
    watch(
      () => parentLevel.open(),
      (parentOpen) => {
        if (parentOpen === false) setOpen(false)
      },
      { immediate: true },
    )
    onBeforeUnmount(() => setOpen(false))

    const subInternals: MenuSubInternals = {
      triggerId: useId(undefined, "reka-menu-sub-trigger"),
      contentId: useId(undefined, "reka-menu-sub-content"),
      trigger: shallowRef(null),
    }
    provide(MenuSubInternalsKey, subInternals)
    provide(MenuLevelKey, { open: () => isOpen.value, onOpenChange: setOpen, content: shallowRef(null) })

    return () => {
      renderedOpen = isOpen.value
      return h(
        RekaDropdownMenuRoot,
        { "open": renderedOpen, "modal": false, "onUpdate:open": setOpen },
        { default: () => slots.default?.() },
      )
    }
  },
})

/** The item that opens a submenu, on hover, click, Enter, Space or ArrowRight. */
export const MenuSubTrigger = defineComponent({
  name: "MenuSubTrigger",
  inheritAttrs: false,
  props: {
    /** Disables the trigger */
    disabled: { type: Boolean, default: false },
    /**
     * Second line under the label: what the submenu has chosen, as Reminders shows "Manual" under Sort By. It stacks
     * as an item's description does; icons before the label stay beside both lines. Also a `description` slot.
     */
    description: String,
  },
  setup(props, { slots, attrs }) {
    const { open: menuOpen } = useMenuContext()
    const { triggerRef } = useSubmenuContext()
    const subLevel = useMenuLevel()
    const subInternals = useMenuSubInternals()
    const impl = useMenuItemImpl(() => props.disabled)
    const { contentContext, rootInternals } = impl

    let openTimer: number | null = null
    const clearOpenTimer = () => {
      if (openTimer) window.clearTimeout(openTimer)
      openTimer = null
    }
    watch(() => props.disabled, (disabled) => { if (disabled) clearOpenTimer() })
    onBeforeUnmount(() => {
      clearOpenTimer()
      window.clearTimeout(contentContext.pointerGraceTimer.current)
      contentContext.onPointerGraceIntentChange(null)
    })

    // This handler patches over focus races with core Radix primitives
    // https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/Menu.tsx#L712-L734
    const handlePreventAfterClose = (evt: PointerEvent) => {
      // Prevent default behavior when we know the outer menu is closing
      if (!menuOpen.value) evt.preventDefault()
    }

    const setRef = (el: unknown) => {
      impl.setElement(el)
      const element = resolveElement(el)
      subInternals.trigger.value = element
      triggerRef.value = element
    }

    const subTriggerHandlers: ItemImplHandlers = {
      onClick: (event) => {
        if (props.disabled || event.defaultPrevented) return
        /**
         * We manually focus because iOS Safari doesn't always focus on click (e.g. buttons)
         * and we rely heavily on `onFocusOutside` for submenus to close when switching
         * between separate submenus.
         */
        ;(event.currentTarget as HTMLElement).focus()
        if (!subLevel.open()) subLevel.onOpenChange(true)
      },
      onPointermove: compose(
        handlePreventAfterClose,
        whenMouse((event: PointerEvent) => {
          contentContext.onItemEnter(event)
          if (event.defaultPrevented) return
          if (!props.disabled && !subLevel.open() && !openTimer) {
            contentContext.onPointerGraceIntentChange(null)
            openTimer = window.setTimeout(() => {
              if (!props.disabled) subLevel.onOpenChange(true)
              clearOpenTimer()
            }, 100)
          }
        }),
      ),
      onPointerleave: compose(
        handlePreventAfterClose,
        whenMouse((event: PointerEvent) => {
          clearOpenTimer()

          const content = subLevel.content.value
          const contentRect = content?.getBoundingClientRect()
          if (content && contentRect) {
            // TODO: make sure to update this when we change positioning logic
            const side = content.dataset.side as GraceIntent["side"]
            const rightSide = side === "right"
            const bleed = rightSide ? -5 : 5
            const contentNearEdge = contentRect[rightSide ? "left" : "right"]
            const contentFarEdge = contentRect[rightSide ? "right" : "left"]

            contentContext.onPointerGraceIntentChange({
              area: [
                // Apply a bleed on clientX to ensure that our exit point is
                // consistently within polygon bounds
                { x: event.clientX + bleed, y: event.clientY },
                { x: contentNearEdge, y: contentRect.top },
                { x: contentFarEdge, y: contentRect.top },
                { x: contentFarEdge, y: contentRect.bottom },
                { x: contentNearEdge, y: contentRect.bottom },
              ],
              side,
            })

            window.clearTimeout(contentContext.pointerGraceTimer.current)
            contentContext.pointerGraceTimer.current = window.setTimeout(
              () => contentContext.onPointerGraceIntentChange(null),
              300,
            )
          } else {
            contentContext.onTriggerLeave(event)
            if (event.defaultPrevented) return

            // There's 100ms where the user may leave an item before the submenu was opened.
            contentContext.onPointerGraceIntentChange(null)
          }
        }),
      ),
      onKeydown: (event) => {
        const isTypingAhead = contentContext.searchRef.current !== ""
        if (props.disabled || (isTypingAhead && event.key === " ")) return
        if (SUB_OPEN_KEYS[rootInternals.dir.value].includes(event.key)) {
          subLevel.onOpenChange(true)
          // The trigger may hold focus if opened via pointer interaction
          // so we ensure content is given focus again when switching to keyboard.
          subLevel.content.value?.focus()
          // prevent window from scrolling
          event.preventDefault()
        }
      },
    }

    return () => {
      const open = subLevel.open()
      const description = slots.description ? slots.description() : props.description
      return h(
        "div",
        {
          ...impl.attrs(),
          "id": subInternals.triggerId,
          "aria-haspopup": "menu",
          "aria-expanded": open,
          // Radix (radix-ui 1.8) points at the submenu only while it is open
          "aria-controls": open ? subInternals.contentId : undefined,
          "data-state": getOpenState(open),
          "class": [s.MenuItem, s.SubMenuItem, attrs.class],
          "ref": setRef,
          ...impl.handlers(subTriggerHandlers),
        },
        [
          h("div", { class: s.PressableInner }, [
            ...(describes(description) ? describedRow(slots.default?.(), description) : [slots.default?.()]),
            h(ChevronRight, { width: "16", height: "16", class: s.SubTriggerIcon }),
          ]),
        ],
      )
    }
  },
})

/** Content of a submenu, mounted while it is open (Radix's DropdownMenuSubContent). */
const MenuSubContentImpl = defineComponent({
  name: "MenuSubContentImpl",
  props: {
    sideOffset: { type: Number, required: true },
    alignOffset: { type: Number, required: true },
    width: sizeProp,
    minWidth: sizeProp,
    maxHeight: Number,
    pill: Boolean,
    exitGuard: { type: Object as PropType<ReturnType<typeof createExitGuard>>, required: true },
  },
  setup(props, { slots }) {
    // The submenu's own Reka root: its content takes the submenu's ids
    const subRoot = injectDropdownMenuRootContext()
    const subInternals = useMenuSubInternals()
    const subLevel = useMenuLevel()
    const floatingBoundary = useMenuBoundary(subLevel.open)
    // A press on the parent it stands over collapses a phone submenu
    const phone = usePhoneSubmenu(subLevel.open, subInternals.trigger, subLevel.content, floatingBoundary, () => requestCollapse())
    const internals = useMenuRootInternals()
    const parentContent = inject(ParentContentKey, null)
    subRoot.triggerId = subInternals.triggerId
    subRoot.contentId = subInternals.contentId

    const { contentHandlers, resetSearch } = provideMenuContentContext(() => subLevel.content.value)
    provide(ParentContentKey, {
      resetSearch: () => {
        resetSearch()
        parentContent?.resetSearch()
      },
    })
    onMounted(() => {
      subLevel.content.value = (subInternals.trigger.value?.ownerDocument ?? document).getElementById(subInternals.contentId)
    })
    onBeforeUnmount(() => {
      subLevel.content.value = null
    })

    const handlers = contentHandlers(internals.isUsingKeyboard)
    // Resize recovery is not a new keyboard entry after returning to the trigger.
    let phoneWasUnavailable = false
    watch([phone, subLevel.open], ([state, open]) => {
      if (!open) { phoneWasUnavailable = false; return }
      if (state.mobile && state.unavailable) phoneWasUnavailable = true
      const content = subLevel.content.value
      const trigger = subInternals.trigger.value
      if (content && trigger && completeInitialPhoneSubmenuFocus(trigger, content)) return
      if (state.mobile && state.ready && !phoneWasUnavailable && content && internals.isUsingKeyboard.current && content.ownerDocument.activeElement === subInternals.trigger.value) {
        focusPhoneSubmenuEntry(content)
      }
    }, { flush: "post" })
    const requestCollapse = () => {
      if (!subLevel.open()) return
      subLevel.onOpenChange(false)
      subInternals.trigger.value?.focus({ preventScroll: true })
    }
    const collapse = (event: Event) => {
      event.preventDefault()
      requestCollapse()
    }
    // Reka emits Escape on window bubble, after Plex's body-level stack.
    // Register the effective Phone child here, including externally forced
    // opens; waiting for Reka would let the parent consume the same key first.
    useEscCloseStack(() => phone.value.mobile && subLevel.open(), requestCollapse)

    const onKeydown = (event: KeyboardEvent) => {
      const currentTarget = event.currentTarget as HTMLElement
      const isKeyDownInside = currentTarget.contains(event.target as Node)
      const isCloseKey = SUB_CLOSE_KEYS[internals.dir.value].includes(event.key)
      if (isKeyDownInside && isCloseKey) {
        subLevel.onOpenChange(false)
        // We focus manually because we prevented it in `onCloseAutoFocus`
        subInternals.trigger.value?.focus()
        // prevent window from scrolling
        event.preventDefault()
      }
      handlers.onKeydown(event)
    }

    return () =>
      h(
        RekaDropdownMenuContent,
        {
          "forceMount": true,
          "as": MenuContentElement,
          "side": internals.dir.value === "rtl" ? "left" : "right",
          "align": "start",
          "sideOffset": phone.value.mobile ? phone.value.sideOffset : props.sideOffset,
          "alignOffset": phone.value.mobile ? phone.value.alignOffset : props.alignOffset,
          "avoidCollisions": !phone.value.mobile,
          ...floatingBoundary.value,
          "reference": subInternals.trigger.value ?? undefined,
          "class": s.MenuList,
          ...pressListeners,
          "data-submenu": "",
          "data-pill": props.pill ? "" : undefined,
          "style": {
            ...toCssVariables({
              "menu-width": props.width,
              "menu-min-width": props.minWidth ?? "auto",
              "menu-max-height": props.maxHeight,
              // A submenu of "auto" width fits its content on a phone too; without one it takes the menu's 250px (touch.css)
              "menu-phone-width": phone.value.mobile ? (props.width === "auto" ? "max-content" : props.width) : undefined,
              "menu-phone-min-width": phone.value.mobile ? (props.minWidth === "auto" ? 0 : props.minWidth) : undefined,
            }),
            ...contentVariables,
          },
          "onOpenAutoFocus": (event: Event) => {
            deferInitialPhoneSubmenuFocus(event, subLevel.content.value, internals.isUsingKeyboard.current)
            if (event.defaultPrevented) return
            // when opening a submenu, focus content for keyboard users only
            if (internals.isUsingKeyboard.current) subLevel.content.value?.focus()
            event.preventDefault()
          },
          // The menu might close because of focusing another menu item in the parent menu. We
          // don't want it to refocus the trigger in that case so we handle trigger focus ourselves.
          "onCloseAutoFocus": preventDefaultHandler,
          // Radix submenus close on focus outside (except to their trigger) and
          // never on an outside pointer-down
          "onPointerDownOutside": preventDefaultHandler,
          "onFocusOutside": (event: Event) => {
            props.exitGuard.onInteractOutside(event)
            if (event.defaultPrevented) return
            // We prevent closing when the trigger is focused to avoid triggering a re-open animation
            // on pointer interaction.
            if (event.target !== subInternals.trigger.value) subLevel.onOpenChange(false)
            event.preventDefault()
          },
          "onEscapeKeyDown": preventDefaultHandler,
          "onInteractOutside": props.exitGuard.onInteractOutside,
          ...handlers,
          "onFocusin": (event: FocusEvent) => {
            const content = subLevel.content.value
            if (phone.value.mobile && event.target === content && content && internals.isUsingKeyboard.current) {
              event.preventDefault()
              focusPhoneSubmenuEntry(content)
            } else handlers.onFocusin(event)
          },
          onKeydown,
          // A blur inside a submenu reaches its parent menus in React's tree
          "onFocusout": () => {
            handlers.onFocusout()
            parentContent?.resetSearch()
          },
        },
        { default: () => [
          phone.value.mobile ? h(MenuItemInteractive, {
            "className": s.SubMenuItem,
            "data-submenu-collapse": "",
            "onSelect": collapse,
            "onItemClick": () => {},
          }, { default: () => [
            phone.value.mobile ? phone.value.label : "",
            h(ChevronDown, { width: "16", height: "16", class: s.SubTriggerIcon }),
          ] }) : null,
          // A separator under the row that heads it, as iOS 26 submenus (iOS-menu IMG_5677, IMG_5682)
          phone.value.mobile ? h("div", { "role": "separator", "aria-orientation": "horizontal", "class": s.Separator }) : null,
          // The items, which scroll under that heading on a phone; on a desktop they lie in the panel itself
          h("div", { class: s.SubmenuItems }, slots.default?.()),
        ] },
      )
  },
})

/** The submenu panel, positioned to the side of its trigger. */
export const MenuSubContent = defineComponent({
  name: "MenuSubContent",
  inheritAttrs: false,
  props: {
    /** The distance in pixels from the trigger. @default 4 */
    sideOffset: { type: Number, default: 4 },
    /** An offset in pixels along the trigger. @default -6 */
    alignOffset: { type: Number, default: -6 },
    /**
     * The width of the submenu. Without it the submenu fits its content, or with `touch.css` on a phone is the 250px
     * of a menu; `"auto"` fits its content there too.
     */
    width: sizeProp,
    /** Defines the `min-width` property of the content. @default "auto" */
    minWidth: sizeProp,
    /** Defines the `max-height` property of the content, in pixels. */
    maxHeight: Number,
    /**
     * Rounder list with fully rounded rows, for menus that sit beside pill controls.
     * @default false
     */
    pill: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const { open } = useSubmenuContext()
    const exitGuard = createExitGuard()
    const phoneLayout = useMenuPhoneLayout()

    return () =>
      menuPortal(phoneLayout, () =>
        h(
          TransitionGroup,
          { class: s.Menu, ...overlayTimingQuick, ...exitGuard.transition, overlay: true },
          {
            default: () => [
              open.value
                ? h(MenuSubContentImpl, { key: "submenu", ...props, exitGuard }, { default: () => slots.default?.() })
                : createCommentVNode(),
            ],
          },
        ),
      )
  },
})

// ---------------------------------------------------------------------------
// Checkbox and radio items

/** Radix's ItemIndicator: rendered while its item is checked. */
const MenuItemIndicator = defineComponent({
  name: "MenuItemIndicator",
  inheritAttrs: false,
  setup(_props, { slots, attrs }) {
    const indicator = inject(ItemIndicatorKey, { checked: () => false })

    return () => {
      const checked = indicator.checked()
      // Rendered here: Presence calls its slot during its setup too
      const children = slots.default?.()
      return h(
        Presence,
        { present: isIndeterminate(checked) || checked === true },
        {
          // withCtx marks it as a render slot so Vue does not warn about that call
          default: withCtx(() => [h("span", { ...attrs, "data-state": getCheckedState(checked) }, children)]),
        },
      )
    }
  },
})

/** Single selection: `v-model:value` on the group, `MenuRadioItem` children. */
export const MenuRadioGroup = defineComponent({
  name: "MenuRadioGroup",
  props: {
    /** The selected value (`v-model:value`) */
    value: String,
    /**
     * The orientation of the indicator within the radio item.
     * @default end
     */
    indicatorPosition: { type: String as PropType<"start" | "end">, default: "end" },
    /**
     * How the chosen option is marked: `radio` a radio circle on every option, filled on the chosen one; `check` a
     * checkmark on the chosen option alone, its place kept empty on the others. A phone draws the iOS checkmark either way.
     */
    indicatorVariant: { type: String as PropType<"radio" | "check">, default: "radio" },
    /**
     * `horizontal` sets the options side by side, each an icon over its label and the chosen one on a fill: a mode at
     * the top of an iOS menu, above its list, as Photos orders by Added or by Captured. No radio indicator is drawn;
     * choosing one closes the menu, as any item does.
     */
    layout: { type: String as PropType<"vertical" | "horizontal">, default: "vertical" },
  },
  emits: {
    "update:value": (value: string) => typeof value === "string",
    /** Fired when selection changes */
    "change": (value: string) => typeof value === "string",
  },
  setup(props, { slots, emit }) {
    provide(RadioGroupKey, {
      value: () => props.value,
      onValueChange: (value) => {
        emit("update:value", value)
        emit("change", value)
      },
    })

    return () => {
      const horizontal = props.layout === "horizontal"
      return h(
        "div",
        {
          "role": "group",
          "class": s.RadioGroup,
          "data-layout": horizontal ? "horizontal" : undefined,
          "data-indicator-position": horizontal ? undefined : props.indicatorPosition,
          "data-indicator-variant": horizontal ? undefined : props.indicatorVariant,
        },
        slots.default?.(),
      )
    }
  },
})

/** One option of a `MenuRadioGroup`. */
export const MenuRadioItem = defineComponent({
  name: "MenuRadioItem",
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    /**
     * Second line under the label, as iOS shows the order of the chosen sort (Files: "Newest to Oldest" under Date). It
     * stacks as a MenuItem's description does. Also a `description` slot.
     */
    description: String,
    /** Disables the radio item */
    disabled: { type: Boolean, default: false },
  },
  emits: {
    /** The radio item was pressed; `event.preventDefault()` keeps the menu open */
    select: (event: Event) => typeof event.type === "string",
  },
  setup(props, { slots, attrs, emit }) {
    const group = inject(RadioGroupKey, { value: () => undefined, onValueChange: () => {} })
    const checked = () => props.value === group.value()
    provide(ItemIndicatorKey, { checked })

    const impl = useMenuItemImpl(() => props.disabled)
    const select = useMenuItemSelect(
      impl,
      () => props.disabled,
      () => (event: Event) => {
        emit("select", event)
        group.onValueChange(props.value)
      },
    )

    return () => {
      const { listeners, rest } = splitListeners(attrs)
      const { class: className, ...restProps } = rest
      const description = slots.description ? slots.description() : props.description
      return h(
        "div",
        {
          ...impl.attrs(),
          "role": "menuitemradio",
          "aria-checked": checked(),
          "class": [s.MenuItem, s.RadioItem, className],
          ...restProps,
          "data-state": getCheckedState(checked()),
          "ref": impl.setElement,
          ...selectableItemListeners(impl, select, listeners),
        },
        [
          h("div", { class: s.PressableInner }, [
            h("div", { class: s.RadioIndicator }, [
              h(MenuItemIndicator, { class: s.RadioIndicatorActive }, {
                default: () => [h(Check, { class: s.SelectionCheck })],
              }),
            ]),
            ...(describes(description) ? describedRow(slots.default?.(), description) : [slots.default?.()]),
          ]),
        ],
      )
    }
  },
})

/** A toggle item: bind `v-model:checked`. */
export const MenuCheckboxItem = defineComponent({
  name: "MenuCheckboxItem",
  inheritAttrs: false,
  props: {
    /** Checked state of the checkbox item (`v-model:checked`) */
    checked: { type: [Boolean, String] as PropType<CheckedState>, default: false },
    /** Disables the checkbox item */
    disabled: { type: Boolean, default: false },
    /**
     * The orientation of the indicator within the checkbox item.
     * @default end
     */
    indicatorPosition: { type: String as PropType<"start" | "end">, default: "end" },
    /**
     * Visual treatment for the checkbox indicator.
     * @default solid
     */
    indicatorVariant: { type: String as PropType<"solid" | "ghost">, default: "solid" },
  },
  emits: {
    "update:checked": (checked: boolean) => typeof checked === "boolean",
    /** Event handler called when the checked state changes */
    "checkedChange": (checked: boolean) => typeof checked === "boolean",
    /** The checkbox item was pressed; `event.preventDefault()` keeps the menu open */
    "select": (event: Event) => typeof event.type === "string",
  },
  setup(props, { slots, attrs, emit }) {
    provide(ItemIndicatorKey, { checked: () => props.checked })

    const impl = useMenuItemImpl(() => props.disabled)
    const select = useMenuItemSelect(
      impl,
      () => props.disabled,
      () => (event: Event) => {
        emit("select", event)
        const next = isIndeterminate(props.checked) ? true : !props.checked
        emit("update:checked", next)
        emit("checkedChange", next)
      },
    )

    return () => {
      const { listeners, rest } = splitListeners(attrs)
      const { class: className, ...restProps } = rest
      const { checked } = props
      return h(
        "div",
        {
          ...impl.attrs(),
          "role": "menuitemcheckbox",
          "aria-checked": isIndeterminate(checked) ? "mixed" : checked,
          "class": [s.MenuItem, s.CheckboxItem, className],
          ...restProps,
          "data-state": getCheckedState(checked),
          "data-indicator-position": props.indicatorPosition,
          "data-indicator-variant": props.indicatorVariant,
          "ref": impl.setElement,
          ...selectableItemListeners(impl, select, listeners),
        },
        [
          h("div", { class: s.PressableInner }, [
            h("div", { class: s.CheckboxIndicator }, [
              h(MenuItemIndicator, null, {
                default: () =>
                  props.indicatorVariant === "ghost"
                    ? [h(Check, { class: s.SelectionCheck })]
                    : [h("div", { class: s.CheckboxCircle }, [h(Check, { class: s.SelectionCheck })])],
              }),
            ]),
            slots.default?.(),
          ]),
        ],
      )
    }
  },
})

export type MenuProps = InstanceType<typeof Menu>["$props"]
export type MenuContentProps = InstanceType<typeof MenuContent>["$props"]
export type MenuItemProps = InstanceType<typeof MenuItem>["$props"]
export type MenuHeaderProps = InstanceType<typeof MenuHeader>["$props"]
export type MenuHeaderActionProps = InstanceType<typeof MenuHeaderAction>["$props"]
export type SubmenuProps = InstanceType<typeof MenuSub>["$props"]
export type MenuRadioGroupProps = InstanceType<typeof MenuRadioGroup>["$props"]
export type MenuRadioItemProps = InstanceType<typeof MenuRadioItem>["$props"]
export type MenuCheckboxItemProps = InstanceType<typeof MenuCheckboxItem>["$props"]
