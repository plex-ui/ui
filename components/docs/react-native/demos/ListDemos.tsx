import { useState, type ReactNode } from 'react';
import { Avatar, Button, Checkbox, List, ListDisclosure, ListItem, Menu, NavigationButton, ReactionChip, Switch, Toolbar, useTheme } from '@plexui/react-native';
import { Calendar, Clock, Globe } from '@plexui/react-native/icons';
import { View } from 'react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';
import { useNativePlatform } from '../platform';
import { PhonePage } from './ToolbarDemos';

type Row = { id: string; label: string; choices: string[]; description?: string; disabled?: boolean; placement?: 'end' | 'below' | 'auto' };

/** The drill-in rows of the React NavigationRow Overview, a Calendar app's settings, and the choices each one opens */
const GENERAL_ROWS: Row[] = [
  { id: 'timeZone', label: 'Time zone', choices: ['Automatic', 'London', 'New York', 'Tokyo'] },
  { id: 'weekStart', label: 'Start week on', choices: ['Monday', 'Sunday', 'Saturday'] },
  { id: 'dayStart', label: 'Day starts at', choices: ['7:00 AM', '8:00 AM', '9:00 AM', '10:00 AM'] },
];
const EVENT_ROWS: Row[] = [
  // A row with a value takes no description, as in iOS Settings: what the row means goes in the section's footer
  { id: 'sync', label: 'Sync', choices: ['1 month back', '3 months back', '6 months back', 'All events'] },
  { id: 'calendar', label: 'Default calendar', choices: ['Work', 'Home', 'Family'], disabled: true },
  { id: 'alerts', label: 'Default alerts', choices: ['At time of event, 15 minutes before, 1 day before', '15 minutes before', 'None'], placement: 'auto' },
];
const ROWS = [...GENERAL_ROWS, ...EVENT_ROWS];
const FIRST_CHOICES = Object.fromEntries(ROWS.map((row) => [row.id, row.choices[0]])) as Record<string, string>;

const SURFACES = ['grouped', 'plain', 'inset'] as const;

/**
 * The space between two sections on iOS, as the React FieldGroup stacks its groups on a phone (FieldGroup.module.css,
 * iOS 26 Settings): 35 from rows to rows, less what a footer before or a header of the section already takes. List
 * leaves the space between sections to the screen; on Android the cards stand 12 apart, and a footer's own 17 under
 * it parts it from the next card.
 */
function sectionGap(android: boolean, { afterFooter = false, header = false, plain = false }: { afterFooter?: boolean; header?: boolean; plain?: boolean }) {
  // A plain list on Android: a header's band or a footer parts the sections, else a 12dp gray band
  if (android && plain) return afterFooter || header ? 0 : 12;
  if (android) return afterFooter ? 0 : 12;
  return 35 - (afterFooter ? 17.33 : 0) - (header ? (afterFooter ? 11.33 : 18.67) : 0);
}

/**
 * The Overview, every setting of a List and its rows on one screen of a Calendar app's settings, after the React
 * NavigationRow Overview (Time zone, Start week on and Day starts at; Sync, Default calendar disabled and Default
 * alerts with a long value): each row opens the page of its choices. A switch with its description ends the second
 * section (iOS pairs a description with a control, never with a value), and Sign out stands red in a section of its own.
 */
