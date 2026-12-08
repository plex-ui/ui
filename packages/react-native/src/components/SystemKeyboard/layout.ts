/**
 * The system keyboard's keys, as iOS 26 and Gboard (Android 16) lay them out on a phone in portrait. Measured from the
 * iOS 26.2 simulator (iPhone 17 Pro, 402pt) and a Pixel 9 emulator with the Play image (411.43dp, Gboard): margins and
 * gaps stay put as the width changes and the keys take the rest, as the native keyboards do. Heights do not change with
 * the width. Every frame is in points from the keyboard's top-left corner.
 */

export type KeyboardPlatform = "ios" | "android"

/** The field's kind of input: what the keyboard offers for it */
export type KeyboardKind = "text" | "email" | "url" | "search" | "number" | "decimal" | "phone" | "password"

/** The return key: the field's `enterKeyHint` (React Native's `returnKeyType`) */
export type KeyboardReturnKey = "default" | "go" | "search" | "send" | "next" | "done" | "join" | "route" | "previous"

export type KeyRole =
  | "letter"
  | "shift"
  | "delete"
  | "layout"
  | "emoji"
  | "space"
  | "return"
  | "symbol"
  | "digit"
  | "label"
  | "globe"
  | "mic"
  | "hide"
  | "tool"
  | "suggestion"
  | "autofill"
  | "code"
  | "divider"

/** `key`: a key's own fill; `mod`: a function key's (Gboard); `accent`: the tinted return key; `none`: no fill */
export type KeyFill = "key" | "mod" | "accent" | "none"

export type KeySpec = {
  id: string
  role: KeyRole
  x: number
  y: number
  w: number
  h: number
  fill: KeyFill
  radius: number
  /** The key's words: a letter, "123", a digit */
  label?: string
  /** The letters under a phone pad's digit (ABC); on Gboard's phone pad beside it, "" for none, "+" by its 0 */
  sub?: string
  /** Gboard's small digit at the top row's corner */
  hint?: string
  /** A named glyph the renderer draws (shift, delete, return-search…) */
  icon?: string
  /** How far the label stands below the key's middle, in points: iOS sets its symbols off it (`@` and `.` high) */
  nudge?: number
  /** A code's source over it ("From Messages"), on iOS's bar */
  source?: string
  /** The label's size where its keyboard sets it apart (Gboard's number pad: its comma and period larger) */
  size?: number
  /** A tool Gboard cannot offer here, drawn dimmed */
  dim?: boolean
  /** iOS's space bar: the keyboard's language, its code in the key's corner (FR, DE, EN) */
  corner?: string
}

export type KeyboardLayout = {
  platform: KeyboardPlatform
  /** From the keyboard's top to the screen's bottom edge, the home indicator's or the navigation bar's area included */
  height: number
  /** The navigation bar under Gboard (0 on iOS): the keyboard inset Android reports leaves it out */
  navigationBar: number
  /** The top corners' radius (iOS 26's glass panel) */
  radius: number
  keys: KeySpec[]
}

export type KeyboardLayoutOptions = {
  platform: KeyboardPlatform
  kind: KeyboardKind
  returnKey?: KeyboardReturnKey
  /** The screen's width */
  width: number
  /** Capitals: the field starts a sentence with an auto-capitalizing field; `"lock"` is Caps Lock (shift pressed twice) */
  caps?: boolean | "lock"
  /** The field has autocorrection: iOS fills the suggestion bar */
  autocorrect?: boolean
  /** The field takes several lines: its default return key is a new line (Android's single-line default is Done) */
  multiline?: boolean
  /**
   * A one-time code the bar over the keys offers, the field asking for one: iOS's QuickType bar, "From Messages" over
   * the code across it; Gboard's strip, the code in its middle. A pad that has no bar takes one over its keys.
   */
  code?: string
  /**
   * The phone's language, a BCP 47 tag: the letters its keyboard lays out (French AZERTY, German QWERTZ, Spanish Ñ,
   * Portuguese and English QWERTY), and on iOS its code in the space bar's corner. @default "en"
   */
  language?: string
}

