import strings from '../../../constants/strings.json';
import { NAME_MAX_LENGTH } from '../../../utils/validation';
import type { ProfileView } from '../types';
import {
  hasProfileChanges,
  normalizePhoneInput,
  toEditablePhoneNumber,
  validateFullName,
  validatePhoneNumber,
} from './editProfileValidation';

const errors = strings.profile.editValidation;

const PROFILE: ProfileView = {
  role: 'user',
  uid: 'uid-1',
  initial: 'D',
  displayName: 'Divya Swarupa',
  email: 'divya@everest.engineering',
  phoneNumber: '+911234567890',
};

describe('validateFullName', () => {
  it('requires a name', () => {
    expect(validateFullName('')).toBe(errors.nameRequired);
    expect(validateFullName('   ')).toBe(errors.nameRequired);
  });

  it('accepts a letters-only name', () => {
    expect(validateFullName('Divya Swarupa')).toBeUndefined();
  });

  it('asks for extra spaces to be removed before blaming letters', () => {
    expect(validateFullName('Divya  Swarupa')).toBe(errors.nameSpacing);
  });

  it('rejects digits and punctuation', () => {
    expect(validateFullName('Divya123')).toBe(errors.nameInvalid);
    expect(validateFullName('Divya S.')).toBe(errors.nameInvalid);
  });

  it('rejects a name longer than the maximum length', () => {
    expect(validateFullName('A'.repeat(NAME_MAX_LENGTH))).toBeUndefined();
    expect(validateFullName('A'.repeat(NAME_MAX_LENGTH + 1))).toBe(
      `Name must be ${NAME_MAX_LENGTH} characters or fewer`,
    );
  });
});

describe('validatePhoneNumber', () => {
  it('requires a phone number', () => {
    expect(validatePhoneNumber('')).toBe(errors.phoneRequired);
    expect(validatePhoneNumber('  ')).toBe(errors.phoneRequired);
  });

  it('accepts a bare 10-digit number starting with 6-9', () => {
    expect(validatePhoneNumber('9876543210')).toBeUndefined();
    expect(validatePhoneNumber('6123456789')).toBeUndefined();
  });

  it('accepts the number with the +91 prefix already applied', () => {
    expect(validatePhoneNumber('+919876543210')).toBeUndefined();
    expect(validatePhoneNumber('+91 9876543210')).toBeUndefined();
  });

  it.each([
    ['3234567890'],
    ['98765432'],
    ['98765432109'],
    ['+915876543210'],
    ['+929876543210'],
    ['98765O4321'],
  ])('rejects %s as an invalid Indian mobile', (number) => {
    expect(validatePhoneNumber(number)).toBe(errors.phoneInvalid);
  });
});

describe('normalizePhoneInput', () => {
  it('strips formatting and keeps only digits', () => {
    expect(normalizePhoneInput('+91 98765-43210')).toBe('9876543210');
    expect(normalizePhoneInput('(98765) 43210')).toBe('9876543210');
  });

  it('drops the country code only for a full +91 number', () => {
    expect(normalizePhoneInput('919876543210')).toBe('9876543210');
    expect(normalizePhoneInput('+919876543210')).toBe('9876543210');
  });

  it('leaves a 10-digit entry untouched even though it starts with 91', () => {
    expect(normalizePhoneInput('9198765432')).toBe('9198765432');
  });

  it('keeps another country prefix so it fails validation later', () => {
    expect(normalizePhoneInput('+929876543210')).toBe('929876543210');
  });
});

describe('toEditablePhoneNumber', () => {
  it('strips the country code for display', () => {
    expect(toEditablePhoneNumber('+911234567890')).toBe('1234567890');
    expect(toEditablePhoneNumber('1234567890')).toBe('1234567890');
  });

  it('returns an empty string when the profile has no number', () => {
    expect(toEditablePhoneNumber(null)).toBe('');
    expect(toEditablePhoneNumber(undefined)).toBe('');
  });
});

describe('hasProfileChanges', () => {
  it('reports no change when the trimmed values match the profile', () => {
    expect(hasProfileChanges(PROFILE, ' Divya Swarupa ', ' 1234567890 ')).toBe(
      false,
    );
  });

  it('reports a changed name', () => {
    expect(hasProfileChanges(PROFILE, 'Divya S', '1234567890')).toBe(true);
  });

  it('reports a changed phone number', () => {
    expect(hasProfileChanges(PROFILE, 'Divya Swarupa', '9876543210')).toBe(
      true,
    );
  });

  it('treats a missing profile phone as empty so any number counts as a change', () => {
    const withoutPhone: ProfileView = { ...PROFILE, phoneNumber: null };

    expect(hasProfileChanges(withoutPhone, 'Divya Swarupa', '')).toBe(false);
    expect(hasProfileChanges(withoutPhone, 'Divya Swarupa', '9876543210')).toBe(
      true,
    );
  });
});
