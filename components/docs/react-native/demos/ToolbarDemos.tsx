import { useState, type ReactNode } from 'react';
import { Button, Chip, Composer, IconButton, Input, List, ListItem, Message, NavigationButton, SegmentedControl, Toolbar, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset } from '@plexui/react-native';
import { ChevronLeftLg, ChevronRightLg, Clip, DotsHorizontal, DotsVertical, Filter, PlusLg, SearchLg, SearchSm, Share, ShareAndroid, Tag } from '@plexui/react-native/icons';
import { Animated, Easing, I18nManager, ScrollView, StyleSheet, View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { ORDER_FORM, orderDetail, ordersIn, type OrderView } from '../../toolbarOrders';
import { RNScreen, docsDemo, useScreenCanvas } from '../RNScreen';
import { useNativePlatform } from '../platform';
import { ChatBar } from './chatBar';

// The docs see react-native and @plexui/react-native untyped (types/plexui-react-native.d.ts): the shapes used here
type ScrollEvent = { nativeEvent: { contentOffset: { y: number } } };
type LayoutEvent = { nativeEvent: { layout: { height: number; width: number } } };
type ToolbarTitleAlign = 'center' | 'start';

/**
 * A phone page, as the React examples' Page draws one: the top bar over the content, the content scrolling under it 16
 * from the screen's edges, and a bottom bar over the content's end. Each bar is told whether content is under it, for
 * its `scrolled`: under the top bar once the content has scrolled, under the bottom one while it continues below. The
 * top bar is told how far the content has scrolled too, for a large title to go with it (`scrollY`).
 *
 * `largeTitleRows` says the top bar has a large title with rows under it (`search` when the last is a search field).
 * The React Page sets those rows at the start of the content and starts the content 16 under them, 10 under a search
 * field (Page.module.css, .LargeTitleRows); a React Native bar keeps them, and 10 under them, so on iOS the content
 * starts as far under the bar as the React content does under the rows. Android's large app bar keeps its 16.
 */
export function PhonePage({
  top,
  bottom,
  onScroll,
  largeTitleRows,
  flush = false,
  children,
}: {
  top?: (scrolled: boolean, canvas?: string, offset?: number) => ReactNode;
  bottom?: (scrolled: boolean, canvas?: string) => ReactNode;
  onScroll?: (event: ScrollEvent) => void;
  largeTitleRows?: 'search' | 'rows';
  /** The content at the screen's edges and right under the top bar: an Android plain list. */
  flush?: boolean;
  children?: ReactNode;
}) {
  const theme = useTheme();
  // The bars' scroll edges take the screen's color (a grouped screen's is not the theme's background)
  const canvas = useScreenCanvas();
  const rowGap = theme.length('--toolbar-row-gap', 10);
  const contentGap = flush
    ? 0
    : theme.isAndroid
      ? 12
      : largeTitleRows
        ? (largeTitleRows === 'search' ? rowGap : 16) - theme.length('--toolbar-padding-bottom', 10)
        : 16;
  // The space after the content, the React Page's (--page-content-padding-bottom); Android's lists end 12 above a bar
  const contentEnd = theme.isAndroid ? 12 : theme.length('--page-content-padding-bottom', 48);
  const [topHeight, setTopHeight] = useState(0);
  const [bottomHeight, setBottomHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  const [frame, setFrame] = useState(0);
  const [content, setContent] = useState(0);
  const height = (set: (value: number) => void) => (event: LayoutEvent) => set(event.nativeEvent.layout.height);
  const handleScroll = (event: ScrollEvent) => {
    setOffset(event.nativeEvent.contentOffset.y);
    onScroll?.(event);
  };
  return (
    // The page fills the screen and scrolls inside it: in flow, the docs stage would grow to the list's height
    <View style={StyleSheet.absoluteFill}>
      <ScrollView
        style={{ flex: 1 }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onLayout={height(setFrame)}
        onContentSizeChange={(_: number, contentHeight: number) => setContent(contentHeight)}
        contentContainerStyle={{
          paddingTop: topHeight + contentGap,
          // Android's sections stand 12 from the screen's edges
          paddingHorizontal: flush ? 0 : theme.isAndroid ? 12 : 16,
          paddingBottom: bottomHeight + contentEnd,
        }}
      >
        {children}
      </ScrollView>
      {top ? (
        <View pointerEvents="box-none" onLayout={height(setTopHeight)} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          {top(offset > 0, canvas, offset)}
        </View>
      ) : null}
      {bottom ? (
        <View pointerEvents="box-none" onLayout={height(setBottomHeight)} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          {bottom(offset + frame < content - 1, canvas)}
        </View>
      ) : null}
    </View>
  );
}

/** Orders in the rows of a List, as the React examples set them in a FieldGroup; `view` shows those of one status */
export function Rows({ view = 'all' }: { view?: OrderView }) {
  return (
    <List>
      {ordersIn(view).map((order) => (
        <ListItem key={order.number} label={order.customer} description={orderDetail(order)} value={order.total} />
      ))}
    </List>
  );
}

/** The rows of the New order form: its customer, items and delivery */
function FormRows() {
  return (
    <List>
      {ORDER_FORM.map((row) => (
        <ListItem key={row.label} label={row.label} value={row.value} />
      ))}
    </List>
  );
}

/**
 * The bar backgrounds the React page offers that the React Native bars draw: `blur` has no React Native equivalent.
 * iOS only: Android's bars take Material's containers. (A demo module exports components only: demos/index.ts.)
 */
const BAR_BACKGROUNDS = ['soft', 'hard', 'glass'] as const;
type BarBackground = (typeof BAR_BACKGROUNDS)[number];

const TITLE_STYLES = ['inline', 'large'] as const;
const TITLE_ALIGNS = ['center', 'start'] as const satisfies readonly ToolbarTitleAlign[];
const SEARCH = ['none', 'row', 'button'] as const;
const FIELDS = ['top', 'bottom'] as const;
const ROW_SIZES = ['sm', 'md', 'lg'] as const;
// The room from the screen's sides to the bar's items: a messenger's 16 on every phone, or UIKit's 20 on a wide one
const GUTTERS = ['16', '20'] as const;
const FILTERS = ['Today', 'Delivery', 'Pickup', 'Over $50'];
const BOTTOM = ['none', 'buttons', 'search', 'action'] as const;

/** An inline title stands centered until the reader picks, on iOS and in Android's bars */
function useTitleAlign() {
  const [titleAlign, setTitleAlign] = useState<ToolbarTitleAlign>('center');
  return [titleAlign, setTitleAlign] as const;
}

/**
 * The search field. An open search on Android is a back button and a `bare` field, no magnifier; the field waiting
 * in a row keeps it.
 */
function SearchField({ autoFocus = false, onFocus, bare = false }: { autoFocus?: boolean; onFocus?: () => void; bare?: boolean }) {
  return (
    <Input
      variant="soft"
      pill
      autoFocus={autoFocus}
      onFocus={onFocus}
      placeholder="Search"
      accessibilityLabel="Search orders"
      startAdornment={bare ? undefined : <SearchSm />}
    />
  );
}

/**
 * The Overview, with every setting of the bars, as the React page's: where the search waits (a field in a row under
 * the controls, or a Search button) and where a Search button opens its field, the title, its style, alignment and
 * subtitle, a group of actions, a segmented row and its size, a row of filter chips, what the bottom bar holds, and each
 * bar's background.
 */
export const Overview = docsDemo(function Overview() {
  const android = useNativePlatform() === 'android';
  const [search, setSearch] = useState<(typeof SEARCH)[number]>('none');
  const [searching, setSearching] = useState(false);
  const [field, setField] = useState<(typeof FIELDS)[number]>('top');
  const [title, setTitle] = useState(true);
  const [titleStyle, setTitleStyle] = useState<(typeof TITLE_STYLES)[number]>('inline');
  const [titleAlignPick, setTitleAlign] = useState<ToolbarTitleAlign>();
  const [subtitle, setSubtitle] = useState(false);
  const [group, setGroup] = useState(false);
  const [segmented, setSegmented] = useState(false);
  const [rowSize, setRowSize] = useState<(typeof ROW_SIZES)[number]>('md');
  const [filters, setFilters] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [view, setView] = useState<OrderView>('all');
  const [topBackgroundPick, setTopBackground] = useState<BarBackground>();
  const [gutterPick, setGutter] = useState<(typeof GUTTERS)[number]>();
  // iOS 26's glass top bar, Android's soft edge, until the reader picks
  const topBackground = topBackgroundPick ?? (android ? 'soft' : 'glass');
  // An inline title stands centered until the reader picks, and from the start in Android's opaque bar
  const titleAlign = titleAlignPick ?? (android && topBackground === 'hard' ? 'start' : 'center');
  const [bottom, setBottom] = useState<(typeof BOTTOM)[number]>('none');
  const [bottomBackground, setBottomBackground] = useState<BarBackground>('soft');
  // The open search: its field takes the place of the title and the bar's buttons, with Close next to it
  const open = searching && search !== 'none';
  // Or a field at the bottom with Close: the top bar's buttons and title go and a segmented row moves up
  const below = open && search === 'button' && field === 'bottom';
  const named = !open && title;
  // One search to a screen: with one in the top bar, the bottom bar offers neither its own field nor its Search button
  const topSearch = search !== 'none';
  const bottomOptions = topSearch ? BOTTOM.filter((option) => option !== 'search') : BOTTOM;
  const shownBottom = (topSearch && bottom === 'search') || (android && bottom === 'buttons') ? 'none' : bottom;
  const chooseSearch = (value: (typeof SEARCH)[number]) => {
    setSearch(value);
    setSearching(false);
  };
  const chooseField = (value: (typeof FIELDS)[number]) => {
    setField(value);
    setSearching(false);
  };
  // iOS closes the search with Close after its field, Android goes back before it
  const closeSearch = <NavigationButton action="close" accessibilityLabel="Close search" onPress={() => setSearching(false)} />;
  const backFromSearch = (
    <Toolbar.Leading>
      <NavigationButton action="back" accessibilityLabel="Close search" onPress={() => setSearching(false)} />
    </Toolbar.Leading>
  );

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        {/* On Android a field in a row is the one a list screen keeps under its bar, a Search button its bar's item */}
        <Segments name="search" options={SEARCH} value={search} onChange={chooseSearch} />
        {search === 'button' && <Segments name="field (search)" options={FIELDS} value={field} onChange={chooseField} />}
        <DemoControlBoolean name="title" value={title} onChange={setTitle} />
        {/* Android has no large title: its bars keep the title in the row */}
        {title && !android && <Segments name="titleStyle" options={TITLE_STYLES} value={titleStyle} onChange={setTitleStyle} />}
        {title && (titleStyle === 'inline' || android) && (
          <Segments name="titleAlign" options={TITLE_ALIGNS} value={titleAlign} onChange={setTitleAlign} />
        )}
        {title && <DemoControlBoolean name="subtitle" value={subtitle} onChange={setSubtitle} />}
        <DemoControlBoolean name="group" value={group} onChange={setGroup} />
        <DemoControlBoolean name="segmented" value={segmented} onChange={setSegmented} />
        {segmented && <Segments name="size (row)" options={ROW_SIZES} value={rowSize} onChange={setRowSize} />}
        <DemoControlBoolean name="filters" value={filters} onChange={setFilters} />
        <Segments name="background (top)" options={BAR_BACKGROUNDS} value={topBackground} onChange={setTopBackground} />
        {/* The phone here is narrower than 414: its own margin is 16 */}
        {!android && <Segments name="gutter" options={GUTTERS} value={gutterPick ?? '16'} onChange={setGutter} />}
      </div>
      <RNScreen screen grouped minHeight={640}>
        <PhonePage
          largeTitleRows={named && titleStyle === 'large' ? (segmented ? 'rows' : search === 'row' ? 'search' : undefined) : undefined}
          top={(scrolled, canvas, offset) => (
            <Toolbar
              titleStyle={named ? titleStyle : undefined}
              titleAlign={named && (titleStyle === 'inline' || android) ? titleAlignPick : undefined}
              background={topBackground}
              scrolled={scrolled}
              scrollY={offset}
              canvasColor={canvas}
              gutter={!android && gutterPick ? Number(gutterPick) : undefined}
            >
              {open ? (
                !below && (
                  <>
                    {android && backFromSearch}
                    <Toolbar.Content fill>
                      <SearchField autoFocus bare={android} />
                    </Toolbar.Content>
                  </>
                )
              ) : (
                <>
                  <Toolbar.Leading>
                    <NavigationButton action="back" />
                  </Toolbar.Leading>
                  {named && <Toolbar.Title subtitle={subtitle ? '24 orders' : undefined}>Orders</Toolbar.Title>}
                </>
              )}
              {!below && !(open && android) && (
                <Toolbar.Trailing>
                  {open ? (
                    closeSearch
                  ) : (
                    <>
                      {search === 'button' && <IconButton icon={<SearchLg />} accessibilityLabel="Search" onPress={() => setSearching(true)} />}
                      {group ? (
                        <Toolbar.Group aria-label="Order actions">
                          <IconButton icon={android ? <ShareAndroid /> : <Share />} accessibilityLabel="Share" />
                          <IconButton icon={android ? <DotsVertical /> : <DotsHorizontal />} accessibilityLabel="More" />
                        </Toolbar.Group>
                      ) : (
                        <IconButton icon={android ? <DotsVertical /> : <DotsHorizontal />} accessibilityLabel="More" />
                      )}
                    </>
                  )}
                </Toolbar.Trailing>
              )}
              {/* A tap on the field opens the search */}
              {search === 'row' && !open && (
                <Toolbar.Row>
                  <SearchField onFocus={() => setSearching(true)} />
                </Toolbar.Row>
              )}
              {segmented && (
                <Toolbar.Row>
                  <SegmentedControl aria-label="Orders" size={rowSize} value={view} onChange={setView} block>
                    <SegmentedControl.Tab value="all">All</SegmentedControl.Tab>
                    <SegmentedControl.Tab value="paid">Paid</SegmentedControl.Tab>
                    <SegmentedControl.Tab value="unpaid" badge={{ content: 3 }}>
                      Unpaid
                    </SegmentedControl.Tab>
                    <SegmentedControl.Tab value="refunded">Refunds</SegmentedControl.Tab>
                  </SegmentedControl>
                </Toolbar.Row>
              )}
              {/* Glass filters scrolling across the screen: in a row they stand as tall as the segments over them */}
              {filters && (
                <Toolbar.Row scroll>
                  <Chip appearance="glass" icon={<Filter />} accessibilityLabel="Filters" />
                  {FILTERS.map((name) => (
                    <Chip
                      key={name}
                      appearance="glass"
                      selected={chosen.includes(name)}
                      onSelectedChange={(on: boolean) => setChosen((old) => (on ? [...old, name] : old.filter((other) => other !== name)))}
                    >
                      {name}
                    </Chip>
                  ))}
                </Toolbar.Row>
              )}
            </Toolbar>
          )}
          bottom={
            below || shownBottom !== 'none'
              ? (scrolled, canvas) =>
                  below ? (
                    // The bottom bar's background, or the soft edge when the screen has no bottom bar
                    <Toolbar
                      placement="bottom"
                      background={shownBottom === 'none' ? 'soft' : bottomBackground}
                      scrolled={scrolled}
                      canvasColor={canvas}
                    >
                      {android && backFromSearch}
                      <Toolbar.Content fill>
                        <SearchField autoFocus bare={android} />
                      </Toolbar.Content>
                      {!android && <Toolbar.Trailing>{closeSearch}</Toolbar.Trailing>}
                    </Toolbar>
                  ) : (
                    <Toolbar placement="bottom" background={bottomBackground} scrolled={scrolled} canvasColor={canvas}>
                      {shownBottom === 'buttons' ? (
                        <>
                          <Toolbar.Leading>
                            <IconButton icon={<Filter />} accessibilityLabel="Filter" />
                          </Toolbar.Leading>
                          <Toolbar.Content>
                            <Button color="primary">New order</Button>
                          </Toolbar.Content>
                          {/* With a search field in the top bar, no second way to search */}
                          {!topSearch && (
                            <Toolbar.Trailing>
                              <IconButton icon={<SearchLg />} accessibilityLabel="Search" />
                            </Toolbar.Trailing>
                          )}
                        </>
                      ) : shownBottom === 'search' ? (
                        <>
                          <Toolbar.Content fill>
                            <SearchField />
                          </Toolbar.Content>
                          <Toolbar.Trailing>
                            <IconButton icon={<PlusLg />} iconSize="sm" accessibilityLabel="New order" />
                          </Toolbar.Trailing>
                        </>
                      ) : (
                        <Toolbar.Content fill>
                          <Button color="primary" block>
                            <PlusLg />
                            New order
                          </Button>
                        </Toolbar.Content>
                      )}
                    </Toolbar>
                  )
              : undefined
          }
        >
          {/* The segmented row shows the orders of its view */}
          <Rows view={segmented ? view : 'all'} />
        </PhonePage>
      </RNScreen>
      {/* The bottom bar's controls stand under the preview, on its side */}
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments
          name="bottom"
          options={android ? bottomOptions.filter((option) => option !== 'buttons') : bottomOptions}
          value={shownBottom}
          onChange={setBottom}
        />
        {shownBottom !== 'none' && (
          <Segments name="background (bottom)" options={BAR_BACKGROUNDS} value={bottomBackground} onChange={setBottomBackground} />
        )}
      </DemoControlsBottom>
    </>
  );
});

/**
 * A search field in a row under the title: under a large title on iOS, in the bar with an inline one. On Android the
 * row is the field a list screen keeps under its bar, a 40dp pill; Android has no large title, so the title stays
 * in the bar's row.
 */
export const SearchUnderTitle = docsDemo(function SearchUnderTitle() {
  const android = useNativePlatform() === 'android';
  const [query, setQuery] = useState('');
  const [titleStylePick, setTitleStyle] = useState<(typeof TITLE_STYLES)[number]>('large');
  const titleStyle = android ? 'inline' : titleStylePick;
  const [titleAlign, setTitleAlign] = useTitleAlign();
  const [subtitle, setSubtitle] = useState(false);
  // iOS: a tap on the row's field brings it up into the bar, beside a glass close, as UISearchController does
  const [opened, setActive] = useState(false);
  // Android has no such state: switched to Android, the bar is its own again
  const active = opened && !android;
  const field = (row: boolean) => (
    <Input
      variant="soft"
      pill
      inputMode="search"
      returnKeyType="search"
      placeholder="Search"
      accessibilityLabel="Search orders"
      startAdornment={<SearchSm />}
      value={query}
      onChangeText={setQuery}
      onClear={() => setQuery('')}
      autoFocus={!row}
      onFocus={row && !android ? () => setActive(true) : undefined}
    />
  );
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        {!android && <Segments name="titleStyle" options={TITLE_STYLES} value={titleStyle} onChange={setTitleStyle} />}
        {titleStyle === 'inline' && <Segments name="titleAlign" options={TITLE_ALIGNS} value={titleAlign} onChange={setTitleAlign} />}
        <DemoControlBoolean name="subtitle" value={subtitle} onChange={setSubtitle} />
      </div>
      <RNScreen screen grouped minHeight={640}>
        <PhonePage
          largeTitleRows={titleStyle === 'large' && !active ? 'search' : undefined}
          top={(scrolled, canvas, offset) =>
            active ? (
              <Toolbar scrolled={scrolled} canvasColor={canvas}>
                <Toolbar.Content fill>{field(false)}</Toolbar.Content>
                <Toolbar.Trailing>
                  <NavigationButton
                    action="close"
                    accessibilityLabel="Close search"
                    onPress={() => {
                      setQuery('');
                      setActive(false);
                    }}
                  />
                </Toolbar.Trailing>
              </Toolbar>
            ) : (
              <Toolbar
                titleStyle={titleStyle}
                titleAlign={titleStyle === 'inline' ? titleAlign : undefined}
                scrolled={scrolled}
                scrollY={offset}
                canvasColor={canvas}
              >
                <Toolbar.Title subtitle={subtitle ? '24 orders' : undefined}>Orders</Toolbar.Title>
                <Toolbar.Trailing>
                  <IconButton icon={android ? <DotsVertical /> : <DotsHorizontal />} accessibilityLabel="More" />
                </Toolbar.Trailing>
                <Toolbar.Row>{field(true)}</Toolbar.Row>
              </Toolbar>
            )
          }
        >
          <Rows />
        </PhonePage>
      </RNScreen>
    </>
  );
});

/**
 * A form's bars with disabled actions: Confirm, a prominent action, an icon button and one of a group. Android
 * forms lead with Back and confirm with Save, so there the form goes back where iOS writes Cancel and saves with a
 * label where iOS shows the check.
 */
export const Disabled = docsDemo(function Disabled() {
  const android = useNativePlatform() === 'android';
  const [disabled, setDisabled] = useState(true);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      <RNScreen screen grouped minHeight={640}>
        <PhonePage
          top={(scrolled, canvas) => (
            <Toolbar scrolled={scrolled} canvasColor={canvas}>
              <Toolbar.Leading>{android ? <NavigationButton action="back" /> : <Button variant="ghost">Cancel</Button>}</Toolbar.Leading>
              <Toolbar.Title>New order</Toolbar.Title>
              <Toolbar.Trailing>
                {/* Android confirms a form with Save, a short label in the bar's glass capsule, no accent; iOS with the check */}
                <NavigationButton action="confirm" accessibilityLabel="Save order" label="Save" disabled={disabled} />
              </Toolbar.Trailing>
            </Toolbar>
          )}
          bottom={(scrolled, canvas) =>
            android ? (
              // Android's main action at the bottom of a form: one wide button
              <Toolbar placement="bottom" scrolled={scrolled} canvasColor={canvas}>
                <Toolbar.Content fill>
                  <Button color="primary" block disabled={disabled}>
                    Place order
                  </Button>
                </Toolbar.Content>
              </Toolbar>
            ) : (
              <Toolbar placement="bottom" scrolled={scrolled} canvasColor={canvas}>
                <Toolbar.Leading>
                  <IconButton icon={<Tag />} accessibilityLabel="Add discount" disabled={disabled} />
                </Toolbar.Leading>
                <Toolbar.Content>
                  <Button color="primary" disabled={disabled}>
                    Place order
                  </Button>
                </Toolbar.Content>
                <Toolbar.Trailing>
                  <IconButton icon={<DotsHorizontal />} accessibilityLabel="More" />
                </Toolbar.Trailing>
              </Toolbar>
            )
          }
        >
          <FormRows />
        </PhonePage>
      </RNScreen>
    </>
  );
});

