import { createContext } from "react"
import { View, type StyleProp, type ViewStyle } from "react-native"
import { isFieldSuccess } from "../components/Field/FieldSuccess"
import { Text, type TextProps } from "../components/Text/Text"

/** A Field row links its control to the description or error rendered by List. */
export const FieldRowDescriptionContext = createContext<{ descriptionId?: string; errorId?: string } | null>(null)

/** Keep inline descriptions in Text, and let a status own its typography and row layout. */
export function FieldDescription({ children, containerStyle, ...text }: TextProps & { containerStyle?: StyleProp<ViewStyle> }) {
  if (isFieldSuccess(children)) {
    return <View nativeID={text.nativeID} style={containerStyle}>{children}</View>
  }
  return <Text {...text}>{children}</Text>
}
