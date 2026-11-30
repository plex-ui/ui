import { useState, type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';
import { Button, IconButton, List as Rows, ListItem, Menu, NavigationButton, Toolbar } from '@plexui/react-native';
import {
  CheckCircle,
  Copy,
  DotsHorizontal,
  EditPencil,
  FileDocument,
  Filter,
  Folder,
  FolderPlus,
  List,
  RemoveTrash,
  VideoGrid,
} from '@plexui/react-native/icons';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { usePreviewEmbed } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { MoreIcon } from './MoreIcon';
import { PhonePage } from './ToolbarDemos';

/**
 * A menu example on a phone, as the React page's Phone preview draws it: a screen whose menu opens from the More
 * button of its top bar, under the large title named by the example, as iOS opens the menu of an album in Photos. The
 * menu stands open when the screen appears, until it closes; the More button opens it again.
 */
function MenuScreen({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  // Open with the phone preview. Inline on a narrow page it waits for a press: an open menu's layer covers the whole
  // window, so it would hold the page still from the start
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState(embed);
  return (
    <RNScreen screen minHeight={560}>
      <Toolbar titleStyle="large">
        <Toolbar.Title>{title}</Toolbar.Title>
        <Toolbar.Trailing>
          <Menu open={open} onOpenChange={setOpen}>
            <Menu.Trigger>
              <Button color="secondary" variant="soft" uniform accessibilityLabel="More">
                <MoreIcon />
              </Button>
            </Menu.Trigger>
            <Menu.Content align="end" aria-label={label}>
              {children}
            </Menu.Content>
          </Menu>
        </Toolbar.Trailing>
      </Toolbar>
    </RNScreen>
  );
}

const noop = () => {};

/**
 * A folder's menu, as Files opens it on iOS: actions with their symbols, then the view and the sort order as options,
 * Date with its order under it while it is the chosen sort. Every setting of a menu is a control: `icons` takes the
 * symbols away, `checkmarks` the options (and with them the checkmark column), `labels` names the groups of options,
 * `submenu` adds Group by, which opens its submenu (unrolling from its row on iOS, in the popup's place behind Back on
 * Android), `disabled` dims Select (an empty folder), and `danger` adds Delete folder last, in the danger color.
 */
export const Overview = docsDemo(function Overview() {
  const [icons, setIcons] = useState(true);
  const [checkmarks, setCheckmarks] = useState(true);
  const [labels, setLabels] = useState(false);
  const [submenu, setSubmenu] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [danger, setDanger] = useState(false);
  const [view, setView] = useState('list');
  const [sort, setSort] = useState('date');
  const [group, setGroup] = useState('date');
  const groups = [
    { value: 'none', label: 'None' },
    { value: 'kind', label: 'Kind' },
    { value: 'date', label: 'Date' },
  ];
  const sorts = [
    { value: 'name', label: 'Name' },
    { value: 'date', label: 'Date' },
    { value: 'size', label: 'Size' },
  ];
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="icons" value={icons} onChange={setIcons} />
        <DemoControlBoolean name="checkmarks" value={checkmarks} onChange={setCheckmarks} />
        {checkmarks && <DemoControlBoolean name="labels" value={labels} onChange={setLabels} />}
        {checkmarks && <DemoControlBoolean name="submenu" value={submenu} onChange={setSubmenu} />}
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
        <DemoControlBoolean name="danger" value={danger} onChange={setDanger} />
      </div>
      <MenuScreen title="Overview" label="Downloads">
        <Menu.Item icon={icons ? <CheckCircle /> : undefined} disabled={disabled} onSelect={noop}>
          Select
        </Menu.Item>
        <Menu.Item icon={icons ? <FolderPlus /> : undefined} onSelect={noop}>
          New folder
        </Menu.Item>
        {checkmarks && (
          <>
            <Menu.Separator />
            {labels && <Menu.Label>View</Menu.Label>}
            <Menu.Item icon={icons ? <VideoGrid /> : undefined} checked={view === 'icons'} onSelect={() => setView('icons')}>
              Icons
            </Menu.Item>
            <Menu.Item icon={icons ? <List /> : undefined} checked={view === 'list'} onSelect={() => setView('list')}>
              List
            </Menu.Item>
            <Menu.Separator />
            {labels && <Menu.Label>Sort by</Menu.Label>}
            {sorts.map((option) => (
              <Menu.Item
                key={option.value}
                checked={sort === option.value}
                description={option.value === 'date' && sort === 'date' ? 'Newest to oldest' : undefined}
                onSelect={() => setSort(option.value)}
              >
                {option.label}
              </Menu.Item>
            ))}
            {submenu && (
              <>
                <Menu.Separator />
                <Menu.Sub>
                  <Menu.SubTrigger>Group by</Menu.SubTrigger>
                  <Menu.SubContent>
                    {groups.map((option) => (
                      <Menu.Item key={option.value} checked={group === option.value} onSelect={() => setGroup(option.value)}>
                        {option.label}
                      </Menu.Item>
                    ))}
                  </Menu.SubContent>
                </Menu.Sub>
              </>
            )}
          </>
        )}
        {danger && (
          <>
            <Menu.Separator />
            <Menu.Item icon={icons ? <RemoveTrash /> : undefined} danger onSelect={noop}>
              Delete folder
            </Menu.Item>
          </>
        )}
      </MenuScreen>
    </>
  );
});

const DEVICES = [
  { id: 'laptop', name: 'Work laptop', detail: 'Last active today at 9:41' },
  { id: 'phone', name: 'Phone', detail: 'Last active yesterday' },
  { id: 'tablet', name: 'Tablet', detail: 'Last active 3 days ago' },
];

/**
 * A menu from a List row: each signed-in device ends in More, whose menu renames it or signs it out. On Android the
 * screen dims around the row, which stays lit, and the popup stands under it at its end; on iOS the menu opens at its
 * button. `menu` makes the whole row the menu's one button (ListItem's `menu`), its More a mark at the end, where off
 * it is a button of its own in the row's `trailing`. In the phone preview the first device's menu stands open.
 */
export const FromRow = docsDemo(function FromRow() {
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState<string | null>(embed ? DEVICES[0].id : null);
  const [whole, setWhole] = useState(false);
  const actions = (device: (typeof DEVICES)[number]) => (
    <Menu.Content align="end" aria-label={`${device.name} actions`}>
      <Menu.Item icon={<EditPencil />} onSelect={noop}>
        Rename
      </Menu.Item>
      <Menu.Item icon={<RemoveTrash />} danger onSelect={noop}>
        Sign out
      </Menu.Item>
    </Menu.Content>
  );
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="menu" value={whole} onChange={setWhole} />
      </div>
      <RNScreen screen grouped minHeight={560}>
        <PhonePage
          top={(scrolled, canvas) => (
            <Toolbar scrolled={scrolled} canvasColor={canvas}>
              <Toolbar.Leading>
                <NavigationButton action="back" />
              </Toolbar.Leading>
              <Toolbar.Title>Devices</Toolbar.Title>
            </Toolbar>
          )}
        >
          <Rows footer="Sign out of a device you no longer use.">
            {DEVICES.map((device) =>
              whole ? (
                <ListItem
                  key={device.id}
                  label={device.name}
                  description={device.detail}
                  menuOpen={open === device.id}
                  onMenuOpenChange={(next: boolean) => setOpen(next ? device.id : null)}
                  menu={actions(device)}
                />
              ) : (
                <ListItem
                  key={device.id}
                  label={device.name}
                  description={device.detail}
                  trailing={
                    <Menu open={open === device.id} onOpenChange={(next: boolean) => setOpen(next ? device.id : null)}>
                      <Menu.Trigger>
                        <IconButton icon={<MoreIcon />} accessibilityLabel={`More for ${device.name}`} />
                      </Menu.Trigger>
                      {actions(device)}
                    </Menu>
                  }
                />
              ),
            )}
          </Rows>
        </PhonePage>
      </RNScreen>
    </>
  );
});

