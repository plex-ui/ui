import { createIcon } from "./createIcon"

/**
 * The few Material glyphs the Android look draws where Plex's own icons would read as iOS or at the wrong size
 * (Material Symbols Outlined at weight 400, or the strokes Compose material3 draws itself). Not exported from the
 * package: they belong to the components' Android look, not to the icon sets.
 */

/** `arrow_drop_down`: a sharp 10x5 triangle in a 24dp box (Compose `ExposedDropdownMenuDefaults.TrailingIcon`). */
export const MaterialArrowDropDown = createIcon("MaterialArrowDropDown", "0 0 24 24", [["path", { d: "M7 10l5 5 5-5z", fill: 0 }]])

/**
 * Material Components' `mtrl_ic_cancel`: a solid circle with the X cut out, 24dp, the clear-text end icon of a text
 * field (TextInputLayout END_ICON_CLEAR_TEXT), tinted onSurfaceVariant.
 */
export const MaterialCancelFilled = createIcon("MaterialCancelFilled", "0 0 24 24", [
  [
    "path",
    {
      d: "M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z",
      fill: 0,
    },
  ],
])

/** `cancel`: a ring with an X (Material Symbols Outlined). */
export const MaterialCancel = createIcon("MaterialCancel", "0 -960 960 960", [
  [
    "path",
    {
      d: "m336-280 144-144 144 144 56-56-144-144 144-144-56-56-144 144-144-144-56 56 144 144-144 144 56 56Zm144 200q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z",
      fill: 0,
    },
  ],
])

/** `close`: a 14dp X of 2dp strokes in a 24dp box (`Icons.Filled.Close`, the snackbar's dismiss action, an app bar's close). */
/**
 * Telegram's search glyph (`outline_search_1_24`), its search field's magnifier: about 14 drawn in a 24 frame, a 1.5
 * stroke with round ends.
 */
export const TelegramSearch = createIcon("TelegramSearch", "0 0 24 24", [["path", { d: "M15.75 10.75a5 5 0 1 1-10 0a5 5 0 1 1 10 0ZM14.29 14.29L18.4 18.4", fill: "none", stroke: 0, strokeWidth: 1.5, strokeLinecap: "round" }]])

/**
 * Telegram's search clear (CloseProgressDrawable2): a cross of two 2dp lines with round caps in a 24 box, each arm 8
 * from the middle at 45° (about 11.3 across).
 */
export const TelegramSearchClear = createIcon("TelegramSearchClear", "0 0 24 24", [["path", { d: "M6.34 6.34L17.66 17.66M17.66 6.34L6.34 17.66", fill: "none", stroke: 0, strokeWidth: 2, strokeLinecap: "round" }]])

/** Telegram's `msg_close`: a cross of two 2dp lines with round caps, 14 across in a 24 box (DialogsHintCell's close). */
export const TelegramClose = createIcon("TelegramClose", "0 0 24 24", [["path", { d: "M5 5L19 19M19 5L5 19", fill: "none", stroke: 0, strokeWidth: 2, strokeLinecap: "round" }]])

export const MaterialClose = createIcon("MaterialClose", "0 -960 960 960", [["path", { d: "m256-200-56-56 224-224-224-224 56-56 224 224 224-224 56 56-224 224 224 224-56 56-224-224-224 224Z", fill: 0 }]])

/**
 * The checkbox's mark as Compose draws it in an 18dp box (`drawCheck` with the checkbox styling fix, which sizes the
 * box by CheckboxTokens.ContainerSize): from (.25, .5) through (.4, .65) to (.75, .3), a 2dp stroke with square caps.
 */
export const MaterialCheck = createIcon("MaterialCheck", "0 0 18 18", [["path", { d: "M4.5 9L7.2 11.7L13.5 5.4", fill: "none", stroke: 0, strokeWidth: 2, strokeLinecap: "square" }]])

/** The indeterminate mark: the check's ends gravitated to the middle line. */
export const MaterialDash = createIcon("MaterialDash", "0 0 18 18", [["path", { d: "M4.5 9H13.5", fill: "none", stroke: 0, strokeWidth: 2, strokeLinecap: "square" }]])

/** `check`: the Material Symbol a switch's thumb shows on (SettingsLib's `settingslib_expressive_switch_thumb_icon`). */
export const MaterialCheckSymbol = createIcon("MaterialCheckSymbol", "0 -960 960 960", [["path", { d: "M382-240 154-468l57-57 171 171 367-367 57 57-424 424Z", fill: 0 }]])

/**
 * `arrow_back`: the up arrow of an app bar (`Icons.AutoMirrored.Filled.ArrowBack`, AppCompat's
 * `abc_ic_ab_back_material` that Settings' toolbar shows); it is mirrored right to left.
 */