/**
 * A step of a flow in the bottom bar: `Toolbar.Label` between Previous and Next reads "3 of 10", a text in the bar's
 * glass on iOS as SwiftUI draws a toolbar Text (ref-app tb-status), plain on Android. Its digits keep one width.
 */
export const Label = docsDemo(function Label() {
  const [step, setStep] = useState(3);
  // Previous points to the start: right in a right-to-left layout
  const [back, forward] = I18nManager.isRTL
    ? [<ChevronRightLg key="back" />, <ChevronLeftLg key="forward" />]
    : [<ChevronLeftLg key="back" />, <ChevronRightLg key="forward" />];
  return (
    <RNScreen screen grouped minHeight={640}>
      <PhonePage
        top={(scrolled, canvas) => (
          <Toolbar scrolled={scrolled} canvasColor={canvas}>
            <Toolbar.Leading>
              <NavigationButton action="close" accessibilityLabel="Close quiz" />
            </Toolbar.Leading>
            <Toolbar.Title>Quiz</Toolbar.Title>
          </Toolbar>
        )}
        bottom={(scrolled, canvas) => (
          <Toolbar placement="bottom" scrolled={scrolled} canvasColor={canvas}>
            <Toolbar.Leading>
              <IconButton icon={back} accessibilityLabel="Previous question" disabled={step === 1} onPress={() => setStep(step - 1)} />
            </Toolbar.Leading>
            <Toolbar.Content>
              <Toolbar.Label>{`${step} of 10`}</Toolbar.Label>
            </Toolbar.Content>
            <Toolbar.Trailing>
              <IconButton icon={forward} accessibilityLabel="Next question" disabled={step === 10} onPress={() => setStep(step + 1)} />
            </Toolbar.Trailing>
          </Toolbar>
        )}
      >
        <List header={`Question ${step}`}>
          {['Mercury', 'Venus', 'Earth', 'Mars'].map((answer) => (
            <ListItem key={answer} label={answer} />
          ))}
        </List>
      </PhonePage>
    </RNScreen>
  );
});