/**
 * A wide capsule's menu at the foot of the screen, as Notes opens New: with no `align` the menu stands where UIKit puts
 * it, centred on a button in the middle of the screen, and it opens up over the button, since there is no room under
 * it, growing from the button up toward the screen's middle, its items listed from the button (Document nearest it). In
 * the phone preview it stands open.
 */
export const FromButton = docsDemo(function FromButton() {
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState(embed);
  return (
    <RNScreen screen minHeight={560}>
      <PhonePage
        top={(scrolled, canvas) => (
          <Toolbar scrolled={scrolled} canvasColor={canvas}>
            <Toolbar.Leading>
              <NavigationButton action="back" />
            </Toolbar.Leading>
            <Toolbar.Title>Documents</Toolbar.Title>
          </Toolbar>
        )}
        bottom={() => (
          <View style={{ paddingHorizontal: 20, paddingBottom: 34 }}>
            <Menu open={open} onOpenChange={setOpen}>
              <Menu.Trigger style={{ alignSelf: 'stretch' }}>
                <Button size="3xl" pill block>
                  New
                </Button>
              </Menu.Trigger>
              <Menu.Content aria-label="New">
                <Menu.Item icon={<FileDocument />} onSelect={noop}>
                  Document
                </Menu.Item>
                <Menu.Item icon={<FolderPlus />} onSelect={noop}>
                  Folder
                </Menu.Item>
                <Menu.Item icon={<Copy />} onSelect={noop}>
                  Paste
                </Menu.Item>
              </Menu.Content>
            </Menu>
          </View>
        )}
      >
        <View />
      </PhonePage>
    </RNScreen>
  );
});

