import {
  Comment,
  computed,
  defineComponent,
  Fragment,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  ref,
  shallowRef,
  Teleport,
  watch,
  type ComputedRef,
  type HTMLAttributes,
  type InjectionKey,
  type PropType,
  type Ref,
  type VNode,
} from "vue"
import s from "@plexui/styles/components/Toolbar/Toolbar.module.css"
import { useEscCloseStack } from "../../composables/useEscCloseStack.js"
import { useGlassLenses } from "../../composables/useGlassLenses.js"
import { Button, NavigationButton } from "../Button/index.js"
import SearchLg from "../Icon/svg/SearchLg.js"

// Vue port of packages/ui/src/components/Toolbar/Toolbar.tsx. Exports are flat
// (`ToolbarLeading` for `Toolbar.Leading`, ...).

export type ToolbarPlacement = "top" | "bottom"
/**
 * Where a screen's search field stands (`ToolbarContent search`):
 * - `"bottom"`: the field itself, in the bar it is written in: in a bottom bar, in reach of the thumb, as iOS 26 places a
 *   screen's search
 * - `"top"`: a search button first among the top bar's trailing actions; pressed, it grows into the field over the bar,
 *   which a glass close after it closes on iOS (iOS 26 Podcasts, Files), and in the Plex Android look the bar's leading
 *   action turning into a back arrow, a Sheet going full screen
 * - `"auto"`: the platform's place, the bottom on iOS and the top in the Plex Android look (`data-platform="android"`)
 */
export type ToolbarSearchPlacement = "auto" | "top" | "bottom"
/** Title layouts of the phone top bar. */
export type ToolbarTitleStyle = "inline" | "large" | "compact-large" | "compact-medium"
export type ToolbarTitleAlign = "center" | "start"
/**
 * How a bar meets the content scrolled under it, after the scroll edge effect of iOS 26:
 * - `"soft"` (the default of a bottom bar): at the top, once content is under the bar, a blur that grows toward the top under a
 *   thin veil of the canvas color, with no line, which lets go past the bar; at the bottom of a page the content stays clear
 *   under and around the controls, as on native iOS 26, and a Sheet's bottom bar fades its content into the panel
 * - `"hard"`: an opaque bar of the canvas color with a hairline once content is under it
 * - `"glass"` (the default of a top bar): a translucent, blurred bar with a hairline, shown once content is under it
 * - `"blur"`: no fill and no line, once content is under the bar: the content blurred a little over the bar and past it,
 *   and heavily toward the screen's edge
 *
 * iOS 27.2 has two scroll edges, soft and hard; glass is the bar of earlier iOS and blur an app's own.
 */
export type BarBackground = "soft" | "hard" | "glass" | "blur"
/**
 * `"solid"` is the earlier name of `"hard"`: iOS has no opaque bar without a line, and it draws the line of a hard edge
 * only once content is under the bar, so at rest the two look the same.
 */
export type BarBackgroundAlias = "solid"
/** `"edge"` is the earlier name of `"soft"`, `"solid"` of `"hard"`. */
export type ToolbarBackground = BarBackground | BarBackgroundAlias | "edge"

/** The background a bar draws, from its current name or an earlier one. */
export const barBackground = (background: ToolbarBackground | undefined): BarBackground | undefined =>
  background === "edge" ? "soft" : background === "solid" ? "hard" : background

/**
 * A surface that places phone toolbars: `Page` puts the top bar over its content
 * and reserves the space; `Dialog` puts it 16px under the Sheet's top edge.
 */
export type ToolbarHost = {
  kind: "page" | "dialog"
  setHeight?: (placement: ToolbarPlacement, height: number | undefined) => void
  /** Content has scrolled under the top bar, so its glass casts a shadow and a hard or glass bar shows its line. */
  scrolled?: Ref<boolean>
  /** Content continues under the bottom bar, so a hard or glass bar shows its line. */
  contentBelow?: Ref<boolean>
  /** Calls the listener with the content's scroll offset on every scroll; returns the unsubscribe. A TabBar minimizes with it. */
  subscribeScroll?: (listener: (scrollTop: number) => void) => () => void
  /** A large title asks for a place in the content; returns the release. */
  requestLargeTitleSlot?: () => () => void
  /** The place at the top of the content where a large title scrolls with it, once the content has made one. */
  largeTitleSlot?: Ref<HTMLElement | null>
  /** The place under a large title where the bar's rows stand, pinned under the bar once scrolled up to it. */
  largeTitleRowSlot?: Ref<HTMLElement | null>
  /** The rows under a large title are pinned under the bar, so its background reaches under them. */
  rowsPinned?: Ref<boolean>
  /**
   * `false` while the host has no content to keep a large title in (a Dialog without DialogBody): the title and its
   * rows stay in the bar. Otherwise the rows wait for their place, so they mount once, there.
   */
  holdsLargeTitle?: Ref<boolean>
}

