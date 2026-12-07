import { Avatar, AvatarGroup, Badge, Button, Chip, EmptyMessage, MediaMark, PageControl, Skeleton, Text, useTheme } from "@plexui/react-native"
import { Archive, Filter, Heart, HeartFilled, PlayCircleFilled, Search, User } from "@plexui/react-native/icons"
import { useState, type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { Row, Section } from "../demo"

/** People of a team, each with an avatar color. */
const PEOPLE = [
  { name: "Sofia Martinez", color: "secondary" },
  { name: "Priya Patel", color: "primary" },
  { name: "Liam Chen", color: "success" },
  { name: "Noah Williams", color: "info" },
  { name: "Emma Novak", color: "discovery" },
  { name: "Omar Haddad", color: "danger" },
] as const
const BADGE_COLORS = ["secondary", "success", "warning", "danger", "info", "discovery", "caution"] as const
/** A status that suits each badge color. */
const STATUSES: Record<(typeof BADGE_COLORS)[number], string> = {
  secondary: "Draft",
  success: "Paid",
  warning: "Pending",
  danger: "Failed",
  info: "New",
  discovery: "Beta",
  caution: "On hold",
}

export function ContentScreen() {
  const theme = useTheme()
  const [filters, setFilters] = useState<string[]>(["Nearby"])
  const [tags, setTags] = useState(["Design", "Mobile", "Plex"])
  const [labelOpened, setLabelOpened] = useState(false)
  const toggle = (name: string) => (on: boolean) => setFilters((list) => (on ? [...list, name] : list.filter((item) => item !== name)))
  return (
    <>
      <Section title="Avatar" note="An initial, a symbol or +N on a soft or solid fill; a picture over it">
        <Row gap={10} style={styles.center}>
          {PEOPLE.map(({ name, color }) => (
            <Avatar key={name} name={name} color={color} size={40} />
          ))}
        </Row>
        <Row gap={10} style={styles.center}>
          {PEOPLE.map(({ name, color }) => (
            <Avatar key={name} name={name} color={color} variant="solid" size={40} />
          ))}
        </Row>
        <Row gap={10} style={styles.center}>
          <Avatar name="Ada" size={28} />
          <Avatar Icon={User} size={40} color="info" />
          <Avatar overflowCount={12} size={40} />
          <Avatar name="Jordan Lee" imageUrl="not-a-picture" size={40} color="discovery" />
          <Avatar name="Grace Hopper" size={56} color="primary" onPress={() => {}} testID="avatar-button" />
        </Row>
        <AvatarGroup size={36}>
          <Avatar name="Ada" color="info" />
          <Avatar name="Grace" color="success" />
          <Avatar name="Linus" color="discovery" />
          <Avatar overflowCount={4} />
        </AvatarGroup>
      </Section>
      <Section title="Badge" note="Soft, solid and outline; four sizes; a pill; a cross">
        <Row gap={6}>
          {BADGE_COLORS.map((color) => (
            <Badge key={color} color={color}>
              {STATUSES[color]}
            </Badge>
          ))}
        </Row>
        <Row gap={6}>
          {BADGE_COLORS.map((color) => (
            <Badge key={color} color={color} variant="solid">
              {STATUSES[color]}
            </Badge>
          ))}
        </Row>
        <Row gap={6}>
          {BADGE_COLORS.slice(0, 4).map((color) => (
            <Badge key={color} color={color} variant="outline">
              {STATUSES[color]}
            </Badge>
          ))}
        </Row>
        <Row gap={6} style={styles.center}>
          <Badge size="sm">Pro</Badge>
          <Badge size="md">Pro</Badge>
          <Badge size="lg">Pro</Badge>
          <Badge size="xl" pill color="success">
            +12%
          </Badge>
          <Badge pill color="info" onRemove={() => {}}>
            Design
          </Badge>
        </Row>
      </Section>
      <Section title="Labels" note={'variant="label": quiet, accent, leading somewhere; over a color in glass'}>
        <Row gap={6} style={styles.center}>
          <Badge variant="label" testID="label-quiet">
            Last seen today
          </Badge>
          <Badge variant="label" color="accent">
            New
          </Badge>
          <Badge variant="label" color="accent" testID="label-press" onPress={() => setLabelOpened(true)}>
            72% complete
          </Badge>
        </Row>
        <View style={styles.labelsOver}>
          <Badge variant="label" mobileMaterial="glass" testID="label-glass">
            2 km away
          </Badge>
          <Badge variant="label" mobileMaterial="clear" testID="label-clear">
            1/6
          </Badge>
        </View>
        <Text variant="footnote" color="secondary" testID="label-value">
          {labelOpened ? "Opened: profile" : "Opened: none"}
        </Text>
      </Section>
      <Section title="Gradient avatars, counters" note={'variant="gradient": two initials; variant="counter": an unread count'}>
        <Row gap={10} style={styles.center}>
          {PEOPLE.map(({ name }) => (
            <Avatar key={name} name={name} variant="gradient" initials={2} size={40} />
          ))}
        </Row>
        <Row gap={6} style={styles.center}>
          <Badge variant="counter">3</Badge>
          <Badge variant="counter">27</Badge>
          <Badge variant="counter">128</Badge>
          <Badge variant="counter" color="danger">
            1
          </Badge>
          <Badge variant="counter" color="success">
            New
          </Badge>
        </Row>
      </Section>
      <Section title="Chip" note={theme.isAndroid ? "Android chips: pills at 5%, the selected one solid" : "iOS filter capsules"}>
        <Row gap={8}>
          {["Nearby", "Open now", "Top rated"].map((name) => (
            <Chip key={name} selected={filters.includes(name)} onSelectedChange={toggle(name)} testID={`chip-${name.toLowerCase().replace(" ", "-")}`}>
              {name}
            </Chip>
          ))}
          <Chip icon={<Filter />} onPress={() => {}}>
            Filters
          </Chip>
          <Chip icon={<Archive />} disabled>
            Archived
          </Chip>
        </Row>
        <Row gap={8}>
          {tags.map((tag) => (
            <Chip key={tag} onRemove={() => setTags((list) => list.filter((item) => item !== tag))} removeLabel={`Remove ${tag}`}>
              {tag}
            </Chip>
          ))}
        </Row>
        <Text variant="footnote" color="secondary" testID="chip-value">
          Filters: {filters.join(", ") || "none"}
        </Text>
      </Section>
      <Section title="Skeleton" note={theme.isAndroid ? "Android shimmer: one band moves down across every block; still with reduced motion" : "Pulses between full and half opacity; still with reduced motion"}>
        <View style={styles.skeletonRow} accessibilityState={{ busy: true }} accessibilityLabel="Loading">
          <Skeleton circle height={44} />
          <View style={styles.skeletonText}>
            <Skeleton height={14} width="60%" />
            <Skeleton height={14} />
            <Skeleton height={14} width="80%" />
          </View>
        </View>
      </Section>
      <Section title="Empty message" note={theme.isAndroid ? "The Android empty view: a Medium 20 title, the description 14 gray, a full-width button" : "The phone layer's: a 48 symbol, the title 20/25 bold, the description 17/25"}>
        <EmptyMessage>
          <EmptyMessage.Icon>
            <Search />
          </EmptyMessage.Icon>
          <EmptyMessage.Title>No results</EmptyMessage.Title>
          <EmptyMessage.Description>Check the spelling or try a new search.</EmptyMessage.Description>
        </EmptyMessage>
        <EmptyMessage size="sm">
          <EmptyMessage.Icon color="danger">
            <Heart />
          </EmptyMessage.Icon>
          <EmptyMessage.Title>No favorites yet</EmptyMessage.Title>
          <EmptyMessage.Description>Tap the heart on a place to keep it here.</EmptyMessage.Description>
          <EmptyMessage.ActionRow>
            <Button color="primary" pill>
              Explore
            </Button>
          </EmptyMessage.ActionRow>
        </EmptyMessage>
      </Section>
      <Section title="Media mark" note={theme.isAndroid ? "White marks over a white photo on Google Photos' edge darkening, each in the middle of the corner's arc" : "White marks over a white photo on Photos' corner darkening, each in the middle of the corner's arc"}>
        <View style={styles.thumbs}>
          <Thumb testID="media-thumb-heart">
            <MediaMark placement="bottomStart" testID="media-mark-heart">
              <HeartFilled size={16} color="#FFFFFF" accessibilityLabel="Favorite" testID="media-mark-heart-glyph" />
            </MediaMark>
          </Thumb>
          <Thumb testID="media-thumb-play">
            <MediaMark placement="topEnd" testID="media-mark-play">
              <PlayCircleFilled size={24} color="#FFFFFF" accessibilityLabel="Video" testID="media-mark-play-glyph" />
            </MediaMark>
          </Thumb>
          <Thumb testID="media-thumb-pages">
            <MediaMark placement="bottom" testID="media-mark-pages">
              <PageControl count={4} defaultValue={1} tone="onColor" background="minimal" size="sm" testID="media-mark-pages-control" />
            </MediaMark>
          </Thumb>
        </View>
        <View style={styles.thumbs}>
          <Thumb radius={28} testID="media-thumb-round">
            <MediaMark placement="topStart" radius={28} testID="media-mark-round">
              <HeartFilled size={16} color="#FFFFFF" accessibilityLabel="Favorite" testID="media-mark-round-glyph" />
            </MediaMark>
          </Thumb>
          <Thumb dark testID="media-thumb-dark">
            <MediaMark placement="bottomEnd" scrim={false} testID="media-mark-bare">
              <HeartFilled size={16} color="#FFFFFF" accessibilityLabel="Favorite" testID="media-mark-bare-glyph" />
            </MediaMark>
          </Thumb>
        </View>
      </Section>
    </>
  )
}

/** A photo's thumbnail drawn in shapes: a pale sky over snow, where a white mark vanishes without its darkening, or a night. */
function Thumb({ radius = 12, dark = false, testID, children }: { radius?: number; dark?: boolean; testID?: string; children: ReactNode }) {
  return (
    <View testID={testID} style={[styles.thumb, { borderRadius: radius, backgroundColor: dark ? "#1B2A41" : "#EDF2F7" }]}>
      <View style={[styles.snow, { backgroundColor: dark ? "#16212E" : "#FFFFFF" }]} />
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  labelsOver: { flexDirection: "row", gap: 6, padding: 12, borderRadius: 12, backgroundColor: "#2D5BD0" },
  center: { alignItems: "center" },
  skeletonRow: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch" },
  skeletonText: { flex: 1, gap: 8 },
  thumbs: { flexDirection: "row", gap: 8 },
  thumb: { width: 108, height: 108, overflow: "hidden" },
  snow: { position: "absolute", left: 0, right: 0, bottom: 0, height: 40 },
})
