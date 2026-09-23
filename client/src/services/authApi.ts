import { apiBaseUrl } from './registrationApi';
import type {
  PasswordLoginError,
  PasswordLoginResult,
  PasswordSetError,
  PasswordSetResult,
} from './serviceResults';

interface ApiErrorBody {
  error?: { code?: unknown };
}

async function readApiErrorCode(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    return typeof body.error?.code === 'string' ? body.error.code : null;
  } catch {
    return null;
  }
}

function mapLoginErrorCode(code: string | null): PasswordLoginError {
  switch (code) {
    case 'INVALID_CREDENTIALS':
    case 'INVALID_ENCRYPTED_PASSWORD':
      return 'invalidCredentials';
    case 'ACCOUNT_DISABLED':
      return 'userDisabled';
    case 'RATE_LIMITED':
      return 'rateLimited';
    default:
      return 'unexpectedResponse';
  }
}

function mapPasswordSetErrorCode(code: string | null): PasswordSetError {
  switch (code) {
    case 'WEAK_PASSWORD':
      return 'weakPassword';
    case 'INVALID_ENCRYPTED_PASSWORD':
    case 'VALIDATION':
      return 'invalidEncryptedPassword';
    case 'UNAUTHORIZED':
      return 'unauthorized';
    case 'RATE_LIMITED':
      return 'rateLimited';
    default:
      return 'unexpectedResponse';
  }
}

export async function requestPasswordLogin(
  email: string,
  password: string,
): Promise<PasswordLoginResult> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (response.ok) {
      const body = (await response.json()) as { token?: unknown };
      if (typeof body.token !== 'string' || body.token.length === 0) {
        return { ok: false, error: 'unexpectedResponse', retryable: false };
      }
      return { ok: true, token: body.token };
    }

    return {
      ok: false,
      error: mapLoginErrorCode(await readApiErrorCode(response)),
      retryable: response.status >= 500,
    };
  } catch {
    return { ok: false, error: 'networkError', retryable: true };
  }
}

export async function requestPasswordSet(
  idToken: string,
  password: string,
): Promise<PasswordSetResult> {
  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/auth/password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ password }),
    });

    if (response.ok) {
      return { ok: true };
    }

    return {
      ok: false,
      error: mapPasswordSetErrorCode(await readApiErrorCode(response)),
      retryable: response.status >= 500,
    };
  } catch {
    return { ok: false, error: 'networkError', retryable: true };
  }
}
