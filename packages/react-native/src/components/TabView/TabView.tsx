import { createContext, isValidElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { PixelRatio, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from "react-native"
import Svg from "react-native-svg"
import SearchLg from "../../icons/plex/SearchLg"
import { childrenOfType } from "../../internal/children"
import { nativeTabsModule, type NativeTabSelectedEvent, type NativeTabsModule } from "../../internal/optional"
import { useTheme } from "../../theme/ThemeProvider"
import type { SelectionColor, Theme } from "../../theme/types"
import { IconDefaultsProvider } from "../Icon/createIcon"
import { minimizeStep, TabBar, useTabBarMetrics, type TabBarBadgeColor, type TabBarLabels } from "../TabBar/TabBar"

export type TabViewProps = {
  /** The controlled value of the selected tab. Use with `onValueChange`. */
  value?: string
  /** The selected tab when it is first rendered. @default the first tab */
  defaultValue?: string
  /** Called with the value of the tab a person selects. */
  onValueChange?: (value: string) => void
  /**
   * iOS: the system's own tab bar (UIKit's UITabBarController through react-native-screens), its Liquid Glass, lens
   * and selection the system's, with the tabs' Plex UI icons and the theme's face. `false` draws the kit's `TabBar`
   * over the tabs, as Android and the web always do. @default true where react-native-screens exports `Tabs`
   */
  system?: boolean
  /**
   * The color of the selected tab: `"primary"`, the ink, or `"accent"`.
   * @default the ThemeProvider's `selectionColor`, `"primary"` unless set
   */
  selectionColor?: SelectionColor
  /** The badges' color, red on iOS unless `"accent"`. */
  badgeColor?: TabBarBadgeColor
  /** `hidden` shows the tabs by their symbols alone; each label stays the tab's accessible name. @default "visible" */
  labels?: TabBarLabels
  /**
   * The tab bar minimizes while a screen scrolls down and expands when it scrolls back up, as iOS 26's
   * `tabBarMinimizeBehavior(.onScrollDown)`: the selected tab alone in a circle, the accessory beside it. The system's
   * bar watches a screen's scroll itself; the kit's follows a ScrollView that takes `useTabViewScreen().scrollProps`.
   * Android's bar does not minimize. @default "never"
   */
  minimizeBehavior?: TabViewMinimizeBehavior
  /**
   * Content in a glass capsule over the tabs, as iOS 26's bottom accessory (a mini player); minimized, beside the
   * tabs. A function takes where it stands: `"regular"` over the tabs, `"inline"` beside the minimized ones.
   */
  accessory?: ReactNode | ((placement: TabViewAccessoryPlacement) => ReactNode)
  /** `TabView.Tab` elements. */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

export type TabViewMinimizeBehavior = "never" | "onScrollDown"
export type TabViewAccessoryPlacement = "regular" | "inline"

/** What a tab's screen takes from its tab view. */
export type TabViewScreen = {
  /**
   * For the screen's ScrollView: the kit's bar minimizes as it scrolls (with `minimizeBehavior`); empty under the
   * system's bar, which watches the scroll itself.
   */
  scrollProps: { onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void; scrollEventThrottle?: number }
  /**
   * The room the kit's bar takes at the screen's bottom, up to its highest capsule (the accessory's with one) as it
   * stands expanded, held while it minimizes so a list scrolled to its end stays where it is; 0 under the system's bar,
   * whose room a ScrollView with `contentInsetAdjustmentBehavior="automatic"` takes itself.
   */
  bottom: number
}

const NO_SCREEN: TabViewScreen = { scrollProps: {}, bottom: 0 }
const ScreenContext = createContext<TabViewScreen>(NO_SCREEN)

/** For a tab's screen: the props its ScrollView takes and the room the tab bar takes under it. */
export function useTabViewScreen(): TabViewScreen {
  return useContext(ScreenContext)
}

export type TabViewTabProps = {
  /** The value of the tab. */
  value: string
  /** The label under the symbol, and the accessible name of the tab. */
  label: string
  /** The symbol, a Plex UI icon. A search tab without one shows the kit's magnifier. */
  icon?: ReactNode
  /** A count or a short word in a capsule over the symbol; 0 shows none, `true` an empty capsule. */
  badge?: ReactNode
  /** The badge's color, over the view's `badgeColor`. */
  badgeColor?: TabBarBadgeColor
  /** `search`: the search tab, in a glass circle of its own at the trailing end, as iOS 26 places it. */
  role?: "search"
  /** When `true`, the tab cannot be selected. */
  disabled?: boolean
  /** Called when the tab is pressed, before it is selected. */
  onPress?: () => void
  /** The tab's screen. */
  children?: ReactNode
  testID?: string
}

/** A tab: its screen and its item in the bar. Its props are read by `TabView`. */
function TabViewTab(_props: TabViewTabProps): ReactNode {
  return null
}

type Tab = TabViewTabProps & { symbol: ReactNode }

/** A Plex UI icon's name, size and color: the same icon is drawn into its image once. */
function iconKey(icon: ReactNode): string {
  if (!isValidElement(icon)) return ""
  const type = icon.type as { iconName?: string; displayName?: string; name?: string }
  const props = icon.props as { size?: number; color?: string }
  return `${type.iconName ?? type.displayName ?? type.name ?? "icon"}:${props.size ?? ""}:${props.color ?? ""}`
}

/**
 * Draws an icon into a PNG at the screen's scale (react-native-svg's toDataURL): UIKit's tab bar takes images, and a
 * template image takes the bar's colors as an SF Symbol does.
 */
function IconImage({ value, icon, size, onImage }: { value: string; icon: ReactNode; size: number; onImage: (value: string, uri: string) => void }) {
  const ref = useRef<Svg>(null)
  const key = iconKey(icon)
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      ref.current?.toDataURL((base64: string) => onImage(value, `data:image/png;base64,${base64.replace(/\s/g, "")}`), { width: size, height: size }),
    )
    return () => cancelAnimationFrame(frame)
  }, [key, size, value, onImage])
  return (
    <Svg ref={ref} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <IconDefaultsProvider size={size} color="#000000">
        {icon}
      </IconDefaultsProvider>
    </Svg>
  )
}

