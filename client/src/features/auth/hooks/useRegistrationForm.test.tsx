import { act } from 'react';
import renderer from 'react-test-renderer';
import strings from '../../../constants/strings.json';
import type { ProfileCompletionPayload } from '../types';
import { ProfileCompletionError } from '../types';
import { useRegistrationForm } from './useRegistrationForm';

jest.mock('../services/profileCompletion', () => ({
  completeAccount: jest.fn(),
}));

type FormOptions = Parameters<typeof useRegistrationForm>[0];
type Form = ReturnType<typeof useRegistrationForm>;

const registration = strings.auth.registration;

describe('useRegistrationForm', () => {
  let form: Form;

  function renderForm(options: Partial<FormOptions> = {}) {
    function Harness() {
      form = useRegistrationForm({
        verifiedEmail: 'alex@example.com',
        ...options,
      } as FormOptions);
      return null;
    }
    return act(async () => {
      renderer.create(<Harness />);
    });
  }

  async function fillValidForm(overrides: Partial<FormOptions> = {}) {
    await renderForm(overrides);
    await act(async () => {
      form.setFullName('Alex Johnson');
      form.setPhoneNumber('9841000000');
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });
  }

  it('exposes values and per-field updates', async () => {
    await renderForm();

    await act(async () => {
      form.setFullName(' Alex Johnson ');
      form.setPhoneNumber('9841000000');
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });

    expect(form.values).toEqual({
      fullName: ' Alex Johnson ',
      email: 'alex@example.com',
      phoneNumber: '9841000000',
      password: 'MySecure#Pass1',
      confirmPassword: 'MySecure#Pass1',
    });
  });

  it('sends exactly one normalized payload on submit', async () => {
    const complete = jest.fn();
    const onComplete = jest.fn();
    await renderForm({ complete, onComplete });

    await act(async () => {
      form.setFullName('  Alex Johnson  ');
      form.setPhoneNumber('9841000000');
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });
    await act(async () => {
      await form.submit();
    });

    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledWith({
      fullName: 'Alex Johnson',
      email: 'alex@example.com',
      phoneNumber: '9841000000',
      password: 'MySecure#Pass1',
    } satisfies ProfileCompletionPayload);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('lowercases the verified email in the payload regardless of source casing', async () => {
    const complete = jest.fn();
    await renderForm({ verifiedEmail: '  Alex@Example.COM ', complete });

    await act(async () => {
      form.setFullName('Alex Johnson');
      form.setPhoneNumber('9841000000');
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });
    await act(async () => {
      await form.submit();
    });

    expect(complete).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'alex@example.com' }),
    );
  });

  it('starts exactly one request on a rapid double-tap', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const complete = jest.fn().mockReturnValue(gate);
    await renderForm({ complete });
    await fillValidForm({ complete });

    await act(async () => {
      const first = form.submit();
      const second = form.submit();
      release();
      await Promise.all([first, second]);
    });

    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('shows the loading state while submitting and clears it after', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const complete = jest.fn().mockReturnValue(gate);
    await renderForm({ complete });
    await fillValidForm({ complete });

    let inFlight: Promise<void> | undefined;
    await act(async () => {
      inFlight = form.submit();
    });
    expect(form.isSubmitting).toBe(true);

    await act(async () => {
      release();
      await inFlight;
    });
    expect(form.isSubmitting).toBe(false);
  });

  it('never starts a request without a verified email', async () => {
    const complete = jest.fn();
    await renderForm({ verifiedEmail: null, complete });

    await act(async () => {
      await form.submit();
    });

    expect(complete).not.toHaveBeenCalled();
  });

  it('surfaces the typed failure message and stays retryable after a link error', async () => {
    const complete = jest
      .fn()
      .mockRejectedValueOnce(
        new ProfileCompletionError('link', registration.weakPassword),
      )
      .mockResolvedValueOnce(undefined);
    const onComplete = jest.fn();
    await renderForm({ complete, onComplete });
    await fillValidForm({ complete, onComplete });

    await act(async () => {
      await form.submit();
    });

    expect(form.errorMessage).toBe(registration.weakPassword);
    expect(form.isSubmitting).toBe(false);

    await act(async () => {
      await form.submit();
    });

    expect(complete).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('blocks invalid submissions, exposes field errors, and never requests', async () => {
    const complete = jest.fn();
    await renderForm({ complete });

    await act(async () => {
      await form.submit();
    });

    expect(complete).not.toHaveBeenCalled();
    expect(form.errors.fullName).toBe(registration.fullNameRequired);
    expect(form.errors.phoneNumber).toBe(registration.phoneRequired);
    expect(form.errors.password).toBe(registration.passwordRequired);
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );
  });

  it('rejects a phone number that is not exactly 10 digits before any request', async () => {
    const complete = jest.fn();
    await renderForm({ complete });

    await act(async () => {
      form.setFullName('Alex Johnson');
      form.setPhoneNumber('984100000');
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });
    await act(async () => {
      await form.submit();
    });

    expect(complete).not.toHaveBeenCalled();
    expect(form.errors.phoneNumber).toBe(registration.phoneInvalid);
  });

  it('rejects an email that does not match the authenticated user', async () => {
    const complete = jest.fn();
    await renderForm({
      complete,
      verifiedEmail: 'someone-else@example.com',
      authenticatedEmail: 'alex@example.com',
    });

    await act(async () => {
      form.setFullName('Alex Johnson');
      form.setPhoneNumber('9841000000');
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });
    await act(async () => {
      await form.submit();
    });

    expect(complete).not.toHaveBeenCalled();
    expect(form.errors.email).toBe(registration.emailMismatch);
  });

  it('strips every non-digit character from phone input as it changes', async () => {
    await renderForm();

    await act(async () => {
      form.setPhoneNumber('98a41-B00x00(0)');
    });

    expect(form.values.phoneNumber).toBe('984100000');
  });

  it('validates the phone field on blur and clears the error once fixed', async () => {
    await renderForm();

    await act(async () => {
      form.setPhoneNumber('98410');
    });
    await act(async () => {
      form.blurPhoneNumber();
    });
    expect(form.errors.phoneNumber).toBe(registration.phoneInvalid);

    await act(async () => {
      form.setPhoneNumber('9841000000');
    });
    await act(async () => {
      form.blurPhoneNumber();
    });
    expect(form.errors.phoneNumber).toBeUndefined();
  });

  it('validates the password rules on blur and clears the error once fixed', async () => {
    await renderForm();

    await act(async () => {
      form.setPassword('weakpass');
    });
    await act(async () => {
      form.blurPassword();
    });
    expect(form.errors.password).toBe(registration.passwordInvalid);

    await act(async () => {
      form.setPassword('MySecure#Pass1');
    });
    await act(async () => {
      form.blurPassword();
    });
    expect(form.errors.password).toBeUndefined();
  });

  it('clears the full name error as soon as valid text is entered', async () => {
    await renderForm();

    await act(async () => {
      await form.submit();
    });
    expect(form.errors.fullName).toBe(registration.fullNameRequired);

    await act(async () => {
      form.setFullName('Suhail Shaik');
    });
    expect(form.errors.fullName).toBeUndefined();
  });

  it('leaves a whitespace-only full name unflagged on blur and flags it on submit', async () => {
    await renderForm();

    await act(async () => {
      form.setFullName('   ');
    });
    await act(async () => {
      form.blurFullName();
    });
    expect(form.errors.fullName).toBeUndefined();

    await act(async () => {
      await form.submit();
    });
    expect(form.errors.fullName).toBe(registration.fullNameRequired);
  });

  it('validates the confirmation field on blur only after it is typed in', async () => {
    await renderForm();

    await act(async () => {
      form.setPassword('MySecure#Pass1');
    });
    await act(async () => {
      form.blurConfirmPassword();
    });
    expect(form.errors.confirmPassword).toBeUndefined();

    await act(async () => {
      form.setConfirmPassword('Different#Pass1');
    });
    await act(async () => {
      form.blurConfirmPassword();
    });
    expect(form.errors.confirmPassword).toBe(registration.passwordsDoNotMatch);

    await act(async () => {
      form.setPassword('MySecure#Pass1');
      form.setConfirmPassword('MySecure#Pass1');
    });
    await act(async () => {
      form.blurConfirmPassword();
    });
    expect(form.errors.confirmPassword).toBeUndefined();
  });

  it('never flags untouched empty fields just by clicking through them', async () => {
    await renderForm();

    await act(async () => {
      form.blurFullName();
      form.blurPhoneNumber();
      form.blurPassword();
      form.blurConfirmPassword();
    });

    expect(form.errors).toEqual({});
  });

  it('keeps an existing confirm error on blur while the field stays empty', async () => {
    const complete = jest.fn();
    await renderForm({ complete });

    await act(async () => {
      await form.submit();
    });
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );

    await act(async () => {
      form.blurConfirmPassword();
    });
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );
  });

  it('clears only the field being edited after a failed submit', async () => {
    const complete = jest.fn();
    await renderForm({ complete });

    await act(async () => {
      await form.submit();
    });
    expect(form.errors.phoneNumber).toBe(registration.phoneRequired);

    await act(async () => {
      form.setPhoneNumber('9841000000');
    });
    expect(form.errors.phoneNumber).toBeUndefined();
    expect(form.errors.fullName).toBe(registration.fullNameRequired);
    expect(form.errors.password).toBe(registration.passwordRequired);
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );
  });

  it('editing the password field never touches the confirmation field error', async () => {
    const complete = jest.fn();
    await renderForm({ complete });

    await act(async () => {
      await form.submit();
    });
    expect(form.errors.password).toBe(registration.passwordRequired);
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );

    await act(async () => {
      form.setPassword('MySecure#Pass1');
    });
    expect(form.errors.password).toBeUndefined();
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );
    expect(form.errors.fullName).toBe(registration.fullNameRequired);
  });

  it('clears only the confirmation error when the confirmation field is edited', async () => {
    const complete = jest.fn();
    await renderForm({ complete });

    await act(async () => {
      await form.submit();
    });
    expect(form.errors.confirmPassword).toBe(
      registration.confirmPasswordRequired,
    );

    await act(async () => {
      form.setConfirmPassword('MySecure#Pass1');
    });
    expect(form.errors.confirmPassword).toBeUndefined();
    expect(form.errors.password).toBe(registration.passwordRequired);
  });
});
