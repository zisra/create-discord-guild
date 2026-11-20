import { setTimeout as sleep } from 'node:timers/promises';
import { version } from './version.ts';

const base = 'https://discord.com/api/v10';

export class DiscordError extends Error {
  readonly code?: number;

  constructor(status: number, message: string, code?: number) {
    super(`Discord HTTP ${status}${code ? ` (${code})` : ''}: ${message}`);
    this.code = code;
  }
}

export function discord(token: string, send = fetch) {
  return async function request<T>(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const timeout = AbortSignal.timeout(15_000);
    const init: RequestInit = {
      method,
      headers: {
        Authorization: `Bot ${token}`,
        'User-Agent': `DiscordBot (https://github.com/zisra/create-discord-guild, ${version})`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      redirect: 'error',
    };

    // Retry only explicit rate limits. Replaying an ambiguous POST could duplicate a role.
    for (let attempt = 0; ; attempt++) {
      const response = await send(base + path, init);
      if (response.ok) {
        if (method === 'PUT' && response.status === 204) return undefined as T;
        return response.json();
      }
      const error = await response.json().catch(() => null);
      const delay = error?.retry_after;
      if (
        response.status === 429 &&
        attempt < 2 &&
        typeof delay === 'number' &&
        delay >= 0 &&
        delay <= 5
      ) {
        await sleep(Math.ceil(delay * 1000), undefined, { signal: init.signal! });
        continue;
      }
      const message = typeof error?.message === 'string' ? error.message : 'Request failed';
      const code = typeof error?.code === 'number' ? error.code : undefined;
      throw new DiscordError(response.status, message.replaceAll(token, '[redacted]'), code);
    }
  };
}

export type Request = ReturnType<typeof discord>;
