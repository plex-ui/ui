import { Button, IconButton, Menu } from "@plexui/react-native"
import { Copy, DotsHorizontal, RemoveTrash, Share } from "@plexui/react-native/icons"
import { useEffect, useState } from "react"
import { Platform, StyleSheet, View, type ViewStyle } from "react-native"

declare const location: { hash: string } | undefined
declare function requestAnimationFrame(callback: (time: number) => void): number
declare function cancelAnimationFrame(handle: number): void

/**
 * A stage for reading a menu's motion frame by frame in a screen recording, as the iOS reference app's: a 4pt
 * checkerboard the glass blurs to gray (so the glass's frame reads), a 12-bit frame clock in the bottom leading corner
 * (each frame carries its own time) and a menu where `variant=` in the link puts it: `center`, `leading`, `trailing`,
 * `low`, `wide`, `bar`, `bar-leading`, and `sub`, a menu with a submenu (Group by), 120 from the top. On the web the stage covers the gallery.
 */
export function MotionScreen() {
  const variant = VARIANT
  const web = Platform.OS === "web"
  const items = (
    <Menu.Content aria-label="Actions" testID="motion-menu">
      <Menu.Item icon={<Copy />}>Copy</Menu.Item>
      <Menu.Item icon={<Share />}>Share</Menu.Item>
      <Menu.Separator />
      {variant === "sub" ? (
        <>
          <Menu.Sub>
            <Menu.SubTrigger testID="motion-sub">Group by</Menu.SubTrigger>
            <Menu.SubContent>
              {["None", "Kind", "Date", "Size", "Shared by"].map((name) => (
                <Menu.Item key={name}>{name}</Menu.Item>
              ))}
            </Menu.SubContent>
          </Menu.Sub>
          <Menu.Separator />
        </>
      ) : null}
      <Menu.Item icon={<RemoveTrash />} danger>
        Delete
      </Menu.Item>
    </Menu.Content>
  )
  const bar = variant === "bar" || variant === "bar-leading"
  const align = variant === "leading" || variant === "low" ? "flex-start" : variant === "trailing" ? "flex-end" : variant === "wide" ? "stretch" : "center"
  return (
    <View style={[styles.stage, web ? ({ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 0 } as unknown as ViewStyle) : null]}>
      <View style={[StyleSheet.absoluteFill, web ? ({ backgroundImage: CHECKER, backgroundRepeat: "repeat" } as unknown as ViewStyle) : null]} />
      {bar ? (
        <View style={[styles.bar, variant === "bar" ? { right: 16 } : { left: 16 }]}>
          <Menu>
            <Menu.Trigger>
              <IconButton icon={<DotsHorizontal />} accessibilityLabel="More" testID="motion-open" />
            </Menu.Trigger>
            {items}
          </Menu>
        </View>
      ) : (
        <View style={[styles.inline, { top: variant === "low" ? 420 : variant === "sub" ? 120 : 236, alignItems: align }]}>
          <Menu>
            <Menu.Trigger style={{ alignSelf: align }}>
              <Button variant="soft" size={variant === "wide" ? "lg" : undefined} testID="motion-open">
                Open menu
              </Button>
            </Menu.Trigger>
            {items}
          </Menu>
        </View>
      )}
      <FrameClock />
    </View>
  )
}

/** The link's variant, read as the page loads (the gallery writes its own state over the link once it renders). */
const VARIANT = (typeof location !== "undefined" ? new URLSearchParams(location.hash.replace(/^#/, "")).get("variant") : null) ?? "center"

/** 4px black squares on white, an 8px tile. */
const CHECKER = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#fff"/><rect width="4" height="4"/><rect x="4" y="4" width="4" height="4"/></svg>')}")`

/** The display frame's number (1/60 s, mod 4096) as 12 squares of 6pt, the high bit first, black for 1 on white. */
function FrameClock() {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (Platform.OS !== "web") return
    let handle = 0
    const tick = (time: number) => {
      setFrame(Math.round((time * 60) / 1000) & 4095)
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [])
  return (
    <View style={styles.clock} pointerEvents="none">
      {Array.from({ length: 12 }, (_, bit) => (
        <View key={bit} style={[styles.bit, { backgroundColor: (frame >> (11 - bit)) & 1 ? "#000000" : "#ffffff" }]} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  stage: { flex: 1, minHeight: 874, backgroundColor: "#ffffff" },
  inline: { position: "absolute", left: 16, right: 16 },
  bar: { position: "absolute", top: 62 },
  clock: { position: "absolute", left: 24, top: 470, flexDirection: "row", padding: 3, backgroundColor: "#ffffff" },
  bit: { width: 6, height: 6 },
})
