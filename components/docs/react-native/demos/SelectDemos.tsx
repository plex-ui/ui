import { useState } from 'react';
import { List, ListItem, Select } from '@plexui/react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { RNScreen, docsDemo } from '../RNScreen';
import { useNativePlatform } from '../platform';

/** The docs see @plexui/react-native untyped: the option a Select passes to onChange. */
type Option = { value: string; label: string };

const CURRENCIES = [
  { label: 'US dollar', value: 'usd', description: '$ · United States' },
  { label: 'Euro', value: 'eur', description: '€ · Euro area' },
  { label: 'British pound', value: 'gbp', description: '£ · United Kingdom' },
  { label: 'Japanese yen', value: 'jpy', description: '¥ · Japan' },
  { label: 'Swiss franc', value: 'chf', description: 'CHF · Switzerland' },
  { label: 'Canadian dollar', value: 'cad', description: '$ · Canada' },
  { label: 'Australian dollar', value: 'aud', description: '$ · Australia' },
];

const ALERTS = [
  { value: 'messages', label: 'Messages', description: 'Direct messages and group chats' },
  { value: 'mentions', label: 'Mentions', description: 'When someone mentions you' },
  { value: 'reactions', label: 'Reactions', description: 'Likes and replies to your posts' },
  { value: 'calls', label: 'Calls', description: 'Voice and video calls' },
];

// One chosen in each group: the theme, the text size under its heading, the language behind a row of its own
const APPEARANCE = [
  { value: 'light', label: 'Light', group: 'theme', description: 'Always light' },
  { value: 'dark', label: 'Dark', group: 'theme', description: 'Always dark' },
  { value: 'automatic', label: 'Automatic', group: 'theme', description: 'As the system' },
  { value: 'small', label: 'Small', group: 'size' },
  { value: 'default', label: 'Default', group: 'size' },
  { value: 'large', label: 'Large', group: 'size' },
  { value: 'en', label: 'English', group: 'language' },
  { value: 'es', label: 'Español', group: 'language' },
  { value: 'fr', label: 'Français', group: 'language' },
  { value: 'de', label: 'Deutsch', group: 'language' },
  { value: 'pt', label: 'Português', group: 'language' },
];

const APPEARANCE_GROUPS = [
  { key: 'size', label: 'Text size' },
  { key: 'language', label: 'Language', submenu: true },
];

const ANDROID_PICKERS = ['dialog', 'menu', 'sheet'] as const;
const IOS_PICKERS = ['menu', 'sheet'] as const;
const DISPLAYS = ['summary', 'labels'] as const;

type Picker = (typeof ANDROID_PICKERS)[number];

/** The options without their descriptions. */
function bare<T extends { description?: string }>(options: readonly T[]): Omit<T, 'description'>[] {
  return options.map(({ description: _description, ...option }) => option);
}

/**
 * Every setting of a select in one row of a form (owner 29.11: «все примеры можно показать в первом блоке overview
 * добавив настройки»): the select is the value at the row's end, `None` while nothing is chosen. `multiple` turns the
 * row to several choices (Notify me about); `valueDisplay` writes them as the count or as their labels, which stand
 * beside the label while they fit and under it once they do not; `groups` puts them in groups, one chosen in each
 * (Appearance: the theme, the text size under its heading, the language behind a submenu row). `descriptions` gives
 * the options a second line. `picker` sets what a press opens where it acts: the menu or a bottom sheet, and on
 * Android the choice dialog too. A disabled row dims its label too: the ListItem takes `disabled` with its field.
 */
export const Overview = docsDemo(function Overview() {
  const android = useNativePlatform() === 'android';
  const [currency, setCurrency] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<string[]>(['messages', 'mentions', 'calls']);
  const [appearance, setAppearance] = useState<string[]>(['automatic', 'default', 'en']);
  const [multiple, setMultiple] = useState(false);
  const [display, setDisplay] = useState<(typeof DISPLAYS)[number]>('summary');
  const [groups, setGroups] = useState(false);
  const [descriptions, setDescriptions] = useState(false);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [disabled, setDisabled] = useState(false);
  const pickers: readonly Picker[] = android ? ANDROID_PICKERS : IOS_PICKERS;
  // Each platform opens its own by default: Android's dialog (its menu for several), iOS's menu
  const shownPicker: Picker = picker != null && pickers.includes(picker) ? picker : android && !multiple ? 'dialog' : 'menu';
  const grouped = multiple && groups;
  // Groups write their choices as labels: a count of a theme, a size and a language reads as nothing
  const toggleGroups = (on: boolean) => {
    setGroups(on);
    if (on) setDisplay('labels');
  };
  const field = { picker: shownPicker, placeholder: 'None', variant: 'ghost', block: false, disabled } as const;
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="multiple" value={multiple} onChange={setMultiple} />
        {multiple ? <Segments name="valueDisplay" options={DISPLAYS} value={display} onChange={setDisplay} /> : null}
        {multiple ? <DemoControlBoolean name="groups" value={groups} onChange={toggleGroups} /> : null}
        <DemoControlBoolean name="descriptions" value={descriptions} onChange={setDescriptions} />
        <Segments name="picker" options={pickers} value={shownPicker} onChange={setPicker} />
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      <RNScreen grouped>
        <List>
          {grouped ? (
            <ListItem
              label="Appearance"
              disabled={disabled}
              trailing={
                <Select
                  multiple
                  aria-label="Appearance"
                  options={descriptions ? APPEARANCE : bare(APPEARANCE)}
                  groups={APPEARANCE_GROUPS}
                  value={appearance}
                  onChange={(options: Option[]) => setAppearance(options.map((option) => option.value))}
                  valueDisplay={display}
                  {...field}
                />
              }
            />
          ) : multiple ? (
            <ListItem
              label="Notify me about"
              disabled={disabled}
              trailing={
                <Select
                  multiple
                  aria-label="Notify me about"
                  options={descriptions ? ALERTS : bare(ALERTS)}
                  value={alerts}
                  onChange={(options: Option[]) => setAlerts(options.map((option) => option.value))}
                  valueDisplay={display}
                  {...field}
                />
              }
            />
          ) : (
            <ListItem
              label="Currency"
              disabled={disabled}
              trailing={
                <Select
                  aria-label="Currency"
                  options={descriptions ? CURRENCIES : bare(CURRENCIES)}
                  value={currency}
                  onChange={(option: Option) => setCurrency(option.value)}
                  {...field}
                />
              }
            />
          )}
        </List>
      </RNScreen>
    </>
  );
});
