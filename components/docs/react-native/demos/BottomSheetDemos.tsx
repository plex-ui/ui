import { useRef, useState } from 'react';
import { BottomSheet, Button, Chip, DatePicker, Input, List, ListItem, NavigationButton, Text, Toolbar } from '@plexui/react-native';
import { View } from 'react-native';
import { Email, SearchSm, Sparkles } from '@plexui/react-native/icons';
import { DemoControlBoolean, controlsTableStyle, Segments } from '../../ButtonDemos';
import { DemoControlsBottom, usePreviewEmbed } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { useNativePlatform } from '../platform';

/** The sheet at the screen's edges (the default), floating, or floating while short of the screen */
const FLOATING = ['false', 'true', 'auto'] as const;
const HERO_ALIGN = ['center', 'leading'] as const;
const MEDIA_EDGE = ['edge', 'fade'] as const;
const TEXT_INSET = ['content', 'actions'] as const;
const MEDIA_PLACEMENT = ['above', 'backdrop'] as const;

/** The terms of the React Dialog page's Scrolling body, and more of them, so the sheet scrolls */
const TERMS = [
  'Accounts. You are responsible for the activity on your account and for keeping its password safe.',
  'Content. You keep the rights to what you upload; you give us the rights we need to run the service.',
  'Acceptable use. Do not use the service to break the law, to harm others or to probe its security.',
  'Payments. Paid plans renew until cancelled; you can cancel at any time from the billing page.',
  'Changes. We tell you about material changes to these terms at least 30 days before they apply.',
  'Termination. You can stop using the service at any time; we can suspend accounts that break these terms.',
  'Liability. The service is provided as is, to the extent the law allows.',
  'Privacy. We handle your personal data as the privacy policy describes, and only to run the service.',
  'Data export. You can download your projects and files at any time, in open formats.',
  'Third-party services. Integrations you turn on are covered by their own terms as well as these.',
  'Beta features. Features marked as beta may change or end, and come without the usual guarantees.',
  'Availability. We aim to keep the service running at all times, but planned maintenance may pause it.',
  'Feedback. Ideas you send us can be used to improve the service, with no obligation to you.',
  'Governing law. These terms follow the law of the place where the company is registered.',
  'Contact. Questions about these terms go to the support address in your account settings.',
];

/**
 * The sheet opens with the phone's screen, as the React Dialog page's sheets do in its phone preview, and its trigger
 * does not show through the dim there. Once the sheet closes, the trigger opens it again.
 */
function useSheetState() {
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState(embed);
  return { open, setOpen, hideTrigger: embed && open };
}

function Trigger({ label, hidden, onPress }: { label: string; hidden: boolean; onPress: () => void }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 16, opacity: hidden ? 0 : 1 }}>
      {/* A Button stands at the start of its row (alignSelf): centered here as the React stage centers it */}
      <View style={{ alignSelf: 'center' }}>
        {/* Alone on the screen it is its main action: the kit's Large button, 50 tall, as EmptyMessage's */}
        <Button color="secondary" variant="outline" size="3xl" onPress={onPress}>
          {label}
        </Button>
      </View>
    </View>
  );
}

/**
 * A sheet with every setting, modelled on the React Dialog page's Steps, whose first step is Apple Account's Add
 * Email Address: the text and a soft capsule field, with Continue in the sheet's footer. `title` stands in the sheet's bar, centered
 * on iOS beside Close; `dismissible` lets a tap on the dim, a drag down, Close and Back close it.
 */
