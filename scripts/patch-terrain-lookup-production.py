"""Apply only the reviewed lookup fix to the production source file."""
from pathlib import Path
import shutil
import datetime

path = Path('/opt/scr-app/server.js')
old = '''        assetRow = sqliteAll("SELECT * FROM equipment_assets WHERE active = 1;")
          .find((asset) => equipmentAssetMatchesLookup(asset, code));'''
new = '''        const lookupRows = sqliteAll(`SELECT id, assetCode, qrCode, qrUrl,
          json_object('previousCodes', json(CASE WHEN json_valid(technicalData)
            THEN COALESCE(json_extract(technicalData, '$.previousCodes'), '[]') ELSE '[]' END)) AS technicalData
          FROM equipment_assets WHERE active = 1;`);
        const matched = lookupRows.find((asset) => equipmentAssetMatchesLookup(asset, code));
        if (matched) assetRow = sqliteGet(`SELECT * FROM equipment_assets WHERE id = ${sqlValue(matched.id)} LIMIT 1;`);'''
source = path.read_text()
assert source.count(old) == 1, 'Unexpected source; stop'
backup = path.parent / 'backups' / ('terrain-lookup-' + datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))
backup.mkdir()
shutil.copy2(path, backup / 'server.js')
path.write_text(source.replace(old, new))
print(backup)
