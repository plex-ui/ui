import { createIcon, IconDefaultsProvider, Text, useTheme, type IconProps } from "@plexui/react-native"
import Palette from "@plexui/react-native/icons/lucide/Palette"
import Sparkle from "@plexui/react-native/icons/lucide/Sparkle"
import Sun from "@plexui/react-native/icons/lucide/Sun"
import Underline from "@plexui/react-native/icons/lucide/Underline"
import { View } from "react-native"
import { Labeled, Row, Section } from "../demo"

// Synthetic geometry for createIcon's string-valued source width contract, separate from the Lucide examples.
const CssStrokeLine = createIcon("CssStrokeLine", "0 0 24 24", [["line", { x1: 2, y1: 12, x2: 22, y2: 12, stroke: 0, strokeWidth: "1px" }]])

function IconPair({ id, named = false, ...props }: IconProps & { id: string; named?: boolean }) {
  return (
    <Row>
      <Labeled label="Sun"><Sun {...props} accessibilityLabel={named ? "Sun" : undefined} testID={`icon-strokes-${id}-sun`} /></Labeled>
      <Labeled label="Sparkle"><Sparkle {...props} accessibilityLabel={named ? "Sparkle" : undefined} testID={`icon-strokes-${id}-sparkle`} /></Labeled>
    </Row>
  )
}

/** Original Lucide strokes, opened with `screen=icons&open=icon-strokes` without changing the icon gallery. */
export function IconStrokeSample() {
  const theme = useTheme()
  const heroSize = theme.length("--bottom-sheet-hero-media-icon-size")
  return (
    <View testID="icon-strokes-sample">
      <IconDefaultsProvider size={heroSize} color={theme.colors.text}>
        <Section title="Default" note="The existing filled outlines at the platform's hero media size.">
          <IconPair id="default" />
        </Section>
        <Section title="Thin by weight" note="The semantic thin weight uses Lucide's original strokes and scales with the hero size.">
          <IconPair id="thin" weight="thin" />
        </Section>
        <Section title="Other semantic weights">
          <Labeled label="Regular"><IconPair id="regular" weight="regular" /></Labeled>
          <Labeled label="Semibold"><IconPair id="weight-semibold" weight="semibold" /></Labeled>
        </Section>
        <Section title="Thin, scaled" note="One viewBox unit. The stroke grows with the icon.">
          <IconPair id="scaled" strokeWidth={1} />
        </Section>
        <Section title="Thin, absolute" note="One display point at the same inherited hero size.">
          <IconPair id="absolute" strokeWidth={1} absoluteStrokeWidth />
          <IconPair id="thin-absolute" weight="thin" absoluteStrokeWidth />
        </Section>
        <Section title="Explicit size" note="An explicit size overrides the provider while the absolute stroke stays one point.">
          <IconPair id="absolute-half" size={heroSize / 2} strokeWidth={1} absoluteStrokeWidth />
        </Section>
        <Section title="Semibold context" note="An explicit width wins over the surrounding weight. Absolute without a width keeps Lucide's original two-point stroke.">
          <IconDefaultsProvider size={heroSize} color={theme.colors.text} weight="semibold">
            <IconPair id="semibold" strokeWidth={1} />
            <IconPair id="upstream" absoluteStrokeWidth />
          </IconDefaultsProvider>
          <IconPair id="width-wins" weight="semibold" strokeWidth={1} />
        </Section>
        <Section title="Colors and accessibility">
          <IconPair id="named" named strokeWidth={1} color={theme.colors.accent} />
          <Text color={theme.colors.accent} testID="icon-strokes-accent-reference">Accent</Text>
          <Text testID="icon-strokes-text-reference">Inherited text color</Text>
        </Section>
        <Section title="Original line geometry">
          <Underline strokeWidth={1} testID="icon-strokes-underline" accessibilityLabel="Underline" />
        </Section>
        <Section title="Zero width" note="No stroke. Original filled details remain visible.">
          <IconPair id="zero" strokeWidth={0} />
          <Labeled label="Palette keeps its filled dots"><Palette strokeWidth={0} testID="icon-strokes-palette-zero" /></Labeled>
        </Section>
        <Section title="Invalid widths" note="Negative and non-finite widths keep the default icon.">
          <IconPair id="negative" strokeWidth={-1} />
          <IconPair id="nan" strokeWidth={Number.NaN} />
          <IconPair id="infinite" strokeWidth={Number.POSITIVE_INFINITY} />
        </Section>
        <Section title="Custom icon data" note="A source width with a unit stays intact unless the caller overrides it.">
          <Row>
            <Labeled label="Source width"><CssStrokeLine testID="icon-strokes-custom-default" /></Labeled>
            <Labeled label="Explicit width"><CssStrokeLine strokeWidth={2} testID="icon-strokes-custom-override" /></Labeled>
          </Row>
        </Section>
      </IconDefaultsProvider>
    </View>
  )
}
