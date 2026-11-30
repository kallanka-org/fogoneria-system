import { HttpException, type ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  PublicClubJoinRateLimitGuard,
  PublicClubReadRateLimitGuard,
} from './public-club-rate-limit.guard.js';

function context(ip = '203.0.113.10'): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ ip }),
    }),
  } as unknown as ExecutionContext;
}

describe('PublicClubRateLimitGuard', () => {
  it('limita las lecturas por IP', () => {
    const guard = new PublicClubReadRateLimitGuard();
    guard.configure({ limit: 2, windowMs: 60_000, keyPrefix: 'test-read' });
    expect(guard.canActivate(context('198.51.100.1'))).toBe(true);
    expect(guard.canActivate(context('198.51.100.1'))).toBe(true);
    expect(() => guard.canActivate(context('198.51.100.1'))).toThrow(HttpException);
    expect(guard.canActivate(context('198.51.100.2'))).toBe(true);
  });

  it('limita las afiliaciones por IP', () => {
    const guard = new PublicClubJoinRateLimitGuard();
    guard.configure({ limit: 1, windowMs: 60_000, keyPrefix: 'test-join' });
    expect(guard.canActivate(context('198.51.100.3'))).toBe(true);
    expect(() => guard.canActivate(context('198.51.100.3'))).toThrow(HttpException);
  });
});