export const TOOLBAR_HOST: InjectionKey<ToolbarHost> = Symbol("ToolbarHost")

// The title style of the top bar, which a large title on a page needs to show itself inline once scrolled.
const TOOLBAR_TITLE_STYLE: InjectionKey<ComputedRef<ToolbarTitleStyle | undefined>> = Symbol("ToolbarTitleStyle")
// The bar itself, which a large title in the content marks once it has gone under the bar.
const TOOLBAR_ELEMENT: InjectionKey<Ref<HTMLElement | null>> = Symbol("ToolbarElement")
// The bar a part is written in: its placement, and the count of its searches that stand in the other bar
type ToolbarBar = { placement: () => ToolbarPlacement; searchAway: () => () => void }
const TOOLBAR_BAR: InjectionKey<ToolbarBar> = Symbol("ToolbarBar")

// The tokens of a large title a bar can set for itself, which the title in the content no longer inherits from it.
const LARGE_TITLE_TOKENS = [
  "--toolbar-padding-bottom",
  "--toolbar-large-title-gap",
  "--toolbar-large-title-font-size",
  "--toolbar-large-title-line-height",
  "--toolbar-large-title-descent",
  "--toolbar-large-subtitle-font-size",
  "--toolbar-large-subtitle-line-height",
  "--toolbar-large-subtitle-descent",
]

/**
 * Follows a large title in the content: it takes the large title tokens the bar sets for itself, and once its last line
 * is at the bar's bottom the bar shows it inline. Scrolling moves it; a change of layout (a wide window turning into a
 * phone's, which shows the bar and the title) or of a class or style on the bar, the content or around them measures it
 * again. A token the bar shares with the content stays inherited, so it follows the page's changes. A hidden title has
 * not gone under anything.
 */
function followLargeTitle(bar: HTMLElement, heading: HTMLElement, subscribeScroll: (listener: () => void) => () => void) {
  const collapse = () => {
    const box = heading.getBoundingClientRect()
    bar.toggleAttribute("data-title-collapsed", box.height > 0 && box.bottom <= bar.getBoundingClientRect().bottom)
  }
  const layout = () => {
    const own = getComputedStyle(bar)
    const place = heading.parentElement ? getComputedStyle(heading.parentElement) : undefined
    for (const token of LARGE_TITLE_TOKENS) {
      const value = own.getPropertyValue(token).trim()
      if (value && value !== place?.getPropertyValue(token).trim()) heading.style.setProperty(token, value)
      else heading.style.removeProperty(token)
    }
    collapse()
  }
  layout()
  const unsubscribe = subscribeScroll(collapse)
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(layout) : undefined
  observer?.observe(bar)
  observer?.observe(heading)
  const mutations = typeof MutationObserver !== "undefined" ? new MutationObserver(layout) : undefined
  // A token reaches the bar or the content from the class or style of either or of anything around them.
  for (const start of [bar, heading.parentElement]) {
    for (let node = start; node; node = node.parentElement) mutations?.observe(node, { attributes: true, attributeFilter: ["class", "style"] })
  }
  return () => {
    unsubscribe()
    observer?.disconnect()
    mutations?.disconnect()
    bar.removeAttribute("data-title-collapsed")
    for (const token of LARGE_TITLE_TOKENS) heading.style.removeProperty(token)
  }
}

