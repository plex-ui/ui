import { useState, type ReactNode } from 'react';
import { Button, Tip } from '@plexui/react-native';
import { Bell, Filter } from '@plexui/react-native/icons';
import { View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';

const ACTIONS = ['none', 'one', 'two'] as const;
// How a phone draws the actions: rows of text under a separator, or the buttons as capsules
const MOBILE_ACTIONS = ['rows', 'buttons'] as const;
// A phone offers no sideways arrow, as the React page's Phone preview: a tip stands over or under its control
const ARROW_EDGES = ['none', 'top', 'bottom'] as const;

/**
 * The React page's Overview: the kit's notifications tip with every setting, on the grouped background. With an arrow,
 * the button it points at stands in the screen's middle and stays there (owner 29.11: «почему не по центру экрана
 * показать, чтобы не прыгала?»): the room over it and under it are as tall as the tip, which stands in one of them,
 * and closed, a button shows it again in the same room.
 */
export const Overview = docsDemo(function Overview() {
  const [icon, setIcon] = useState(true);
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
        icon={icon ? <Bell /> : undefined}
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

/** The React page's Popover: a popover tip under the Filter button, which shows and hides it. */
export const PopoverTip = docsDemo(function PopoverTip() {
  const [open, setOpen] = useState(false);
  return (
    <RNScreen minHeight={260}>
      <View style={{ alignItems: 'center' }}>
        <Tip.Popover open={open} onOpenChange={setOpen} title="Filter the list" description="Show only the items from the last week, month or year.">
          <Button color="secondary" variant="soft" onPress={() => setOpen(!open)} style={{ alignSelf: 'center' }}>
            <Filter />
            Filter
          </Button>
        </Tip.Popover>
      </View>
    </RNScreen>
  );
});
