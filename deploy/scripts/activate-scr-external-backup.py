"""Switch the existing schedule only after a recorded successful restore test."""
from pathlib import Path
import json
import os
import shutil

test=json.loads(Path('/var/lib/scr-backup/restore-test.json').read_text())
assert test['sqlite_integrity']=='ok' and test['postgres_restored']
for target,content in [
 ('/usr/local/sbin/scr-app-backup.sh','#!/bin/sh\nset -eu\nexec python3 /usr/local/sbin/scr-external-backup.py\n'),
 ('/etc/cron.d/scr-app-backup','15 2,8,14,20 * * * root /usr/local/sbin/scr-app-backup.sh >>/var/log/scr-app-backup.log 2>&1\n'),
 ('/etc/logrotate.d/scr-backup','/var/log/scr-app-backup.log {\n daily\n rotate 7\n compress\n missingok\n notifempty\n copytruncate\n}\n')]:
 p=Path(target)
 old=Path(target+'.before-external-20261005')
 if p.exists() and not old.exists():shutil.copy2(p,old)
 temporary=Path(target+'.new')
 temporary.write_text(content)
 os.chmod(temporary,0o700 if target.endswith('.sh') else 0o644)
 temporary.replace(p)
print('External backup scheduled at 02:15, 08:15, 14:15, 20:15 UTC; previous configuration saved')
