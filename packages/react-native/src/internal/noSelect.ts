import { Platform } from "react-native"

/**
 * No text selection on the web. react-native-web hands an inline style to the page as it is, unprefixed, and Safari
 * (on iOS as well) reads only `-webkit-user-select`: without it a long press there selected a control's or a
 * message's words. So both are set.
 */
export const NO_SELECT = Platform.OS === "web" ? ({ userSelect: "none", WebkitUserSelect: "none" } as object) : null

/**
 * A touch and hold that opens the kit's own menu on the web: no text selection and no callout of Safari's (Copy, Look
 * Up, an image's Save).
 */
export const NO_HOLD = Platform.OS === "web" ? ({ userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" } as object) : null
