import { parseArgs } from 'node:util';

export const help = `Usage: create-discord-guild --guild-id <id> [options]

Grant an administrator role in a server where your bot is installed.

  -g, --guild-id <id>               Existing server (required)
  -n, --guild-name <name>           Require an exact server name match
  -i, --owner-id <id>               Recipient (default: server owner)
      --channel-id <id>             Text channel for a one-use invite
      --timeout <seconds>           Join deadline and invite lifetime (default: 300)
  -t, --bot-token <token>           Override DISCORD_BOT_TOKEN
      --admin-role-id <id>          Reuse an existing administrator role
  -r, --admin-role-name <name>      Role name (default: Admin)
  -c, --admin-role-color <hex>      Six hexadecimal digits (default: #99AAB5)
  -e, --admin-role-emoji <emoji>    Unicode role icon
  -h, --admin-role-hoist <bool>     Separate member group (true/false)
  -m, --admin-role-mentionable <bool>  Allow mentions (true/false)
      --json                        Print one JSON result on stdout
      --dry-run                     Preview locally without a token
      --help                        Show help
  -V, --version                     Show version`;

export function snowflake(value: string | undefined, flag: string): string {
  if (!value || !/^[1-9]\d{16,19}$/.test(value) || BigInt(value) >= 2n ** 64n) {
    throw new Error(`Expected a Discord ID for --${flag}.`);
  }
  return value;
}

function boolean(value: string | undefined, flag: string) {
  if (value === undefined || value === 'false') return false;
  if (value === 'true') return true;
  throw new Error(`Use true or false for --${flag}.`);
}

export function parseOptions(args: string[], envToken?: string) {
  const { values } = parseArgs({
    args,
    options: {
      json: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean' },
      version: { type: 'boolean', short: 'V' },
      'guild-id': { type: 'string', short: 'g' },
      'guild-name': { type: 'string', short: 'n' },
      'owner-id': { type: 'string', short: 'i' },
      'channel-id': { type: 'string' },
      timeout: { type: 'string', default: '300' },
      'bot-token': { type: 'string', short: 't' },
      'admin-role-id': { type: 'string' },
      'admin-role-name': { type: 'string', short: 'r' },
      'admin-role-color': { type: 'string', short: 'c' },
      'admin-role-emoji': { type: 'string', short: 'e' },
      'admin-role-hoist': { type: 'string', short: 'h' },
      'admin-role-mentionable': { type: 'string', short: 'm' },
    },
  });

  if (values.help || args.length === 0) return { action: 'help' } as const;
  if (values.version) return { action: 'version' } as const;

  const guildId = snowflake(values['guild-id'], 'guild-id');
  const ownerId = values['owner-id'];
  const channelId = values['channel-id'];
  const timeout = Number(values.timeout);
  if (!/^\d+$/.test(values.timeout) || timeout < 1 || timeout > 604800) {
    throw new Error('Use a --timeout between 1 and 604800 seconds.');
  }
  const roleId = values['admin-role-id'];
  if (
    roleId &&
    Object.keys(values).some((key) => key.startsWith('admin-role-') && key !== 'admin-role-id')
  ) {
    throw new Error('Role customization cannot be combined with --admin-role-id.');
  }
  const name = (values['admin-role-name'] ?? 'Admin').trim();
  const color = values['admin-role-color'] ?? '#99AAB5';
  if (!name || name.length > 100) throw new Error('Use a role name of 1–100 characters.');
  if (!/^#?[\da-f]{6}$/i.test(color)) throw new Error('Use a role color like #99AAB5.');

  const emoji = values['admin-role-emoji'];
  if (emoji !== undefined && !/^\p{RGI_Emoji}$/v.test(emoji)) {
    throw new Error('Use a single Unicode emoji for --admin-role-emoji.');
  }

  const plan = {
    guildId,
    channelId: channelId === undefined ? undefined : snowflake(channelId, 'channel-id'),
    timeout,
    guildName: values['guild-name'],
    ownerId: ownerId === undefined ? undefined : snowflake(ownerId, 'owner-id'),
    role:
      roleId !== undefined
        ? { id: snowflake(roleId, 'admin-role-id') }
        : {
            name,
            permissions: '8',
            colors: { primary_color: Number.parseInt(color.replace('#', ''), 16) },
            unicode_emoji: emoji,
            hoist: boolean(values['admin-role-hoist'], 'admin-role-hoist'),
            mentionable: boolean(values['admin-role-mentionable'], 'admin-role-mentionable'),
          },
  };

  if (values['dry-run']) return { action: 'preview' as const, json: values.json, plan };
  const token = (values['bot-token'] ?? envToken)?.trim();
  if (!token) throw new Error('Set DISCORD_BOT_TOKEN or supply --bot-token.');
  return { action: 'setup' as const, json: values.json, token, plan };
}

export type Plan = Extract<ReturnType<typeof parseOptions>, { action: 'setup' }>['plan'];
