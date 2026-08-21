import type { StatusResponse } from '../types/http';

export const SERVICE_NAME = 'e-canteen-api';

export function getStatus(): StatusResponse {
  return {
    status: 'ok',
    service: SERVICE_NAME,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime() * 10) / 10,
  };
}