/**
 * An opaque bar, `background="hard"`, over the orders: Back, the title with its count under it, and Search and More.
 * On Android it is the platform's classic bar, there whether or not the list is under it, its icons plain and the
 * title from the start; on iOS the bar turns opaque, with its hairline, once the list scrolls under it.
 */
export const OpaqueBar = docsDemo(function OpaqueBar() {
  const android = useNativePlatform() === 'android';
  const [subtitle, setSubtitle] = useState(true);
  const [titleAlignPick, setTitleAlign] = useState<ToolbarTitleAlign>();
  const titleAlign = titleAlignPick ?? (android ? 'start' : 'center');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="subtitle" value={subtitle} onChange={setSubtitle} />
        <Segments name="titleAlign" options={TITLE_ALIGNS} value={titleAlign} onChange={setTitleAlign} />
      </div>
      <RNScreen screen grouped minHeight={640}>
        <PhonePage
          top={(scrolled, canvas) => (
            <Toolbar background="hard" titleAlign={titleAlignPick} scrolled={scrolled} canvasColor={canvas}>
              <Toolbar.Leading>
                <NavigationButton action="back" />
              </Toolbar.Leading>
              <Toolbar.Title subtitle={subtitle ? '24 orders' : undefined}>Orders</Toolbar.Title>
              <Toolbar.Trailing>
                <Toolbar.Group aria-label="Order actions">
                  <IconButton icon={<SearchLg />} accessibilityLabel="Search" />
                  <IconButton icon={android ? <DotsVertical /> : <DotsHorizontal />} accessibilityLabel="More" />
                </Toolbar.Group>
              </Toolbar.Trailing>
            </Toolbar>
          )}
        >
          <Rows />
        </PhonePage>
      </RNScreen>
    </>
  );
});

