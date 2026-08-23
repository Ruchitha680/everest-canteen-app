import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import type {
  RegisterUserRequest,
  StoredUser,
  UserRecord,
} from '../types/user';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class DuplicateEmailError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateEmailError';
  }
}

const usersByEmail = new Map<string, StoredUser>();

const SALT_BYTES = 16;

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

export function registerUser(input: RegisterUserRequest): StoredUser {
  const username = input.username.trim();
  const email = input.email.trim().toLowerCase();
  const phoneNumber = input.phoneNumber.trim();
  const password = input.password;

  if (!username || !email || !phoneNumber || !password) {
    throw new ValidationError(
      'Username, email, phone number, and password are required',
    );
  }

  if (usersByEmail.has(email)) {
    throw new DuplicateEmailError('An account with this email already exists');
  }

  const salt = randomBytes(SALT_BYTES).toString('hex');
  const timestamp = new Date().toISOString();

  const user: StoredUser = {
    id: randomUUID(),
    username,
    email,
    phoneNumber,
    role: 'user',
    createdAt: timestamp,
    updatedAt: timestamp,
    credential: { salt, hash: hashPassword(password, salt) },
  };

  usersByEmail.set(email, user);
  return user;
}

export function findStoredUserByEmail(email: string): StoredUser | undefined {
  return usersByEmail.get(email.trim().toLowerCase());
}

export function toUserRecord(user: StoredUser): UserRecord {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function clearUsers(): void {
  usersByEmail.clear();
}
