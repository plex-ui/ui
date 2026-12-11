import { type ReactNode } from "react"
import { type StyleProp, type ViewStyle } from "react-native"
import { cssBox } from "../../internal/cssBox"
import { FooterLine } from "../../internal/footerLine"
import { androidGray, dangerText } from "../../theme/material"
import { useTheme } from "../../theme/ThemeProvider"
import { FieldSuccessLineContext } from "./FieldSuccess"

export type FieldNoteProps = {
  /** What the line says: a note on how the content stands (`"4/6 photos added"`), or a FieldSuccess for its result. */
  children?: ReactNode
  /** The note is an error: the error color, announced as it appears. */
  error?: boolean
  /** At the line's end, on its first line, the words wrapping before it: a count (`"3/10"`), as List's `footerAction`. */
  action?: ReactNode
  /** The line's sides are the caller's (a step's text line); `style` sets them. */
  style?: StyleProp<ViewStyle>
  nativeID?: string
  testID?: string
}

/**
 * A line under content that is not a field or a list's rows (a grid of photos, a section of chips), as List draws its
 * footer: iOS 13/16 in the secondary label 8 under the content (`--field-group-footer-*`), Android 14/18, 11 under it. A
 * FieldSuccess child is the content's result, in the note's type and line (its check and color its own, the line's
 * height kept), `error` its error, and `action` a count at the line's end.
 */
export function FieldNote({ children, error = false, action, style, nativeID, testID }: FieldNoteProps) {
  const theme = useTheme()
  const type = theme.isAndroid
    ? { fontSize: 14, lineHeight: 18 }
    : { fontSize: theme.length("--field-group-footer-font-size", 13), lineHeight: theme.length("--field-group-footer-line-height", 16) }
  const top = theme.isAndroid ? 11 : cssBox(theme, "--field-group-footer-padding", [8, 20, 6, 20]).top
  const danger = theme.isAndroid
    ? dangerText(theme)
    : theme.color("--field-error-color", theme.color("--color-text-danger-outline", theme.color("--color-text-danger")))
  return (
    <FieldSuccessLineContext.Provider value={type}>
      <FooterLine
        said={children}
        error={error}
        action={action}
        type={type}
        color={error ? danger : theme.isAndroid ? androidGray(theme, "footer") : theme.colors.labelSecondary}
        actionColor={theme.isAndroid ? androidGray(theme, "footer") : theme.colors.labelSecondary}
        style={[{ paddingTop: top }, style]}
        nativeID={nativeID}
        testID={testID}
      />
    </FieldSuccessLineContext.Provider>
  )
}