/** The value a tab view shows: the controlled one, else its own, which the first tab starts. */
function useSelection(tabs: Tab[], value: string | undefined, defaultValue: string | undefined, onValueChange: ((value: string) => void) | undefined) {
  const [own, setOwn] = useState(defaultValue ?? tabs.find((tab) => !tab.disabled && tab.role !== "search")?.value ?? tabs[0]?.value ?? "")
  const current = value ?? own
  const select = useCallback(
    (next: string) => {
      if (value === undefined) setOwn(next)
      onValueChange?.(next)
    },
    [value, onValueChange],
  )
  return [current, select] as const
}

function badgeText(badge: ReactNode): string | undefined {
  if (badge === true) return ""
  if (typeof badge === "number") return badge === 0 ? undefined : String(badge)
  if (typeof badge === "string") return badge || undefined
  return undefined
}

const accessoryAt = (accessory: TabViewProps["accessory"], placement: TabViewAccessoryPlacement) =>
  typeof accessory === "function" ? accessory(placement) : accessory

/** Whether there is an accessory: a function may draw one; `false`, `true`, `null` and `""` draw nothing (`playing && <Player />`). */
const hasAccessory = (accessory: TabViewProps["accessory"]) =>
  typeof accessory === "function" || (accessory != null && typeof accessory !== "boolean" && accessory !== "")

/** The selected tab's color, as the kit's bar takes it. */
const selectedColor = (theme: Theme, tone: SelectionColor) => (tone === "accent" ? theme.colors.accent : theme.color("--tab-bar-item-color-selected"))