export const Overview = docsDemo(function Overview() {
  const theme = useTheme();
  const android = useNativePlatform() === 'android';
  const [surface, setSurface] = useState<(typeof SURFACES)[number]>('grouped');
  const [header, setHeader] = useState(false);
  const [footer, setFooter] = useState(false);
  const [leading, setLeading] = useState(false);
  const [description, setDescription] = useState(true);
  const [disclosure, setDisclosure] = useState(true);
  const [disabled, setDisabled] = useState(true);
  const [values, setValues] = useState(FIRST_CHOICES);
  const [weekNumbers, setWeekNumbers] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const row = ROWS.find((item) => item.id === open);
  // The symbols of the first section, each on a tile of its own color as in iOS Settings
  const symbols: Record<string, { icon: ReactNode; color: string }> = {
    timeZone: { icon: <Globe />, color: theme.color('--color-background-info-solid') },
    weekStart: { icon: <Calendar />, color: theme.color('--color-background-danger-solid') },
    dayStart: { icon: <Clock />, color: theme.color('--color-background-success-solid') },
  };
  // A plain list runs across the screen; on Android the space between its sections is gray
  const plainList = surface === 'plain';
  const gapFill = plainList && android ? theme.colors.groupedBackground : undefined;
  const item = ({ id, label, description: note, disabled: off, placement }: Row) => (
    <ListItem
      key={id}
      label={label}
      value={values[id]}
      valuePlacement={placement}
      description={description ? note : undefined}
      leading={leading ? symbols[id]?.icon : undefined}
      leadingColor={leading ? symbols[id]?.color : undefined}
      disclosure={disclosure}
      disabled={disabled && off}
      onPress={() => setOpen(id)}
    />
  );
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="surface" options={SURFACES} value={surface} onChange={setSurface} />
        <DemoControlBoolean name="header" value={header} onChange={setHeader} />
        <DemoControlBoolean name="footer" value={footer} onChange={setFooter} />
        <DemoControlBoolean name="leading" value={leading} onChange={setLeading} />
        <DemoControlBoolean name="description" value={description} onChange={setDescription} />
        {/* Android rows have no chevron */}
        {!android && <DemoControlBoolean name="disclosure" value={disclosure} onChange={setDisclosure} />}
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      <RNScreen screen grouped={surface === 'grouped'} minHeight={640}>
        {row ? (
          // The page a row opens: its choices, the current one checked, and Back to the list. A pick moves the check and
          // stays, as Settings' choice pages; every row keeps the check's room, so a long choice wraps where it did
          // (owner, 28.11: «место под чекмарку», «разве нужно уходить с экрана автоматом?»)
          <PhonePage
            flush={plainList}
            top={(scrolled, canvas) => (
              <Toolbar scrolled={scrolled} canvasColor={canvas}>
                <Toolbar.Leading>
                  <NavigationButton action="back" onPress={() => setOpen(null)} />
                </Toolbar.Leading>
                <Toolbar.Title>{row.label}</Toolbar.Title>
              </Toolbar>
            )}
          >
            <List surface={surface}>
              {row.choices.map((choice) => (
                <ListItem
                  key={choice}
                  label={choice}
                  selected={values[row.id] === choice}
                  disclosure={false}
                  onPress={() => setValues((current) => ({ ...current, [row.id]: choice }))}
                />
              ))}
            </List>
          </PhonePage>
        ) : (
          <PhonePage
            flush={plainList}
            top={(scrolled, canvas) => (
              <Toolbar scrolled={scrolled} canvasColor={canvas}>
                <Toolbar.Title>Calendar</Toolbar.Title>
              </Toolbar>
            )}
          >
            <List surface={surface} header={header ? 'General' : undefined}>
              {GENERAL_ROWS.map(item)}
            </List>
            <View style={{ height: sectionGap(android, { header, plain: plainList }), backgroundColor: gapFill }} />
            <List
              surface={surface}
              header={header ? 'Events' : undefined}
              footer={footer ? 'Syncing fewer months saves space on this device.' : undefined}
            >
              {EVENT_ROWS.map(item)}
              <ListItem
                label="Week numbers"
                description={description ? 'Shown in Month view' : undefined}
                trailing={<Switch checked={weekNumbers} onCheckedChange={setWeekNumbers} accessibilityLabel="Week numbers" />}
              />
            </List>
            <View style={{ height: sectionGap(android, { afterFooter: footer, plain: plainList }), backgroundColor: gapFill }} />
            <List surface={surface}>
              <ListItem label="Sign out" destructive onPress={() => {}} />
            </List>
          </PhonePage>
        )}
      </RNScreen>
    </>
  );
});

const STEPS = ['Add a profile photo', 'Verify your email', 'Invite your team'];

/**
 * A checklist whose header counts the steps done: a string `action` takes the header's type in the secondary label,
 * on the title's line.
 */
export function CountInHeader() {
  const [done, setDone] = useState([true, true, false]);
  return (
    <List header="Set up your account" action={`${done.filter(Boolean).length}/${STEPS.length}`}>
      {STEPS.map((step, index) => (
        <ListItem
          key={step}
          label={step}
          trailing={
            <Checkbox
              checked={done[index]}
              onCheckedChange={(on: boolean) => setDone((list) => list.map((value, i) => (i === index ? on : value)))}
              accessibilityLabel={step}
            />
          }
        />
      ))}
    </List>
  );
}

const CHEVRONS = ['disclosure', 'accordion'] as const;

/**
 * A row that opens more rows of its section (ListDisclosure): DisclosureGroup in a list on iOS, an expanding item on
 * Android. The rows it opens are the section's own, a switch row among them. `chevron` picks iOS's chevron:
 * DisclosureGroup's (right, a quarter turn down, in the label's color) or an accordion's (down, a half turn up, gray).
 */
