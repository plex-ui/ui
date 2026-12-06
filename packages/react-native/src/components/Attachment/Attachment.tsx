import { Children, createContext, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react"
import { Image, Platform, StyleSheet, View, type ImageSourcePropType, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native"
import CloseBold from "../../icons/plex/CloseBold"
import FileBlank from "../../icons/plex/FileBlank"
import FileDocument from "../../icons/plex/FileDocument"
import { FocusRing, useFocusRing } from "../../internal/focusRing"
import { Pressable } from "../../internal/Pressable"
import { useTheme } from "../../theme/ThemeProvider"
import { Button } from "../Button/Button"
import { MEDIA_MARK, MediaMark } from "../MediaMark/MediaMark"
import { Text } from "../Text/Text"

/**
 * An attachment's measures: the tile's square (room for a press beside the remove at its corner, as the web's
 * `--attachment-size`), the gap in a row, a file's widest and its text's room at the end, its symbol, and a gallery's two
 * columns, their gap and one picture's tallest.
 */
export const ATTACHMENT = {
  size: 56,
  gap: 8,
  fileMaxWidth: 240,
  textEnd: 12,
  symbol: 24,
  gallery: { columns: 2, gap: 4, maxHeight: 240 },
} as const

/** How a group lays its attachments out: a row that wraps (a composer's) or a sent message's gallery */
export type AttachmentGroupLayout = "row" | "gallery"

type GroupPlace = { layout: AttachmentGroupLayout; width: number | null; alone: boolean }
const GroupContext = createContext<GroupPlace | null>(null)

export type AttachmentGroupProps = {
  children: ReactNode
  /**
   * `row` wraps the tiles at their size, as a composer shows what is attached to it (its `accessory`). `gallery` shows
   * a sent message's: one picture alone at its own shape, up to 240 tall, more two to a row and square.
   * @default "row"
   */
  layout?: AttachmentGroupLayout
  /** What the list is, read out with it (such as "Attached images") */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** Attachments lined up: a list, each one an item of it */
export function AttachmentGroup({ children, layout = "row", accessibilityLabel, style, testID }: AttachmentGroupProps): ReactNode {
  const [width, setWidth] = useState<number | null>(null)
  const count = Children.toArray(children).length
  const gallery = layout === "gallery"
  return (
    <GroupContext.Provider value={{ layout, width, alone: count === 1 }}>
      <View
        testID={testID}
        accessibilityRole={Platform.OS === "web" ? undefined : "list"}
        role="list"
        accessibilityLabel={accessibilityLabel}
        onLayout={gallery ? (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width) : undefined}
        style={[styles.group, { gap: gallery ? ATTACHMENT.gallery.gap : ATTACHMENT.gap }, style]}
      >
        {children}
      </View>
    </GroupContext.Provider>
  )
}

/** A file's size as a person reads it */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** A file's line: its kind from its name's extension (PDF) and its size */
const fileLine = (name: string | undefined, size: number | undefined) => {
  const dot = name ? name.lastIndexOf(".") : -1
  const kind = name && dot > 0 ? name.slice(dot + 1).toUpperCase() : ""
  const line = [kind, size != null ? formatFileSize(size) : ""].filter(Boolean).join(" · ")
  return line || null
}

export type AttachmentProps = {
  /** The picture; without it the tile shows a file's symbol, name and line */
  source?: ImageSourcePropType
  /** What it is called, read out and shown beside a file's symbol */
  name?: string
  /** A file's line under its name; its kind (from `name`) and `fileSize` by default */
  description?: ReactNode
  /** A file's size in bytes, for its line */
  fileSize?: number
  /** The picture's words; its name by default */
  alt?: string
  /** The picture's own size, for its shape before it loads (one alone in a gallery) */
  width?: number
  height?: number
  /** The tile's square. @default 56 */
  size?: number
  /**
   * The tile's corners, with the remove concentric in the top end one. @default the platform's photo grid (`MEDIA_MARK`):
   * 12 on iOS, 17 on Android
   */
  radius?: number
  /** A press opens it (an ImageViewer); the tile is then a button */
  onPress?: () => void
  /** Shows the remove at its corner */
  onRemove?: () => void
  /** The remove's name; "Remove" and its name by default */
  removeLabel?: string
  /** Neither a press nor the remove takes it */
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A file attached to a message: its picture filling a square tile with the platform's photo corners, or a file's
 * symbol, name and line, with a remove at its corner (a `3xs` round Button, concentric with the corner). In an
 * `AttachmentGroup`, a row of them over a composer's field or a sent message's gallery.
 */
export function Attachment({
  source,
  name,
  description,
  fileSize,
  alt,
  width,
  height,
  size = ATTACHMENT.size,
  radius: radiusProp,
  onPress,
  onRemove,
  removeLabel,
  disabled,
  style,
  testID,
}: AttachmentProps): ReactNode {
  const theme = useTheme()
  const group = useContext(GroupContext)
  const focus = useFocusRing()
  const [loadedRatio, setLoadedRatio] = useState<number | null>(null)
  const radius = radiusProp ?? (theme.isAndroid ? MEDIA_MARK.android.radius : MEDIA_MARK.ios.radius)
  const picture = source != null
  const label = name ?? alt ?? "Attachment"
  const ratio = width && height ? width / height : loadedRatio
  const shownRef = useRef<ComponentRef<typeof Image>>(null)

  // In a browser (React Native Web) the load event comes after the picture is decoded, its image gone from it: the size
  // is read off the picture's own image as it loads, or at once if it has already
  useEffect(() => {
    const node = shownRef.current as unknown as WebNode | null
    if (Platform.OS !== "web" || !picture || (width && height) || !node?.addEventListener) return
    const read = (image: WebImage | null | undefined) => {
      if (image?.naturalWidth && image.naturalHeight) setLoadedRatio(image.naturalWidth / image.naturalHeight)
    }
    const loaded = (event: { target: WebImage | null }) => read(event.target)
    const already = node.querySelector("img")
    if (already?.complete) read(already)
    node.addEventListener("load", loaded, true)
    return () => node.removeEventListener("load", loaded, true)
  }, [picture, width, height])

  // In a gallery: one picture alone at its shape up to the tallest, more square, two to a row of the group's width
  const gallery = group?.layout === "gallery" && picture ? group : null
  const columns = ATTACHMENT.gallery.columns
  const box: ViewStyle = gallery
    ? gallery.width == null
      ? { width: 0, height: 0 }
      : gallery.alone
        ? (() => {
            const shape = ratio ?? 1
            const across = Math.min(gallery.width, ATTACHMENT.gallery.maxHeight * shape)
            return { width: across, height: across / shape }
          })()
        : (() => {
            const cell = (gallery.width - ATTACHMENT.gallery.gap * (columns - 1)) / columns
            return { width: cell, height: cell }
          })()
    : picture
      ? { width: size, height: size }
      : { height: size, maxWidth: ATTACHMENT.fileMaxWidth }

  const line = description ?? fileLine(name, fileSize)
  const shown = picture ? (
    <Image
      ref={shownRef}
      source={source}
      accessibilityLabel={onPress ? undefined : (alt ?? label)}
      accessibilityIgnoresInvertColors
      resizeMode="cover"
      style={StyleSheet.absoluteFill}
      onLoad={(event) => {
        if (width && height) return
        const loaded = (event.nativeEvent as { source?: { width?: number; height?: number } }).source
        if (loaded?.width && loaded.height) setLoadedRatio(loaded.width / loaded.height)
      }}
    />
  ) : (
    <View style={styles.file}>
      <View style={[styles.symbol, { width: size, height: size }]}>
        {name && /\.(pdf|docx?|txt|rtf|md)$/i.test(name) ? (
          <FileDocument size={ATTACHMENT.symbol} color={theme.colors.textSecondary} />
        ) : (
          <FileBlank size={ATTACHMENT.symbol} color={theme.colors.textSecondary} />
        )}
      </View>
      <View style={[styles.text, { paddingEnd: onRemove ? radius * 2 : ATTACHMENT.textEnd }]}>
        <Text size="sm" weight="medium" numberOfLines={1}>
          {label}
        </Text>
        {line != null ? (
          <Text size="xs" color="secondary" numberOfLines={1}>
            {line}
          </Text>
        ) : null}
      </View>
    </View>
  )

  const surface: ViewStyle = { borderRadius: radius, backgroundColor: theme.colors.surfaceSecondary, opacity: disabled ? 0.5 : 1 }
  return (
    <View
      testID={testID}
      role={group ? "listitem" : undefined}
      style={[styles.tile, surface, box, { borderCurve: "continuous" } as ViewStyle, style]}
    >
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={picture ? (alt ?? label) : [label, typeof line === "string" ? line : null].filter(Boolean).join(", ")}
          accessibilityState={{ disabled: !!disabled }}
          disabled={disabled}
          onPress={onPress}
          onPressIn={focus.pressIn}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          testID={testID ? `${testID}-open` : undefined}
          style={({ pressed }) => [picture ? StyleSheet.absoluteFill : styles.fileFill, { opacity: pressed ? 0.7 : 1 }]}
        >
          {shown}
        </Pressable>
      ) : (
        <View style={picture ? StyleSheet.absoluteFill : styles.fileFill}>{shown}</View>
      )}
      {focus.shown ? <FocusRing theme={theme} radius={radius} /> : null}
      {onRemove ? (
        <MediaMark placement="topEnd" radius={radius} scrim={false}>
          <Button
            color="secondary"
            variant="solid"
            size="3xs"
            pill
            uniform
            disabled={disabled}
            accessibilityLabel={removeLabel ?? `Remove ${label}`}
            onPress={onRemove}
            testID={testID ? `${testID}-remove` : undefined}
          >
            <CloseBold />
          </Button>
        </MediaMark>
      ) : null}
    </View>
  )
}

type WebImage = { complete?: boolean; naturalWidth?: number; naturalHeight?: number }
type WebNode = {
  querySelector: (selector: "img") => WebImage | null
  addEventListener: (type: "load", listener: (event: { target: WebImage | null }) => void, capture: boolean) => void
  removeEventListener: (type: "load", listener: (event: { target: WebImage | null }) => void, capture: boolean) => void
}

const styles = StyleSheet.create({
  group: { flexDirection: "row", flexWrap: "wrap" },
  tile: { position: "relative", overflow: "hidden", flexShrink: 0 },
  file: { flexDirection: "row", alignItems: "center", height: "100%" },
  fileFill: { height: "100%" },
  symbol: { alignItems: "center", justifyContent: "center", flexShrink: 0 },
  text: { flexShrink: 1, minWidth: 0, justifyContent: "center", gap: 2 },
})