function SystemTabs({ module, tabs, current, select, props }: { module: NativeTabsModule; tabs: Tab[]; current: string; select: (value: string) => void; props: TabViewProps }) {
  const theme = useTheme()
  const { Host, Screen } = module
  const size = theme.length("--tab-bar-icon-size", 28)
  const [images, setImages] = useState<Record<string, string>>({})
  const keep = useCallback((value: string, uri: string) => setImages((all) => (all[value] === uri ? all : { ...all, [value]: uri })), [])
  // The bar shows once every symbol has its image, or after a moment whatever is still drawing
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), 500)
    return () => clearTimeout(timer)
  }, [])
  // UIKit holds the selection: a request carries the provenance of the last one it reported, and a value the app keeps
  // (no change, or a refusal) sends the bar back to it
  const [provenance, setProvenance] = useState(0)
  // The bar holds every tab, but a screen mounts when it is first shown and stays, as the kit's view does
  const [shown, setShown] = useState<string[]>([current])
  if (!shown.includes(current)) setShown([...shown, current])
  const request = useMemo(() => ({ selectedScreenKey: current, baseProvenance: provenance }), [current, provenance])
  const onTabSelected = (event: NativeTabSelectedEvent) => {
    const { selectedScreenKey, provenance: next, isRepeated, actionOrigin } = event.nativeEvent
    setProvenance(next)
    if (actionOrigin !== "user" || isRepeated) return
    const tab = tabs.find((each) => each.value === selectedScreenKey)
    tab?.onPress?.()
    select(selectedScreenKey)
  }
  const face = theme.font("semibold")
  const label = {
    ...(face.fontFamily ? { tabBarItemTitleFontFamily: face.fontFamily } : null),
    ...(face.fontWeight ? { tabBarItemTitleFontWeight: String(face.fontWeight) } : null),
    tabBarItemTitleFontSize: theme.length("--tab-bar-label-font-size", 10),
  }
  // iOS 26's glass bar takes the face from an item's appearance but draws its colors itself: a disabled tab cannot be
  // selected and looks as the others
  const appearanceOf = (tab: Tab) => {
    const badge = (tab.badgeColor ?? props.badgeColor) === "accent" ? { tabBarItemBadgeBackgroundColor: theme.color("--color-background-accent-solid") } : null
    const state = { ...label, ...badge }
    const states = { normal: state, selected: state }
    return { stacked: states, inline: states }
  }
  const ready = waited || tabs.every((tab) => images[tab.value] != null)
  return (
    <View style={[styles.fill, props.style]} testID={props.testID}>
      <View pointerEvents="none" style={styles.offscreen} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {tabs.map((tab) => (
          <IconImage key={tab.value} value={tab.value} icon={tab.symbol} size={size} onImage={keep} />
        ))}
      </View>
      {ready ? (
        <Host
          navStateRequest={request}
          onTabSelected={onTabSelected}
          colorScheme={theme.scheme}
          nativeContainerStyle={{ backgroundColor: theme.colors.background }}
          ios={{
            tabBarTintColor: selectedColor(theme, props.selectionColor ?? theme.selectionColor),
            tabBarMinimizeBehavior: props.minimizeBehavior ?? "never",
            bottomAccessory: hasAccessory(props.accessory) ? (environment) => accessoryAt(props.accessory, environment) : undefined,
          }}
          style={styles.fill}
        >
          {tabs.map((tab) => {
            const image = images[tab.value]
            const appearance = appearanceOf(tab)
            return (
              <Screen
                key={tab.value}
                screenKey={tab.value}
                title={props.labels === "hidden" ? undefined : tab.label}
                badgeValue={badgeText(tab.badge)}
                preventNativeSelection={tab.disabled}
                tabBarItemAccessibilityLabel={tab.label}
                tabBarItemTestID={tab.testID}
                style={{ backgroundColor: theme.colors.background }}
                ios={{
                  icon: image ? { type: "imageSource", imageSource: { uri: image, width: size, height: size, scale: PixelRatio.get() }, renderingMode: "template" } : undefined,
                  standardAppearance: appearance,
                  scrollEdgeAppearance: appearance,
                  // iOS 26 sets a search tab apart in a circle of its own; iOS 27 only while it activates search
                  ...(tab.role === "search" ? { role: "search" as const, automaticallyActivatesSearch: true } : null),
                }}
              >
                {shown.includes(tab.value) ? tab.children : null}
              </Screen>
            )
          })}
        </Host>
      ) : null}
    </View>
  )
}

/** Takes a screen's scroll event from its own anchor: the bar minimizes or expands at a turn. */
type Minimizer = (anchor: { current: number }, event: NativeSyntheticEvent<NativeScrollEvent>) => void

/**
 * A tab's screen over the kit's bar, with its own scroll's anchor: a turn of one screen's scroll does not count for
 * another's.
 */
function KitScreen({ minimizer, bottom, children }: { minimizer: Minimizer | null; bottom: number; children?: ReactNode }) {
  const anchor = useRef(0)
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => minimizer?.(anchor, event), [minimizer])
  const screen = useMemo<TabViewScreen>(() => ({ scrollProps: minimizer ? { onScroll, scrollEventThrottle: 16 } : {}, bottom }), [minimizer, onScroll, bottom])
  return <ScreenContext.Provider value={screen}>{children}</ScreenContext.Provider>
}