const ToolbarComponent = defineComponent({
  name: "Toolbar",
  props: {
    /** @default "top" */
    placement: { type: String as PropType<ToolbarPlacement>, default: "top" },
    /** Layout of `ToolbarTitle` in a top bar. @default "inline" */
    titleStyle: { type: String as PropType<ToolbarTitleStyle>, default: "inline" },
    /** Alignment of an inline title. Compact and large titles always start at the leading edge. @default "center" */
    titleAlign: { type: String as PropType<ToolbarTitleAlign>, default: "center" },
    /** How the bar meets the content scrolled under it on a phone. @default "glass" at the top, "soft" at the bottom */
    background: { type: String as PropType<ToolbarBackground>, default: undefined },
  },
  setup(props, { slots }) {
    useGlassLenses()
    const host = inject(TOOLBAR_HOST, null)
    provide(TOOLBAR_TITLE_STYLE, computed(() => (props.placement === "top" ? props.titleStyle : undefined)))
    const element = ref<HTMLElement | null>(null)
    provide(TOOLBAR_ELEMENT, element)
    // A bar that holds nothing but a search standing in the other bar (a bottom bar's field that the Plex Android look
    // puts at the top) leaves its place: it draws nothing and takes no height, and the search still renders from it.
    const searchesAway = ref(0)
    provide(TOOLBAR_BAR, {
      placement: () => props.placement,
      searchAway: () => {
        searchesAway.value += 1
        let released = false
        return () => {
          if (released) return
          released = true
          searchesAway.value -= 1
        }
      },
    })
    let observer: ResizeObserver | undefined
    let reported: ToolbarPlacement | undefined
    onMounted(() => {
      const bar = element.value
      const setHeight = host?.setHeight
      if (!bar || !setHeight) return
      // A desktop layout hides the bar; its height then leaves the host's own header in charge.
      const update = (height: number) => {
        if (reported && reported !== props.placement) setHeight(reported, undefined)
        reported = props.placement
        setHeight(props.placement, height || undefined)
      }
      if (typeof ResizeObserver === "undefined") {
        update(bar.offsetHeight)
        return
      }
      // The observer reports the first height too, after the layout of the frame and before its paint: a read of
      // offsetHeight on mount forced a layout while a sheet that holds the bar was being built
      observer = new ResizeObserver((entries?: ResizeObserverEntry[]) => {
        const entry = entries?.[entries.length - 1]
        const box = entry?.borderBoxSize?.[0]
        update(box ? box.blockSize : bar.offsetHeight)
      })
      observer.observe(bar, { box: "border-box" })
    })
    onBeforeUnmount(() => {
      observer?.disconnect()
      if (reported) host?.setHeight?.(reported, undefined)
    })
    return () => {
      const children = slots.default?.()
      // The same element, so the parts keep their state as the bar leaves and comes back; hidden, it reports no height
      if (searchesAway.value > 0 && children?.every(isSearchContent)) return h("div", { "ref": element, "hidden": true, "data-toolbar-vacant": "" }, children)
      return h("div", {
        "ref": element,
        "class": s.Toolbar,
        "data-toolbar": "",
        "data-placement": props.placement,
        "data-title-style": props.placement === "top" ? props.titleStyle : undefined,
        "data-title-align": props.placement === "top" ? props.titleAlign : undefined,
        "data-background": barBackground(props.background) ?? (props.placement === "bottom" ? "soft" : "glass"),
        "data-host": host?.kind,
        "data-scrolled": props.placement === "top" && host?.scrolled?.value ? "" : undefined,
        "data-content-below": props.placement === "bottom" && host?.contentBelow?.value ? "" : undefined,
        "data-rows-pinned": props.placement === "top" && host?.rowsPinned?.value ? "" : undefined,
      }, children)
    }
  },
})

/** Props of `Toolbar`. */
export type ToolbarProps = {
  placement?: ToolbarPlacement
  titleStyle?: ToolbarTitleStyle
  titleAlign?: ToolbarTitleAlign
  /** How the bar meets the content scrolled under it on a phone. @default "glass" at the top, "soft" at the bottom */
  background?: ToolbarBackground
} & HTMLAttributes

/** A phone toolbar, top or bottom. It never renders at the desktop breakpoint. */
export const Toolbar = ToolbarComponent as typeof ToolbarComponent & { new (): { $props: ToolbarProps } }

function part(name: string, className: string, role?: string) {
  return defineComponent({
    name,
    setup(_, { slots }) {
      return () => h("div", { class: className, role }, slots.default?.())
    },
  })
}