export const MaterialArrowBack = createIcon("MaterialArrowBack", "0 0 24 24", [["path", { d: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z", fill: 0 }]])

/** Material Symbols' chevron_left and chevron_right (24, the outlined weight 400): a month's arrows in the date picker. */
export const MaterialChevronLeft = createIcon("MaterialChevronLeft", "0 -960 960 960", [["path", { d: "M560-240 320-480l240-240 56 56-184 184 184 184-56 56Z", fill: 0 }]])
export const MaterialChevronRight = createIcon("MaterialChevronRight", "0 -960 960 960", [["path", { d: "M504-480 320-664l56-56 240 240-240 240-56-56 184-184Z", fill: 0 }]])

/** Material Symbols' expand_more (24, the outlined weight 400): the end of an expanding list item, a half turn open. */
export const MaterialExpandMore = createIcon("MaterialExpandMore", "0 -960 960 960", [["path", { d: "M480-345 240-585l56-56 184 184 184-184 56 56-240 240Z", fill: 0 }]])

/** Material Symbols' calendar_today and schedule (24, outlined weight 400): the trailing icons of a date and a time field. */
export const MaterialCalendarToday = createIcon("MaterialCalendarToday", "0 -960 960 960", [
  ["path", { d: "M200-80q-33 0-56.5-23.5T120-160v-560q0-33 23.5-56.5T200-800h40v-80h80v80h320v-80h80v80h40q33 0 56.5 23.5T840-720v560q0 33-23.5 56.5T760-80H200Zm0-80h560v-400H200v400Zm0-480h560v-80H200v80Zm0 0v-80 80Z", fill: 0 }],
])
export const MaterialSchedule = createIcon("MaterialSchedule", "0 -960 960 960", [
  [
    "path",
    {
      d: "m612-292 56-56-148-148v-184h-80v216l172 172ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-400Zm0 320q133 0 226.5-93.5T800-480q0-133-93.5-226.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160Z",
      fill: 0,
    },
  ],
])

/** `send`, filled: Google Messages' send button (Material Icons, a 24dp box). */
export const MaterialSend = createIcon("MaterialSend", "0 0 24 24", [["path", { d: "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z", fill: 0 }]])

/**
 * `notifications_active` (Material Symbols Rounded, filled): the notifications group's icon in Android 17's permission
 * prompt (Dialog's `permission="notifications"`).
 */
export const MaterialNotificationsActive = createIcon("MaterialNotificationsActive", "0 -960 960 960", [["path", { d: "M200-200q-17 0-28.5-11.5T160-240q0-17 11.5-28.5T200-280h40v-280q0-83 50-147.5T420-792v-28q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v28q80 20 130 84.5T720-560v280h40q17 0 28.5 11.5T800-240q0 17-11.5 28.5T760-200H200ZM480-80q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM120-560q-17 0-28.5-13T82-603q8-75 42-139.5T211-855q13-11 29.5-10t26.5 15q10 14 8 30t-15 28q-39 37-64 86t-33 106q-2 17-14 28.5T120-560Zm720 0q-17 0-29-11.5T797-600q-8-57-33-106t-64-86q-13-12-15-28t8-30q10-14 26.5-15t29.5 10q53 48 87 112.5T878-603q2 17-9.5 30T840-560Z", fill: 0 }]])

/**
 * `location_on` (Material Symbols Rounded, outlined): the location group's icon in Android 16's permission prompt, a
 * pin's 2dp outline round its dot (the owner's: as a Pixel draws it).
 */
export const MaterialLocationOnOutlined = createIcon("MaterialLocationOnOutlined", "0 -960 960 960", [
  [
    "path",
    {
      d: "M480-480q33 0 56.5-23.5T560-560q0-33-23.5-56.5T480-640q-33 0-56.5 23.5T400-560q0 33 23.5 56.5T480-480ZM480-186q122-112 181-203.5T720-552q0-109-69.5-178.5T480-800q-101 0-170.5 69.5T240-552q0 71 59 162.5T480-186ZM480-107q-14 0-28-5t-25-15q-65-60-115-117t-83.5-110.5q-33.5-53.5-51-103T160-552q0-150 96.5-239T480-880q127 0 223.5 89T800-552q0 45-17.5 94.5t-51 103Q698-301 648-244T533-127q-11 10-25 15t-28 5Z",
      fillRule: "evenodd",
      fill: 0,
    },
  ],
])

/** `location_on` (Material Symbols Rounded, filled): the location group's icon in Android 17's permission prompt. */
export const MaterialLocationOn = createIcon("MaterialLocationOn", "0 -960 960 960", [["path", { d: "M480-107q-14 0-28-5t-25-15q-65-60-115-117t-83.5-110.5q-33.5-53.5-51-103T160-552q0-150 96.5-239T480-880q127 0 223.5 89T800-552q0 45-17.5 94.5t-51 103Q698-301 648-244T533-127q-11 10-25 15t-28 5Zm0-373q33 0 56.5-23.5T560-560q0-33-23.5-56.5T480-640q-33 0-56.5 23.5T400-560q0 33 23.5 56.5T480-480Z", fill: 0 }]])
/** `photo_camera` (Material Symbols Rounded, filled): the camera group's icon in Android 17's permission prompt. */
export const MaterialPhotoCamera = createIcon("MaterialPhotoCamera", "0 -960 960 960", [["path", { d: "M480-260q75 0 127.5-52.5T660-440q0-75-52.5-127.5T480-620q-75 0-127.5 52.5T300-440q0 75 52.5 127.5T480-260Zm0-80q-42 0-71-29t-29-71q0-42 29-71t71-29q42 0 71 29t29 71q0 42-29 71t-71 29ZM160-120q-33 0-56.5-23.5T80-200v-480q0-33 23.5-56.5T160-760h126l50-54q11-12 26.5-19t32.5-7h170q17 0 32.5 7t26.5 19l50 54h126q33 0 56.5 23.5T880-680v480q0 33-23.5 56.5T800-120H160Z", fill: 0 }]])
