// The icons of @plexui/react-native as plain SVG for the docs. react-native-svg's web build still imports its native
// modules (TurboModuleRegistry), which react-native-web does not have, and Turbopack does not prefer its `.web.js`
// files. The root goes through react-native-web, so React Native styles and accessibility props work on it, as they
// do in react-native-svg's own web build; the shapes are plain SVG elements.
import { createElement } from 'react';
import { StyleSheet, unstable_createElement } from 'react-native';

export default function Svg({
  children,
  accessible,
  accessibilityLabel,
  accessibilityRole,
  accessibilityElementsHidden,
  importantForAccessibility,
  testID,
  ...props
}) {
  // An icon with a name is an image; one without is hidden from assistive technologies, as on a device
  const named = accessible && accessibilityLabel;
  return unstable_createElement('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    ...props,
    role: named && accessibilityRole === 'image' ? 'img' : undefined,
    'aria-label': named ? accessibilityLabel : undefined,
    'aria-hidden': accessibilityElementsHidden || importantForAccessibility === 'no-hide-descendants' ? true : undefined,
    'data-testid': testID,
    children,
  });
}

// A shape takes a React Native style, an array as Animated gives an animated shape (a badge's glint): one object for
// the DOM, which sets no style from an array
const shape = (tag) => {
  const Shape = ({ style, ...props }) => createElement(tag, { ...props, style: Array.isArray(style) ? StyleSheet.flatten(style) : style });
  Shape.displayName = tag;
  return Shape;
};

export const Path = shape('path');
export const G = shape('g');
export const Rect = shape('rect');
export const Circle = shape('circle');
export const Ellipse = shape('ellipse');
export const Line = shape('line');
export const Polyline = shape('polyline');
export const Polygon = shape('polygon');
// Paints: the fill of a gradient avatar
export const Defs = shape('defs');
export const LinearGradient = shape('linearGradient');
export const Stop = shape('stop');
// A clip: the rim inside an inline tip's outline
export const ClipPath = shape('clipPath');
// Text: an avatar's letters. Its face goes in a style, so a face given as a CSS variable (the docs' `var(--font-sans)`)
// resolves, as a presentation attribute would not
export const Text = ({ fontFamily, fontWeight, fontSize, style, ...props }) => createElement('text', { ...props, style: { fontFamily, fontWeight, fontSize, ...style } });
Text.displayName = 'text';
// A mask and a picture: an avatar cut see-through by the one before it in a group
export const Mask = shape('mask');
export const Image = ({ href, ...props }) => createElement('image', { ...props, href: href && typeof href === 'object' ? href.uri : href });
Image.displayName = 'image';
