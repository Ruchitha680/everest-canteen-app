import type { VerifiedEmailSource } from '../types';
import {
  createStaticVerifiedEmailSource,
  staticVerifiedEmailSource,
} from './verifiedEmailSource';

describe('staticVerifiedEmailSource', () => {
  it('satisfies the VerifiedEmailSource contract', () => {
    expect(typeof staticVerifiedEmailSource.getVerifiedEmail).toBe('function');
  });

  it('resolves a verified email without any user action', async () => {
    const source: VerifiedEmailSource = staticVerifiedEmailSource;

    const email = await source.getVerifiedEmail();

    expect(typeof email).toBe('string');
    expect(email!.length).toBeGreaterThan(0);
  });

  it('allows injecting a specific email for future verification flows', async () => {
    const source = createStaticVerifiedEmailSource('aayush@example.com');

    await expect(source.getVerifiedEmail()).resolves.toBe('aayush@example.com');
  });
});
