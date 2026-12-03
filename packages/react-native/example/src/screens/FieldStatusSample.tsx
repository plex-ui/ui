import { Button, Field, FieldSuccess, Input, List, Text, TextField, ThemeProvider, type InputProps } from "@plexui/react-native"
import { useId, useState } from "react"
import { View } from "react-native"
import { Row, Section } from "../demo"

const VERIFIED = "Email verified"
const ERROR = "Email could not be verified"
const LONG_STATUS = "Your email address is verified. You can receive account updates and sign in securely from another device."

/** A control of the caller's own: shows the hint it receives, which the browser does not expose as native accessibility. */
function HintInput({ hintID, ...props }: InputProps & { hintID: string; "aria-describedby"?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Input {...props} />
      <Text testID={hintID}>{props.accessibilityHint ?? "No hint"}</Text>
    </View>
  )
}

/** Field success cases opened by `screen=fields-more&open=field-status`, outside the gallery's screenshot samples. */
export function FieldStatusSample() {
  const footerID = useId()
  const [shown, setShown] = useState(true)
  const [error, setError] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const status = (id: string) => shown ? <FieldSuccess testID={`success-${id}`}>{VERIFIED}</FieldSuccess> : undefined
  const errorMessage = error ? ERROR : undefined
  const input = (id: string) => <Input defaultValue="ada@plexui.com" invalid={invalid} testID={`status-${id}-control`} />
  return (
    <View testID="field-status-sample">
      <Section title="Field success">
        <Row>
          <Button size="sm" onPress={() => setShown((value) => !value)} testID="status-toggle">{shown ? "Clear status" : "Show success"}</Button>
          <Button size="sm" onPress={() => setError((value) => !value)} testID="status-error-toggle">{error ? "Clear error" : "Set error"}</Button>
          <Button size="sm" onPress={() => setInvalid((value) => !value)} testID="status-invalid-toggle">{invalid ? "Mark valid" : "Mark invalid"}</Button>
        </Row>
        <Field label="Email" description={status("stacked")} errorMessage={errorMessage}>
          {input("stacked")}
        </Field>
        <Field label="Backup email" orientation="horizontal" description={status("horizontal")} errorMessage={errorMessage}>
          {input("horizontal")}
        </Field>
        <List>
          <Field row label="Contact email" description={status("row")} errorMessage={errorMessage}>
            {input("row")}
          </Field>
          <Field row orientation="vertical" label="Billing email" description={status("vertical")} errorMessage={errorMessage}>
            {input("vertical")}
          </Field>
          <Field row hideLabel label="Private email" description={status("hidden")} errorMessage={errorMessage}>
            {input("hidden")}
          </Field>
        </List>
        <Field label="Team email" description={status("render")} errorMessage={errorMessage}>
          {(control) => <Input {...control} defaultValue="grace@plexui.com" testID="status-render-control" />}
        </Field>
        <TextField label="Work email" defaultValue="ada@plexui.com" description={status("text-field")} errorMessage={errorMessage} invalid={invalid} counter maxLength={64} testID="status-text-field-control" />
        <List footer={shown ? <FieldSuccess nativeID={footerID} testID="success-footer">{VERIFIED}</FieldSuccess> : undefined} error={errorMessage} testID="status-footer-list">
          <Field row hideLabel label="Footer email">
            <Input
              defaultValue="ada@plexui.com"
              invalid={error}
              aria-describedby={shown && !error ? footerID : undefined}
              accessibilityHint={shown && !error ? VERIFIED : undefined}
              testID="status-footer-control"
            />
          </Field>
        </List>
      </Section>
      <Section title="Existing descriptions">
        <Text nativeID="field-status-help">Managed by your profile</Text>
        <Field label="Account email" description={status("preserved")} errorMessage={errorMessage}>
          <HintInput
            defaultValue="ada@plexui.com"
            accessibilityLabel="Saved email"
            accessibilityHint="Choose an address you can access"
            aria-describedby="field-status-help"
            hintID="status-preserved-hint"
            testID="status-preserved-control"
          />
        </Field>
        <List>
          <Field row label="Contact address" description={status("row-preserved")} errorMessage={errorMessage}>
            <HintInput
              defaultValue="ada@plexui.com"
              accessibilityLabel="Saved contact email"
              accessibilityHint="Choose an address you can access"
              aria-describedby="field-status-help"
              hintID="status-row-preserved-hint"
              testID="status-row-preserved-control"
            />
          </Field>
        </List>
        <TextField
          label="Recovery email"
          defaultValue="grace@plexui.com"
          description={status("text-field-preserved")}
          errorMessage={errorMessage}
          aria-describedby="field-status-help"
          testID="status-text-field-preserved-control"
        />
      </Section>
      <Section title="Success tokens">
        <Text color="success" testID="status-success-color">Success color</Text>
        <ThemeProvider brand={{ tokens: {
          "--field-success-color": "#175cd3",
          "--field-success-font-size": "19px",
          "--field-success-line-height": "28px",
          "--field-success-icon-size": "20px",
          "--field-success-icon-gap": "9px",
        } }}>
          <FieldSuccess testID="success-tokens">Token status</FieldSuccess>
        </ThemeProvider>
        <View style={{ width: 180 }} testID="status-narrow">
          <FieldSuccess testID="success-long">{LONG_STATUS}</FieldSuccess>
        </View>
      </Section>
    </View>
  )
}