type StackScreen = 'Mailboxes' | 'Inbox' | 'Message';
const STACK_ROWS: Record<StackScreen, { label: string; next?: StackScreen }[]> = {
  Mailboxes: [{ label: 'Inbox', next: 'Inbox' }, { label: 'VIP' }, { label: 'Flagged' }, { label: 'Drafts' }],
  Inbox: [{ label: 'Quarterly report', next: 'Message' }, { label: 'Team offsite' }, { label: 'Invoice 2041' }],
  Message: [{ label: 'From', next: undefined }, { label: 'To' }, { label: 'Attachments' }],
};
/** iOS 27.2's push: the card leaves 0.81 of its way each frame (τ ≈ 78ms), over about half a second */
const PUSH_MS = 500;
const pushEasing = (t: number) => (1 - Math.exp((-t * PUSH_MS) / 78)) / (1 - Math.exp(-PUSH_MS / 78));
/** Material's fade through: 300ms on its standard curve */
const FADE_THROUGH_MS = 300;

/**
 * A stack under one bar: Mailboxes, an inbox and a message, each a tap deeper, with Back to return. The bar stays over
 * the moves (`transition`, the bar it comes from and the move's progress): on iOS the titles travel with their screens
 * and the buttons stand still, Back fading in on the first push and staying on the second, the trailing button
 * crossfading; on Android the bar stays as its parts fade through with the screens.
 */
