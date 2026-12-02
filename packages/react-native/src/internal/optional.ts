import type { ComponentType, ReactElement, ReactNode } from "react"
import { Platform, type ViewProps } from "react-native"

/*
 * expo-blur and expo-glass-effect are optional peers: an app without them gets flat fills where iOS draws glass.
 * @react-native-masked-view/masked-view (in Expo Go) lets a phone's lens show what it covers larger, cut to its shape.
 * Metro treats a require inside try/catch as an optional dependency.
 */
declare const require: (name: string) => unknown

type BlurViewProps = ViewProps & { intensity?: number; tint?: string }
type GlassViewProps = ViewProps & {
  glassEffectStyle?: "regular" | "clear" | "none"
  tintColor?: string
  isInteractive?: boolean
  colorScheme?: "auto" | "light" | "dark"
}

type MaskedViewProps = ViewProps & { maskElement: ReactElement }

type BlurModule = { BlurView: ComponentType<BlurViewProps> }
type MaskedModule = { MaskedView: ComponentType<MaskedViewProps> }
type GlassModule = { GlassView: ComponentType<GlassViewProps>; isLiquidGlassAvailable: () => boolean }

let blur: BlurModule | null | undefined
let glass: GlassModule | null | undefined
let masked: MaskedModule | null | undefined

export function blurModule() {
  if (blur === undefined) {
    try {
      blur = require("expo-blur") as BlurModule
    } catch {
      blur = null
    }
  }
  return blur
}

/** expo-glass-effect, only where it draws native Liquid Glass (iOS 26 and later). */
export function liquidGlassModule() {
  if (glass === undefined) {
    let found: GlassModule | null = null
    if (Platform.OS === "ios") {
      try {
        const module = require("expo-glass-effect") as GlassModule
        if (module.isLiquidGlassAvailable()) found = module
      } catch {
        found = null
      }
    }
    glass = found
  }
  return glass
}

/**
 * @expo/ui's SwiftUI views and modifiers (in Expo Go since SDK 54), for the system controls a component draws instead
 * of its own on iOS when asked (`system`): SwiftUI's segmented Picker, Button and their Liquid Glass, exactly as
 * iOS draws them. Only on iOS, and only where the native views load (a build without @expo/ui's native part has none).
 */
type SwiftUIModifier = unknown
export type SwiftUIModule = {
  Host: ComponentType<
    ViewProps & {
      matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
      colorScheme?: "light" | "dark"
      alignment?: string
      modifiers?: SwiftUIModifier[]
      children?: ReactNode
    }
  >
  Picker: ComponentType<{ selection?: string; onSelectionChange?: (selection: string) => void; modifiers?: SwiftUIModifier[]; children?: ReactNode }>
  Text: ComponentType<{ modifiers?: SwiftUIModifier[]; children?: ReactNode }>
  modifiers: {
    pickerStyle: (style: "segmented") => SwiftUIModifier
    controlSize: (size: "mini" | "small" | "regular" | "large" | "extraLarge") => SwiftUIModifier
    tag: (tag: string | number) => SwiftUIModifier
    disabled: (disabled?: boolean) => SwiftUIModifier
    accessibilityLabel: (label: string) => SwiftUIModifier
    frame: (params: { maxWidth?: number; minWidth?: number; width?: number; height?: number }) => SwiftUIModifier
    glassEffect: (params?: { glass?: { variant: "regular" | "clear" | "identity"; interactive?: boolean }; shape?: "capsule" | "circle" | "rectangle" }) => SwiftUIModifier
  }
}

let swiftUI: SwiftUIModule | null | undefined

export function swiftUIModule() {
  if (swiftUI === undefined) {
    let found: SwiftUIModule | null = null
    if (Platform.OS === "ios") {
      try {
        const views = require("@expo/ui/swift-ui") as Omit<SwiftUIModule, "modifiers">
        const modifiers = require("@expo/ui/swift-ui/modifiers") as SwiftUIModule["modifiers"]
        if (views.Host && views.Picker && views.Text && typeof modifiers.pickerStyle === "function") found = { ...views, modifiers }
      } catch {
        found = null
      }
    }
    swiftUI = found
  }
  return swiftUI
}

/**
 * react-native-screens' Tabs (4.30 and later, in Expo Go since SDK 58): UIKit's UITabBarController, its tab bar the
 * system's own Liquid Glass, lens and minimizing. Only on iOS, and only where the package exports Tabs.
 */
type NativeTabsIcon = { type: "imageSource"; imageSource: { uri: string; width: number; height: number; scale: number }; renderingMode?: "template" }
type NativeTabsItemState = {
  tabBarItemTitleFontFamily?: string
  tabBarItemTitleFontSize?: number
  tabBarItemTitleFontWeight?: string
  tabBarItemTitleFontColor?: string
  tabBarItemIconColor?: string
  tabBarItemBadgeBackgroundColor?: string
}
type NativeTabsAppearance = { stacked?: { normal?: NativeTabsItemState; selected?: NativeTabsItemState }; inline?: { normal?: NativeTabsItemState; selected?: NativeTabsItemState } }
export type NativeTabSelectedEvent = { nativeEvent: { selectedScreenKey: string; provenance: number; isRepeated: boolean; actionOrigin: string } }
export type NativeTabsModule = {
  Host: ComponentType<
    ViewProps & {
      navStateRequest: { selectedScreenKey: string; baseProvenance: number }
      onTabSelected?: (event: NativeTabSelectedEvent) => void
      onTabSelectionPrevented?: (event: { nativeEvent: { selectedScreenKey: string; provenance: number; preventedScreenKey: string } }) => void
      colorScheme?: "light" | "dark" | "inherit"
      nativeContainerStyle?: { backgroundColor?: string }
      ios?: {
        tabBarTintColor?: string
        tabBarMinimizeBehavior?: "automatic" | "never" | "onScrollDown" | "onScrollUp"
        // Drawn twice, for the accessory over the tabs and for the one inline beside the minimized tabs
        bottomAccessory?: (environment: "regular" | "inline") => ReactNode
      }
      children?: ReactNode
    }
  >
  Screen: ComponentType<{
    screenKey: string
    title?: string
    badgeValue?: string
    preventNativeSelection?: boolean
    tabBarItemAccessibilityLabel?: string
    tabBarItemTestID?: string
    style?: ViewProps["style"]
    ios?: {
      icon?: NativeTabsIcon
      standardAppearance?: NativeTabsAppearance
      scrollEdgeAppearance?: NativeTabsAppearance
      role?: "search"
      automaticallyActivatesSearch?: boolean
    }
    children?: ReactNode
  }>
}

let nativeTabs: NativeTabsModule | null | undefined

export function nativeTabsModule() {
  if (nativeTabs === undefined) {
    let found: NativeTabsModule | null = null
    if (Platform.OS === "ios") {
      try {
        const module = require("react-native-screens") as { Tabs?: Partial<NativeTabsModule> }
        if (module.Tabs?.Host && module.Tabs.Screen) found = module.Tabs as NativeTabsModule
      } catch {
        found = null
      }
    }
    nativeTabs = found
  }
  return nativeTabs
}

/** @react-native-masked-view/masked-view, on a phone (a browser's lens bends what is under it, or stays clear). */
export function maskedViewModule() {
  if (masked === undefined) {
    let found: MaskedModule | null = null
    if (Platform.OS !== "web") {
      try {
        const module = require("@react-native-masked-view/masked-view") as { default?: ComponentType<MaskedViewProps> }
        if (module.default) found = { MaskedView: module.default }
      } catch {
        found = null
      }
    }
    masked = found
  }
  return masked
}