/** Items at the leading edge (React `Toolbar.Leading`). */
export const ToolbarLeading = part("ToolbarLeading", s.Leading)
/** Items at the trailing edge (React `Toolbar.Trailing`). */
export const ToolbarTrailing = part("ToolbarTrailing", s.Trailing)
/** Buttons that share one capsule (React `Toolbar.Group`). */
export const ToolbarGroup = part("ToolbarGroup", s.Group, "group")
const rowOfAnchor = new WeakMap<Element, HTMLElement>()

/**
 * Under a large title each row is portaled into the rows' place as it mounts, so a row that comes later (a search field
 * shown over a segmented control already there) would stand last. An empty anchor in the bar keeps the row's place among
 * the bar's rows, and the rows are moved into that order in the content, so the keyboard and a screen reader meet them
 * as they stand (Codex #7); a row added or removed in the bar orders them again.
 * (React's twin)
 */
function followRowOrder(anchor: HTMLElement, row: HTMLElement) {
  const bar = anchor.closest("[data-toolbar]") ?? anchor.parentElement
  if (!bar) return () => {}
  rowOfAnchor.set(anchor, row)
  const place = () => {
    const slot = row.parentElement
    if (!slot) return
    const rows = Array.from(bar.querySelectorAll("[data-toolbar-row-anchor]"), (mark) => rowOfAnchor.get(mark))
      .filter((each): each is HTMLElement => each?.parentElement === slot)
    // From the last row back, a row that does not stand before the next one goes right before it: only a row out of
    // place moves (the one that came later), so a field focused in another row keeps its focus (Codex #8); moveBefore,
    // where the browser has it, keeps it even in the row that moves.
    const move = (slot as HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void }).moveBefore
    for (let index = rows.length - 2; index >= 0; index--) {
      const each = rows[index]
      const next = rows[index + 1]
      if (each.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING) continue
      try {
        if (move) {
          move.call(slot, each, next)
          continue
        }
      } catch {
        // falls back to a plain move
      }
      slot.insertBefore(each, next)
    }
  }
  place()
  const observer = typeof MutationObserver !== "undefined" ? new MutationObserver(place) : undefined
  observer?.observe(bar, { childList: true, subtree: true })
  return () => {
    observer?.disconnect()
    rowOfAnchor.delete(anchor)
  }
}

/**
 * A row under the controls, part of the bar: a segmented control that switches the screen's views (a chat list's
 * folders under its bar), or a search field. It spans the bar, and a control in it fills the row; several rows stand in
 * their order (a search field over a segmented control). Under a large title on a page the rows stand under the title,
 * at the top of the content, and once scrolled up to the bar they stay pinned under its controls, as iOS 27.2 pins a
 * safeAreaBar under a large title's bar (React `Toolbar.Row`).
 */
export const ToolbarRow = defineComponent({
  name: "ToolbarRow",
  inheritAttrs: false,
  setup(_, { slots, attrs }) {
    const host = inject(TOOLBAR_HOST, null)
    const titleStyle = inject(TOOLBAR_TITLE_STYLE, null)
    // The rows go with the title: under it at the top of a page's content or a Sheet's body
    const large = computed(() => titleStyle?.value === "large" && !!host?.requestLargeTitleSlot)
    const slot = computed(() => (large.value ? host?.largeTitleRowSlot?.value ?? null : null))
    let release: (() => void) | undefined
    watch(large, (value) => {
      release?.()
      release = value ? host?.requestLargeTitleSlot?.() : undefined
    })
    // A watch that ran first has asked already (Codex #68)
    onMounted(() => { if (large.value && !release) release = host?.requestLargeTitleSlot?.() })
    onBeforeUnmount(() => release?.())
    const element = ref<HTMLElement | null>(null)
    const anchor = ref<HTMLElement | null>(null)
    let stopOrder: (() => void) | undefined
    watch([slot, element, anchor], ([place, row, mark]) => {
      stopOrder?.()
      stopOrder = place && row && mark ? followRowOrder(mark, row) : undefined
    }, { flush: "post" })
    onBeforeUnmount(() => { stopOrder?.(); stopOrder = undefined })
    return () => {
      const place = slot.value
      const row = h("div", { ...attrs, "ref": element, "class": [s.Row, attrs.class], "data-toolbar-row": "", "data-in-content": place ? "" : undefined }, slots.default?.())
      // Under a large title the row waits for its place in the content, as React's does; a host with no content to
      // keep the title in (a Sheet without a body) keeps it in the bar.
      if (large.value && place) return [h(Teleport, { to: place }, [row]), h("span", { "ref": anchor, "data-toolbar-row-anchor": "", "hidden": true })]
      if (large.value && host?.holdsLargeTitle?.value !== false) return null
      return row
    }
  },
})

