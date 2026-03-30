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
    const response = await send(base + path, {
      method,
      headers: {
        Authorization: `Bot ${token}`,
        'User-Agent': `DiscordBot (https://github.com/zisra/create-discord-guild, ${version})`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      redirect: 'error',
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      const message = typeof error?.message === 'string' ? error.message : 'Request failed';
      throw new DiscordError(response.status, message.replaceAll(token, '[redacted]'), error?.code);
    }
    if (method === 'PUT' && response.status === 204) return undefined as T;
    return response.json();
  };
}

export type Request = ReturnType<typeof discord>;