/**
 * Each language's letter rows, as the iOS 26.2 simulator and Gboard (Android 16, Pixel 9 emulator) lay them out on a
 * phone with that keyboard: a row of ten keys stands as wide as the top row, of nine half a key in, and the third row's
 * letters between shift and delete. French (France) is AZERTY, its M ending the second row; Gboard adds an apostrophe
 * after its N. French (Canada) is QWERTY, iOS ending its second row with the acute accent; French (Switzerland) is QWERTZ,
 * iOS with the acute accent, Gboard's Suisse with È, É and À in rows of eleven. German is QWERTZ, its umlauts under
 * their vowels' long press; Spanish ends the second row with Ñ; Portuguese is English's QWERTY, its accents under a
 * long press. Any other language takes English's.
 */
type Letters = { rows: [string[], string[], string[]]; code: string }

const split = (...rows: string[]) => rows.map((row) => Array.from(row)) as Letters["rows"]
const QWERTY = split("qwertyuiop", "asdfghjkl", "zxcvbnm")
const QWERTZ = split("qwertzuiop", "asdfghjkl", "yxcvbnm")

export function keyboardLetters(platform: KeyboardPlatform, language = "en"): Letters {
  const [base = "en", ...subtags] = language.toLowerCase().split(/[-_]/)
  // The region stands before any extension or private use (a singleton: `fr-u-ca-gregory` is French with a calendar,
  // not Canada's), after the language and its script
  let region: string | undefined
  for (const tag of subtags) {
    if (tag.length === 1) break
    if (/^[a-z]{2}$|^\d{3}$/.test(tag)) {
      region = tag
      break
    }
  }
  const code = base.toUpperCase()
  const android = platform === "android"
  switch (base) {
    case "fr":
      if (region === "ca") return { rows: android ? QWERTY : split("qwertyuiop", "asdfghjkl´", "zxcvbnm"), code }
      if (region === "ch") return { rows: android ? split("qwertzuiopè", "asdfghjkléà", "yxcvbnm") : split("qwertzuiop", "asdfghjkl´", "yxcvbnm"), code }
      return { rows: split("azertyuiop", "qsdfghjklm", android ? "wxcvbn'" : "wxcvbn"), code }
    case "de":
      return { rows: QWERTZ, code }
    case "es":
      return { rows: split("qwertyuiop", "asdfghjklñ", "zxcvbnm"), code }
    case "pt":
      return { rows: QWERTY, code }
    default:
      return { rows: QWERTY, code: "EN" }
  }
}