const ANDROID = '[data-platform="android"]'
const TOP_BAR = '[data-toolbar][data-placement="top"]'

/** The places of a search at the top: its button's capsule among the bar's trailing actions, and the layer its field opens in. */
type SearchPlaces = { bar: HTMLElement; button: HTMLElement; layer: HTMLElement }

/**
 * The top bar a search at the top stands in: the bar it is written in, or the top bar beside it (a Page's, a Sheet's),
 * looked up no further than its dialog. (React's twin)
 */
function findTopBar(anchor: HTMLElement): HTMLElement | null {
  const home = anchor.parentElement
  if (home?.matches(TOP_BAR)) return home
  for (let node = home?.parentElement; node; node = node.parentElement) {
    const bar = node.querySelector<HTMLElement>(`:scope > ${TOP_BAR}`)
    if (bar) return bar
    if (node.hasAttribute("data-plex-dialog")) return null
  }
  return null
}

/**
 * Makes the places of a search in the top bar and keeps them there: its button's capsule first among the bar's trailing
 * actions (in a trailing place of its own while the bar has none) and the layer over the bar its field opens in. The
 * bar's parts come and go and a page or a sheet can replace its bar: the places follow, and `onPlaces` hears of each
 * new bar. Returns the release. (React's twin)
 */
function placeSearch(anchor: HTMLElement, onPlaces: (places: SearchPlaces | null) => void) {
  const doc = anchor.ownerDocument
  const make = (className: string, mark: string) => {
    const element = doc.createElement("div")
    element.className = className
    element.setAttribute(mark, "")
    return element
  }
  const button = make(s.Group, "data-toolbar-search-button")
  const layer = make(s.SearchLayer, "data-toolbar-search-layer")
  const ownTrailing = make(s.Trailing, "data-toolbar-search-trailing")
  let bar: HTMLElement | null = null
  let reported: HTMLElement | null | undefined
  const leave = () => {
    bar?.removeAttribute("data-search")
    bar?.removeAttribute("data-search-open")
    button.remove()
    layer.remove()
    ownTrailing.remove()
  }
  const observer = typeof MutationObserver !== "undefined" ? new MutationObserver(() => place()) : undefined
  const place = () => {
    const next = findTopBar(anchor)
    if (next !== bar) {
      leave()
      observer?.disconnect()
      bar = next
      // The bar's own parts, and the bars beside it (a bar replaced, or one that comes later)
      for (const scope of [bar, bar?.parentElement, anchor.parentElement?.parentElement]) if (scope) observer?.observe(scope, { childList: true })
    }
    if (bar) {
      const trailing = Array.from(bar.children).find((child) => child.classList.contains(s.Trailing) && child !== ownTrailing)
      const home = trailing ?? ownTrailing
      if (home.firstElementChild !== button) home.prepend(button)
      if (trailing) ownTrailing.remove()
      else if (ownTrailing.parentElement !== bar) bar.append(ownTrailing)
      if (layer.parentElement !== bar) bar.append(layer)
      bar.setAttribute("data-search", "")
    }
    if (bar !== reported) {
      reported = bar
      onPlaces(bar ? { bar, button, layer } : null)
    }
  }
  place()
  return () => {
    observer?.disconnect()
    leave()
  }
}

/**
 * The field grows out of its button and shrinks back into it: the button's capsule in the bar, by its layout box. Its
 * distance from the end of the bar's content is kept, not from the bar's edge, so it holds as the bar's gutter changes
 * (a Sheet's at the full screen). Set at once, with no transition. (React's twin)
 */
