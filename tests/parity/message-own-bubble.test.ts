import { describe, expect, it } from 'vitest';
import { ownBubble } from '../../packages/react-native/src/components/Message/ownBubble';

describe('ownBubble', () => {
  it("gives a messenger's own bubble from its green accent, as measured at 3x", () => {
    const own = ownBubble('#1DAA61');
    expect(own.background).toBe('rgb(217, 253, 211)');
    expect(own.secondary).toBe('rgb(46, 76, 41)');
    expect(own.color).toBe('#000000');
    expect(own.check).toBe('#1DAA61');
  });

  it("tints the kit's blue accent the same way, its quote ink darkened to read on the tint", () => {
    const own = ownBubble('#0285FF');
    expect(own.background).toBe('rgb(229, 243, 255)');
    expect(own.secondary).toBe('rgb(4, 71, 110)');
    expect(own.accentText).toBe('rgb(0, 120, 231)');
  });

  it('keeps an accent dark enough for a quote as it is', () => {
    expect(ownBubble('#7C3AED').accentText).toBe('#7C3AED');
  });
});
