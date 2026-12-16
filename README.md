# create-discord-guild

Set up an administrator role for one person in an existing Discord server. If the person hasn't joined, the CLI prints a single-use invite and waits for their Discord ID. Existing members skip the invite.

**Migrating from 1.x** — Discord [retired server creation by apps](https://docs.discord.com/developers/change-log#deprecating-guild-creation-by-apps) on July 15, 2025. Create your server in Discord, install your bot, and pass `--guild-id`. The optional `--guild-name` now checks the server name. The default recipient is the **server owner**. Use `--owner-id` to choose another user. Granting a role leaves server ownership unchanged.

## Preview a setup

Use Node.js 22.18 or later. Replace the example IDs with IDs copied from Discord using Developer Mode.

```sh
pnpm dlx create-discord-guild@2 --dry-run \
  --guild-id 123456789012345678 \
  --owner-id 234567890123456789 \
  --admin-role-name "Server Admin" \
  --admin-role-color '#5865F2'
```

A dry run validates your options locally. It needs no credentials and cannot check server settings or permissions.

## Grant the role

**Administrator grants full server access.** Verify the recipient ID and use a bot you control. For a new administrator role, the bot needs Administrator permission. Keep the bot's highest role above the role it will assign. For invites, the bot needs access to the text channel and permission to create invites. See [Discord's role hierarchy](https://docs.discord.com/developers/topics/permissions#permission-hierarchy) and [role creation rules](https://docs.discord.com/developers/resources/guild#create-guild-role).

Set `DISCORD_BOT_TOKEN` through your secret manager or shell. Keep tokens out of command history. Run the same command without `--dry-run` when ready.

```sh
pnpm dlx create-discord-guild@2 \
  --guild-id 123456789012345678 \
  --owner-id 234567890123456789 \
  --admin-role-name "Server Admin" \
  --admin-role-color '#5865F2'
```

If an invite appears, share it privately. Anyone with the link can use its single entry. Only the requested user can receive the role. The CLI checks membership every three seconds using Discord's REST API. No gateway connection or privileged members intent is needed. If the wait expires, no role is created.

## Reuse a role

To avoid duplicates, setup stops if the new role name already exists. Check the role in Discord and supply its ID to reuse it. The role must have Administrator permission and cannot be managed by an integration or be `@everyone`. Omit all styling options when reusing a role.

```sh
pnpm dlx create-discord-guild@2 -g 123456789012345678 \
  -i 234567890123456789 --admin-role-id 345678901234567890 --json
```

If assignment fails after creation, the role remains on the server. The error includes the ID for a retry. If the member already has the selected role, no changes are made.

## Options

| Flag | Behavior |
| --- | --- |
| `-g, --guild-id` | Required server ID |
| `-n, --guild-name` | Stop unless the server name matches exactly |
| `-i, --owner-id` | Recipient user ID, defaults to the server owner |
| `-t, --bot-token` | Override `DISCORD_BOT_TOKEN` for this run |
| `--channel-id` | Invite channel, defaults to the first text channel returned by Discord |
| `--timeout` | Invite lifetime and join deadline in seconds, 1–604800, default 300 |
| `--admin-role-id` | Assign an existing role by ID |
| `-r, --admin-role-name` | New role name, default `Admin` |
| `-c, --admin-role-color` | Six hex digits with optional `#`, default `#99AAB5` |
| `-e, --admin-role-emoji` | One Unicode emoji on servers with role icons |
| `-h, --admin-role-hoist` | Show separately in the member list, `true` or `false`, default `false` |
| `-m, --admin-role-mentionable` | Allow mentions, `true` or `false`, default `false` |
| `--dry-run` | Preview locally |
| `--json` | Write one JSON result to stdout |
| `--help`, `-V, --version` | Print usage or version |

A successful live JSON result contains `guildId`, `ownerId`, `roleId`, and `assigned`. The last field is false when the role was already assigned. Errors and invite links go to stderr. Keep those logs private. Errors return exit code 1.

## Development

Use the pnpm version pinned in `package.json`. The CLI has no runtime dependencies.

```sh
pnpm install --frozen-lockfile
pnpm start --help
pnpm check
pnpm build
pnpm pack
```

`pnpm check` runs Prettier, strict TypeScript checks, and offline tests with mocked Discord responses. `pnpm format` formats the source and tests. Packing rebuilds the executable in `dist/`.