export const Stack = docsDemo(function Stack() {
  return (
    <RNScreen screen grouped minHeight={640}>
      <StackStage />
    </RNScreen>
  );
});

/** The stack itself, inside the phone's screen, where its theme and its canvas color are */
function StackStage() {
  const theme = useTheme();
  const android = theme.isAndroid;
  // With Reduce Motion the screens crossfade in place, as the bar does
  const reduced = theme.reducedMotion;
  // A right-to-left screen pushes from the left, as the bar does
  const sign = I18nManager.isRTL || (typeof document !== 'undefined' && document.documentElement.dir === 'rtl') ? -1 : 1;
  const canvas = useScreenCanvas();
  const [stack, setStack] = useState<StackScreen[]>(['Mailboxes']);
  const [move, setMove] = useState<{ from: StackScreen; to: StackScreen; direction: 'push' | 'back' } | null>(null);
  const [progress] = useState(() => new Animated.Value(1));
  const [width, setWidth] = useState(0);
  const [barHeight, setBarHeight] = useState(0);
  const current = stack[stack.length - 1];
  const run = (from: StackScreen, to: StackScreen, direction: 'push' | 'back', next: StackScreen[]) => {
    if (move) return;
    setStack(next);
    setMove({ from, to, direction });
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: android || reduced ? FADE_THROUGH_MS : PUSH_MS,
      easing: reduced ? Easing.linear : android ? Easing.bezier(0.2, 0, 0, 1) : pushEasing,
      useNativeDriver: false,
    }).start(() => setMove(null));
  };
  const back = () => run(current, stack[stack.length - 2], 'back', stack.slice(0, -1));
  // A screen's bar: Back below the first, the screen's title, its own trailing action
  const parts = (screen: StackScreen) => [
    screen === 'Mailboxes' ? null : (
      <Toolbar.Leading key="leading">
        <NavigationButton action="back" onPress={back} />
      </Toolbar.Leading>
    ),
    screen === 'Message' ? null : <Toolbar.Title key="title">{screen}</Toolbar.Title>,
    <Toolbar.Trailing key="trailing">
      {screen === 'Mailboxes' ? (
        <IconButton icon={android ? <DotsVertical /> : <DotsHorizontal />} accessibilityLabel="More" />
      ) : screen === 'Inbox' ? (
        <IconButton icon={<Filter />} accessibilityLabel="Filter" />
      ) : (
        <IconButton icon={android ? <ShareAndroid /> : <Share />} accessibilityLabel="Share" />
      )}
    </Toolbar.Trailing>,
  ];
  const page = (screen: StackScreen, style?: object) => (
    <Animated.View key={screen} style={[StyleSheet.absoluteFill, { backgroundColor: canvas }, style]}>
      <ScrollView contentContainerStyle={{ paddingTop: barHeight + (android ? 12 : 16), paddingHorizontal: android ? 12 : 16 }}>
        <List>
          {STACK_ROWS[screen].map((row) => (
            <ListItem
              key={row.label}
              label={row.label}
              chevron={row.next ? 'disclosure' : undefined}
              onPress={row.next ? () => run(screen, row.next!, 'push', [...stack, row.next!]) : undefined}
            />
          ))}
        </List>
      </ScrollView>
    </Animated.View>
  );
  // The screens of a move: on iOS the card over the screen under it, which goes a third as far; on Android the old
  // one fading out over the first 35% and the new one in over the rest from 92% of its size
  const pages = !move
    ? [page(current)]
    : reduced
      ? [
          page(move.from, { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }),
          page(move.to, { opacity: progress }),
        ]
      : android
      ? [
          page(move.from, { opacity: progress.interpolate({ inputRange: [0, 0.35], outputRange: [1, 0], extrapolate: 'clamp' }) }),
          page(move.to, {
            opacity: progress.interpolate({ inputRange: [0.35, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ scale: progress.interpolate({ inputRange: [0.35, 1], outputRange: [0.92, 1], extrapolate: 'clamp' }) }],
          }),
        ]
      : move.direction === 'push'
        ? [
            page(move.from, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -0.3 * sign * width] }) }] }),
            page(move.to, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [sign * width, 0] }) }] }),
          ]
        : [
            page(move.to, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-0.3 * sign * width, 0] }) }] }),
            page(move.from, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, sign * width] }) }] }),
          ];
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={(event: LayoutEvent) => setWidth(event.nativeEvent.layout.width)}>
      {pages}
      <View pointerEvents="box-none" onLayout={(event: LayoutEvent) => setBarHeight(event.nativeEvent.layout.height)} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <Toolbar
          canvasColor={canvas}
          transition={move ? { from: <Toolbar canvasColor={canvas}>{parts(move.from)}</Toolbar>, progress, direction: move.direction } : undefined}
        >
          {parts(current)}
        </Toolbar>
      </View>
    </View>
  );
}

