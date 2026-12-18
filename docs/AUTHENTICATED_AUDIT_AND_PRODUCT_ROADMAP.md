# SPBC administration: authenticated QA and product roadmap

## Objective and scope
Make the system reliable for a small church office on desktop, and convenient for volunteers on a phone or Telegram. Prefer a coherent, usable directory, calendar, tasks, greetings and reports to extra modules without real workflows. Preserve existing member records and the existing Render free service. Never test sends, deletes, restores or access-management mutations on real church data.

## Findings addressed in this change

| Area | Finding | Remediation |
|---|---|---|
| Templates | Editor used the legacy text field while records use content; edits could be lost | Explicit writable fields, legacy compatibility, type/category/content validation |
| Greetings | Upcoming celebration payload contained unnecessary private member information | Purpose-limited projection and active-record checks for previews |
| Greetings | Date queries could include disabled greeting types for people with two simultaneous celebrations | Explicit per-type checks for today and tomorrow |
| Directory | Archive was not discoverable or reversible from the list | Privileged archived filter and individual/bulk restore |
| Directory | Missing/archived bulk targets could produce misleading success | Validate selection; load actual state after mutation |
| Directory | Partial update could reset existing profile fields | Merge existing record before sanitizing, with status authorization |
| Member editor | Photo input allowed documents and oversized base64 requests | Restrict to images, compress to fit request limit, preserve unchanged photos |
| Member editor | Configured attributes were not available on the profile | Purpose-limited schema endpoint and labeled editable fields |
| Access control | Delegated users could grant privileges outside their own authority | Central server-side delegation policy plus protected account checks |
| Preferences | Boolean coercion could turn a string “false” into true; attributes accepted invalid shapes | Validate before updating settings |
| Integrations | Admin ping could report success despite a swallowed error | Require real Telegram connection and await send |
| Accessibility | Household actions, profile file input, visible button labels | Keyboard-reachable controls, explicit labels, stronger contrast |

## Verification protocol
- Unit and route tests: `npm test`; lint and integrity: `npm run check`.
- Browser smoke: `python tools/ui-smoke.py`.
- Authenticated integration: local MongoDB 7 on port 27017; `npm run build && python tools/authenticated-audit.py`. Set AUDIT_MONGO_PORT if needed.
- Browser fixture creates a uniquely named database, random ephemeral passcode and synthetic roles/records; outbound Telegram requests are blocked. It never connects to MONGO_URI. The fixture deletes only its temporary database at shutdown.
- Audit desktop and mobile destinations, dialogs, real writes and persistence, data permissions, CSRF and sign-out; axe WCAG 2.2 A/AA rule coverage. Automated accessibility is not an equivalent to full manual conformance testing.
- Before release, review a real authorized session without writing member data. Do not include production personal information in screenshots or logs.
- Separate production smoke checks (health, readiness, deployment revision, read-only navigation). Verify real Telegram delivery only with permission to send to a test chat.

## Researched product direction

### P0 — Trustworthiness and safe operations
1. Keep server-side capability checks as the source of truth. Add a route/action/record authorization matrix, non-admin regression tests and audit entries for archive/restore, permission changes and exports. Separate greetings and directory access from confidential pastoral records. Avoid publishing phone numbers through overly broad permissions.
2. Add inline form error messages, focus first error, preserve input on failed save, and prevent concurrent double-submit. Use clear recovery and retry states; don't let offline mutations pretend to work.
3. Give church staff a non-secret system status view: last scheduler execution, next intended run, webhook availability, pending greetings, backup age and last successful verified restore. Distinguish actually delivered from manually recorded and failed.

### P1 — People, households and care
4. Stable household IDs instead of name-only grouping, relationship roles, reconciliation of orphaned members; manual duplicate review with before/after merge preview and undo strategy.
5. Tags and managed ministry groups, filterable saved views, explicit list export scope and counts; remember only view preferences locally, not PII.
6. Configurable communication consent by channel and purpose, opt-outs respected by greeting preparation, record correction and change-request workflow for members. Avoid including private notes in greetings, reports, or AI prompts.
7. Follow-up templates with assigned owners, due dates and steps: first-time visitor → contact permission → welcome → follow-up; membership class, baptism interest, home visit, pastoral follow-up. Link tasks to member/event IDs with permission-aware display. Include overdue queues and handover; no automatic unsolicited messages.

### P2 — Services and calendar
8. Recurring events with exception dates, timezone-aware calendar import/export, service plans (order of worship, hymns, Scripture, media references), volunteer availability and conflict checks. Confirm changes and support substitution.
9. Ministry scheduling with one-click accept/decline, reminders for accepted assignments, clear roles and service-day print view. Do not send messages to members until explicitly approved.
10. Attendance sessions with date/meeting/ministry, counts and optional member check-in. Track first visits and follow-up only with suitable consent. Do not add children’s check-out or sensitive safeguarding records before defining roles, access policy and operational safeguards.

### P3 — Reporting, usability and automation
11. Actionable reports: missing birthdays, duplicate phones/households, unassigned follow-ups, upcoming celebrations and volunteer coverage. Show data freshness and explanation of counts; filter by period and ministry. CSV/print exports protect sensitive fields.
12. Provide role-specific home screens, keyboard command search, table density preferences, meaningful empty states and responsive forms. Localize the church-facing labels and message templates to Tamil/English as appropriate. Avoid ornamental charts and repeat navigation.
13. Use a durable idempotent job ledger and retry queue, backoff and delivery receipts. Separate event time from actual execution; avoid assuming a sleeping free service can run a timer. On-demand Telegram webhooks and safe catch-up can improve availability, but Render Free cannot guarantee 24/7 uptime.
14. Do not add donations/accounting, payroll, child safety workflows or mass communications without concrete church governance requirements. Avoid creating additional paid infrastructure.

## External references and how they inform the roadmap
- [ChurchSuite Address Book](https://support.churchsuite.com/article/534-getting-started-with-the-address-book): directory, tags, internal notes, custom fields, onboarding, flows.
- [ChurchSuite communication options](https://support.churchsuite.com/article/475-managing-communication-preferences): purpose-specific consent and separate rota reminders.
- [Planning Center People](https://www.planningcenter.com/people): member records, lists and staged follow-up.
- [Planning Center Services](https://www.planningcenter.com/services): service run sheets and availability-aware volunteer scheduling.
- [Planning Center Check-Ins](https://www.planningcenter.com/check-ins): attendance linked to profiles, registration and follow-up; adopt only age-appropriate safeguards.
- [Breeze church management](https://www.breezechms.com/): compare small-church administration priorities against larger enterprise modules.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): accessible names, keyboard/focus, contrast, reflow and target size.
- [GOV.UK validation pattern](https://design-system.service.gov.uk/patterns/validation/): retain user input, inline field errors, focused summary.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/): verification of sessions, server-side authorization, input validation and logging.
- [OWASP Broken Access Control](https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/): default deny and functional authorization tests.
- [Telegram Mini Apps](https://core.telegram.org/bots/webapps): validate initData server-side and do not trust client-provided identity.
- [Telegram Bot API](https://core.telegram.org/bots/api#getwebhookinfo): delivery diagnostics and webhook status.
- [Render Free limitations](https://render.com/docs/free): sleep, cold start, ephemeral filesystem and monthly limits. No guaranteed availability on free compute.

Roadmap items are proposals, not claims of implemented production functionality.
