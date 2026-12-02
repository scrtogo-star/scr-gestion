"""Add public service pages without deleting or replacing unrelated content."""
import hashlib
import os
from pathlib import Path
import tarfile

root=Path('/opt/scr-app/deploy/www')
release=Path('/opt/scr-app/releases/20261026-sensitive-rooms')
expected={
 'assets/js/site-shell.js':'2893524d7e64ce554f9937ff5324b19cdf6b2690472506a9aea0bcac5522d000',
 'services/protection-incendie.html':'fa3e67df04bf6e4e5372a0dfbd694da4cd2f5c5d4680e13371491e05dc953aa9',
 'sitemap.xml':'1af9086c6139a4d5b781f8283a1a7c3030824bfd648e24928944357b1d28b4b6'}
files=list(expected)+['services/salles-archives.html','services/salles-serveurs.html','assets/css/sensitive-rooms.css','assets/js/sensitive-rooms.js','assets/media/optimized/archives-illustration.webp','assets/media/optimized/serveurs-illustration.webp']
for f,h in expected.items():
    assert hashlib.sha256((root/f).read_bytes()).hexdigest()==h, 'Production changed: '+f
for f in files:
    assert (release/'deploy/www'/f).is_file()
backup=release/'previous-site.tar.gz'
assert not backup.exists()
with tarfile.open(backup,'w:gz') as archive:
    archive.add(root,arcname='www')
with tarfile.open(backup,'r:gz') as archive:
    assert 'www/index.html' in archive.getnames()
before={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}
for f in files:
    target=root/f
    target.parent.mkdir(parents=True,exist_ok=True)
    temporary=target.with_name(target.name+'.publish-tmp')
    temporary.write_bytes((release/'deploy/www'/f).read_bytes())
    os.replace(temporary,target)
# Refresh only the shared shell version; retain every other byte of old pages.
changed_html=[]
for p in root.rglob('*.html'):
    if p.name.startswith('._'): continue
    old=p.read_bytes()
    new=old.replace(b'/assets/js/site-shell.js?v=20260917-official-logo',b'/assets/js/site-shell.js?v=20261026-locaux-sensibles')
    if new!=old:
        temp=p.with_name(p.name+'.publish-tmp')
        temp.write_bytes(new)
        os.replace(temp,p)
        changed_html.append(str(p.relative_to(root)))
for f,h in before.items():
    assert (root/f).exists(), 'Missing existing file: '+f
    if f not in files and f not in changed_html:
        assert hashlib.sha256((root/f).read_bytes()).hexdigest()==h
print('Published 9 scoped files; existing files preserved; shell cache refreshed on',len(changed_html),'pages; backup:',backup)