function followSearchButton({ bar, button, layer }: SearchPlaces, field: HTMLElement | null) {
  let left = 0
  for (let node: HTMLElement | null = button; node && node !== bar; node = node.offsetParent as HTMLElement | null) left += node.offsetLeft
  const style = getComputedStyle(bar)
  const end = style.direction === "rtl"
    ? left - (Number.parseFloat(style.paddingLeft) || 0)
    : bar.clientWidth - (Number.parseFloat(style.paddingRight) || 0) - left - button.offsetWidth
  layer.style.setProperty("--toolbar-search-from-end", `${end}px`)
  layer.style.setProperty("--toolbar-search-from-size", `${button.offsetWidth}px`)
  // The leading actions an open field on iOS stands after (a Back, a Cancel, more than one): how far they reach in from
  // the bar's content start
  const leading = Array.from(bar.children).find((child): child is HTMLElement => child.classList.contains(s.Leading) && child.childElementCount > 0)
  if (leading) {
    let start = 0
    for (let node: HTMLElement | null = leading; node && node !== bar; node = node.offsetParent as HTMLElement | null) start += node.offsetLeft
    const reach = style.direction === "rtl"
      ? bar.clientWidth - (Number.parseFloat(style.paddingRight) || 0) - start
      : start + leading.offsetWidth - (Number.parseFloat(style.paddingLeft) || 0)
    layer.style.setProperty("--toolbar-search-leading", `${reach}px`)
  } else {
    layer.style.removeProperty("--toolbar-search-leading")
  }
  if (!field) return
  field.style.transition = "none"
  void field.offsetWidth
  field.style.transition = ""
}

/**
 * While a search at the top is open the bar's leading actions may change (a Back turning into a Cancel, one more): the
 * open field on iOS keeps standing after them. Returns the release.
 */
function followLeading(places: SearchPlaces) {
  const measure = () => followSearchButton(places, null)
  const sizes = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined
  const follow = () => {
    sizes?.disconnect()
    for (const child of Array.from(places.bar.children)) if (child.classList.contains(s.Leading)) sizes?.observe(child)
    measure()
  }
  const parts = typeof MutationObserver !== "undefined" ? new MutationObserver(follow) : undefined
  parts?.observe(places.bar, { childList: true })
  follow()
  return () => {
    sizes?.disconnect()
    parts?.disconnect()
  }
}

