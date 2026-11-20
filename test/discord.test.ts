import assert from 'node:assert/strict';
import test from 'node:test';
import { discord, DiscordError } from '../src/discord.ts';

test('authenticates and handles empty role assignment responses', async () => {
  const request = discord('secret', async (url, init) => {
    assert.equal(url, 'https://discord.com/api/v10/example');
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bot secret');
    assert.equal(init?.method, 'PUT');
    assert.ok(init.signal);
    return new Response(null, { status: 204 });
  });
  assert.equal(await request('PUT', '/example'), undefined);
});

test('preserves Discord error codes and redacts tokens', async () => {
  const request = discord('secret', async () =>
    Response.json({ message: 'Invalid secret', code: 50013 }, { status: 403 }),
  );
  await assert.rejects(request('GET', '/example'), (error) => {
    assert.ok(error instanceof DiscordError);
    assert.equal(error.code, 50013);
    assert.doesNotMatch(error.message, /secret/);
    return true;
  });
});

test('handles non-JSON errors', async () => {
  const request = discord('secret', async () => new Response('Gateway', { status: 502 }));
  await assert.rejects(request('GET', '/example'), /HTTP 502/);
});

test('retries a short Discord rate limit and bounds repeated attempts', async () => {
  let calls = 0;
  const limited = () => Response.json({ retry_after: 0 }, { status: 429 });
  const request = discord('token', async () =>
    ++calls === 2 ? Response.json({ ok: true }) : limited(),
  );
  assert.deepEqual(await request('GET', '/example'), { ok: true });
  await assert.rejects(request('GET', '/example'), /429/);
  assert.equal(calls, 5);
});

test('never replays a failed create request on a server error', async () => {
  let calls = 0;
  const request = discord('token', async () => {
    calls++;
    return new Response(null, { status: 503 });
  });
  await assert.rejects(request('POST', '/example', {}), /503/);
  assert.equal(calls, 1);
});