export const Overview = docsDemo(function Overview() {
  const ios = useNativePlatform() === 'ios';
  const { open, setOpen, hideTrigger } = useSheetState();
  const [title, setTitle] = useState(true);
  const [hero, setHero] = useState(false);
  const [dismissible, setDismissible] = useState(true);
  const [floating, setFloating] = useState<(typeof FLOATING)[number]>('false');
  const [email, setEmail] = useState('');
  return (
    <>
      <RNScreen screen minHeight={200}>
        <Trigger label="Sign in" hidden={hideTrigger} onPress={() => setOpen(true)} />
        <BottomSheet open={open} onOpenChange={setOpen} title={title ? 'Sign in' : undefined}
          hero={hero ? { icon: <Email />, title: 'Sign in', description: 'We’ll send a code to this address.' } : undefined}
          aria-label="Sign in"
          dismissible={dismissible}
          floating={floating === 'auto' ? 'auto' : floating === 'true'}
        >
          <View style={{ gap: 20 }}>
            {!hero && <Text color="secondary">We’ll send a code to this address.</Text>}
            <Input
              accessibilityLabel="Email"
              placeholder="Email address"
              variant="soft"
              size="3xl"
              pill={ios}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
            />
          </View>
          <BottomSheet.Footer>
            <Button size="xl" block onPress={() => setOpen(false)}>
              Continue
            </Button>
          </BottomSheet.Footer>
        </BottomSheet>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <DemoControlBoolean name="hero" value={hero} onChange={setHero} />
        {!hero && <DemoControlBoolean name="title" value={title} onChange={setTitle} />}
        <DemoControlBoolean name="dismissible" value={dismissible} onChange={setDismissible} />
        <Segments name="floating" options={FLOATING} value={floating} onChange={setFloating} />
      </DemoControlsBottom>
    </>
  );
});

/**
 * Long content scrolls inside the sheet while its bar and its footer stay, as the React Dialog page's Scrolling
 * sheet: the terms of a service over Accept and Decline, pinned in `BottomSheet.Footer`.
 */
/** A picture for the hero: two message bubbles over a violet ground, drawn so the docs need no image file. */
function HeroPicture() {
  const bubble = (side: 'left' | 'right', top: string, opacity: number, line: string) => (
    <View style={{ position: 'absolute', top: top as `${number}%`, [side]: '14%', width: '50%', height: '19%', borderRadius: 22, backgroundColor: `rgba(255, 255, 255, ${opacity})`, justifyContent: 'center', paddingHorizontal: '6%' }}>
      <View style={{ height: 8, width: '70%', borderRadius: 4, backgroundColor: line }} />
    </View>
  );
  return (
    <View style={{ width: '100%', height: '100%', backgroundColor: '#7D7BF2' }}>
      {bubble('left', '22%', 0.92, 'rgba(91, 141, 239, 0.5)')}
      {bubble('right', '46%', 0.72, 'rgba(166, 108, 255, 0.5)')}
    </View>
  );
}

/**
 * A what's-new sheet whose hero opens on a picture: edge to edge at the sheet's top, under Close, ending on a distinct
 * edge, the title and the description under it. `mediaEdge="fade"` (the component's default) fades its foot into the
 * sheet; `align="leading"` puts the words at the start; `mediaPlacement="backdrop"` lays the picture behind the words.
 */
export const HeroMedia = docsDemo(function HeroMedia() {
  const { open, setOpen, hideTrigger } = useSheetState();
  const [align, setAlign] = useState<(typeof HERO_ALIGN)[number]>('center');
  const [mediaEdge, setMediaEdge] = useState<(typeof MEDIA_EDGE)[number]>('edge');
  const [textInset, setTextInset] = useState<(typeof TEXT_INSET)[number]>('content');
  const [mediaIcon, setMediaIcon] = useState(false);
  const [mediaPlacement, setMediaPlacement] = useState<(typeof MEDIA_PLACEMENT)[number]>('above');
  return (
    <>
    <RNScreen screen minHeight={200}>
      <Trigger label="What’s new" hidden={hideTrigger} onPress={() => setOpen(true)} />
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        hero={{
          media: <HeroPicture />,
          mediaAspectRatio: 4 / 3,
          mediaEdge,
          mediaPlacement,
          align,
          textInset,
          // Over a backdrop the mark stands in the symbol's place
          mediaIcon: mediaIcon ? <Sparkles /> : undefined,
          title: 'Replies',
          description: 'A reply quotes the message it answers, and a thread counts its answers.',
        }}
      >
        <BottomSheet.Footer>
          <Button size="xl" block onPress={() => setOpen(false)}>
            Continue
          </Button>
        </BottomSheet.Footer>
      </BottomSheet>
    </RNScreen>
    <DemoControlsBottom style={controlsTableStyle}>
      <Segments name="align" options={HERO_ALIGN} value={align} onChange={setAlign} />
      <Segments name="mediaPlacement" options={MEDIA_PLACEMENT} value={mediaPlacement} onChange={setMediaPlacement} />
      <Segments name="mediaEdge" options={MEDIA_EDGE} value={mediaEdge} onChange={setMediaEdge} />
      <Segments name="textInset" options={TEXT_INSET} value={textInset} onChange={setTextInset} />
      <DemoControlBoolean name="mediaIcon" value={mediaIcon} onChange={setMediaIcon} />
    </DemoControlsBottom>
    </>
  );
});

