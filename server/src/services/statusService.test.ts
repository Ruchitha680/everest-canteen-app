import { getStatus, SERVICE_NAME } from './statusService';

describe('statusService', () => {
  it('returns an ok payload identifying the e-canteen API', () => {
    const status = getStatus();

    expect(status.status).toBe('ok');
    expect(status.service).toBe(SERVICE_NAME);
  });

  it('stamps a valid ISO timestamp and non-negative uptime', () => {
    const status = getStatus();

    expect(typeof status.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(status.timestamp))).toBe(false);
    expect(status.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(typeof status.uptimeSeconds).toBe('number');
    expect(status.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
