import { scryptSync } from 'node:crypto';
import {
  DuplicateEmailError,
  ValidationError,
  clearUsers,
  findStoredUserByEmail,
  registerUser,
} from './usersService';

const validInput = {
  username: '  Aayush  ',
  email: 'Aayush@Example.com',
  phoneNumber: ' 9841000000 ',
  password: 'MySecure#Pass1',
};

describe('usersService.registerUser', () => {
  beforeEach(() => {
    clearUsers();
  });

  it('creates a user profile with role "user" and matching ISO timestamps', () => {
    const user = registerUser(validInput);

    expect(user.id).toEqual(expect.any(String));
    expect(user.username).toBe('Aayush');
    expect(user.email).toBe('aayush@example.com');
    expect(user.phoneNumber).toBe('9841000000');
    expect(user.role).toBe('user');
    expect(Number.isFinite(Date.parse(user.createdAt))).toBe(true);
    expect(user.updatedAt).toBe(user.createdAt);
  });

  it('stores a scrypt-hashed credential instead of the raw password', () => {
    const user = registerUser(validInput);

    expect(user.credential.salt).toEqual(expect.any(String));
    expect(user.credential.hash).not.toContain(validInput.password);

    const derived = scryptSync(
      validInput.password,
      user.credential.salt,
      user.credential.hash.length / 2,
    ).toString('hex');

    expect(derived).toBe(user.credential.hash);
  });

  it('rejects a duplicate email regardless of case with DuplicateEmailError', () => {
    registerUser(validInput);

    expect(() =>
      registerUser({ ...validInput, username: 'Someone Else' }),
    ).toThrow(DuplicateEmailError);
    expect(() =>
      registerUser({ ...validInput, email: 'aayush@example.com' }),
    ).toThrow(DuplicateEmailError);
  });

  it('normalizes inputs before storing: trimmed fields and lowercased email', () => {
    const user = registerUser({
      ...validInput,
      username: '   Aayush   ',
      email: ' Aayush@Example.COM ',
      phoneNumber: '  9841000000  ',
    });

    expect(user.username).toBe('Aayush');
    expect(user.email).toBe('aayush@example.com');
    expect(user.phoneNumber).toBe('9841000000');
  });

  it('throws ValidationError when any field is empty or whitespace only', () => {
    expect(() => registerUser({ ...validInput, username: '   ' })).toThrow(
      ValidationError,
    );
    expect(() => registerUser({ ...validInput, email: '' })).toThrow(
      ValidationError,
    );
    expect(() => registerUser({ ...validInput, phoneNumber: ' ' })).toThrow(
      ValidationError,
    );
    expect(() => registerUser({ ...validInput, password: '' })).toThrow(
      ValidationError,
    );
  });

  it('keys the in-memory store by normalized email for lookups', () => {
    const user = registerUser(validInput);

    expect(findStoredUserByEmail('aayush@example.com')?.id).toBe(user.id);
    expect(findStoredUserByEmail('missing@example.com')).toBeUndefined();
  });
});
