import type { ComponentType, ReactElement } from "react"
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