export const Scrolling = docsDemo(function Scrolling() {
  const { open, setOpen, hideTrigger } = useSheetState();
  return (
    <RNScreen screen minHeight={200}>
      <Trigger label="Review terms" hidden={hideTrigger} onPress={() => setOpen(true)} />
      <BottomSheet open={open} onOpenChange={setOpen} title="Terms of service">
        <View style={{ gap: 16 }}>
          {TERMS.map((term) => (
            <Text key={term} color="secondary">
              {term}
            </Text>
          ))}
        </View>
        <BottomSheet.Footer>
          <Button size="xl" block onPress={() => setOpen(false)}>
            Accept
          </Button>
          <Button color="secondary" variant="ghost" size="xl" block onPress={() => setOpen(false)}>
            Decline
          </Button>
        </BottomSheet.Footer>
      </BottomSheet>
    </RNScreen>
  );
});

const PLACE = ['Top rated', 'Takeout', 'Free Wi-Fi'];
const OPEN_NOW = 'Open now';
const PRICES = ['$', '$$', '$$$', '$$$$'];
const AMENITIES = ['Outdoor seating', 'Wheelchair access', 'Parking', 'Delivery', 'Good for groups', 'Kid friendly', 'Pets allowed', 'Reservations'];

type Filter = { on: string[]; at: number };
const NO_FILTER: Filter = { on: [], at: new Date(2026, 0, 1, 10, 0).getTime() };
const sameFilter = (a: Filter, b: Filter) => a.at === b.at && a.on.length === b.on.length && a.on.every((item) => b.on.includes(item));

/**
 * The filters of a search, as Maps' Filters sheet (iOS 27.2): a `large` grouped sheet, gray under white cards. The
 * switches come first, then the hours, then gray tag chips in cards of their own. The confirm in the bar turns from the
 * bar's gray to the accent once the draft differs from what is applied; Clear filters, a glass capsule over the cards at
 * the foot, shows only while something is chosen.
 */
export const Filters = docsDemo(function Filters() {
  const { open, setOpen, hideTrigger } = useSheetState();
  const [applied, setApplied] = useState(NO_FILTER);
  const [draft, setDraft] = useState(NO_FILTER);
  const show = (next: boolean) => {
    if (next) setDraft(applied);
    setOpen(next);
  };
  const isOn = (item: string) => draft.on.includes(item);
  const turn = (item: string) => (on: boolean) => setDraft((last) => ({ ...last, on: on ? [...last.on, item] : last.on.filter((other) => other !== item) }));
  const tags = (items: string[]) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16 }}>
      {items.map((item) => (
        <Chip key={item} selected={isOn(item)} onSelectedChange={turn(item)}>
          {item}
        </Chip>
      ))}
    </View>
  );
  return (
    <RNScreen screen minHeight={520}>
      <Trigger label="Filters" hidden={hideTrigger} onPress={() => show(true)} />
      <BottomSheet
        open={open}
        onOpenChange={show}
        title="Filters"
        detent="large"
        grouped
        action={
          <NavigationButton
            action="confirm"
            accessibilityLabel="Apply"
            disabled={sameFilter(draft, applied)}
            onPress={() => {
              setApplied(draft);
              setOpen(false);
            }}
          />
        }
      >
        <View style={{ gap: 24 }}>
          <List>
            {PLACE.map((item) => (
              <ListItem key={item} label={item} checked={isOn(item)} onCheckedChange={turn(item)} />
            ))}
          </List>
          <List header="Hours">
            <ListItem label={OPEN_NOW} checked={isOn(OPEN_NOW)} onCheckedChange={turn(OPEN_NOW)} />
            {/* An hour of the reader's own, while the place need not be open now */}
            <ListItem
              label="Open at"
              disabled={isOn(OPEN_NOW)}
              trailing={<DatePicker mode="time" value={new Date(draft.at)} onChange={(at: Date) => setDraft((last) => ({ ...last, at: at.getTime() }))} disabled={isOn(OPEN_NOW)} aria-label="Open at" />}
            />
          </List>
          <List header="Price">{tags(PRICES)}</List>
          <List header="Amenities">{tags(AMENITIES)}</List>
        </View>
        {!sameFilter(draft, NO_FILTER) ? (
          <BottomSheet.Footer>
            <Button color="secondary" variant="soft" mobileMaterial="glass" block={false} style={{ alignSelf: 'center' }} onPress={() => setDraft(NO_FILTER)}>
              Clear filters
            </Button>
          </BottomSheet.Footer>
        ) : null}
      </BottomSheet>
    </RNScreen>
  );
});