/** A bar button's menu, its items given as its own children so a menu opened up lists them from its button. */
function BarMenu({ label, icon, open, onOpenChange }: { label: string; icon: ComponentProps<typeof IconButton>['icon']; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <Menu.Trigger>
        <IconButton icon={icon} accessibilityLabel={label} />
      </Menu.Trigger>
      <Menu.Content aria-label={label}>
        <Menu.Item icon={<CheckCircle />} onSelect={noop}>
          Select
        </Menu.Item>
        <Menu.Item icon={<VideoGrid />} onSelect={noop}>
          View as Gallery
        </Menu.Item>
        <Menu.Separator />
        <Menu.Item icon={<RemoveTrash />} danger onSelect={noop}>
          Delete All
        </Menu.Item>
      </Menu.Content>
    </Menu>
  );
}

/**
 * The menus of a top bar's and a bottom bar's buttons, as iOS 27.2 sets each on its button's corner and grows it from
 * there toward the screen's middle; a bottom bar's, opened up, lists its items from the button. In the phone preview
 * the bottom bar's leading menu stands open.
 */
export const FromBar = docsDemo(function FromBar() {
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState(embed);
  return (
    <RNScreen screen minHeight={560}>
      <PhonePage
        top={(scrolled, canvas) => (
          <Toolbar scrolled={scrolled} canvasColor={canvas}>
            <Toolbar.Leading>
              <BarMenu label="Filter" icon={<Filter />} />
            </Toolbar.Leading>
            <Toolbar.Title>Notes</Toolbar.Title>
            <Toolbar.Trailing>
              <BarMenu label="More" icon={<DotsHorizontal />} />
            </Toolbar.Trailing>
          </Toolbar>
        )}
        bottom={(scrolled, canvas) => (
          <Toolbar placement="bottom" scrolled={scrolled} canvasColor={canvas}>
            <Toolbar.Leading>
              <BarMenu label="Folders" icon={<Folder />} open={open} onOpenChange={setOpen} />
            </Toolbar.Leading>
            <Toolbar.Trailing>
              <BarMenu label="Compose" icon={<EditPencil />} />
            </Toolbar.Trailing>
          </Toolbar>
        )}
      >
        <View />
      </PhonePage>
    </RNScreen>
  );
});
