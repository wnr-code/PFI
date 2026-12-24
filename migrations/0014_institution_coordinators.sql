-- Link approved institution applicants to their own fanpage without granting
-- platform owner/superuser capabilities. Existing coordinator assignments and
-- explicitly assigned page-admin permissions are preserved.

PRAGMA foreign_keys = ON;

UPDATE partner_institutions
SET coordinator_user_id = (
  SELECT a.applicant_user_id
  FROM institution_applications a
  WHERE a.id = partner_institutions.application_id
    AND a.status = 'approved'
)
WHERE coordinator_user_id IS NULL
  AND EXISTS (
    SELECT 1
    FROM institution_applications a
    WHERE a.id = partner_institutions.application_id
      AND a.status = 'approved'
  );

INSERT OR IGNORE INTO institution_page_managers
  (institution_id,user_id,permissions,created,updated)
SELECT p.id,p.coordinator_user_id,'["profile","posts","comments"]',p.created,p.updated
FROM partner_institutions p
WHERE p.coordinator_user_id IS NOT NULL;