const SORTS = ['Relevance', 'Distance', 'Rating', 'Price'];

/**
 * A sheet with a page inside it, as a NavigationStack in an iOS sheet: the root's row opens Sort by over it, with Back
 * and its own title; the confirm both screens have stays in its place while the page comes in from the trailing edge,
 * and a swipe toward the trailing side, Back, Escape or Android's back take it back. On Android Material's shared axis.
 */
export const Pages = docsDemo(function Pages() {
  const { open, setOpen, hideTrigger } = useSheetState();
  const [sorting, setSorting] = useState(false);
  const [sort, setSort] = useState('Relevance');
  const [openNow, setOpenNow] = useState(false);
  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setSorting(false);
  };
  const apply = <NavigationButton action="confirm" accessibilityLabel="Apply" onPress={() => show(false)} />;
  return (
    <RNScreen screen minHeight={520}>
      <Trigger label="Filters" hidden={hideTrigger} onPress={() => show(true)} />
      <BottomSheet open={open} onOpenChange={show} title="Filters" detent="medium" grouped action={apply}>
        <List>
          <ListItem label="Sort by" value={sort} onPress={() => setSorting(true)} />
          <ListItem label="Open now" checked={openNow} onCheckedChange={setOpenNow} />
        </List>
        <BottomSheet.Page open={sorting} onOpenChange={setSorting} title="Sort by" action={apply}>
          <List>
            {SORTS.map((option) => (
              <ListItem key={option} label={option} selected={sort === option} onPress={() => setSort(option)} />
            ))}
          </List>
        </BottomSheet.Page>
      </BottomSheet>
    </RNScreen>
  );
});

const CITIES = ['Amsterdam', 'Athens', 'Barcelona', 'Berlin', 'Brussels', 'Budapest', 'Copenhagen', 'Dublin', 'Helsinki', 'Lisbon', 'London', 'Madrid', 'Milan', 'Oslo', 'Paris', 'Prague', 'Rome', 'Stockholm', 'Vienna', 'Warsaw'];

/**
 * A search at the sheet's foot (`BottomSheet.Toolbar`), as iOS 27.2's .searchable in a sheet: `grouped`, since the
 * list's white cards need the gray sheet; the cities scroll on under the field, which filters them. While the search is
 * active (focused or holding a query) the sheet's bar goes and an X after the field ends it. Android sets the field at
 * the top of the content, under the title.
 */
export const Search = docsDemo(function Search() {
  const { open, setOpen, hideTrigger } = useSheetState();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  // The docs build types the package as an untyped module: the field's ref by what the demo calls on it
  const field = useRef<{ blur: () => void } | null>(null);
  const active = focused || query.length > 0;
  const shown = CITIES.filter((city) => city.toLowerCase().includes(query.trim().toLowerCase()));
  // The X ends the search: the query goes and the field lets the keyboard go (a native button takes no focus)
  const end = () => {
    setQuery('');
    setFocused(false);
    field.current?.blur();
  };
  return (
    <RNScreen screen minHeight={200}>
      <Trigger label="Choose a city" hidden={hideTrigger} onPress={() => setOpen(true)} />
      <BottomSheet open={open} onOpenChange={(next: boolean) => { setOpen(next); if (!next) end(); }} detent="large" title="City" grouped>
        <List>
          {shown.map((city) => <ListItem key={city} label={city} disclosure={false} onPress={() => setOpen(false)} />)}
        </List>
        <BottomSheet.Toolbar active={active}>
          <Toolbar.Content fill>
            <Input ref={field} variant="soft" pill value={query} onChangeText={setQuery} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder="Search" accessibilityLabel="Search cities" startAdornment={<SearchSm />} />
          </Toolbar.Content>
          {active ? (
            <Toolbar.Trailing>
              <NavigationButton action="close" onPress={end} />
            </Toolbar.Trailing>
          ) : null}
        </BottomSheet.Toolbar>
      </BottomSheet>
    </RNScreen>
  );
});
