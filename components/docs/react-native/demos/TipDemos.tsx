import { useEffect, useState, type ReactNode } from 'react';
import { Button, List, ListItem, Tip } from '@plexui/react-native';
import { Bell, Filter, Search } from '@plexui/react-native/icons';
import { View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { usePreviewEmbed } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';

const ACTIONS = ['none', 'one', 'two'] as const;
// How a phone draws the actions: rows of text under a separator, or the buttons as capsules
const MOBILE_ACTIONS = ['rows', 'buttons'] as const;
// A phone offers no sideways arrow, as the React page's Phone preview: a tip stands over or under its control
const ARROW_EDGES = ['none', 'top', 'bottom'] as const;
// The icon's size: a small symbol on the title's line, a larger symbol, or an image (here an app's icon) beside the text
const ICON_SIZES = ['small', 'symbol', 'image'] as const;

/** A picture of the app's own for the `image` size: its icon, a rounded square in its own colors, 64 across. */
function AppIcon() {
  return (
    <View style={{ width: 64, height: 64, borderRadius: 14.4, borderCurve: 'continuous', backgroundColor: '#ff3b30', alignItems: 'center', justifyContent: 'center' }}>
      <Bell size={38} color="#ffffff" />
    </View>
  );
}

/**
 * The React page's Overview: the kit's notifications tip with every setting, on the grouped background. With an arrow,
 * the button it points at stands in the screen's middle and stays there (owner 29.11: «почему не по центру экрана
 * показать, чтобы не прыгала?»): the room over it and under it are as tall as the tip, which stands in one of them,
 * and closed, a button shows it again in the same room.
 */
export const Overview = docsDemo(function Overview() {
  const [icon, setIcon] = useState(true);
  const [iconSize, setIconSize] = useState<(typeof ICON_SIZES)[number]>('small');
  const [onClose, setOnClose] = useState(true);
  const [actions, setActions] = useState<(typeof ACTIONS)[number]>('none');
  const [mobileActions, setMobileActions] = useState<(typeof MOBILE_ACTIONS)[number]>('rows');
  const [arrowEdge, setArrowEdge] = useState<(typeof ARROW_EDGES)[number]>('none');
  const [shown, setShown] = useState(true);
  // The tip's height, kept while it is closed: the room on each side of the button
  const [tipHeight, setTipHeight] = useState(0);
  const tip = shown ? (
    <View
      style={{ alignSelf: 'stretch' }}
      onLayout={(event: { nativeEvent: { layout: { height: number } } }) => {
        const height = Math.round(event.nativeEvent.layout.height);
        setTipHeight((prev) => (prev === height ? prev : height));
      }}
    >
      <Tip
        icon={icon ? iconSize === 'image' ? <AppIcon /> : <Bell /> : undefined}
        iconSize={icon ? iconSize : undefined}
        title="Turn on notifications"
        description="Get a message when someone replies to your post or mentions you."
        onClose={onClose ? () => setShown(false) : undefined}
        actions={
          actions === 'none' ? undefined : (
            <>
              {actions === 'two' && (
                <Button color="secondary" variant="soft" size="sm" pill>
                  Not now
                </Button>
              )}
              <Button color="primary" variant={actions === 'two' ? 'solid' : 'soft'} size="sm" pill>
                Turn on
              </Button>
            </>
          )
        }
        mobileActions={actions === 'none' ? undefined : mobileActions}
        arrowEdge={arrowEdge === 'none' ? undefined : arrowEdge}
      />
    </View>
  ) : (
    <Button color="secondary" variant="soft" onPress={() => setShown(true)} style={{ alignSelf: 'center' }}>
      Show the tip again
    </Button>
  );
  const room = (side: 'over' | 'under', content: ReactNode) => (
    <View style={{ alignSelf: 'stretch', alignItems: 'center', minHeight: tipHeight + 4, justifyContent: side === 'over' ? 'flex-end' : 'flex-start', [side === 'over' ? 'paddingBottom' : 'paddingTop']: 4 }}>{content}</View>
  );
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="icon" value={icon} onChange={setIcon} />
        {icon && <Segments name="iconSize" options={ICON_SIZES} value={iconSize} onChange={setIconSize} />}
        <DemoControlBoolean name="onClose" value={onClose} onChange={setOnClose} />
        <Segments name="actions" options={ACTIONS} value={actions} onChange={setActions} />
        {actions !== 'none' && <Segments name="mobileActions" options={MOBILE_ACTIONS} value={mobileActions} onChange={setMobileActions} />}
        <Segments name="arrowEdge" options={ARROW_EDGES} value={arrowEdge} onChange={setArrowEdge} />
      </div>
      <RNScreen grouped>
        <View style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
          {arrowEdge === 'none' ? (
            tip
          ) : (
            <>
              {room('over', arrowEdge === 'bottom' ? tip : null)}
              <Button color="secondary" variant="soft" uniform pill accessibilityLabel="Notifications" style={{ alignSelf: 'center' }}>
                <Bell />
              </Button>
              {room('under', arrowEdge === 'top' ? tip : null)}
            </>
          )}
        </View>
      </RNScreen>
    </>
  );
});

