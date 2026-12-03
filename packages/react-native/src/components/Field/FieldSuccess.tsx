import { isValidElement, type ReactElement, type ReactNode } from "react"
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import CheckCircle from "../../icons/plex/CheckCircle"
import { useTheme } from "../../theme/ThemeProvider"
import { Text } from "../Text/Text"

export type FieldSuccessProps = {
  children: ReactNode
  /** A decorative circled check before the message on both platforms. @default true */
  icon?: boolean
  nativeID?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A field's successful result, such as a verified email, in the success color with a circled check. Use as a
 * Field's or TextField's description. It does not mark the control invalid or announce itself as an error.
 *
 * The text is 15/20 on iOS, 14/18 on Android, with a 16pt icon and a 4pt gap. A brand can set
 * `--field-success-color`, `--field-success-font-size`, `--field-success-line-height`,
 * `--field-success-icon-size` and `--field-success-icon-gap`.
 */
export function FieldSuccess({ children, icon = true, nativeID, style, testID }: FieldSuccessProps) {
  const theme = useTheme()
  const color = theme.color("--field-success-color", theme.colors.textSuccess)
  const fontSize = theme.length("--field-success-font-size", theme.isAndroid ? 14 : 15)
  const lineHeight = theme.length("--field-success-line-height", theme.isAndroid ? 18 : 20)
  const iconSize = theme.length("--field-success-icon-size", 16)
  const gap = theme.length("--field-success-icon-gap", 4)
  return (
    <View nativeID={nativeID} testID={testID} style={[styles.success, { gap }, style]}>
      {icon ? <CheckCircle size={iconSize} color={color} style={{ marginTop: (lineHeight - iconSize) / 2 }} /> : null}
      <Text weight="regular" color={color} style={[styles.message, { fontSize, lineHeight }]}>
        {children}
      </Text>
    </View>
  )
}
FieldSuccess.displayName = "FieldSuccess"

/** A field description with its own layout, rendered directly rather than inside the description's Text. */
export function isFieldSuccess(node: ReactNode): node is ReactElement<FieldSuccessProps> {
  return isValidElement<FieldSuccessProps>(node) && node.type === FieldSuccess
}

const styles = StyleSheet.create({
  success: { flexDirection: "row", alignItems: "flex-start" },
  message: { flexShrink: 1, minWidth: 0 },
})
