'use client';

import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Button } from '@plexui/ui/components/Button';
import { Bell, Filter } from '@plexui/ui/components/Icon';
import { Tip } from '@plexui/ui/components/Tip';
import { controlsTableStyle, DemoControlBoolean, Segments } from './ButtonDemos';
import { PhoneRowsStage, usePhoneRows } from './PhoneRows';
import { usePhoneViewport } from './PreviewEmbed';

// On a phone the preview stands on the grouped surface; an inline tip is TipKit's gray card, which reads on it too
function Stage({ children }: { children: ReactElement }) {
  const phone = usePhoneRows();
  return phone ? (
    <PhoneRowsStage>{children}</PhoneRowsStage>
  ) : (
    <div data-demo-stage className="flex-1 flex flex-col items-center justify-center py-12 w-full">{children}</div>
  );
}

const ACTIONS = ['none', 'one', 'two'] as const;
// How a phone draws the actions: rows of text under a separator, or the buttons as capsules
const MOBILE_ACTIONS = ['rows', 'buttons'] as const;
const ARROW_EDGES = ['none', 'top', 'bottom', 'left', 'right'] as const;
// A phone offers no sideways arrow: no iOS screen sets a control beside a card of a grouped list, while a tip over or
// under its control is TipKit's own
const PHONE_ARROW_EDGES = ['none', 'top', 'bottom'] as const;

/**
 * The Overview, with every setting of an inline tip: what the page's examples once showed one by one (Actions,
 * Buttons on a phone, Arrow) are its settings (owner 11.11: «в первом примере можно сразу показать все со всеми
 * настройками»). One tip, the kit's notifications tip, carries them all. With an arrow, the button it points at
 * stands on that side. `mobileActions` acts only on a phone, so only the Phone preview offers it.
 */
export function TipOverviewDemo() {
  const [icon, setIcon] = useState(true);
  const [onClose, setOnClose] = useState(true);
  const [actions, setActions] = useState<(typeof ACTIONS)[number]>('none');
  const [mobileActions, setMobileActions] = useState<(typeof MOBILE_ACTIONS)[number]>('rows');
  const [arrowEdge, setArrowEdge] = useState<(typeof ARROW_EDGES)[number]>('none');
  const [shown, setShown] = useState(true);
  const phone = usePhoneRows();
  // A sideways arrow chosen on desktop shows as none on a phone
  const edge = phone && (arrowEdge === 'left' || arrowEdge === 'right') ? 'none' : arrowEdge;
  const sideways = edge === 'left' || edge === 'right';
  const before = edge === 'top' || edge === 'left';
  const control = edge !== 'none' && (
    <Button color="secondary" variant="soft" uniform pill aria-label="Notifications" className="shrink-0">
      <Bell />
    </Button>
  );
  // The tip's height, kept while it is closed: the room on each side of the button
  const [tipHeight, setTipHeight] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const measure = useCallback((node: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!node) return;
    observer.current = new ResizeObserver(() => setTipHeight(Math.round(node.getBoundingClientRect().height)));
    observer.current.observe(node);
  }, []);
  const card = (className: string) => (
    <Tip
      icon={icon ? <Bell /> : undefined}
      title="Turn on notifications"
      description="Get a message when someone replies to your post or mentions you."
      onClose={onClose ? () => setShown(false) : undefined}
      actions={actions === 'none' ? undefined : (
        <>
          {actions === 'two' && <Button color="secondary" variant="soft" size="sm" pill>Not now</Button>}
          <Button color="primary" variant={actions === 'two' ? 'solid' : 'soft'} size="sm" pill>Turn on</Button>
        </>
      )}
      mobileActions={actions === 'none' ? undefined : mobileActions}
      arrowEdge={edge === 'none' ? undefined : edge}
      className={className}
    />
  );
  const again = <Button color="secondary" variant="soft" onClick={() => setShown(true)}>Show the tip again</Button>;
  // Over or under the button the tip is measured, so the rooms keep its height while it is closed
  const tip = shown ? <div ref={measure} className="w-full">{card('w-full')}</div> : again;
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="icon" value={icon} onChange={setIcon} />
        <DemoControlBoolean name="onClose" value={onClose} onChange={setOnClose} />
        <Segments name="actions" options={ACTIONS} value={actions} onChange={setActions} />
        {actions !== 'none' && <Segments name="mobileActions" options={MOBILE_ACTIONS} value={mobileActions} onChange={setMobileActions} phoneOnly />}
        <Segments name="arrowEdge" options={phone ? PHONE_ARROW_EDGES : ARROW_EDGES} value={edge} onChange={setArrowEdge} />
      </div>
      <Stage>
        {sideways ? (
          <div className="flex w-full md:max-w-[360px] flex-row items-center gap-1">
            {before && control}
            {shown ? card('min-w-0 flex-1') : again}
            {!before && control}
          </div>
        ) : edge === 'none' ? (
          <div className="flex w-full md:max-w-[360px] flex-col items-center">{shown ? card('w-full') : again}</div>
        ) : (
          // The button stays in its place (owner 29.11: «почему не по центру экрана показать, чтобы не прыгала?»):
          // the room over it and under it are as tall as the tip, which stands in one of them
          <div className="flex w-full md:max-w-[360px] flex-col items-center">
            <div className="flex w-full flex-col items-center justify-end pb-1" style={{ minHeight: tipHeight + 4 }}>{edge === 'bottom' && tip}</div>
            {control}
            <div className="flex w-full flex-col items-center justify-start pt-1" style={{ minHeight: tipHeight + 4 }}>{edge === 'top' && tip}</div>
          </div>
        )}
      </Stage>
    </>
  );
}

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
// TipKit's popover tip stands over or under its control on a phone
const PHONE_SIDES = ['top', 'bottom'] as const;
// A phone's tip on glass, or on the opaque surface iOS draws it on with Reduce Transparency
const MATERIALS = ['glass', 'solid'] as const;