/**
 * A conversation's bar: Back, and the conversation's picture and name, a press on them for its details; on Android
 * call and more at the end. iOS sets it as Messages does, Android as Google Messages.
 */
export const Conversation = docsDemo(function Conversation() {
  const android = useNativePlatform() === 'android';
  const [placement, setPlacement] = useState<(typeof AVATAR_PLACEMENTS)[number]>('end');
  return (
    <>
      <RNScreen screen minHeight={480}>
        <ToolbarInsetProvider>
          <ConversationScreen placement={placement} />
        </ToolbarInsetProvider>
      </RNScreen>
      {/* Android sets the picture from the start whatever the placement */}
      {android ? null : (
        <DemoControlsBottom style={controlsTableStyle}>
          <Segments name="avatarPlacement" options={AVATAR_PLACEMENTS} value={placement} onChange={setPlacement} />
        </DemoControlsBottom>
      )}
    </>
  );
});

const AVATAR_PLACEMENTS = ['top', 'start', 'end'] as const;

function ConversationScreen({ placement }: { placement: (typeof AVATAR_PLACEMENTS)[number] }) {
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [details, setDetails] = useState(0);
  // The conversation's gray canvas, under the white incoming bubbles and the bars' edges
  const canvas = messageCanvasColor(useTheme());
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: bar.bottom + 8 }}>
        <Message.Time day="Today" time="09:41" />
        <Message group="first">Are you free on Saturday?</Message>
        <Message group="last">The lake, if the weather holds</Message>
        {details > 0 ? <Message.System>{`Opened the details ${details === 1 ? 'once' : `${details} times`}`}</Message.System> : null}
      </ScrollView>
      <ChatBar placement={placement} canvasColor={canvas} onDetails={() => setDetails((count) => count + 1)} />
      <Composer floating canvasColor={canvas} value={text} onChangeText={setText} onSend={() => setText('')} addIcon={<Clip />} onAdd={() => undefined} onVoice={() => undefined} />
    </View>
  );
}
