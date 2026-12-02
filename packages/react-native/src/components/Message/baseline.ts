/** How far a line's baseline stands under its top: half its leading and the face's ascent (its box 1.21 of the size). */
export const baselineIn = (lineHeight: number, size: number) => (lineHeight - size * 1.21) / 2 + size * 0.968
