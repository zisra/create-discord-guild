#!/usr/bin/env node
import { discord } from './discord.ts';
import { help, parseOptions } from './options.ts';
import { setup } from './setup.ts';
import { version } from './version.ts';

async function main() {
  const options = parseOptions(process.argv.slice(2), process.env.DISCORD_BOT_TOKEN);
  if (options.action === 'help') return console.log(help);
  if (options.action === 'version') return console.log(version);

  if (options.action === 'preview') {
    if (options.json) return console.log(JSON.stringify({ dryRun: true, ...options.plan }));
    const { guildId, guildName, ownerId, role, channelId, timeout } = options.plan;
    console.log('Dry run. No Discord requests will be made.');
    console.log(`Server: ${guildId}${guildName ? ` (${guildName})` : ''}`);
    console.log(`Recipient: ${ownerId ?? 'server owner'}`);
    console.log(
      `If absent: issue a single-use invite in ${channelId ?? 'the first text channel'} for ${timeout}s.`,
    );
    console.log(
      role.id
        ? `Reuse administrator role ${role.id}.`
        : `Create administrator role: ${JSON.stringify(role, null, 2)}`,
    );
    return;
  }
  const result = await setup(options.plan, discord(options.token), (url) => {
    console.error(`Single-use invite: ${url} (waiting up to ${options.plan.timeout}s)`);
  });
  if (options.json) return console.log(JSON.stringify(result));
  console.log(
    `Member ${result.ownerId} ${result.assigned ? 'received' : 'already has'} role ${result.roleId} in server ${result.guildId}.`,
  );
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Setup failed.');
  process.exitCode = 1;
}