export const DisclosureRows = docsDemo(function DisclosureRows() {
  const android = useNativePlatform() === 'android';
  const [chevron, setChevron] = useState<(typeof CHEVRONS)[number]>('disclosure');
  const [advanced, setAdvanced] = useState(false);
  const [bold, setBold] = useState(false);
  const [motion, setMotion] = useState(true);
  return (
    <>
      {/* Android ends in expand_more either way */}
      {!android && (
        <div data-demo-controls style={controlsTableStyle}>
          <Segments name="chevron" options={CHEVRONS} value={chevron} onChange={setChevron} />
        </div>
      )}
      <RNScreen grouped headerFirst minHeight={168}>
        <List header="Display">
          <ListItem label="Text Size" value="Default" onPress={() => {}} />
          <ListDisclosure label="Advanced" description="Bold text and motion" chevron={chevron} expanded={advanced} onExpandedChange={setAdvanced}>
            <ListItem label="Bold Text" checked={bold} onCheckedChange={setBold} />
            <ListItem label="Reduce Motion" checked={motion} onCheckedChange={setMotion} />
          </ListDisclosure>
          <ListItem label="Appearance" value="Automatic" onPress={() => {}} />
        </List>
      </RNScreen>
    </>
  );
});

/** The people a group adds, one picked */
const PEOPLE = ['Anna Berg', 'Mia Chen', 'Sam Rivera'];

/**
 * A list to pick several from, as a list in edit mode: on iOS the selection circle leads each row and the picture moves
 * in after it, on Android Material's checkbox stands at the end; a press anywhere on a row picks it.
 */
export const PickSeveral = docsDemo(function PickSeveral() {
  const [picked, setPicked] = useState<string[]>(['Mia Chen']);
  return (
    <RNScreen grouped headerFirst minHeight={240}>
      <List header="Add people" footer={picked.length === 0 ? 'No one picked' : `${picked.length} picked`}>
        {PEOPLE.map((name) => (
          <ListItem
            key={name}
            label={name}
            leading={<Avatar name={name} variant="gradient" size={40} />}
            leadingSize={40}
            selection={{
              checked: picked.includes(name),
              onCheckedChange: (next: boolean) => setPicked((old) => (next ? [...old, name] : old.filter((item) => item !== name))),
            }}
          />
        ))}
      </List>
    </RNScreen>
  );
});

export const RowAction = docsDemo(function RowAction() {
  const [following, setFollowing] = useState<string[]>(['Mia Chen']);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <RNScreen grouped headerFirst minHeight={240}>
      <List header="People you may know" footer={opened ? `Opened ${opened}` : 'A row opens the person'}>
        {PEOPLE.map((name) => {
          const follows = following.includes(name);
          return (
            <ListItem
              key={name}
              label={name}
              leading={<Avatar name={name} variant="gradient" size={40} />}
              leadingSize={40}
              onPress={() => setOpened(name)}
              action={
                <Button
                  size="sm"
                  pill
                  color="secondary"
                  variant="soft"
                  accessibilityLabel={`${follows ? 'Following' : 'Follow'} ${name}`}
                  onPress={() => setFollowing((old) => (follows ? old.filter((item) => item !== name) : [...old, name]))}
                >
                  {follows ? 'Following' : 'Follow'}
                </Button>
              }
            />
          );
        })}
      </List>
    </RNScreen>
  );
});

/** A thread's messages: the name and when, the words at full length, the picture and the More on the head's line */
const THREAD = [
  { name: 'Ada Lovelace', person: 0, when: '2m', words: 'The title wraps on a small phone. Could it take a step down before it wraps, as the settings screen does?', likes: 2 },
  { name: 'Ben Ito', person: 1, when: '1h', words: 'Agreed. The button under it reads as a link too.', likes: 0 },
];

export const MessageRows = docsDemo(function MessageRows() {
  const [liked, setLiked] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  return (
    <RNScreen grouped headerFirst minHeight={300}>
      <List header="Thread" footer={done ?? 'A message\'s More edits or deletes it'}>
        {THREAD.map((message) => {
          const mine = liked.includes(message.name);
          const count = message.likes + (mine ? 1 : 0);
          return (
            <ListItem
              key={message.name}
              layout="message"
              leading={<Avatar name={message.name} person={message.person} variant="gradient" size={32} />}
              label={message.name}
              value={message.when}
              description={message.words}
              menu={
                <Menu.Content>
                  <Menu.Item onSelect={() => setDone(`Editing ${message.name}'s message`)}>Edit</Menu.Item>
                  <Menu.Item danger onSelect={() => setDone(`Deleted ${message.name}'s message`)}>Delete</Menu.Item>
                </Menu.Content>
              }
              footer={
                count > 0 ? (
                  <ReactionChip.Group>
                    <ReactionChip
                      emoji="👍"
                      count={count}
                      pressed={mine}
                      onPressedChange={(pressed: boolean) => setLiked((old) => (pressed ? [...old, message.name] : old.filter((name) => name !== message.name)))}
                    />
                  </ReactionChip.Group>
                ) : undefined
              }
            />
          );
        })}
      </List>
    </RNScreen>
  );
});
