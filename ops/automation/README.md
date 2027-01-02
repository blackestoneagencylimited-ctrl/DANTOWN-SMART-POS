# DANTOWN POS Python Automation

This operations companion runs alongside the existing POS. It uses only the
Python standard library.

## Features

- Checks the deployed DANTOWN POS website every 5 minutes by default.
- Sends webhook or SMTP alerts when health changes.
- Creates source backups with secrets and dependencies excluded.
- Creates a PostgreSQL custom-format backup with `pg_dump` when configured.
- Retains backups for 14 days by default.
- Writes operational logs to `ops/automation/state/automation.log`.

## Setup

1. Install Python 3.10 or newer.
2. Install PostgreSQL command-line tools and ensure `pg_dump` is on `PATH`.
3. Copy `.env.example` to `.env` in this directory.
4. Set `DANTOWN_DATABASE_URL` to a least-privilege Supabase direct or pooler
   database connection string.
5. Set `DANTOWN_BACKUP_DIR` to a secure local or encrypted backup directory.
6. Optionally configure `DANTOWN_WEBHOOK_URL` or SMTP variables.

## Test

```powershell
python ops/automation/dantown_automation.py check
python ops/automation/dantown_automation.py backup
```

The backup command deliberately fails visibly when database credentials are not
configured. It does not use the Supabase service-role key or expose secrets in
the frontend.

## Run continuously

Windows:

```bat
ops\automation\run-windows.bat
```

Linux/macOS:

```sh
sh ops/automation/run-linux-macos.sh
```
