#!/usr/bin/env python3
"""DANTOWN POS cross-platform operations monitor and backup runner.

Uses only the Python standard library. Secrets are read from environment/.env.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import logging
import os
import shutil
import smtplib
import subprocess
import sys
import time
import urllib.error
import urllib.request
import zipfile
from email.message import EmailMessage
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
OPS = Path(__file__).resolve().parent
STATE = OPS / "state"
DEFAULT_CONFIG = OPS / "config.json"


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


def config():
    load_env(OPS / ".env")
    if DEFAULT_CONFIG.exists():
        return json.loads(DEFAULT_CONFIG.read_text(encoding="utf-8"))
    return {}


def notify(cfg, subject, message):
    delivered = []
    webhook = os.getenv("DANTOWN_WEBHOOK_URL", "").strip()
    if webhook:
        payload = json.dumps(
            {"title": subject, "message": message, "source": "DANTOWN POS automation"}
        ).encode()
        request = urllib.request.Request(
            webhook,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                delivered.append(f"webhook:{response.status}")
        except Exception as error:
            logging.error("Webhook notification failed: %s", error)

    host = os.getenv("DANTOWN_SMTP_HOST", "").strip()
    recipient = os.getenv("DANTOWN_ALERT_TO", "").strip()
    if host and recipient:
        msg = EmailMessage()
        msg["Subject"] = f"[DANTOWN POS] {subject}"
        msg["From"] = os.getenv(
            "DANTOWN_SMTP_FROM", os.getenv("DANTOWN_SMTP_USER", "")
        )
        msg["To"] = recipient
        msg.set_content(message)
        try:
            port = int(os.getenv("DANTOWN_SMTP_PORT", "587"))
            with smtplib.SMTP(host, port, timeout=20) as smtp:
                smtp.starttls()
                user = os.getenv("DANTOWN_SMTP_USER", "")
                password = os.getenv("DANTOWN_SMTP_PASSWORD", "")
                if user:
                    smtp.login(user, password)
                smtp.send_message(msg)
            delivered.append("email")
        except Exception as error:
            logging.error("Email notification failed: %s", error)

    if not delivered:
        logging.info(
            "No notification channel configured. %s - %s", subject, message
        )
    else:
        logging.info(
            "Notification sent via %s: %s", ", ".join(delivered), subject
        )


def http_check(url, timeout=12):
    request = urllib.request.Request(
        url, headers={"User-Agent": "DANTOWN-POS-HealthMonitor/1.0"}
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.status, response.read(2048).decode("utf-8", "replace")


def monitor(cfg):
    targets = cfg.get("health_checks", [])
    failures = []
    for target in targets:
        name = target.get("name", target["url"])
        url = target["url"]
        try:
            status, _ = http_check(url, int(target.get("timeout_seconds", 12)))
            if not 200 <= status < 300:
                failures.append(f"{name}: HTTP {status}")
            else:
                logging.info("HEALTH OK %s (%s)", name, status)
        except Exception as error:
            failures.append(f"{name}: {type(error).__name__}: {error}")

    STATE.mkdir(parents=True, exist_ok=True)
    state = STATE / "health.json"
    old = {}
    if state.exists():
        try:
            old = json.loads(state.read_text(encoding="utf-8"))
        except Exception:
            pass

    current = {
        "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "failures": failures,
    }
    state.write_text(json.dumps(current, indent=2), encoding="utf-8")

    previous = old.get("failures", [])
    if failures and failures != previous:
        notify(cfg, "Service health problem", "\n".join(failures))
    elif previous and not failures:
        notify(cfg, "Services recovered", "All configured DANTOWN POS health checks are responding.")
    return not failures


def run_backup(cfg):
    backup_cfg = cfg.get("backup", {})
    raw_out = Path(
        os.getenv("DANTOWN_BACKUP_DIR", str(BASE / "backups"))
    ).expanduser()
    out = (raw_out if raw_out.is_absolute() else BASE / raw_out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    made = []

    db_url = os.getenv("DANTOWN_DATABASE_URL", "").strip()
    pg_dump = shutil.which("pg_dump")
    if db_url:
        if not pg_dump:
            raise RuntimeError(
                "DANTOWN_DATABASE_URL is set but pg_dump is not installed."
            )
        target = out / f"dantown-database-{stamp}.dump"
        command = [
            pg_dump,
            "--format=custom",
            "--no-owner",
            "--no-acl",
            "--file",
            str(target),
            db_url,
        ]
        subprocess.run(
            command,
            check=True,
            timeout=int(backup_cfg.get("database_timeout_seconds", 900)),
        )
        made.append(target)
    elif backup_cfg.get("require_database_backup", False):
        raise RuntimeError(
            "Database backup required but DANTOWN_DATABASE_URL is not configured."
        )
    else:
        logging.warning(
            "Database backup skipped: configure DANTOWN_DATABASE_URL."
        )

    raw_source = Path(backup_cfg.get("source_directory", "."))
    source = (
        raw_source if raw_source.is_absolute() else BASE / raw_source
    ).resolve()
    if backup_cfg.get("backup_source", True):
        target = out / f"dantown-source-{stamp}.zip"
        excluded = {
            ".git",
            "node_modules",
            "dist",
            "build",
            "__pycache__",
            ".venv",
            "venv",
            "backups",
            ".next",
        }
        with zipfile.ZipFile(
            target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6
        ) as archive:
            for file in source.rglob("*"):
                if not file.is_file():
                    continue
                if any(
                    part in excluded
                    for part in file.relative_to(source).parts
                ):
                    continue
                if file.name in {
                    ".env",
                    ".env.local",
                    ".env.production",
                } or file.suffix in {".pyc", ".log"}:
                    continue
                archive.write(file, file.relative_to(source))
        made.append(target)

    for path in made:
        logging.info(
            "BACKUP CREATED %s (%d bytes)",
            path,
            path.stat().st_size,
        )

    keep = int(backup_cfg.get("retention_days", 14))
    cutoff = time.time() - keep * 86400
    for path in out.iterdir():
        if (
            path.is_file()
            and path.name.startswith("dantown-")
            and path.stat().st_mtime < cutoff
        ):
            path.unlink()
            logging.info("Removed expired backup %s", path)

    if made:
        notify(
            cfg,
            "Backup completed",
            "\n".join(
                f"{path.name} - {path.stat().st_size:,} bytes"
                for path in made
            ),
        )
    return made


def main():
    parser = argparse.ArgumentParser(
        description="DANTOWN POS monitoring and backup automation"
    )
    parser.add_argument(
        "command", choices=["check", "backup", "run"]
    )
    args = parser.parse_args()

    OPS.mkdir(parents=True, exist_ok=True)
    STATE.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        handlers=[
            logging.StreamHandler(),
            logging.FileHandler(
                STATE / "automation.log", encoding="utf-8"
            ),
        ],
    )
    cfg = config()

    if args.command == "check":
        return 0 if monitor(cfg) else 2
    if args.command == "backup":
        try:
            run_backup(cfg)
            return 0
        except Exception as error:
            logging.exception("Backup failed")
            notify(cfg, "BACKUP FAILED", str(error))
            return 1

    interval = max(60, int(cfg.get("monitor_interval_seconds", 300)))
    backup_hours = max(
        1, int(cfg.get("backup_interval_hours", 24))
    )
    last_backup = 0
    logging.info(
        "DANTOWN automation started; health interval=%ss backup interval=%sh",
        interval,
        backup_hours,
    )
    while True:
        monitor(cfg)
        if time.time() - last_backup >= backup_hours * 3600:
            try:
                run_backup(cfg)
            except Exception as error:
                logging.exception("Scheduled backup failed")
                notify(cfg, "BACKUP FAILED", str(error))
            last_backup = time.time()
        time.sleep(interval)


if __name__ == "__main__":
    raise SystemExit(main())
