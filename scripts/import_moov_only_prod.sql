ATTACH '/tmp/import-local-scr.sqlite' AS src;

BEGIN;

DELETE FROM equipment_assets
WHERE lower(clientName) LIKE '%moov%'
   OR clientId IN (
    SELECT id FROM src.clients WHERE lower(name) LIKE '%moov%'
   );

DELETE FROM client_sites
WHERE importId LIKE '%MOOV%'
   OR clientId IN (
    SELECT id FROM src.clients WHERE lower(name) LIKE '%moov%'
   );

DELETE FROM clients
WHERE lower(name) LIKE '%moov%'
   OR clientCode = 'MOOV';

INSERT INTO clients
SELECT *
FROM src.clients
WHERE lower(name) LIKE '%moov%';

INSERT INTO client_sites
SELECT s.*
FROM src.client_sites s
JOIN src.clients c ON c.id = s.clientId
WHERE lower(c.name) LIKE '%moov%';

INSERT INTO equipment_assets
SELECT a.*
FROM src.equipment_assets a
LEFT JOIN src.clients c ON c.id = a.clientId
WHERE lower(c.name) LIKE '%moov%'
   OR lower(a.clientName) LIKE '%moov%';

COMMIT;

DETACH src;