/** The kit's bar over the tabs' screens: each screen mounts when it is first shown and stays, as UIKit keeps it. */
function KitTabs({ tabs, current, select, props }: { tabs: Tab[]; current: string; select: (value: string) => void; props: TabViewProps }) {
  const theme = useTheme()
  const [shown, setShown] = useState<string[]>([current])
  if (!shown.includes(current)) setShown([...shown, current])
  const search = tabs.find((tab) => tab.role === "search")
  // iOS 26's bar minimizes as a screen scrolls down (minimizeStep's turns, from each screen's own anchor);
  // Android's does not
  const minimizes = theme.isIOS && props.minimizeBehavior === "onScrollDown"
  const [minimizedState, setMinimizedState] = useState(false)
  const minimizedNow = useRef(false)
  const setMinimized = useCallback((next: boolean) => {
    minimizedNow.current = next
    setMinimizedState(next)
  }, [])
  const minimizer = useCallback<Minimizer>(
    (anchor, event) => {
      const next = minimizeStep(anchor, minimizedNow.current, event)
      if (next != null) setMinimized(next)
    },
    [setMinimized],
  )
  const minimized = minimizes && minimizedState
  const accessory = hasAccessory(props.accessory)
  // The room of the expanded bar, held while it minimizes: a screen's padding that shrank with it would pull a list
  // scrolled to its end back up, and the bar would expand again
  const bottom = useTabBarMetrics({ accessory }).top
  return (
    <View style={[styles.fill, { backgroundColor: theme.colors.background }, props.style]} testID={props.testID}>
      {tabs.map((tab) =>
        shown.includes(tab.value) ? (
          <View key={tab.value} style={[StyleSheet.absoluteFill, tab.value === current ? null : styles.hidden]}>
            <KitScreen minimizer={minimizes ? minimizer : null} bottom={bottom}>
              {tab.children}
            </KitScreen>
          </View>
        ) : null,
      )}
      <TabBar
        value={current}
        onValueChange={select}
        minimized={minimizes ? minimized : undefined}
        onMinimizedChange={minimizes ? setMinimized : undefined}
        accessory={accessory ? accessoryAt(props.accessory, minimized ? "inline" : "regular") : undefined}
        search={search ? { value: search.value, label: search.label, icon: search.symbol, disabled: search.disabled, onPress: search.onPress, testID: search.testID } : undefined}
        selectionColor={props.selectionColor}
        badgeColor={props.badgeColor}
        labels={props.labels}
        style={styles.bar}
      >
        {tabs
          .filter((tab) => tab !== search)
          .map((tab) => (
            <TabBar.Item
              key={tab.value}
              value={tab.value}
              label={tab.label}
              icon={tab.symbol}
              badge={tab.badge}
              badgeColor={tab.badgeColor}
              disabled={tab.disabled}
              onPress={tab.onPress}
              testID={tab.testID}
            />
          ))}
      </TabBar>
    </View>
  )
}

/**
 * Tabs and their screens. On iOS the system's own tab bar (UITabBarController, through react-native-screens) with the
 * tabs' Plex UI icons drawn into template images and the theme's face; elsewhere, or with `system={false}`, the kit's
 * `TabBar` over the screens.
 */
function TabViewRoot(props: TabViewProps) {
  const theme = useTheme()
  const tabs: Tab[] = childrenOfType<TabViewTabProps>(props.children, TabViewTab).map((child) => ({
    ...child.props,
    symbol: child.props.icon ?? (child.props.role === "search" ? <SearchLg /> : null),
  }))
  const [current, select] = useSelection(tabs, props.value, props.defaultValue, props.onValueChange)
  const module = theme.isIOS && props.system !== false ? nativeTabsModule() : null
  return module ? (
    <SystemTabs module={module} tabs={tabs} current={current} select={select} props={props} />
  ) : (
    <KitTabs tabs={tabs} current={current} select={select} props={props} />
  )
}

export const TabView = Object.assign(TabViewRoot, { Tab: TabViewTab })

const styles = StyleSheet.create({
  fill: { flex: 1 },
  offscreen: { position: "absolute", left: -10000, top: 0 },
  hidden: { display: "none" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0 },
})
