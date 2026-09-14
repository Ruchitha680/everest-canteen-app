import { act, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { EmailAddressField } from './EmailAddressField';

function ControlledHarness({ initialEmail }: { initialEmail: string }) {
  const [email] = useState(initialEmail);

  return (
    <EmailAddressField
      label={strings.auth.registration.emailLabel}
      value={email}
    />
  );
}

async function renderHarness(initialEmail: string) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <ControlledHarness initialEmail={initialEmail} />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

describe('EmailAddressField', () => {
  const verifiedEmail = 'aayush@example.com';

  it('displays the supplied verified email automatically', async () => {
    const root = await renderHarness(verifiedEmail);

    const input = root.findByType(TextInput);
    expect(input.props.value).toBe(verifiedEmail);
  });

  it('renders the centralized label', async () => {
    const root = await renderHarness(verifiedEmail);

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(strings.auth.registration.emailLabel);
  });

  it('keeps the value unchanged when an edit is attempted', async () => {
    const root = await renderHarness(verifiedEmail);

    const input = root.findByType(TextInput);
    expect(input.props.editable).toBe(false);

    await act(async () => {
      input.props.onChangeText('tampered@evil.com');
    });

    expect(root.findByType(TextInput).props.value).toBe(verifiedEmail);
  });

  it('exposes read-only semantics for assistive technology', async () => {
    const root = await renderHarness(verifiedEmail);

    const input = root.findByType(TextInput);
    expect(input.props.readOnly).toBe(true);
    expect(input.props.editable).toBe(false);

    const announcement = root.findByProps({ accessible: true }).props
      .accessibilityLabel as string;
    expect(announcement).toContain(strings.auth.registration.emailLabel);
    expect(announcement).toContain(verifiedEmail);
    expect(announcement.toLowerCase()).toContain('read-only');
  });

  it('styles the field with theme tokens like every other field', async () => {
    const theme = getTheme('light');
    const root = await renderHarness(verifiedEmail);

    const shellStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(shellStyle.backgroundColor).toBe(theme.colors.card);
    expect(shellStyle.borderColor).toBe(theme.colors.inputBorder);
    expect(shellStyle.borderRadius).toBe(theme.radius.field);

    const emptyRoot = await renderHarness('');
    const emptyStyle = StyleSheet.flatten(
      emptyRoot.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(emptyStyle.backgroundColor).toBe(theme.colors.card);
  });
});