// TipKit's popover tip stands over or under its control
const SIDES = ['top', 'bottom'] as const;
// The tip on iOS's glass, or on the opaque surface iOS draws it on with Reduce Transparency
const MATERIALS = ['glass', 'solid'] as const;

/**
 * The React page's Popover, with every setting of a popover tip (owner 29.11: «тут настроек не будет???»): a symbol,
 * Close, the actions and the side of the Filter button it shows on. The button stands in the screen's middle, so the
 * tip has room on either side. The phone preview opens with the tip shown; inline on a narrow page, where the tip's
 * overlay would cover the page, the button shows it, and shows and hides it everywhere.
 */
export const PopoverTip = docsDemo(function PopoverTip() {
  const [open, setOpen] = useState(false);
  const embed = usePreviewEmbed() !== null;
  useEffect(() => {
    setOpen(embed);
  }, [embed]);
  const [icon, setIcon] = useState(false);
  const [closeButton, setCloseButton] = useState(true);
  const [actions, setActions] = useState<(typeof ACTIONS)[number]>('none');
  const [mobileActions, setMobileActions] = useState<(typeof MOBILE_ACTIONS)[number]>('rows');
  const [side, setSide] = useState<(typeof SIDES)[number]>('bottom');
  const [material, setMaterial] = useState<(typeof MATERIALS)[number]>('glass');
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="icon" value={icon} onChange={setIcon} />
        <DemoControlBoolean name="closeButton" value={closeButton} onChange={setCloseButton} />
        <Segments name="actions" options={ACTIONS} value={actions} onChange={setActions} />
        {actions !== 'none' && <Segments name="mobileActions" options={MOBILE_ACTIONS} value={mobileActions} onChange={setMobileActions} />}
        <Segments name="side" options={SIDES} value={side} onChange={setSide} />
        <Segments name="material" options={MATERIALS} value={material} onChange={setMaterial} />
      </div>
      <RNScreen minHeight={440}>
        <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Tip.Popover
            open={open}
            onOpenChange={setOpen}
            side={side}
            closeButton={closeButton}
            material={material}
            icon={icon ? <Filter /> : undefined}
            title="Filter the list"
            description="Show only the items from the last week, month or year."
            actions={
              actions === 'none' ? undefined : (
                <>
                  {actions === 'two' && (
                    <Button color="secondary" variant="soft" size="sm" pill onPress={() => setOpen(false)}>
                      Not now
                    </Button>
                  )}
                  <Button color="primary" variant={actions === 'two' ? 'solid' : 'soft'} size="sm" pill onPress={() => setOpen(false)}>
                    Show filters
                  </Button>
                </>
              )
            }
            mobileActions={actions === 'none' ? undefined : mobileActions}
          >
            <Button color="secondary" variant="soft" onPress={() => setOpen(!open)} style={{ alignSelf: 'center' }}>
              <Filter />
              Filter
            </Button>
          </Tip.Popover>
        </View>
      </RNScreen>
    </>
  );
});

/**
 * A tour's inline tips in one place (a peer session 30.11, tip-inline-motion): Tip.Group shows the tip of the step,
 * each Close takes the tour on, the next tip takes the closed one's place and the last goes, the list under them moving
 * with the platform's motion. A button starts the tour again.
 */
export const Group = docsDemo(function Group() {
  const [step, setStep] = useState(0);
  const next = () => setStep((now) => now + 1);
  return (
    <RNScreen grouped>
      <View style={{ alignSelf: 'stretch' }}>
        <Tip.Group spacing={20}>
          {step === 0 ? (
            <Tip key="filter" icon={<Filter />} title="Filter the list" description="Show only the items from the last week, month or year." onClose={next} />
          ) : step === 1 ? (
            <Tip key="search" icon={<Search />} title="Search the list" onClose={next} />
          ) : null}
        </Tip.Group>
        <List>
          <ListItem label="Inbox" />
          <ListItem label="Drafts" />
          <ListItem label="Archive" />
        </List>
        <Button color="secondary" variant="soft" disabled={step === 0} onPress={() => setStep(0)} style={{ alignSelf: 'center', marginTop: 20 }}>
          Start the tour again
        </Button>
      </View>
    </RNScreen>
  );
});