/** Closing the search clears its field, as a search closed on Android or canceled on iOS does: the field's own input event. */
function clearSearchField(field: HTMLElement | null) {
  const input = field?.querySelector("input")
  if (!input || input.value === "") return
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(input, "")
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

/**
 * Custom middle content: a search field, a segmented control or a single centered action (React `Toolbar.Content`).
 * With `search` it is the screen's search field, where its placement puts it. At the bottom it is the field in its bar.
 * At the top a search button stands first among the top bar's trailing actions, in the capsule of the icon buttons next
 * to it; pressed, it grows into the field over the bar as the title and the actions fade. On iOS the field stands before
 * a glass close, a leading action staying beside it (iOS 26 Files); in the Plex Android look it runs
 * from after a back circle to the bar's end, the leading action becoming the back arrow. The close, the back arrow or
 * Escape closes it, clears the field and gives the button its focus back; a Sheet on Android stands at the full screen
 * while it is open (Dialog.module.css).
 */
export const ToolbarContent = defineComponent({
  name: "ToolbarContent",
  inheritAttrs: false,
  props: {
    /** Stretch between the leading and trailing items, as a search field does. */
    fill: { type: Boolean, default: false },
    /**
     * Marks the content as the screen's search field (an `Input`) and sets where it stands (`ToolbarSearchPlacement`):
     * write it in the bottom bar, and at the top it becomes a search button of the top bar beside it, a Page's or a
     * Sheet's, that opens the field over that bar. `true` is `"auto"`: the bottom on iOS, the top on Android.
     */
    search: { type: [Boolean, String] as PropType<boolean | ToolbarSearchPlacement>, default: undefined },
  },
  setup(props, { slots, attrs }) {
    const bar = inject(TOOLBAR_BAR, null)
    const placement = computed<ToolbarSearchPlacement | undefined>(() => (props.search === true ? "auto" : props.search || undefined))
    const anchor = ref<HTMLElement | null>(null)
    // Whether it stands in the Plex Android look: `data-platform="android"` on it or around it (PlexUIProvider)
    const android = ref(false)
    watch([placement, anchor], ([value, mark], _, onCleanup) => {
      if (!value || !mark) return
      const read = () => { android.value = !!mark.closest(ANDROID) }
      read()
      if (typeof MutationObserver === "undefined") return
      const observer = new MutationObserver(read)
      observer.observe(mark.ownerDocument.documentElement, { attributes: true, attributeFilter: ["data-platform"], subtree: true })
      onCleanup(() => observer.disconnect())
    }, { flush: "post", immediate: true })
    const top = computed(() => !!placement.value && (placement.value === "auto" ? (android.value ? "top" : "bottom") : placement.value) === "top")
    const places = shallowRef<SearchPlaces | null>(null)
    watch([top, anchor], ([value, mark], _, onCleanup) => {
      if (!value || !mark) return
      const release = placeSearch(mark, (next) => { places.value = next })
      onCleanup(() => { release(); places.value = null })
    }, { flush: "post", immediate: true })
    // Written in the bottom bar, it leaves that bar to the top one
    watch(() => !!places.value && bar?.placement() !== "top", (away, _, onCleanup) => {
      if (away && bar) onCleanup(bar.searchAway())
    }, { immediate: true })

    const open = ref(false)
    const field = ref<HTMLElement | null>(null)
    watch(places, (value) => {
      if (value) followSearchButton(value, field.value)
      else open.value = false
    }, { flush: "post" })
    // Open, the field follows the bar's leading actions as they change
    watch([places, open], ([value, isOpen], _, onCleanup) => {
      if (value && isOpen) onCleanup(followLeading(value))
    }, { flush: "post" })
    watch([places, open], ([value, isOpen]) => {
      if (!value) return
      value.bar.toggleAttribute("data-search-open", isOpen)
      if (isOpen) field.value?.querySelector("input")?.focus({ preventScroll: true })
    }, { flush: "post" })
    // The button takes the field's name: "Search materials"
    const name = ref("Search")
    const readName = () => {
      const input = field.value?.querySelector("input")
      name.value = input?.getAttribute("aria-label") || input?.placeholder || "Search"
    }
    onMounted(readName)
    onUpdated(readName)
    watch(places, readName, { flush: "post" })
    const openSearch = () => {
      if (places.value) followSearchButton(places.value, field.value)
      open.value = true
    }
    const closeSearch = () => {
      if (places.value) {
        followSearchButton(places.value, null)
        // Closed at once, so the button is there to take the focus back
        places.value.bar.removeAttribute("data-search-open")
      }
      clearSearchField(field.value)
      open.value = false
      places.value?.button.querySelector<HTMLElement>("[data-toolbar-search-trigger]")?.focus({ preventScroll: true })
    }
    useEscCloseStack(open, closeSearch)

    return () => {
      const children = slots.default?.()
      const content = { ...attrs, "class": [s.Content, attrs.class], "data-fill": props.fill ? "" : undefined }
      if (!placement.value) return h("div", content, children)
      const mark = h("span", { "ref": anchor, "hidden": true, "data-toolbar-search-anchor": "" })
      const place = places.value
      if (!place) return [mark, h("div", { ...content, ref: field }, children)]
      return [
        mark,
        h(Teleport, { to: place.button }, [h(Button, {
          "color": "secondary",
          "variant": "soft",
          "uniform": true,
          "pill": true,
          "aria-label": name.value,
          "aria-expanded": open.value ? "true" : "false",
          "data-toolbar-search-trigger": "",
          "onClick": openSearch,
        }, () => h(SearchLg))]),
        // Android closes it with a back arrow before the field, iOS with a close after it: both stand in the layer, the
        // other platform's hidden, so the field never moves (its text and its focus stay) as the platform changes
        h(Teleport, { to: place.layer }, [
          h("div", { key: "back", class: [s.Leading, s.SearchBack], hidden: !android.value }, [h(NavigationButton, {
            "action": "back",
            "aria-label": "Close search",
            "tabindex": open.value ? undefined : -1,
            "onClick": closeSearch,
          })]),
          h("div", { ...attrs, "key": "field", "ref": field, "class": [s.Content, s.SearchField, attrs.class], "data-fill": "" }, children),
          h("div", { key: "close", class: [s.Trailing, s.SearchClose], hidden: android.value }, [h(NavigationButton, {
            "action": "close",
            "aria-label": "Close search",
            "tabindex": open.value ? undefined : -1,
            "onClick": closeSearch,
          })]),
        ]),
      ]
    }
  },
})

/** Whether a part of a bar is a search (`ToolbarContent search`), or renders nothing. */
function isSearchContent(node: VNode): boolean {
  if (node.type === Comment) return true
  if (node.type === Fragment && Array.isArray(node.children)) return (node.children as VNode[]).every(isSearchContent)
  const search = (node.props as Record<string, unknown> | null)?.search
  return node.type === ToolbarContent && search != null && search !== false
}

/** The bar title, with an optional second line (React `Toolbar.Title`). */
export const ToolbarTitle = defineComponent({
  name: "ToolbarTitle",
  inheritAttrs: false,
  props: {
    /** A second, smaller line below the title. The `subtitle` slot takes precedence. */
    subtitle: { type: String, default: undefined },
    /**
     * Heading level. In a Dialog the dialog's own title names the Sheet, so the bar title is hidden
     * from assistive technology there.
     * @default "h1"
     */
    as: { type: String as PropType<"h1" | "h2" | "h3">, default: "h1" },
  },
  setup(props, { slots, attrs }) {
    const host = inject(TOOLBAR_HOST, null)
    const titleStyle = inject(TOOLBAR_TITLE_STYLE, null)
    const bar = inject(TOOLBAR_ELEMENT, null)
    const heading = ref<HTMLElement | null>(null)
    // A page, and a Dialog with its body, keep the title at the top of their content
    const large = computed(() => titleStyle?.value === "large" && !!host?.requestLargeTitleSlot)
    const slot = computed(() => (large.value ? host?.largeTitleSlot?.value ?? null : null))
    let release: (() => void) | undefined
    // A watch that ran first has asked already (Codex #68)
    onMounted(() => { if (large.value && !release) release = host?.requestLargeTitleSlot?.() })
    watch(large, (value) => {
      release?.()
      release = value ? host?.requestLargeTitleSlot?.() : undefined
    })
    // In the content the title scrolls with it, on the compositor and through the overscroll, as on iOS 26. Once it has
    // gone under the bar (its last line at the bar's bottom), the bar shows it inline and a hard or glass bar its line.
    // It starts once mounted too: a bar replaced under a page that keeps its content finds the place already there.
    let stopFollowing: (() => void) | undefined
    const follow = () => {
      stopFollowing?.()
      stopFollowing = undefined
      const element = bar?.value
      const title = heading.value
      if (!slot.value || !element || !title || !host?.subscribeScroll) return
      stopFollowing = followLargeTitle(element, title, host.subscribeScroll)
    }
    onMounted(follow)
    watch([slot, () => bar?.value], follow, { flush: "post" })
    onBeforeUnmount(() => { stopFollowing?.(); release?.() })
    return () => {
      // An empty subtitle, from the prop or a slot that renders nothing, leaves the title on one line, as in React.
      const present = (value: unknown) => (Array.isArray(value) ? value.length > 0 : value != null && value !== "")
      const subtitle = slots.subtitle?.() ?? props.subtitle
      const place = slot.value
      const title = h("div", { "ref": heading, "class": s.Heading, "aria-hidden": host?.kind === "dialog" ? "true" : undefined, "data-in-content": place ? "" : undefined }, [
        h(props.as, { ...attrs, class: [s.Title, attrs.class] }, slots.default?.()),
        present(subtitle) ? h("p", { class: s.Subtitle }, subtitle) : null,
      ])
      if (!large.value) return title
      // Until the content has made its place (a server-rendered page before it hydrates), the title stands in the bar
      // where it will stand in the content. The inline copy the row of controls shows once the large title has gone
      // under it keeps a subtitle as a second line, as in the inline title (iOS 26 kit Toolbar - Top - iPhone, Title 2 Line).
      const copySubtitle = slots.subtitle?.() ?? props.subtitle
      const copy = present(copySubtitle)
        ? [h("span", { class: s.CollapsedLine }, slots.default?.()), h("span", { class: s.CollapsedSubtitle }, copySubtitle)]
        : slots.default?.()
      return [h(Teleport, { to: place ?? "body", disabled: !place }, [title]), h("span", { "class": s.CollapsedTitle, "aria-hidden": "true" }, copy)]
    }
  },
})
