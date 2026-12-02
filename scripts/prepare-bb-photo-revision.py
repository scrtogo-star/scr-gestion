"""Prepare a new draft; default is read-only. --apply requires a verified backup."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import sqlite3
import uuid
import zipfile
from datetime import datetime, timezone
import xml.etree.ElementTree as ET

BASE = '82c52ce7-cef4-46b8-a141-15a7e6fdaf60'
LINKS = {'S4-048': 'word/media/image1.jpeg', 'S4-046': 'word/media/image2.jpeg',
         'S4-052': 'word/media/image3.jpeg', 'S4-053': 'word/media/image4.jpeg'}

def prepare(db, document):
    row = db.execute('SELECT * FROM reports WHERE id=?', (BASE,)).fetchone()
    if not row or row['status'] != 'Valide':
        raise ValueError('Le rapport source doit exister et être validé.')
    if db.execute("SELECT id FROM reports WHERE json_valid(typeDetails) AND json_extract(typeDetails, '$._revisionOf')=?", (BASE,)).fetchone():
        raise ValueError('Une révision existe déjà : aucune nouvelle copie créée.')
    original = dict(row)
    revision = dict(original)
    details = json.loads(original['typeDetails'])
    refs = {e.get('reference') or e.get('assetCode') or e.get('code') for e in json.loads(original['equipmentItems'])}
    photos = json.loads(original['photos'])
    supplied = []
    with zipfile.ZipFile(document) as archive:
        tree = ET.fromstring(archive.read('word/document.xml'))
        text = ''.join(tree.itertext())
        for short, member in LINKS.items():
            ref = 'EXT-BBLOME-' + short
            if ref not in refs or short not in text:
                raise ValueError(f'Identification manquante : {ref}')
            data = archive.read(member)
            supplied.append({'equipmentRef': ref, 'category': 'proof',
                'src': 'data:image/jpeg;base64,' + base64.b64encode(data).decode(),
                'caption': 'Photo complémentaire fournie par SCR. Date de prise de vue non renseignée.',
                'provenance': {'document': Path(document).name, 'member': member,
                               'sha256': hashlib.sha256(data).hexdigest(), 'captureDate': None}})
    for photo in supplied:
        if not any(isinstance(old, dict) and old.get('src') == photo['src'] and old.get('equipmentRef') == photo['equipmentRef'] for old in photos):
            photos.append(photo)
    now = datetime.now(timezone.utc).isoformat()
    year = datetime.now(timezone.utc).year
    number = db.execute('SELECT COUNT(*) FROM reports WHERE reportNumber LIKE ?', (f'RAP-{year}-%',)).fetchone()[0] + 1
    while db.execute('SELECT 1 FROM reports WHERE reportNumber=?', (f'RAP-{year}-{number:04d}',)).fetchone():
        number += 1
    details['_previousTechnicalValidation'] = {k: details.pop(k, '') for k in ('technicalValidatorName', 'technicalValidationDate')}
    details.update(_revisionOf=BASE, _revisionOfNumber=original['reportNumber'],
                   _revisionNumber=int(details.get('_revisionNumber', 1)) + 1,
                   _revisionReason='Complément photographique et emplacements des actions correctives',
                   _photoSupplement={'createdAt': now, 'document': Path(document).name, 'equipmentRefs': [p['equipmentRef'] for p in supplied]})
    revision.update(id=str(uuid.uuid4()), reportNumber=f'RAP-{year}-{number:04d}', status='Brouillon',
                    typeDetails=json.dumps(details, ensure_ascii=False), photos=json.dumps(photos, ensure_ascii=False),
                    createdAt=now, signature='')
    return original, revision

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('database'); parser.add_argument('document')
    parser.add_argument('--apply', action='store_true'); parser.add_argument('--backup')
    args = parser.parse_args()
    db = sqlite3.connect(f'file:{Path(args.database).resolve()}?mode={"rw" if args.apply else "ro"}', uri=True)
    db.row_factory = sqlite3.Row
    if args.apply:
        if not args.backup or Path(args.backup).exists():
            raise ValueError('Indiquez un nouveau fichier de sauvegarde avec --backup.')
        backup = sqlite3.connect(args.backup)
        db.backup(backup)
        if backup.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise ValueError('Sauvegarde non vérifiée : aucune insertion.')
        backup.close()
        db.execute('BEGIN IMMEDIATE')
    try:
        original, revision = prepare(db, args.document)
        if args.apply:
            columns = list(revision)
            db.execute('INSERT INTO reports (' + ','.join('"'+k+'"' for k in columns) + ') VALUES (' + ','.join('?' for _ in columns) + ')', [revision[k] for k in columns])
            assert dict(db.execute('SELECT * FROM reports WHERE id=?', (BASE,)).fetchone()) == original
            db.commit()
        print(json.dumps({'applied': args.apply, 'source': original['reportNumber'], 'draftNumber': revision['reportNumber'],
                          'draftId': revision['id'], 'addedPhotos': 4, 'published': False}, ensure_ascii=False))
    except Exception:
        if args.apply: db.rollback()
        raise
    finally:
        db.close()

if __name__ == '__main__':
    main()
