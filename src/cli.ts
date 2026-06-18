#!/usr/bin/env node
import { discord } from './discord.ts';
import { help, parseOptions } from './options.ts';
import { setup } from './setup.ts';
import { version } from './version.ts';

async function main() {
  const options = parseOptions(process.argv.slice(2), process.env.DISCORD_BOT_TOKEN);
  if (options.action === 'help') return console.log(help);
  if (options.action === 'version') return console.log(version);

  const result = await setup(options.plan, discord(options.token), (url) => {
    console.error(`Single-use invite: ${url} (waiting up to ${options.plan.timeout}s)`);
  });
  console.log(`Member ${result.ownerId} ${result.assigned ? 'received' : 'already has'} role ${result.roleId} in server ${result.guildId}.`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Setup failed.');
  process.exitCode = 1;
}