/** Where a row of `count` keys starts, as wide as the top row's ten or half a key in for nine */
const rowStart = (count: number, side: number, pitch: number) => (count >= 10 ? side : side + pitch / 2)
const PAD_LETTERS = ["", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"]

/** The return keys iOS 26 tints and the glyph each draws; the others stay a plain key */
const IOS_RETURN: Record<KeyboardReturnKey, { icon: string; accent: boolean }> = {
  default: { icon: "return", accent: false },
  next: { icon: "next", accent: false },
  previous: { icon: "return", accent: false },
  go: { icon: "go", accent: true },
  join: { icon: "go", accent: true },
  route: { icon: "go", accent: true },
  search: { icon: "search", accent: true },
  send: { icon: "send", accent: true },
  done: { icon: "done", accent: true },
}

const ANDROID_RETURN: Record<KeyboardReturnKey, string> = {
  default: "return",
  previous: "return",
  next: "next",
  go: "go",
  join: "go",
  route: "go",
  search: "search",
  send: "send",
  done: "done",
}

const round = (value: number) => Math.round(value * 100) / 100

function key(spec: KeySpec): KeySpec {
  return { ...spec, x: round(spec.x), y: round(spec.y), w: round(spec.w), h: round(spec.h) }
}

// iOS 26: 6.5 at the sides, 6 between keys, rows of 43 every 54 under the 52 of the suggestion bar
const IOS = { side: 6.5, gap: 6, rowTop: 52, rowPitch: 54, rowHeight: 43, radius: 8.5, height: 335, panel: 30 }
// iOS 26's phone pad: three keys of 48 every 54 from 24, as wide as the simulator's and as far from both edges (the
// simulator sets them 1.67 from the left edge and 7.33 from the right; the pad stands in the middle here)
const IOS_PAD = { left: 4.5, right: 4.5, gap: 6, rowTop: 24, rowPitch: 54, rowHeight: 48, radius: 9.5, height: 308 }
// Gboard: 4.57 at the sides, 5.33 between keys, rows of 47.24 every 59.05 under its 48 of tools; the navigation bar's 24
const GBOARD = { side: 4.57, gap: 5.33, rowTop: 52.19, rowPitch: 59.05, rowHeight: 47.24, radius: 6, height: 336.38, nav: 24 }
// Gboard's number pad: four capsules of 53.33 every 59.05 from 8
const GBOARD_PAD = { side: 4.19, gap: 4.57, rowTop: 8, rowPitch: 59.05, rowHeight: 53.33, height: 292.19 }

/** The shift key's glyph: outlined, filled for the next capital, filled over a bar for Caps Lock */
function shiftGlyph(caps: KeyboardLayoutOptions["caps"]) {
  return caps === "lock" ? "shift-lock" : caps ? "shift-on" : "shift"
}

// The symbols' offsets from their keys' middle, measured on the iOS 26.2 simulator
const AT_NUDGE = -3.1
const DOT_NUDGE = -3.3
const URL_DOT_NUDGE = 1
const SLASH_NUDGE = -2.2
const COM_NUDGE = -3
const PAD_DOT_NUDGE = -1
// Gboard's period a dp lower than its comma; its navigation bar's chevron 23.8 over the screen's bottom edge (the bar
// stands 48 tall under a keyboard)
const GBOARD_DOT_NUDGE = 0.7
const HIDE_RISE = 24.1
const HIDE_X = 43.05
const GBOARD_PAD_SYMBOL = { size: 30, nudge: -0.6 }

/** iOS's QuickType bar offering a code from the messages: one cell across the bar, the source over the code */
function iosCode(code: string, width: number): KeySpec {
  return key({ id: "code", role: "code", x: 0, y: 3, w: width, h: 44, fill: "none", radius: 0, label: code, source: "From Messages" })
}

/** Gboard's strip offering a code from the messages: the code in its middle third */
function gboardCode(code: string, width: number): KeySpec {
  return key({ id: "code", role: "code", x: width / 3, y: 4, w: width / 3, h: 40, fill: "none", radius: 0, label: code })
}

/** A pad's keys moved down under a bar of `bar` that a code brings: the bar's own height on top of the pad's */
function underBar(layout: KeyboardLayout, bar: number, code: KeySpec): KeyboardLayout {
  const keys = layout.keys.map((spec) => ({ ...spec, y: spec.y + bar }))
  return { ...layout, height: layout.height + bar, keys: [code, ...keys] }
}

// iOS's pad under the QuickType bar a code brings, the text keyboard's 44 over the pad's own 24
const IOS_PAD_BAR = 44
// Gboard's pad under the strip a code brings: the text keyboard's rows stand 52.19 down, the pad's 8
const GBOARD_PAD_BAR = 44.19

function iosText({ kind, returnKey = "default", width, caps, autocorrect, language, code: offered }: KeyboardLayoutOptions): KeyboardLayout {
  const { side, gap, rowTop, rowPitch, rowHeight: h, radius } = IOS
  const k = (width - 2 * side - 9 * gap) / 10
  const scale = k / 33.5
  const keys: KeySpec[] = []
  const y = (row: number) => rowTop + row * rowPitch
  const letter = (char: string, x: number, row: number) =>
    keys.push(key({ id: `key-${char}`, role: "letter", x, y: y(row), w: k, h, fill: "key", radius, label: caps ? char.toUpperCase() : char }))
  const { rows, code } = keyboardLetters("ios", language)
  rows[0].forEach((char, i) => letter(char, side + i * (k + gap), 0))
  rows[1].forEach((char, i) => letter(char, rowStart(rows[1].length, side, k + gap) + i * (k + gap), 1))
  // The third row's letters stand in the middle, six of AZERTY's as seven of QWERTY's
  const third = rows[2].length * k + (rows[2].length - 1) * gap
  rows[2].forEach((char, i) => letter(char, (width - third) / 2 + i * (k + gap), 2))
  const shift = 45.5 * scale
  keys.push(key({ id: "shift", role: "shift", x: side, y: y(2), w: shift, h, fill: "key", radius, icon: shiftGlyph(caps) }))
  keys.push(key({ id: "delete", role: "delete", x: width - side - shift, y: y(2), w: shift, h, fill: "key", radius, icon: "delete" }))
  // The bottom row: 123 and emoji, the space, the field's keys, return
  const small = 43.33 * scale
  const search = kind === "search"
  const back = IOS_RETURN[search && returnKey === "default" ? "go" : returnKey]
  const returnWidth = (search ? 63 : 93) * scale
  const returnX = width - side - returnWidth
  // A password field brings no emoji: its 123 takes the emoji's place too
  const password = kind === "password"
  keys.push(key({ id: "layout", role: "layout", x: side, y: y(3), w: password ? 2 * small + gap : small, h, fill: "key", radius, label: "123" }))
  if (!password) keys.push(key({ id: "emoji", role: "emoji", x: side + small + gap, y: y(3), w: small, h, fill: "key", radius, icon: "emoji" }))
  const spaceX = side + 2 * (small + gap)
  const spaceEnd = returnX - gap
  // The symbols stand off the key's middle as iOS sets them (the simulator's keys): the address's `@` and `.` high, the
  // URL's row lower
  const extras: Array<{ id: string; label: string; w: number; nudge: number }> =
    kind === "email"
      ? [{ id: "at", label: "@", w: small, nudge: AT_NUDGE }, { id: "dot", label: ".", w: small, nudge: DOT_NUDGE }]
      : kind === "url"
        ? (() => {
            const each = (spaceEnd - spaceX - 2 * gap) / 3
            return [{ id: "dot", label: ".", w: each, nudge: URL_DOT_NUDGE }, { id: "slash", label: "/", w: each, nudge: SLASH_NUDGE }, { id: "com", label: ".com", w: each, nudge: COM_NUDGE }]
          })()
        : search
          ? [{ id: "dot", label: ".", w: k, nudge: DOT_NUDGE }]
          : []
  const extrasWidth = extras.reduce((sum, extra) => sum + extra.w + gap, 0)
  // The space bar names the keyboard's language in its corner, as iOS 26 does on a phone with more than one keyboard
  // (the globe under the keys)
  if (kind !== "url") keys.push(key({ id: "space", role: "space", x: spaceX, y: y(3), w: spaceEnd - spaceX - extrasWidth, h, fill: "key", radius, corner: code }))
  let at = kind === "url" ? spaceX : spaceEnd - extrasWidth + gap
  for (const extra of extras) {
    keys.push(key({ id: `key-${extra.id}`, role: "symbol", x: at, y: y(3), w: extra.w, h, fill: "key", radius, label: extra.label, nudge: extra.nudge }))
    at += extra.w + gap
  }
  keys.push(key({ id: "return", role: "return", x: returnX, y: y(3), w: returnWidth, h, fill: back.accent ? "accent" : "key", radius, icon: back.icon }))
  // Under the keys: the globe and the microphone, 42.67 from each side; an address on the web and a password take no
  // dictation, so no microphone
  keys.push(key({ id: "globe", role: "globe", x: 42.67 - 16, y: 295 - 16, w: 32, h: 32, fill: "none", radius: 0, icon: "globe" }))
  if (kind !== "url" && !password) keys.push(key({ id: "mic", role: "mic", x: width - 42.67 - 16, y: 295 - 16, w: 32, h: 32, fill: "none", radius: 0, icon: "mic" }))
  if (offered) {
    keys.push(iosCode(offered, width))
    return { platform: "ios", height: IOS.height, navigationBar: 0, radius: IOS.panel, keys }
  }
  if (password) {
    // A password's bar offers the saved passwords: one cell between two dividers 30.33 in from the sides
    const inset = 30.33
    keys.push(key({ id: "autofill", role: "autofill", x: inset, y: 6, w: width - 2 * inset, h: 38, fill: "none", radius: 0, label: "Passwords" }))
    for (const [i, x] of [inset, width - inset].entries()) keys.push(key({ id: `divider-${i + 1}`, role: "divider", x: x - 0.5, y: 12.5, w: 1, h: 25, fill: "none", radius: 0 }))
    return { platform: "ios", height: IOS.height, navigationBar: 0, radius: IOS.panel, keys }
  }
  // The suggestion bar: three cells over the keys, the first words of an empty field when it corrects
  const cell = width / 3
  // An address's bar spells I'm with a straight apostrophe, as it types it
  const words = autocorrect === false ? ["", "", ""] : ["I", "The", kind === "email" || kind === "url" ? "I'm" : "I’m"]
  words.forEach((word, i) => keys.push(key({ id: `suggestion-${i}`, role: "suggestion", x: i * cell, y: 6, w: cell, h: 38, fill: "none", radius: 0, label: word })))
  for (const i of [1, 2]) keys.push(key({ id: `divider-${i}`, role: "divider", x: i * cell - 0.5, y: 12.5, w: 1, h: 25, fill: "none", radius: 0 }))
  return { platform: "ios", height: IOS.height, navigationBar: 0, radius: IOS.panel, keys }
}

function iosPad({ kind, width }: KeyboardLayoutOptions): KeyboardLayout {
  const { left, right, gap, rowTop, rowPitch, rowHeight: h, radius } = IOS_PAD
  const w = (width - left - right - 2 * gap) / 3
  const keys: KeySpec[] = []
  const at = (column: number, row: number) => ({ x: left + column * (w + gap), y: rowTop + row * rowPitch })
  for (let digit = 1; digit <= 9; digit++) {
    const { x, y } = at((digit - 1) % 3, Math.floor((digit - 1) / 3))
    keys.push(key({ id: `key-${digit}`, role: "digit", x, y, w, h, fill: "key", radius, label: String(digit), sub: PAD_LETTERS[digit - 1] }))
  }
  const corner = kind === "decimal" ? "." : kind === "phone" ? "+*#" : ""
  if (corner) keys.push(key({ id: "corner", role: "label", ...at(0, 3), w, h, fill: "none", radius, label: corner, nudge: corner === "." ? PAD_DOT_NUDGE : 0 }))
  keys.push(key({ id: "key-0", role: "digit", ...at(1, 3), w, h, fill: "key", radius, label: "0" }))
  keys.push(key({ id: "delete", role: "delete", ...at(2, 3), w, h, fill: "none", radius, icon: "delete-pad" }))
  return { platform: "ios", height: IOS_PAD.height, navigationBar: 0, radius: IOS.panel, keys }
}

function gboardText({ kind, returnKey = "default", width, caps, language, code }: KeyboardLayoutOptions): KeyboardLayout {
  const { side, gap, rowTop, rowPitch, rowHeight: h, radius } = GBOARD
  const k = (width - 2 * side - 9 * gap) / 10
  const scale = k / 35.43
  const keys: KeySpec[] = []
  const y = (row: number) => rowTop + row * rowPitch
  const letter = (char: string, x: number, row: number, hint?: string) =>
    keys.push(key({ id: `key-${char}`, role: "letter", x, y: y(row), w: k, h, fill: "key", radius, label: caps ? char.toUpperCase() : char, hint }))
  const password = kind === "password"
  const { rows } = keyboardLetters("android", language)
  // Rows of eleven (Suisse) take narrower keys, a side's width apart
  const eleven = (row: string[], index: number, hints: boolean) => {
    const narrow = (width - 12 * side) / 11
    row.forEach((char, i) =>
      keys.push(key({ id: `key-${char}`, role: "letter", x: side + i * (narrow + side), y: y(index), w: narrow, h, fill: "key", radius, label: caps ? char.toUpperCase() : char, hint: hints && i < 10 ? String((i + 1) % 10) : undefined })),
    )
  }
  if (rows[0].length > 10) eleven(rows[0], 0, !password)
  else rows[0].forEach((char, i) => letter(char, side + i * (k + gap), 0, password ? undefined : String((i + 1) % 10)))
  if (rows[1].length > 10) eleven(rows[1], 1, false)
  else rows[1].forEach((char, i) => letter(char, rowStart(rows[1].length, side, k + gap) + i * (k + gap), 1))
  const wide = 55.62 * scale
  if (rows[0].length > 10) {
    // Under rows of eleven the third row's keys stand a side apart too: its seven letters 36.08 of the 365.73 the gaps
    // leave on the emulator, shift and delete the rest
    const room = width - 10 * side
    const third = (room * 36.08) / 365.73
    const ends = (room - 7 * third) / 2
    rows[2].forEach((char, i) =>
      keys.push(key({ id: `key-${char}`, role: "letter", x: side + ends + side + i * (third + side), y: y(2), w: third, h, fill: "key", radius, label: caps ? char.toUpperCase() : char })),
    )
    keys.push(key({ id: "shift", role: "shift", x: side, y: y(2), w: ends, h, fill: "mod", radius, icon: shiftGlyph(caps) }))
    keys.push(key({ id: "delete", role: "delete", x: width - side - ends, y: y(2), w: ends, h, fill: "mod", radius, icon: "delete" }))
  } else {
    rows[2].forEach((char, i) => letter(char, side + wide + gap + i * (k + gap), 2))
    keys.push(key({ id: "shift", role: "shift", x: side, y: y(2), w: wide, h, fill: "mod", radius, icon: shiftGlyph(caps) }))
    keys.push(key({ id: "delete", role: "delete", x: width - side - wide, y: y(2), w: wide, h, fill: "mod", radius, icon: "delete" }))
  }
  // ?123, the field's symbol, emoji (not for a password), the space, the period, return
  keys.push(key({ id: "layout", role: "layout", x: side, y: y(3), w: wide, h, fill: "mod", radius: h / 2, label: "?123" }))
  let x = side + wide + gap
  const symbol = kind === "email" ? "@" : kind === "url" ? "/" : ","
  keys.push(key({ id: "key-symbol", role: "symbol", x, y: y(3), w: k, h, fill: "mod", radius, label: symbol }))
  x += k + gap
  if (!password) {
    keys.push(key({ id: "emoji", role: "emoji", x, y: y(3), w: k, h, fill: "key", radius, icon: "emoji" }))
    x += k + gap
  }
  const returnX = width - side - wide
  const dotX = returnX - gap - k
  keys.push(key({ id: "space", role: "space", x, y: y(3), w: dotX - gap - x, h, fill: "key", radius }))
  keys.push(key({ id: "key-dot", role: "symbol", x: dotX, y: y(3), w: k, h, fill: "mod", radius, label: ".", nudge: GBOARD_DOT_NUDGE }))
  keys.push(key({ id: "return", role: "return", x: returnX, y: y(3), w: wide, h, fill: "mod", radius: h / 2, icon: ANDROID_RETURN[returnKey] }))
  // Over the keys: Gboard's tools, a code it offers, or a row of digits over a password's keys
  const pitch = (width - 2 * 22.7) / 6
  if (code) keys.push(gboardCode(code, width))
  else if (password) {
    Array.from("1234567890").forEach((digit, i) =>
      keys.push(key({ id: `top-${digit}`, role: "label", x: side + i * (k + gap), y: 4, w: k, h: 40, fill: "none", radius: 0, label: digit })),
    )
  } else {
    // Stickers and GIFs dimmed (a plain field takes neither); the microphone on a disc of a key's fill, dimmed with none
    // for an address, which takes no dictation
    const email = kind === "email"
    ;["apps", "sticker", "gif", "clipboard", "settings", "palette", "mic"].forEach((tool, i) => {
      const mic = tool === "mic"
      const dim = tool === "sticker" || tool === "gif" || (mic && email)
      keys.push(key({ id: `tool-${tool}`, role: "tool", x: 22.7 + i * pitch - 17, y: 21.9 - 17, w: 34, h: 34, fill: mic && !email ? "key" : "none", radius: 17, icon: tool, dim }))
    })
  }
  keys.push(key({ id: "hide", role: "hide", x: HIDE_X - 12, y: GBOARD.height - HIDE_RISE - 12, w: 24, h: 24, fill: "none", radius: 0, icon: "hide" }))
  return { platform: "android", height: GBOARD.height, navigationBar: GBOARD.nav, radius: 0, keys }
}

function gboardPad({ kind, returnKey = "default", width }: KeyboardLayoutOptions): KeyboardLayout {
  const { side, gap, rowTop, rowPitch, rowHeight: h } = GBOARD_PAD
  const w = (width - 2 * side - 3 * gap) / 4
  const keys: KeySpec[] = []
  const at = (column: number, row: number) => ({ x: side + column * (w + gap), y: rowTop + row * rowPitch })
  const phone = kind === "phone"
  for (let digit = 1; digit <= 9; digit++) {
    keys.push(
      key({
        id: `key-${digit}`,
        role: "digit",
        ...at((digit - 1) % 3, Math.floor((digit - 1) / 3)),
        w,
        h,
        fill: "key",
        radius: h / 2,
        label: String(digit),
        sub: phone ? PAD_LETTERS[digit - 1] : undefined,
      }),
    )
  }
  // The phone pad's star and hash a space apart
  keys.push(key({ id: "corner", role: "symbol", ...at(0, 3), w, h, fill: "key", radius: h / 2, label: phone ? "* #" : ",", ...(phone ? { nudge: -0.4 } : GBOARD_PAD_SYMBOL) }))
  keys.push(key({ id: "key-0", role: "digit", ...at(1, 3), w, h, fill: "key", radius: h / 2, label: "0", sub: phone ? "+" : undefined }))
  keys.push(key({ id: "key-dot", role: "symbol", ...at(2, 3), w, h, fill: "key", radius: h / 2, label: ".", ...GBOARD_PAD_SYMBOL }))
  keys.push(key({ id: "key-dash", role: "symbol", ...at(3, 0), w, h, fill: "mod", radius: h / 2, icon: "dash" }))
  keys.push(key({ id: "space", role: "space", ...at(3, 1), w, h, fill: "mod", radius: h / 2, icon: "space" }))
  keys.push(key({ id: "delete", role: "delete", ...at(3, 2), w, h, fill: "mod", radius: h / 2, icon: "delete" }))
  keys.push(key({ id: "return", role: "return", ...at(3, 3), w, h, fill: "mod", radius: h / 2, icon: ANDROID_RETURN[returnKey] }))
  keys.push(key({ id: "hide", role: "hide", x: HIDE_X - 12, y: GBOARD_PAD.height - HIDE_RISE - 12, w: 24, h: 24, fill: "none", radius: 0, icon: "hide" }))
  return { platform: "android", height: GBOARD_PAD.height, navigationBar: GBOARD.nav, radius: 0, keys }
}

const PADS: KeyboardKind[] = ["number", "decimal", "phone"]

/** The keys of the system keyboard for a field, at a screen's width */
export function keyboardLayout(options: KeyboardLayoutOptions): KeyboardLayout {
  const pad = PADS.includes(options.kind)
  const code = options.code || undefined
  if (options.platform === "ios") {
    if (!pad) return iosText({ ...options, code })
    return code ? underBar(iosPad(options), IOS_PAD_BAR, iosCode(code, options.width)) : iosPad(options)
  }
  // React Native's Android field with no returnKeyType ends on Done, unless it takes several lines
  const android = (options.returnKey ?? "default") === "default" && !options.multiline ? { ...options, returnKey: "done" as const } : options
  if (!pad) return gboardText({ ...android, code })
  return code ? underBar(gboardPad(android), GBOARD_PAD_BAR, gboardCode(code, options.width)) : gboardPad(android)
}
