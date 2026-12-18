# SPBC Telegram bot

The bot is a private church workspace. The slash menu contains ten primary commands. Inline actions use the same handlers as the corresponding slash commands. Help and the home/tools menus use the current user's permissions; the global Telegram slash list is a discovery surface, not an authorization boundary.

## Main commands

| Command | Action |
|---|---|
| `/start` | Open the menu, or accept an existing invitation through a start link. |
| `/review` | Open today's greeting review. Select **Prepare drafts** to scan for today's celebrations. No message is automatically shared. |
| `/members [name or phone]` | Browse the directory, or search by name, phone, role or family. |
| `/events [add]` | List upcoming church events or open the event creation form. |
| `/tasks [add title \| overdue]` | List tasks, enter the creation flow, quick-add with dates/tags, or show due/overdue tasks. |
| `/bulletin` | Preview the weekly bulletin and manually share it. |
| `/bible <book chapter:verse>` | Look up a Tamil Bible passage, e.g. `/bible John 3:16`. |
| `/reports [quality]` | Church statistics or member data-quality checks. |
| `/help [topic]` | Contextual command reference. |
| `/cancel` | Cancel current wizard and return to the menu. |

## Tools and advanced shortcuts

The **Bible & tools** submenu links to upcoming celebrations, the monthly calendar, custom verses, memorials, templates, access administration, settings, CSV export and encrypted backup status. Availability follows the user's permissions.

- `/upcoming [7|14|30]`, `/calendar`, `/templates`, `/genwish <name>`
- `/listverses [birthday|wedding|youth|elder]`, `/addverse <type> <reference>`, `/delverse <id>`
- `/listmemorials`, `/addmemorial <MM-DD> <name> [, note]`, `/delmemorial <id>`
- `/users`, `/invite`, `/settings`, `/export`, `/backup`, `/ping`
- `/skip` advances only optional fields in an active wizard. It does not exit the wizard.

Older shortcuts remain valid: `/menu`, `/admin`, `/dashboard`, `/find`, `/addevent`, `/addtask`, `/stats`, `/dataquality`. `/verses` and `/memorials` are convenience aliases. Deleting a verse or memorial requires its actual database ID and the relevant permission.

The backup command reports encrypted archive verification status, not a raw database download. The greeting review and bulletin open previews; the administrator explicitly confirms sharing through WhatsApp.

## Architecture

- `src/bot/commands.js`: Command inventory, aliases, subcommands, argument validation, menu descriptions, permissions.
- `src/bot/router.js`: Single message dispatcher. Exact command tokens; private chats and authoritative user permissions enforced on commands, callbacks and wizard responses. Invalid or unknown commands do not clear the current form.
- `src/bot/handlers/`: Existing callback and state handlers, shared with corresponding commands.
- `src/bot/handlers/home.js`: Permission-filtered home/tools navigation and generated help.
- `src/bot/ui.js`: Common edit-in-place renderer and IST date-picker controls.

The design follows [Telegram's command/menu guidance](https://core.telegram.org/bots/features#commands) and the [Bot API command registration contract](https://core.telegram.org/bots/api#setmycommands). The public `/start` welcome and invitation flow remains available; administrative commands and inline routes are checked separately.

Run `npm test` for mocked command routing, permission, date, search and wizard regression coverage. These tests never operate on live member records or send real Telegram messages.