/**
 * The Popover, with every setting of a popover tip (owner 29.11: «тут настроек не будет???»): a symbol, Close, the
 * actions and the side of the Filter button it shows on. The button stands in the stage's middle, so the tip has room
 * on either side. The Phone preview opens with the tip shown, as a phone screen offers it; elsewhere the button shows
 * it (a press outside, a control too, closes it).
 */
export function TipPopoverDemo() {
  const phone = usePhoneRows();
  const [open, setOpen] = useState(false);
  const [icon, setIcon] = useState(false);
  const [closeButton, setCloseButton] = useState(true);
  const [actions, setActions] = useState<(typeof ACTIONS)[number]>('none');
  const [mobileActions, setMobileActions] = useState<(typeof MOBILE_ACTIONS)[number]>('rows');
  const [side, setSide] = useState<(typeof SIDES)[number]>('bottom');
  const [material, setMaterial] = useState<(typeof MATERIALS)[number]>('glass');
  // Only the Phone preview opens it by itself: the page's own breakpoint reads narrow until it has measured, and a
  // desktop page would show the tip before the button is pressed
  const preview = usePhoneViewport();
  useEffect(() => {
    setOpen(preview);
  }, [preview]);
  // A sideways side chosen on desktop shows as bottom on a phone
  const shownSide = phone && (side === 'left' || side === 'right') ? 'bottom' : side;
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="icon" value={icon} onChange={setIcon} />
        <DemoControlBoolean name="closeButton" value={closeButton} onChange={setCloseButton} />
        <Segments name="actions" options={ACTIONS} value={actions} onChange={setActions} />
        {actions !== 'none' && <Segments name="mobileActions" options={MOBILE_ACTIONS} value={mobileActions} onChange={setMobileActions} phoneOnly />}
        <Segments name="side" options={phone ? PHONE_SIDES : SIDES} value={shownSide} onChange={setSide} />
        <Segments name="material" options={MATERIALS} value={material} onChange={setMaterial} phoneOnly />
      </div>
      <div data-demo-stage className="flex-1 flex flex-col items-center justify-center py-12 w-full min-h-[440px]">
        <Tip.Popover
          open={open}
          onOpenChange={setOpen}
          side={shownSide}
          closeButton={closeButton}
          material={material}
          icon={icon ? <Filter /> : undefined}
          title="Filter the list"
          description="Show only the items from the last week, month or year."
          actions={actions === 'none' ? undefined : (
            <>
              {actions === 'two' && <Button color="secondary" variant="soft" size="sm" pill onClick={() => setOpen(false)}>Not now</Button>}
              <Button color="primary" variant={actions === 'two' ? 'solid' : 'soft'} size="sm" pill onClick={() => setOpen(false)}>Show filters</Button>
            </>
          )}
          mobileActions={actions === 'none' ? undefined : mobileActions}
        >
          <Button color="secondary" variant="soft" onClick={() => setOpen(!open)}>
            <Filter />
            Filter
          </Button>
        </Tip.Popover>
      </div>
    </>
  );
}
