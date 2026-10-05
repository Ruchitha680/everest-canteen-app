import type { MenuItem, ServiceStatus } from '../types';
import { getAuthenticatedIdToken } from '../../../services/firebase/firebase';
import { apiBaseUrl } from '../../../services/registrationApi';
import { logger } from '../../../utils/logger';

export function remoteSyncEnabled(): boolean {
  return process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC === 'on';
}

/**
 * Auth headers only — no `Content-Type`. Multipart callers must let the
 * runtime set the boundary, so they compose from this instead of `writeHeaders`.
 */
export async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const token = process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN?.trim();
  if (token) {
    headers['x-menu-write-token'] = token;
  }

  try {
    const idToken = await getAuthenticatedIdToken();
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
  } catch (error) {
    logger.warn(
      'Menu request header auth failed: sending it unauthenticated',
      error,
    );
  }
  return headers;
}

export async function writeHeaders(): Promise<Record<string, string>> {
  return { 'Content-Type': 'application/json', ...(await authHeaders()) };
}

function parseItems(payload: unknown): MenuItem[] | null {
  if (
    payload === null ||
    typeof payload !== 'object' ||
    !Array.isArray((payload as { items?: unknown }).items)
  ) {
    return null;
  }
  const items = (payload as { items: unknown[] }).items.filter(
    (entry): entry is MenuItem =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as MenuItem).id === 'string' &&
      typeof (entry as MenuItem).name === 'string',
  );
  return items;
}

export async function fetchRemoteMenuItems(): Promise<MenuItem[] | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/menu/items`);
    if (!response.ok) {
      return null;
    }
    return parseItems(await response.json());
  } catch {
    return null;
  }
}

async function mutate(url: string, init: RequestInit): Promise<boolean> {
  try {
    const response = await fetch(url, init);
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      logger.warn(
        `Menu API ${init.method ?? 'GET'} ${url} failed with status ` +
          `${response.status}${body.trim() ? `: ${body.trim().slice(0, 200)}` : ''}`,
      );
    }
    return response.ok;
  } catch (error) {
    logger.warn(
      `Menu API ${init.method ?? 'GET'} ${url} failed: ` +
        `${(error as Error).message ?? 'network error'}`,
    );
    return false;
  }
}

export async function pushNewMenuItem(item: MenuItem): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return false;
  }
  return mutate(`${apiBaseUrl()}/api/v1/menu/items`, {
    method: 'POST',
    headers: await writeHeaders(),
    body: JSON.stringify(item),
  });
}

export async function pushMenuItemPatch(
  id: string,
  patch: Partial<Omit<MenuItem, 'id'>>,
): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return false;
  }
  return mutate(`${apiBaseUrl()}/api/v1/menu/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: await writeHeaders(),
    body: JSON.stringify(patch),
  });
}

export async function pushMenuItemDelete(id: string): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return false;
  }
  return mutate(`${apiBaseUrl()}/api/v1/menu/items/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: await writeHeaders(),
  });
}

export async function seedRemoteMenuItems(
  items: MenuItem[],
): Promise<{ added: number; skipped: number } | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/menu/seed`, {
      method: 'POST',
      headers: await writeHeaders(),
      body: JSON.stringify({ items }),
    });
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as {
      added?: unknown;
      skipped?: unknown;
    };
    if (typeof body.added !== 'number' || typeof body.skipped !== 'number') {
      return null;
    }
    return { added: body.added, skipped: body.skipped };
  } catch {
    return null;
  }
}

function parseStatus(payload: unknown): ServiceStatus | null {
  const status = (payload as { status?: unknown } | null)?.status;
  return status === 'open' || status === 'paused' ? status : null;
}

export async function fetchRemoteCanteenStatus(): Promise<ServiceStatus | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/canteen/status`);
    if (!response.ok) {
      return null;
    }
    return parseStatus(await response.json());
  } catch {
    return null;
  }
}

export async function pushRemoteCanteenStatus(
  status: ServiceStatus,
): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return false;
  }
  const headers = await writeHeaders();
  return mutate(`${apiBaseUrl()}/api/v1/canteen/status`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ status }),
  });
}
