#!/usr/bin/env python3
"""Encrypted external SCR backups. No production or legacy backup deletion."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile
import time

CONFIG = Path('/root/.config/scr-backup')
STATE = Path('/var/lib/scr-backup')
DATA = Path('/var/lib/docker/volumes/scr-app_scr_app_data/_data')
REPO = 'ssh://u684594@u684594.your-storagebox.de:23/./scr-borg'

def environment():
    return {**os.environ, 'BORG_REPO': REPO,
            'BORG_PASSCOMMAND': 'cat /root/.config/scr-backup/passphrase',
            'BORG_RSH': 'ssh -i /root/.ssh/scr_backup_ed25519 -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=/root/.ssh/storagebox_known_hosts',
            'BORG_REMOTE_PATH': 'borg-1.2'}

def command(args, **kwargs):
    return subprocess.run(args, check=True, env=environment(), **kwargs)

def borg(*args):
    return command(['borg', *args], capture_output=True, text=True).stdout

def save_status(value):
    tmp = STATE / 'status.json.tmp'
    tmp.write_text(json.dumps(value, indent=2))
    tmp.replace(STATE / 'status.json')

def backup(history=False):
    os.umask(0o077)
    STATE.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (STATE / 'run.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        name = ('scr-history-' if history else 'scr-live-') + time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
        try:
            if history:
                paths = ['/opt/scr-app/backups', '/opt/scr-backups', str(DATA / 'audit-backups'), str(DATA / 'purge-backups')]
                result = json.loads(borg('create', '--json', '--compression', 'lz4', '::' + name, *paths))
            else:
                needed = (DATA / 'scr.sqlite').stat().st_size + 768 * 1024**2
                if shutil.disk_usage(STATE).free < needed:
                    raise RuntimeError('Insufficient staging space; no existing backup deleted')
                with tempfile.TemporaryDirectory(prefix='stage-', dir=STATE) as directory:
                    stage = Path(directory)
                    source = sqlite3.connect((DATA / 'scr.sqlite').as_uri() + '?mode=ro', uri=True)
                    dest = sqlite3.connect(stage / 'scr.sqlite')
                    started = time.monotonic()
                    def progress(*_):
                        if time.monotonic() - started > 180:
                            raise RuntimeError('SQLite snapshot timeout')
                    try:
                        source.backup(dest, pages=256, progress=progress, sleep=0.1)
                        if dest.execute('PRAGMA quick_check').fetchall() != [('ok',)]:
                            raise RuntimeError('SQLite snapshot failed integrity check')
                        counts = {t: dest.execute('SELECT count(*) FROM '+t).fetchone()[0]
                                  for t in ['clients', 'equipment_assets', 'reports', 'invoices', 'quotes']}
                    finally:
                        source.close()
                        dest.close()
                    with (stage / 'postgres.sql').open('wb') as out:
                        command(['docker','exec','scr-postgres','sh','-c','pg_dumpall -U "$POSTGRES_USER"'], stdout=out)
                    # Keep the deployed runtime even when the host checkout differs from the image.
                    with (stage / 'runtime.tar').open('wb') as out:
                        command(['docker','exec','scr-app','tar','-C','/app','--exclude=./data','--exclude=./node_modules','-cf','-','.'], stdout=out)
                    (stage / 'containers.json').write_text(command(['docker','inspect','scr-app','scr-nginx','scr-postgres'],capture_output=True,text=True).stdout)
                    (stage / 'snapshot.json').write_text(json.dumps({'counts':counts,'stage':str(stage),'archive':name}))
                    excludes = ['/opt/scr-app/backups','/opt/scr-app/releases',str(DATA / 'audit-backups'),str(DATA / 'purge-backups')]
                    excludes += [str(DATA / n) for n in ['scr.sqlite','scr.sqlite-wal','scr.sqlite-shm','scr.sqlite-journal']]
                    flags = [v for x in excludes for v in ['--exclude', 'pp:' + x.lstrip('/')]]
                    result = json.loads(borg('create','--json','--compression','lz4',*flags,'::'+name,str(stage),str(DATA),'/opt/scr-app','/usr/local/sbin/scr-app-backup.sh','/usr/local/sbin/scr-external-backup.py','/etc/cron.d/scr-app-backup'))
            # Full data verification reads repository chunks: run it weekly, not four times a day.
            now = time.gmtime()
            verify_data = history or not (CONFIG / 'restore-verified').exists() or (now.tm_wday == 6 and now.tm_hour == 2)
            borg('check','--archives-only',*(['--verify-data'] if verify_data else []), '::'+name)
            if not history and (CONFIG / 'restore-verified').exists():
                borg('prune','--glob-archives','scr-live-*','--keep-last','6','--keep-daily','7','--keep-weekly','4','--keep-monthly','6')
                borg('compact')
            status = {'ok':True,'archive':name,'verified':True,'full_data_check':verify_data,'stats':result['archive']['stats'],'completed':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
            save_status(status)
            print(json.dumps(status),flush=True)
        except Exception as error:
            save_status({'ok':False,'archive':name,'error':str(error),'at':time.time()})
            subprocess.run(['logger','-p','daemon.err','-t','scr-backup','External backup failed: '+str(error)])
            raise

if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--history',action='store_true')
    args=parser.parse_args()
    backup(args.history)
