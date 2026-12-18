// Single inventory for Telegram's slash menu, help, validation and authorization.
// Route-backed commands use the same handlers as inline buttons.
const groups = {
  members: "canManageMembers", greetings: "canSendGreetings", events: "canManageEvents",
  tasks: "canManageTasks", bulletin: "canManageEvents", scripture: "canSendGreetings",
  reports: "canViewAnalytics", access: "canManageUsers", settings: "canEditSettings", exports: "canExportData"
};

const command = (group, description, options = {}) => ({ group, description, permission: groups[group] || null, ...options });
export const COMMANDS = Object.freeze({
  start: command("general", "Open the church menu", { menu: true, public: true, pattern: /^(.*)$/s }),
  menu: command("general", "Open the church menu", { route: "home:show", aliases: ["admin", "dashboard"] }),
  review: command("greetings", "Review today's greetings", { menu: true, route: "review:summary" }),
  members: command("members", "Browse or search members", { menu: true, usage: "/members [name or phone]", pattern: /^(.*)$/s }),
  events: command("events", "View or add church events", { menu: true, route: "events:list", usage: "/events [add]", subcommands: { add: "addevent" } }),
  tasks: command("tasks", "View, add or filter tasks", { menu: true, route: "tasks:list", usage: "/tasks [add title | overdue]", subcommands: { add: "addtask", overdue: "overdue" } }),
  bulletin: command("bulletin", "View the weekly bulletin", { menu: true, route: "bulletin:show" }),
  bible: command("scripture", "Look up a Tamil Bible passage", { menu: true, usage: "/bible <book chapter:verse>", pattern: /^(.*)$/s }),
  reports: command("reports", "View reports and data quality", { menu: true, route: "stats:show", aliases: ["stats"], usage: "/reports [quality]", subcommands: { quality: "dataquality" } }),
  help: command("general", "Show commands and help", { menu: true, usage: "/help [topic]", pattern: /^(.*)$/s }),
  cancel: command("general", "Cancel the current action", { menu: true }),
  find: command("members", "Search by name, phone or family", { hiddenHelp: true, usage: "/find [name or phone]", pattern: /^(.*)$/s }),
  addevent: command("events", "Add an event", { hiddenHelp: true, route: "events:add:start" }),
  calendar: command("events", "Show the monthly celebration calendar", { route: "calendar:show:current" }),
  addtask: command("tasks", "Create a task or quick-add with dates and tags", { hiddenHelp: true, usage: "/addtask [title]", pattern: /^(.*)$/s }),
  overdue: command("tasks", "Show due and overdue tasks", { hiddenHelp: true, route: "tasks:overdue" }),
  upcoming: command("greetings", "Show upcoming celebrations", { usage: "/upcoming [7|14|30]", pattern: /^(7|14|30)?$/ }),
  genwish: command("greetings", "Preview a birthday wish", { usage: "/genwish <name>", pattern: /^(.+)$/s }),
  templates: command("greetings", "Manage birthday and wedding templates", { route: "templates:show", permission: "canManageTemplates" }),
  listverses: command("scripture", "List custom event verses", { aliases: ["verses"], usage: "/listverses [birthday|wedding|youth|elder]", pattern: /^(birthday|wedding|youth|elder)?$/i }),
  addverse: command("scripture", "Add a custom event verse", { permission: "canManageTemplates", usage: "/addverse <type> <reference>", pattern: /^(birthday|wedding|youth|elder)\s+(.+)$/is }),
  delverse: command("scripture", "Delete a custom verse by ID", { permission: "canManageTemplates", usage: "/delverse <id>", pattern: /^([a-f0-9]{24})$/i }),
  listmemorials: command("members", "List memorial dates", { aliases: ["memorials"] }),
  addmemorial: command("members", "Record a memorial date", { usage: "/addmemorial <MM-DD> <name> [, note]", pattern: /^(\d{2}-\d{2})\s+([^,]+)(?:,\s*(.+))?$/s }),
  delmemorial: command("members", "Delete a memorial by ID", { permission: "canDeleteMembers", usage: "/delmemorial <id>", pattern: /^([a-f0-9]{24})$/i }),
  dataquality: command("reports", "Check member data quality", { hiddenHelp: true, route: "stats:quality" }),
  users: command("access", "Manage church access", { route: "users:list" }),
  invite: command("access", "Create a leader invitation", { route: "users:invite" }),
  settings: command("settings", "View scheduler settings", { route: "settings:show" }),
  export: command("exports", "Choose member export format", { route: "export:run" }),
  backup: command("exports", "Check encrypted backup status", { route: "export:backup" }),
  ping: command("general", "Check bot responsiveness"),
  skip: command("general", "Skip an optional wizard field", { stateOnly: true }),
  clear: command("general", "Remove an optional member field", { stateOnly: true })
});
const byName = new Map(Object.entries(COMMANDS).flatMap(([name, spec]) =>
  [[name, name], ...(spec.aliases || []).map(alias => [alias, name])]));

export const canUse = (user, permission) => Boolean(user && (!permission || user.role === "superadmin" || user.permissions?.[permission] === true));
export const menuCommands = () => Object.entries(COMMANDS).filter(([,spec]) => spec.menu)
  .map(([command,spec]) => ({ command, description: spec.description }));

// A command must occupy the beginning of the message and have a complete token.
// Arguments may contain arbitrary text, including other slash commands.
export function parseCommand(text, botUsername = "") {
  if (typeof text !== "string") return null;
  const match = /^\/([a-z0-9_]{1,32})(?:@([a-z0-9_]+))?(?:\s+([\s\S]*))?$/i.exec(text.trim());
  if (!match) return null;
  if (match[2] && (!botUsername || match[2].toLowerCase() !== botUsername.replace(/^@/, "").toLowerCase())) return { ignored: true };
  const typedName = match[1].toLowerCase();
  let name = byName.get(typedName);
  let input = (match[3] || "").trim();
  if (!name) return { unknown: true, typedName };
  let spec = COMMANDS[name];
  if (input && spec.subcommands) {
    const [, sub, rest = ""] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(input);
    const target = spec.subcommands[sub.toLowerCase()];
    if (!target || !Object.hasOwn(COMMANDS, target)) return { name, spec, invalid: true };
    name = target;
    spec = COMMANDS[name];
    input = rest.trim();
  }
  const args = (spec.pattern || /^$/).exec(input);
  return { name, spec, input, args, invalid: !args };
}

export const SKIPPABLE_STATES = new Set(["members.addDob", "members.linkWedding", "events.addTime", "tasks.addDueDate"]);

export const canClearField = state => state?.type === "members.editField" && ["dob","wedding","family","role","phone","address"].includes(state.field);
