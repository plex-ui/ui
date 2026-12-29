import { useState } from 'react';
import { BottomActions, Button, NavigationButton, PhoneInput, Toolbar } from '@plexui/react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { useNativePlatform } from '../platform';
import { RNScreen, docsDemo } from '../RNScreen';
import { PhonePage } from './ToolbarDemos';

const FORMATTING = ['platform', 'on', 'off'] as const;

// The docs see @plexui/react-native untyped (types/plexui-react-native.d.ts): the details the demo reads
type PhoneDetails = { valid: boolean };

/**
 * Every setting on one field, after iOS's Add Phone Number (Settings): the region's row over the number's row; on
 * Android Material's region dropdown over the number's field. Continue waits for a number that fits its region.
 */
export const Overview = docsDemo(function Overview() {
  const android = useNativePlatform() === 'android';
  const [formatting, setFormatting] = useState<(typeof FORMATTING)[number]>('platform');
  const [flags, setFlags] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);
  const [value, setValue] = useState('');
  const [country, setCountry] = useState('GB');
  const [valid, setValid] = useState(false);
  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="formatting" options={FORMATTING} value={formatting} onChange={setFormatting} />
        <DemoControlBoolean name="flags" value={flags} onChange={setFlags} />
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
        <DemoControlBoolean name="errorMessage" value={error} onChange={setError} />
      </div>
      <RNScreen screen grouped={!android} minHeight={420}>
        <PhonePage
          top={(scrolled, canvas) => (
            <Toolbar scrolled={scrolled} canvasColor={canvas}>
              <Toolbar.Leading>
                <NavigationButton action="back" />
              </Toolbar.Leading>
              <Toolbar.Title>Add phone number</Toolbar.Title>
            </Toolbar>
          )}
          bottom={() => (
            // In flow inside the page's bottom slot, as the Intro Header example's: the page keeps the actions' room
            <BottomActions floating style={{ position: 'relative' }}>
              <Button color="primary" variant="solid" disabled={!valid || disabled || error}>
                Continue
              </Button>
            </BottomActions>
          )}
        >
          <PhoneInput
            value={value}
            onChange={(next: string, info: PhoneDetails) => {
              setValue(next);
              setValid(info.valid);
            }}
            country={country}
            onCountryChange={setCountry}
            formatting={formatting === 'platform' ? undefined : formatting === 'on'}
            flags={flags}
            disabled={disabled}
            errorMessage={error ? 'Enter a valid phone number.' : undefined}
            description="A verification code will be sent to this number."
          />
        </PhonePage>
      </RNScreen>
    </>
  );
});
