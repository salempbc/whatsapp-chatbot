# Database backup and recovery

Backups contain confidential congregation records and configuration. Use only the encrypted backup workflow. Never attach database dumps to Telegram, email or public GitHub issues.

## Configure

- Use the exact same `MONGO_DB_NAME` as the running application.
- Generate a 32-byte base64 key: `openssl rand -base64 32`.
- Store the key as a protected secret named `BACKUP_ENCRYPTION_KEY` in the GitHub repository and securely retain an independent recovery copy. Losing the key loses access to the backups. Never commit it.
- Configure MongoDB credentials restricted to the appropriate database.

## Export

The scheduled GitHub Actions workflow runs `node scripts/run_backup.js`, creates a versioned AES-256-GCM encrypted archive (`.spbc.enc`), and uploads it with 30-day retention. BSON values are serialized using Extended JSON. Session and scheduler lease collections are excluded. The logical export is not a transactionally consistent replica-set snapshot; schedule it outside heavy writes or use managed point-in-time backups for stronger recovery guarantees.

For a local export, run the same script with the correct database URI, name and key. It writes into `backups/`, which is ignored by Git. Keep this directory restricted.

## Recovery rehearsal

1. Obtain an encrypted archive and the correct key in a restricted working directory.
2. Run `node scripts/restore_backup.js path/to/archive.spbc.enc` to authenticate and inspect the archive without database writes.
3. Provision a **distinct empty recovery database**, set `RESTORE_DB_NAME` to that name, and use a narrowly scoped recovery URI.
4. Run `node scripts/restore_backup.js path/to/archive.spbc.enc --confirm`. The tool refuses the source/application database, existing collections, or destructive drop flags.
5. Verify counts, indexes, sample family relationships, dates, greeting records, access roles (new sessions are required) and application functionality against the recovered database. Do not point the live service at the test database.
6. Record the rehearsal duration, archive date and outcome. Delete the isolated rehearsal database only after approval.

Archive authentication is not proof of successful recovery. Local dashboard backup health only covers a local archive, not artifacts stored in CI; verify the scheduled workflow separately. Legacy JSON/gzip archives are inspection-only and require a separately planned migration.
