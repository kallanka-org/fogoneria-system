import { Injectable } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard.js';

function envInt(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

/**
 * Límites de los endpoints públicos del club.
 *
 * Son un backstop del lado de la API: el BFF también limita por IP de cliente.
 * Con el BFF delante, `request.ip` es la IP de la instancia web, así que estos
 * topes deben ser holgados; el límite fino por comensal vive en el BFF.
 */
@Injectable()
export class PublicClubReadRateLimitGuard extends RateLimitGuard {
  constructor() {
    super();
    this.configure({
      limit: envInt('PUBLIC_CLUB_READ_RATE_LIMIT', 300),
      windowMs: envInt('PUBLIC_CLUB_READ_RATE_WINDOW_MS', 60_000),
      keyPrefix: 'public-club-read',
    });
  }
}

@Injectable()
export class PublicClubJoinRateLimitGuard extends RateLimitGuard {
  constructor() {
    super();
    this.configure({
      limit: envInt('PUBLIC_CLUB_JOIN_RATE_LIMIT', 60),
      windowMs: envInt('PUBLIC_CLUB_JOIN_RATE_WINDOW_MS', 600_000),
      keyPrefix: 'public-club-join',
    });
  }
}
